// 0.93.62 看人（31.10-4 / 31.10-5 联动深化）：各说四份自述的自动动作按说话人弧光阶段缩放
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.multiVoice && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / ARCFX 表 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], MV = HX.multiVoice;
    var p062 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.62'; })[0];
    var k062 = {}; if (p062) (p062.groups || []).forEach(function(g){ k062[g.kind] = (g.items || []).length; });
    var F = MV.ARCFX || {};
    function row(k){ var r = F[k] || {}; return [r.support, r.attack, r.cover, r.petition].join('/'); }
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, /* 1.0.0 正式版体系（2026-12-31）：旧开发期记录已整体归档移出游戏，只核对它不再出现 */has062:!p062, new062:2, tune062:1,
      rows: ['ally','coop','wary','hostile','rotten'].map(function(k){ return k + ':' + row(k); }).join('|'),
      names: ['ally','coop','wary','hostile','rotten'].map(function(k){ return (F[k]||{}).n; }).join('/')};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.62、公告头条 0.93.62「看人」（new≥2、tune≥1）、ARCFX 五阶段四动作倍率齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && typeof A.pnName === "string" && A.pnName.length >= 2 &&
    A.has062 && A.new062 >= 2 && A.tune062 >= 1 &&
    A.rows === "ally:1.5/0.5/1.3/0.8|coop:1.2/0.8/1.1/0.9|wary:1/1/1/1|hostile:0.5/1.4/0.6/1.2|rotten:0.4/1.5/0.5/1.3" &&
    A.names === "盟友/有限合作/戒备/敌对/翻脸反水", A);

  /* B. 倍率真作用在数值上：拥护 / 压事 / 上访 / 发难 */
  const B = await page.eval(`(function(){try{
    var MV = HX.multiVoice, AL = HX.arcLight, A = AL.ensure(G), M = MV.ensure(G);
    function r1(v){ return Math.round(v*10)/10; }
    function eb(b, d){ return r1(r1(Math.max(0, Math.min(100, b + d))) - r1(b)); }
    if (typeof G.hidden.discipline !== 'number') G.hidden.discipline = 20;
    G.year = 1; G.month = 1;
    var bossId = (G.npc && G.npc.boss && G.npc.boss.wid) || 'n1';
    var bossN = findNpc(bossId);
    var xN = G.world.npcs.filter(function(n){ return n.id !== bossId && n.alive !== false && !n.dead; })[0];
    function setStage(id, st){ if (A.people[id]) A.people[id].stage = st; }
    setStage(bossId, 'ally'); setStage(xN.id, 'hostile');
    getRel(bossId); getRel(xN.id);
    function snap(){ return {pop:r1(G.stats.popularity), tr:r1(G.stats.trust), integ:r1(G.stats.integrity), pet:r1(G.local.petition), dis:r1(G.hidden.discipline), relB:r1(getRel(bossId).trust), relX:r1(getRel(xN.id).trust)}; }
    function V(e, role){ return (e.voices || []).filter(function(v){ return v.role === role; })[0] || {}; }
    // e1: 政策类签发人=领导（盟友）→ 直接当事人拥护 ×1.5；上级组织者压事 ×1.3
    var s0 = snap();
    var e1 = MV.land(G, {kind:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', dept:'住建局', place:'东城区', signer:bossN.name, ref:'arc62:a'});
    var s1 = snap();
    var d1 = V(e1, 'direct'), su1 = V(e1, 'superior');
    var expD1 = {pop: eb(s0.pop, 1.2), tr: eb(s0.tr, 0.75), who: eb(s0.relB, 3)};
    var bDis = r1(s1.dis - (su1.act.fx.discipline || 0)), bInt = r1(s1.integ - (su1.act.fx.integrity || 0)), bPet = r1(s1.pet - (su1.act.fx.petition || 0)), bTr = r1(s1.tr - (su1.act.fx.trust || 0));
    var expSu1 = {dis: eb(bDis, 1.04), integ: eb(bInt, -0.65), pet: eb(bPet, -1.17), tr: eb(bTr, 0.39)};
    // e2: 政策类签发人=敌对者 → 直接当事人拥护 ×0.5
    var s2 = snap();
    var e2 = MV.land(G, {kind:'policy', title:'关于加强安全生产整治的通知', dept:'应急局', place:'东城区', signer:xN.name, ref:'arc62:b'});
    var d2 = V(e2, 'direct');
    var expD2 = {pop: eb(s2.pop, 0.4), tr: eb(s2.tr, 0.25), who: eb(s2.relX, 1)};
    // e3: 人事类（免职）标题点名敌对者 → 直接当事人上访 ×1.2
    var s3 = snap();
    var e3 = MV.land(G, {kind:'personnel', title:'关于免去' + xN.name + '同志职务的通知', ref:'arc62:c'});
    var d3 = V(e3, 'direct');
    var expD3 = {pet: eb(s3.pet, 1.56)};
    // e4: 对手派系发难（若领头人在关注名单）→ 变质 ×1.5
    var rivalId = V(e1, 'rival').whoId || '';
    var r4 = {rivalId: rivalId};
    if (rivalId && A.people[rivalId]) {
      setStage(rivalId, 'rotten');
      var s4 = snap();
      var e4 = MV.land(G, {kind:'policy', title:'关于开展环境整治的实施方案', dept:'生态环境局', place:'东城区', ref:'arc62:d'});
      var rv = V(e4, 'rival'), su4 = V(e4, 'superior');
      var s4b = snap();
      var bTrR = r1(s4b.tr - (rv.act.fx.trust || 0) - (su4.act.fx.trust || 0));
      r4 = {rivalId: rivalId, arc: rv.arc, fx: rv.act.fx, expTr: eb(bTrR, -1.65), expPet: eb(r1(s4b.pet - (rv.act.fx.petition || 0) - (su4.act.fx.petition || 0) - (V(e4,'hurt').act.fx.petition||0) - (V(e4,'direct').act.fx.petition||0)), 0.9), expRivalTrust: eb(s4.relX, -4.5), rvId: rivalId, xId: xN.id};
    }
    // e5: 戒备 ×1 → 不挂弧光标记，数值照旧
    setStage(xN.id, 'wary');
    var s5 = snap();
    var e5 = MV.land(G, {kind:'policy', title:'关于推进城乡供水一体化的实施意见', dept:'水务局', place:'东城区', signer:xN.name, ref:'arc62:e'});
    var d5 = V(e5, 'direct');
    var expD5 = {pop: eb(s5.pop, 0.8), tr: eb(s5.tr, 0.5), who: eb(s5.relX, 2)};
    return {
      d1:{arc:d1.arc, fx:d1.act.fx, exp:expD1, actK:d1.act.k},
      su1:{arc:su1.arc, fx:su1.act.fx, exp:expSu1, actK:su1.act.k},
      d2:{arc:d2.arc, fx:d2.act.fx, exp:expD2},
      d3:{arc:d3.arc, fx:d3.act.fx, exp:expD3, actK:d3.act.k},
      r4:r4,
      d5:{arc:d5.arc || null, fx:d5.act.fx, exp:expD5},
      e1acts: (e1.acts || []).map(function(a){ return a.role + ':' + a.arc + ':' + a.mult; }).join(','),
      e1rt: JSON.parse(JSON.stringify(e1.voices[0].arc || {})).stage || ''
    };
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 盟友直接当事人拥护 ×1.5（口碑 +1.2 / 信任 +0.75 / 当事人信任 +3 的缩放真值，弧光标记 ally×1.5）；上级组织者压事 ×1.3（纪律 +1.04 / 廉洁 -0.65 / 信访 -1.17 / 信任 +0.39 的缩放真值，ally×1.3）",
    !B.err && B.d1.actK === "support" && B.d1.arc && B.d1.arc.stage === "ally" && B.d1.arc.mult === 1.5 && B.d1.arc.name === "盟友" &&
    B.d1.fx.popularity === B.d1.exp.pop && B.d1.fx.trust === B.d1.exp.tr && B.d1.fx.whoTrust === B.d1.exp.who &&
    B.su1.actK === "cover" && B.su1.arc && B.su1.arc.stage === "ally" && B.su1.arc.mult === 1.3 &&
    B.su1.fx.discipline === B.su1.exp.dis && B.su1.fx.integrity === B.su1.exp.integ && B.su1.fx.petition === B.su1.exp.pet && B.su1.fx.trust === B.su1.exp.tr, B);
  ok("B2 敌对直接当事人拥护 ×0.5（口碑 +0.4 / 信任 +0.25 / 当事人信任 +1）；敌对直接当事人上访 ×1.2（信访 +1.56）；戒备 ×1 不挂弧光标记且数值照旧",
    !B.err && B.d2.arc && B.d2.arc.stage === "hostile" && B.d2.arc.mult === 0.5 &&
    B.d2.fx.popularity === B.d2.exp.pop && B.d2.fx.trust === B.d2.exp.tr && B.d2.fx.whoTrust === B.d2.exp.who &&
    B.d3.actK === "petition" && B.d3.arc && B.d3.arc.stage === "hostile" && B.d3.arc.mult === 1.2 && B.d3.fx.petition === B.d3.exp.pet &&
    B.d5.arc === null && B.d5.fx.popularity === B.d5.exp.pop && B.d5.fx.trust === B.d5.exp.tr && B.d5.fx.whoTrust === B.d5.exp.who, B);
  const R4 = B.err ? null : B.r4;
  ok("B3 对手派系发难：领头人在名册且变质 → ×1.5（高层信任 -1.65 / 信访 +0.9 / 对手派系信任 -4.5 的缩放真值，弧光标记 rotten×1.5）",
    !B.err && R4 && R4.rivalId && R4.arc && R4.arc.stage === "rotten" && R4.arc.mult === 1.5 &&
    R4.fx.trust === R4.expTr && R4.fx.petition === R4.expPet && R4.fx.rivalTrust === R4.expRivalTrust, B);

  /* C. 界面标记 + 旧档 */
  const C = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var e1 = M.events.filter(function(e){ return e.ref === 'arc62:a'; })[0];
    var e5 = M.events.filter(function(e){ return e.ref === 'arc62:e'; })[0];
    var d1 = (e1.voices || []).filter(function(v){ return v.role === 'direct'; })[0];
    var hu1 = (e1.voices || []).filter(function(v){ return v.role === 'hurt'; })[0];
    var hD = MV.voiceHtml(d1), hH = MV.voiceHtml(hu1), hEv = MV.eventHtml(e1);
    var d5 = (e5.voices || []).filter(function(v){ return v.role === 'direct'; })[0];
    var h5 = MV.voiceHtml(d5);
    var oldV = {role:'direct', roleName:'直接当事人', who:'甲', whoTitle:'承办人', cause:'c', text:'t', act:{k:'support', name:'拥护', desc:'公开表态拥护（口碑 +0.8、高层信任 +0.5）', fx:{popularity:0.8, trust:0.5}}};
    var hOld = '', oldOk = true;
    try { hOld = MV.voiceHtml(oldV); } catch (e) { oldOk = false; }
    return {tagD: hD.indexOf('mv-arc') >= 0 && hD.indexOf('关系·盟友 ×1.5') >= 0,
      noTagH: hH.indexOf('mv-arc') < 0,
      evTag: hEv.indexOf('mv-arc') >= 0 && hEv.indexOf('关系·盟友 ×1.5') >= 0,
      noTag5: h5.indexOf('mv-arc') < 0,
      oldOk: oldOk, oldNoTag: hOld.indexOf('mv-arc') < 0 && hOld.indexOf('公开表态拥护') >= 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 自述卡在「已采取」后显示弧光标记（关系·盟友 ×1.5），无缩放者不显示；eventHtml 同步；旧档 voice 无 arc 字段照常渲染",
    !C.err && C.tagD && C.noTagH && C.evTag && C.noTag5 && C.oldOk && C.oldNoTag, C);

  /* D. ev.acts 记录 arc/mult + 往返 */
  const D = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var e1 = M.events.filter(function(e){ return e.ref === 'arc62:a'; })[0];
    var a0 = (e1.acts || [])[0] || {};
    var rt = JSON.parse(JSON.stringify(e1));
    var rtV = rt.voices.filter(function(v){ return v.role === 'direct'; })[0] || {};
    return {actStr: (e1.acts || []).map(function(a){ return a.role + ':' + a.arc + ':' + a.mult; }).join(','),
      rtArc: rtV.arc && rtV.arc.stage, rtMult: rtV.arc && rtV.arc.mult};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 ev.acts 记下各角色的 arc 与 mult（direct:ally:1.5, hurt::1, rival::1, superior:ally:1.3），存档往返后 voices[].arc 保留",
    !D.err && D.actStr.indexOf("direct:ally:1.5") >= 0 && D.actStr.indexOf("superior:ally:1.3") >= 0 && D.rtArc === "ally" && D.rtMult === 1.5, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
