const e=`import '@opentiny/tiny-robot-styles'
import { Component, signal } from '@angular/core'
import { TrModelSelectorComponent, type AngularModelSelectorOption } from '@opentiny/tiny-robot-angular'
import { IconAi, IconAtom, IconThink } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'demo-model-selector-search-and-group',
  standalone: true,
  imports: [TrModelSelectorComponent],
  template: \`
    <div class="model-selector-search-demo">
      <tr-model-selector
        [modelValue]="model()"
        [models]="models"
        [searchable]="true"
        searchPlaceholder="搜索名称、能力或分组"
        (modelValueChange)="model.set($event)"
      />
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly model = signal<string | null>('general-pro')

  readonly models: readonly AngularModelSelectorOption[] = [
    {
      id: 'general-pro',
      label: '通用模型 Pro',
      description: '适合问答、写作和代码生成',
      group: '通用模型',
      icon: IconAi,
    },
    {
      id: 'general-fast',
      label: '通用模型 Fast',
      description: '低延迟，适合高频交互',
      group: '通用模型',
      icon: IconAtom,
    },
    {
      id: 'reasoning-pro',
      label: '推理模型 Pro',
      description: '适合数学和复杂分析',
      group: '推理模型',
      icon: IconThink,
    },
    {
      id: 'reasoning-preview',
      label: '推理模型 Preview',
      description: '当前工作区暂不可用',
      group: '推理模型',
      disabled: true,
      icon: IconThink,
    },
  ]
}
`;export{e as default};
