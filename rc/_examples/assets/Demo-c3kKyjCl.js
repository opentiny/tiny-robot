import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";/* empty css              */import{r as l}from"./index-9JtENZtb.js";import{T as s}from"./chunk-2KDTZO7N-BBpmuH5p.js";import{m as n}from"./data-DV32l0aF.js";import"./index-yBjzXJbu.js";import"./_commonjsHelpers-Cpj98o6Y.js";import"./index-CGes07fe.js";import"./index-aCbGg6Ov.js";function h(){const[r,d]=l.useState("general-model"),[o,t]=l.useState(!1);return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"model-selector-controlled-demo",children:[e.jsx(s,{value:r,onValueChange:d,open:o,onOpenChange:t,models:n}),e.jsx("button",{type:"button",className:"model-selector-controlled-demo__toggle",onClick:()=>t(a=>!a),children:o?"收起面板":"展开面板"}),e.jsxs("span",{className:"model-selector-controlled-demo__status","aria-live":"polite",children:["模型：",r," · 面板：",o?"展开":"收起"]})]}),e.jsx("style",{children:`
        .model-selector-controlled-demo {
          display: flex;
          min-height: 96px;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          padding: 20px;
          border: 1px solid var(--tr-border-color-default);
          border-radius: 12px;
          background: var(--tr-container-bg-default);
        }

        .model-selector-controlled-demo__toggle {
          min-height: 32px;
          padding: 4px 12px;
          border: 1px solid var(--tr-border-color-default);
          border-radius: 8px;
          background: var(--tr-container-bg-default);
          color: var(--tr-text-primary);
          font-size: 13px;
          cursor: pointer;
        }

        .model-selector-controlled-demo__toggle:hover {
          background: var(--tr-container-bg-hover);
        }

        .model-selector-controlled-demo__status {
          color: var(--tr-text-secondary);
          font-size: 13px;
        }
      `})]})}export{h as default};
