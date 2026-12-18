const n=`.demo {
  display: grid;
  gap: var(--anchor-demo-gap, 16px);
}

.controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--anchor-demo-controls-gap, 12px 16px);
  color: var(--tr-text-secondary);
  font-size: 13px;
}

.controls label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: inherit;
  font-size: inherit;
}

.controls button {
  padding: 4px 10px;
}

.stage {
  position: relative;
  height: var(--anchor-demo-stage-height, 420px);
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--tr-container-bg-default);
}
`;export{n as default};
