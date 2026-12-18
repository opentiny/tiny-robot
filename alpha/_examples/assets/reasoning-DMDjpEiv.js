import{v as f}from"./runtime-dom.esm-bundler-BeoY0oPc.js";import{g}from"./index6-ChSqNpg9.js";import{S as d}from"./tiny-robot-svgs-C0p33Gyo.js";import{d as h,a0 as k,c as x,a,bp as _,H as y,I as C,b8 as r,aJ as i,o as w}from"./index-BtnOvdBS.js";import"./index-BHxUxTFO.js";import"./index-D50YbNdi.js";import"./vue.runtime.esm-bundler-COnK4WK1.js";import"./loading-shadow-Dgjzrgwo.js";import"./useStableId-DFzT0A_b.js";import"./_plugin-vue_export-helper-lGy7RumW.js";import"./utils-BVurN0Wn.js";import"./index5-BTqSapEr.js";const b={style:{display:"flex","flex-direction":"column",gap:"16px"}},S={style:{display:"flex",gap:"8px","align-items":"center"}},l="二进制中1+1的结果是10。",c=`首先，用户的问题是：“二进制中1+1的结果是多少，请给出简要回答”。这是一个关于二进制加法的问题。

在二进制系统中，只有两个数字：0和1。当我们将1和1相加时，根据二进制加法规则，1 + 1等于10。这是因为在二进制中，1 + 1产生一个进位，所以结果为0，并进位1，因此写作10。

所以，二进制中1+1的结果是10。

用户要求简要回答，所以我应该直接给出答案，不需要过多解释。

最终回答：二进制中1+1的结果是10。`,R=h({__name:"reasoning",setup(T){const p=k(d,{style:{fontSize:"32px"}}),o=i(l),s=i(c),t=i({thinking:!1,open:!0}),u=async()=>{if(!t.value.thinking){t.value.thinking=!0,s.value="",o.value="";for(const n of c)await new Promise(e=>setTimeout(e,10)),s.value+=n;t.value.thinking=!1;for(const n of l)await new Promise(e=>setTimeout(e,10)),o.value+=n}},m=n=>{t.value[n.key]=n.value};return(n,e)=>(w(),x("div",b,[a("div",S,[a("label",null,[_(a("input",{type:"checkbox","onUpdate:modelValue":e[0]||(e[0]=v=>t.value.open=v)},null,512),[[f,t.value.open]]),e[1]||(e[1]=y(" 展开推理过程 ",-1))]),a("button",{onClick:u},"重放推理")]),C(r(g),{content:o.value,reasoning_content:s.value,avatar:r(p),state:t.value,onStateChange:m},null,8,["content","reasoning_content","avatar","state"])]))}});export{R as default};
