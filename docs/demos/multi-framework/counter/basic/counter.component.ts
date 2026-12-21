import { Component, signal } from '@angular/core'
import './style.css'

@Component({
  selector: 'demo-counter',
  standalone: true,
  template: '<button type="button" class="framework-counter" (click)="increment()">点击次数：{{ count() }}</button>',
})
export class Counter {
  readonly count = signal(0)

  increment() {
    this.count.update((value) => value + 1)
  }
}
