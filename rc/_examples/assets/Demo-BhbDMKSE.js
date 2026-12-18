import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";/* empty css              */import{r as t}from"./index-9JtENZtb.js";import{T as d}from"./chunk-2KDTZO7N-BBpmuH5p.js";import{m}from"./data-JovA5puh.js";import"./index-yBjzXJbu.js";import"./_commonjsHelpers-Cpj98o6Y.js";import"./index-CGes07fe.js";import"./index-aCbGg6Ov.js";function u(){const[l,r]=t.useState("general-pro");return e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"model-selector-slots-demo",children:e.jsx(d,{value:l,onValueChange:r,models:m,searchable:!0,searchPlaceholder:"搜索模型",panelClass:"model-selector-custom-panel",renderHeader:({query:o})=>e.jsxs("div",{className:"model-selector-slots-demo__header",children:[e.jsx("strong",{children:"选择工作模型"}),e.jsx("small",{children:o?`正在搜索：${o}`:"根据当前任务选择合适的模型"})]}),renderItem:({option:o,selected:s})=>e.jsxs("span",{className:"model-selector-slots-demo__item",children:[e.jsxs("span",{children:[e.jsx("strong",{children:o.label}),e.jsx("small",{children:o.description})]}),s&&e.jsx("span",{className:"model-selector-slots-demo__selected",children:"当前"})]}),renderEmpty:({query:o})=>e.jsxs("span",{className:"model-selector-slots-demo__empty",children:["没有找到“",o,"”，请尝试其他关键词。"]}),renderFooter:({option:o,close:s})=>e.jsxs("div",{className:"model-selector-slots-demo__footer",children:[e.jsxs("small",{children:["已选择：",o?.label??"暂无"]}),e.jsx("button",{type:"button",onClick:s,children:"完成"})]})})}),e.jsx("style",{children:`
        .model-selector-slots-demo {
          display: flex;
          min-height: 120px;
          align-items: center;
          padding: 20px;
          border: 1px solid var(--tr-border-color-default);
          border-radius: 12px;
          background: var(--tr-container-bg-default);
        }

        .model-selector-slots-demo__header,
        .model-selector-slots-demo__item > span:first-child {
          display: flex;
          min-width: 0;
          flex-direction: column;
          gap: 2px;
        }

        .model-selector-slots-demo__header small,
        .model-selector-slots-demo__item small,
        .model-selector-slots-demo__footer small,
        .model-selector-slots-demo__empty {
          color: var(--tr-text-secondary);
          font-size: 12px;
        }

        .model-selector-slots-demo__item,
        .model-selector-slots-demo__footer {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .model-selector-slots-demo__item strong,
        .model-selector-slots-demo__item small {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .model-selector-slots-demo__selected {
          flex: 0 0 auto;
          color: var(--tr-color-primary);
          font-size: 12px;
        }

        .model-selector-slots-demo__footer button {
          min-height: 28px;
          padding: 3px 10px;
          border: 1px solid var(--tr-border-color-default);
          border-radius: 7px;
          background: var(--tr-container-bg-default);
          color: var(--tr-text-primary);
          cursor: pointer;
        }

        .model-selector-slots-demo__footer button:hover {
          background: var(--tr-container-bg-hover);
        }
      `})]})}export{u as default};
