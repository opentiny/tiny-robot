#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE_TAG="${VISUAL_DOCKER_IMAGE:-tiny-robot-visual:v1.62.0-noble}"
PLATFORM="linux/amd64"
SKIP_BUILD="${VISUAL_SKIP_IMAGE_BUILD:-0}"
SKIP_WORKSPACE_BUILD="${VISUAL_SKIP_WORKSPACE_BUILD:-0}"

if ! command -v docker >/dev/null 2>&1; then
  echo "[visual-test] docker is required to run deterministic Linux AMD64 visual tests." >&2
  exit 1
fi

if [[ "$SKIP_BUILD" != "1" ]]; then
  echo "[visual-test] Building/verifying Docker image ${IMAGE_TAG} (${PLATFORM})..."
  docker build \
    --platform "${PLATFORM}" \
    -f "${ROOT_DIR}/packages/test/visual/Dockerfile" \
    -t "${IMAGE_TAG}" \
    "${ROOT_DIR}"
fi

# Prevent accidental baseline overwrites via local helper script.
for arg in "$@"; do
  case "$arg" in
    --update-snapshots|--update-snapshots=*|-u)
      echo "[visual-test] Refusing to update official baselines via scripts/visual-test.sh." >&2
      echo "[visual-test] Official baselines MUST be generated via GitHub Actions workflow 'visual-update.yml'." >&2
      exit 1
      ;;
  esac
done

PW_ARGS=("$@")
BUILD_CMD=""
if [[ "$SKIP_WORKSPACE_BUILD" != "1" ]]; then
  BUILD_CMD="pnpm build && pnpm -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular -F demo-vue -F demo-react -F demo-angular build && "
fi

# Copy workspace into an isolated container directory (/tmp/work) so Linux node_modules
# never collide with macOS/Windows host node_modules, while copying reports/results back.
mkdir -p "${ROOT_DIR}/packages/test/visual/playwright-report" "${ROOT_DIR}/packages/test/visual/test-results"
docker run --rm \
  --platform "${PLATFORM}" \
  --ipc=host \
  -e VISUAL_PROJECTS="${VISUAL_PROJECTS:-vue,react,angular}" \
  -v "${ROOT_DIR}:/src:ro" \
  -v "${ROOT_DIR}/packages/test/visual/playwright-report:/reports/playwright-report" \
  -v "${ROOT_DIR}/packages/test/visual/test-results:/reports/test-results" \
  -v tiny-robot-visual-pnpm-store:/pnpm-store \
  "${IMAGE_TAG}" \
  bash -lc '
    set -euo pipefail
    rm -rf /tmp/work && mkdir -p /tmp/work
    tar -C /src --exclude=node_modules --exclude=.git --exclude=packages/test/visual/playwright-report --exclude=packages/test/visual/test-results -cf - . | tar -C /tmp/work -xf -
    cd /tmp/work
    pnpm config set store-dir /pnpm-store
    pnpm install --no-frozen-lockfile --prefer-offline
    '"${BUILD_CMD}"'
    status=0
    pnpm -F tiny-robot-test exec playwright test -c playwright-visual.config.ts --update-snapshots=none "$@" || status=$?
    rm -rf /reports/playwright-report/* /reports/test-results/* 2>/dev/null || true
    if [ -d packages/test/visual/playwright-report ]; then
      cp -R packages/test/visual/playwright-report/. /reports/playwright-report/ || true
    fi
    if [ -d packages/test/visual/test-results ]; then
      cp -R packages/test/visual/test-results/. /reports/test-results/ || true
    fi
    exit $status
  ' -- "${PW_ARGS[@]}"
