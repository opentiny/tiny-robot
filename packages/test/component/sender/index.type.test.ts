import type { SpeechCallbacks, SpeechConfig, SpeechHandler } from '@opentiny/tiny-robot'

class LanguageSpeechHandler implements SpeechHandler {
  start(callbacks: SpeechCallbacks, lang = 'zh-CN') {
    void callbacks
    void lang
  }
  stop() {}
  isSupported() {
    return true
  }
}

const languageConfig: SpeechConfig = { customHandler: new LanguageSpeechHandler() }
void languageConfig
