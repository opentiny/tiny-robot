const e=`import '@opentiny/tiny-robot-styles'
import { Component } from '@angular/core'
import { TrModelSelectorComponent } from '@opentiny/tiny-robot-angular'
import { models, sizes, variants } from './data'

@Component({
  selector: 'demo-model-selector-variants',
  standalone: true,
  imports: [TrModelSelectorComponent],
  template: \`
    <div class="model-selector-variants-demo">
      <section class="model-selector-variants-demo__group">
        <h4>尺寸</h4>
        <div class="model-selector-variants-demo__list">
          @for (size of sizes; track size.value) {
            <div class="model-selector-variants-demo__item">
              <span>{{ size.label }}</span>
              <tr-model-selector [models]="models" defaultValue="general-model" [size]="size.value" />
            </div>
          }
        </div>
      </section>

      <section class="model-selector-variants-demo__group">
        <h4>外观</h4>
        <div class="model-selector-variants-demo__list">
          @for (variant of variants; track variant.value) {
            <div class="model-selector-variants-demo__item">
              <span>{{ variant.label }}</span>
              <tr-model-selector [models]="models" defaultValue="general-model" [variant]="variant.value" />
            </div>
          }
        </div>
      </section>
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly models = models
  readonly sizes = sizes
  readonly variants = variants
}
`;export{e as default};
