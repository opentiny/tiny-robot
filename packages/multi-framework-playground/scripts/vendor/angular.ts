export * from '@angular/core'
export * from '@angular/compiler'
export * from '@angular/platform-browser'
export * from '@angular/common'
export * from '@angular/common/http'

// The shared bundle gives runtime exports precedence where the packages overlap.
export {
  Attribute,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Directive,
  DOCUMENT,
  NO_ERRORS_SCHEMA,
  Type,
  VERSION,
  Version,
  ViewEncapsulation,
} from '@angular/core'
export { ɵgetDOM } from '@angular/platform-browser'
