const n=`:root[data-theme] {
  color: var(--vp-c-text-1);
  /* Let the iframe element supply the docs card background. */
  background: transparent;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

.demo-aux-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 16px;
}

.demo-aux-control {
  min-height: 32px;
  padding: 5px 12px;
  border: 1px solid var(--vp-c-text-2);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
}

.demo-aux-control:hover:not(:disabled) {
  background: var(--vp-c-bg-soft);
}

.demo-aux-control:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.demo-aux-control:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
`;export{n as default};
