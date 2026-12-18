const e=`import '@opentiny/tiny-robot-styles'
import { Component, signal } from '@angular/core'
import {
  TrModelSelectorComponent,
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
} from '@opentiny/tiny-robot-angular'
import { models } from './data'

@Component({
  selector: 'demo-model-selector-slots',
  standalone: true,
  imports: [
    TrModelSelectorComponent,
    TrModelSelectorHeaderDirective,
    TrModelSelectorItemDirective,
    TrModelSelectorEmptyDirective,
    TrModelSelectorFooterDirective,
  ],
  template: \`
    <div class="model-selector-slots-demo">
      <tr-model-selector
        [modelValue]="model()"
        [models]="models"
        [searchable]="true"
        searchPlaceholder="搜索模型"
        panelClass="model-selector-custom-panel"
        (modelValueChange)="model.set($event)"
      >
        <ng-template trModelSelectorHeader let-query="query">
          <div class="model-selector-slots-demo__header">
            <strong>选择工作模型</strong>
            <small>{{ query ? '正在搜索：' + query : '根据当前任务选择合适的模型' }}</small>
          </div>
        </ng-template>

        <ng-template trModelSelectorItem let-option="option" let-selected="selected">
          <span class="model-selector-slots-demo__item">
            <span>
              <strong>{{ option.label }}</strong>
              <small>{{ option.description }}</small>
            </span>
            @if (selected) {
              <span class="model-selector-slots-demo__selected">当前</span>
            }
          </span>
        </ng-template>

        <ng-template trModelSelectorEmpty let-query="query">
          <span class="model-selector-slots-demo__empty">没有找到“{{ query }}”，请尝试其他关键词。</span>
        </ng-template>

        <ng-template trModelSelectorFooter let-option="option" let-close="close">
          <div class="model-selector-slots-demo__footer">
            <small>已选择：{{ option?.label ?? '暂无' }}</small>
            <button type="button" (click)="close()">完成</button>
          </div>
        </ng-template>
      </tr-model-selector>
    </div>
  \`,
  styles: \`
    /* @example-styles */
  \`,
})
export class Demo {
  readonly model = signal<string | null>('general-pro')
  readonly models = models
}
`;export{e as default};
