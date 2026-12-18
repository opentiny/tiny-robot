import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";/* empty css              */import{r as a}from"./index-9JtENZtb.js";import{T as c}from"./chunk-2KDTZO7N-BBpmuH5p.js";import{i as o,m}from"./data-BfthXYUQ.js";import"./index-yBjzXJbu.js";import"./_commonjsHelpers-Cpj98o6Y.js";import"./index-CGes07fe.js";import"./index-aCbGg6Ov.js";function j(){const[s,t]=a.useState(o),[l,i]=a.useState(0);function d(r){t(r.featureValues)}function n(){i(r=>r+1),t(o)}return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"model-selector-feature-demo",children:[e.jsxs("div",{className:"model-selector-feature-demo__result",children:[e.jsx("div",{children:"当前模型的有效值 · featureValues"}),e.jsx("pre",{"aria-live":"polite",children:JSON.stringify(s,null,2)})]}),e.jsxs("div",{className:"model-selector-feature-demo__actions",children:[e.jsx(c,{defaultValue:"a",models:m,defaultFeatureValues:o,closeOnSelect:!1,onChange:d},l),e.jsx("button",{type:"button",className:"model-selector-feature-demo__reset",onClick:n,children:"重置示例"})]})]}),e.jsx("style",{children:`
        .model-selector-feature-demo {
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
      `})]})}export{j as default};
