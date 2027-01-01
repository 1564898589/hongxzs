// 0.93.55 站台（31.10-5 深化）：弧光面板徽章 + 当面摊牌 + 月度站台/反水事件
// ① 人物面板关系条下显示弧光阶段/分数/三项修正；② 面板可当面宽恕/让利/联手（每人每月一次，耗精力）；
// ③ 月结：盟友公开站台（信任+0.4/口碑+0.3），变质且背刺过你的人反水递旧账（纪律+1.0/信访+0.4/信任-0.5），写 A.events 与日志/风闻。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.arcLight && typeof personMenuHtml==='function' && typeof findNpc==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 / ensure 旧档补 events */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], AL = HX.arcLight, A0 = AL.ensure(G);
    var p055 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.55'; })[0];
    var k055 = {}; if (p055) (p055.groups || []).forEach(function(g){ k055[g.kind] = (g.items || []).length; });
    var old = {v:1, people:{}, log:[], acts:[]};
    G.arcLight = old; var A1 = AL.ensure(G);
    var hasEvAfterEnsure = Array.isArray(A1.events);
    var evCap = A1.events.length;
    // 恢复真实状态
    G.arcLight = A0;
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has055:!!p055 && p055.name==='站台', new055:k055.new||0, tune055:k055.tune||0,
      keys: AL.MANUAL_KEYS.join(','), names: AL.MANUAL_KEYS.map(function(k){ return AL.MANUAL[k].n + ':' + AL.MANUAL[k].cost; }).join('|'),
      hasManual: typeof AL.manualAct==='function', hasBadge: typeof AL.personBadgeHtml==='function', hasEvHtml: typeof AL.eventsHtml==='function',
      hasEvField: Array.isArray(A0.events), hasEvAfterEnsure: hasEvAfterEnsure && evCap === 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.55、公告含 0.93.55「站台」且头条为当前版本、导出 MANUAL/manualAct/personBadgeHtml/eventsHtml 齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has055 && A.new055 >= 3 && A.tune055 >= 1 && A.hasManual && A.hasBadge && A.hasEvHtml && A.hasEvField, A);
  ok("A2 三档当面动作与精力成本（让利 1 / 宽恕 2 / 联手 3）；旧档缺 events 时 ensure 自动补空数组",
    !A.err && A.keys === "concede,forgive,ally" &&
    A.names === "让利 · 给好处:1|宽恕 · 递台阶:2|联手 · 结盟:3" && A.hasEvAfterEnsure, A);

  /* B. 人物面板弧光徽章 */
  const B = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var ids = Object.keys(A.people);
    var rid = (G.npc && G.npc.rival) ? (G.npc.rival.wid || G.npc.rival.id) : ids[0];
    var rn = findNpc(rid);
    var p = A.people[rid];
    var badge = AL.personBadgeHtml(G, rn);
    // 未追踪的人
    var untracked = (G.world.npcs || []).filter(function(x){ return x && x.alive !== false && !x.dead && !A.people[x.id]; })[0];
    var badgeU = untracked ? AL.personBadgeHtml(G, untracked) : 'NONE';
    // 真实人物面板
    var pv0 = G.personView;
    G.personView = rid; var menuT = personMenuHtml();
    if (untracked) G.personView = untracked.id;
    var menuU = untracked ? personMenuHtml() : '';
    G.personView = pv0;
    var m = AL.probMods(G, rid);
    return {hasBadge: badge.indexOf('al-pbadge') >= 0, hasStage: badge.indexOf('data-stage="' + p.stage + '"') >= 0,
      hasScore: badge.indexOf('好感分 ' + p.score) >= 0 && badge.indexOf('善意分 ' + p.moral) >= 0,
      hasMods: badge.indexOf('私下走动效果 ' + (m.interact > 0 ? '+' : '') + m.interact + '%') >= 0 && badge.indexOf('会上表态 ' + (m.stance > 0 ? '+' : '') + m.stance) >= 0 && badge.indexOf('办事配合 ' + (m.exec > 0 ? '+' : '') + m.exec) >= 0,
      badgeU: badgeU, untracked: !!untracked,
      menuT: menuT.indexOf('al-pbadge') >= 0 && menuT.indexOf('data-id="' + rid + '"') >= 0,
      menuU: menuU.indexOf('al-pbadge') < 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 被追踪者徽章：al-pbadge + 当前阶段 + 好感分/善意分 + 私交/表态/执行三项修正；未追踪者不出徽章",
    !B.err && B.hasBadge && B.hasStage && B.hasScore && B.hasMods && (B.untracked ? B.badgeU === "" : true), B);
  ok("B2 真实人物面板（personMenuHtml）：被追踪者显示弧光徽章，未追踪者不显示",
    !B.err && B.menuT && B.menuU, B);

  /* C. 当面摊牌 manualAct / actDom */
  const C = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var rid = (G.npc && G.npc.rival) ? (G.npc.rival.wid || G.npc.rival.id) : Object.keys(A.people)[0];
    var p = A.people[rid], rel = getRel(rid);
    var snap = {p: JSON.parse(JSON.stringify(p)), rel: JSON.parse(JSON.stringify(rel)), en: G.energy, logN: G.log.length, m0: G.month};
    p.score = 0; p.moral = 30; p.stage = 'hostile'; p.manualYm = 0; p.acts = {forgive:0, concede:0, ally:0, betray:0};
    rel.like = -40; rel.trust = 10; rel.favor = 0; G.energy = 50;
    var ym = G.year * 12 + G.month;
    var r1 = AL.manualAct(G, rid, 'concede');
    var s1 = {score:p.score, moral:p.moral, en:G.energy, mYm:p.manualYm, acts:p.acts.concede, ym:ym};
    var r2 = AL.manualAct(G, rid, 'ally');
    var rBad = AL.manualAct(G, rid, 'nope');
    var rNo = AL.manualAct(G, 'npc_not_exist', 'ally');
    // 换月 + 精力不足 + 成功联手
    G.month = G.month === 12 ? 1 : G.month + 1; if (G.month === 1) G.year = G.year; // 仅月增，保证 ym 增（起始非 12 月）
    var ym2 = G.year * 12 + G.month;
    G.energy = 2;
    var rLow = AL.manualAct(G, rid, 'ally');
    G.energy = 50;
    var r3 = AL.manualAct(G, rid, 'ally');
    var s3 = {score:p.score, moral:p.moral, en:G.energy, allyN:p.acts.ally, stage:p.stage, changed:r3.changed, mYm:p.manualYm};
    // actDom('act', id|forgive) + 真实弹层刷新
    G.month = G.month === 12 ? 1 : G.month + 1;
    AL.openDom('all', rid);
    var ov = document.getElementById('hxArcLightOv');
    var before = ov ? ov.innerHTML : '';
    var r4 = AL.actDom('act', rid + '|forgive');
    var after = ov ? ov.innerHTML : '';
    var s4 = {forgiveN:p.acts.forgive, en:G.energy, ok:r4 && r4.ok, who:r4 && r4.who, act:r4 && r4.act};
    AL.closeDom();
    // 还原
    A.people[rid] = snap.p; G.rel[rid] = snap.rel; G.energy = snap.en; G.log.length = snap.logN; G.month = snap.m0;
    return {r1ok:r1 && r1.ok, s1:s1, r2:{ok:r2 && r2.ok, err:r2.err}, rBad:{ok:rBad && rBad.ok, err:rBad.err}, rNo:{ok:rNo && rNo.ok, err:rNo.err},
      rLow:{ok:rLow && rLow.ok, err:rLow.err}, r3ok:r3 && r3.ok, s3:s3, r4:s4,
      btnN: before.split('al-act-btn').length - 1, btnHas: before.indexOf('data-act="concede"') >= 0 && before.indexOf('data-act="forgive"') >= 0 && before.indexOf('data-act="ally"') >= 0,
      afterHas: after.indexOf('al-act-btn') >= 0, afterLen: after.length, afterP: after.indexOf('al-p') >= 0, afterHtmlHead: after.slice(0, 160)};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 当面让利：精力 -1、好感分 +7（0→7）、善意分 +2（30→32）、记 manualYm、acts.concede+1；同月再摊被拒「本月已经和他当面谈过了」",
    !C.err && C.r1ok && C.s1 && C.s1.score === 7 && C.s1.moral === 32 && C.s1.en === 49 && C.s1.acts === 1 && C.s1.mYm === C.s1.ym &&
    C.r2 && C.r2.ok === false && /本月已经和他当面谈过了/.test(C.r2.err || ""), C);
  ok("C2 未知动作/不在名册被拒；换月后精力不足 3 时联手被拒「精力不足 3」；精力够时联手成功（精力 -3、好感分 +12、acts.ally+1、善意分 +3）",
    !C.err && C.rBad && C.rBad.ok === false && /未知动作/.test(C.rBad.err || "") && C.rNo && C.rNo.ok === false && /不在关注名单/.test(C.rNo.err || "") &&
    C.rLow && C.rLow.ok === false && /精力不足 3/.test(C.rLow.err || "") && C.r3ok && C.s3 && C.s3.score === 19 && C.s3.moral === 35 && C.s3.en === 47 && C.s3.allyN === 1 && C.s3.mYm > 0, C);
  ok("C3 面板每人 3 枚当面按钮（concede/forgive/ally）；actDom('act', id|forgive) 返回 ok 且真实记账（forgive+1、精力 -2）、弹层刷新仍带按钮",
    !C.err && C.btnN >= 3 && C.btnHas && C.r4 && C.r4.ok && C.r4.who && C.r4.act === "forgive" && C.r4.forgiveN === 1 && C.r4.en === 45 && C.afterHas, C);

  /* D. 月度站台 / 反水事件 */
  const D = await page.eval(`(function(){try{
    var AL = HX.arcLight, A0 = AL.ensure(G);
    function r1(v){ return Math.round(v*10)/10; }
    var snap = JSON.parse(JSON.stringify({al:G.arcLight, lo:G.local, st:G.stats, hi:G.hidden, en:G.energy}));
    // 只留两位被追踪者：一位铁杆盟友、一位变质且背刺过
    var ids = Object.keys(A0.people);
    var allyId = ids[0], rotId = ids[1] || ids[0];
    var pA = A0.people[allyId], pB = A0.people[rotId];
    pA.score = 80; pA.moral = 70; pA.stage = 'ally'; pA.acts = {forgive:0, concede:0, ally:5, betray:0}; pA.manualYm = 0;
    pB.score = 45; pB.moral = 40; pB.stage = 'rotten'; pB.acts = {forgive:0, concede:0, ally:0, betray:1}; pB.manualYm = 0;
    var rA = getRel(allyId); rA.like = 80; rA.trust = 80; rA.favor = 3;
    var rB = getRel(rotId); rB.like = -50; rB.trust = 10; rB.favor = 0;
    var keep = {}; Object.keys(A0.people).forEach(function(id){ if (id !== allyId && id !== rotId) { keep[id] = A0.people[id]; delete A0.people[id]; } });
    A0.events = []; A0.lastYm = 0;
    if (typeof G.hidden.discipline !== 'number') G.hidden.discipline = 20;
    var s0 = {tr:r1(+G.stats.trust), pop:r1(+G.stats.popularity), pet:r1(+G.local.petition), dis:r1(+G.hidden.discipline), logN:G.log.length, rumN:G.world.rumors.length};
    var badFire = (((G.year * 12 + G.month) + rotId.length) % 2 === 0);
    var res = AL.tickMonth(G);
    var s1 = {tr:r1(+G.stats.trust), pop:r1(+G.stats.popularity), pet:r1(+G.local.petition), dis:r1(+G.hidden.discipline), logN:G.log.length, rumN:G.world.rumors.length};
    var evs = (A0.events || []).map(function(e){ return {kind:e.kind, who:e.who, name:e.name, fx:e.fx, text:e.text}; });
    var logs = G.log.slice(0, 6).map(function(x){ return x.text; }).join(' || ');
    var rums = (G.world.rumors || []).map(function(x){ return x.text; }).join(' || ');
    // 同月幂等
    var res2 = AL.tickMonth(G);
    // 弹层展示事件
    AL.openDom('all');
    var ov = document.getElementById('hxArcLightOv');
    var ovHtml = ov ? ov.innerHTML : '';
    AL.closeDom();
    // 还原
    G.arcLight = snap.al; G.local = snap.lo; G.stats = snap.st; G.hidden = snap.hi; G.energy = snap.en;
    return {resEv: (res && res.events || []).length, evs:evs, d:{tr:r1(s1.tr-s0.tr), pop:r1(s1.pop-s0.pop), pet:r1(s1.pet-s0.pet), dis:r1(s1.dis-s0.dis), logN:s1.logN-s0.logN, rumN:s1.rumN-s0.rumN},
      logs:logs, rums:rums, res2: res2 === null, ovEv: ovHtml.indexOf('al-evs') >= 0, ovBack: ovHtml.indexOf('盟友站台') >= 0, ovLeak: ovHtml.indexOf('变质反水') >= 0,
      allyId:allyId, rotId:rotId, pAstage:pA.stage, pBstage:pB.stage, badFire:badFire};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  const backEv = !D.err && D.evs ? D.evs.filter(e => e.kind === "back")[0] : null;
  const leakEv = !D.err && D.evs ? D.evs.filter(e => e.kind === "leak")[0] : null;
  const snipeEv = !D.err && D.evs ? D.evs.filter(e => e.kind === "snipe")[0] : null;
  ok("D1 月结盟友站台 + 变质反水各一：back.fx.trust=0.4/popularity=0.3，leak.fx.discipline=1.0/petition=0.4/trust=-0.5；总账 信任 -0.1、口碑 +0.3（若同日敌对拆台另 -0.3）、信访 +0.4（若同日敌对递话另 +0.3）、纪律 +1.0",
    !D.err && D.resEv >= 2 && D.evs.length === D.resEv && backEv && leakEv &&
    Math.abs(backEv.fx.trust - 0.4) < 0.001 && Math.abs(backEv.fx.popularity - 0.3) < 0.001 &&
    Math.abs(leakEv.fx.discipline - 1.0) < 0.001 && Math.abs(leakEv.fx.petition - 0.4) < 0.001 && Math.abs(leakEv.fx.trust + 0.5) < 0.001 &&
    backEv.who === D.allyId && leakEv.who === D.rotId &&
    Math.abs(D.d.tr + 0.1) < 0.001 && Math.abs(D.d.pop - (0.3 + (snipeEv ? snipeEv.fx.popularity : 0))) < 0.001 &&
    Math.abs(D.d.pet - (0.4 + (D.badFire ? 0.3 : 0))) < 0.001 && Math.abs(D.d.dis - 1.0) < 0.001, D);
  ok("D2 事件写日志（公开站台/反水）、留风闻（替你说话/旧账）；同月再调 tickMonth 幂等返回 null",
    !D.err && D.d.logN >= 2 && D.logs.indexOf("公开站台") >= 0 && D.logs.indexOf("反水") >= 0 && D.d.rumN >= 2 &&
    D.rums.indexOf("替你说话") >= 0 && D.rums.indexOf("旧账") >= 0 && D.res2 === true, D);
  ok("D3 弧光弹层顶部展示近期弧光事件（al-evs，含「盟友站台」「变质反水」）",
    !D.err && D.ovEv && D.ovBack && D.ovLeak, D);

  /* E. 确定性 / 存读档 / 旧档 ensure */
  const E = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var snap = JSON.parse(JSON.stringify({al:G.arcLight, lo:G.local, st:G.stats, hi:G.hidden}));
    var ids = Object.keys(A.people), allyId = ids[0];
    var pA = A.people[allyId]; pA.score = 80; pA.moral = 70; pA.stage = 'ally'; pA.acts = {forgive:0, concede:0, ally:5, betray:0};
    var rA = getRel(allyId); rA.like = 80; rA.trust = 80; rA.favor = 3;
    var keep = {}; Object.keys(A.people).forEach(function(id){ if (id !== allyId) { keep[id] = A.people[id]; delete A.people[id]; } });
    A.events = []; A.lastYm = 0;
    AL.tickMonth(G);
    var w1 = A.events[0] && A.events[0].who;
    var ev1 = JSON.stringify(A.events[0]);
    var b1 = A.events.filter(function(e){ return e.kind === 'back'; })[0];
    var bw1 = b1 && b1.who;
    A.events = []; A.lastYm = 0;
    AL.tickMonth(G);
    var w2 = A.events[0] && A.events[0].who;
    var ev2 = JSON.stringify(A.events[0]);
    // 存档往返
    var round = JSON.parse(JSON.stringify(A.events));
    var rBack = round.filter(function(e){ return e.kind === 'back'; })[0];
    var rtOk = round.length >= 1 && !!rBack && rBack.who === bw1 && typeof rBack.fx.trust === 'number';
    // 旧档缺 events 再 ensure
    var oldA = {v:1, people: A.people, log: [], acts: []};
    G.arcLight = oldA; var A2 = AL.ensure(G);
    var oldOk = Array.isArray(A2.events) && A2.events.length === 0;
    G.arcLight = snap.al; G.local = snap.lo; G.stats = snap.st; G.hidden = snap.hi;
    return {det: w1 === w2 && ev1 === ev2 && !!w1, w1:w1, rtOk:rtOk, oldOk:oldOk};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("E1 月度站台确定性（同 seed/同月两次选出同一人、事件文本一致）；事件存档往返保留 who/fx；旧档缺 events 自动补空",
    !E.err && E.det && E.rtOk && E.oldOk, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
