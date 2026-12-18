const n=`<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>QuickAssist HTML 接入示例</title>
    <style>
      :root {
        color-scheme: light;
        --qa-page-bg: #f5f7fa;
        --qa-surface: #fff;
        --qa-text: #222b36;
        --qa-muted: #595959;
        --qa-border: #cbd3dd;
        --qa-warning-bg: #fff4e5;
        --qa-warning-text: #744c12;
        --qa-accent: #1476ff;
        --tr-container-bg-default: var(--qa-surface);
        --tr-container-bg-default-2: var(--qa-page-bg);
        --tr-text-primary: var(--qa-text);
        --tr-text-secondary: var(--qa-muted);
        --tr-border-color-default: var(--qa-border);
        --tr-color-primary: var(--qa-accent);
      }
      :root[data-theme='dark'] {
        color-scheme: dark;
        --qa-page-bg: #1b1b1f;
        --qa-surface: #202127;
        --qa-text: #dfdfe4;
        --qa-muted: #b3b3b3;
        --qa-border: #3c3f44;
        --qa-warning-bg: rgb(234 179 8 / 16%);
        --qa-warning-text: #f0ca7f;
        --qa-accent: #a8b1ff;
      }
      body {
        margin: 0;
        padding: 32px;
        color: var(--qa-text);
        font:
          15px/1.7 system-ui,
          sans-serif;
        background: var(--qa-page-bg);
      }
      main {
        max-width: 900px;
        margin: 0 auto;
      }
      article,
      aside {
        padding: 20px;
        border: 1px solid var(--qa-border);
        border-radius: 12px;
        background: var(--qa-surface);
      }
      article {
        margin: 20px 0;
      }
      article p {
        max-width: 72ch;
      }
      [data-sensitive],
      [data-ai-selection='false'] {
        padding: 8px 10px;
        border-radius: 6px;
        color: var(--qa-warning-text);
        background: var(--qa-warning-bg);
      }
      aside {
        position: sticky;
        bottom: 16px;
        box-shadow: 0 8px 28px #20304018;
      }
      aside[hidden] {
        display: none;
      }
      pre {
        max-height: 280px;
        overflow: auto;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      button {
        padding: 7px 12px;
        border: 1px solid var(--qa-border);
        border-radius: 6px;
        background: var(--qa-surface);
        color: var(--qa-text);
        font: inherit;
        cursor: pointer;
      }
      button:hover {
        border-color: var(--qa-accent);
      }
      button:focus-visible {
        outline: 2px solid var(--qa-accent);
        outline-offset: 2px;
      }
      .status {
        min-height: 1.4em;
        color: var(--qa-muted);
        font-size: 13px;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>QuickAssist HTML 接入示例</h1>
      <p>选中下面正文中的一个概念，点击“智能帮助”，查看组件如何把请求交给模拟对话面板。</p>

      <article id="guide-content" aria-label="可选择的产品帮助内容">
        <h2>云服务器配置</h2>
        <p>
          包年包月适合长期、稳定运行的工作负载。按需计费适合临时任务和用量变化较大的业务，用户可以根据预期使用时长调整预算。
        </p>
        <p>
          竞价计费使用闲置计算资源来降低成本，但实例可能因供需变化被回收。生产系统应评估业务中断容忍度，并为重要数据配置独立的持久化存储。
        </p>
        <p>安全组用于管理云服务器的入站和出站访问规则。建议遵循最小权限原则，只开放业务实际需要的端口。</p>
        <p data-sensitive="true">敏感示例：access token = demo-secret-abc123（不可选择，也不会放入附近上下文）。</p>
        <p data-ai-selection="false">此内容通过 data-ai-selection 标记排除。</p>
      </article>

      <aside id="assistant-panel" aria-label="模拟 AI 对话面板" hidden>
        <h2>模拟 AI 对话面板</h2>
        <p>适配器收到请求后立即打开此面板。此示例不会连接模型。</p>
        <pre id="request-output"></pre>
        <div><button id="close-assistant" type="button">关闭面板</button></div>
      </aside>
      <p class="status" id="event-status" aria-live="polite"></p>
    </main>

    <script>
      ;(async () => {
        // === 1. 文档站预览适配：如独立项目已通过 <script src=".../vanilla.global.js"> 引入，可整体删除本段 ===
        const previewRoot = document.documentElement
        const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
        let parentRoot
        let previewGlobalUrl
        try {
          if (window.parent !== window) {
            parentRoot = window.parent.document.documentElement
            previewGlobalUrl = window.parent.__tinyRobotVanillaDemoGlobalUrl
          }
        } catch {
          // 跨源嵌入时不能读取父页面，使用当前系统主题。
        }
        const syncTheme = () => {
          const dark = parentRoot ? parentRoot.classList.contains('dark') : systemTheme.matches
          previewRoot.dataset.theme = dark ? 'dark' : 'light'
          // 文档预览会向 iframe 复制 TinyRobot 共享样式，保持其主题属性与自定义主题来源同步。
          previewRoot.dataset.trColorMode = previewRoot.dataset.theme
        }
        syncTheme()
        const themeObserver = parentRoot ? new MutationObserver(syncTheme) : undefined
        if (parentRoot) themeObserver.observe(parentRoot, { attributes: true, attributeFilter: ['class'] })
        if (!parentRoot) systemTheme.addEventListener('change', syncTheme)
        window.addEventListener(
          'pagehide',
          () => {
            themeObserver?.disconnect()
            systemTheme.removeEventListener('change', syncTheme)
          },
          { once: true },
        )

        // 已预先加载 window.TinyRobotVanilla 时直接复用，跳过文档预览回退脚本加载。
        if (!window.TinyRobotVanilla) {
          const localGlobalUrl = new URL('../../../packages/components/dist/vanilla/vanilla.global.js', document.baseURI)
          const script = document.createElement('script')
          script.src = previewGlobalUrl ?? localGlobalUrl.href
          await new Promise((resolve, reject) => {
            script.onload = resolve
            script.onerror = () => reject(new Error('无框架组件脚本加载失败，请先通过 <script> 引入 vanilla.global.js'))
            document.head.appendChild(script)
          })
        }

        // === 2. QuickAssist 核心接入代码 ===
        const output = document.querySelector('#request-output')
        const panel = document.querySelector('#assistant-panel')
        const status = document.querySelector('#event-status')
        window.TinyRobotVanilla.configureVanillaTheme({
          source: { type: 'attribute', attribute: 'data-theme' },
        })
        const quickAssist = window.TinyRobotVanilla.createQuickAssist({
          include: ['#guide-content'],
          selection: { maxTextLength: 240 },
          getContext: () => ({ product: '云服务器', section: '实例配置', accountId: 'account-demo-0481' }),
          sanitizeContext: (context) => ({
            ...context,
            businessContext: {
              ...context.businessContext,
              accountId: '[已脱敏]',
            },
          }),
          suggestions: [
            {
              id: 'compare',
              getLabel: ({ text }) => \`比较“\${text}”\`,
              getPrompt: ({ text }) => \`请结合页面上下文比较“\${text}”与相关选项\`,
            },
          ],
          getSuggestions: async (context, signal) => {
            await new Promise((resolve) => setTimeout(resolve, 650))
            if (signal.aborted) return []
            return [
              {
                id: 'risk',
                label: \`查看“\${context.text}”的注意事项\`,
                prompt: \`请结合页面上下文说明“\${context.text}”的注意事项\`,
              },
            ]
          },
          adapter: {
            submit(request) {
              panel.hidden = false
              // 使用 textContent 展示完整请求；实际接入时应把 prompt 和 context
              // 一起交给应用的对话层，而不是把上下文拼到页面 HTML 中。
              output.textContent = JSON.stringify(
                {
                  source: request.source,
                  query: request.query,
                  prompt: request.prompt,
                  context: request.context,
                  suggestion: request.suggestion,
                },
                null,
                2,
              )
            },
          },
          onEvent(event) {
            status.textContent = event.type === 'error' ? \`QuickAssist 错误：\${event.stage}\` : \`最近事件：\${event.type}\`
          },
        })

        document.querySelector('#close-assistant').addEventListener('click', () => {
          panel.hidden = true
        })
        window.addEventListener('pagehide', () => quickAssist.destroy(), { once: true })
        document.documentElement.dataset.quickAssistReady = 'true'
      })().catch((error) => {
        document.querySelector('#event-status').textContent = \`组件初始化失败：\${error.message}\`
        console.error(error)
      })
    <\/script>
  </body>
</html>
`;export{n as default};
