// 0.93.59 后账（31.10-4 深化）：各说处置到期回账（真改数据 + 真值文本 + 面板显示）
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.multiVoice");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 / 到期月 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], MV = HX.multiVoice;
    var p059 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.59'; })[0];
    var k059 = {}; if (p059) (p059.groups || []).forEach(function(g){ k059[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has059:!!p059 && p059.name==='后账', new059:k059.new||0, tune059:k059.tune||0,
      due: MV.RESP.handle.due + '/' + MV.RESP.check.due + '/' + MV.RESP.hush.due,
      hasTick: typeof MV.tickMonth === 'function', hasFollow: typeof MV.followHtml === 'function'};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.59、公告头条 0.93.59「后账」（new≥2、tune≥1）、导出 tickMonth/followHtml、三处置到期月 1/2/1",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has059 && A.new059 >= 2 && A.tune059 >= 1 && A.due === "1/2/1" && A.hasTick && A.hasFollow, A);

  /* B. 三种处置的后账：到期月、真改数、真值文本、日志/风闻/流水、只回一次 */
  const B = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    function r1(v){ return Math.round(v*10)/10; }
    function curYm(){ return G.year*12 + G.month; }
    function nextMonth(){ if (G.month >= 12) { G.month = 1; G.year = G.year + 1; } else G.month = G.month + 1; }
    function s(){ return {tr:r1(G.stats.trust), pop:r1(G.stats.popularity), integ:r1(G.stats.integrity), pet:r1(G.local.petition), dis:r1(G.hidden.discipline)}; }
    function d(a,b){ return {tr:r1(b.tr-a.tr), pop:r1(b.pop-a.pop), integ:r1(b.integ-a.integ), pet:r1(b.pet-a.pet), dis:r1(b.dis-a.dis)}; }
    if (typeof G.hidden.discipline !== 'number') G.hidden.discipline = 20;
    M.events = []; M.acts = []; M.follows = []; M.seq = 0; M.seen = {}; M.byKind = {policy:0, accident:0, personnel:0};
    G.year = 1; G.month = 1;
    // ---- handle (1 个月) ----
    var e1 = MV.land(G, {kind:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', dept:'住建局', place:'东城区', ref:'fl59:a'});
    var rH = MV.respond(G, e1.id, 'handle');
    var due1 = {ok: rH && rH.ok, dueYm: e1.resp.dueYm, dueY: e1.resp.dueY, dueM: e1.resp.dueM, wantYm: curYm() + 1};
    var t0 = MV.tickMonth(G);
    var s1 = s();
    nextMonth();
    var t1 = MV.tickMonth(G);
    var s2 = s();
    var f1 = e1.resp.follow || {};
    var allLog = JSON.stringify(G.log || []), allRum = JSON.stringify(G.world && G.world.rumors || []);
    var same1 = MV.tickMonth(G);
    var s2b = s();
    // ---- check (2 个月) ----
    var e2 = MV.land(G, {kind:'policy', title:'关于加强安全生产整治的通知', dept:'应急局', place:'东城区', ref:'fl59:b'});
    var rC = MV.respond(G, e2.id, 'check');
    var due2 = {ok: rC && rC.ok, dueYm: e2.resp.dueYm, dueY: e2.resp.dueY, dueM: e2.resp.dueM, wantYm: curYm() + 2};
    var c0 = s();
    var tc0 = MV.tickMonth(G);          // 同月：未到
    nextMonth();                         // +1
    var tc1 = MV.tickMonth(G);          // 还差一个月：未到
    var cMid = {done0: (tc0.done || []).length, done1: (tc1.done || []).length, doneFlag: !!e2.resp.followDone};
    nextMonth();                         // +2：到期
    var tc2 = MV.tickMonth(G);
    var c2 = s();
    var f2 = e2.resp.follow || {};
    // ---- hush (1 个月) ----
    var e3 = MV.land(G, {kind:'personnel', title:'关于调整部分科室负责人的通知', ref:'fl59:c'});
    var rS = MV.respond(G, e3.id, 'hush');
    var due3 = {ok: rS && rS.ok, dueYm: e3.resp.dueYm, dueY: e3.resp.dueY, dueM: e3.resp.dueM, wantYm: curYm() + 1};
    var h0 = s();
    nextMonth();
    var th1 = MV.tickMonth(G);
    var h2 = s();
    var f3 = e3.resp.follow || {};
    return {
      due1:due1, t0N:(t0.done||[]).length, t1N:(t1.done||[]).length, t1k:(t1.done||[])[0] && (t1.done||[])[0].k, t1fx:(t1.done||[])[0] && (t1.done||[])[0].fx,
      d1:d(s1,s2), f1k:f1.k, f1txt:f1.text, f1ay:f1.ay, f1m:f1.m, done1:!!e1.resp.followDone,
      logHas1: allLog.indexOf('后账：') >= 0 && allLog.indexOf('回访到了') >= 0,
      rumHas1: allRum.indexOf('回访到了') >= 0,
      followEv1: M.follows.filter(function(x){ return x && x.evId === e1.id; }).length, act1: M.acts.filter(function(x){ return x && x.k === 'follow_handle'; }).length,
      same1N:(same1.done||[]).length, same1Same: JSON.stringify(s2) === JSON.stringify(s2b),
      due2:due2, cMid:cMid, tc2N:(tc2.done||[]).length, tc2k:(tc2.done||[])[0] && (tc2.done||[])[0].k, tc2fx:(tc2.done||[])[0] && (tc2.done||[])[0].fx,
      d2:d(c0,c2), f2k:f2.k, f2txt:f2.text,
      due3:due3, th1N:(th1.done||[]).length, th1k:(th1.done||[])[0] && (th1.done||[])[0].k, th1fx:(th1.done||[])[0] && (th1.done||[])[0].fx,
      d3:d(h0,h2), f3k:f3.k, f3txt:f3.text,
      ev1:e1.id, ev2:e2.id, ev3:e3.id, followsN: M.follows.length
    };
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 照单处置（1 个月到期）：当月与同月再结都不回账；次月回账一次，真改高层信任 +0.4/口碑 +0.3/廉洁 +0.2，文本为回账后真值，落 follow/日志/风闻/流水",
    !B.err && B.due1.ok && B.due1.dueYm === B.due1.wantYm && B.due1.dueY === 1 && B.due1.dueM === 2 &&
    B.t0N === 0 && B.t1N === 1 && B.t1k === "handle" && B.t1fx && B.t1fx.trust === 0.4 && B.t1fx.popularity === 0.3 && B.t1fx.integrity === 0.2 &&
    B.d1.tr === 0.4 && B.d1.pop === 0.3 && B.d1.integ === 0.2 && B.f1k === "handle" && B.done1 &&
    B.f1txt.indexOf("回访到了") >= 0 && B.f1txt.indexOf("信访 ") >= 0 && B.f1txt.indexOf("口碑 ") >= 0 && B.f1txt.indexOf("廉洁 ") >= 0 && B.logHas1 && B.rumHas1 &&
    B.followEv1 === 1 && B.act1 === 1 && B.same1N === 0 && B.same1Same === true, B);
  ok("B2 交办核查（2 个月到期）：同月与 +1 月都不回账，+2 月回账一次，真改纪律热度 +0.5/廉洁 +0.3/信任 +0.2/信访 -0.3，文本为回账后真值",
    !B.err && B.due2.ok && B.due2.dueYm === B.due2.wantYm && B.due2.dueY === 1 && B.due2.dueM === 4 &&
    B.cMid.done0 === 0 && B.cMid.done1 === 0 && B.cMid.doneFlag === false &&
    B.tc2N === 1 && B.tc2k === "check" && B.tc2fx && B.tc2fx.discipline === 0.5 && B.tc2fx.integrity === 0.3 && B.tc2fx.trust === 0.2 && B.tc2fx.petition === -0.3 &&
    B.d2.dis === 0.5 && B.d2.integ === 0.3 && B.d2.tr === 0.2 && B.d2.pet === -0.3 &&
    B.f2k === "check" && B.f2txt.indexOf("核查组把") >= 0 && B.f2txt.indexOf("纪律热度") >= 0, B);
  ok("B3 冷处理（1 个月到期）：次月回账一次，真改信访 +0.6/口碑 -0.3/信任 -0.2，文本写「又把材料递了上来」",
    !B.err && B.due3.ok && B.due3.dueYm === B.due3.wantYm && B.th1N === 1 && B.th1k === "hush" &&
    B.th1fx && B.th1fx.petition === 0.6 && B.th1fx.popularity === -0.3 && B.th1fx.trust === -0.2 &&
    B.d3.pet === 0.6 && B.d3.pop === -0.3 && B.d3.tr === -0.2 && B.f3k === "hush" &&
    B.f3txt.indexOf("又把材料递了上来") >= 0 && B.followsN === 3, B);

  /* C. 面板与摘要卡显示 + 旧档 + 往返 */
  const C = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    function nextMonth(){ if (G.month >= 12) { G.month = 1; G.year = G.year + 1; } else G.month = G.month + 1; }
    var eDone = null, ePend = null;
    for (var i = 0; i < M.events.length; i++) { if (M.events[i].id === 'mv1') eDone = M.events[i]; }
    var e4 = MV.land(G, {kind:'accident', title:'城南市场发生火灾事故 抢险处置已展开', place:'城南', ref:'fl59:d'});
    var r4 = MV.respond(G, e4.id, 'check');
    ePend = e4;
    var hPend = MV.respHtml(ePend), hDone = MV.respHtml(eDone), evH = MV.eventHtml(eDone);
    var bPend = MV.respBriefHtml(ePend), bDone = MV.respBriefHtml(eDone);
    // 旧档：已处置但没记 dueYm/followDone/follow 的事件，tickMonth 不回账也不报错
    var e5 = MV.land(G, {kind:'policy', title:'关于开展环境整治的实施方案', dept:'生态环境局', place:'东城区', ref:'fl59:e'});
    var r5 = MV.respond(G, e5.id, 'handle');
    delete e5.resp.dueYm; delete e5.resp.dueY; delete e5.resp.dueM; delete e5.resp.followDone; delete e5.resp.follow;
    var beforeN = M.follows.length;
    nextMonth();
    var tOld = MV.tickMonth(G);
    var oldSafe = true, oldErr = '';
    try { tOld = MV.tickMonth(G); } catch (e) { oldSafe = false; oldErr = String(e); }
    var oldAdded = M.follows.length - beforeN;
    var M2 = MV.ensure({ multiVoice: { v: 1, events: [] } });
    var M3 = MV.ensure({});
    var rt = JSON.parse(JSON.stringify(G.multiVoice));
    var M4 = MV.ensure({ multiVoice: rt });
    return {hPendHas: hPend.indexOf('mv-follow-pending') >= 0 && hPend.indexOf('后账未到') >= 0 && hPend.indexOf('月会有回话') >= 0,
      hDoneHas: hDone.indexOf('data-done="1"') >= 0 && hDone.indexOf('后账 · 照单处置') >= 0 && hDone.indexOf('后账效果：') >= 0,
      evDoneHas: evH.indexOf('后账 · 照单处置') >= 0,
      bPendNo: bPend.indexOf('mv-art-follow') < 0, bDoneHas: bDone.indexOf('mv-art-follow') >= 0 && bDone.indexOf('后账（') >= 0,
      oldSafe: oldSafe, oldErr: oldErr, oldAdded: oldAdded, oldDone: !!(e5.resp && e5.resp.followDone),
      ens1: Array.isArray(M2 && M2.follows), ens2: Array.isArray(M3 && M3.follows),
      rtFollows: (M4 && M4.follows || []).length, rtDone: !!(((M4 && M4.events && M4.events.filter(function(x){return x.id==='mv1';})[0]) || {}).resp)};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 事件卡：未到账显示「后账未到：约 X 年 X 月会有回话」；已到账显示「后账 · 照单处置」「后账效果：」；eventHtml 同步带出",
    !C.err && C.hPendHas && C.hDoneHas && C.evDoneHas, C);
  ok("C2 新闻摘要卡：未到账不显示后账行；已到账显示「后账（… 年 … 月）：…」",
    !C.err && C.bPendNo && C.bDoneHas, C);
  ok("C3 旧档/残缺档：已处置但无 dueYm 的事件不回账不报错；ensure 补 follows 数组；JSON 往返后 follows 与 followDone 保留",
    !C.err && C.oldSafe === true && C.oldAdded === 0 && C.oldDone === false && C.ens1 === true && C.ens2 === true &&
    C.rtFollows >= 3 && C.rtDone === true, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
