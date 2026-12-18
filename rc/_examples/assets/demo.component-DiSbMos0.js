/* empty css              */import{c as f,T as m,d as g,e as c}from"./opentiny-tiny-robot-angular-DhOKDttm.js";import{s as u,ɵ as x,a as l,b as h,B as w,c as r,e as a,f as p,h as b,C as v,i as y,d as i,F as C,A as M,x as D,t as I,G as P}from"./debug_node-DpHAebjl.js";import"./core-Dq4PhdoT.js";import"./index-CGes07fe.js";import"./common_module-BZJrbEj5.js";const S=[{id:"general-model",label:"通用模型"},{id:"reasoning-model",label:"推理模型"},{id:"lightweight-model",label:"轻量模型"}];function T(d,t){if(d&1&&(l(0,"span",3)(1,"span",4),i(2,"AI"),r(),l(3,"span",5),i(4),r(),C(),M(5,"svg",6),r()),d&2){const e=t.text,n=t.open,s=D();a(4),I(e),a(),P("is-open",n),p("trSvgIcon",s.arrowDownIcon)}}class o{model=u("general-model",...ngDevMode?[{debugName:"model"}]:[]);models=S;arrowDownIcon=f;static ɵfac=function(e){return new(e||o)};static ɵcmp=x({type:o,selectors:[["demo-model-selector-icon-trigger"]],decls:3,vars:2,consts:[[1,"model-selector-trigger-demo"],[3,"modelValueChange","modelValue","models"],["trModelSelectorTrigger",""],[1,"model-selector-trigger-demo__content"],["aria-hidden","true",1,"model-selector-trigger-demo__badge"],[1,"model-selector-trigger-demo__label"],["aria-hidden","true","focusable","false",1,"model-selector-trigger-demo__arrow",3,"trSvgIcon"]],template:function(e,n){e&1&&(l(0,"div",0)(1,"tr-model-selector",1),h("modelValueChange",function(_){return n.model.set(_)}),w(2,T,6,4,"ng-template",2),r()()),e&2&&(a(),p("modelValue",n.model())("models",n.models))},dependencies:[m,g,c],styles:[`.model-selector-trigger-demo[_ngcontent-%COMP%] {
      display: flex;
      min-height: 96px;
      align-items: center;
      padding: 20px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 12px;
      background: var(--tr-container-bg-default);
    }

    .model-selector-trigger-demo__content[_ngcontent-%COMP%] {
      display: inline-flex;
      width: 100%;
      align-items: center;
      gap: 8px;
    }

    .model-selector-trigger-demo__badge[_ngcontent-%COMP%] {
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

    .model-selector-trigger-demo__label[_ngcontent-%COMP%] {
      min-width: 0;
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .model-selector-trigger-demo__arrow[_ngcontent-%COMP%] {
      width: 1em;
      height: 1em;
      flex: 0 0 auto;
      transition: transform 0.18s ease;
    }

    .model-selector-trigger-demo__arrow.is-open[_ngcontent-%COMP%] {
      transform: rotate(180deg);
    }

    @media (max-width: 480px) {
      .model-selector-trigger-demo__label[_ngcontent-%COMP%], 
   .model-selector-trigger-demo__arrow[_ngcontent-%COMP%] {
        display: none;
      }
    }`]})}(typeof ngDevMode>"u"||ngDevMode)&&b(o,[{type:v,args:[{selector:"demo-model-selector-icon-trigger",standalone:!0,imports:[m,g,c],template:`
    <div class="model-selector-trigger-demo">
      <tr-model-selector [modelValue]="model()" [models]="models" (modelValueChange)="model.set($event)">
        <ng-template trModelSelectorTrigger let-text="text" let-open="open">
          <span class="model-selector-trigger-demo__content">
            <span class="model-selector-trigger-demo__badge" aria-hidden="true">AI</span>
            <span class="model-selector-trigger-demo__label">{{ text }}</span>
            <svg
              [trSvgIcon]="arrowDownIcon"
              class="model-selector-trigger-demo__arrow"
              [class.is-open]="open"
              aria-hidden="true"
              focusable="false"
            ></svg>
          </span>
        </ng-template>
      </tr-model-selector>
    </div>
  `,styles:[`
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
  `]}]}],null,null);(typeof ngDevMode>"u"||ngDevMode)&&y(o,{className:"Demo",filePath:"model-selector/icon-trigger/demo.component.ts",lineNumber:92});export{o as Demo};
