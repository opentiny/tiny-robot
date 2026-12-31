import {
  Layout,
  TrLayout,
  LayoutAsideToggle,
  TrLayoutAsideToggle,
  LayoutProxyScrollbar,
  TrLayoutProxyScrollbar,
  type LayoutProps,
  type LayoutAsideOpenDetail,
  type LayoutAsideOpenValue,
  type LayoutEmits,
  type LayoutSlots,
  type LayoutScrollTarget,
  type LayoutFloatingState,
  type LayoutFloatingResizeDetail,
} from '@opentiny/tiny-robot'
import { h, type App } from 'vue'

const state: LayoutFloatingState = { placement: 'top-left', offsetX: 24, offsetY: 24, width: 420, height: 340 }
const normal: LayoutProps = { mode: 'normal', leftAside: { open: false }, rightAside: { defaultOpen: true } }
const floating: LayoutProps = {
  mode: 'floating',
  floatingState: state,
  floatingOptions: { minWidth: 320, minHeight: 240 },
}
const uncontrolled: LayoutProps = { mode: 'floating', defaultFloatingState: state }
const rootProps: InstanceType<typeof Layout>['$props'] = normal
const aliasProps: InstanceType<typeof TrLayout>['$props'] = floating
const slots: LayoutSlots = {
  main: () => h('div', 'Main'),
  'left-aside': () => h('nav'),
  'right-aside': () => h('section'),
  header: () => h('header'),
  footer: () => h('footer'),
}
const toggle: InstanceType<typeof LayoutAsideToggle>['$props'] = { side: 'left' }
declare const element: HTMLElement
const targets: LayoutScrollTarget[] = [element, { $el: element }, null, undefined]
const scrollbar: InstanceType<typeof LayoutProxyScrollbar>['$props'] = { scrollTarget: targets[0] }
const compoundToggle: InstanceType<typeof Layout.AsideToggle>['$props'] = { side: 'right' }
const compoundScrollbar: InstanceType<typeof Layout.ProxyScrollbar>['$props'] = { scrollTarget: targets[1] }
declare const emit: LayoutEmits
const events: Pick<
  InstanceType<typeof TrLayout>['$props'],
  'onAside-open-change' | 'onLeft-aside-open-change' | 'onFloating-resize-end'
> = {
  'onAside-open-change': (detail: LayoutAsideOpenDetail) => void detail.side,
  'onLeft-aside-open-change': (detail: LayoutAsideOpenValue) => void detail.open,
  'onFloating-resize-end': (detail: LayoutFloatingResizeDetail) => void detail.handle,
}
const asideArgs: LayoutEmits['aside-open-change'] = [{ side: 'right', open: true }]
const resizeArgs: Pick<
  LayoutEmits,
  'left-aside-resize' | 'right-aside-resize-end' | 'update:floatingState' | 'floating-drag-end'
> = {
  'left-aside-resize': [{ expandedWidth: 240 }],
  'right-aside-resize-end': [{ expandedWidth: 320 }],
  'update:floatingState': [state],
  'floating-drag-end': [state],
}
// @ts-expect-error Aside toggles accept only the two public sides.
const invalidSide: InstanceType<typeof LayoutAsideToggle>['$props'] = { side: 'middle' }
const controlledNormal: LayoutProps = { mode: 'normal', floatingState: state }
// @ts-expect-error only floating mode accepts a default geometry.
const invalidNormal: LayoutProps = { mode: 'normal', defaultFloatingState: state }
// @ts-expect-error controlled and default floating state are mutually exclusive.
const mixedControl: LayoutProps = { mode: 'floating', floatingState: state, defaultFloatingState: state }
// @ts-expect-error the side-specific payload is an object, not a boolean.
const invalidPayload: LayoutEmits['left-aside-open-change'] = [true]
declare const app: App
Layout.install(app)
TrLayoutAsideToggle.install(app)
TrLayoutProxyScrollbar.install(app)
void [
  normal,
  floating,
  uncontrolled,
  rootProps,
  aliasProps,
  slots,
  toggle,
  scrollbar,
  compoundToggle,
  compoundScrollbar,
  resizeArgs,
  invalidSide,
  events,
  asideArgs,
  controlledNormal,
  invalidNormal,
  mixedControl,
  invalidPayload,
  emit,
]
void [Layout.AsideToggle, Layout.ProxyScrollbar, TrLayout.AsideToggle, TrLayout.ProxyScrollbar]
