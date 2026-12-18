/* empty css              */import{T as i}from"./opentiny-tiny-robot-angular-DhOKDttm.js";import{s as m,ɵ as u,a as r,b as p,c as d,d as c,e as a,f as g,g as _,K as b,h as f,C as v,i as x}from"./debug_node-DpHAebjl.js";import"./core-Dq4PhdoT.js";import"./index-CGes07fe.js";import"./common_module-BZJrbEj5.js";const h=[{id:"general-model",label:"通用模型"},{id:"reasoning-model",label:"推理模型"},{id:"lightweight-model",label:"轻量模型"}];class o{model=m("general-model",...ngDevMode?[{debugName:"model"}]:[]);open=m(!1,...ngDevMode?[{debugName:"open"}]:[]);models=h;toggleOpen(){this.open.update(t=>!t)}static ɵfac=function(n){return new(n||o)};static ɵcmp=u({type:o,selectors:[["demo-model-selector-controlled"]],decls:6,vars:6,consts:[[1,"model-selector-controlled-demo"],[3,"modelValueChange","openChange","modelValue","open","models"],["type","button",1,"model-selector-controlled-demo__toggle",3,"click"],["aria-live","polite",1,"model-selector-controlled-demo__status"]],template:function(n,e){n&1&&(r(0,"div",0)(1,"tr-model-selector",1),p("modelValueChange",function(l){return e.model.set(l)})("openChange",function(l){return e.open.set(l)}),d(),r(2,"button",2),p("click",function(){return e.toggleOpen()}),c(3),d(),r(4,"span",3),c(5),d()()),n&2&&(a(),g("modelValue",e.model())("open",e.open())("models",e.models),a(2),_(" ",e.open()?"收起面板":"展开面板"," "),a(2),b(" 模型：",e.model()," · 面板：",e.open()?"展开":"收起"," "))},dependencies:[i],styles:[`.model-selector-controlled-demo[_ngcontent-%COMP%] {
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

    .model-selector-controlled-demo__toggle[_ngcontent-%COMP%] {
      min-height: 32px;
      padding: 4px 12px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 8px;
      background: var(--tr-container-bg-default);
      color: var(--tr-text-primary);
      font-size: 13px;
      cursor: pointer;
    }

    .model-selector-controlled-demo__toggle[_ngcontent-%COMP%]:hover {
      background: var(--tr-container-bg-hover);
    }

    .model-selector-controlled-demo__status[_ngcontent-%COMP%] {
      color: var(--tr-text-secondary);
      font-size: 13px;
    }`]})}(typeof ngDevMode>"u"||ngDevMode)&&f(o,[{type:v,args:[{selector:"demo-model-selector-controlled",standalone:!0,imports:[i],template:`
    <div class="model-selector-controlled-demo">
      <tr-model-selector
        [modelValue]="model()"
        [open]="open()"
        [models]="models"
        (modelValueChange)="model.set($event)"
        (openChange)="open.set($event)"
      />
      <button type="button" class="model-selector-controlled-demo__toggle" (click)="toggleOpen()">
        {{ open() ? '收起面板' : '展开面板' }}
      </button>
      <span class="model-selector-controlled-demo__status" aria-live="polite">
        模型：{{ model() }} · 面板：{{ open() ? '展开' : '收起' }}
      </span>
    </div>
  `,styles:[`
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
  `]}]}],null,null);(typeof ngDevMode>"u"||ngDevMode)&&x(o,{className:"Demo",filePath:"model-selector/controlled/demo.component.ts",lineNumber:61});export{o as Demo};
