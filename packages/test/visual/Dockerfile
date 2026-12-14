# Deterministic Linux AMD64 visual regression runtime for TinyRobot.
# Base image digest is pinned to linux/amd64 manifest of `@playwright/test@1.62.0`.
FROM --platform=linux/amd64 mcr.microsoft.com/playwright:v1.62.0-noble@sha256:02bbb2155cd7109e3e9c741941097ed1608cf8b6fa44ee2595896da2bdc1f471

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=zh_CN.UTF-8 \
    LC_ALL=zh_CN.UTF-8 \
    TZ=Asia/Shanghai \
    CI=1

RUN apt-get update && apt-get install -y --no-install-recommends \
      fontconfig \
      fonts-noto-core \
      fonts-noto-cjk \
      fonts-noto-mono \
      fonts-noto-color-emoji \
      locales \
      tzdata \
    && sed -i '/zh_CN.UTF-8/s/^# //g' /etc/locale.gen \
    && locale-gen zh_CN.UTF-8 \
    && ln -snf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime \
    && echo "Asia/Shanghai" > /etc/timezone \
    && rm -rf /var/lib/apt/lists/*

COPY packages/test/visual/fontconfig/local.conf /etc/fonts/local.conf
RUN fc-cache -fv

# Activate pnpm matching root package.json packageManager
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate

WORKDIR /workspace
