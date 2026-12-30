import { DEFAULT_INPUT, DEFAULT_MESSAGES, DEFAULT_SELECTION } from '../defaults'
import type {
  QuickAssistAttributeMap,
  QuickAssistActivation,
  QuickAssistAttrs,
  QuickAssistMessages,
  QuickAssistInputOptions,
  QuickAssistTriggerOptions,
  QuickAssistSelectionOptions,
  Suggestion,
} from '../types'
import type { QuickAssistSession, ResolvedQuickAssistCopy } from '../core/types'
import { positionElement } from '../positioning'
import { bindVanillaTheme } from '../../theme/service'
import { createInputScrollbar } from './scrollbar'
import { bindInputLimitTooltip } from './limit-tooltip'
import { makeAiIcon, makeSendIcon } from './icons'

export interface QuickAssistUIOptions {
  root: Document
  selection?: QuickAssistSelectionOptions
  input?: QuickAssistInputOptions
  attrs?: QuickAssistAttrs
  messages?: QuickAssistMessages
  triggerLabel?: string
  localeCopy?: ResolvedQuickAssistCopy
  onCallbackError?: (sessionId: number, error: unknown) => void
}

export interface QuickAssistUIController {
  showTrigger(input: { activation: QuickAssistActivation; onClick(): void }): HTMLElement
  showPopover(input: {
    session: QuickAssistSession
    onSubmit(query: string): void
    onSuggestionClick(suggestion: Suggestion): void
    onClose(): void
  }): HTMLElement
  update(input: { suggestions?: Suggestion[]; loading?: boolean; error?: boolean; submittingDisabled?: boolean }): void
  updateLocale(copy: ResolvedQuickAssistCopy): void
  contains(node: Node | null): boolean
  close(): void
  destroy(): void
}

interface UIState {
  suggestions: Suggestion[]
  loading: boolean
  error: boolean
  submittingDisabled: boolean
}

function setSafeAttributes(element: HTMLElement, attributes: QuickAssistAttributeMap | undefined): void {
  if (!attributes) return
  for (const [name, rawValue] of Object.entries(attributes)) {
    const normalized = name.toLowerCase()
    if (
      !/^[a-zA-Z_:][a-zA-Z0-9:._-]*$/.test(name) ||
      normalized.startsWith('on') ||
      normalized === 'innerhtml' ||
      normalized === 'outerhtml' ||
      normalized === 'textcontent' ||
      normalized === 'style' ||
      normalized === 'value' ||
      normalized === 'disabled' ||
      normalized === 'readonly' ||
      normalized === 'required' ||
      normalized === 'type' ||
      normalized === 'id'
    ) {
      continue
    }
    if (normalized === 'class' || normalized === 'classname') {
      if (typeof rawValue === 'string') {
        for (const token of rawValue.split(/\s+/)) {
          if (/^[a-zA-Z0-9_-]+$/.test(token)) element.classList.add(token)
        }
      }
      continue
    }
    if (rawValue === null || rawValue === undefined || (rawValue === false && !normalized.startsWith('aria-'))) {
      element.removeAttribute(name)
    } else if (rawValue === true) {
      // Boolean attributes are only meaningful as presence attributes. ARIA
      // values are strings, so preserve their semantic value instead.
      element.setAttribute(name, normalized.startsWith('aria-') ? 'true' : '')
    } else if (rawValue === false && normalized.startsWith('aria-')) {
      element.setAttribute(name, 'false')
    } else {
      element.setAttribute(name, String(rawValue))
    }
  }
}

let sparkleId = 0

function makeSparkle(document: Document): HTMLSpanElement {
  const icon = document.createElement('span')
  icon.className = 'tr-quick-assist__sparkle'
  icon.setAttribute('aria-hidden', 'true')
  icon.append(makeAiIcon(document, 'light'), makeAiIcon(document, 'dark'))
  return icon
}

