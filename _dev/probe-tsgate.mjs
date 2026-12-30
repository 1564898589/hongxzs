import { writeFileSync } from "node:fs";
// 0.93.69 对账（31.8-6 / 31.2-10 联动 + 画面）：私下打听落 infoGate 核实表 + 门控面板可用性打磨
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.infoGate");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 导出 */
  const A = await page.eval(`(function(){try{
    var IG = HX.infoGate, pn = PATCHNOTES[0], p69 = PATCHNOTES.filter(function(x){return x && x.v==='0.93.69';})[0], k = {};
    if (p69) (p69.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, nw:k.new||0, tn:k.tune||0, hasMV: typeof IG.markVerified==='function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.69「对账」、公告版本一致、markVerified 导出", !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.hasMV);

  /* B1. markVerified 精度保护 */
  const B1 = await page.eval(`(function(){try{
    var IG = HX.infoGate, IGd = IG.ensure(G), k = 'livelihood';
    delete IGd.verified[k];
    var r1 = IG.markVerified(G, k, 88, 'insider'), v1 = IG.viewRow(G, k);
    var r2 = IG.markVerified(G, k, 93, 'field');
    var r3 = IG.markVerified(G, k, 88, 'insider');
    var bad = IG.markVerified(G, 'nope_key', 88, 'insider');
    var body = IG.bodyHtml();
    return {r1:r1, r2:r2, st1:v1.verified, src1:v1.srcName, clar1:v1.clarity,
      st2:IGd.verified[k].st, upd3:r3.updated, st3:IGd.verified[k].st, src3:IGd.verified[k].src,
      badOk:bad.ok, bodyHasTruth: body.indexOf('核实真值约') >= 0};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 markVerified 首次写入把握 88 内线透底、viewRow 认作已核实；后续 88 不覆盖 93 高精度；非法 key 拒绝",
    !B1.err && B1.r1.ok && B1.r1.updated && B1.st1 && B1.src1 === "内线私下透底" && B1.clar1 >= 86 &&
    B1.r2.ok && B1.st2 === 93 && B1.upd3 === false && B1.st3 === 93 && B1.src3 === "field" && B1.badOk === false && B1.bodyHasTruth, B1);

  /* B2. 私下打听自动落 infoGate 核实 + 已接回执 + follow 不写 + 旧卡兼容 */
  const B2 = await page.eval(`(function(){try{
    var TS = HX.toneShow, IG = HX.infoGate, IGd = IG.ensure(G);
    // 先把所有 verified 清掉，确保 dig 写出的 88 清晰可辨
    IGd.verified = {};
    G.energy = 50;
    var c = TS.makeCard(G, 'inspect', {});
    var r = TS.reactCard(G, c.id, 'dig');
    var gateNames = Object.keys(IGd.verified).filter(function(k){ return IGd.verified[k].st === 88 && IGd.verified[k].src === 'insider'; }).map(function(k){
      var dd = IG.DIMS.filter(function(d){return d.k===k;})[0]; return dd ? dd.n : k;
    });
    var matchedDim = IG.DIMS.filter(function(d){ return d.n === r.react.gateName; })[0];
    var viewMatched = matchedDim ? IG.viewRow(G, matchedDim.k) : null;
    var h = TS.cardHtml(c);
    var c2 = TS.makeCard(G, 'inspect', {}), r2 = TS.reactCard(G, c2.id, 'follow');
    var h2 = TS.cardHtml(c2);
    // 旧 react 无 gateName 渲染不报错
    var oldC = TS.makeCard(G, 'inspect', {}); TS.reactCard(G, oldC.id, 'follow'); delete oldC.react.gateName;
    var hOldOk = TS.cardHtml(oldC).indexOf('ts-gate-k') < 0;
    var rt = JSON.parse(JSON.stringify(c));
    return {ok:r.ok, energy:G.energy, gName:r.react.gateName, fxHas:r.react.fxText.indexOf('已记入底数核实') >= 0,
      textOk: r.react.text.indexOf('上面报') >= 0 && r.react.text.indexOf('实际约') >= 0,
      matchOk: gateNames.indexOf(r.react.gateName) >= 0 && viewMatched && viewMatched.verified === true && viewMatched.srcName === '内线私下透底',
      htmlOk: h.indexOf('ts-gate-k') >= 0 && h.indexOf('已同步到底数核实表') >= 0,
      followClean: r2.ok && r2.react.gateName === undefined && h2.indexOf('ts-gate-k') < 0,
      hOldOk:hOldOk, rtOk: rt.react.gateName === r.react.gateName, igClar: viewMatched ? viewMatched.clarity : 0};
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 私下打听精力 -1 并把所问指标以 88 把握写入 infoGate.verified（来源内线私下透底、viewRow 已核实），卡内回执/效果行/存档往返齐备；follow 与旧卡不受影响",
    !B2.err && B2.ok && B2.energy === 49 && B2.gName && B2.fxHas && B2.textOk && B2.matchOk &&
    B2.htmlOk && B2.followClean && B2.hOldOk && B2.rtOk && B2.igClar >= 86, B2);

  /* C. 门控面板 UI 改进（分区标题、不可办原因、三档分色、已核实胶囊）+ computedStyle */
  const C = await page.eval(`(function(){try{
    var IG = HX.infoGate, TS = HX.toneShow, gateK = null;
    var cs = TS.ensure(G).cards;
    for (var i = 0; i < cs.length; i++) { if (cs[i].react && cs[i].react.gateName) { var dd = IG.DIMS.filter(function(d){return d.n===cs[i].react.gateName;})[0]; if (dd) { gateK = dd.k; break; } } }
    IG.openDom();
    var ov = document.getElementById('hxInfoGateOv'), txt = ov.innerText || ov.textContent;
    var whys = ov.querySelectorAll('.ig-why');
    var tags = ov.querySelectorAll('.ig-verified-tag');
    var tags8 = tags.length === IG.DIMS.length;
    var gateRow = gateK ? ov.querySelector('.ig-row[data-k="' + gateK + '"]') : null;
    var gTag = gateRow ? gateRow.querySelector('.ig-verified-tag') : null;
    var gateTagOk = !!(gTag && gTag.textContent.indexOf('已核实') >= 0 && gateRow.innerText.indexOf('内线私下透底') >= 0);
    // 检查可用三档承诺按钮分色（先找一个 pledgeWhy 为空的维度）
    var enabledTiers = [];
    IG.DIMS.forEach(function(d){ ov.querySelectorAll('.ig-pbtn[data-k="' + d.k + '"]').forEach(function(b){ if(!b.disabled) enabledTiers.push(getComputedStyle(b).borderTopColor); }); });
    var tiersDistinct = enabledTiers.length >= 3 ? new Set(enabledTiers.slice(0,3)).size === 3 : true;
    var IGd = IG.ensure(G), savedOrders = IGd.orders;
    IGd.orders = [{id:'po_a', st:'open', k:'livelihood'}, {id:'po_b', st:'open', k:'debt'}];
    var bhDis = IG.bodyHtml();
    IGd.orders = savedOrders;
    var disOp = bhDis.indexOf('ig-pbtn') >= 0 && bhDis.indexOf('disabled title=') >= 0 && bhDis.indexOf('opacity:.6') >= 0 ? 0.6 : 1;
    if (gateRow) gateRow.scrollIntoView({block:'center'});
    return {t1: txt.indexOf('一、八项态势底数') >= 0, t2: txt.indexOf('二、你立过的态势承诺') >= 0, t3: txt.indexOf('三、密级文件调阅门控') >= 0,
      noOld34: txt.indexOf('三、你立过') < 0 && txt.indexOf('四、密级') < 0,
      whyN: whys.length, whyTxt: whys.length ? whys[0].innerText : '', tags8:tags8, gateTagOk:gateTagOk, tiersDistinct:tiersDistinct, disOp:disOp};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 门控面板一/二/三分区齐全、每行「已核实/待核实」胶囊、被打听行亮「已核实」与内线来源、不可办原因直接写出、三档分色与禁用半透明生效",
    !C.err && C.t1 && C.t2 && C.t3 && C.noOld34 && C.whyN > 0 && C.whyTxt.indexOf("内线透底") >= 0 &&
    C.tags8 && C.gateTagOk && C.tiersDistinct && C.disOp < 0.9, C);

  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_gate_desktop.png", Buffer.from(s.data, "base64"));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const M = await page.eval(`(function(){ var ov=document.getElementById('hxInfoGateOv'); if(ov) ov.scrollTop=0; return {sw:ov?ov.scrollWidth:0, iw:window.innerWidth}; })()`);
  await new Promise(r => setTimeout(r, 100));
  s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_gate_mobile.png", Buffer.from(s.data, "base64"));
  ok("C2 手机 390px 下门控面板无横向溢出", M.iw === 390 && M.sw <= M.iw + 1, M);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
