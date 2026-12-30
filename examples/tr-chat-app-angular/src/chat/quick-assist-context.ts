// Shared, dependency-free context type for the floating assistant and QuickAssist bridge.
export interface QuickAssistContextSummary {
  source: string
  selectedText: string
  query: string
  moduleName: string
  sanitizedTenant: string
}
