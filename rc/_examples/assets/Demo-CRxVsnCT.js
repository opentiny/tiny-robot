import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";/* empty css              */import{r as i}from"./index-9JtENZtb.js";import{T as a,c as d}from"./chunk-2KDTZO7N-BBpmuH5p.js";import{m as s}from"./data-DOk4oahh.js";import"./index-yBjzXJbu.js";import"./_commonjsHelpers-Cpj98o6Y.js";import"./index-CGes07fe.js";import"./index-aCbGg6Ov.js";function u(){const[r,o]=i.useState("general-model");return e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"model-selector-trigger-demo",children:e.jsx(a,{value:r,onValueChange:o,models:s,renderTrigger:({text:t,open:l})=>e.jsxs("span",{className:"model-selector-trigger-demo__content",children:[e.jsx("span",{className:"model-selector-trigger-demo__badge","aria-hidden":"true",children:"AI"}),e.jsx("span",{className:"model-selector-trigger-demo__label",children:t}),e.jsx(d,{className:`model-selector-trigger-demo__arrow${l?" is-open":""}`,"aria-hidden":"true",focusable:"false"})]})})}),e.jsx("style",{children:`
        .model-selector-trigger-demo {
          display: flex;
          min-height: 96px;
          align-items: center;
          padding: 20px;
          border: 1px solid var(--tr-border-color-default);
          border-radius: 12px;
          background: var(--tr-container-bg-default);
        }

        .model-selector-trigger-demo__content {
          display: inline-flex;
          width: 100%;
          align-items: center;
          gap: 8px;
        }

        .model-selector-trigger-demo__badge {
          display: inline-grid;
          width: 24px;
          height: 24px;
          flex: 0 0 auto;
          place-items: center;
          border-radius: 7px;
          background: var(--tr-color-primary-light);
          color: var(--tr-color-primary);
          font-size: 10px;
          font-weight: 700;
        }

        .model-selector-trigger-demo__label {
          min-width: 0;
          flex: 1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .model-selector-trigger-demo__arrow {
          width: 1em;
          height: 1em;
          flex: 0 0 auto;
          transition: transform 0.18s ease;
        }

        .model-selector-trigger-demo__arrow.is-open {
          transform: rotate(180deg);
        }

        @media (max-width: 480px) {
          .model-selector-trigger-demo__label,
          .model-selector-trigger-demo__arrow {
            display: none;
          }
        }
      `})]})}export{u as default};
