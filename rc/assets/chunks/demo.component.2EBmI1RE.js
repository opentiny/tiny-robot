const e=`import '@opentiny/tiny-robot-styles'
import { Component, computed, signal } from '@angular/core'
import {
  TrModelSelectorComponent,
  type AngularModelSelectorSelectionChangeEvent,
  type ModelSelectorFeatureValues,
} from '@opentiny/tiny-robot-angular'
import { initialFeatureValues, models } from './data'

@Component({
  selector: 'demo-model-selector-reasoning-effort',
  standalone: true,
  imports: [TrModelSelectorComponent],
  template: \`
    <div class="model-selector-feature-demo">
      <div class="model-selector-feature-demo__result">
        <div>当前模型的有效值 · featureValues</div>
        <pre aria-live="polite">{{ formattedValues() }}</pre>
      </div>
      <div class="model-selector-feature-demo__actions">
        @for (version of [demoVersion()]; track version) {
          <tr-model-selector
            defaultValue="a"
            [models]="models"
            [defaultFeatureValues]="initialFeatureValues"
            [closeOnSelect]="false"
            (selectionChange)="handleChange($event)"
          />
        }
        <button type="button" class="model-selector-feature-demo__reset" (click)="reset()">重置示例</button>
      </div>
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly models = models
  readonly initialFeatureValues = initialFeatureValues
  readonly featureValues = signal<ModelSelectorFeatureValues>(initialFeatureValues)
  readonly demoVersion = signal(0)
  readonly formattedValues = computed(() => JSON.stringify(this.featureValues(), null, 2))

  handleChange(event: AngularModelSelectorSelectionChangeEvent) {
    this.featureValues.set(event.current.featureValues)
  }

  reset() {
    this.demoVersion.update((version) => version + 1)
    this.featureValues.set(initialFeatureValues)
  }
}
`;export{e as default};
