/* empty css              */import{T as n}from"./opentiny-tiny-robot-angular-DhOKDttm.js";import{ɵ as l,a as d,A as a,c as s,e as i,f as m,h as g,C as c,i as p}from"./debug_node-DpHAebjl.js";import"./core-Dq4PhdoT.js";import"./index-CGes07fe.js";import"./common_module-BZJrbEj5.js";const f=[{id:"general-model",label:"通用模型",features:[{key:"search",label:"联网搜索",type:"switch"}]}];class t{models=f;renderTriggerText=({model:r,featureValues:e})=>e.search?`${r.label} · 联网`:r.label;static ɵfac=function(e){return new(e||t)};static ɵcmp=l({type:t,selectors:[["demo-model-selector-trigger-text"]],decls:2,vars:2,consts:[[1,"model-selector-trigger-text-demo"],["defaultValue","general-model",3,"models","renderTriggerText"]],template:function(e,o){e&1&&(d(0,"div",0),a(1,"tr-model-selector",1),s()),e&2&&(i(),m("models",o.models)("renderTriggerText",o.renderTriggerText))},dependencies:[n],styles:[`.model-selector-trigger-text-demo[_ngcontent-%COMP%] {
      display: flex;
      min-height: 96px;
      align-items: center;
      padding: 20px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 12px;
      background: var(--tr-container-bg-default);
    }`]})}(typeof ngDevMode>"u"||ngDevMode)&&g(t,[{type:c,args:[{selector:"demo-model-selector-trigger-text",standalone:!0,imports:[n],template:`
    <div class="model-selector-trigger-text-demo">
      <tr-model-selector defaultValue="general-model" [models]="models" [renderTriggerText]="renderTriggerText" />
    </div>
  `,styles:[`
    .model-selector-trigger-text-demo {
      display: flex;
      min-height: 96px;
      align-items: center;
      padding: 20px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 12px;
      background: var(--tr-container-bg-default);
    }
  `]}]}],null,null);(typeof ngDevMode>"u"||ngDevMode)&&p(t,{className:"Demo",filePath:"model-selector/trigger-text/demo.component.ts",lineNumber:27});export{t as Demo};
