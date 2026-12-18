const e=`import '@opentiny/tiny-robot-styles'
import { Component, signal } from '@angular/core'
import {
  TrModelSelectorComponent,
  TrModelSelectorTriggerDirective,
  TrSvgIconDirective,
} from '@opentiny/tiny-robot-angular'
import { IconArrowDown } from '@opentiny/tiny-robot-svgs/raw'
import { models } from './data'

@Component({
  selector: 'demo-model-selector-icon-trigger',
  standalone: true,
  imports: [TrModelSelectorComponent, TrModelSelectorTriggerDirective, TrSvgIconDirective],
  template: \`
    <div class="model-selector-trigger-demo">
      <tr-model-selector [modelValue]="model()" [models]="models" (modelValueChange)="model.set($event)">
        <ng-template trModelSelectorTrigger let-text="text" let-open="open">
          <span class="model-selector-trigger-demo__content">
            <span class="model-selector-trigger-demo__badge" aria-hidden="true">AI</span>
            <span class="model-selector-trigger-demo__label">{{ text }}</span>
            <svg
              [trSvgIcon]="arrowDownIcon"
              class="model-selector-trigger-demo__arrow"
              [class.is-open]="open"
              aria-hidden="true"
              focusable="false"
            ></svg>
          </span>
        </ng-template>
      </tr-model-selector>
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly model = signal<string | null>('general-model')
  readonly models = models
  readonly arrowDownIcon = IconArrowDown
}
`;export{e as default};
