import type { TemplateRef } from '@angular/core'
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
  Placement,
} from '@opentiny/tiny-robot-core'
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

export const RAW_SVG_ICON_BRAND = Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')

export function isRawSvgIconDescriptor(value: unknown): value is RawSvgIconDescriptor {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Record<PropertyKey, unknown>)[RAW_SVG_ICON_BRAND] === true &&
    'innerHtml' in value &&
    'attrs' in value &&
    typeof (value as RawSvgIconDescriptor).attrs === 'object' &&
    (value as RawSvgIconDescriptor).attrs !== null &&
    typeof (value as RawSvgIconDescriptor).innerHtml === 'string'
  )
}
