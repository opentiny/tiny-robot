/* empty css              */import{T as p}from"./opentiny-tiny-robot-angular-DhOKDttm.js";import{ɵ as f,a as l,d as i,c as n,q as d,e as s,u as m,A as v,x as _,t as u,f as g,h as x,C as b,i as y}from"./debug_node-DpHAebjl.js";import"./core-Dq4PhdoT.js";import"./index-CGes07fe.js";import"./common_module-BZJrbEj5.js";const C=[{id:"general-model",label:"通用模型"},{id:"reasoning-model",label:"推理模型"}],z=[{label:"small",value:"small"},{label:"normal",value:"normal"},{label:"large",value:"large"}],h=[{label:"outline",value:"outline"},{label:"ghost",value:"ghost"},{label:"muted",value:"muted"}],c=(t,a)=>a.value;function M(t,a){if(t&1&&(l(0,"div",3)(1,"span"),i(2),n(),v(3,"tr-model-selector",4),n()),t&2){const e=a.$implicit,o=_();s(2),u(e.label),s(),g("models",o.models)("size",e.value)}}function D(t,a){if(t&1&&(l(0,"div",3)(1,"span"),i(2),n(),v(3,"tr-model-selector",5),n()),t&2){const e=a.$implicit,o=_();s(2),u(e.label),s(),g("models",o.models)("variant",e.value)}}class r{models=C;sizes=z;variants=h;static ɵfac=function(e){return new(e||r)};static ɵcmp=f({type:r,selectors:[["demo-model-selector-variants"]],decls:13,vars:0,consts:[[1,"model-selector-variants-demo"],[1,"model-selector-variants-demo__group"],[1,"model-selector-variants-demo__list"],[1,"model-selector-variants-demo__item"],["defaultValue","general-model",3,"models","size"],["defaultValue","general-model",3,"models","variant"]],template:function(e,o){e&1&&(l(0,"div",0)(1,"section",1)(2,"h4"),i(3,"尺寸"),n(),l(4,"div",2),d(5,M,4,3,"div",3,c),n()(),l(7,"section",1)(8,"h4"),i(9,"外观"),n(),l(10,"div",2),d(11,D,4,3,"div",3,c),n()()()),e&2&&(s(5),m(o.sizes),s(6),m(o.variants))},dependencies:[p],styles:[`.model-selector-variants-demo[_ngcontent-%COMP%] {
      display: grid;
      gap: 24px;
      padding: 20px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 12px;
      background: var(--tr-container-bg-default);
    }

    .model-selector-variants-demo__group[_ngcontent-%COMP%] {
      display: grid;
      gap: 12px;
    }

    .model-selector-variants-demo__group[_ngcontent-%COMP%]   h4[_ngcontent-%COMP%] {
      margin: 0;
      color: var(--tr-text-primary);
      font-size: 14px;
    }

    .model-selector-variants-demo__list[_ngcontent-%COMP%] {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 24px;
    }

    .model-selector-variants-demo__item[_ngcontent-%COMP%] {
      display: flex;
      min-width: 140px;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    .model-selector-variants-demo__item[_ngcontent-%COMP%]    > span[_ngcontent-%COMP%] {
      color: var(--tr-text-secondary);
      font-size: 12px;
    }`]})}(typeof ngDevMode>"u"||ngDevMode)&&x(r,[{type:b,args:[{selector:"demo-model-selector-variants",standalone:!0,imports:[p],template:`
    <div class="model-selector-variants-demo">
      <section class="model-selector-variants-demo__group">
        <h4>尺寸</h4>
        <div class="model-selector-variants-demo__list">
          @for (size of sizes; track size.value) {
            <div class="model-selector-variants-demo__item">
              <span>{{ size.label }}</span>
              <tr-model-selector [models]="models" defaultValue="general-model" [size]="size.value" />
            </div>
          }
        </div>
      </section>

      <section class="model-selector-variants-demo__group">
        <h4>外观</h4>
        <div class="model-selector-variants-demo__list">
          @for (variant of variants; track variant.value) {
            <div class="model-selector-variants-demo__item">
              <span>{{ variant.label }}</span>
              <tr-model-selector [models]="models" defaultValue="general-model" [variant]="variant.value" />
            </div>
          }
        </div>
      </section>
    </div>
  `,styles:[`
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
  `]}]}],null,null);(typeof ngDevMode>"u"||ngDevMode)&&y(r,{className:"Demo",filePath:"model-selector/variants/demo.component.ts",lineNumber:79});export{r as Demo};
