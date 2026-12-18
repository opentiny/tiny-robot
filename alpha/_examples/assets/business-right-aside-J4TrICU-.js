import{d as v,c as a,a as e,F as h,aL as g,w as x,u as c,o,a$ as d,aX as f}from"./index-BtnOvdBS.js";import{_ as b}from"./_plugin-vue_export-helper-DlAUqK2U.js";const y=`<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      .preview-page {
        box-sizing: border-box;
        max-width: 720px;
        margin: 0 auto;
        padding: 20px;
      }

      .preview-header {
        padding: 8px 0 20px;
        border-bottom: 1px solid #dce3eb;
      }

      .preview-eyebrow {
        margin: 0 0 8px;
        color: #53708f;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .preview-title {
        margin: 0;
        color: #16283f;
        font-size: 30px;
        line-height: 1.2;
      }

      .preview-summary {
        margin: 12px 0 0;
        color: #64758a;
        font-size: 14px;
        line-height: 1.6;
      }

      .preview-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
        margin-top: 16px;
        color: #64758a;
        font-size: 13px;
      }

      .preview-status {
        color: #087443;
        font-weight: 700;
      }

      .preview-section {
        padding: 20px 0;
        border-bottom: 1px solid #dce3eb;
      }

      .preview-section__title {
        margin: 0 0 14px;
        color: #263d57;
        font-size: 16px;
      }

      .preview-source__title {
        color: #1f3854;
        font-size: 15px;
      }

      .preview-source__meta,
      .preview-source__summary {
        margin: 8px 0 0;
        color: #64758a;
        font-size: 13px;
        line-height: 1.5;
      }

      .preview-list {
        display: grid;
        gap: 10px;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .preview-list > li {
        position: relative;
        padding-left: 22px;
        color: #4e6075;
        font-size: 14px;
        line-height: 1.5;
      }

      .preview-list > li::before {
        position: absolute;
        left: 0;
        color: #087443;
        content: '✓';
        font-weight: 700;
      }

      .preview-list--changes > li::before {
        color: #537da5;
        content: '•';
        font-size: 20px;
        line-height: 18px;
      }

      @media (max-width: 560px) {
        .preview-page {
          padding: 16px;
        }

        .preview-title {
          font-size: 26px;
        }
      }
    </style>
  </head>
  <body class="preview-body">
    <main class="preview-page">
      <header class="preview-header">
        <p class="preview-eyebrow">发布方案</p>
        <h1 class="preview-title">春季营销活动</h1>
        <p class="preview-summary">发布检查已完成，当前版本已按计划发布。</p>
        <div class="preview-meta">
          <span class="preview-status">已发布</span><span>发布时间：2026-04-18 20:00</span>
        </div>
      </header>
      <section class="preview-section preview-source">
        <h2 class="preview-section__title">当前引用</h2>
        <strong class="preview-source__title">__SOURCE_TITLE__</strong>
        <p class="preview-source__meta">__SOURCE_META__</p>
        <p class="preview-source__summary">__SOURCE_SUMMARY__</p>
      </section>
      <section class="preview-section">
        <h2 class="preview-section__title">检查清单</h2>
        <ul class="preview-list">
          <li>接口联调完成</li>
          <li>灰度开关已配置</li>
          <li>回归报告已归档</li>
        </ul>
      </section>
      <section class="preview-section">
        <h2 class="preview-section__title">变更摘要</h2>
        <ul class="preview-list preview-list--changes">
          <li>新增活动首页和权益说明</li>
          <li>优化发布前校验流程</li>
          <li>补充失败回滚提示</li>
        </ul>
      </section>
    </main>
  </body>
</html>
`,E={key:0,class:"business-panel business-panel--preview"},S=["srcdoc"],z={key:1,class:"business-panel business-panel--sources"},R={class:"source-list"},C=["onClick"],U={class:"source-list__title"},A={class:"source-list__meta"},I=v({__name:"business-right-aside",props:{panelId:{}},emits:["open-panel"],setup(r,{emit:_}){const m=_,l=f("requirements"),i=[{id:"requirements",title:"需求文档",meta:"PRD-2026-04",summary:"需求范围和验收口径已完成确认。"},{id:"api",title:"接口说明",meta:"API-RELEASE-07",summary:"接口契约稳定，联调结果满足发布前校验要求。"},{id:"regression",title:"回归报告",meta:"QA-2026-04-17",summary:"核心流程和兼容性验证通过，暂无阻塞缺陷。"}],t=c(()=>i.find(n=>n.id===l.value)??i[0]),w=c(()=>y.replace("__SOURCE_TITLE__",t.value.title).replace("__SOURCE_META__",t.value.meta).replace("__SOURCE_SUMMARY__",t.value.summary));function u(n){l.value=n,m("open-panel","preview")}return(n,p)=>r.panelId==="preview"?(o(),a("section",E,[e("iframe",{class:"preview-frame",title:"发布方案网页预览",sandbox:"allow-same-origin",srcdoc:w.value},null,8,S)])):r.panelId==="sources"?(o(),a("section",z,[p[0]||(p[0]=e("p",{class:"sources-intro"},"点击资料返回发布预览，并查看对应引用信息。",-1)),e("div",R,[(o(),a(h,null,g(i,s=>e("button",{key:s.id,class:"source-list__item",type:"button",onClick:T=>u(s.id)},[e("span",U,d(s.title),1),e("span",A,d(s.meta),1)],8,C)),64))])])):x("",!0)}}),O=b(I,[["__scopeId","data-v-aae9c3d6"]]);export{O as default};
