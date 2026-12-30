import { writeFileSync } from "node:fs";
// 0.93.90 减负：悬浮槽位同步 rAF 合并、样式按需写入、滚动轻量切换
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515057,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && document.getElementById('tbDockSlot')");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");
  await page.eval("(function(){syncToTop(); return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.90';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='减负', lead:pn.lead.slice(-1), nw:k.new||0, tn:k.tune||0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.90「减负」公告置顶且版本无关、含 new 与 tune 项",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.nw >= 1 && A.tn >= 1, A);

  /* B. 桌面槽位几何保持一致 */
  const B = await page.eval(`(function(){try{
    syncToTop();
    var dk = document.getElementById('mxDock'), ds = document.getElementById('tbDockSlot'), tb = document.getElementById('toTopBtn');
    var dr = dk.getBoundingClientRect(), sr = ds.getBoundingClientRect();
    return {inBar: dk.classList.contains('in-bar'), dx: Math.abs(dr.left - sr.left), dw: Math.abs(dr.width - sr.width), dy: Math.abs(dr.top - sr.top),
      tbCls: tb.classList.contains('in-rail') || tb.classList.contains('in-bar'), cnt: window.__hxFloatSyncN};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 桌面音乐坞贴合 tbDockSlot（位置/宽度误差 ≤1px、in-bar），回顶钮入槽且计数器递增",
    !B.err && B.inBar === true && B.dx <= 1 && B.dw <= 1 && B.dy <= 1 && B.tbCls === true && typeof B.cnt === "number" && B.cnt > 0, B);

  /* C1. DOM 变动合并：同一轮 30 次 DOM 增删只触发很少几次槽位重算 */
  const C1 = await page.eval(`(async function(){try{
    await new Promise(function(r){setTimeout(r,80);});
    var n0 = window.__hxFloatSyncN, ap = document.getElementById('app');
    for (var i=0;i<30;i++){ var d = document.createElement('span'); d.className = 'hx-tmp-probe'; ap.appendChild(d); ap.removeChild(d); }
    await new Promise(function(r){setTimeout(r,180);});
    return {delta: window.__hxFloatSyncN - n0};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 同一帧内 30 次 DOM 增删合并后槽位重算次数 ≤4（合并调度生效）",
    !C1.err && C1.delta >= 1 && C1.delta <= 4, C1);

  /* C2. 滚动合并与 show 切换：连发 40 次 scroll 事件只重算少量次数，且滚动>360 后回顶钮正确显示 */
  const C2 = await page.eval(`(async function(){try{
    await new Promise(function(r){setTimeout(r,80);});
    var tb = document.getElementById('toTopBtn'), n0 = window.__hxFloatSyncN;
    for (var i=0;i<40;i++){ window.dispatchEvent(new Event('scroll')); document.dispatchEvent(new Event('scroll')); }
    await new Promise(function(r){setTimeout(r,180);});
    var dScroll = window.__hxFloatSyncN - n0;
    var ovs = Array.prototype.slice.call(document.querySelectorAll('.overlay,.hs-modal,.person-overlay,#side.open')).map(function(o){return {el:o, p:o.parentNode, nx:o.nextSibling};});
    ovs.forEach(function(o){ o.p.removeChild(o.el); });
    var sc = document.querySelector('.screen');
    var canInner = !!(sc && sc.scrollHeight > sc.clientHeight + 5);
    if (canInner) { sc.scrollTop = 700; } else { window.scrollTo(0, 700); }
    window.dispatchEvent(new Event('scroll'));
    await new Promise(function(r){setTimeout(r,180);});
    var showAtLow = tb.classList.contains('show');
    if (canInner) { sc.scrollTop = 0; } else { window.scrollTo(0, 0); }
    window.dispatchEvent(new Event('scroll'));
    await new Promise(function(r){setTimeout(r,180);});
    var showAtTop = tb.classList.contains('show');
    ovs.forEach(function(o){ o.p.insertBefore(o.el, o.nx && o.nx.parentNode === o.p ? o.nx : null); });
    return {dScroll: dScroll, showAtLow: showAtLow, showAtTop: showAtTop, canInner: canInner, top: (canInner ? sc.scrollTop : window.scrollY), restored: ovs.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("C2 连发 80 次 scroll 合并后槽位重算 ≤4 次；滚动超过 360 回顶钮 show、回到顶部后隐藏",
    !C2.err && C2.dScroll <= 4 && C2.showAtLow === true && C2.showAtTop === false, C2);

  /* D. 幂等：连续两次 syncFloatChrome 后内联样式字符串不再变化 */
  const D = await page.eval(`(function(){try{
    syncFloatChrome();
    var s1 = document.getElementById('mxDock').getAttribute('style') || '';
    var s2 = document.getElementById('toTopBtn').getAttribute('style') || '';
    syncFloatChrome();
    var s3 = document.getElementById('mxDock').getAttribute('style') || '';
    var s4 = document.getElementById('toTopBtn').getAttribute('style') || '';
    return {same: s1 === s3 && s2 === s4, len: s1.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 连续重算幂等：内联样式字符串前后完全一致，无重复重写", !D.err && D.same === true && D.len > 0, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
