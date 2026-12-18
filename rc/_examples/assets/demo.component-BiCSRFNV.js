/* empty css              */import{T as _}from"./opentiny-tiny-robot-angular-DhOKDttm.js";import{s as p,ɵ as b,a as r,d as s,c as l,q as v,r as h,b as g,e as m,t as y,u as V,v as w,w as C,x as f,f as M,y as k,z as F,h as D,C as O,i as S}from"./debug_node-DpHAebjl.js";import{a as P}from"./core-Dq4PhdoT.js";import"./index-CGes07fe.js";import"./common_module-BZJrbEj5.js";const d={value:"low",label:"低"},i={value:"high",label:"高"},z=[{id:"a",label:"模型 A",features:[{key:"reasoning",label:"思考强度",type:"select",defaultValue:"off",options:[{value:"off",label:"关闭"},d,i,{value:"extra-high",label:"超高"}]},{key:"search",label:"联网搜索",type:"switch"}]},{id:"b",label:"模型 B",features:[{key:"reasoning",label:"思考强度",type:"select",defaultValue:"low",options:[d,i]}]},{id:"c",label:"模型 C",features:[{key:"reasoning",label:"思考强度",type:"select",options:[{value:"blocked",label:"暂不可用",disabled:!0},d,i]},{key:"format",label:"输出格式",type:"select",options:[]}]}],u={reasoning:"extra-high",search:!0},T=o=>[o];function N(o,t){if(o&1){const e=C();r(0,"tr-model-selector",6),g("selectionChange",function(c){k(e);const x=f();return F(x.handleChange(c))}),l()}if(o&2){const e=f();M("models",e.models)("defaultFeatureValues",e.initialFeatureValues)("closeOnSelect",!1)}}class n{models=z;initialFeatureValues=u;featureValues=p(u,...ngDevMode?[{debugName:"featureValues"}]:[]);demoVersion=p(0,...ngDevMode?[{debugName:"demoVersion"}]:[]);formattedValues=P(()=>JSON.stringify(this.featureValues(),null,2),...ngDevMode?[{debugName:"formattedValues"}]:[]);handleChange(t){this.featureValues.set(t.current.featureValues)}reset(){this.demoVersion.update(t=>t+1),this.featureValues.set(u)}static ɵfac=function(e){return new(e||n)};static ɵcmp=b({type:n,selectors:[["demo-model-selector-reasoning-effort"]],decls:11,vars:3,consts:[[1,"model-selector-feature-demo"],[1,"model-selector-feature-demo__result"],["aria-live","polite"],[1,"model-selector-feature-demo__actions"],["defaultValue","a",3,"models","defaultFeatureValues","closeOnSelect"],["type","button",1,"model-selector-feature-demo__reset",3,"click"],["defaultValue","a",3,"selectionChange","models","defaultFeatureValues","closeOnSelect"]],template:function(e,a){e&1&&(r(0,"div",0)(1,"div",1)(2,"div"),s(3,"当前模型的有效值 · featureValues"),l(),r(4,"pre",2),s(5),l()(),r(6,"div",3),v(7,N,1,3,"tr-model-selector",4,h),r(9,"button",5),g("click",function(){return a.reset()}),s(10,"重置示例"),l()()()),e&2&&(m(5),y(a.formattedValues()),m(2),V(w(1,T,a.demoVersion())))},dependencies:[_],styles:[`.model-selector-feature-demo[_ngcontent-%COMP%] {
      display: flex;
      flex-flow: row-reverse wrap;
      align-items: flex-start;
      gap: 16px;
      padding: 20px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 12px;
      background: var(--tr-container-bg-default);
    }

    .model-selector-feature-demo__actions[_ngcontent-%COMP%] {
      display: flex;
      flex: 1 1 256px;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }

    .model-selector-feature-demo__reset[_ngcontent-%COMP%] {
      min-height: 32px;
      padding: 4px 12px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 8px;
      background: var(--tr-container-bg-default);
      color: var(--tr-text-primary);
      font-size: 13px;
      cursor: pointer;
    }

    .model-selector-feature-demo__reset[_ngcontent-%COMP%]:hover {
      background: var(--tr-container-bg-hover);
    }

    .model-selector-feature-demo__result[_ngcontent-%COMP%] {
      flex: 1 1 200px;
      min-width: 0;
      color: var(--tr-text-secondary);
      font-size: 13px;
    }

    .model-selector-feature-demo__result[_ngcontent-%COMP%]   pre[_ngcontent-%COMP%] {
      margin: 6px 0 0;
      padding: 8px 12px;
      overflow-wrap: anywhere;
      border-radius: 8px;
      background: var(--tr-container-bg-default-2);
      color: var(--tr-text-primary);
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      white-space: pre-wrap;
    }`]})}(typeof ngDevMode>"u"||ngDevMode)&&D(n,[{type:O,args:[{selector:"demo-model-selector-reasoning-effort",standalone:!0,imports:[_],template:`
    <div class="model-selector-feature-demo">
      <div class="model-selector-feature-demo__result">
        <div>当前模型的有效值 · featureValues</div>
        <pre aria-live="polite">{{ formattedValues() }}</pre>
      </div>
      <div class="model-selector-feature-demo__actions">
        @for (version of [demoVersion()]; track version) {
          <tr-model-selector
            defaultValue="a"
            [models]="models"
            [defaultFeatureValues]="initialFeatureValues"
            [closeOnSelect]="false"
            (selectionChange)="handleChange($event)"
          />
        }
        <button type="button" class="model-selector-feature-demo__reset" (click)="reset()">重置示例</button>
      </div>
    </div>
  `,styles:[`
    .model-selector-feature-demo {
      display: flex;
      flex-flow: row-reverse wrap;
      align-items: flex-start;
      gap: 16px;
      padding: 20px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 12px;
      background: var(--tr-container-bg-default);
    }

    .model-selector-feature-demo__actions {
      display: flex;
      flex: 1 1 256px;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }

    .model-selector-feature-demo__reset {
      min-height: 32px;
      padding: 4px 12px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 8px;
      background: var(--tr-container-bg-default);
      color: var(--tr-text-primary);
      font-size: 13px;
      cursor: pointer;
    }

    .model-selector-feature-demo__reset:hover {
      background: var(--tr-container-bg-hover);
    }

    .model-selector-feature-demo__result {
      flex: 1 1 200px;
      min-width: 0;
      color: var(--tr-text-secondary);
      font-size: 13px;
    }

    .model-selector-feature-demo__result pre {
      margin: 6px 0 0;
      padding: 8px 12px;
      overflow-wrap: anywhere;
      border-radius: 8px;
      background: var(--tr-container-bg-default-2);
      color: var(--tr-text-primary);
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      white-space: pre-wrap;
    }
  `]}]}],null,null);(typeof ngDevMode>"u"||ngDevMode)&&S(n,{className:"Demo",filePath:"model-selector/reasoning-effort/demo.component.ts",lineNumber:89});export{n as Demo};
