const e=`import '@opentiny/tiny-robot-styles'
import { Component, signal } from '@angular/core'
import { TrModelSelectorComponent, type AngularModelSelectorOption } from '@opentiny/tiny-robot-angular'
import { IconAi, IconAtom, IconThink } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'demo-model-selector-basic',
  standalone: true,
  imports: [TrModelSelectorComponent],
  template: \`
    <div class="model-selector-basic-demo">
      <tr-model-selector [modelValue]="model()" [models]="models" (modelValueChange)="model.set($event)" />
      <span class="model-selector-basic-demo__status" aria-live="polite">当前模型：{{ model() }}</span>
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly model = signal<string | null>('general-model')

  readonly models: readonly AngularModelSelectorOption[] = [
    { id: 'general-model', label: '通用模型', icon: IconAi },
    { id: 'reasoning-model', label: '推理模型', icon: IconThink },
    { id: 'lightweight-model', label: '轻量模型', icon: IconAtom },
  ]
}
`;export{e as default};
