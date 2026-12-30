// 0.93.56 接话（31.8-6 深化）：对一张场面演出卡当场表态一次
// 顺着官话接（信任+0.3/口碑-0.2）、当众点破（口碑+0.4/信任-0.4/纪律+0.3）、私下打听（精力1：摊开呈报偏差最大项的真账）。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.infoGate && typeof meetingHtml==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 / 三接法 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], TS = HX.toneShow;
    var p056 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.56'; })[0];
    var k056 = {}; if (p056) (p056.groups || []).forEach(function(g){ k056[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has056:!!p056 && p056.name==='接话', new056:k056.new||0, tune056:k056.tune||0,
      keys: TS.REACT_KEYS.join(','), names: TS.REACT_KEYS.map(function(k){ return TS.REACT[k].n + ':' + TS.REACT[k].cost; }).join('|'),
      hasReact: typeof TS.reactCard==='function', hasHtml: typeof TS.reactHtml==='function', hasBrief: typeof TS.reactBriefHtml==='function',
      sd: Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, 'toneShow') ? SAVE_DEFAULTS.toneShow : 'MISSING'};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.56、公告含 0.93.56「接话」且头条为当前版本、导出 reactCard/reactHtml/reactBriefHtml 齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has056 && A.new056 >= 2 && A.tune056 >= 1 && A.hasReact && A.hasHtml && A.hasBrief && A.sd === null, A);
  ok("A2 三接法与精力成本（顺着官话接 0 / 当众点破 0 / 私下打听 1）",
    !A.err && A.keys === "follow,callout,dig" && A.names === "顺着官话接:0|当众点破:0|私下打听:1", A);

  /* B. 三接法真改数 + 限制 */
  const B = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    function r1(v){ return Math.round(v*10)/10; }
    var snap = JSON.parse(JSON.stringify({ts:G.toneShow, st:G.stats, lo:G.local, hi:G.hidden, en:G.energy, logN:G.log.length}));
    snap.ig = G.infoGate ? JSON.parse(JSON.stringify(G.infoGate)) : null;
    if (typeof G.hidden.discipline !== 'number') G.hidden.discipline = 20;
    T.cards = []; T.seq = 0; T.byOcc = {meet:0, inspect:0, banquet:0, approve:0};
    function s(){ return {en:r1(+G.energy), tr:r1(+G.stats.trust), pop:r1(+G.stats.popularity), dis:r1(+G.hidden.discipline), logN:G.log.length}; }
    function d(a,b){ return {en:r1(b.en-a.en), tr:r1(b.tr-a.tr), pop:r1(b.pop-a.pop), dis:r1(b.dis-a.dis), logN:b.logN-a.logN}; }
    // follow
    var c1 = TS.makeCard(G, 'meet', {});
    var s0 = s(); var r1a = TS.reactCard(G, c1.id, 'follow'); var s1 = s();
    var c1r = c1.react && {k:c1.react.k, n:c1.react.n, ay:c1.react.ay, m:c1.react.m, text:c1.react.text, fxText:c1.react.fxText};
    // callout
    var c2 = TS.makeCard(G, 'inspect', {});
    var s2 = s(); var r2a = TS.reactCard(G, c2.id, 'callout'); var s3 = s();
    var c2r = c2.react && {k:c2.react.k, n:c2.react.n, text:c2.react.text, fxText:c2.react.fxText};
    // dig：精力不足拒绝；够时通过并摊开真账
    var c3 = TS.makeCard(G, 'banquet', {});
    var enKeep = G.energy; G.energy = 0;
    var r3low = TS.reactCard(G, c3.id, 'dig');
    G.energy = 50;
    // 期望的真账项：打听前 viewRow 偏差最大者（0.93.69 起打听后会把该项登记进 infoGate 核实表，故须在动作前取基准）
    var best = null, lo = G.local || {};
    HX.infoGate.DIMS.forEach(function(dd){ if (!dd || !dd.k || lo[dd.k] === undefined) return; var row = HX.infoGate.viewRow(G, dd.k); if (row && (!best || row.bias > best.bias)) best = {k:dd.k, name:row.name, reported:row.reported, truth:r1(+lo[dd.k]), clarity:row.clarity, bias:row.bias}; });
    var s4 = s(); var r3a = TS.reactCard(G, c3.id, 'dig'); var s5 = s();
    var c3r = c3.react && {k:c3.react.k, n:c3.react.n, text:c3.react.text, fxText:c3.react.fxText, fx:c3.react.fx};
    // 限制
    var rDup = TS.reactCard(G, c1.id, 'callout');
    var rBad = TS.reactCard(G, c1.id, 'nope');
    var rNo = TS.reactCard(G, 'ts_none', 'follow');
    var rNoKey = TS.reactCard(G, c2.id, 'follow');
    // 还原
    G.toneShow = snap.ts; G.stats = snap.st; G.local = snap.lo; G.hidden = snap.hi; G.energy = snap.en; G.log.length = snap.logN;
    if (snap.ig) G.infoGate = JSON.parse(JSON.stringify(snap.ig));
    return {r1ok:r1a && r1a.ok, d1:d(s0,s1), c1r:c1r, r2ok:r2a && r2a.ok, d2:d(s2,s3), c2r:c2r,
      r3low:{ok:r3low && r3low.ok, err:r3low.err}, r3ok:r3a && r3a.ok, d3:d(s4,s5), c3r:c3r, best:best,
      rDup:{ok:rDup && rDup.ok, err:rDup.err}, rBad:{ok:rBad && rBad.ok, err:rBad.err}, rNo:{ok:rNo && rNo.ok, err:rNo.err}, rNoKey:{ok:rNoKey && rNoKey.ok, err:rNoKey.err}};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 顺着官话接：高层信任 +0.3、口碑 -0.2、记一条日志、card.react 落盘（k/n/ay/m/text/fxText）",
    !B.err && B.r1ok && Math.abs(B.d1.tr - 0.3) < 0.051 && Math.abs(B.d1.pop + 0.2) < 0.051 && B.d1.logN >= 1 && B.d1.en === 0 &&
    B.c1r && B.c1r.k === "follow" && B.c1r.n === "顺着官话接" && typeof B.c1r.ay === "number" && B.c1r.text.length > 8 && B.c1r.fxText.indexOf("高层信任 +0.3") >= 0, B);
  ok("B2 当众点破：口碑 +0.4、高层信任 -0.4、纪律热度 +0.3、记日志",
    !B.err && B.r2ok && Math.abs(B.d2.pop - 0.4) < 0.051 && Math.abs(B.d2.tr + 0.4) < 0.051 && Math.abs(B.d2.dis - 0.3) < 0.051 && B.d2.logN >= 1 &&
    B.c2r && B.c2r.k === "callout" && B.c2r.fxText.indexOf("口碑 +0.4") >= 0 && B.c2r.fxText.indexOf("纪律热度 +0.3") >= 0, B);
  ok("B3 私下打听：精力不足 1 被拒；精力够时 -1、不碰信任口碑，文本摊开呈报偏差最大项（呈报值/真账/偏差/把握度与 infoGate.viewRow 一致）",
    !B.err && B.r3low && B.r3low.ok === false && /精力不足 1/.test(B.r3low.err || "") && B.r3ok && Math.abs(B.d3.en + 1) < 0.051 &&
    Math.abs(B.d3.tr) < 0.001 && Math.abs(B.d3.pop) < 0.001 && B.c3r && B.c3r.k === "dig" &&
    B.best && B.c3r.text.indexOf("「" + B.best.name + "」上面报 " + B.best.reported) >= 0 && B.c3r.text.indexOf("实际约 " + B.best.truth) >= 0 &&
    B.c3r.text.indexOf("把握 " + B.best.clarity + "%") >= 0, B);
  ok("B4 限制：同一张卡再接被拒「已经接过了」、未知接法/不存在卡/已接卡换接法均被拒并给理由",
    !B.err && B.rDup && B.rDup.ok === false && /已经接过/.test(B.rDup.err || "") &&
    B.rBad && B.rBad.ok === false && /未知接话/.test(B.rBad.err || "") &&
    B.rNo && B.rNo.ok === false && /没有这张演出卡/.test(B.rNo.err || "") &&
    B.rNoKey && B.rNoKey.ok === false && /已经接过/.test(B.rNoKey.err || ""), B);

  /* C. 渲染：大卡/小卡/弹层/actDom */
  const C = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    T.cards = []; T.seq = 0; T.byOcc = {meet:0, inspect:0, banquet:0, approve:0};
    var c1 = TS.makeCard(G, 'meet', {});
    TS.reactCard(G, c1.id, 'follow');
    var c2 = TS.makeCard(G, 'inspect', {});
    var c3 = TS.makeCard(G, 'banquet', {});
    TS.reactCard(G, c3.id, 'dig');
    function cnt(s, sub){ var n = 0, i = 0; while ((i = s.indexOf(sub, i)) >= 0) { n++; i += sub.length; } return n; }
    var h1 = TS.cardHtml(c1), h2 = TS.cardHtml(c2), h3 = TS.cardHtml(c3);
    var m1 = TS.miniCardHtml(c1), m2 = TS.miniCardHtml(c2), m3 = TS.miniCardHtml(c3);
    // 真实弹层 + actDom
    TS.openDom('inspect');
    var ov = document.getElementById('hxToneShowOv');
    var before = ov ? ov.innerHTML : '';
    var ar = TS.actDom('react', c2.id + '|callout');
    var after = ov ? ov.innerHTML : '';
    var ar2 = TS.actDom('react', c2.id + '|follow');
    TS.closeDom();
    return {h1Has:h1.indexOf('data-react="follow"')>=0, h1Title:h1.indexOf('你的接话：顺着官话接')>=0, h1Fx:h1.indexOf('即时效果：')>=0 && h1.indexOf('高层信任 +0.3')>=0,
      h2Btn:cnt(h2, 'ts-react-btn'), h2Title:h2.indexOf('你接一句')>=0, h2No:h2.indexOf('你的接话：')<0 && h2.indexOf('ts-react-fx')<0,
      h3Has:h3.indexOf('data-react="dig"')>=0 && h3.indexOf('上面报')>=0 && h3.indexOf('实际约')>=0,
      m1Has:m1.indexOf('ts-react')>=0 && m1.indexOf('你的接话：顺着官话接')>=0, m2No:m2.indexOf('ts-react')<0, m3Has:m3.indexOf('上面报')>=0,
      beforeHas: before.indexOf('ts-react-btn')>=0 && before.indexOf('你接一句')>=0,
      arOk: ar && ar.ok, arReact: ar && ar.react, arCard: ar && ar.cardId === c2.id,
      afterHas: after.indexOf('data-react="callout"')>=0 && after.indexOf('你的接话：当众点破')>=0,
      ar2:{ok:ar2 && ar2.ok, err:ar2.err}};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 大卡：已接卡显示 data-react/你的接话/即时效果；未接卡 3 枚 ts-react-btn + 「你接一句」且无已接标记；私下打听卡显示真账文字",
    !C.err && C.h1Has && C.h1Title && C.h1Fx && C.h2Btn === 3 && C.h2Title && C.h2No && C.h3Has, C);
  ok("C2 小卡（会议结果/纪要/记事）：已接卡显示 ts-react 与你的接话；未接卡不出接话区",
    !C.err && C.m1Has && C.m2No && C.m3Has, C);
  ok("C3 弹层真实操作：openDom 后未接卡有按钮；actDom('react', 卡号|callout) 返回 ok 并刷新为已接态；再接被拒",
    !C.err && C.beforeHas && C.arOk && C.arReact === "callout" && C.arCard && C.afterHas && C.ar2 && C.ar2.ok === false && /已经接过/.test(C.ar2.err || ""), C);

  /* D. 确定性 / 存读档 / 旧卡兼容 / 上限 */
  const D = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    var snap = JSON.parse(JSON.stringify(G.toneShow));
    var c = T.cards[T.cards.length - 1];
    var round = JSON.parse(JSON.stringify({cards: T.cards}));
    var cR = round.cards.filter(function(x){ return x.id === c.id; })[0];
    var rtOk = !!cR && !!cR.react && cR.react.k === c.react.k && cR.react.text === c.react.text;
    // 旧卡无 react 字段
    var oldC = JSON.parse(JSON.stringify(c)); delete oldC.react; oldC.id = 'ts_old';
    T.cards.push(oldC);
    var oldHtml = TS.cardHtml(oldC);
    var oldRes = TS.reactCard(G, 'ts_old', 'follow');
    // 上限
    for (var i = 0; i < 30; i++) TS.makeCard(G, 'approve', {});
    var capOk = T.cards.length <= 24;
    G.toneShow = snap;
    return {rtOk:rtOk, oldBtn:oldHtml.indexOf('ts-react-btn') >= 0, oldOk:oldRes && oldRes.ok, capOk:capOk};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("D1 接话随卡片存档往返保留；旧卡缺 react 显示按钮且可接；卡片上限 24 不破",
    !D.err && D.rtOk && D.oldBtn && D.oldOk && D.capOk, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
