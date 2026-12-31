import { DEFAULT_INPUT, DEFAULT_SELECTION } from '../defaults'
import { bindVanillaLocale, VANILLA_DEFAULT_LOCALE_VIEW, wrapVanillaLocaleView } from '../../locale/service'
import type { VanillaLocaleView } from '../../locale/types'
import { QuickAssistStageError } from './errors'
import { copyContext, snapshotContextData } from '../context/value'
import { createContextModule } from '../context'
import { getSelectionLineAnchors, observeAnchor, getSnapshotRect, positionElement } from '../positioning'
import { createRecommendationResolver } from '../recommendation'
import { captureSelectionSnapshot, createSelectionController, isDefaultTextValid } from '../selection'
import { expandShortcut, getActivationRect, observeActivationPosition } from '../positioning/activation'
import { createQuickAssistUI } from '../ui'
import type {
  QuickAssistActivation,
  QuickAssistContextModule,
  QuickAssistExplicitTextOptions,
  QuickAssistRecommendationModule,
  QuickAssistSelectionModule,
  QuickAssistSession,
  QuickAssistUI,
  ResolvedQuickAssistCopy,
  ResolvedQuickAssistOptions,
} from './types'
import type {
  AIRequest,
  QuickAssistActivationInput,
  QuickAssistAnchorShortcut,
  QuickAssistSelectionSource,
  QuickAssistCloseReason,
  QuickAssistEvent,
  QuickAssistErrorStage,
  QuickAssistInstance,
  QuickAssistOptions,
  SelectionSnapshot,
  Suggestion,
} from '../types'

function currentDocument(options: QuickAssistOptions): Document {
  const root = options.root ?? (typeof document === 'undefined' ? undefined : document)
  if (!root) throw new Error('QuickAssist requires a Document root')
  if (root.nodeType !== 9) throw new Error('QuickAssist root must be a Document')
  return root
}

function resolveQuickAssistCopy(
  explicit: QuickAssistExplicitTextOptions,
  rawView: VanillaLocaleView,
): ResolvedQuickAssistCopy {
  const view = wrapVanillaLocaleView(rawView)
  return {
    triggerLabel: explicit.triggerLabel ?? view.t('quickAssist.triggerLabel'),
    inputPlaceholder: explicit.inputPlaceholder ?? view.t('quickAssist.inputPlaceholder'),
    inputAriaLabel: explicit.inputAriaLabel ?? view.t('quickAssist.inputAriaLabel'),
    submitLabel: explicit.submitLabel ?? view.t('quickAssist.submitLabel'),
    maxLengthExceededMessage: explicit.maxLengthExceededMessage ?? view.t('quickAssist.maxLengthExceededMessage'),
    maxTextLengthExceededMessage:
      explicit.maxTextLengthExceededMessage ?? view.t('quickAssist.maxTextLengthExceededMessage'),
    suggestionsAriaLabel: view.t('quickAssist.suggestionsAriaLabel'),
    loading: explicit.loading ?? view.t('quickAssist.loading'),
    empty: explicit.empty ?? view.t('quickAssist.empty'),
    error: explicit.error ?? view.t('quickAssist.error'),
    domLang: view.domLang,
    domDir: view.domDir,
  }
}

