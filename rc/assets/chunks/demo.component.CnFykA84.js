const e=`import '@opentiny/tiny-robot-styles'
import { Component, signal } from '@angular/core'
import { TrModelSelectorComponent } from '@opentiny/tiny-robot-angular'
import { models } from './data'

@Component({
  selector: 'demo-model-selector-controlled',
  standalone: true,
  imports: [TrModelSelectorComponent],
  template: \`
    <div class="model-selector-controlled-demo">
      <tr-model-selector
        [modelValue]="model()"
        [open]="open()"
        [models]="models"
        (modelValueChange)="model.set($event)"
        (openChange)="open.set($event)"
      />
      <button type="button" class="model-selector-controlled-demo__toggle" (click)="toggleOpen()">
        {{ open() ? '收起面板' : '展开面板' }}
      </button>
      <span class="model-selector-controlled-demo__status" aria-live="polite">
        模型：{{ model() }} · 面板：{{ open() ? '展开' : '收起' }}
      </span>
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly model = signal<string | null>('general-model')
  readonly open = signal(false)
  readonly models = models

  toggleOpen() {
    this.open.update((prev) => !prev)
  }
}
`;export{e as default};
