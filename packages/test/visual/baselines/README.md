# Official Visual Regression Baselines

Official PNG baselines live under this directory (`{component}/{scenario}[.{theme}][.{viewport}].png`) and are committed to Git.

## Baseline Provenance

- Initial full-suite baselines (156 PNGs across all 27 public component families + `infrastructure`, covering `light`/`dark` themes and `desktop`/`mobile` viewports) were generated via `.github/workflows/visual-update.yml` (`authoritative_project: vue`, `mode: all`) inside the pinned Linux AMD64 Docker container (`packages/test/visual/Dockerfile`).

## Rules

- **Never** commit screenshots generated natively on macOS or Windows.
- Official baselines **MUST** be generated or updated via the controlled GitHub Actions workflow `.github/workflows/visual-update.yml` inside the pinned Linux AMD64 Docker container (`packages/test/visual/Dockerfile`), downloaded from the workflow artifact, visually reviewed by a maintainer, and committed to the target PR.
- Regular PR CI (`.github/workflows/pr-ci.yml` → `.github/workflows/pr-ci-visual.yml`) runs with `--update-snapshots=none`; missing or mismatched baselines fail the check.
