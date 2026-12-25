import { Directive, booleanAttribute, computed, input } from '@angular/core'
import { DEFAULT_ICON_BUTTON_SIZE, DEFAULT_ICON_SIZE, toCssUnit } from '@opentiny/tiny-robot-core/icon-button'

@Directive({
  selector: 'button[trIconButton]',
  host: {
    class: 'tr-icon-button tr-icon-button--sized-icon',
    '[class.rounded]': 'rounded()',
    '[style.width]': 'buttonSize()',
    '[style.height]': 'buttonSize()',
    '[style.--tr-icon-button-icon-size]': 'iconSize()',
  },
})
export class TrIconButtonDirective {
  readonly size = input<string | number>(DEFAULT_ICON_BUTTON_SIZE)
  readonly svgSize = input<string | number>(DEFAULT_ICON_SIZE)
  readonly rounded = input(false, { transform: booleanAttribute })

  protected readonly buttonSize = computed(() => toCssUnit(this.size()))
  protected readonly iconSize = computed(() => toCssUnit(this.svgSize()))
}
