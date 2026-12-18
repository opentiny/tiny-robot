const n=`.skill-inspector {
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(220px, 340px) minmax(0, 1fr);
  gap: 16px;
}

.skill-inspector .panel {
  min-width: 0;
  border: 1px solid color-mix(in srgb, var(--tr-text-primary) 8%, transparent);
  border-radius: 8px;
  background: var(--tr-container-bg-default);
  padding: 16px;
}

.skill-inspector .panel-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.skill-inspector .panel-heading > div {
  min-width: 0;
}

.skill-inspector .panel-heading h3 {
  margin: 0 0 4px;
  font-size: 16px;
}

.skill-inspector .panel-heading p {
  margin: 0;
  color: var(--tr-text-secondary);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.skill-inspector .action-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(72px, auto);
  gap: 8px;
}

.skill-inspector button,
.skill-inspector .directory-picker {
  min-width: 0;
  min-height: 36px;
  border: 1px solid color-mix(in srgb, var(--tr-text-primary) 8%, transparent);
  border-radius: 6px;
  background: var(--tr-container-bg-default-2);
  color: var(--tr-text-primary);
  cursor: pointer;
  font-size: 13px;
  line-height: 1.3;
  overflow-wrap: anywhere;
  white-space: normal;
}

.skill-inspector button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.skill-inspector .primary-action {
  flex: none;
  padding: 8px 12px;
}

.skill-inspector .danger-action {
  padding: 0 10px;
}

.skill-inspector .primary-action:hover {
  border-color: var(--tr-color-primary);
  color: var(--tr-color-primary);
}

.skill-inspector .danger-action:hover:not(:disabled) {
  border-color: var(--tr-color-error);
  color: var(--tr-color-error);
}

.skill-inspector .directory-picker {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 0 10px;
  color: var(--tr-text-secondary);
  text-align: center;
}

.skill-inspector .directory-picker span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.skill-inspector .directory-picker input {
  display: none;
}

.skill-inspector .error-message {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  color: var(--tr-color-error);
}

.skill-inspector .skill-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
}

.skill-inspector .skill-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 10px;
  border: 1px solid color-mix(in srgb, var(--tr-text-primary) 8%, transparent);
  border-radius: 8px;
  cursor: pointer;
  min-width: 0;
}

.skill-inspector .skill-item > span {
  min-width: 0;
}

.skill-inspector .skill-item.active {
  border-color: var(--tr-color-primary);
  box-shadow: 0 0 0 1px var(--tr-color-primary) inset;
  background: var(--tr-container-bg-default-2);
}

.skill-inspector .skill-item strong,
.skill-inspector .skill-item small {
  display: block;
  overflow-wrap: anywhere;
}

.skill-inspector .skill-item small {
  margin-top: 4px;
  color: var(--tr-text-secondary);
  line-height: 1.5;
}

.skill-inspector .skill-item em {
  flex: none;
  color: var(--tr-text-tertiary);
  font-size: 12px;
  font-style: normal;
  line-height: 20px;
}

.skill-inspector .detail-panel {
  min-width: 0;
}

.skill-inspector .storage-viewer {
  display: grid;
  grid-template-rows: minmax(120px, auto) minmax(220px, 1fr);
  gap: 12px;
}

.skill-inspector .storage-viewer h4 {
  margin: 0 0 8px;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.skill-inspector .file-tree {
  min-width: 0;
}

.skill-inspector .file-node-list {
  max-height: 240px;
  overflow: auto;
  padding-right: 4px;
}

.skill-inspector .file-node {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 26px;
  margin-top: 3px;
  padding-right: 8px;
  gap: 6px;
  text-align: left;
  font-size: 12px;
}

.skill-inspector .file-node.active {
  border-color: var(--tr-color-primary);
  color: var(--tr-color-primary);
  background: var(--tr-container-bg-default-2);
}

.skill-inspector .file-node.folder {
  cursor: default;
  border-color: transparent;
  background: transparent;
  color: var(--tr-text-secondary);
  font-weight: 600;
}

.skill-inspector .file-node.folder:hover {
  color: var(--tr-text-secondary);
}

.skill-inspector .file-node span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.skill-inspector .file-node em {
  flex: none;
  color: var(--tr-text-tertiary);
  font-size: 11px;
  font-style: normal;
}

.skill-inspector .resource-text {
  min-width: 0;
}

.skill-inspector .resource-text pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.skill-inspector pre {
  min-height: 260px;
  max-height: 420px;
  margin: 0;
  overflow: auto;
  border-radius: 8px;
  background: var(--tr-container-bg-default-2);
  padding: 14px;
  color: var(--tr-text-primary);
  font-size: 13px;
  line-height: 1.6;
}

@media (max-width: 768px) {
  .skill-inspector {
    grid-template-columns: 1fr;
  }

  .skill-inspector .panel-heading {
    flex-direction: column;
  }

  .skill-inspector .primary-action {
    width: 100%;
  }

  .skill-inspector .action-row {
    grid-template-columns: 1fr;
  }
}

@container (max-width: 760px) {
  .skill-inspector {
    grid-template-columns: 1fr;
  }
}
`;export{n as default};
