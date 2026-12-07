import type { InjectionKey } from 'vue'

export interface SenderInternalContext {
  checkOverflow: () => void
}

export const SENDER_INTERNAL_CONTEXT_KEY: InjectionKey<SenderInternalContext> = Symbol('sender-internal-context')
