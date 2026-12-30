// 0.93.61 余波（31.10-5 深化）：弧光长期连锁（敌对拆台 / 变质拖累）+ 面板按月说明 + 编年史
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], AL = HX.arcLight;
    var p061 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.61'; })[0];
    var k061 = {}; if (p061) (p061.groups || []).forEach(function(g){ k061[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has061:!!p061 && p061.name==='余波', new061:k061.new||0, tune061:k061.tune||0,
      noteKeys: Object.keys(AL.MONTH_NOTE || {}).sort().join(','), evk: ['back','leak','snipe','rot'].map(function(k){ return AL.EVK && AL.EVK[k]; }).join('/')};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.61、公告头条 0.93.61「余波」（new≥3、tune≥1）、MONTH_NOTE 五阶段齐备、EVK 四类事件名齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName === "余波" &&
    A.has061 && A.new061 >= 3 && A.tune061 >= 1 && A.noteKeys === "ally,coop,hostile,rotten,wary" &&
    A.evk === "盟友站台/变质反水/敌对拆台/变质拖累", A);

  /* B. 月结长期连锁：敌对拆台（口碑 -0.3）+ 变质拖累（廉洁 -0.3），幂等 */
  const B = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    function r1(v){ return Math.round(v*10)/10; }
    var ids = Object.keys(A.people);
    var idH = ids[0], idR = ids[1];
    var pH = A.people[idH], pR = A.people[idR];
    var origPeople = A.people;
    if (typeof G.hidden.discipline !== 'number') G.hidden.discipline = 20;
    G.year = 1; G.month = 1;
    if (!G.rel) G.rel = {};
    G.rel[idH] = G.rel[idH] || {}; G.rel[idH].like = -80; G.rel[idH].trust = 0; G.rel[idH].favor = 0;
    G.rel[idR] = G.rel[idR] || {}; G.rel[idR].like = 0; G.rel[idR].trust = 60; G.rel[idR].favor = 0;
    pH.stage = 'hostile'; pH.prevStage = 'hostile'; pH.score = 5; pH.moral = 20; pH.acts = {forgive:0, concede:0, ally:0, betray:0};
    pR.stage = 'rotten'; pR.prevStage = 'rotten'; pR.score = 60; pR.moral = 20; pR.acts = {forgive:0, concede:0, ally:0, betray:0};
    A.people = {}; A.people[idH] = pH; A.people[idR] = pR;
    A.events = []; A.lastYm = -1;
    function s(){ return {pop:r1(G.stats.popularity), integ:r1(G.stats.integrity), pet:r1(G.local.petition), tr:r1(G.stats.trust), dis:r1(G.hidden.discipline)}; }
    function d(a,b){ return {pop:r1(b.pop-a.pop), integ:r1(b.integ-a.integ), pet:r1(b.pet-a.pet), tr:r1(b.tr-a.tr), dis:r1(b.dis-a.dis)}; }
    var s0 = s();
    var t1 = AL.tickMonth(G);
    var s1 = s();
    var evs = (t1 && t1.events) || [];
    var snipe = evs.filter(function(e){ return e.kind === 'snipe'; })[0] || {};
    var rot = evs.filter(function(e){ return e.kind === 'rot'; })[0] || {};
    var allLog = JSON.stringify(G.log || []), allRum = JSON.stringify(G.world && G.world.rumors || []);
    var evAll = A.events.map(function(e){ return e.kind + ':' + e.who; }).join(',');
    var t2 = AL.tickMonth(G);
    var s2 = s();
    return {t1evN: evs.length, snipeWho: snipe.who, snipeFx: snipe.fx, snipeTxt: snipe.text, rotWho: rot.who, rotFx: rot.fx, rotTxt: rot.text,
      d:d(s0,s1), stH:pH.stage, stR:pR.stage, evAll: evAll,
      logSnipe: allLog.indexOf('公开拆台') >= 0, logRot: allLog.indexOf('打你旗号办事') >= 0,
      rumSnipe: allRum.indexOf('独断专行') >= 0, rumRot: allRum.indexOf('旗号') >= 0,
      t2: t2, same: JSON.stringify(s1) === JSON.stringify(s2), evLen: A.events.length,
      idH:idH, idR:idR, pHName:pH.name, pRName:pR.name};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 月结：敌对者公开拆台（事件 snipe、口碑 -0.3）、变质者打旗号办事（事件 rot、廉洁 -0.3），真改数并写日志与风闻；同月再结幂等",
    !B.err && B.t1evN === 2 && !!B.snipeWho && B.snipeFx && B.snipeFx.popularity === -0.3 && B.snipeTxt.indexOf("独断专行") >= 0 &&
    B.rotWho === B.idR && B.rotFx && B.rotFx.integrity === -0.3 && B.rotTxt.indexOf("旗号") >= 0 &&
    B.stH === "hostile" && B.stR === "rotten" &&
    B.d.pop === -0.3 && B.d.integ === -0.3 && B.d.tr === 0 && B.d.dis === 0 && (B.d.pet === 0 || B.d.pet === 0.3) &&
    B.logSnipe && B.logRot && B.rumSnipe && B.rumRot && B.t2 === null && B.same === true && B.evLen <= 40, B);

  /* C. 面板：事件区四类名 + 人物卡「按月连锁」 */
  const C = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var evH = AL.eventsHtml(G, A);
    var pH = A.people['${""}'];
    var ids = Object.keys(A.people);
    var pH2 = A.people[ids[0]], pR2 = A.people[ids[1]];
    var hH = AL.personHtml(pH2), hR = AL.personHtml(pR2);
    var fakeAlly = {id:'fakeAlly', name:'测盟', faction:'x', factionName:'派', role:'peer', stage:'ally', prevStage:'ally', score:70, moral:60, sinceYm:1, history:[], lastShift:null, acts:{forgive:0,concede:0,ally:1,betray:0}};
    var hA = AL.personHtml(fakeAlly);
    var fakeHost = JSON.parse(JSON.stringify(fakeAlly)); fakeHost.stage = 'hostile'; fakeHost.id = 'fakeHost';
    var hHo = AL.personHtml(fakeHost);
    return {evHas: evH.indexOf('敌对拆台') >= 0 && evH.indexOf('变质拖累') >= 0 && evH.indexOf('站台 / 反水 / 拆台 / 拖累') >= 0,
      hH: hH.indexOf('按月连锁：公开拆台（口碑 -0.3/月）') >= 0,
      hR: hR.indexOf('按月连锁：打旗号办事（廉洁 -0.3/月）') >= 0,
      hA: hA.indexOf('按月连锁：公开站台（信任 +0.4、口碑 +0.3/月）') >= 0,
      hHo: hHo.indexOf('按月连锁：公开拆台（口碑 -0.3/月）') >= 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 弧光事件区标题与四类事件名（站台 / 反水 / 拆台 / 拖累）；人物卡「按月连锁」按阶段显示（敌对/变质/盟友）",
    !C.err && C.evHas && C.hH && C.hR && C.hA && C.hHo, C);

  /* D. 编年史：当面摊牌转变 + 反水各记一条；并还原现场 */
  const D = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var ids = Object.keys(A.people);
    var idH = ids[0], idR = ids[1];
    var pH = A.people[idH], pR = A.people[idR];
    // 1) 当面摊牌导致转变 -> 编年史
    var snap = JSON.stringify({st:G.stats, lo:G.local, hi:G.hidden, en:G.energy, arc:G.arcLight, ann:G.annals, log:G.log, rum:G.world&&G.world.rumors, rel:G.rel});
    // 还原完整名册做 manualAct：把被移走的其他人从快照外拿回不易，改为临时造一个在册者
    var others = A._origPeople || null;
    var xId = null, xp = null;
    // 用当前 A.people 中第一个非 hostile/rotten 的？当前只有 2 人；把 pR 借来做摊牌测试（改回 wary）
    pR.stage = 'wary'; pR.prevStage = 'wary'; pR.score = 38; pR.moral = 50; pR.acts = {forgive:0, concede:0, ally:0, betray:0}; pR.manualYm = 0;
    G.energy = 90; G.year = 1; G.month = 1;
    var beforeAnn = JSON.stringify(G.annals || []);
    var mres = AL.manualAct(G, idR, 'ally');
    var ann1 = JSON.stringify(G.annals || []);
    var hasManualAnn = ann1.indexOf('你当面「联手 · 结盟」') >= 0 && ann1.indexOf('转为') >= 0;
    // 2) 反水 -> 编年史
    pR.stage = 'rotten'; pR.prevStage = 'rotten'; pR.score = 60; pR.moral = 20; pR.acts = {forgive:0, concede:0, ally:0, betray:1};
    pH.stage = 'hostile'; pH.prevStage = 'hostile'; pH.score = 5; pH.moral = 20; pH.acts = {forgive:0, concede:0, ally:0, betray:0};
    G.month = 2; A.lastYm = -1;
    var t2 = AL.tickMonth(G);
    var evs2 = (t2 && t2.events) || [];
    var ann2 = JSON.stringify(G.annals || []);
    var hasLeakAnn = ann2.indexOf('把旧账递了上去，反水') >= 0;
    var evH2 = AL.eventsHtml(G, A);
    // restore
    try { var s = JSON.parse(snap); G.stats = s.st; G.local = s.lo; G.hidden = s.hi; G.energy = s.en; G.arcLight = s.arc; if (s.ann !== undefined) G.annals = s.ann; G.log = s.log; if (G.world && s.rum) G.world.rumors = s.rum; G.rel = s.rel; } catch (e) {}
    return {mOk: mres && mres.ok, mChanged: mres && mres.changed, from: mres && mres.from, to: mres && mres.to, hasManualAnn: hasManualAnn,
      t2N: evs2.length, leakN: evs2.filter(function(e){ return e.kind === 'leak'; }).length, hasLeakAnn: hasLeakAnn,
      evH2Leak: evH2.indexOf('变质反水') >= 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 编年史补齐：当面摊牌导致阶段转变记「人物弧光：你当面「联手 · 结盟」，…由…转为…」；变质且背刺者反水记「…（变质）把旧账递了上去，反水。」",
    !D.err && D.mOk === true && D.mChanged === true && D.hasManualAnn === true &&
    D.leakN === 1 && D.hasLeakAnn === true && D.evH2Leak === true, D);

  /* E. 旧档 / 往返 */
  const E = await page.eval(`(function(){try{
    var AL = HX.arcLight;
    var M1 = AL.ensure({ arcLight: { v: 1, seq: 1, lastYm: 0, lastYear: 1, people: {}, log: [], acts: [] } });
    var rt = JSON.parse(JSON.stringify(G.arcLight || {}));
    var M2 = AL.ensure({ arcLight: rt });
    var hasEv = Array.isArray(M1 && M1.events) && Array.isArray(M2 && M2.events);
    var kindsOk = (M2 && M2.events || []).every(function(e){ return e && e.kind; });
    return {hasEv: hasEv, kindsOk: kindsOk, rtN: (M2 && M2.events || []).length};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("E1 旧档 ensure 补 events 数组；JSON 往返后事件保留且 kind 齐全",
    !E.err && E.hasEv === true && E.kindsOk === true && E.rtN >= 1, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
