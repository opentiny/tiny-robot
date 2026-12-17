import { Component } from '@angular/core'
import { label } from './shared/label'

@Component({ template: '<p>{{ label }}</p>' })
export default class Counter {
  label = label
}
