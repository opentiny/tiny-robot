import type {
  AnchorItem,
  Attachment,
  BubbleMessage,
  DropdownMenuItem,
  ExtensionManagerTab,
  HistoryGroup,
  HistoryItem,
  McpAddFormData,
  McpExtensionFormValue,
  McpExtensionTool,
  ModelSelectorOption,
  PluginInfo,
  PromptProps,
  SkillDefinition,
  SuggestionData,
  SuggestionPillItem,
} from '@opentiny/tiny-robot'

const svgDataUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

export const MOCK_AVATAR_AI = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="#1476ff"/><text x="16" y="21" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#ffffff">AI</text></svg>',
)

export const MOCK_AVATAR_USER = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="#595959"/><text x="16" y="21" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#ffffff">U</text></svg>',
)

export const MOCK_PREVIEW_IMAGE = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120" viewBox="0 0 160 120"><rect width="160" height="120" fill="#deecff"/><circle cx="52" cy="44" r="18" fill="#1476ff"/><path d="M16 104 L68 58 L104 88 L124 72 L146 104 Z" fill="#5291ff"/></svg>',
)

export const MOCK_PLUGIN_ICON = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="8" fill="#1476ff"/><path d="M12 18h12M18 12v12" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/></svg>',
)

export const MOCK_PROMPTS: PromptProps[] = [
  {
    id: 'p-1',
    label: '代码审查助手',
    description: '分析变更风险、边界条件与潜在性能瓶颈',
    badge: '推荐',
  },
  {
    id: 'p-2',
    label: '生成组件单测',
    description: '围绕受控状态、键盘与无障碍契约补齐用例',
  },
  {
    id: 'p-3',
    label: '总结架构方案',
    description: '提炼多框架演进路线与核心约束',
    disabled: true,
  },
]

export const MOCK_ANCHOR_ITEMS: AnchorItem[] = [
  { id: 'section-1', label: '1. 背景与视觉目标' },
  { id: 'section-2', label: '2. 固定容器与字体策略' },
  { id: 'section-3', label: '3. 跨框架共享基线契约' },
  { id: 'section-4', label: '4. CI 校验与受控更新流程' },
]

export const MOCK_BUBBLE_BASIC: BubbleMessage[] = [
  {
    id: 'msg-user-1',
    role: 'user',
    content: '请帮我列出多框架组件迁移前必须完成的三项验证准备。',
  },
  {
    id: 'msg-ai-1',
    role: 'assistant',
    content:
      '迁移前建议先完成：1) 冻结既有 Vue 行为与类型基线；2) 在固定 Linux 环境锁定视觉基线；3) 校验共享样式包 Token 对称性与文本对比度。',
  },
]

export const MOCK_BUBBLE_MARKDOWN = [
  '### 视觉测试核心约束',
  '',
  '- 统一使用固定 `linux/amd64` 镜像与 Noto 字体栈',
  '- 默认设置 `maxDiffPixels: 0` 与 `animations: "disabled"`',
  '',
  '```ts',
  'await expect(root).toHaveScreenshot(["sender", "default.png"])',
  '```',
].join('\n')

export const MOCK_BUBBLE_TOOL_CALLS: BubbleMessage = {
  id: 'msg-tool-1',
  role: 'assistant',
  content: '已获取当前样式包检查结果，所有 Token 对称性与对比度均符合契约。',
  tool_calls: [
    {
      id: 'call_styles_01',
      type: 'function',
      function: {
        name: 'check_styles_contract',
        arguments: '{"package":"@opentiny/tiny-robot-styles","modes":["light","dark"]}',
      },
    },
  ],
}

export const MOCK_ATTACHMENTS: Attachment[] = [
  {
    id: 'att-1',
    name: 'visual-baseline-spec.pdf',
    url: MOCK_PREVIEW_IMAGE,
    size: 245_760,
    fileType: 'pdf',
    status: 'success',
  },
  {
    id: 'att-2',
    name: 'component-matrix.xlsx',
    url: MOCK_PREVIEW_IMAGE,
    size: 51_200,
    fileType: 'excel',
    status: 'uploading',
    message: '上传中 65%',
  },
  {
    id: 'att-3',
    name: 'architecture-diagram.png',
    url: MOCK_PREVIEW_IMAGE,
    size: 128_000,
    fileType: 'image',
    status: 'success',
  },
  {
    id: 'att-4',
    name: 'broken-upload.docx',
    url: MOCK_PREVIEW_IMAGE,
    size: 18_432,
    fileType: 'word',
    status: 'error',
    message: '上传失败',
  },
]

