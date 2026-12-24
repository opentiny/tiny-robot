import { createApp } from 'vue'
import TinyRobot, * as components from '@opentiny/tiny-robot'

export function checkSenderPublicEntry() {
  const app = createApp({}).use(TinyRobot)
  return {
    removedExports: ['SenderCompat', 'TrSenderCompat'].filter((name) => name in components),
    senderAlias: components.Sender === components.TrSender,
    missingRegistrations: ['TrSender', 'TrAttachments'].filter((name) => !app.component(name)),
    oldRegistration: Boolean(app.component('TrSenderCompat')),
    missingActions: [
      'ActionButton',
      'SubmitButton',
      'ClearButton',
      'UploadButton',
      'VoiceButton',
      'WordCounter',
      'DefaultActionButtons',
    ].filter((name) => !(name in components) || !app.component(`Tr${name}`)),
    sharedRegistration: typeof components.useSenderContentRegistration,
  }
}
