const e=`.model-selector-feature-demo {
  display: flex;
  flex-flow: row-reverse wrap;
  align-items: flex-start;
  gap: 16px;
  padding: 20px;
  border: 1px solid var(--tr-border-color-default);
  border-radius: 12px;
  background: var(--tr-container-bg-default);
}

.model-selector-feature-demo__actions {
  display: flex;
  flex: 1 1 256px;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.model-selector-feature-demo__reset {
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid var(--tr-border-color-default);
  border-radius: 8px;
  background: var(--tr-container-bg-default);
  color: var(--tr-text-primary);
  font-size: 13px;
  cursor: pointer;
}

.model-selector-feature-demo__reset:hover {
  background: var(--tr-container-bg-hover);
}

.model-selector-feature-demo__result {
  flex: 1 1 200px;
  min-width: 0;
  color: var(--tr-text-secondary);
  font-size: 13px;
}

.model-selector-feature-demo__result pre {
  margin: 6px 0 0;
  padding: 8px 12px;
  overflow-wrap: anywhere;
  border-radius: 8px;
  background: var(--tr-container-bg-default-2);
  color: var(--tr-text-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  white-space: pre-wrap;
}
`;export{e as default};