function normalizeOptions(input: QuickAssistOptions): ResolvedQuickAssistOptions {
  if (!input || typeof input !== 'object') throw new Error('QuickAssist options must be an object')
  if (!input.adapter || typeof input.adapter.submit !== 'function') {
    throw new Error('QuickAssist requires an adapter with a submit function')
  }
  if (
    input.i18n !== undefined &&
    (!input.i18n ||
      typeof input.i18n !== 'object' ||
      typeof input.i18n.getSnapshot !== 'function' ||
      typeof input.i18n.subscribe !== 'function')
  ) {
    throw new Error('QuickAssist i18n must be a valid I18nSource')
  }
  if (input.validateSuggestion !== undefined && typeof input.validateSuggestion !== 'function') {
    throw new Error('QuickAssist validateSuggestion must be a function')
  }
  const maxSuggestions = input.maxSuggestions ?? 2
  if (!Number.isInteger(maxSuggestions) || maxSuggestions <= 0) {
    throw new Error('QuickAssist maxSuggestions must be a positive integer')
  }
  const inputOptions = {
    maxRows: input.input?.maxRows ?? DEFAULT_INPUT.maxRows,
    maxLength: input.input?.maxLength ?? undefined,
    autoFill: input.input?.autoFill ?? DEFAULT_INPUT.autoFill,
    placeholder: input.input?.placeholder,
    ariaLabel: input.input?.ariaLabel,
    submitLabel: input.input?.submitLabel,
    maxLengthExceededMessage: input.input?.maxLengthExceededMessage,
  }
  if (!Number.isInteger(inputOptions.maxRows) || inputOptions.maxRows <= 0) {
    throw new Error('QuickAssist input.maxRows must be a positive integer')
  }
  if (
    inputOptions.maxLength !== undefined &&
    (!Number.isInteger(inputOptions.maxLength) || inputOptions.maxLength <= 0)
  ) {
    throw new Error('QuickAssist input.maxLength must be a positive integer')
  }
  if (typeof inputOptions.autoFill !== 'boolean') throw new Error('QuickAssist input.autoFill must be a boolean')
  const selectionInput = input.selection ?? {}
  if (selectionInput.validateActivation !== undefined && typeof selectionInput.validateActivation !== 'function') {
    throw new Error('QuickAssist selection.validateActivation must be a function')
  }
  const forwardOnly = selectionInput.forwardOnly ?? true
  if (typeof forwardOnly !== 'boolean') {
    throw new Error('QuickAssist selection.forwardOnly must be a boolean')
  }
  const maxTextLength =
    selectionInput.maxTextLength === undefined ? DEFAULT_SELECTION.maxTextLength : selectionInput.maxTextLength
  if (maxTextLength !== null && (!Number.isInteger(maxTextLength) || maxTextLength <= 0)) {
    throw new Error('QuickAssist selection.maxTextLength must be a positive integer or null')
  }
  const triggerInput = input.trigger ?? {}
  const showDelay = triggerInput.showDelay ?? 0
  if (!Number.isInteger(showDelay) || showDelay < 0) {
    throw new Error('QuickAssist trigger.showDelay must be a non-negative integer')
  }
  const offset = triggerInput.offset ?? 8
  if (!Number.isFinite(offset) || offset < 0) {
    throw new Error('QuickAssist trigger.offset must be a non-negative number')
  }
  if (
    !['top', 'bottom', 'auto', 'top-start', 'top-end', 'bottom-start', 'bottom-end'].includes(
      triggerInput.placement ?? 'bottom-end',
    )
  ) {
    throw new Error('Invalid QuickAssist trigger.placement')
  }
  const nearbyInput = input.nearbyContext ?? {}
  const nearbyMaxLength = nearbyInput.maxLength ?? 500
  if (!Number.isInteger(nearbyMaxLength) || nearbyMaxLength <= 0) {
    throw new Error('QuickAssist nearbyContext.maxLength must be a positive integer')
  }
  const explicitText: QuickAssistExplicitTextOptions = {
    triggerLabel: triggerInput.label,
    inputPlaceholder: inputOptions.placeholder,
    inputAriaLabel: inputOptions.ariaLabel,
    submitLabel: inputOptions.submitLabel,
    maxLengthExceededMessage: inputOptions.maxLengthExceededMessage,
    maxTextLengthExceededMessage: selectionInput.maxTextLengthExceededMessage,
    loading: input.messages?.loading,
    empty: input.messages?.empty,
    error: input.messages?.error,
  }
  return {
    ...input,
    root: currentDocument(input),
    enabled: input.enabled ?? true,
    include: [...(input.include ?? [])],
    exclude: [...(input.exclude ?? [])],
    maxSuggestions,
    explicitText,
    input: inputOptions,
    selection: {
      forwardOnly,
      maxTextLength,
      maxTextLengthExceededMessage: selectionInput.maxTextLengthExceededMessage,
      validate: selectionInput.validate,
      validateActivation: selectionInput.validateActivation,
    },
    trigger: {
      label: triggerInput.label,
      showDelay,
      offset,
      placement: triggerInput.placement ?? 'bottom-end',
    },
    nearbyContext: {
      maxLength: nearbyMaxLength,
      blockSelectors: [...(nearbyInput.blockSelectors ?? [])],
    },
    messages: input.messages ? { ...input.messages } : undefined,
  }
}

function asError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}

function stageOf(error: unknown): QuickAssistErrorStage {
  return error instanceof QuickAssistStageError ? error.stage : 'context'
}

function snapshotOf(activation: QuickAssistActivation): SelectionSnapshot | null {
  return activation.selection ?? null
}

function normalizeActivation(activation: QuickAssistActivation): QuickAssistActivation {
  const snapshot = snapshotOf(activation)
  if (!snapshot) return activation
  return {
    source: activation.source,
    text: activation.text ?? snapshot.text,
    rect: activation.rect ?? snapshot.rect,
    anchorElement: activation.anchorElement ?? snapshot.anchorElement,
    selection: snapshot,
  }
}

