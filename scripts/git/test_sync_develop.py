"""Run with python3 scripts/git/test_sync_develop.py on macOS or Linux."""

import os
from pathlib import Path
import pty
import select
import subprocess
import tempfile
import time
import unittest

SCRIPT = Path(__file__).resolve().with_name("sync-develop.sh")
DATE = "2026-12-31"
SOURCE = f"sync/{DATE}"
TARGET = "develop-sync-20261231"


class SyncDevelopTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name)
        self.env = dict(
            {k: v for k, v in os.environ.items() if not k.startswith("GIT_")},
            GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1",
            GIT_TERMINAL_PROMPT="0", GIT_EDITOR="true", LC_ALL="C",
        )
        self.git("init", "-q", "-b", "develop")
        self.git("config", "user.name", "Test Author")
        self.git("config", "user.email", "author@example.org")
        self.git("remote", "add", "origin", ".")
        self.git("remote", "add", "gh", ".")
        (self.repo / "old").write_text("remove\n")
        (self.repo / "run").write_text("before\n")
        self.base = self.commit("external base")
        self.git("switch", "-qc", SOURCE)
        (self.repo / "old").unlink()
        (self.repo / "run").write_text("after\nnew\n")
        self.first = self.commit("replace text")
        (self.repo / "dir").mkdir()
        (self.repo / "dir" / "binary").write_bytes(b"\0asset")
        (self.repo / "data\trow\n[1]").write_text("special\n")
        self.commit("add assets")
        self.git("switch", "-q", "develop")
        (self.repo / "private").write_text("internal only\n")
        self.internal = self.commit("internal base")

    def git(self, *args):
        return subprocess.check_output(
            ["git", *args], cwd=self.repo, env=self.env, text=True
        ).strip()

    def commit(self, message):
        self.git("add", "-A")
        self.git("commit", "-qm", message)
        return self.git("rev-parse", "HEAD")

    def sync(self, answer, expected=0):
        master, slave = pty.openpty()
        output = b""
        try:
            with subprocess.Popen(
                ["bash", SCRIPT, self.base, DATE], cwd=self.repo, env=self.env,
                stdin=slave, stdout=slave, stderr=subprocess.STDOUT,
            ) as process:
                deadline = time.monotonic() + 20
                while True:
                    if time.monotonic() > deadline:
                        process.kill()
                        self.fail(output.decode())
                    if select.select([master], [], [], 0.1)[0]:
                        output += os.read(master, 65536)
                        if answer and b"Type PICK to continue:" in output:
                            os.write(master, (answer + "\n").encode())
                            answer = None
                    elif process.poll() is not None:
                        break
        finally:
            os.close(slave)
            os.close(master)
        output = output.decode().replace("\r", "")
        self.assertEqual(process.returncode, expected, output)
        return output

    def verify(self, expected=0, cwd=None):
        result = subprocess.run(
            ["bash", SCRIPT, "--verify-only", self.base, DATE],
            cwd=cwd or self.repo, env=self.env, text=True, timeout=20,
            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        )
        self.assertEqual(result.returncode, expected, result.stdout)
        return result.stdout

    def test_original_command_previews_then_picks_only_after_confirmation(self):
        preview = self.sync("no")
        self.assertEqual(self.git("branch", "--show-current"), "develop")
        self.assertEqual(self.git("branch", "--list", TARGET), "")
        self.assertIn("Pending commits: 2", preview)
        self.assertLess(preview.index(self.first), preview.index("add assets"))
        self.assertIn("Test Author\t2\t2\t4\treplace text", preview)
        self.assertIn("Test Author\t1\t0\t1\tadd assets", preview)
        output = self.sync("PICK")
        self.assertEqual(self.git("branch", "--show-current"), TARGET)
        self.assertEqual(
            self.git("log", "--reverse", "--format=%s", self.internal + "..HEAD"),
            "replace text\nadd assets",
        )
        self.assertEqual(self.git("show", "HEAD:private"), "internal only")
        self.assertIn("[4/4]", output)
        self.assertIn("External-managed paths match", output)

    def test_verify_uses_local_snapshot_and_checks_every_path_from_subdirectories(self):
        self.sync("PICK")
        self.git("remote", "set-url", "gh", "./offline")
        head = self.git("rev-parse", "HEAD")
        self.assertIn("External-managed paths match", self.verify())
        self.assertEqual(self.git("rev-parse", "HEAD"), head)
        (self.repo / "old").write_text("stale\n")
        (self.repo / "dir" / "binary").write_bytes(b"\0changed")
        (self.repo / "data\trow\n[1]").unlink()
        self.git("update-index", "--chmod=+x", "run")
        self.git("add", "--", "old", "dir", "data\trow\n[1]")
        self.git("commit", "-qm", "simulate incorrect conflict resolution")
        errors = self.verify(1, self.repo / "dir")
        self.assertIn("should-be-absent: old", errors)
        self.assertIn("content-or-mode mismatch: dir/binary", errors)
        self.assertIn("content-or-mode mismatch: run", errors)
        self.assertIn(r'missing: "data\trow\n[1]"', errors)

    def test_conflict_can_be_continued_and_verified_without_replaying(self):
        (self.repo / "run").write_text("internal edit\n")
        self.commit("conflicting edit")
        stopped = self.sync("PICK", expected=1)
        self.assertIn(f"--verify-only {self.base} {DATE}", stopped)
        self.assertEqual(self.git("rev-parse", "CHERRY_PICK_HEAD"), self.first)
        (self.repo / "run").write_text("after\nnew\n")
        self.git("add", "run")
        self.git("cherry-pick", "--continue")
        self.assertIn("External-managed paths match", self.verify())
        self.assertEqual(self.git("show", "HEAD:private"), "internal only")

    def test_unreadable_start_tree_cannot_report_a_match(self):
        self.sync("PICK")
        tree = self.git("rev-parse", self.base + "^{tree}")
        obj = self.repo / ".git" / "objects" / tree[:2] / tree[2:]
        obj.rename(self.repo / "unavailable-tree")
        output = self.verify(1)
        self.assertIn("Cannot read", output)
        self.assertNotIn("External-managed paths match", output)


if __name__ == "__main__":
    unittest.main()
