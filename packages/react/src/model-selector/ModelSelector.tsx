import {
  createFloatingController,
  isFocusInsideElement,
  observeLayoutMode,
  resolveOverlayTarget,
} from '@opentiny/tiny-robot-core/dom'
import {
  MODEL_SELECTOR_DEFAULTS,
  focusTriggerInRoot,
  handleListboxKeydown,
  handlePanelKeydown,
  handleSearchKeydown,
  handleTriggerKeydown,
  normalizeModelFields,
  normalizePanelClass,
  observePanelMinWidth,
  scrollOptionIntoView,
  type ModelSelectorDerivedState,
  type ModelSelectorFeatureValue,
  type ModelSelectorFeatureValues,
  type ModelSelectorField,
  type ModelSelectorStore,
} from '@opentiny/tiny-robot-core/model-selector'
import { IconArrowDown, IconCheck, IconNoData, IconSearch } from '@opentiny/tiny-robot-svgs/react'
import {
  Fragment,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type SVGProps,
} from 'react'
import { createPortal } from 'react-dom'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'
import type { ModelSelectorProps, ReactModelSelectorIcon, ReactModelSelectorOption } from './types'
import { useModelSelector } from './useModelSelector'

const REACT_FORWARD_REF_TYPE = Symbol.for('react.forward_ref')
const REACT_MEMO_TYPE = Symbol.for('react.memo')
const REACT_LAZY_TYPE = Symbol.for('react.lazy')

function isReactComponentObject(value: unknown): value is ComponentType<SVGProps<SVGSVGElement>> {
  if (typeof value !== 'object' || value === null || !('$$typeof' in value)) {
    return false
  }
  const type = (value as { $$typeof?: unknown }).$$typeof
  return type === REACT_FORWARD_REF_TYPE || type === REACT_MEMO_TYPE || type === REACT_LAZY_TYPE
}

function renderIcon(icon: ReactModelSelectorIcon | string | undefined, className: string) {
  if (!icon) {
    return null
  }
  if (typeof icon === 'string') {
    return <img src={icon} className={className} alt="" aria-hidden="true" />
  }
  if (isValidElement(icon) && icon.type !== Fragment) {
    const extraProps: Record<string, unknown> = {
      className: [className, (icon.props as { className?: string })?.className].filter(Boolean).join(' '),
      'aria-hidden': 'true',
    }
    if (icon.type === 'svg' || typeof icon.type !== 'string') {
      extraProps.focusable = 'false'
    }
    return cloneElement(icon as ReactElement<Record<string, unknown>>, extraProps)
  }
  if (typeof icon === 'function' || isReactComponentObject(icon)) {
    const IconComp = icon as ComponentType<SVGProps<SVGSVGElement>>
    return <IconComp className={className} aria-hidden="true" focusable="false" />
  }
  return (
    <span className={className} aria-hidden="true">
      {icon}
    </span>
  )
}

interface ModelSelectorFieldsProps {
  fields: readonly ModelSelectorField[]
  values: ModelSelectorFeatureValues
  disabled: boolean
  onChange: (key: string, value: ModelSelectorFeatureValue) => void
}

