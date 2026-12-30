import { writeFileSync } from "node:fs";
// 0.93.89 不拆：外部政局弹层五派力量对比行窄屏换行不拆字
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515047,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.extPol");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.89';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='不拆', lead:pn.lead.slice(-1), fx:k.fix||0, tn:k.tune||0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.89「不拆」公告置顶且版本无关、含 fix 与 tune 项",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.fx >= 1 && A.tn >= 1, A);

  /* B. 桌面 1280：五派行单行排列，信任标签与占比同一行 */
  const B = await page.eval(`(function(){try{
    HX.extPol.openDom();
    var rows = Array.prototype.slice.call(document.querySelectorAll('#hxExtPolOv .fac-row'));
    var info = rows.map(function (r) {
      var sh = r.querySelector('.fac-share'), tr = r.querySelector('.fac-trust');
      if (!sh || !tr) return {miss:true};
      var sr = sh.getBoundingClientRect(), trr = tr.getBoundingClientRect(), rr = r.getBoundingClientRect();
      return {sameLine: Math.abs(sr.top - trr.top) < 6, trustH: Math.round(trr.height), trustTxt: tr.textContent, rowH: Math.round(rr.height),
        over: trr.right > rr.right + 1, sw: r.scrollWidth, cw: r.clientWidth};
    });
    return {n: rows.length, info: info,
      bud: Array.prototype.slice.call(document.querySelectorAll('#hxExtPolOv .ep-bud-row')).map(function (r) {
        var dv = r.querySelector('.ep-bud-delta'), vl = r.querySelector('.ep-bud-val');
        if (!dv || !vl) return {miss:true};
        var dr = dv.getBoundingClientRect(), vr = vl.getBoundingClientRect(), rr = r.getBoundingClientRect();
        return {deltaH: Math.round(dr.height), valH: Math.round(vr.height), sameLine: Math.abs(dr.top - vr.top) < 6, over: dr.right > rr.right + 1, sw: r.scrollWidth, cw: r.clientWidth};
      })};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 桌面端五派行与五本账行：占比/基准与信任/差额各自同行、行高单行、不溢出",
    !B.err && B.n >= 3 && B.info.every(function (x) { return !x.miss && x.sameLine && x.trustH <= 24 && !x.over && x.sw <= x.cw + 1; }) &&
    B.bud.length >= 3 && B.bud.every(function (x) { return !x.miss && x.sameLine && x.deltaH <= 24 && !x.over && x.sw <= x.cw + 1; }), B);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const C = await page.eval(`(function(){try{
    HX.extPol.openDom();
    var ov = document.getElementById('hxExtPolOv');
    var rows = Array.prototype.slice.call(document.querySelectorAll('#hxExtPolOv .fac-row'));
    var info = rows.map(function (r) {
      var sh = r.querySelector('.fac-share'), tr = r.querySelector('.fac-trust');
      if (!sh || !tr) return {miss:true};
      var sr = sh.getBoundingClientRect(), trr = tr.getBoundingClientRect(), rr = r.getBoundingClientRect();
      return {trustH: Math.round(trr.height), trustLines: Math.round(trr.height / 15), trustTxt: tr.textContent, shareH: Math.round(sr.height),
        over: trr.right > rr.right + 1 || trr.right > window.innerWidth + 1, sw: r.scrollWidth, cw: r.clientWidth,
        sameLine: Math.abs(sr.top - trr.top) < 6};
    });
    var row0 = rows[0]; if (row0) { var top = row0.getBoundingClientRect().top - 140; ov.scrollTop = ov.scrollTop + top; }
    return {n: rows.length, info: info, ovSW: ov.scrollWidth, winW: window.innerWidth,
      bud: Array.prototype.slice.call(document.querySelectorAll('#hxExtPolOv .ep-bud-row')).map(function (r) {
        var dv = r.querySelector('.ep-bud-delta'), vl = r.querySelector('.ep-bud-val');
        if (!dv || !vl) return {miss:true};
        var dr = dv.getBoundingClientRect(), vr = vl.getBoundingClientRect(), rr = r.getBoundingClientRect();
        return {deltaH: Math.round(dr.height), valH: Math.round(vr.height), over: dr.right > rr.right + 1 || dr.right > window.innerWidth + 1, sw: r.scrollWidth, cw: r.clientWidth};
      })};
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 150));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_extpolwrap_m.png", Buffer.from(s.data, "base64"));
  ok("C1 手机 390px：五派行信任与五本账行差额都单行不拆字（高度≤22px）、行内与弹层均不横向溢出",
    !C.err && C.n >= 3 && C.ovSW <= C.winW + 1 && C.info.every(function (x) { return !x.miss && x.trustH <= 22 && x.shareH <= 22 && !x.over && x.sw <= x.cw + 1; }) &&
    C.bud.length >= 3 && C.bud.every(function (x) { return !x.miss && x.deltaH <= 22 && x.valH <= 22 && !x.over && x.sw <= x.cw + 1; }), C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