/** Framework-free QuickAssist orchestration and lifecycle. */
export function createQuickAssist(input: QuickAssistOptions): QuickAssistInstance {
  let rawOptions: QuickAssistOptions = { ...input }
  let resolved: ResolvedQuickAssistOptions
  try {
    resolved = normalizeOptions(rawOptions)
  } catch (error) {
    try {
      input?.onEvent?.({ type: 'error', sessionId: 0, stage: 'config', error: asError(error) })
    } catch {
      // Config reporting must not replace the actionable initialization error.
    }
    throw error
  }
  let destroyed = false
  let enabled = false
  let disablingVersion: number | undefined
  let nextSessionId = 0
  let session: QuickAssistSession | null = null
  let triggerElement: HTMLElement | null = null
  let triggerTimer: ReturnType<typeof setTimeout> | undefined
  let pointerDown = false
  let anchorCleanup: (() => void) | undefined
  let invalidationCleanup: (() => void) | undefined
  interface StagedLocaleSubscription {
    getLatestView: () => VanillaLocaleView
    activate: () => void
    deactivate: () => void
    release: () => void
  }
  let activeLocaleSubscription: StagedLocaleSubscription | undefined
  let currentLocaleView: VanillaLocaleView = VANILLA_DEFAULT_LOCALE_VIEW
  let currentCopy: ResolvedQuickAssistCopy = resolveQuickAssistCopy(resolved.explicitText, currentLocaleView)
  const manualOwner = {}
  interface SourceRegistration {
    source: QuickAssistSelectionSource
    generation: number
    active: boolean
    lastIdentity?: string
  }
  const sources = new Set<SourceRegistration>()
  let unsubscribeSelection: (() => void) | undefined
  let unsubscribeSelectionClear: (() => void) | undefined
  let optionsVersion = 0
  let selectionModule: QuickAssistSelectionModule
  let contextModule: QuickAssistContextModule
  let recommendationModule: QuickAssistRecommendationModule
  let ui: QuickAssistUI

  const emit = (event: QuickAssistEvent, allowAfterDestroy = false): void => {
    if (destroyed && !allowAfterDestroy) return
    try {
      resolved.onEvent?.(event)
    } catch {
      // Telemetry must never break UI cleanup or recursively report callback failures.
    }
  }

  const emitError = (sessionId: number, stage: QuickAssistErrorStage, error: unknown): void => {
    if (destroyed) return
    emit({ type: 'error', sessionId, stage, error: asError(error) })
  }

  const isCurrent = (candidate: QuickAssistSession): boolean =>
    !destroyed && session?.id === candidate.id && !candidate.controller.signal.aborted

  const readAnchor = (candidate: QuickAssistSession): DOMRectReadOnly | null => {
    try {
      return candidate.external
        ? getActivationRect(candidate.external, resolved.root)
        : candidate.activation.selection
          ? getSnapshotRect(candidate.activation.selection)
          : null
    } catch (error) {
      emitError(candidate.id, 'callback', error)
      return null
    }
  }

  const reposition = (element: HTMLElement, candidate: QuickAssistSession): void => {
    const snapshot = candidate.activation.selection
    const anchor = readAnchor(candidate)
    if (!anchor) return
    positionElement({
      element,
      anchor,
      lineAnchors: snapshot ? getSelectionLineAnchors(snapshot) : undefined,
      placement: resolved.trigger.placement,
      offset: resolved.trigger.offset,
    })
  }

  const stopAnchorObservation = (): void => {
    anchorCleanup?.()
    anchorCleanup = undefined
  }

  const closeSession = (reason: QuickAssistCloseReason): void => {
    const current = session
    if (triggerTimer !== undefined) clearTimeout(triggerTimer)
    triggerTimer = undefined
    stopAnchorObservation()
    const releaseInvalidation = invalidationCleanup
    invalidationCleanup = undefined
    triggerElement = null
    if (!current) {
      ui.close()
      return
    }
    current.controller.abort()
    session = null
    current.state = 'idle'
    // Preserve the collector's snapshot on dismissal so the same selection
    // cannot reactivate on the next keyup/pointerup. Re-selection has already
    // recorded its new range (or cleared an invalid one).
    if (
      !current.owner &&
      reason !== 'reselection' &&
      reason !== 'escape' &&
      reason !== 'manual' &&
      reason !== 'outside'
    ) {
      selectionModule.reset?.()
    }
    ui.close()
    try {
      releaseInvalidation?.()
    } catch (error) {
      emitError(current.id, 'callback', error)
    }
    emit({ type: 'close', sessionId: current.id, reason }, reason === 'destroy')
  }

  const submit = (candidate: QuickAssistSession, query: string, suggestion?: Suggestion): void => {
    if (!isCurrent(candidate) || !candidate.context || candidate.submitStarted) return
    if (!suggestion && resolved.input?.maxLength != null && Array.from(query).length > resolved.input.maxLength) return
    const normalizedQuery = query.trim()
    if (!normalizedQuery && !suggestion) return
    const adapter = resolved.adapter
    const buildPrompt = resolved.buildPrompt
    // Lock before invoking buildPrompt: user hooks can synchronously re-enter
    // submit through host callbacks or synthetic UI events.
    candidate.submitStarted = true
    let prompt: string
    try {
      prompt = buildPrompt
        ? buildPrompt({ query: normalizedQuery, context: copyContext(candidate.context), suggestion })
        : (suggestion?.prompt ?? normalizedQuery)
    } catch (error) {
      candidate.submitStarted = false
      emitError(candidate.id, 'prompt', error)
      return
    }
    if (!isCurrent(candidate)) return
    const context = copyContext(candidate.context)
    const frozenSuggestion = suggestion
      ? { ...suggestion, ...(suggestion.meta ? { meta: { ...suggestion.meta } } : {}) }
      : undefined
    const request: AIRequest = {
      source: context.source,
      query: normalizedQuery,
      prompt,
      context,
      ...(frozenSuggestion ? { suggestion: frozenSuggestion } : {}),
    }
    closeSession('submit')
    emit({ type: 'submit', sessionId: candidate.id })
    try {
      const result = adapter.submit(request)
      if (result && typeof (result as Promise<void>).then === 'function') {
        void Promise.resolve(result).catch((error) => emitError(candidate.id, 'adapter', error))
      }
    } catch (error) {
      emitError(candidate.id, 'adapter', error)
    }
  }

  const isOverSelectionLimit = (activation: QuickAssistActivation): boolean =>
    resolved.selection.maxTextLength !== null &&
    Array.from((activation.text ?? activation.selection?.text ?? '').trim()).length > resolved.selection.maxTextLength

  const handlePopover = (candidate: QuickAssistSession): void => {
    if (!isCurrent(candidate) || isOverSelectionLimit(candidate.activation)) return
    if (candidate.external) {
      const anchor = readAnchor(candidate)
      if (!isCurrent(candidate)) return
      if (!anchor) {
        closeSession('anchor-invalid')
        return
      }
    }
    candidate.state = 'composer'
    stopAnchorObservation()
    const snapshot = snapshotOf(candidate.activation)
    const hadTrigger = !!triggerElement
    triggerElement = null
    const popover = ui.showPopover({
      session: candidate,
      onSubmit: (query) => submit(candidate, query),
      onSuggestionClick: (suggestion) => {
        if (!isCurrent(candidate)) return
        emit({ type: 'suggestion_click', sessionId: candidate.id, suggestionId: suggestion.id })
        submit(candidate, suggestion.label, suggestion)
      },
      onClose: () => closeSession('escape'),
    })
    const isCurrentPopover = (): boolean => isCurrent(candidate) && ui.contains(popover)
    if (hadTrigger) emit({ type: 'trigger_click', sessionId: candidate.id })
    if (!isCurrentPopover()) return
    emit({ type: 'popover_show', sessionId: candidate.id })
    if (!isCurrentPopover()) return
    // Use the same selection/line anchor and placement rules as the trigger.
    // Anchoring to the removed trigger adds its height and a second offset.
    const positionPopover = (): void => {
      if (isCurrentPopover()) reposition(popover, candidate)
    }
    positionPopover()
    if (!isCurrentPopover()) return
    if (snapshot) {
      anchorCleanup = observeAnchor({
        element: popover,
        snapshot,
        clipToScrollContainers: true,
        onChange: () => {
          if (isCurrentPopover()) positionPopover()
        },
        onInvalid: () => {
          if (isCurrentPopover()) closeSession('anchor-invalid')
        },
      })
    }
    candidate.refreshPosition = positionPopover
    const external = candidate.external
    const hasLocalSuggestions = external?.suggestions !== undefined
    const provider =
      external?.getSuggestions !== undefined
        ? (external.getSuggestions ?? undefined)
        : hasLocalSuggestions
          ? undefined
          : resolved.getSuggestions
    const recommendations =
      hasLocalSuggestions || external?.getSuggestions !== undefined
        ? createRecommendationResolver({
            suggestions: hasLocalSuggestions ? external?.suggestions : resolved.suggestions,
            getSuggestions: provider,
            validateSuggestion: resolved.validateSuggestion,
            mergeSuggestions: resolved.mergeSuggestions,
            maxSuggestions: resolved.maxSuggestions,
          })
        : recommendationModule
    const hasProvider = !!provider
    ui.update({ loading: hasProvider, submittingDisabled: true })
    if (!isCurrentPopover()) return
    positionPopover()
    if (!isCurrentPopover()) return
    void Promise.resolve(
      contextModule.build(candidate.external ?? (snapshot as SelectionSnapshot), candidate.controller.signal),
    )
      .then((context) => {
        if (!isCurrentPopover()) return
        candidate.context = context
        let base: Suggestion[]
        try {
          base = recommendations.resolveBase(copyContext(context))
        } catch (error) {
          if (!isCurrentPopover()) return
          ui.update({ loading: false, submittingDisabled: false, error: true })
          positionPopover()
          if (isCurrentPopover()) emitError(candidate.id, 'suggestions', error)
          return
        }
        if (!isCurrentPopover()) return
        candidate.suggestions = base
        ui.update({ suggestions: base, loading: hasProvider, submittingDisabled: false, error: false })
        if (!isCurrentPopover()) return
        positionPopover()
        if (!hasProvider || !isCurrentPopover()) return
        const asyncSuggestions = recommendations.resolveAsync?.(copyContext(context), candidate.controller.signal)
        if (!asyncSuggestions) return
        return Promise.resolve(asyncSuggestions)
          .then((incoming) => {
            if (!isCurrentPopover()) return
            const merged = recommendations.merge(base, incoming, copyContext(context))
            if (!isCurrentPopover()) return
            candidate.suggestions = merged
            ui.update({ suggestions: merged, loading: false, submittingDisabled: false, error: false })
            positionPopover()
          })
          .catch((error) => {
            if (!isCurrentPopover()) return
            ui.update({ suggestions: base, loading: false, submittingDisabled: false, error: true })
            positionPopover()
            if (isCurrentPopover()) emitError(candidate.id, 'suggestions', error)
          })
      })
      .catch((error) => {
        if (!isCurrentPopover()) return
        ui.update({ loading: false, submittingDisabled: true, error: true })
        positionPopover()
        if (isCurrentPopover()) emitError(candidate.id, stageOf(error), error)
      })
  }

  const showTrigger = (candidate: QuickAssistSession, emitSelection = false): void => {
    if (!isCurrent(candidate)) return
    const snapshot = candidate.activation.selection
    if (candidate.external) {
      const anchor = readAnchor(candidate)
      if (!isCurrent(candidate)) return
      if (!anchor) {
        closeSession('anchor-invalid')
        return
      }
    }
    if (resolved.trigger.showDelay > 0 && snapshot) {
      const latest = captureSelectionSnapshot(resolved.root)
      if (
        !latest ||
        (resolved.selection.forwardOnly && latest.direction === 'backward') ||
        latest.text !== snapshot.text ||
        latest.range.startContainer !== snapshot.range.startContainer ||
        latest.range.startOffset !== snapshot.range.startOffset ||
        latest.range.endContainer !== snapshot.range.endContainer ||
        latest.range.endOffset !== snapshot.range.endOffset
      ) {
        closeSession('reselection')
        return
      }
      if (!getSnapshotRect(snapshot)) {
        closeSession('anchor-invalid')
        return
      }
    }
    triggerElement = ui.showTrigger({
      activation: candidate.activation,
      onClick: () => handlePopover(candidate),
    })
    if (emitSelection) emit({ type: 'selection', sessionId: candidate.id })
    if (!isCurrent(candidate)) return
    emit({ type: 'trigger_show', sessionId: candidate.id })
    if (!isCurrent(candidate)) return
    reposition(triggerElement, candidate)
    candidate.refreshPosition = () => {
      if (triggerElement) reposition(triggerElement, candidate)
    }
    if (!snapshot) return
    let triggerAnchor = getSnapshotRect(snapshot)
    let cumulativeTriggerMovement = 0
    anchorCleanup = observeAnchor({
      element: triggerElement,
      snapshot,
      onChange: () => {
        if (!isCurrent(candidate) || !triggerElement) return
        const nextAnchor = getSnapshotRect(snapshot)
        if (candidate.state === 'trigger' && triggerAnchor && nextAnchor) {
          cumulativeTriggerMovement +=
            Math.abs(nextAnchor.left - triggerAnchor.left) + Math.abs(nextAnchor.top - triggerAnchor.top)
          if (cumulativeTriggerMovement > 4) {
            closeSession('scroll')
            return
          }
        }
        if (nextAnchor) triggerAnchor = nextAnchor
        reposition(triggerElement, candidate)
      },
      onInvalid: () => {
        if (isCurrent(candidate)) closeSession('anchor-invalid')
      },
    })
  }

  const scheduleTrigger = (candidate: QuickAssistSession): void => {
    if (!isCurrent(candidate) || pointerDown) return
    if (triggerTimer !== undefined) clearTimeout(triggerTimer)
    triggerTimer = setTimeout(() => {
      triggerTimer = undefined
      showTrigger(candidate)
    }, resolved.trigger.showDelay)
  }

  const handleActivation = (
    rawActivation: QuickAssistActivation,
    owner?: object,
    external?: QuickAssistActivationInput,
    accepted?: () => void,
    isSourceCurrent: () => boolean = () => true,
  ): void => {
    if (!enabled || destroyed || !isSourceCurrent()) return
    const activation = normalizeActivation(rawActivation)
    const snapshot = snapshotOf(activation)
    if (!snapshot && !external) return
    const currentSnapshot = session?.activation.selection
    if (
      currentSnapshot &&
      snapshot &&
      currentSnapshot.text === snapshot.text &&
      currentSnapshot.range.startContainer === snapshot.range.startContainer &&
      currentSnapshot.range.startOffset === snapshot.range.startOffset &&
      currentSnapshot.range.endContainer === snapshot.range.endContainer &&
      currentSnapshot.range.endOffset === snapshot.range.endOffset
    )
      return
    if (session) closeSession('reselection')
    // Closing the previous session invokes host callbacks, which may detach or
    // remount this source while its emit is still on the stack.
    if (destroyed || !enabled || session || !isSourceCurrent()) return
    const next: QuickAssistSession = {
      id: ++nextSessionId,
      activation,
      external,
      owner,
      controller: new AbortController(),
      state: 'trigger',
      suggestions: [],
      inputValue:
        (external?.autoFill ?? resolved.input?.autoFill ?? DEFAULT_INPUT.autoFill) ? (activation.text ?? '') : '',
      originalActiveElement: resolved.root.activeElement,
      submitStarted: false,
    }
    session = next
    accepted?.()
    if (external) {
      let previousRect = readAnchor(next)
      if (!isCurrent(next)) return
      let movement = 0
      const refresh = (scroll = false) => {
        if (!isCurrent(next)) return
        const rect = readAnchor(next)
        if (!isCurrent(next)) return
        if (!rect) {
          closeSession('anchor-invalid')
          return
        }
        if (scroll && previousRect && next.state === 'trigger') {
          movement += Math.abs(rect.left - previousRect.left) + Math.abs(rect.top - previousRect.top)
          if (movement > 4) {
            closeSession('scroll')
            return
          }
        }
        previousRect = rect
        next.refreshPosition?.()
      }
      const positionCleanup = observeActivationPosition(resolved.root, () => refresh(true))
      let sourceCleanup: (() => void) | undefined
      try {
        sourceCleanup = external.onInvalidate?.(() => refresh())
      } catch (error) {
        emitError(next.id, 'callback', error)
        if (isCurrent(next)) closeSession('anchor-invalid')
      }
      const cleanup = () => {
        positionCleanup()
        sourceCleanup?.()
      }
      if (!isCurrent(next)) {
        cleanup()
        return
      }
      invalidationCleanup = cleanup
    }
    if (external?.open === 'popover' && !isOverSelectionLimit(activation)) {
      emit({ type: 'selection', sessionId: next.id })
      if (isCurrent(next)) handlePopover(next)
      return
    }
    if (resolved.trigger.showDelay === 0 && !pointerDown) {
      showTrigger(next, true)
      return
    }
    emit({ type: 'selection', sessionId: next.id })
    if (!isCurrent(next)) return
    scheduleTrigger(next)
  }

  const activateExternal = (
    raw: QuickAssistActivationInput | QuickAssistAnchorShortcut,
    owner: object,
    accepted?: () => void,
    isSourceCurrent: () => boolean = () => true,
  ): void => {
    if (!enabled || destroyed || !isSourceCurrent()) return
    try {
      const input = 'anchor' in raw ? expandShortcut(raw, resolved.root) : raw
      if (
        typeof input.source !== 'string' ||
        !input.source.trim() ||
        typeof input.text !== 'string' ||
        typeof input.getRect !== 'function'
      )
        throw new Error('QuickAssist activation requires source, text and getRect')
      if (input.autoFill !== undefined && typeof input.autoFill !== 'boolean') {
        throw new Error('QuickAssist activation.autoFill must be a boolean')
      }
      const text = input.text.trim()
      if (input.open !== undefined && input.open !== 'trigger' && input.open !== 'popover') {
        throw new Error('QuickAssist activation.open must be trigger or popover')
      }
      if (input.suggestions !== undefined && !Array.isArray(input.suggestions)) {
        throw new Error('QuickAssist activation.suggestions must be an array')
      }
      if (
        input.getSuggestions !== undefined &&
        input.getSuggestions !== null &&
        typeof input.getSuggestions !== 'function'
      ) {
        throw new Error('QuickAssist activation.getSuggestions must be a function or null')
      }
      if (!text) return
      const frozen: QuickAssistActivationInput = {
        ...input,
        text,
        meta: input.meta ? snapshotContextData(input.meta) : undefined,
        suggestions: input.suggestions?.map((suggestion) => ({
          ...suggestion,
          ...('meta' in suggestion && suggestion.meta ? { meta: snapshotContextData(suggestion.meta) } : {}),
        })),
      }
      if (!getActivationRect(frozen, resolved.root) || !isSourceCurrent()) return
      const view = {
        source: frozen.source,
        text,
        direction: frozen.direction,
        anchorElement: frozen.anchorElement,
        identity: frozen.identity,
        meta: frozen.meta,
      }
      if (
        !(resolved.selection.validateActivation
          ? resolved.selection.validateActivation(view)
          : isDefaultTextValid(text, Infinity))
      )
        return
      if (!enabled || destroyed || !isSourceCurrent()) return
      // Freeze adjacent text before opening UI or awaiting business context.
      const nearbyText = input.getNearbyText?.()?.trim().slice(0, resolved.nearbyContext.maxLength)
      frozen.getNearbyText = () => nearbyText
      handleActivation(
        { source: frozen.source, text, anchorElement: frozen.anchorElement },
        owner,
        frozen,
        accepted,
        isSourceCurrent,
      )
    } catch (error) {
      emitError(session?.id ?? 0, 'callback', error)
    }
  }

  const mountSource = (entry: SourceRegistration): void => {
    if (entry.active || !enabled || destroyed || !sources.has(entry)) return
    entry.active = true
    entry.lastIdentity = undefined
    const generation = ++entry.generation
    const isSourceCurrent = () =>
      !destroyed && enabled && sources.has(entry) && entry.active && generation === entry.generation
    try {
      entry.source.activate((input) => {
        if (!isSourceCurrent()) return
        if (!input) {
          entry.lastIdentity = undefined
          if (session?.owner === entry) closeSession('reselection')
          return
        }
        if (input.identity !== undefined && entry.lastIdentity === input.identity) return
        let accepted = false
        activateExternal(
          input,
          entry,
          () => {
            accepted = true
            entry.lastIdentity = input.identity
          },
          isSourceCurrent,
        )
        if (!accepted && isSourceCurrent()) {
          entry.lastIdentity = undefined
          if (session?.owner === entry) closeSession('reselection')
        }
      })
    } catch (error) {
      unmountSource(entry)
      if (session?.owner === entry) closeSession('anchor-invalid')
      emitError(session?.id ?? 0, 'callback', error)
    }
  }
  const unmountSource = (entry: SourceRegistration): void => {
    if (!entry.active) return
    entry.active = false
    entry.generation++
    try {
      entry.source.deactivate()
    } catch (error) {
      emitError(session?.id ?? 0, 'callback', error)
    }
  }
  const registerSource = (source: QuickAssistSelectionSource): (() => void) => {
    if (destroyed) return () => {}
    if (
      !source ||
      typeof source.name !== 'string' ||
      typeof source.activate !== 'function' ||
      typeof source.deactivate !== 'function'
    ) {
      throw new Error('QuickAssist source requires name, activate and deactivate')
    }
    const entry: SourceRegistration = { source, generation: 0, active: false }
    sources.add(entry)
    mountSource(entry)
    return () => {
      if (!sources.delete(entry)) return
      unmountSource(entry)
      if (session?.owner === entry) closeSession('manual')
    }
  }

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') pointerDown = true
    if (session && !ui.contains(event.target as Node | null)) closeSession('outside')
  }
  const onPointerUp = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return
    pointerDown = false
    if (session?.state === 'trigger' && !triggerElement && triggerTimer === undefined) scheduleTrigger(session)
  }
  const onPointerCancel = (): void => {
    pointerDown = false
    if (session?.state === 'trigger' && !triggerElement) closeSession('reselection')
  }
  const onContextMenu = (): void => {
    if (session?.state === 'trigger') closeSession('outside')
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && session) {
      event.preventDefault()
      closeSession('escape')
    }
  }
  const onRoute = (): void => {
    if (session) closeSession('route')
  }

  const attachGlobalListeners = (): void => {
    resolved.root.addEventListener('pointerdown', onPointerDown, true)
    resolved.root.addEventListener('pointerup', onPointerUp, true)
    resolved.root.addEventListener('pointercancel', onPointerCancel, true)
    resolved.root.addEventListener('contextmenu', onContextMenu, true)
    resolved.root.addEventListener('keydown', onKeyDown, true)
    resolved.root.defaultView?.addEventListener('popstate', onRoute)
    resolved.root.defaultView?.addEventListener('hashchange', onRoute)
  }
  const detachGlobalListeners = (): void => {
    resolved.root.removeEventListener('pointerdown', onPointerDown, true)
    resolved.root.removeEventListener('pointerup', onPointerUp, true)
    resolved.root.removeEventListener('pointercancel', onPointerCancel, true)
    resolved.root.removeEventListener('contextmenu', onContextMenu, true)
    resolved.root.removeEventListener('keydown', onKeyDown, true)
    resolved.root.defaultView?.removeEventListener('popstate', onRoute)
    resolved.root.defaultView?.removeEventListener('hashchange', onRoute)
  }

  const createModules = (configuration: ResolvedQuickAssistOptions, initialCopy: ResolvedQuickAssistCopy) => {
    let nextSelection: QuickAssistSelectionModule | undefined
    let nextUI: QuickAssistUI | undefined
    try {
      nextSelection = createSelectionController({
        root: configuration.root,
        include: configuration.include,
        exclude: configuration.exclude,
        maxTextLength: configuration.selection.maxTextLength ?? Infinity,
        forwardOnly: configuration.selection.forwardOnly,
        validate: configuration.selection.validate,
      })
      const nextContext = createContextModule({
        root: configuration.root,
        include: configuration.include,
        exclude: configuration.exclude,
        nearbyContext: configuration.nearbyContext,
        getNearbyContext: configuration.getNearbyContext,
        getContext: configuration.getContext
          ? async (context, signal) => {
              try {
                return (await configuration.getContext?.(context, signal)) ?? {}
              } catch (error) {
                throw new QuickAssistStageError('context', error)
              }
            }
          : undefined,
        sanitizeContext: configuration.sanitizeContext,
      })
      const nextRecommendation = createRecommendationResolver({
        suggestions: configuration.suggestions,
        getSuggestions: configuration.getSuggestions,
        validateSuggestion: configuration.validateSuggestion,
        mergeSuggestions: configuration.mergeSuggestions,
        maxSuggestions: configuration.maxSuggestions,
      })
      nextUI = createQuickAssistUI({
        root: configuration.root,
        attrs: configuration.attrs,
        input: configuration.input,
        selection: configuration.selection,
        messages: configuration.messages,
        triggerLabel: configuration.trigger.label,
        localeCopy: initialCopy,
        onCallbackError: (sessionId, error) => emitError(sessionId, 'callback', error),
      })
      return {
        selection: nextSelection,
        context: nextContext,
        recommendation: nextRecommendation,
        ui: nextUI,
      }
    } catch (error) {
      nextSelection?.destroy?.()
      nextUI?.destroy()
      throw error
    }
  }

  const prepareLocaleView = (nextView: VanillaLocaleView): (() => void) => {
    const version = optionsVersion
    const copy = resolveQuickAssistCopy(resolved.explicitText, nextView)
    return () => {
      if (destroyed || optionsVersion !== version || activeLocaleSubscription?.getLatestView() !== nextView) return
      currentLocaleView = nextView
      currentCopy = copy
      ui?.updateLocale(currentCopy)
      session?.refreshPosition?.()
    }
  }

  const subscribeLocaleSource = (configuration: ResolvedQuickAssistOptions): StagedLocaleSubscription => {
    let active = false
    let released = false
    let latestView: VanillaLocaleView

    if (configuration.i18n) {
      const source = configuration.i18n
      let subscribing = true
      const unsubscribe = source.subscribe(() => {
        // Ignore synchronous notifications until subscribe() returns so a throwing getSnapshot()
        // is caught below after `unsubscribe` is assigned and cannot leak the listener.
        if (released || subscribing) return
        const previousView = latestView
        const nextView = wrapVanillaLocaleView(source.getSnapshot())
        if (released || latestView !== previousView) return
        latestView = nextView
        if (active) {
          prepareLocaleView(nextView)()
        }
      })
      subscribing = false
      try {
        // Read after subscribe() succeeds so sources initializing during subscribe() are reflected.
        latestView = wrapVanillaLocaleView(source.getSnapshot())
      } catch (error) {
        released = true
        unsubscribe()
        throw error
      }
      return {
        getLatestView: () => latestView,
        activate: () => {
          if (!released) active = true
        },
        deactivate: () => {
          active = false
        },
        release: () => {
          if (released) return
          released = true
          active = false
          unsubscribe()
        },
      }
    }

    const bound = bindVanillaLocale(configuration.root, (nextView) => {
      const apply = active ? prepareLocaleView(nextView) : undefined
      return () => {
        if (released) return
        latestView = nextView
        if (active) apply?.()
      }
    })
    latestView = bound.view
    return {
      getLatestView: () => latestView,
      activate: () => {
        if (!released) active = true
      },
      deactivate: () => {
        active = false
      },
      release: () => {
        if (released) return
        released = true
        active = false
        bound.release()
      },
    }
  }

  const installModules = (modules: ReturnType<typeof createModules>): void => {
    selectionModule = modules.selection
    contextModule = modules.context
    recommendationModule = modules.recommendation
    ui = modules.ui
    unsubscribeSelection = selectionModule.onActivation(handleActivation)
    unsubscribeSelectionClear = selectionModule.onClear?.(() => {
      if (session?.state === 'trigger' && !session.owner) closeSession('reselection')
    })
  }

  try {
    const initialLocale = subscribeLocaleSource(resolved)
    activeLocaleSubscription = initialLocale
    currentLocaleView = initialLocale.getLatestView()
    currentCopy = resolveQuickAssistCopy(resolved.explicitText, currentLocaleView)
    const initialModules = createModules(resolved, currentCopy)
    const latestInitialView = initialLocale.getLatestView()
    if (latestInitialView !== currentLocaleView) {
      currentLocaleView = latestInitialView
      currentCopy = resolveQuickAssistCopy(resolved.explicitText, currentLocaleView)
      initialModules.ui.updateLocale(currentCopy)
    }
    installModules(initialModules)
    initialLocale.activate()
  } catch (error) {
    activeLocaleSubscription?.release()
    activeLocaleSubscription = undefined
    emitError(0, 'config', error)
    throw error
  }

  const enable = (): void => {
    if (destroyed || enabled || disablingVersion === optionsVersion) return
    enabled = true
    selectionModule.enable()
    attachGlobalListeners()
    for (const entry of sources) mountSource(entry)
  }
  const disable = (): void => {
    if (destroyed || !enabled) return
    const version = optionsVersion
    enabled = false
    pointerDown = false
    selectionModule.disable()
    detachGlobalListeners()
    for (const entry of sources) {
      unmountSource(entry)
      if (destroyed || enabled || optionsVersion !== version) return
    }
    closeSession('disable')
  }
  const close = (): void => {
    if (!destroyed) closeSession('manual')
  }
  const destroy = (): void => {
    if (destroyed) return
    destroyed = true
    const localeSubscription = activeLocaleSubscription
    activeLocaleSubscription = undefined
    try {
      localeSubscription?.release()
    } finally {
      for (const entry of sources) unmountSource(entry)
      sources.clear()
      closeSession('destroy')
      enabled = false
      detachGlobalListeners()
      unsubscribeSelection?.()
      unsubscribeSelectionClear?.()
      selectionModule.destroy?.()
      ui.destroy()
    }
  }
  const updateOptions = (partial: Partial<QuickAssistOptions>): void => {
    if (destroyed) return
    const startingVersion = optionsVersion
    // Public contract: supplied nested groups replace the previous group.
    const merged = { ...rawOptions, ...partial } as QuickAssistOptions
    let nextResolved: ResolvedQuickAssistOptions
    let nextLocale: StagedLocaleSubscription | undefined
    let nextModules: ReturnType<typeof createModules>
    const stale = () => destroyed || optionsVersion !== startingVersion
    const discardCandidate = (): void => {
      try {
        nextLocale?.release()
      } finally {
        nextModules?.selection.destroy?.()
        nextModules?.ui.destroy()
      }
    }
    try {
      const nextRoot = currentDocument(merged)
      if (nextRoot !== resolved.root) {
        throw new Error('QuickAssist root cannot change in updateOptions; destroy and create a new instance')
      }
      nextResolved = normalizeOptions(merged)
      const localeChanged = nextResolved.i18n !== resolved.i18n
      if (localeChanged) {
        nextLocale = subscribeLocaleSource(nextResolved)
      }
      const nextView = nextLocale ? nextLocale.getLatestView() : currentLocaleView
      const nextCopy = resolveQuickAssistCopy(nextResolved.explicitText, nextView)
      nextModules = createModules(nextResolved, nextCopy)
    } catch (error) {
      nextLocale?.release()
      emitError(session?.id ?? 0, 'config', error)
      throw error
    }
    if (stale()) return discardCandidate()
    closeSession('update')
    if (stale()) return discardCandidate()
    const wasEnabled = enabled
    const shouldEnable = partial.enabled === undefined ? wasEnabled : nextResolved.enabled
    if (enabled) {
      // A source can call enable() from deactivate(). Only enable the surviving modules
      // after the swap or rollback, once teardown has finished detaching listeners.
      disablingVersion = startingVersion
      try {
        disable()
      } finally {
        disablingVersion = undefined
      }
    }
    if (stale()) return discardCandidate()

    // Both close and source deactivation can synchronously change the candidate dictionary.
    // Finish all translation work while the old modules and subscription can still be restored.
    const latestView = nextLocale ? nextLocale.getLatestView() : currentLocaleView
    let nextCopy: ResolvedQuickAssistCopy
    try {
      nextCopy = resolveQuickAssistCopy(nextResolved.explicitText, latestView)
      nextModules.ui.updateLocale(nextCopy)
    } catch (error) {
      try {
        discardCandidate()
      } finally {
        if (!stale() && wasEnabled) enable()
      }
      emitError(0, 'config', error)
      throw error
    }
    if (stale()) return discardCandidate()

    const prevLocale = nextLocale ? activeLocaleSubscription : undefined
    prevLocale?.deactivate()
    if (nextLocale) activeLocaleSubscription = nextLocale
    try {
      unsubscribeSelection?.()
      unsubscribeSelectionClear?.()
      selectionModule.destroy?.()
      ui.destroy()
      rawOptions = merged
      resolved = nextResolved
      currentLocaleView = latestView
      currentCopy = nextCopy
      optionsVersion += 1
      installModules(nextModules)
      nextLocale?.activate()
      if (shouldEnable) enable()
      else enabled = false
    } finally {
      prevLocale?.release()
    }
  }

  if (resolved.enabled) enable()
  return {
    enable,
    disable,
    close,
    destroy,
    updateOptions,
    activate: (input) => activateExternal(input, manualOwner),
    registerSource,
  }
}
