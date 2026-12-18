const e=`import '@opentiny/tiny-robot-styles'
import { Component } from '@angular/core'
import { TrModelSelectorComponent, type AngularModelSelectorTriggerTextContext } from '@opentiny/tiny-robot-angular'
import { models } from './data'

@Component({
  selector: 'demo-model-selector-trigger-text',
  standalone: true,
  imports: [TrModelSelectorComponent],
  template: \`
    <div class="model-selector-trigger-text-demo">
      <tr-model-selector defaultValue="general-model" [models]="models" [renderTriggerText]="renderTriggerText" />
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly models = models

  readonly renderTriggerText = ({ model, featureValues }: AngularModelSelectorTriggerTextContext) =>
    featureValues.search ? \`\${model.label} · 联网\` : model.label
}
`;export{e as default};
