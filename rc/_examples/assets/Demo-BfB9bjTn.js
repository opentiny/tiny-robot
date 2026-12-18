import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";/* empty css              */import{r as a}from"./index-9JtENZtb.js";import{T as t,I as s,b as l,a as r}from"./chunk-2KDTZO7N-BBpmuH5p.js";import"./index-yBjzXJbu.js";import"./_commonjsHelpers-Cpj98o6Y.js";import"./index-CGes07fe.js";import"./index-aCbGg6Ov.js";const n=[{id:"general-pro",label:"通用模型 Pro",description:"适合问答、写作和代码生成",group:"通用模型",icon:s},{id:"general-fast",label:"通用模型 Fast",description:"低延迟，适合高频交互",group:"通用模型",icon:l},{id:"reasoning-pro",label:"推理模型 Pro",description:"适合数学和复杂分析",group:"推理模型",icon:r},{id:"reasoning-preview",label:"推理模型 Preview",description:"当前工作区暂不可用",group:"推理模型",disabled:!0,icon:r}];function h(){const[o,i]=a.useState("general-pro");return e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"model-selector-search-demo",children:e.jsx(t,{value:o,onValueChange:i,models:n,searchable:!0,searchPlaceholder:"搜索名称、能力或分组"})}),e.jsx("style",{children:`
        .model-selector-search-demo {
          display: flex;
          min-height: 120px;
          align-items: center;
          padding: 20px;
          border: 1px solid var(--tr-border-color-default);
          border-radius: 12px;
          background: var(--tr-container-bg-default);
        }
      `})]})}export{h as default};
