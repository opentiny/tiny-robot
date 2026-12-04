import { expectTypeOf } from 'vitest'
import {
  completionToTraceItems,
  createCompletionTraceAdapter,
  createCompletionTraceCollector,
  createCompletionTracePlugin,
} from '../index'
import type { CompletionTraceAdapter, CompletionTraceCollector, TraceItem } from '../index'

expectTypeOf(completionToTraceItems).returns.toEqualTypeOf<TraceItem[]>()
expectTypeOf(createCompletionTraceAdapter()).toMatchTypeOf<CompletionTraceAdapter>()
expectTypeOf(createCompletionTraceCollector()).toMatchTypeOf<CompletionTraceCollector>()
expectTypeOf(createCompletionTracePlugin).parameter(0).toMatchTypeOf<CompletionTraceCollector>()
