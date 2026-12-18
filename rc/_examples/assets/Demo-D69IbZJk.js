import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";/* empty css              */import{T as s}from"./chunk-2KDTZO7N-BBpmuH5p.js";import{s as l,m as a,v as o}from"./data-DEDlqs5i.js";import"./index-yBjzXJbu.js";import"./index-CGes07fe.js";import"./index-9JtENZtb.js";import"./_commonjsHelpers-Cpj98o6Y.js";import"./index-aCbGg6Ov.js";function _(){return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"model-selector-variants-demo",children:[e.jsxs("section",{className:"model-selector-variants-demo__group",children:[e.jsx("h4",{children:"尺寸"}),e.jsx("div",{className:"model-selector-variants-demo__list",children:l.map(r=>e.jsxs("div",{className:"model-selector-variants-demo__item",children:[e.jsx("span",{children:r.label}),e.jsx(s,{models:a,defaultValue:"general-model",size:r.value})]},r.value))})]}),e.jsxs("section",{className:"model-selector-variants-demo__group",children:[e.jsx("h4",{children:"外观"}),e.jsx("div",{className:"model-selector-variants-demo__list",children:o.map(r=>e.jsxs("div",{className:"model-selector-variants-demo__item",children:[e.jsx("span",{children:r.label}),e.jsx(s,{models:a,defaultValue:"general-model",variant:r.value})]},r.value))})]})]}),e.jsx("style",{children:`
        .model-selector-variants-demo {
          display: grid;
          gap: 24px;
          padding: 20px;
          border: 1px solid var(--tr-border-color-default);
          border-radius: 12px;
          background: var(--tr-container-bg-default);
        }

        .model-selector-variants-demo__group {
          display: grid;
          gap: 12px;
        }

        .model-selector-variants-demo__group h4 {
          margin: 0;
          color: var(--tr-text-primary);
          font-size: 14px;
        }

        .model-selector-variants-demo__list {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-start;
          gap: 24px;
        }

        .model-selector-variants-demo__item {
          display: flex;
          min-width: 140px;
          flex-direction: column;
          align-items: flex-start;
          gap: 8px;
        }

        .model-selector-variants-demo__item > span {
          color: var(--tr-text-secondary);
          font-size: 12px;
        }
      `})]})}export{_ as default};
