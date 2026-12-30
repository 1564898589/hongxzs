// 0.93.58 齐整（画面打磨）：手机窄屏人物档案栏目名不折行 + 场面卡接话行日期分隔
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 样式 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0];
    var p058 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.58'; })[0];
    var k058 = {}; if (p058) (p058.groups || []).forEach(function(g){ k058[g.kind] = (g.items || []).length; });
    var st = document.querySelector('style');
    var css = '';
    for (var i = 0; i < document.styleSheets.length; i++) { try { var rs = document.styleSheets[i].cssRules; for (var j = 0; j < rs.length; j++) css += rs[j].cssText + '\\n'; } catch (e) {} }
    var hasNowrap = /\\.dz-k\\s*\\{[^}]*white-space:\\s*nowrap/.test(css);
    var hasCol = /\\.dz-row\\s*\\{[^}]*grid-template-columns:\\s*60px/.test(css);
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has058:!!p058 && p058.name==='齐整', fix058:k058.fix||0, tune058:k058.tune||0, hasNowrap:hasNowrap, hasCol:hasCol};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.58、公告含 0.93.58「齐整」（fix≥1、tune≥1）且为头条",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName === "齐整" &&
    A.has058 && A.fix058 >= 1 && A.tune058 >= 1, A);
  ok("A2 样式生效：.dz-k 不换行（white-space:nowrap）且 .dz-row 栏位含 60px",
    !A.err && A.hasNowrap === true && A.hasCol === true, A);

  /* B. 场面卡已接话：接法与日期用「·」分隔 */
  const B = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    T.cards = []; T.seq = 0; T.byOcc = {meet:0, inspect:0, banquet:0, approve:0};
    var c = TS.makeCard(G, 'meet', {});
    var r = TS.reactCard(G, c.id, 'callout');
    var h = TS.cardHtml(c);
    var i = h.indexOf('你的接话：');
    var seg = i >= 0 ? h.slice(i, i + 120) : '';
    return {ok: r && r.ok, seg: seg, hasSep: h.indexOf('你的接话：当众点破 · ') >= 0, noOld: h.indexOf('当众点破 <span') < 0,
      hasDate: h.indexOf('2000 年 1 月') >= 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 已接话卡标题行为「你的接话：当众点破 · 2000 年 1 月」，接法与日期之间有「·」分隔且日期仍在",
    !B.err && B.ok && B.hasSep && B.noOld && B.hasDate, B);

  /* C. 手机 390 宽人物档案：栏目名单行、不溢出、不与内容重叠 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  const C = await page.eval(`(function(){try{
    var b = (G.npc && G.npc.boss) ? (G.npc.boss.wid || G.npc.boss.id) : '';
    var n = b ? findNpc(b) : G.world.npcs[0];
    G.personView = n.id; render();
    var pm = document.querySelector('.person-modal');
    if (!pm) return {noPm: true};
    var rows = pm.querySelectorAll('.dz-row');
    var ks = pm.querySelectorAll('.dz-k');
    var ws = ks.length ? getComputedStyle(ks[0]).whiteSpace : '';
    var gtc = rows.length ? getComputedStyle(rows[0]).gridTemplateColumns : '';
    var wrapN = 0, overN = 0, maxH = 0, worst = '';
    for (var i = 0; i < rows.length; i++) {
      var k = rows[i].querySelector('.dz-k'), v = rows[i].querySelector('.dz-v');
      if (!k || !v) continue;
      var kr = k.getBoundingClientRect(), vr = v.getBoundingClientRect();
      if (kr.width === 0 || kr.height === 0) continue;
      if (k.offsetHeight > 26) { wrapN++; if (k.offsetHeight > maxH) { maxH = k.offsetHeight; worst = k.textContent; } }
      if (kr.right > vr.left + 1.5) overN++;
    }
    return {name: n.name, rowN: rows.length, ws: ws, gtc: gtc, firstCol: parseFloat(gtc) || 0, wrapN: wrapN, overN: overN, maxH: maxH, worst: worst,
      sw: document.documentElement.scrollWidth, iw: window.innerWidth};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 手机 390 宽人物档案：.dz-k 计算样式为 nowrap、栏位首列 60px，无栏目名折成两行、无栏目名越界压到内容",
    !C.err && !C.noPm && C.ws === "nowrap" && C.firstCol === 60 && C.wrapN === 0 && C.overN === 0 && C.sw <= C.iw, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