function makeArrow(document: Document): HTMLSpanElement {
  const icon = document.createElement('span')
  icon.className = 'tr-quick-assist__send'
  icon.setAttribute('aria-hidden', 'true')
  icon.append(makeSendIcon(document, 'black'), makeSendIcon(document, 'gray'))
  return icon
}

function getDocumentBody(root: Document): HTMLElement {
  return root.body ?? root.documentElement
}

/** Create the DOM-only QuickAssist view. No DOM is touched until this runs. */
export function createQuickAssistUI(options: QuickAssistUIOptions): QuickAssistUIController {
  const { root } = options
  const attrs = options.attrs ?? {}
  let copy: ResolvedQuickAssistCopy = options.localeCopy ?? {
    triggerLabel: options.triggerLabel ?? '智能帮助',
    inputPlaceholder: options.input?.placeholder ?? DEFAULT_INPUT.placeholder,
    inputAriaLabel: options.input?.ariaLabel ?? DEFAULT_INPUT.ariaLabel,
    submitLabel: options.input?.submitLabel ?? DEFAULT_INPUT.submitLabel,
    maxLengthExceededMessage: options.input?.maxLengthExceededMessage ?? DEFAULT_INPUT.maxLengthExceededMessage,
    maxTextLengthExceededMessage:
      options.selection?.maxTextLengthExceededMessage ?? DEFAULT_SELECTION.maxTextLengthExceededMessage,
    suggestionsAriaLabel: '推荐问题',
    loading: options.messages?.loading ?? DEFAULT_MESSAGES.loading,
    empty: options.messages?.empty ?? DEFAULT_MESSAGES.empty,
    error: options.messages?.error ?? DEFAULT_MESSAGES.error,
    domLang: undefined,
    domDir: undefined,
  }
  let host: HTMLDivElement | null = null
  let releaseTheme: (() => void) | undefined
  let visible: HTMLElement | null = null
  let triggerButton: HTMLButtonElement | null = null
  let triggerLabelNode: HTMLSpanElement | null = null
  let selectionTooltipPrefixNode: Text | null = null
  let selectionTooltipId: string | undefined
  let repositionTriggerTooltip: (() => void) | undefined
  let popoverEl: HTMLDivElement | null = null
  let labelEl: HTMLLabelElement | null = null
  let input: HTMLTextAreaElement | null = null
  let submit: HTMLButtonElement | null = null
  let limitTooltipEl: HTMLSpanElement | null = null
  let suggestionList: HTMLDivElement | null = null
  let status: HTMLDivElement | null = null
  let activeSession: QuickAssistSession | null = null
  let restoreElement: HTMLElement | null = null
  let state: UIState = { suggestions: [], loading: false, error: false, submittingDisabled: false }
  let renderGeneration = 0
  let destroyed = false
  let releaseLayout: (() => void) | undefined
  let syncInput: (() => void) | undefined
  let refreshSubmitLocale: (() => void) | undefined
  let releaseSelectionHighlight: (() => void) | undefined

  const applyHostLocaleAttributes = (): void => {
    if (!host) return
    if (copy.domLang !== undefined) host.setAttribute('lang', copy.domLang)
    else host.removeAttribute('lang')
    if (copy.domDir !== undefined) host.setAttribute('dir', copy.domDir)
    else host.removeAttribute('dir')
    setSafeAttributes(host, attrs.root)
  }

  const ensureHost = (): HTMLDivElement => {
    if (host) return host
    host = root.createElement('div')
    host.className = 'tr-quick-assist'
    host.setAttribute('data-tr-quick-assist', '')
    applyHostLocaleAttributes()
    releaseTheme = bindVanillaTheme(host, root)
    getDocumentBody(root).append(host)
    return host
  }

  const removeVisible = (restoreFocus: boolean): void => {
    releaseLayout?.()
    releaseLayout = undefined
    syncInput = undefined
    refreshSubmitLocale = undefined
    repositionTriggerTooltip = undefined
    releaseSelectionHighlight?.()
    releaseSelectionHighlight = undefined
    if (!host) return
    const hadFocus = !!root.activeElement && host.contains(root.activeElement)
    if (visible) visible.remove()
    visible = null
    triggerButton = null
    triggerLabelNode = null
    selectionTooltipPrefixNode = null
    selectionTooltipId = undefined
    popoverEl = null
    labelEl = null
    input = null
    submit = null
    limitTooltipEl = null
    suggestionList = null
    status = null
    activeSession = null
    if (restoreFocus && hadFocus && restoreElement?.isConnected) restoreElement.focus()
    restoreElement = null
    host.remove()
    releaseTheme?.()
    releaseTheme = undefined
    host = null
  }

  const syncStatusText = (): void => {
    if (!status) return
    if (state.loading) {
      status.hidden = false
      status.dataset.state = 'loading'
      status.textContent = copy.loading
    } else if (state.error && !state.suggestions.length) {
      status.hidden = false
      status.dataset.state = 'error'
      status.textContent = copy.error
    } else if (!state.suggestions.length) {
      status.hidden = false
      status.dataset.state = 'empty'
      status.textContent = copy.empty
    } else {
      status.hidden = true
      status.dataset.state = ''
      status.replaceChildren()
    }
  }

  const renderSuggestions = (): void => {
    const generation = ++renderGeneration
    if (!suggestionList || !status) return
    suggestionList.replaceChildren()
    status.replaceChildren()
    status.hidden = true
    status.dataset.state = ''
    syncStatusText()

    const renderingList = suggestionList
    for (const suggestion of state.suggestions) {
      const button = root.createElement('button')
      button.type = 'button'
      button.className = 'tr-quick-assist__suggestion'
      button.disabled = state.submittingDisabled
      button.textContent = suggestion.label
      button.title = suggestion.label
      const customAttrs = attrs.suggestion
      const renderingSession = activeSession
      try {
        setSafeAttributes(button, typeof customAttrs === 'function' ? customAttrs(suggestion) : customAttrs)
      } catch (error) {
        // Reporting must not re-enter rendering or leave submission disabled.
        if (activeSession) options.onCallbackError?.(activeSession.id, error)
      }
      // A host callback may close or replace the list, including within the same session.
      if (
        !suggestionList ||
        suggestionList !== renderingList ||
        activeSession !== renderingSession ||
        generation !== renderGeneration
      )
        return
      button.addEventListener('click', () => {
        if (activeSession) activeSession.inputValue = input?.value ?? activeSession.inputValue
        onSuggestionClick?.(suggestion)
      })
      suggestionList.append(button)
    }
  }

  let onSuggestionClick: ((suggestion: Suggestion) => void) | undefined

  const controller: QuickAssistUIController = {
    showTrigger({ activation, onClick }: { activation: QuickAssistActivation; onClick(): void }): HTMLElement {
      if (destroyed) return root.createElement('div')
      removeVisible(false)
      const container = ensureHost()
      const button = root.createElement('button')
      button.type = 'button'
      button.className = 'tr-quick-assist__trigger'
      button.setAttribute('aria-label', copy.triggerLabel)
      button.title = copy.triggerLabel
      button.dataset.source = activation.source
      const label = root.createElement('span')
      label.className = 'tr-quick-assist__trigger-label'
      label.textContent = copy.triggerLabel
      button.append(makeSparkle(root), label)
      setSafeAttributes(button, attrs.trigger)
      triggerButton = button
      triggerLabelNode = label
      // Keep the browser selection intact until click opens the composer.
      // Focusing this button on pointerdown can collapse Selection first.
      button.addEventListener('pointerdown', (event) => event.preventDefault())
      button.addEventListener('click', (event) => {
        event.preventDefault()
        onClick()
      })
      const maxLength =
        options.selection?.maxTextLength === null
          ? Infinity
          : (options.selection?.maxTextLength ?? DEFAULT_SELECTION.maxTextLength)
      const length = Array.from((activation.text ?? activation.selection?.text ?? '').trim()).length
      let positionTriggerTooltip: (() => void) | undefined
      if (length > maxLength) {
        button.classList.add('tr-quick-assist__trigger--invalid')
        button.setAttribute('aria-disabled', 'true')
        button.removeAttribute('title')
        const tooltip = root.createElement('span')
        tooltip.className = 'tr-quick-assist__selection-tooltip'
        tooltip.id = `tr-quick-assist-selection-limit-${++sparkleId}`
        selectionTooltipId = tooltip.id
        tooltip.setAttribute('role', 'tooltip')
        const count = root.createElement('span')
        count.className = 'tr-quick-assist__selection-count'
        count.textContent = String(length)
        const prefixNode = root.createTextNode(`${copy.maxTextLengthExceededMessage} `)
        selectionTooltipPrefixNode = prefixNode
        tooltip.append(prefixNode, count, root.createTextNode(`/${maxLength}`))
        button.setAttribute('aria-describedby', tooltip.id)
        // aria-disabled keeps the entry in the tab order for its explanation.
        // Stop all click paths, including synthetic clicks and keyboard activation.
        button.addEventListener(
          'click',
          (event) => {
            event.preventDefault()
            event.stopImmediatePropagation()
          },
          true,
        )
        const updateTooltip = () => {
          positionElement({ element: tooltip, anchor: button.getBoundingClientRect(), placement: 'top', offset: 2 })
        }
        positionTriggerTooltip = updateTooltip
        repositionTriggerTooltip = updateTooltip
        const observer = root.defaultView?.MutationObserver
          ? new root.defaultView.MutationObserver(updateTooltip)
          : undefined
        observer?.observe(button, { attributes: true, attributeFilter: ['style'] })
        const resize = root.defaultView?.ResizeObserver ? new root.defaultView.ResizeObserver(updateTooltip) : undefined
        resize?.observe(button)
        resize?.observe(tooltip)
        releaseLayout = () => {
          observer?.disconnect()
          resize?.disconnect()
        }
        container.append(tooltip)
      }
      container.append(button)
      visible = button
      positionTriggerTooltip?.()
      return button
    },

    showPopover({
      session,
      onSubmit,
      onSuggestionClick: suggestionClick,
      onClose,
    }: {
      session: QuickAssistSession
      onSubmit(query: string): void
      onSuggestionClick(suggestion: Suggestion): void
      onClose(): void
    }): HTMLElement {
      if (destroyed) return root.createElement('div')
      removeVisible(false)
      const container = ensureHost()
      activeSession = session
      onSuggestionClick = suggestionClick
      restoreElement =
        session.originalActiveElement?.nodeType === 1 ? (session.originalActiveElement as HTMLElement) : null
      state = {
        suggestions: session.suggestions.slice(),
        loading: false,
        error: false,
        submittingDisabled: false,
      }

      const popover = root.createElement('div')
      popover.className = 'tr-quick-assist__popover'
      popover.setAttribute('role', 'dialog')
      popover.setAttribute('aria-modal', 'false')
      popover.setAttribute('aria-label', copy.triggerLabel)
      setSafeAttributes(popover, attrs.popover)
      popoverEl = popover

      const form = root.createElement('form')
      form.className = 'tr-quick-assist__composer'
      form.noValidate = true
      const icon = makeSparkle(root)
      const inputId = `tr-quick-assist-input-${session.id}`
      const label = root.createElement('label')
      label.className = 'tr-quick-assist__label'
      label.htmlFor = inputId
      label.textContent = copy.inputAriaLabel
      labelEl = label
      input = root.createElement('textarea')
      input.className = 'tr-quick-assist__input'
      input.id = inputId
      input.rows = 1
      input.value = session.inputValue
      input.placeholder = copy.inputPlaceholder
      input.setAttribute('aria-label', copy.inputAriaLabel)
      input.setAttribute('autocomplete', 'off')
      input.setAttribute('spellcheck', 'true')
      setSafeAttributes(input, attrs.input)

      submit = root.createElement('button')
      submit.type = 'submit'
      submit.className = 'tr-quick-assist__submit'
      submit.setAttribute('aria-label', copy.submitLabel)
      submit.title = copy.submitLabel
      submit.append(makeArrow(root))
      setSafeAttributes(submit, attrs.submit)

      let effectiveSubmitTitle = submit.title
      refreshSubmitLocale = () => {
        if (!submit) return
        submit.setAttribute('aria-label', copy.submitLabel)
        submit.title = copy.submitLabel
        setSafeAttributes(submit, attrs.submit)
        effectiveSubmitTitle = submit.title
      }
      const counter = root.createElement('span')
      counter.className = 'tr-quick-assist__counter'
      counter.hidden = options.input?.maxLength == null
      const count = root.createElement('span')
      counter.append(count, root.createTextNode(` / ${options.input?.maxLength ?? ''}`))
      const submitWrapper = root.createElement('span')
      submitWrapper.className = 'tr-quick-assist__submit-wrapper'
      const tooltip = root.createElement('span')
      tooltip.className = 'tr-quick-assist__limit-tooltip'
      tooltip.id = `tr-quick-assist-limit-${session.id}`
      tooltip.setAttribute('role', 'tooltip')
      tooltip.textContent = copy.maxLengthExceededMessage
      tooltip.hidden = true
      limitTooltipEl = tooltip
      submitWrapper.append(submit)
      let composing = false
      const syncSubmit = () => {
        if (!input || !submit) return
        const length = Array.from(input.value).length
        const maxLength = options.input?.maxLength
        const tooLong = maxLength != null && length > maxLength
        count.textContent = String(length)
        count.classList.toggle('tr-quick-assist__count--invalid', tooLong)
        input.setAttribute('aria-invalid', String(tooLong))
        submit.title = tooLong ? '' : effectiveSubmitTitle
        submitWrapper.classList.toggle('tr-quick-assist__submit-wrapper--invalid', tooLong)
        submitWrapper.tabIndex = tooLong ? 0 : -1
        if (tooLong) submitWrapper.setAttribute('aria-describedby', tooltip.id)
        else submitWrapper.removeAttribute('aria-describedby')
        submit.disabled = state.submittingDisabled || !input.value.trim() || tooLong
        limitTooltip?.update(tooLong)
      }
      input.addEventListener('input', () => {
        session.inputValue = input?.value ?? ''
        syncInput?.()
      })
      input.addEventListener('compositionstart', () => {
        composing = true
      })
      input.addEventListener('compositionend', () => {
        composing = false
        session.inputValue = input?.value ?? ''
        syncInput?.()
      })
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        } else if (event.key === 'Enter' && !event.shiftKey && !composing) {
          event.preventDefault()
          if (submit && !submit.disabled && input) onSubmit(input.value)
        }
      })
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        if (!submit || submit.disabled || !input?.value.trim()) return
        onSubmit(input.value)
      })
      const scrollbar = createInputScrollbar(input)
      form.append(icon, label, input, scrollbar.element, counter, submitWrapper)
      popover.append(form)

      suggestionList = root.createElement('div')
      suggestionList.className = 'tr-quick-assist__suggestions'
      suggestionList.setAttribute('role', 'group')
      suggestionList.setAttribute('aria-label', copy.suggestionsAriaLabel)
      status = root.createElement('div')
      status.className = 'tr-quick-assist__status'
      status.setAttribute('role', 'status')
      status.setAttribute('aria-live', 'polite')
      popover.append(suggestionList, status)
      container.append(popover)
      visible = popover
      // Unlimited input has no validation tooltip and needs no extra observers.
      const limitTooltip =
        options.input?.maxLength == null ? undefined : bindInputLimitTooltip(submitWrapper, tooltip, popover)
      // Suggestion attribute callbacks may synchronously close or replace this session.
      releaseLayout = () => limitTooltip?.destroy()
      if (limitTooltip) container.append(tooltip)
      renderSuggestions()
      if (activeSession !== session || visible !== popover) return popover
      syncInput = () => {
        if (!input || activeSession !== session) return
        // Measure the compact row first; wrapped text promotes the composer to its two-row layout.
        form.classList.remove('tr-quick-assist__composer--multiline')
        input.style.height = '18px'
        const maxRows = options.input?.maxRows ?? 2
        const multiline = input.scrollHeight > 18
        form.classList.toggle('tr-quick-assist__composer--multiline', multiline)
        const height = multiline ? Math.min(Math.max(input.scrollHeight, Math.min(2, maxRows) * 18), maxRows * 18) : 18
        input.style.height = `${height}px`
        input.style.overflowY = input.scrollHeight > height ? 'scroll' : 'hidden'
        scrollbar.sync()
        syncSubmit()
        session.refreshPosition?.()
      }
      syncInput()
      const viewForLayout = root.defaultView
      let layoutFrame: number | undefined
      const scheduleInputLayout = () => {
        if (!viewForLayout || activeSession !== session || layoutFrame !== undefined) return
        layoutFrame = viewForLayout.requestAnimationFrame(() => {
          layoutFrame = undefined
          if (activeSession === session) syncInput?.()
        })
      }
      const inputTypography = () => {
        if (!input || !viewForLayout) return ''
        const style = viewForLayout.getComputedStyle(input)
        return [
          style.font,
          style.fontFeatureSettings,
          style.fontVariationSettings,
          style.letterSpacing,
          style.wordSpacing,
        ].join('|')
      }
      let previousTypography = inputTypography()
      // Inherited font changes can wrap text without resizing the fixed-height
      // textarea or its parent. Compare typography to ignore our own layout writes.
      const typographyObserver = viewForLayout?.MutationObserver
        ? new viewForLayout.MutationObserver(() => {
            const typography = inputTypography()
            if (typography !== previousTypography) {
              previousTypography = typography
              scheduleInputLayout()
            }
          })
        : undefined
      for (let ancestor: Element | null = input; ancestor; ancestor = ancestor.parentElement) {
        typographyObserver?.observe(ancestor, { attributes: true })
      }
      // The CSS font-family string stays the same when a web font finishes loading.
      const fonts = root.fonts
      fonts?.addEventListener('loadingdone', scheduleInputLayout)
      fonts?.addEventListener('loadingerror', scheduleInputLayout)
      let previousWidth = form.getBoundingClientRect().width
      const resize = viewForLayout?.ResizeObserver
        ? new viewForLayout.ResizeObserver(() => {
            if (activeSession !== session) return
            const width = form.getBoundingClientRect().width
            if (width !== previousWidth) {
              previousWidth = width
              scheduleInputLayout()
            }
            session.refreshPosition?.()
          })
        : undefined
      resize?.observe(popover)
      resize?.observe(form)
      releaseLayout = () => {
        limitTooltip?.destroy()
        resize?.disconnect()
        typographyObserver?.disconnect()
        fonts?.removeEventListener('loadingdone', scheduleInputLayout)
        fonts?.removeEventListener('loadingerror', scheduleInputLayout)
        if (layoutFrame !== undefined) viewForLayout?.cancelAnimationFrame(layoutFrame)
      }
      const range = session.activation.selection?.range
      const view = root.defaultView
      if (range && view?.Highlight && view.CSS?.highlights) {
        // A separate paint layer survives textarea focus without changing the
        // host text nodes, native selection, or the retained positioning Range.
        const name = 'tr-quick-assist-selection-retained'
        const registry = view.CSS.highlights
        const highlight = registry.get(name) ?? new view.Highlight()
        // Share the stylesheet's fixed name across instances/bundles, but own a
        // distinct Range so closing one composer cannot clear another's paint.
        const retainedRange = range.cloneRange()
        highlight.add(retainedRange)
        registry.set(name, highlight)
        releaseSelectionHighlight = () => {
          highlight.delete(retainedRange)
          if (!highlight.size && registry.get(name) === highlight) registry.delete(name)
        }
      }
      input.focus({ preventScroll: true })
      return popover
    },

    update(update: {
      suggestions?: Suggestion[]
      loading?: boolean
      error?: boolean
      submittingDisabled?: boolean
    }): void {
      if (destroyed || !visible || visible.classList.contains('tr-quick-assist__trigger')) return
      if (update.suggestions) state.suggestions = update.suggestions.slice()
      if (update.loading !== undefined) state.loading = update.loading
      if (update.error !== undefined) state.error = update.error
      if (update.submittingDisabled !== undefined) state.submittingDisabled = update.submittingDisabled
      renderSuggestions()
      syncInput?.()
    },

    updateLocale(nextCopy: ResolvedQuickAssistCopy): void {
      if (destroyed) return
      copy = nextCopy
      applyHostLocaleAttributes()

      if (triggerButton && visible === triggerButton) {
        const isInvalid = triggerButton.classList.contains('tr-quick-assist__trigger--invalid')
        if (triggerLabelNode) triggerLabelNode.textContent = copy.triggerLabel
        triggerButton.setAttribute('aria-label', copy.triggerLabel)
        if (!isInvalid) {
          triggerButton.title = copy.triggerLabel
        }
        setSafeAttributes(triggerButton, attrs.trigger)
        if (isInvalid) {
          triggerButton.setAttribute('aria-disabled', 'true')
          triggerButton.removeAttribute('title')
          if (selectionTooltipId) {
            triggerButton.setAttribute('aria-describedby', selectionTooltipId)
          }
        }
        if (selectionTooltipPrefixNode) {
          selectionTooltipPrefixNode.data = `${copy.maxTextLengthExceededMessage} `
          repositionTriggerTooltip?.()
        }
        return
      }

      if (popoverEl && visible === popoverEl) {
        popoverEl.setAttribute('aria-label', copy.triggerLabel)
        setSafeAttributes(popoverEl, attrs.popover)
        if (labelEl) labelEl.textContent = copy.inputAriaLabel
        if (input) {
          input.placeholder = copy.inputPlaceholder
          input.setAttribute('aria-label', copy.inputAriaLabel)
          setSafeAttributes(input, attrs.input)
        }
        refreshSubmitLocale?.()
        if (limitTooltipEl) limitTooltipEl.textContent = copy.maxLengthExceededMessage
        if (suggestionList) suggestionList.setAttribute('aria-label', copy.suggestionsAriaLabel)
        syncStatusText()
        syncInput?.()
      }
    },

    contains(node: Node | null): boolean {
      return !!node && !!host?.contains(node)
    },

    close(): void {
      removeVisible(true)
      onSuggestionClick = undefined
    },

    destroy(): void {
      if (destroyed) return
      destroyed = true
      removeVisible(false)
      host = null
      onSuggestionClick = undefined
    },
  }

  return controller
}

/** Contract-named factory used by the runtime; the longer name remains a
 * readable alias for consumers that instantiate the view directly. */
export function createUIController(options: {
  root: Document
  trigger: QuickAssistTriggerOptions
  selection?: QuickAssistSelectionOptions
  input?: QuickAssistInputOptions
  attrs?: QuickAssistAttrs
  messages?: QuickAssistMessages
}): QuickAssistUIController {
  return createQuickAssistUI({
    root: options.root,
    input: options.input,
    selection: options.selection,
    attrs: options.attrs,
    messages: options.messages,
    triggerLabel: options.trigger.label,
  })
}
