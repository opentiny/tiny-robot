# Tiny Robot 自动化测试

这是 Tiny Robot 组件库的 Playwright 自动化测试包，包含以下四类浏览器测试：

- **E2E 集成测试**（`pnpm test:e2e`，配置：`playwright.config.ts`）：覆盖 Vue 测试应用、Vanilla QuickAssist 与 Vanilla Theme。
- **Vue 组件测试（CT）**（`pnpm test:ct`，配置：`playwright-ct.config.ts`）：基于 `@playwright/experimental-ct-vue` 验证 `@opentiny/tiny-robot` 组件行为。
- **跨框架共享行为契约测试**（`pnpm test:multi-framework`，配置：`playwright-multi-framework.config.ts`）：用 `multi-framework/**/*.spec.ts` 中**同一份**黑盒 Playwright 契约验证 `demo-vue`（`:4101`）、`demo-react`（`:4102`）与 `demo-angular`（`:4103`）中已注册场景的行为。
- **跨框架视觉回归基线测试**（`pnpm test:visual` / 根目录 `pnpm test:visual:docker`，配置：`playwright-visual.config.ts`）：在固定 Linux AMD64 Docker 容器中通过[严格截图比较器](./visual/helpers/strictScreenshot.ts)校验全量组件核心态、`light`/`dark` 主题与桌面/窄屏视口像素基线。

> 跨框架分层测试规范、薄宿主契约、模板与评审清单请参阅 [TinyRobot 跨框架组件测试规范](../../.agents/skills/multi-framework-component-dev/references/testing-standard.md)。

## 快速开始

### 安装依赖

在项目根目录运行：

```bash
pnpm install
```

### 启动测试应用

```bash
# 在 packages/test 目录运行
cd packages/test
pnpm dev
```

应用将在 http://localhost:3333 启动。

### 在 packages/test 目录运行

```bash
cd packages/test
```

> 初次需要安装 Playwright 环境

```bash
# 仅安装chromium
npx playwright install chromium
```

```bash
# 仅安装chromium shell及 系统依赖
npx playwright install --with-deps --only-shell chromium
```

### 运行测试

首次运行 Vue 组件测试或更新组件公开类型后，先在仓库根目录执行 `pnpm build`，供 Vue 编译器解析从包入口导入的渲染器属性类型。以下命令在 `packages/test` 中运行。

```bash
# 运行 Vue E2E + CT 测试
pnpm test

# 分别运行 E2E / CT / 跨框架共享契约测试 / 视觉回归测试
pnpm test:e2e
pnpm test:ct
pnpm test:multi-framework
pnpm test:visual
```

> 视觉基线比对受操作系统字体渲染影响，正式验收与本地复现请在仓库根目录运行固定 Linux AMD64 容器封装脚本：
>
> ```bash
> pnpm test:visual:docker                  # 全量视觉比对（只读，不更新基线）
> pnpm test:visual:docker --grep sender    # 按组件或场景过滤
> pnpm test:visual:report                 # 查看 HTML 视觉差异报告
> ```
>
> 正式 PNG 基线（`packages/test/visual/baselines/`）仅允许通过 GitHub Actions 受控工作流 `.github/workflows/visual-update.yml` 生成并经维护者审核后提交。

视觉测试使用 `pixelmatch` 的 `threshold: 0`、`includeAA: true`，保留浏览器的抗锯齿渲染并计入边缘像素。尺寸不符或存在任一差异像素即失败。首张截图与基线不同时会等待连续两帧稳定，再比较并在失败报告中附上基线图、实际图和差异图。升级 TinyVue 时同步更新组件、文档和测试包的精确版本以及工作区的 `@opentiny/vue-theme` 覆盖版本，并在容器内核对视觉差异。

VIS-03（`attachments/no-wrap-end`）在只读模式下先验收亮暗窄屏的横滚末端状态。候选图使用 `visual-update.yml`，指定受信任提交、项目 `vue`、模式 `all` 和过滤器 `attachments/no-wrap-end`。正式图纳入仓库后移除场景的 `pendingBaseline` 标记。

> 运行 `pnpm test:multi-framework` 前，需先在仓库根目录构建主包、多框架适配包与三个消费 Demo：
>
> ```bash
> pnpm build
> pnpm -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular -F demo-vue -F demo-react -F demo-angular build
> ```

重构现有 Vue 组件时，分别在重构前后构建并运行 `pnpm test:ct`，用同一套组件断言验收 Vue 行为。在 `packages/test` 目录运行 `pnpm test:multi-framework --project=vue`，用同一份共享 E2E spec 对照重构前后的 Vue 构建产物。

三个消费端的场景都接入后，先在 [Playwright 配置](./playwright-multi-framework.config.ts) 中解除对应 spec 仅在 Vue 项目运行的限制。运行 `pnpm test:multi-framework`，确认同一份 spec 分别在 `vue`、`react` 和 `angular` 项目通过。

