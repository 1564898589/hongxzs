// 0.93.53 弧光（31.10-5）：NPC 敌友与手段善恶动态弧光
// 五段（敌对/戒备/有限合作/盟友/变质）；宽恕/让利/联手/背刺真实转移并写弧光档案；
// interactRate 私下走动效果、stanceDetail 会上表态、execVerdict 办事配合折扣真实随阶段改变；每月自然变化与敌对递话。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1400)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.arcLight && HX.extPol && HX.factions && typeof interactRate==='function' && typeof stanceDetail==='function' && typeof execVerdict==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本/公告/存档字段/常量/初始纳入 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], kinds = {};
    (pn.groups || []).forEach(function(g){ kinds[g.kind] = (g.items || []).length; });
    var AL = HX.arcLight, A = AL.ensure(G);
    var names = AL.STAGE_KEYS.map(function(k){ return AL.STAGES[k].n; }).join(',');
    var actNames = AL.ACT_ORDER.map(function(k){ return AL.ACT_KEYS[k]; }).join(',');
    var ids = Object.keys(A.people);
    var allOk = ids.length > 0 && ids.every(function(id){ var p=A.people[id]; return p && AL.STAGES[p.stage] && typeof p.score==='number' && typeof p.moral==='number' && Array.isArray(p.history) && p.acts && typeof p.acts.betray==='number'; });
    var rid = (G.npc && G.npc.rival) ? (G.npc.rival.wid || G.npc.rival.id) : '';
    var p053 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.53'; })[0];
    var k053 = {}; if (p053) (p053.groups || []).forEach(function(g){ k053[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, newN:kinds.new||0, tuneN:kinds.tune||0,
      has053: !!p053 && p053.name === '弧光', new053: k053.new || 0, tune053: k053.tune || 0,
      sd:Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS,'arcLight')?SAVE_DEFAULTS.arcLight:'MISSING',
      stages:AL.STAGE_KEYS.join(','), names:names, actNames:actNames, n:ids.length, allOk:allOk, rid:rid, hasRival:!!(rid && A.people[rid])};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.53、公告含 0.93.53「弧光」且头条为当前版本、SAVE_DEFAULTS.arcLight===null 已登记",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has053 && A.new053 >= 3 && A.tune053 >= 1 && A.sd === null, A);
  ok("A2 五段齐备（敌对/戒备/有限合作/盟友/翻脸反水）、四类互动（宽恕/让利/联手/背刺）；ensure 已按真实名册纳入核心人物且含宿敌，字段齐全",
    !A.err && A.stages === "hostile,wary,coop,ally,rotten" && A.names === "敌对,戒备,有限合作,盟友,翻脸反水" && A.actNames === "宽恕,让利,联手,背刺" &&
    A.n >= 3 && A.allOk && A.hasRival, A);

  /* B. 四类互动真实转移 + 档案 + 关系/状态真改 + onInteract 映射 */
  const B = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var rid = (G.npc && G.npc.rival) ? (G.npc.rival.wid || G.npc.rival.id) : Object.keys(A.people)[0];
    var rn = findNpc(rid);
    // 归零到敌对基线
    var p = A.people[rid];
    p.score = 0; p.moral = 30; p.stage = 'hostile'; p.history = []; p.lastShift = null; p.acts = {forgive:0,concede:0,ally:0,betray:0};
    var rel = getRel(rid); rel.like = -40; rel.trust = 10; rel.favor = 0;
    var logs0 = G.log.length, rumors0 = G.world.rumors.length, acts0 = A.acts.length;
    var s0 = {score:p.score, stage:p.stage};
    var r1 = AL.record(G, rid, 'concede', '测试让利');
    var r2 = AL.record(G, rid, 'concede', '测试让利');
    var r3 = AL.record(G, rid, 'concede', '测试让利');
    var afterConcede = {score:p.score, stage:p.stage, like:rel.like};
    var r4 = AL.record(G, rid, 'ally', '测试联手');
    var r5 = AL.record(G, rid, 'ally', '测试联手');
    var r6 = AL.record(G, rid, 'ally', '测试联手');
    var r7 = AL.record(G, rid, 'ally', '测试联手');
    var afterAlly = {score:p.score, stage:p.stage};
    var r8 = AL.record(G, rid, 'betray', '测试背刺');
    var afterBetray = {score:p.score, moral:p.moral, stage:p.stage, like:rel.like, trust:rel.trust, betrayN:p.acts.betray};
    var r9 = AL.record(G, rid, 'forgive', '测试宽恕');
    var afterForgive = {score:p.score, moral:p.moral, stage:p.stage, betrayN:p.acts.betray, like:rel.like, trust:rel.trust};
    var hist = p.history.map(function(h){ return {from:h.from, to:h.to, kind:h.kind, changed:h.changed}; });
    var logs = G.log.length - logs0, rumors = G.world.rumors.length - rumors0, actsN = A.acts.length - acts0;
    var hasArcLog = G.log.slice(0, 6).some(function(x){ return x && /^关系 · /.test(x.text || ''); });
    var actKinds = A.acts.slice(0, 8).map(function(x){ return x.kind; }).join(',');
    // onInteract 映射：敌对时上门走动算宽恕；提拔=联手；打压=背刺；美言=让利
    p.stage = 'hostile'; p.acts = {forgive:0,concede:0,ally:0,betray:0}; p.score = 5; p.moral = 35;
    var m1 = AL.onInteract(G, rn, 'gift', true);
    p.stage = 'wary'; p.acts = {forgive:0,concede:0,ally:0,betray:0}; p.score = 30; p.moral = 50;
    var m2 = AL.onInteract(G, rn, 'praise', true);
    var m3 = AL.onInteract(G, rn, 'appoint', true);
    var m4 = AL.onInteract(G, rn, 'suppress', true);
    return {rid:rid, name:rn?rn.name:'', r1ok:!!(r1&&r1.rec), afterConcede:afterConcede, afterAlly:afterAlly, afterBetray:afterBetray, afterForgive:afterForgive,
      hist:hist, logs:logs, rumors:rumors, actsN:actsN, hasArcLog:hasArcLog, actKinds:actKinds,
      maps:{m1:m1&&m1.rec?m1.rec.kind:'', m2:m2&&m2.rec?m2.rec.kind:'', m3:m3&&m3.rec?m3.rec.kind:'', m4:m4&&m4.rec?m4.rec.kind:''}};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 让利×3：宿敌由敌对升到戒备（score 0→21，G.rel.like 真加）；联手×4：再升到盟友（score 69）；档案逐笔记录 9 条",
    !B.err && B.r1ok && B.afterConcede.stage === "wary" && B.afterConcede.score === 21 && B.afterAlly.stage === "ally" && B.afterAlly.score === 69 &&
    B.hist.length === 9 && B.hist[2].from === "hostile" && B.hist[2].to === "wary" && B.hist[6].to === "ally", B);
  ok("B2 背刺：盟友直接变质（score 47、善意分 34、G.rel.like 真降 4 点到 -37、betray 计数 1）；宽恕一笔抵掉背刺并由变质回到有限合作（betray 0、善意分 40）",
    !B.err && B.afterBetray.stage === "rotten" && B.afterBetray.moral <= 44 && B.afterBetray.betrayN === 1 && Math.abs(B.afterBetray.like - (-37)) <= 0.1 &&
    B.afterForgive.stage === "coop" && B.afterForgive.betrayN === 0 && B.afterForgive.moral >= 38 && B.hist[7].to === "rotten" && B.hist[8].to === "coop", B);
  ok("B3 每次互动写入日志/流水/风闻（日志含「弧光 · 姓名：旧段 → 新段」），动作流水含 concede/ally/betray/forgive",
    !B.err && B.logs >= 5 && B.actsN === 9 && B.hasArcLog && B.rumors >= 1 && /concede/.test(B.actKinds) && /betray/.test(B.actKinds) && /forgive/.test(B.actKinds), B);
  ok("B4 onInteract 私下动作映射：对敌对者上门看望→宽恕、美言→让利、提拔亲信→联手、打压排挤→背刺",
    !B.err && B.maps.m1 === "forgive" && B.maps.m2 === "concede" && B.maps.m3 === "ally" && B.maps.m4 === "betray", B.maps);

  /* C. 后续行为概率真实改变：probMods / interactRate / stanceDetail / execVerdict */
  const C = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var rid = (G.npc && G.npc.rival) ? (G.npc.rival.wid || G.npc.rival.id) : Object.keys(A.people)[0];
    var rn = findNpc(rid), p = A.people[rid];
    var rel = getRel(rid);
    // 固定外部条件，避免干扰
    var P = HX.extPol.ensure(G); P.press = 10; P.route = ''; P.hardline = 20;
    var ag = {id:'alAg', t:'测试议题', options:[{t:'加强安全排查与应急管控', d:'开展维稳整治，防范风险', tone:-0.3, fx:{safety:4, petition:-3}}]};
    var opt = ag.options[0];
    var actVisit = INTERACT.filter(function(a){ return a.key==='visit'; })[0];
    var actWarn = INTERACT.filter(function(a){ return a.key==='warn'; })[0];
    // 固定关系数值（同一份 rel 比较）
    rel.like = 10; rel.trust = 50; rel.favor = 1;
    if(typeof npcRankFine==="function")G.rank = Math.max(G.rank, npcRankFine(rn));
    function rateOf(act){ return interactRate(act, rn, rel); }
    function sd(){ try { return stanceDetail(rn, ag, opt).s; } catch(e){ return null; } }
    p.stage = 'ally';
    var modsAlly = AL.probMods(G, rid), rateVisitAlly = rateOf(actVisit), rateWarnAlly = rateOf(actWarn), sdAlly = sd();
    p.stage = 'hostile';
    var modsHostile = AL.probMods(G, rid), rateVisitHostile = rateOf(actVisit), rateWarnHostile = rateOf(actWarn), sdHostile = sd();
    p.stage = 'rotten';
    var modsRotten = AL.probMods(G, rid), rateVisitRotten = rateOf(actVisit);
    p.stage = 'coop';
    var modsCoop = AL.probMods(G, rid);
    var shiftAlly = AL.meetStanceShift(rn, ag, opt);
    p.stage = 'ally'; var shiftAlly2 = AL.meetStanceShift(rn, ag, opt);
    // execVerdict：全员敌对 vs 全员盟友
    var ids = Object.keys(A.people), oldSt = {};
    ids.forEach(function(id){ oldSt[id] = A.people[id].stage; A.people[id].stage = 'hostile'; });
    var c = {fx:{finance:1, livelihood:1, safety:1, economy:1}};
    var vHostile = execVerdict(c);
    ids.forEach(function(id){ A.people[id].stage = 'ally'; });
    var vAlly = execVerdict(c);
    ids.forEach(function(id){ A.people[id].stage = oldSt[id]; });
    var execShiftAlly = AL.execShift(G, rn);
    return {modsAlly:modsAlly, modsHostile:modsHostile, modsRotten:modsRotten, modsCoop:modsCoop,
      rateVisitAlly:rateVisitAlly, rateVisitHostile:rateVisitHostile, rateVisitRotten:rateVisitRotten, rateWarnAlly:rateWarnAlly, rateWarnHostile:rateWarnHostile,
      sdAlly:sdAlly, sdHostile:sdHostile, shiftAlly:shiftAlly, shiftAlly2:shiftAlly2,
      vHostileMul:vHostile&&vHostile.mul, vAllyMul:vAlly&&vAlly.mul, vPeople:vHostile&&vHostile.people, execShiftAlly:execShiftAlly,
      hookInteract:interact.toString().indexOf('HX.arcLight.onInteract')>=0,
      hookRate:interactRate.toString().indexOf('HX.arcLight.rateMod')>=0,
      hookStance:stanceDetail.toString().indexOf('HX.arcLight.meetStanceShift')>=0,
      hookExec:execVerdict.toString().indexOf('HX.arcLight.execShift')>=0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 阶段→概率修正表正确：盟友 +12%/+0.06/+0.10、有限合作 +6%/+0.03/+0.05、敌对 -10%/-0.05/-0.10、变质 -14%/-0.07/-0.14",
    !C.err && C.modsAlly.interact === 12 && C.modsAlly.stance === 0.06 && C.modsAlly.exec === 0.10 &&
    C.modsCoop.interact === 6 && C.modsCoop.stance === 0.03 && C.modsCoop.exec === 0.05 &&
    C.modsHostile.interact === -10 && C.modsHostile.stance === -0.05 && C.modsHostile.exec === -0.10 &&
    C.modsRotten.interact === -14 && C.modsRotten.stance === -0.07 && C.modsRotten.exec === -0.14, C);
  ok("C2 interactRate 真接入：同一份关系数值下，走动看望成功率 盟友 > 敌对 > 变质（差值≈26/24），打压排挤则敌对更容易成功（盟友 < 敌对）",
    !C.err && C.rateVisitAlly - C.rateVisitHostile >= 21 && C.rateVisitHostile - C.rateVisitRotten === 4 &&
    C.rateWarnHostile > C.rateWarnAlly, C);
  ok("C3 stanceDetail 真接入：同一真人同一选项，盟友阶段表态分比敌对阶段高 0.11，差值精确等于 meetStanceShift 差",
    !C.err && C.sdAlly !== null && C.sdHostile !== null && Math.abs((C.sdAlly - C.sdHostile) - 0.11) < 1e-6 && Math.abs((C.shiftAlly2 - C.modsHostile.stance) - 0.11) < 1e-6, C);
  ok("C4 execVerdict 真接入：同一份决议与同一桌人，全员盟友阶段执行系数 mul 高于全员敌对阶段；私交/表态/执行/月结四处钩子均已挂上",
    !C.err && C.vPeople > 0 && C.vAllyMul > C.vHostileMul && C.hookInteract && C.hookRate && C.hookStance && C.hookExec, C);

  /* D. 每月自然变化、共同危机、幂等、敌对递话 */
  const D = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var snap = JSON.stringify({al:G.arcLight, rel:G.rel, lo:G.local, st:G.stats, ext:G.extPol, mon:G.month, yr:G.year, log:G.log.length, rum:G.world.rumors.length});
    // 选一个与领导同派系（或无派系）的同僚，冲突基数=10
    var boss = (G.npc && G.npc.boss) ? findNpc(G.npc.boss.wid || G.npc.boss.id) : null;
    var cands = Object.keys(A.people).filter(function(id){ var n=findNpc(id); return n && (!boss || n.id !== boss.id) && AL._conflictOf(G,n) === 10; });
    if (!cands.length) cands = Object.keys(A.people).filter(function(id){ var n=findNpc(id); return n && AL._conflictOf(G,n) <= 12; });
    var tid = cands[0], tn = findNpc(tid), p = A.people[tid];
    var rel = getRel(tid);
    rel.like = 10; rel.trust = 40; rel.favor = 1;
    p.acts = {forgive:0,concede:0,ally:0,betray:0}; p.score = 38; p.moral = 50; p.stage = 'wary'; p.history = [];
    var P = HX.extPol.ensure(G);
    // 低压月：共同危机=0，目标分≈38，不越线
    P.press = 0; G.local.petition = 40;
    A.lastYm = 0;
    var crisisLow = AL._crisisOf(G);
    AL.tickMonth(G);
    var lowRes = {score:p.score, stage:p.stage, crisis:crisisLow, hist:p.history.length};
    // 高压月：共同危机≈33，目标分≈49.5，向上漂移越 40 线进入有限合作
    G.month = (G.month % 12) + 1;
    P.press = 90; G.local.petition = 70;
    var crisisHigh = AL._crisisOf(G);
    var before = {score:p.score, stage:p.stage};
    var res = AL.tickMonth(G);
    var highRes = {score:p.score, stage:p.stage, crisis:crisisHigh, histN:p.history.length, lastKind:p.history.length?p.history[p.history.length-1].kind:'', lastCause:p.history.length?p.history[p.history.length-1].cause:'', lastFrom:p.history.length?p.history[p.history.length-1].from:'', lastTo:p.history.length?p.history[p.history.length-1].to:'', changedN:res&&res.changed?res.changed.length:0};
    // 同月幂等
    var scoreAfter = p.score, histAfter = p.history.length;
    var again = AL.tickMonth(G);
    var idem = again === null && p.score === scoreAfter && p.history.length === histAfter;
    // 敌对递话：把该人钉成敌对，连续 6 个月看是否真添信访+风闻+日志
    p.stage = 'hostile'; p.score = 5; p.moral = 30; p.acts = {forgive:0,concede:0,ally:0,betray:0};
    rel.like = -80; rel.trust = 5; rel.favor = 0;
    P.press = 0; G.local.petition = 40;
    var pet0 = G.local.petition, rum0 = G.world.rumors.length, log0 = G.log.length, petAdd = 0, hitM = 0;
    for (var i = 0; i < 6; i++) {
      G.month = (G.month % 12) + 1;
      p.stage = 'hostile'; p.score = 5; p.moral = 30; // 钉住不让漂走
      AL.tickMonth(G);
      if (G.local.petition > pet0 + 0.01) { petAdd = Math.round((G.local.petition - pet0) * 10) / 10; hitM++; pet0 = G.local.petition; }
    }
    var rumorAdd = G.world.rumors.length - rum0, logAdd = G.log.length - log0;
    var hasBadLog = G.log.slice(0, 12).some(function(x){ return x && /背后递话/.test(x.text || ''); });
    // 月结入口钩子：startOfMonth 真会调到 tickMonth（用替身计数）
    var spyN = 0, origTick = AL.tickMonth;
    AL.tickMonth = function(G2){ spyN++; return origTick(G2); };
    A.lastYm = 0;
    try { startOfMonth(); } catch (eSM) { }
    AL.tickMonth = origTick;
    var monthHook = spyN >= 1 && A.lastYm !== 0;
    // 还原
    var s = JSON.parse(snap);
    G.arcLight = s.al; G.rel = s.rel; G.local = s.lo; G.stats = s.st; G.extPol = s.ext; G.month = s.mon; G.year = s.yr;
    return {tid:tid, name:tn?tn.name:'', lowRes:lowRes, highRes:highRes, before:before, idem:idem, petAdd:petAdd, hitM:hitM, rumorAdd:rumorAdd, logAdd:logAdd, hasBadLog:hasBadLog, monthHook:monthHook};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("D1 低压月（共同危机 0）：同僚停在戒备不越线（score 38 不变、无转变记录）；高压月（外压 90、信访 70）：共同危机 33 把分数向上漂过 40 线进入有限合作，转变档案 cause=共同危机",
    !D.err && D.lowRes.crisis < 1 && D.lowRes.stage === "wary" && D.lowRes.score === 38 && D.lowRes.hist === 0 &&
    D.highRes.crisis > 25 && D.highRes.stage === "coop" && D.highRes.score > 40 && D.highRes.lastKind === "drift" && D.highRes.lastCause === "共同危机" && D.highRes.lastFrom === "wary" && D.highRes.lastTo === "coop", D);
  ok("D2 同月二次调用 tickMonth 幂等（返回 null、分数与档案不变）；敌对者连续数月真实背后递话：信访真加、风闻真添、日志出现「背后递话」；startOfMonth 月结入口真调到 tickMonth",
    !D.err && D.idem && D.petAdd > 0 && D.hitM >= 1 && D.rumorAdd >= 1 && D.logAdd >= 1 && D.hasBadLog && D.monthHook, D);

  /* E. UI：派系屏卡片 + 弹层交互 */
  await page.eval("(function(){try{closeScreen();G.screen='factions';render();return true;}catch(e){return false;}})()");
  await page.waitFor("document.querySelector('#hxArcLightCard') || document.body.innerText.indexOf('人物关系')>=0");
  const E = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var card = document.getElementById('hxArcLightCard');
    var cardTxt = card ? card.innerText : '';
    var cardOk = !!card && /人物关系/.test(cardTxt) && /敌对/.test(cardTxt) && /盟友/.test(cardTxt) && /查看人物关系/.test(cardTxt);
    var opened = AL.openDom();
    var ov = document.getElementById('hxArcLightOv'), body = document.getElementById('hxArcLightBody');
    var tabs = ov ? ov.querySelectorAll('.al-tab').length : 0;
    var total = Object.keys(A.people).length;
    var pN = ov ? ov.querySelectorAll('.al-p').length : 0;
    var bN = ov ? ov.querySelectorAll('.al-badge').length : 0;
    var hasProb = ov ? /态度会怎么影响他：私下走动效果/.test(ov.innerText) && /宽恕 \\d+ · 让利 \\d+ · 联手 \\d+ · 背刺 \\d+/.test(ov.innerText) : false;
    // 切到敌对栏
    var act1 = AL.actDom('tab', 'hostile');
    var ov2 = document.getElementById('hxArcLightOv');
    var onTab = ov2 && ov2.querySelector('.al-tab.on') ? ov2.querySelector('.al-tab.on').getAttribute('data-stage') : '';
    var hostN = ov2 ? ov2.querySelectorAll('.al-p').length : 0;
    var allHost = ov2 ? Array.prototype.every.call(ov2.querySelectorAll('.al-p'), function(x){return x.getAttribute('data-stage')==='hostile';}) : false;
    var act2 = AL.actDom('tab', 'all');
    var ov3 = document.getElementById('hxArcLightOv');
    var allN = ov3 ? ov3.querySelectorAll('.al-p').length : 0;
    var closed = AL.closeDom() && !document.getElementById('hxArcLightOv');
    return {cardOk:cardOk, opened:opened, tabs:tabs, total:total, pN:pN, bN:bN, hasProb:hasProb, act1ok:act1.ok, onTab:onTab, hostN:hostN, allHost:allHost, act2ok:act2.ok, allN:allN, closed:closed};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("E1 派系格局屏渲染出「人物关系」入口卡；弹层打开后 6 枚筛选标签、人员卡数与追踪人数一致、每人有阶段徽章、行为概率与四类互动计数都显示",
    !E.err && E.cardOk && E.opened && E.tabs === 6 && E.total >= 3 && E.pN === E.total && E.bN === E.total && E.hasProb, E);
  ok("E2 弹层筛选：切到敌对栏后只留敌对人员且标签高亮，切回全部恢复；关闭后容器移除",
    !E.err && E.act1ok && E.onTab === "hostile" && E.allHost && E.act2ok && E.allN === E.total && E.closed, E);

  /* F. 确定性、存读档与旧档兼容 */
  const F = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var id = Object.keys(A.people)[0];
    var snap = JSON.stringify({al:G.arcLight, rel:G.rel, st:G.stats, lo:G.local});
    var before = JSON.parse(snap);
    var r1 = AL.record(G, id, 'ally', '确定性测试');
    var st1 = {score:r1.p.score, moral:r1.p.moral, stage:r1.p.stage};
    var s = JSON.parse(snap); G.arcLight = s.al; G.rel = s.rel; G.stats = s.st; G.local = s.lo;
    var r2 = AL.record(G, id, 'ally', '确定性测试');
    var st2 = {score:r2.p.score, moral:r2.p.moral, stage:r2.p.stage};
    // 恢复为 record 前快照用于后续存读档
    var M = AL.ensure(G);
    var saved = JSON.stringify(M);
    var n0 = Object.keys(M.people).length, seq0 = M.seq, acts0 = M.acts.length, log0 = M.log.length;
    var rid0 = id, st0 = M.people[id].stage, hist0 = M.people[id].history.length;
    G.arcLight = null; var M2 = AL.ensure(G);
    var freshN = Object.keys(M2.people).length, freshSeq = M2.seq, freshActs = M2.acts.length;
    var freshStagesOk = Object.keys(M2.people).every(function(k){ return !!AL.STAGES[M2.people[k].stage]; });
    G.arcLight = JSON.parse(saved); var M3 = AL.ensure(G);
    var back = {n:Object.keys(M3.people).length, seq:M3.seq, acts:M3.acts.length, log:M3.log.length, stage:M3.people[id].stage, hist:M3.people[id].history.length};
    G.arcLight = undefined; var M4 = AL.ensure(G);
    var oldOk = !!M4 && M4.v === 1 && Object.keys(M4.people).length >= 3 && Array.isArray(M4.acts) && Array.isArray(M4.log);
    G.arcLight = {v:1, people:{}}; var M5 = AL.ensure(G);
    var partialOk = !!M5 && typeof M5.seq === 'number' && Array.isArray(M5.acts) && Array.isArray(M5.log) && typeof M5.lastYm === 'number';
    return {det:st1.score === st2.score && st1.moral === st2.moral && st1.stage === st2.stage, st1:st1, st2:st2,
      n0:n0, seq0:seq0, acts0:acts0, log0:log0, st0:st0, hist0:hist0, freshN:freshN, freshSeq:freshSeq, freshActs:freshActs, freshStagesOk:freshStagesOk,
      back:back, oldOk:oldOk, partialOk:partialOk};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("F1 确定性：同一状态同一互动记录两次，分数/善意分/阶段逐项相同",
    !F.err && F.det && F.st1.stage === F.st2.stage, F);
  ok("F2 存读档与旧档兼容：JSON 往返保留人员/阶段/档案/流水/seq；null 或缺失字段可 ensure 重建并重新纳入核心人物；残缺对象自动补齐",
    !F.err && F.freshN >= 3 && F.freshSeq === 0 && F.freshActs === 0 && F.freshStagesOk &&
    F.back.n === F.n0 && F.back.seq === F.seq0 && F.back.acts === F.acts0 && F.back.log === F.log0 && F.back.stage === F.st0 && F.back.hist === F.hist0 && F.oldOk && F.partialOk, F);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
  if (fail > 0) process.exitCode = 1;
}
