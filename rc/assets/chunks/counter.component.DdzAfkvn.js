const t=`import { Component, signal } from '@angular/core'

@Component({
  selector: 'demo-counter',
  standalone: true,
  template: '<button type="button" class="framework-counter" (click)="increment()">点击次数：{{ count() }}</button>',
  styles: \`
    /* @example-styles */
  \`,
})
export class Counter {
  readonly count = signal(0)

  increment() {
    this.count.update((value) => value + 1)
  }
}
`;export{t as default};
