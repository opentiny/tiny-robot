/* empty css              */import{T as i,f as _,g as p,h as u,i as g}from"./opentiny-tiny-robot-angular-DhOKDttm.js";import{s as C,ɵ as v,a as n,b as f,B as y,c as l,e as r,f as x,d as s,H as M,t as m,J as D,g as b,w as P,y as O,z as w,h as F,C as E,i as S}from"./debug_node-DpHAebjl.js";import"./core-Dq4PhdoT.js";import"./index-CGes07fe.js";import"./common_module-BZJrbEj5.js";const T=[{id:"general-pro",label:"通用模型 Pro",description:"适合问答、写作和代码生成",group:"推荐",features:[{key:"search",label:"联网搜索",type:"switch"}]},{id:"reasoning-pro",label:"推理模型 Pro",description:"适合数学和复杂分析",group:"推荐"},{id:"lightweight-model",label:"轻量模型",description:"低延迟，适合高频交互",group:"其他"}];function k(o,t){if(o&1&&(n(0,"div",6)(1,"strong"),s(2,"选择工作模型"),l(),n(3,"small"),s(4),l()()),o&2){const e=t.query;r(4),m(e?"正在搜索："+e:"根据当前任务选择合适的模型")}}function q(o,t){o&1&&(n(0,"span",8),s(1,"当前"),l())}function B(o,t){if(o&1&&(n(0,"span",7)(1,"span")(2,"strong"),s(3),l(),n(4,"small"),s(5),l()(),M(6,q,2,0,"span",8),l()),o&2){const e=t.option,d=t.selected;r(3),m(e.label),r(2),m(e.description),r(),D(d?6:-1)}}function V(o,t){if(o&1&&(n(0,"span",9),s(1),l()),o&2){const e=t.query;r(),b("没有找到“",e,"”，请尝试其他关键词。")}}function A(o,t){if(o&1){const e=P();n(0,"div",10)(1,"small"),s(2),l(),n(3,"button",11),f("click",function(){const c=O(e).close;return w(c())}),s(4,"完成"),l()()}if(o&2){const e=t.option;r(2),b("已选择：",(e==null?null:e.label)??"暂无")}}class a{model=C("general-pro",...ngDevMode?[{debugName:"model"}]:[]);models=T;static ɵfac=function(e){return new(e||a)};static ɵcmp=v({type:a,selectors:[["demo-model-selector-slots"]],decls:6,vars:3,consts:[[1,"model-selector-slots-demo"],["searchPlaceholder","搜索模型","panelClass","model-selector-custom-panel",3,"modelValueChange","modelValue","models","searchable"],["trModelSelectorHeader",""],["trModelSelectorItem",""],["trModelSelectorEmpty",""],["trModelSelectorFooter",""],[1,"model-selector-slots-demo__header"],[1,"model-selector-slots-demo__item"],[1,"model-selector-slots-demo__selected"],[1,"model-selector-slots-demo__empty"],[1,"model-selector-slots-demo__footer"],["type","button",3,"click"]],template:function(e,d){e&1&&(n(0,"div",0)(1,"tr-model-selector",1),f("modelValueChange",function(h){return d.model.set(h)}),y(2,k,5,1,"ng-template",2)(3,B,7,3,"ng-template",3)(4,V,2,1,"ng-template",4)(5,A,5,1,"ng-template",5),l()()),e&2&&(r(),x("modelValue",d.model())("models",d.models)("searchable",!0))},dependencies:[i,_,p,u,g],styles:[`.model-selector-slots-demo[_ngcontent-%COMP%] {
      display: flex;
      min-height: 120px;
      align-items: center;
      padding: 20px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 12px;
      background: var(--tr-container-bg-default);
    }

    .model-selector-slots-demo__header[_ngcontent-%COMP%], 
   .model-selector-slots-demo__item[_ngcontent-%COMP%]    > span[_ngcontent-%COMP%]:first-child {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 2px;
    }

    .model-selector-slots-demo__header[_ngcontent-%COMP%]   small[_ngcontent-%COMP%], 
   .model-selector-slots-demo__item[_ngcontent-%COMP%]   small[_ngcontent-%COMP%], 
   .model-selector-slots-demo__footer[_ngcontent-%COMP%]   small[_ngcontent-%COMP%], 
   .model-selector-slots-demo__empty[_ngcontent-%COMP%] {
      color: var(--tr-text-secondary);
      font-size: 12px;
    }

    .model-selector-slots-demo__item[_ngcontent-%COMP%], 
   .model-selector-slots-demo__footer[_ngcontent-%COMP%] {
      display: flex;
      width: 100%;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .model-selector-slots-demo__item[_ngcontent-%COMP%]   strong[_ngcontent-%COMP%], 
   .model-selector-slots-demo__item[_ngcontent-%COMP%]   small[_ngcontent-%COMP%] {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .model-selector-slots-demo__selected[_ngcontent-%COMP%] {
      flex: 0 0 auto;
      color: var(--tr-color-primary);
      font-size: 12px;
    }

    .model-selector-slots-demo__footer[_ngcontent-%COMP%]   button[_ngcontent-%COMP%] {
      min-height: 28px;
      padding: 3px 10px;
      border: 1px solid var(--tr-border-color-default);
      border-radius: 7px;
      background: var(--tr-container-bg-default);
      color: var(--tr-text-primary);
      cursor: pointer;
    }

    .model-selector-slots-demo__footer[_ngcontent-%COMP%]   button[_ngcontent-%COMP%]:hover {
      background: var(--tr-container-bg-hover);
    }`]})}(typeof ngDevMode>"u"||ngDevMode)&&F(a,[{type:E,args:[{selector:"demo-model-selector-slots",standalone:!0,imports:[i,_,p,u,g],template:`
    <div class="model-selector-slots-demo">
      <tr-model-selector
        [modelValue]="model()"
        [models]="models"
        [searchable]="true"
        searchPlaceholder="搜索模型"
        panelClass="model-selector-custom-panel"
        (modelValueChange)="model.set($event)"
      >
        <ng-template trModelSelectorHeader let-query="query">
          <div class="model-selector-slots-demo__header">
            <strong>选择工作模型</strong>
            <small>{{ query ? '正在搜索：' + query : '根据当前任务选择合适的模型' }}</small>
          </div>
        </ng-template>

        <ng-template trModelSelectorItem let-option="option" let-selected="selected">
          <span class="model-selector-slots-demo__item">
            <span>
              <strong>{{ option.label }}</strong>
              <small>{{ option.description }}</small>
            </span>
            @if (selected) {
              <span class="model-selector-slots-demo__selected">当前</span>
            }
          </span>
        </ng-template>

        <ng-template trModelSelectorEmpty let-query="query">
          <span class="model-selector-slots-demo__empty">没有找到“{{ query }}”，请尝试其他关键词。</span>
        </ng-template>

        <ng-template trModelSelectorFooter let-option="option" let-close="close">
          <div class="model-selector-slots-demo__footer">
            <small>已选择：{{ option?.label ?? '暂无' }}</small>
            <button type="button" (click)="close()">完成</button>
          </div>
        </ng-template>
      </tr-model-selector>
    </div>
  `,styles:[`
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
  `]}]}],null,null);(typeof ngDevMode>"u"||ngDevMode)&&S(a,{className:"Demo",filePath:"model-selector/slots/demo.component.ts",lineNumber:128});export{a as Demo};
