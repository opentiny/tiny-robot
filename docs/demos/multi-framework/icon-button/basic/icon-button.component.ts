import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TrIconButtonDirective, TrSvgIconDirective } from '@opentiny/tiny-robot-angular'
import { IconEditPen } from '@opentiny/tiny-robot-svgs/raw'
import '@opentiny/tiny-robot-styles/index.css'

@Component({
  selector: 'demo-icon-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrIconButtonDirective, TrSvgIconDirective],
  template: `
    <button
      trIconButton
      type="button"
      aria-label="编辑消息"
      [attr.aria-expanded]="editing()"
      [size]="36"
      [svgSize]="18"
      (click)="editing.set(!editing())"
    >
      <svg [trSvgIcon]="icon"></svg>
    </button>
    @if (editing()) {
      <p>
        <label>消息 <input value="会议改到周五" /></label>
      </p>
    }
  `,
})
export class IconButtonExample {
  readonly editing = signal(false)
  readonly icon = IconEditPen
}
