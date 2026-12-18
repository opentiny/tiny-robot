import{r as v}from"./index-yBjzXJbu.js";import{r as E}from"./index-9JtENZtb.js";import"./_commonjsHelpers-Cpj98o6Y.js";var p={exports:{}},t={};/**
 * @license React
 * react-jsx-runtime.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var l;function O(){if(l)return t;l=1;var u=v(),i=Symbol.for("react.element"),s=Symbol.for("react.fragment"),R=Object.prototype.hasOwnProperty,d=u.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,y={key:!0,ref:!0,__self:!0,__source:!0};function m(n,r,c){var e,o={},f=null,_=null;c!==void 0&&(f=""+c),r.key!==void 0&&(f=""+r.key),r.ref!==void 0&&(_=r.ref);for(e in r)R.call(r,e)&&!y.hasOwnProperty(e)&&(o[e]=r[e]);if(n&&n.defaultProps)for(e in r=n.defaultProps,r)o[e]===void 0&&(o[e]=r[e]);return{$$typeof:i,type:n,key:f,ref:_,props:o,_owner:d.current}}return t.Fragment=s,t.jsx=m,t.jsxs=m,t}var x;function h(){return x||(x=1,p.exports=O()),p.exports}var a=h();function q(){const[u,i]=E.useState(0);return a.jsx(a.Fragment,{children:a.jsxs("button",{type:"button",className:"framework-counter",onClick:()=>i(s=>s+1),children:["点击次数：",u]})})}export{q as default};
