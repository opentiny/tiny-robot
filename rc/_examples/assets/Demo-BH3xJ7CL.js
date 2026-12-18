import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";/* empty css              */import{r as a}from"./index-9JtENZtb.js";import{T as s,I as t,a as l,b as i}from"./chunk-2KDTZO7N-BBpmuH5p.js";import"./index-yBjzXJbu.js";import"./_commonjsHelpers-Cpj98o6Y.js";import"./index-CGes07fe.js";import"./index-aCbGg6Ov.js";const d=[{id:"general-model",label:"通用模型",icon:t},{id:"reasoning-model",label:"推理模型",icon:l},{id:"lightweight-model",label:"轻量模型",icon:i}];function f(){const[o,r]=a.useState("general-model");return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"model-selector-basic-demo",children:[e.jsx(s,{value:o,onValueChange:r,models:d}),e.jsxs("span",{className:"model-selector-basic-demo__status","aria-live":"polite",children:["当前模型：",o]})]}),e.jsx("style",{children:`
        .model-selector-basic-demo {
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

        .model-selector-basic-demo__status {
          color: var(--tr-text-secondary);
          font-size: 13px;
        }
      `})]})}export{f as default};
