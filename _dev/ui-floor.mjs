// ui-floor.mjs —— 1.0.0 界面底线层：写入/刷新 index.html 的 #hx-ui-floor-v100（样式）与字号下限脚本。
//   · 字号下限 11px：运行时扫描全部样式表（含各模块动态注入的），把 <11px 的规则统一抬到 11px（SVG 图表文字除外）
//   · 手机（≤760px）触控目标 ≥44px：按钮、页签、可点标签
//   · 宽屏（≥1600px）容器放到 1400px
//   · 手机节奏条紧凑成一行
// 用法：node _dev/ui-floor.mjs --write
import fs from "node:fs";
const P = "index.html";
const s = fs.readFileSync(P, "utf8");
const block = [
  '<style id="hx-ui-floor-v100">',
  '/* ============================================================',
  '   1.0.0 界面底线层（由 _dev/ui-floor.mjs 生成，勿手改；规范见 _dev/UI设计规范.md）',
  '   ============================================================ */',
  '[style*="font-size:10.5px"],[style*="font-size:10.8px"],[style*="font-size:10px"],[style*="font-size:9.5px"],[style*="font-size:9px"],[style*="font-size:8.8px"],[style*="font-size:8.6px"],[style*="font-size:8.5px"],[style*="font-size:8px"],[style*="font-size:7px"]{font-size:11px!important;}',
  '@media (min-width:1600px){',
  '  .topbar-in,.layout{max-width:1400px;}',
  '  .layout{grid-template-columns:minmax(0,1fr) 360px;}',
  '}',
  '@media (max-width:760px){',
  '  #app button,.annc-ov button,.hs-modal button,.person-overlay button,.queue-host button,.hx-pace-dock button,.mx-dock button{min-height:44px;min-width:44px;}',
  '  #app div[onclick]{min-height:44px;}',
  '  #app input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]):not([type=color]),#app select,#app textarea{min-height:44px;}',
  '  #app span[onclick]{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;}',
  '  #app b[onclick]{display:inline-flex;align-items:center;min-height:44px;min-width:44px;}',
  '  #app button.icon-btn,#app button.st-help,#app .annc-close,#app .annc-back,#app .annc-tab,.annc-ov .annc-close,.annc-ov .annc-back,.annc-ov .annc-tab{min-width:44px;padding-left:14px;padding-right:14px;}',
  '  #app a[onclick]:not(p a):not(li a):not(dd a){display:inline-flex;align-items:center;min-height:44px;}',
  '  #app .tb-chip,#app .pace-chip{min-height:44px;}',
  '  .hx-pace-dock .hx-dline{flex-wrap:nowrap;gap:6px;}',
  '  .hx-pace-dock .hx-dock-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '  .hx-pace-dock .hx-dock-pos,.hx-pace-dock .hx-dock-gear,.hx-pace-dock .hx-dock-auto,.hx-pace-dock .hx-dock-help,.hx-pace-dock .hx-dock-sub{display:none!important;}',
  '  .hx-pace-dock .hx-dock-adv{display:inline-flex!important;}',
  '  .layout{padding-bottom:96px;}',
  '}',
  '</style>',
  '<script id="hx-ui-floor-script">',
  '/* 字号下限：扫描全部样式表（含模块运行时注入的），<11px 的规则统一抬到 11px；SVG 图表文字除外。 */',
  '(function(){',
  '  function floor(){',
  '    try{',
  '      var out=[],seen={};',
  '      (function walk(rules){',
  '        for(var i=0;i<rules.length;i++){',
  '          var r=rules[i];',
  '          try{',
  '            if(r.selectorText){',
  '              if(!r.style||!/px$/.test(r.style.fontSize))continue;',
  '              var px=parseFloat(r.style.fontSize);',
  '              if(!(px<11))continue;',
  "              if(/(^|\\s)(text|tspan)\\b|\\bsvg\\b|canvas|\\.mp-[^ ,]*(text|lbl)/.test(r.selectorText))continue;",
  '              if(seen[r.selectorText])continue;',
  '              try{document.querySelector(r.selectorText);}catch(eBad){continue;}   // 嵌套选择器（&）等，单独成规则也不合法',
  '              seen[r.selectorText]=1;out.push(r.selectorText);',
  '              continue;',
  '            }',
  '            if(r.cssRules)walk(r.cssRules);',
  '          }catch(eR){}',
  '        }',
  '      })(document.styleSheets);',
  '      var st=document.getElementById("hx-ui-font-floor");',
  '      if(!st){st=document.createElement("style");st.id="hx-ui-font-floor";(document.head||document.documentElement).appendChild(st);}',
  '      /* 一条规则一个选择器：拼成一条的话，任何一个坏选择器都会让整条被丢弃 */',
  '      var txt=out.map(function(sel){return sel+"{font-size:11px!important}";}).join(String.fromCharCode(10));',
  '      if(st.textContent!==txt)st.textContent=txt;',
  '    }catch(e){}',
  '  }',
  '  var timer=0,sched=function(){clearTimeout(timer);timer=setTimeout(floor,60);};',
  '  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",sched);else sched();',
  '  function hasStyle(n){if(!n||n.nodeType!==1)return false;if(n.tagName==="STYLE"||(n.tagName==="LINK"&&/stylesheet/i.test(n.rel||"")))return true;try{return !!n.querySelector("style,link");}catch(e){return false;}}',
  '  /* 页面把 <style> 嵌在整块 innerHTML 里注入时，addedNodes 只有顶层节点，要往子树里找 */',
  '  try{new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var n=ms[i].addedNodes;for(var j=0;j<n.length;j++){if(hasStyle(n[j])){sched();return;}}}}).observe(document.documentElement||document,{childList:true,subtree:true});}catch(e){}',
  '  try{window.addEventListener("load",sched);window.addEventListener("hashchange",sched);}catch(e){}',
  '})();',
  '</script>'
].join("\n");
let t = s.replace(/\r\n/g, "\n");
const re = /\n<style id="hx-ui-floor-v100">[\s\S]*?<\/script>\n/;
if (re.test(t)) t = t.replace(re, "\n" + block + "\n");
else { if (!t.includes("\n</head>\n")) throw new Error("no </head> anchor"); t = t.replace("\n</head>\n", "\n" + block + "\n</head>\n"); }
fs.writeFileSync(P, s.includes("\r\n") ? t.replace(/\n/g, "\r\n") : t);
console.log("floor block written (" + block.split("\n").length + " lines)");
