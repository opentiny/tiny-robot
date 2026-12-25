# Visual Baseline Exceptions Registry

Default policy: Vue 3, React 18, and Angular 20 share one canonical PNG baseline under `packages/test/visual/baselines/{component}/{scenario}[.{theme}][.{viewport}].png` with `threshold: 0` and `includeAA: true`. The [shared comparator](../helpers/strictScreenshot.ts) rejects any size change or differing pixel.

When a verified, non-bug visual difference exists for a specific scenario or framework, register it below before adding any `// @allow-visual-exception(issue#...)` annotation in a spec:

| Component / Scenario | Framework | Tracking Issue | Reason | Reviewer | Mitigation (Local Tolerance / Separate Baseline) |
| --- | --- | --- | --- | --- | --- |
| *(none)* | — | — | — | — | — |
