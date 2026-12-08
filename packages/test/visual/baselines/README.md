# Official Visual Regression Baselines

Official PNG baselines live under this directory (`{component}/{scenario}[.{theme}][.{viewport}].png`) and are committed to Git.

## Bootstrap Rollout

1. Merge the visual test infrastructure, fixtures, and `.github/workflows/visual-update.yml` into the default branch so GitHub Actions registers the `workflow_dispatch` workflow.
2. Trigger `.github/workflows/visual-update.yml` (`authoritative_project: vue`, `mode: all`) on the target ref, download and review the generated Linux AMD64 PNG artifact, commit the approved baselines under this directory, and enable the `visual-test` job in `.github/workflows/pr-ci.yml` in that same baseline PR.

## Rules

- **Never** commit screenshots generated natively on macOS or Windows.
- Official baselines **MUST** be generated via the controlled GitHub Actions workflow `.github/workflows/visual-update.yml` inside the pinned Linux AMD64 Docker container (`packages/test/visual/Dockerfile`), downloaded from the workflow artifact, visually reviewed by a maintainer, and committed to the target PR.
- Regular PR CI (`.github/workflows/pr-ci-visual.yml`) runs with `--update-snapshots=none`; missing or mismatched baselines fail the check.
