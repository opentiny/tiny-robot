import { expectTypeOf } from 'vitest'
import {
  completionToTraceItems,
  createCompletionTraceAdapter,
  createCompletionTraceCollector,
  createCompletionTracePlugin,
} from '../index'
import type { CompletionTraceAdapter, CompletionTraceCollector, TraceItem, TraceSink } from '../index'
import type { ChatCompletion as SDKCompletion, ChatCompletionChunk as SDKChunk } from 'openai/resources'
import type { ChatResponseChunk, CreateMessageEngineOptions, MessageEnginePlugin } from '../core'
import type { ChatCompletion as VueCompletion, UseMessageOptions, UseMessagePlugin } from '../index'

expectTypeOf(completionToTraceItems).returns.toEqualTypeOf<TraceItem[]>()
expectTypeOf(createCompletionTraceAdapter()).toMatchTypeOf<CompletionTraceAdapter>()
expectTypeOf(createCompletionTraceCollector()).toMatchTypeOf<CompletionTraceCollector>()
expectTypeOf(createCompletionTracePlugin).parameter(0).toMatchTypeOf<TraceSink>()

declare const sdkCompletion: SDKCompletion
declare const sdkChunks: SDKChunk[]
declare const coreResponse: ChatResponseChunk
declare const vueCompletion: VueCompletion
completionToTraceItems({ completion: sdkCompletion })
completionToTraceItems({ completion: sdkChunks })
completionToTraceItems({ completion: coreResponse })
completionToTraceItems({ completion: vueCompletion })
createCompletionTraceAdapter().convert({ completion: sdkChunks })
createCompletionTraceCollector().pushChunk(coreResponse)
createCompletionTraceCollector().complete(sdkCompletion)

const sink: TraceSink = {
  record(event) {
    if (event.type === 'request.ended') expectTypeOf(event.durationMs).toBeNumber()
  },
}
expectTypeOf(sink).toMatchTypeOf<NonNullable<CreateMessageEngineOptions['trace']>>()
expectTypeOf(sink).toMatchTypeOf<NonNullable<UseMessageOptions['trace']>>()
declare const corePrepared: Parameters<NonNullable<MessageEnginePlugin['onRequestPrepared']>>[0]
declare const vuePrepared: Parameters<NonNullable<UseMessagePlugin['onRequestPrepared']>>[0]
// @ts-expect-error Prepared request bodies are readonly.
corePrepared.requestBody.messages[0].content = 'modified'
// @ts-expect-error Vue exposes the same readonly request contract.
vuePrepared.requestBody.messages[0].content = 'modified'
declare const item: TraceItem
// @ts-expect-error Snapshot metadata is readonly.
item.meta!.traceRequestId = 'modified'
