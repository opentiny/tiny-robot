import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TrIconButtonDirective, TrSvgIconDirective } from '@opentiny/tiny-robot-angular'
import { IconEditPen } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'app-icon-button-scenario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrIconButtonDirective, TrSvgIconDirective],
  template: `
    <section class="demo-card">
      <h2>Icon buttons</h2>
      <div class="demo-row">
        <button type="button">Before icon buttons</button>
        <button
          trIconButton
          type="button"
          aria-label="Edit message"
          [size]="36"
          [svgSize]="18"
          (click)="editClicks.set(editClicks() + 1)"
        >
          <svg [trSvgIcon]="editIcon" data-testid="icon-button-edit-icon"></svg>
        </button>
        <button
          trIconButton
          type="button"
          aria-label="Edit locked message"
          disabled
          (click)="disabledClicks.set(disabledClicks() + 1)"
        >
          <svg [trSvgIcon]="editIcon"></svg>
        </button>
        <button type="button">After icon buttons</button>
        <button trIconButton type="button" aria-label="Mark message" size="2.5rem" svgSize="1.25rem" rounded>
          <svg role="img" style="width: 12px; height: 14px; font-size: 10px" aria-label="Diamond" viewBox="0 0 24 24">
            <path d="M12 2 22 12 12 22 2 12Z" />
          </svg>
        </button>
      </div>
      <div class="demo-row">
        <span
          >Edit activations <output data-testid="icon-button-edit-clicks">{{ editClicks() }}</output></span
        >
        <span
          >Locked edit activations
          <output data-testid="icon-button-disabled-clicks">{{ disabledClicks() }}</output></span
        >
      </div>
    </section>
  `,
})
export class IconButtonScenarioComponent {
  protected readonly editIcon = IconEditPen
  protected readonly editClicks = signal(0)
  protected readonly disabledClicks = signal(0)
}
