import { IconButton, TrIconButton, type IconButtonProps } from '@opentiny/tiny-robot'
import { IconEditPen } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const numericProps = { icon: IconEditPen, size: 36, svgSize: 18 } satisfies IconButtonProps
const cssUnitProps = { icon: h('svg'), size: '2.5rem', svgSize: '1.25rem', rounded: true } satisfies IconButtonProps

const originalProps: Pick<InstanceType<typeof IconButton>['$props'], keyof IconButtonProps> = numericProps
const prefixedProps: Pick<InstanceType<typeof TrIconButton>['$props'], keyof IconButtonProps> = cssUnitProps

void originalProps
void prefixedProps
