import type { Type } from '@angular/core'
import type { ComponentType } from 'react'
import type { Component } from 'vue'

export type DemoRegistry = Readonly<
  Record<
    string,
    {
      vue?: () => Promise<Component>
      react?: () => Promise<ComponentType>
      angular?: () => Promise<Type<unknown>>
    }
  >
>