export const MOCK_SUGGESTION_PILLS: SuggestionPillItem[] = [
  { text: '解释这段代码' },
  { text: '生成测试用例' },
  { text: '检查深色主题对比度' },
  { text: '排查跨框架样式差异' },
  { text: '输出迁移检查清单' },
  { text: '优化组件无障碍属性' },
]

export const MOCK_SUGGESTION_POPOVER_DATA: SuggestionData = [
  {
    group: 'quality',
    label: '质量保障',
    items: [
      { id: 'sp-1', text: '运行 CSS Token 与对比度契约检查' },
      { id: 'sp-2', text: '核对 Vue / React / Angular 共享视觉基线' },
    ],
  },
  {
    group: 'dev',
    label: '开发协作',
    items: [
      { id: 'sp-3', text: '生成 Core Headless 状态机单元测试模板' },
      { id: 'sp-4', text: '检查 Angular Zoneless 与严格模板类型' },
    ],
  },
]

export const MOCK_DROPDOWN_ITEMS: DropdownMenuItem[] = [
  { id: 'rename', text: '重命名会话' },
  { id: 'pin', text: '置顶到列表顶部' },
  { id: 'export', text: '导出为 Markdown' },
  { id: 'delete', text: '删除记录' },
]

export const MOCK_HISTORY_GROUPS: HistoryGroup<HistoryItem>[] = [
  {
    group: '今天',
    items: [
      { id: 'hist-1', title: 'TinyRobot 视觉测试基线方案评审与落地' },
      { id: 'hist-2', title: '共享样式包 Token 对称性与对比度契约检查' },
    ],
  },
  {
    group: '过去 7 天',
    items: [
      { id: 'hist-3', title: '多框架无 Vue 依赖 Tarball 隔离验证（超长标题省略号边界测试示例）' },
      { id: 'hist-4', title: 'Angular 20 Zoneless 适配层设计规范' },
    ],
  },
]

export const MOCK_MODELS: ModelSelectorOption[] = [
  {
    id: 'deepseek-r1',
    label: 'DeepSeek-R1',
    description: '深度推理与复杂架构分析',
    group: '推理模型',
    features: [
      { key: 'thinking', label: '深度思考', type: 'switch', defaultValue: true },
      {
        key: 'effort',
        label: '推理档位',
        type: 'select',
        defaultValue: 'high',
        options: [
          { value: 'low', label: '快速' },
          { value: 'high', label: '深度' },
        ],
      },
    ],
  },
  {
    id: 'qwen-3-coder',
    label: 'Qwen3-Coder',
    description: '代码生成与多文件重构',
    group: '编程模型',
    features: [{ key: 'search', label: '联网检索', type: 'switch', defaultValue: false }],
  },
  {
    id: 'legacy-model',
    label: 'Legacy-Preview',
    description: '维护中（暂不可用）',
    group: '编程模型',
    disabled: true,
  },
]

export const MOCK_MCP_PLUGINS: PluginInfo[] = [
  {
    id: 'mcp-git',
    name: 'Git Workspace MCP',
    icon: MOCK_PLUGIN_ICON,
    description: '读取分支、提交历史与变更差异',
    enabled: true,
    expanded: true,
    category: 'dev',
    tools: [
      { id: 't-1', name: 'git_status', description: '检查工作区状态', enabled: true },
      { id: 't-2', name: 'git_diff', description: '查看代码变更差异', enabled: true },
    ],
  },
  {
    id: 'mcp-docs',
    name: 'OpenTiny Docs MCP',
    icon: MOCK_PLUGIN_ICON,
    description: '检索 TinyRobot 组件 API 与最佳实践文档',
    enabled: false,
    expanded: false,
    category: 'docs',
    tools: [{ id: 't-3', name: 'search_docs', description: '按关键词查询文档', enabled: true }],
  },
]

