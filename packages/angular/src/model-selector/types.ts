import type { TemplateRef } from '@angular/core'
import type { Placement } from '@opentiny/tiny-robot-core/dom'
import type {
  ModelSelectorEmptyContext,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorField,
  ModelSelectorFieldBase,
  ModelSelectorFilterMethod,
  ModelSelectorFooterContext,
  ModelSelectorItemContext,
  ModelSelectorOption,
  ModelSelectorPanelClass,
  ModelSelectorPanelContext,
  ModelSelectorSize,
  ModelSelectorSnapshot,
  ModelSelectorTriggerContext,
  ModelSelectorTriggerTextContext,
  ModelSelectorVariant,
} from '@opentiny/tiny-robot-core/model-selector'
import type { RawSvgIconDescriptor } from '@opentiny/tiny-robot-svgs/raw'

export type {
  ModelSelectorVariant,
  ModelSelectorSize,
  ModelSelectorPanelClass,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorFieldBase,
  ModelSelectorField,
  ModelSelectorSnapshot,
  ModelSelectorEmptyContext,
  Placement,
}

export type AngularModelSelectorIcon = RawSvgIconDescriptor | TemplateRef<unknown>
export type AngularModelSelectorOption = ModelSelectorOption<AngularModelSelectorIcon>
export type AngularModelSelectorFilterMethod = ModelSelectorFilterMethod<AngularModelSelectorIcon>
export type AngularModelSelectorTriggerTextContext = ModelSelectorTriggerTextContext<AngularModelSelectorIcon>

export interface AngularModelSelectorSelectionChangeEvent {
  current: ModelSelectorSnapshot
  previous: ModelSelectorSnapshot
}

export interface AngularModelSelectorTriggerTemplateContext extends ModelSelectorTriggerContext<AngularModelSelectorIcon> {
  $implicit: AngularModelSelectorOption | null
}

export interface AngularModelSelectorItemTemplateContext extends ModelSelectorItemContext<AngularModelSelectorIcon> {
  $implicit: AngularModelSelectorOption
}

export interface AngularModelSelectorEmptyTemplateContext extends ModelSelectorEmptyContext {
  $implicit: string
}

export interface AngularModelSelectorHeaderTemplateContext extends ModelSelectorPanelContext<AngularModelSelectorIcon> {
  $implicit: AngularModelSelectorOption | null
}

export interface AngularModelSelectorFooterTemplateContext extends ModelSelectorFooterContext<AngularModelSelectorIcon> {
  $implicit: AngularModelSelectorOption | null
}
