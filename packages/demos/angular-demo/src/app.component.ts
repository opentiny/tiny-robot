import { DOCUMENT, NgComponentOutlet } from '@angular/common'
import { Component, type Type, effect, inject, signal } from '@angular/core'
import { anchorVisualItems } from '../../anchor-visual'
import {
  TrAnchorComponent,
  TrLayoutComponent,
  TrLayoutAsideToggleComponent,
  TrIconButtonDirective,
  TrThemeProviderComponent,
  TrModelSelectorComponent,
  TrSvgIconDirective,
  type AngularModelSelectorOption,
} from '@opentiny/tiny-robot-angular'
import { IconDeepseek, IconSparkles } from '@opentiny/tiny-robot-svgs/raw'
import { ANGULAR_SCENARIOS } from './scenarios'
import { AttachmentsVisualComponent } from './scenarios/attachments-scenario.component'
import { DragOverlayVisualComponent } from './visual/drag-overlay-visual.component'

const VISUAL_MOCK_MODELS: readonly AngularModelSelectorOption[] = [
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

@Component({
  selector: 'app-root',
  imports: [
    NgComponentOutlet,
    TrAnchorComponent,
    TrLayoutComponent,
    TrLayoutAsideToggleComponent,
    TrModelSelectorComponent,
    TrSvgIconDirective,
    TrIconButtonDirective,
    TrThemeProviderComponent,
    DragOverlayVisualComponent,
    AttachmentsVisualComponent,
  ],
  template: `
    @if (isVisualMode) {
      <div
        class="visual-stage visual-stage--compact"
        data-testid="visual-root"
        data-framework="angular"
        [attr.data-component]="activeScenario"
        [attr.data-scenario]="scenarioVariant"
        [attr.data-tr-color-mode]="colorMode()"
        data-visual-ready="true"
      >
        @if (activeScenario === 'infrastructure') {
          <section class="visual-stage-box">
            <h2 style="margin: 0 0 12px; font-size: 15px;">Shared Styles &amp; Multi-Target SVG Icons</h2>
            <div class="visual-stage-row">
              <svg class="demo-icon" data-testid="svg-icon" style="width: 24px; height: 24px;" [trSvgIcon]="icon"></svg>
              <span style="color: var(--tr-text-primary); font-size: 14px;">TinyRobot Primary Text</span>
              <span style="color: var(--tr-text-secondary); font-size: 14px;">Secondary Text</span>
            </div>
          </section>
        } @else if (activeScenario === 'icon-button') {
          <section class="visual-stage-box">
            <div class="visual-stage-row">
              <button trIconButton size="28" svgSize="16" aria-label="默认图标按钮">
                <svg [trSvgIcon]="sparkles"></svg>
              </button>
              <button trIconButton size="36" svgSize="20" rounded aria-label="圆形图标按钮">
                <svg [trSvgIcon]="sparkles"></svg>
              </button>
              <button trIconButton size="40" svgSize="22" aria-label="大尺寸图标按钮">
                <svg [trSvgIcon]="icon"></svg>
              </button>
              <button trIconButton size="36" svgSize="18" rounded disabled aria-label="禁用图标按钮">
                <svg [trSvgIcon]="icon"></svg>
              </button>
            </div>
          </section>
        } @else if (activeScenario === 'theme-provider') {
          <section class="visual-stage-stack">
            @for (mode of modes; track mode) {
              <div [id]="'visual-scoped-theme-' + mode" class="visual-stage-box">
                <tr-theme-provider [colorMode]="mode" [targetElement]="'#visual-scoped-theme-' + mode">
                  <div
                    style="padding: 12px; background: var(--tr-container-bg-default); color: var(--tr-text-primary); border-radius: 8px"
                  >
                    <strong>Scoped {{ mode === 'light' ? 'Light' : 'Dark' }} Provider</strong>
                    <p style="margin: 4px 0 0; color: var(--tr-text-secondary)">
                      局部{{ mode === 'light' ? '亮' : '暗' }}色主题容器（独立于页面全局主题）
                    </p>
                  </div>
                </tr-theme-provider>
              </div>
            }
          </section>
        } @else if (activeScenario === 'anchor') {
          <section
            class="visual-stage-box"
            style="min-height: 280px; display: flex; justify-content: flex-end"
            [style.position]="scenarioVariant === 'positioned' ? 'relative' : null"
          >
            <tr-anchor
              [items]="anchorVisualItems(scenarioVariant)"
              activeId="section-2"
              [expanded]="true"
              expandTrigger="manual"
              [placement]="scenarioVariant === 'tooltip-left' ? 'left' : 'right'"
            />
          </section>
        } @else if (activeScenario === 'layout') {
          <section class="visual-stage-box" style="height:560px;padding:0;overflow:hidden">
            <tr-layout
              mode="normal"
              [leftAside]="{
                mode: 'dock',
                open: scenarioVariant === 'expanded',
                expandedWidth: 240,
                collapsedWidth: 52,
              }"
              [rightAside]="{ mode: 'dock', open: scenarioVariant === 'expanded', expandedWidth: 220 }"
            >
              <div trLayoutLeftAside style="padding:16px;height:100%;background:var(--tr-container-bg-default-2)">
                Session history
              </div>
              <div
                trLayoutHeader
                class="visual-stage-row"
                style="padding:12px 16px;border-bottom:1px solid var(--tr-border-color-default);justify-content:space-between"
              >
                <tr-layout-aside-toggle side="left" /><span style="font-weight:600">TinyRobot Layout</span
                ><tr-layout-aside-toggle side="right" />
              </div>
              <div trLayoutMain style="padding:20px">
                <h3 style="margin:0 0 8px">Conversation workspace</h3>
                <p style="margin:0;color:var(--tr-text-secondary)">Desktop dual-panel layout visual baseline.</p>
              </div>
              <div
                trLayoutFooter
                style="padding:12px 16px;border-top:1px solid var(--tr-border-color-default);color:var(--tr-text-secondary);font-size:13px"
              >
                Layout Footer
              </div>
              <div trLayoutRightAside style="padding:16px;height:100%;background:var(--tr-container-bg-default-2)">
                Side panel
              </div>
            </tr-layout>
          </section>
        } @else if (activeScenario === 'model-selector') {
          <section class="visual-stage-box" [style.min-height]="scenarioVariant === 'open-panel' ? '440px' : null">
            @if (scenarioVariant === 'trigger') {
              <tr-model-selector
                [modelValue]="'deepseek-r1'"
                [models]="visualMockModels"
                [open]="false"
                variant="outline"
              />
            } @else {
              <div>
                <tr-model-selector
                  [modelValue]="'deepseek-r1'"
                  [models]="visualMockModels"
                  [open]="true"
                  [searchable]="true"
                  appendTo="#visual-model-selector-host"
                />
                <div id="visual-model-selector-host" style="position: relative; margin-top: 8px;"></div>
              </div>
            }
          </section>
        } @else if (activeScenario === 'drag-overlay' && scenarioVariant === 'active') {
          <app-drag-overlay-visual />
        } @else if (
          activeScenario === 'attachments' &&
          (scenarioVariant === 'files-and-status' || scenarioVariant === 'no-wrap-end')
        ) {
          <demo-attachments-visual [scenario]="scenarioVariant" />
        } @else {
          <section class="visual-stage-box" data-testid="unknown-visual-scenario">
            <p>No Angular visual fixture registered for "{{ activeScenario }}/{{ scenarioVariant }}".</p>
          </section>
        }
      </div>
    } @else {
      <main
        class="demo-page"
        data-framework="angular"
        [attr.data-scenario]="activeScenario"
        [attr.data-tr-color-mode]="colorMode()"
      >
        <header class="demo-header">
          <h1>
            TinyRobot Multi-Framework Demo
            <span class="demo-badge" data-testid="framework-badge">Angular 20</span>
          </h1>
          <div class="demo-row">
            <span class="demo-output" data-testid="theme-status">{{ colorMode() }}</span>
            <button type="button" data-testid="toggle-theme" (click)="toggleTheme()">Theme: {{ colorMode() }}</button>
          </div>
        </header>

        @if (activeScenarioComponent) {
          <ng-container *ngComponentOutlet="activeScenarioComponent" />
        } @else {
          <section class="demo-card" data-testid="unknown-scenario">
            <h2>Unknown Scenario</h2>
            <p>No Angular harness registered for component "{{ activeScenario }}".</p>
          </section>
        }
      </main>
    }
  `,
})
export class AppComponent {
  private readonly document = inject(DOCUMENT)
  readonly activeScenario: string
  readonly activeScenarioComponent: Type<unknown> | null
  readonly scenarioVariant: string
  readonly isVisualMode: boolean
  readonly colorMode = signal<'light' | 'dark'>('light')
  readonly anchorVisualItems = anchorVisualItems
  readonly icon = IconDeepseek
  readonly sparkles = IconSparkles
  readonly modes = ['light', 'dark'] as const
  readonly visualMockModels = VISUAL_MOCK_MODELS

  constructor() {
    const params = new URLSearchParams(this.document.defaultView?.location.search ?? '')
    this.activeScenario = params.get('component')?.trim() || 'infrastructure'
    this.activeScenarioComponent = ANGULAR_SCENARIOS[this.activeScenario] ?? null
    this.scenarioVariant = params.get('scenario')?.trim() || 'default'
    this.isVisualMode = params.get('visual') === '1'
    this.colorMode.set(params.get('theme') === 'dark' ? 'dark' : 'light')

    effect(() => {
      this.document.documentElement.dataset.trColorMode = this.colorMode()
    })
  }

  toggleTheme() {
    this.colorMode.update((mode) => (mode === 'light' ? 'dark' : 'light'))
  }
}
