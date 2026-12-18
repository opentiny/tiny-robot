/* empty css              */import{I as m,a as i,b as c,T as s}from"./opentiny-tiny-robot-angular-DhOKDttm.js";import{s as p,ɵ as u,a as n,b as _,c as t,d as g,e as a,f as b,g as f,h as v,C as x,i as h}from"./debug_node-DpHAebjl.js";import"./core-Dq4PhdoT.js";import"./index-CGes07fe.js";import"./common_module-BZJrbEj5.js";class e{model=p("general-model",...ngDevMode?[{debugName:"model"}]:[]);models=[{id:"general-model",label:"通用模型",icon:m},{id:"reasoning-model",label:"推理模型",icon:i},{id:"lightweight-model",label:"轻量模型",icon:c}];static ɵfac=function(o){return new(o||e)};static ɵcmp=u({type:e,selectors:[["demo-model-selector-basic"]],decls:4,vars:3,consts:[[1,"model-selector-basic-demo"],[3,"modelValueChange","modelValue","models"],["aria-live","polite",1,"model-selector-basic-demo__status"]],template:function(o,l){o&1&&(n(0,"div",0)(1,"tr-model-selector",1),_("modelValueChange",function(r){return l.model.set(r)}),t(),n(2,"span",2),g(3),t()()),o&2&&(a(),b("modelValue",l.model())("models",l.models),a(2),f("当前模型：",l.model()))},dependencies:[s],styles:[`.model-selector-basic-demo[_ngcontent-%COMP%] {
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

    .model-selector-basic-demo__status[_ngcontent-%COMP%] {
      color: var(--tr-text-secondary);
      font-size: 13px;
    }`]})}(typeof ngDevMode>"u"||ngDevMode)&&v(e,[{type:x,args:[{selector:"demo-model-selector-basic",standalone:!0,imports:[s],template:`
    <div class="model-selector-basic-demo">
      <tr-model-selector [modelValue]="model()" [models]="models" (modelValueChange)="model.set($event)" />
      <span class="model-selector-basic-demo__status" aria-live="polite">当前模型：{{ model() }}</span>
    </div>
  `,styles:[`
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
  `]}]}],null,null);(typeof ngDevMode>"u"||ngDevMode)&&h(e,{className:"Demo",filePath:"model-selector/basic/demo.component.ts",lineNumber:35});export{e as Demo};
