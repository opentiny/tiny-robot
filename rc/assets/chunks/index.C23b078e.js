const n=`.chat-add-app {
  position: relative;
  container-type: inline-size;
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}
.chat-add-launcher {
  position: absolute;
  right: 24px;
  bottom: 24px;
  z-index: var(--tr-z-index-popover, 1000);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--tr-container-bg-default);
  color: var(--tr-color-primary);
  box-shadow: var(--tr-shadow-sm);
  cursor: pointer;
}
.chat-add-launcher:hover {
  background: var(--tr-color-primary-light);
}
.chat-add-launcher:focus-visible {
  outline: 2px solid var(--tr-color-primary);
  outline-offset: 3px;
}
.chat-add-window {
  container-type: inline-size;
  --tr-layout-bg-default: var(--tr-container-bg-default);
  --tr-chat-ui-header-bg: var(--tr-container-bg-default);
  --tr-chat-ui-main-bg: var(--tr-page-bg-default);
  --tr-chat-ui-footer-bg: var(--tr-page-bg-default);
  --tr-suggestion-popover-width: min(440px, calc(100cqw - 16px));
  width: 100%;
  min-width: 0;
  min-height: 0;
}
.chat-add-window .tr-welcome {
  box-sizing: border-box;
  width: 100%;
  padding: 24px 24px 0;
}
.chat-add-window .tr-welcome__title-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
}
.chat-add-window .tr-prompts {
  --tr-prompts-gap: 16px;
  box-sizing: border-box;
  width: 100%;
  padding: 16px 24px;
}
.chat-add-window .prompt-item {
  flex: 0 0 calc((100% - 16px) / 2);
  box-sizing: border-box;
  min-width: 0;
}
.chat-add-window--floating {
  border-radius: var(--tr-layout-floating-radius);
  box-shadow: var(--tr-layout-floating-shadow);
  overflow: hidden;
}
.chat-add-window--fullscreen {
  border-radius: 0;
  box-shadow: none;
}
@container (max-width: 519px) {
  .chat-add-launcher {
    right: 16px;
    bottom: 16px;
  }
  .chat-add-window .prompt-item {
    flex-basis: 100%;
  }
  .chat-add-window .tr-welcome {
    padding-inline: 12px;
  }
  .chat-add-window .tr-prompts {
    padding-inline: 12px;
  }
  .chat-add-window .tr-bubble__avatar {
    display: none;
  }
}
`;export{n as default};