export const MOCK_MCP_MARKET: PluginInfo[] = [
  {
    id: 'mkt-playwright',
    name: 'Playwright Runner',
    icon: MOCK_PLUGIN_ICON,
    description: '执行自动化浏览器验收与截图分析',
    enabled: false,
    addState: 'idle',
    category: 'testing',
    tools: [{ id: 'm-1', name: 'run_spec', description: '运行指定 Playwright 用例', enabled: true }],
  },
  {
    id: 'mkt-git',
    name: 'Git Workspace MCP',
    icon: MOCK_PLUGIN_ICON,
    description: '读取分支、提交历史与变更差异',
    enabled: true,
    addState: 'added',
    category: 'dev',
    tools: [{ id: 'm-2', name: 'git_status', description: '检查工作区状态', enabled: true }],
  },
]

export const MOCK_MCP_ADD_FORM: McpAddFormData = {
  name: 'TinyRobot Visual Server',
  description: '用于提供确定性视觉测试夹具元数据',
  type: 'streamableHttp',
  url: 'https://mcp.example.invalid/visual-runner',
  headers: '{"Authorization": "Bearer ***"}',
  thumbnail: null,
}

export const MOCK_MCP_EXTENSION_FORM: McpExtensionFormValue = {
  name: 'TinyRobot Docs Server',
  description: '检索组件规范与设计系统 Token 契约',
  type: 'sse',
  url: 'https://mcp.example.invalid/docs/sse',
  headers: { 'X-Workspace': 'tiny-robot' },
  thumbnail: null,
}

export const MOCK_MCP_EXTENSION_TOOLS: McpExtensionTool[] = [
  { id: 'tool-1', name: 'get_component_spec', description: '读取组件 SPEC 与 ARIA 契约', enabled: true },
  { id: 'tool-2', name: 'validate_tokens', description: '校验主题 Token 完整性与对比度', enabled: true },
  { id: 'tool-3', name: 'export_snapshot_report', description: '导出差异报告摘要', enabled: false, disabled: true },
]

export const MOCK_EXTENSION_MANAGER_TABS: ExtensionManagerTab[] = [
  {
    id: 'mcp',
    label: 'MCP 服务',
    items: [
      {
        id: 'ext-1',
        name: 'Git Workspace MCP',
        description: '查询代码仓库状态、差异与分支信息',
        icon: MOCK_PLUGIN_ICON,
        installed: true,
        tags: ['开发'],
        actions: [
          { id: 'toggle', type: 'switch', label: '启用', checked: true },
          { id: 'remove', type: 'button', label: '移除', danger: true },
        ],
      },
      {
        id: 'ext-2',
        name: 'Playwright Visual MCP',
        description: '分析视觉回归基线与像素差异报告',
        icon: MOCK_PLUGIN_ICON,
        installed: false,
        tags: ['测试'],
        actions: [{ id: 'install', type: 'button', label: '添加' }],
      },
    ],
  },
  {
    id: 'skills',
    label: 'Skills 技能',
    items: [
      {
        id: 'skill-1',
        name: 'multi-framework-component-dev',
        description: '指导 Vue 3 / React 18 / Angular 20 跨框架组件开发与验收',
        icon: MOCK_PLUGIN_ICON,
        installed: true,
        tags: ['规范'],
        actions: [{ id: 'toggle', type: 'switch', label: '启用', checked: true }],
      },
    ],
  },
]

export const MOCK_SKILL_DEFINITION: SkillDefinition = {
  name: 'tiny-robot-visual-baseline',
  description: '指导在固定 Linux Docker 环境下维护跨框架共享视觉测试基线。',
  instructions:
    '# TinyRobot Visual Baseline\n\n1. 统一使用固定 Linux AMD64 镜像。\n2. 仅通过受控 CI 工作流更新正式基线。\n',
  resources: [
    {
      path: 'references/checklist.md',
      kind: 'text',
      resourceId: 'res-checklist',
      text: '- 校验 light / dark 主题\n- 校验 desktop / mobile 视口\n',
    },
    {
      path: 'scripts/verify.sh',
      kind: 'text',
      resourceId: 'res-verify',
      text: '#!/usr/bin/env bash\npnpm test:visual:docker\n',
    },
  ],
}