function ModelSelectorFields({ fields, values, disabled, onChange }: ModelSelectorFieldsProps) {
  const normalizedFields = useMemo(() => normalizeModelFields(fields), [fields])

  return (
    <div className="tr-model-selector__fields">
      {normalizedFields.map((field) => (
        <div key={field.key} className="tr-model-selector__field" data-field-key={field.key}>
          <span className="tr-model-selector__field-label">{field.label}</span>
          {field.type === 'switch' ? (
            <button
              type="button"
              role="switch"
              className="tr-model-selector__field-switch"
              aria-label={field.label}
              aria-checked={values[field.key] === true}
              disabled={disabled || field.disabled}
              onClick={() => onChange(field.key, values[field.key] !== true)}
            >
              <span />
            </button>
          ) : (
            <div className="tr-model-selector__field-options" role="group" aria-label={field.label}>
              {field.options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={['tr-model-selector__field-option', values[field.key] === option.value ? 'is-active' : '']
                    .filter(Boolean)
                    .join(' ')}
                  disabled={disabled || field.disabled || option.disabled}
                  aria-pressed={values[field.key] === option.value}
                  onClick={() => onChange(field.key, option.value)}
                >
                  {option.label}
                </button>
              ))}
              {values[field.key] === undefined && (
                <span className="tr-model-selector__field-empty" role="status">
                  —
                </span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

interface ModelSelectorPanelViewProps {
  store: ModelSelectorStore<ReactModelSelectorIcon>
  snapshot: ModelSelectorDerivedState<ReactModelSelectorIcon>
  searchable: boolean
  isPositioned: boolean
  listboxId: string
  optionIdPrefix: string
  placeholder: string
  searchPlaceholder: string
  emptyText: string
  size: NonNullable<ModelSelectorProps['size']>
  panelClass?: ModelSelectorProps['panelClass']
  onSelect: (option: ReactModelSelectorOption) => void
  onSetFeatureValue: (key: string, value: ModelSelectorFeatureValue) => void
  onClose: (restoreFocus: boolean) => void
  renderHeader?: ModelSelectorProps['renderHeader']
  renderItem?: ModelSelectorProps['renderItem']
  renderEmpty?: ModelSelectorProps['renderEmpty']
  renderFooter?: ModelSelectorProps['renderFooter']
}

function ModelSelectorPanelView({
  store,
  snapshot,
  searchable,
  isPositioned,
  listboxId,
  optionIdPrefix,
  placeholder,
  searchPlaceholder,
  emptyText,
  size,
  panelClass,
  onSelect,
  onSetFeatureValue,
  onClose,
  renderHeader,
  renderItem,
  renderEmpty,
  renderFooter,
}: ModelSelectorPanelViewProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const listboxRef = useRef<HTMLDivElement | null>(null)
  const skipScrollForKeyRef = useRef<string | null>(null)
  const hasInitialFocusedRef = useRef(false)
  const prevSearchableRef = useRef(searchable)
  const [openMinWidth, setOpenMinWidth] = useState<number | null>(null)

  const activeDescendantId = snapshot.highlightedOption
    ? `${optionIdPrefix}-option-${snapshot.highlightedOption.index}`
    : undefined

  const panelClasses = useMemo(() => {
    const extra = normalizePanelClass(panelClass)
    return ['tr-model-selector__panel', `tr-model-selector__panel--${size}`, ...extra].join(' ')
  }, [size, panelClass])

  const panelStyle = useMemo<CSSProperties | undefined>(
    () =>
      openMinWidth === null
        ? undefined
        : ({ '--tr-model-selector-open-min-width': `${openMinWidth}px` } as CSSProperties),
    [openMinWidth],
  )

  const focusPrimary = useCallback(() => {
    const focusTarget = searchable ? searchInputRef.current : listboxRef.current
    const ownerWindow = focusTarget?.ownerDocument.defaultView
    if (!ownerWindow || typeof ownerWindow.requestAnimationFrame !== 'function') {
      focusTarget?.focus({ preventScroll: true })
      return () => undefined
    }
    const frameId = ownerWindow.requestAnimationFrame(() => {
      focusTarget?.focus({ preventScroll: true })
    })
    return () => ownerWindow.cancelAnimationFrame(frameId)
  }, [searchable])

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) {
      return
    }
    return observePanelMinWidth(panel, (width) => {
      setOpenMinWidth(width)
    })
  }, [])

  useEffect(() => {
    if (!isPositioned) {
      return
    }
    const searchableChanged = prevSearchableRef.current !== searchable
    prevSearchableRef.current = searchable
    if (!hasInitialFocusedRef.current || searchableChanged) {
      hasInitialFocusedRef.current = true
      return focusPrimary()
    }
  }, [isPositioned, searchable, focusPrimary])

  useEffect(() => {
    const key = snapshot.highlightedKey
    if (!key) {
      skipScrollForKeyRef.current = null
      return
    }
    if (skipScrollForKeyRef.current === key) {
      skipScrollForKeyRef.current = null
      return
    }
    skipScrollForKeyRef.current = null
    scrollOptionIntoView(listboxRef.current, key)
  }, [snapshot.highlightedKey])

  const closeFromSlot = useCallback(() => {
    onClose(true)
  }, [onClose])

  const selectHighlighted = useCallback(() => {
    const result = store.selectHighlightedOption()
    if (result.shouldClose) {
      onClose(true)
    }
  }, [store, onClose])

  const onSearchKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      handleSearchKeydown(event.nativeEvent, {
        onMoveHighlight: (step) => store.moveHighlight(step),
        onSelectHighlighted: selectHighlighted,
        onClose: () => onClose(true),
      })
    },
    [store, selectHighlighted, onClose],
  )

  const onListboxKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      handleListboxKeydown(event.nativeEvent, {
        onMoveHighlight: (step) => store.moveHighlight(step),
        onHighlightBoundary: (boundary) => store.highlightBoundary(boundary),
        onSelectHighlighted: selectHighlighted,
      })
    },
    [store, selectHighlighted],
  )

  const onPanelKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      handlePanelKeydown(event.nativeEvent, {
        onClose: () => onClose(true),
      })
    },
    [onClose],
  )

  const headerContext = useMemo(
    () => ({
      option: snapshot.currentOption?.raw ?? null,
      query: snapshot.query,
      close: closeFromSlot,
    }),
    [snapshot.currentOption, snapshot.query, closeFromSlot],
  )

  const footerContext = useMemo(
    () => ({
      ...headerContext,
      values: snapshot.currentValues,
      setFeatureValue: onSetFeatureValue,
      disabled: Boolean(snapshot.currentOption?.disabled),
    }),
    [headerContext, snapshot.currentValues, onSetFeatureValue, snapshot.currentOption],
  )

  return (
    <div ref={panelRef} className={panelClasses} style={panelStyle} onKeyDown={onPanelKeyDown}>
      {renderHeader && <div className="tr-model-selector__header">{renderHeader(headerContext)}</div>}

      {searchable && (
        <div className="tr-model-selector__search">
          <IconSearch className="tr-model-selector__search-icon" aria-hidden="true" focusable="false" />
          <input
            ref={searchInputRef}
            type="text"
            className="tr-model-selector__search-input"
            data-model-selector-search-input=""
            role="combobox"
            value={snapshot.query}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            aria-controls={listboxId}
            aria-activedescendant={activeDescendantId}
            aria-autocomplete="list"
            aria-expanded="true"
            aria-haspopup="listbox"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => store.setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
          />
        </div>
      )}

      {snapshot.isEmpty && (
        <div className="tr-model-selector__empty" role="status" aria-live="polite">
          {renderEmpty ? (
            renderEmpty({ query: snapshot.query })
          ) : (
            <>
              <IconNoData className="tr-model-selector__empty-icon" aria-hidden="true" focusable="false" />
              <span>{emptyText}</span>
            </>
          )}
        </div>
      )}

      <div
        id={listboxId}
        ref={listboxRef}
        className={['tr-model-selector__content', snapshot.isEmpty ? 'is-empty' : ''].filter(Boolean).join(' ')}
        role="listbox"
        tabIndex={-1}
        aria-label={placeholder}
        aria-activedescendant={searchable ? undefined : activeDescendantId}
        onKeyDown={onListboxKeyDown}
      >
        {snapshot.groups.map((group) => {
          const groupTitleId = group.label ? `${optionIdPrefix}-group-${group.index}` : undefined
          return (
            <div
              key={group.key}
              className="tr-model-selector__group"
              role={group.label ? 'group' : 'presentation'}
              aria-labelledby={groupTitleId}
            >
              {group.label && (
                <div id={groupTitleId} className="tr-model-selector__group-title">
                  {group.label}
                </div>
              )}

              {group.items.map((option) => {
                const selected = snapshot.selectedValue === option.id
                const highlighted = snapshot.highlightedKey === option.key
                const optionId = `${optionIdPrefix}-option-${option.index}`
                const descriptionId = `${optionIdPrefix}-option-${option.index}-description`

                return (
                  <div
                    key={option.key}
                    id={optionId}
                    className={[
                      'tr-model-selector__option',
                      selected ? 'is-selected' : '',
                      highlighted ? 'is-highlighted' : '',
                      option.disabled ? 'is-disabled' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    data-model-selector-option-key={option.key}
                    role="option"
                    aria-selected={selected}
                    aria-disabled={option.disabled || undefined}
                    aria-describedby={option.description && !renderItem ? descriptionId : undefined}
                    onMouseEnter={() => {
                      if (!option.disabled && option.key !== snapshot.highlightedKey) {
                        skipScrollForKeyRef.current = option.key
                        store.setHighlightedKey(option.key)
                      }
                    }}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (!option.disabled) {
                        onSelect(option.raw)
                      }
                    }}
                  >
                    {renderItem ? (
                      renderItem({ option: option.raw, selected, highlighted })
                    ) : (
                      <>
                        <span className="tr-model-selector__option-main">
                          {renderIcon(option.icon, 'tr-model-selector__option-icon')}
                          <span className="tr-model-selector__option-text">
                            <span className="tr-model-selector__option-label" title={option.label}>
                              {option.label}
                            </span>
                            {option.description && (
                              <span
                                id={descriptionId}
                                className="tr-model-selector__option-description"
                                title={option.description}
                              >
                                {option.description}
                              </span>
                            )}
                          </span>
                        </span>
                        <IconCheck className="tr-model-selector__option-check" aria-hidden="true" focusable="false" />
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      {(renderFooter || snapshot.currentFields.length > 0) && (
        <div className="tr-model-selector__footer">
          {renderFooter ? (
            renderFooter(footerContext)
          ) : (
            <ModelSelectorFields
              fields={snapshot.currentFields}
              values={snapshot.currentValues}
              disabled={Boolean(snapshot.currentOption?.disabled)}
              onChange={onSetFeatureValue}
            />
          )}
        </div>
      )}
    </div>
  )
}

export function ModelSelector(props: ModelSelectorProps) {
  const {
    models: _models,
    value: _value,
    defaultValue: _defaultValue,
    featureValues: _featureValues,
    defaultFeatureValues: _defaultFeatureValues,
    renderTriggerText: _renderTriggerText,
    open: _open,
    defaultOpen: _defaultOpen,
    closeOnSelect: _closeOnSelect,
    disabled = MODEL_SELECTOR_DEFAULTS.disabled,
    searchable = MODEL_SELECTOR_DEFAULTS.searchable,
    placeholder: _placeholder,
    searchPlaceholder: _searchPlaceholder,
    emptyText: _emptyText,
    filterMethod: _filterMethod,
    variant = MODEL_SELECTOR_DEFAULTS.variant,
    size = MODEL_SELECTOR_DEFAULTS.size,
    placement = MODEL_SELECTOR_DEFAULTS.placement,
    offset = MODEL_SELECTOR_DEFAULTS.offset,
    appendTo,
    panelClass,
    onValueChange: _onValueChange,
    onOpenChange: _onOpenChange,
    onChange: _onChange,
    renderTrigger,
    renderItem,
    renderEmpty,
    renderHeader,
    renderFooter,
    className,
    ...restDivProps
  } = props

  const { store, snapshot, locale, effectivePlaceholder, effectiveSearchPlaceholder, effectiveEmptyText } =
    useModelSelector(props)
  const effectiveLang = restDivProps.lang ?? locale.domLang
  const effectiveDir = restDivProps.dir ?? locale.domDir
  const reactId = useId().replace(/:/g, '')
  const idPrefix = `tr-model-selector-${reactId}`
  const listboxId = `${idPrefix}-listbox`

  const referenceRef = useRef<HTMLSpanElement | null>(null)
  const [floatingEl, setFloatingEl] = useState<HTMLDivElement | null>(null)
  const [isPositioned, setIsPositioned] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  const [layoutModeRevision, setLayoutModeRevision] = useState(0)
  const pendingFocusRestoreRef = useRef<boolean | null>(null)
  const isRequestingCloseRef = useRef(false)
  const focusInsideFloatingRef = useRef(false)
  const prevOpenRef = useRef(snapshot.isOpen)

  useEffect(() => {
    setIsMounted(true)
    const refEl = referenceRef.current
    const stopObserving = refEl ? observeLayoutMode(refEl, () => setLayoutModeRevision((rev) => rev + 1)) : undefined
    return () => {
      stopObserving?.()
    }
  }, [])

  const [portalTarget, setPortalTarget] = useState<HTMLElement | ShadowRoot | null>(null)

  useIsomorphicLayoutEffect(() => {
    void layoutModeRevision
    if (!isMounted) {
      setPortalTarget(null)
      return
    }
    setPortalTarget(resolveOverlayTarget(referenceRef.current, { requestedTarget: appendTo }))
  }, [isMounted, appendTo, layoutModeRevision, snapshot.isOpen])

  const requestClose = useCallback(
    (restoreFocus: boolean) => {
      if (!store.getSnapshot().isOpen || isRequestingCloseRef.current) {
        return
      }

      const previousIntent = pendingFocusRestoreRef.current
      pendingFocusRestoreRef.current = restoreFocus
      isRequestingCloseRef.current = true
      try {
        const didRequestClose = store.requestClose()
        if (!didRequestClose) {
          pendingFocusRestoreRef.current = previousIntent
        }
      } finally {
        isRequestingCloseRef.current = false
      }
    },
    [store],
  )

  // Floating positioning & outside click controller
  useIsomorphicLayoutEffect(() => {
    const reference = referenceRef.current
    if (!snapshot.isOpen || !reference || !floatingEl) {
      setIsPositioned(false)
      return
    }

    const stop = createFloatingController({
      reference,
      floating: floatingEl,
      placement,
      offsetValue: offset,
      cssVarPrefix: '--tr-model-selector',
      onPositionedChange: setIsPositioned,
      onOutsidePointerDown: () => requestClose(false),
    })

    return () => {
      stop()
    }
  }, [snapshot.isOpen, floatingEl, placement, offset, portalTarget, requestClose])

  // Track whether focus is inside the floating panel before Portal DOM unmounts on controlled close.
  useEffect(() => {
    if (!snapshot.isOpen) {
      return
    }
    const ownerDoc = referenceRef.current?.ownerDocument ?? document
    const updateFocusInside = () => {
      const inside = isFocusInsideElement(floatingEl, ownerDoc)
      focusInsideFloatingRef.current = inside
      if (inside) {
        pendingFocusRestoreRef.current = null
      }
    }
    const handleFocusOut = (event: FocusEvent) => {
      if (!floatingEl) {
        focusInsideFloatingRef.current = false
        return
      }
      const nextTarget = event.relatedTarget
      const NodeCtor = ownerDoc.defaultView?.Node
      focusInsideFloatingRef.current = Boolean(
        NodeCtor && nextTarget instanceof NodeCtor && floatingEl.contains(nextTarget),
      )
    }
    updateFocusInside()
    ownerDoc.addEventListener('focusin', updateFocusInside, true)
    ownerDoc.addEventListener('focusout', handleFocusOut, true)
    return () => {
      ownerDoc.removeEventListener('focusin', updateFocusInside, true)
      ownerDoc.removeEventListener('focusout', handleFocusOut, true)
    }
  }, [snapshot.isOpen, floatingEl])

  // Focus restoration on close
  useEffect(() => {
    const wasOpen = prevOpenRef.current
    prevOpenRef.current = snapshot.isOpen

    if (wasOpen && !snapshot.isOpen) {
      const shouldRestoreFocus = pendingFocusRestoreRef.current ?? focusInsideFloatingRef.current
      pendingFocusRestoreRef.current = null
      focusInsideFloatingRef.current = false

      if (shouldRestoreFocus) {
        focusTriggerInRoot(referenceRef.current)
      }
    } else if (snapshot.isOpen && !wasOpen) {
      pendingFocusRestoreRef.current = null
    } else if (!snapshot.isOpen) {
      focusInsideFloatingRef.current = false
    }
  }, [snapshot.isOpen])

  const handleTriggerClick = useCallback(() => {
    if (snapshot.isOpen) {
      requestClose(false)
    } else {
      store.requestOpen()
    }
  }, [snapshot.isOpen, requestClose, store])

  const handleTriggerKey = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      handleTriggerKeydown(event.nativeEvent, {
        onEnter: () => store.requestOpen(),
      })
    },
    [store],
  )

  const handleSelectOption = useCallback(
    (option: ReactModelSelectorOption) => {
      const result = store.selectOption(option.id)
      if (result.shouldClose) {
        requestClose(true)
      }
    },
    [store, requestClose],
  )

  const handleSetFeatureValue = useCallback(
    (key: string, value: ModelSelectorFeatureValue) => {
      store.setFeatureValue(key, value)
    },
    [store],
  )

  const rootClassName = ['tr-model-selector', `tr-model-selector--${variant}`, `tr-model-selector--${size}`, className]
    .filter(Boolean)
    .join(' ')

  const triggerClassName = [
    'tr-model-selector__trigger',
    `tr-model-selector__trigger--${variant}`,
    `tr-model-selector__trigger--${size}`,
    snapshot.isOpen ? 'is-open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const dropdownNode = snapshot.isOpen ? (
    <div
      ref={setFloatingEl}
      className={['tr-model-selector__dropdown-wrapper', isPositioned ? 'is-positioned' : ''].filter(Boolean).join(' ')}
      lang={effectiveLang}
      dir={effectiveDir}
    >
      <div className="tr-model-selector__dropdown-surface">
        <ModelSelectorPanelView
          store={store}
          snapshot={snapshot}
          searchable={searchable}
          isPositioned={isPositioned}
          listboxId={listboxId}
          optionIdPrefix={idPrefix}
          placeholder={effectivePlaceholder}
          searchPlaceholder={effectiveSearchPlaceholder}
          emptyText={effectiveEmptyText}
          size={size}
          panelClass={panelClass}
          onSelect={handleSelectOption}
          onSetFeatureValue={handleSetFeatureValue}
          onClose={requestClose}
          renderHeader={renderHeader}
          renderItem={renderItem}
          renderEmpty={renderEmpty}
          renderFooter={renderFooter}
        />
      </div>
    </div>
  ) : null

  return (
    <div {...restDivProps} className={rootClassName} lang={effectiveLang} dir={effectiveDir}>
      <span ref={referenceRef} className="tr-model-selector__anchor">
        <button
          type="button"
          className={triggerClassName}
          title={snapshot.triggerText}
          disabled={disabled}
          aria-label={snapshot.triggerText}
          aria-expanded={snapshot.isOpen}
          aria-controls={listboxId}
          aria-haspopup="listbox"
          onClick={handleTriggerClick}
          onKeyDown={handleTriggerKey}
        >
          {renderTrigger ? (
            renderTrigger({
              option: snapshot.currentOption?.raw ?? null,
              label: snapshot.triggerLabel,
              open: snapshot.isOpen,
              featureValues: snapshot.currentValues,
              text: snapshot.triggerText,
            })
          ) : (
            <>
              <span className="tr-model-selector__trigger-content">
                {renderIcon(snapshot.currentOption?.icon, 'tr-model-selector__trigger-icon')}
                <span className="tr-model-selector__trigger-label">{snapshot.triggerText}</span>
              </span>
              <IconArrowDown className="tr-model-selector__trigger-chevron" aria-hidden="true" focusable="false" />
            </>
          )}
        </button>
      </span>

      {portalTarget && dropdownNode ? createPortal(dropdownNode, portalTarget as Element) : null}
    </div>
  )
}

export const TrModelSelector = ModelSelector
export default ModelSelector