Attachments 与 DragOverlay 的共享用例当前只运行 `vue` 项目。PR3、PR4 接入对应 React 和 Angular 场景后，分别从 `vueBaselineSpecs` 移除对应 spec。

### 验证 Bubble 气泡与消息列表

按[气泡组件契约](../core/src/bubble/SPEC.md)核对消息、渲染器、列表及调用方。在仓库根目录完成 `pnpm build:multi-framework` 后运行以下命令。

```bash
pnpm type-check
pnpm -F tiny-robot-test type-check:ct
pnpm -F tiny-robot-test test:ct component/bubble/ component/chat/ChatBubble component/chat/ChatRendererScroll component/chat/ChatRenderContext
pnpm -F tiny-robot-test test:e2e src/bubble/ src/layout/specs/main-scrollbar.spec.ts
pnpm -F tiny-robot-test test:multi-framework bubble
pnpm test:visual:docker --grep 'bubble/'
```

`bubble.e2e.spec.ts` 在三个消费端验收分组与索引、属性覆盖、加载、图片、滚动和卸载清理。`bubble-advanced.e2e.spec.ts` 在 Vue 验收 Markdown、思考、工具和 AskUser。两组用例都由上面的 `bubble` 过滤条件选中。

三个消费端共用 `basic-roles`、`mixed-roles`、`loading-error` 的 10 张图。`basic-roles` 保留默认角色布局。`mixed-roles` 使用 `roleConfigs` 验证头像、对齐和分框。Vue 在亮暗主题下的 `tool-call` 和 `loading-error` 仅比对桌面端，其他 7 个场景覆盖桌面端和移动端，共 32 张基线图。`multipart` 验收多段消息中的思考详情、工具状态、分框页脚和错误提示。更新截图时请按[视觉基线流程](../../.agents/skills/multi-framework-component-dev/references/testing-standard.md#新增和更新视觉基线)生成并审核候选图。

### 运行带界面的测试

```bash
pnpm test:ui
```

### 运行可见浏览器模式

```bash
pnpm test:headed
```

### 运行调试模式

```bash
pnpm test:debug
```

### 查看测试报告

```bash
pnpm test:report
```

## 调试指南

### 本地调试

1. **使用调试模式**：

   ```bash
   pnpm test:debug
   ```

2. **使用可见浏览器模式**：

   ```bash
   pnpm test:headed
   ```

3. **使用 UI 模式**：
   ```bash
   pnpm test:ui
   ```

### 测试失败调试

1. 查看生成的截图和视频（在 `test-results` 目录）
2. 查看 trace 文件（可在 Playwright 报告中查看）
3. 使用 `--debug` 模式单步调试

### 编写新测试

#### 简单3步法

**第一步：创建测试文件**

```bash
# 在 src/your-component/ 目录下创建测试文件
touch src/your-component/yourComponent.spec.ts
```

**第二步：编写基本测试**

```typescript
// src/your-component/yourComponent.spec.ts
import { test, expect } from '@playwright/test'

test.describe('组件名称测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/your-component-page')
  })

  test('主要功能测试', async ({ page }) => {
    // 找到测试元素
    await page.click('[data-testid="test-button"]')

    // 验证结果
    await expect(page.locator('[data-testid="result"]')).toBeVisible()
  })
})
```

**第三步：运行测试**

```bash
# 运行单个测试文件
pnpm playwright test src/your-component/yourComponent.spec.ts

# 或者运行所有测试
pnpm test
```

#### 核心要点

- 📍 使用 `data-testid` 属性标识测试元素
- ⏱️ 使用 `await` 等待异步操作完成
- ✅ 使用 `expect()` 进行断言验证
- 🔄 每个测试用例保持独立

## 最佳实践

1. **优先语义定位与契约标识**：优先使用 `getByRole()` / `aria-*` / 显式约定的 `data-testid`，避免依赖私有 `.tr-*` 样式类名或框架私有属性
2. **消费公开包入口**：禁止在测试中通过相对路径直连 `packages/*/src/` 内部实现文件
3. **跨框架契约零分支**：`multi-framework/*.spec.ts` 中不得按框架编写条件分支规避行为差异，且每个用例均需监听并断言 `pageerror` 为空
4. **等待异步操作**：使用 `await expect()` 等 Playwright 自动重试断言，禁止硬编码 `waitForTimeout`
5. **独立的测试用例**：每个测试保持独立，不依赖其他测试的状态
6. **清晰的测试描述与合理粒度**：纯状态机与算法逻辑下沉至 `@opentiny/tiny-robot-core` 的 Vitest 单测，浏览器测试聚焦真实交互与 DOM/ARIA 契约

## 故障排除

### 常见问题

1. **测试超时**：检查网络连接和应用启动时间
2. **元素找不到**：确认 `data-testid` 属性正确设置
3. **测试不稳定**：使用 Playwright 的等待机制而不是固定延时

### 性能优化

1. 使用 `test.describe.configure({ mode: 'parallel' })` 并行运行测试
2. 合理设置超时时间
3. 只在必要时保存截图和视频
