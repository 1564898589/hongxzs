// 0.93.57 体面：弧光岗位代号中文化 + 各说直接当事人/上级组织者不再撞同一人
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.arcLight && HX.multiVoice");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / ROLE_N */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], AL = HX.arcLight;
    var p057 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.57'; })[0];
    var k057 = {}; if (p057) (p057.groups || []).forEach(function(g){ k057[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has057:!!p057 && p057.name==='体面', fix057:k057.fix||0, tune057:k057.tune||0,
      roleN: Object.keys(AL.ROLE_N || {}).map(function(k){ return k + ':' + AL.ROLE_N[k]; }).join(',')};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.57、公告含 0.93.57「体面」（fix+tune）、ROLE_N 六项映射齐备（领导/同僚/下属/纪委/宿敌/亲信）",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has057 && A.fix057 >= 2 && A.tune057 >= 1 &&
    A.roleN === "boss:领导,peer:同僚,staff:下属,disc:纪委,rival:宿敌,appointee:亲信", A);

  /* B. 弧光面板与单卡：岗位代号显示为中文，不出现英文 closeTag */
  const B = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var ids = Object.keys(A.people);
    var bossP = ids.map(function(id){ return A.people[id]; }).filter(function(p){ return p.role === 'boss'; })[0];
    var peerP = ids.map(function(id){ return A.people[id]; }).filter(function(p){ return p.role === 'peer'; })[0];
    var staffP = ids.map(function(id){ return A.people[id]; }).filter(function(p){ return p.role === 'staff'; })[0];
    function htmlOf(p){ return AL.personHtml(p); }
    var hBoss = bossP ? htmlOf(bossP) : '';
    var hPeer = peerP ? htmlOf(peerP) : '';
    var hStaff = staffP ? htmlOf(staffP) : '';
    var fake = function(role){ return {id:'fake_'+role, name:'测试'+role, faction:'stab', factionName:'稳定派', role:role, stage:'wary', prevStage:'wary', score:30, moral:50, sinceYm:1, history:[], lastShift:null, acts:{forgive:0,concede:0,ally:0,betray:0}}; };
    var hDisc = AL.personHtml(fake('disc')), hRival = AL.personHtml(fake('rival')), hApp = AL.personHtml(fake('appointee'));
    var body = AL.bodyHtml('all');
    var engInBody = /· (boss|peer|staff|disc|rival|appointee)/.test(body);
    var anyEngInCards = /· (boss|peer|staff|disc|rival|appointee)/.test(hBoss + hPeer + hStaff + hDisc + hRival + hApp);
    return {bossOk: bossP ? (hBoss.indexOf('· 领导') >= 0 && hBoss.indexOf('· boss') < 0) : 'noBoss',
      peerOk: peerP ? (hPeer.indexOf('· 同僚') >= 0 && hPeer.indexOf('· peer') < 0) : 'noPeer',
      staffOk: staffP ? (hStaff.indexOf('· 下属') >= 0 && hStaff.indexOf('· staff') < 0) : 'noStaff',
      discOk: hDisc.indexOf('· 纪委') >= 0, rivalOk: hRival.indexOf('· 宿敌') >= 0, appOk: hApp.indexOf('· 亲信') >= 0,
      engInBody: engInBody, anyEngInCards: anyEngInCards};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 弧光单卡：boss→领导、peer→同僚、staff→下属、disc→纪委、rival→宿敌、appointee→亲信，均不出现英文代号",
    !B.err && B.bossOk === true && B.peerOk === true && B.staffOk === true && B.discOk && B.rivalOk && B.appOk && !B.anyEngInCards, B);
  ok("B2 弧光弹层整页 bodyHtml 不再出现「· boss/peer/staff/disc/rival/appointee」英文岗位代号",
    !B.err && B.engInBody === false, B);

  /* C. 各说：直接当事人与上级组织者不再撞同一人（回退场景去重；明确点名不替换） */
  const C = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    M.events = []; M.acts = []; M.seq = 0; M.seen = {}; M.byKind = {policy:0, accident:0, personnel:0};
    var b = (G.npc && G.npc.boss) ? (G.npc.boss.wid || G.npc.boss.id) : '';
    var bossN = b ? findNpc(b) : null;
    var bossName = bossN ? bossN.name : '';
    // 1) 政策类无签发人（回退取领导）→ 去重
    var e1 = MV.land(G, {kind:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', dept:'住建局', place:'东城区', ref:'pol57:a'});
    var v1 = e1.voices || [];
    var d1 = v1.filter(function(v){ return v.role === 'direct'; })[0] || {};
    var s1 = v1.filter(function(v){ return v.role === 'superior'; })[0] || {};
    // 2) 政策类明确签发人就是领导 → 不去重（保留签发人）
    var e2 = MV.land(G, {kind:'policy', title:'关于加强安全生产整治的通知', dept:'应急局', place:'东城区', signer:bossName, ref:'pol57:b'});
    var d2 = (e2.voices || []).filter(function(v){ return v.role === 'direct'; })[0] || {};
    // 3) 人事类标题明确点名（含领导名）→ 直接当事人保持标题人物
    var e3 = MV.land(G, {kind:'personnel', title:'关于任命' + bossName + '为副局长的决定', ref:'pol57:c'});
    var d3 = (e3.voices || []).filter(function(v){ return v.role === 'direct'; })[0] || {};
    // 4) 事故类标题无人名 → 直接当事人为受灾户代表，不与上级撞名
    var e4 = MV.land(G, {kind:'accident', title:'城南市场发生火灾事故 抢险处置已展开', place:'城南', ref:'pol57:d'});
    var d4 = (e4.voices || []).filter(function(v){ return v.role === 'direct'; })[0] || {};
    var s4 = (e4.voices || []).filter(function(v){ return v.role === 'superior'; })[0] || {};
    return {bossName:bossName, d1:{who:d1.who, whoId:d1.whoId, whoTitle:d1.whoTitle, act:d1.act && d1.act.k}, s1:{who:s1.who, whoId:s1.whoId},
      diff1: !!(d1.whoId && s1.whoId && d1.whoId !== s1.whoId) && d1.who !== s1.who,
      d2who:d2.who, d3who:d3.who, d4who:d4.who, s4who:s4.who, d4diff: d4.who !== s4.who && d4.whoId !== s4.whoId,
      n1:(e1.voices || []).length, n2:(e2.voices || []).length};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 政策类无签发人：直接当事人改选非领导（同僚/下属），与上级组织者不再是同一人，且仍为承办部门承办人、动作为拥护",
    !C.err && C.diff1 && C.d1.whoId && C.d1.who !== C.bossName && C.d1.whoTitle.indexOf("住建局") >= 0 && C.d1.act === "support" && C.n1 === 4, C);
  ok("C2 明确点名不替换：签发人=领导时直接当事人仍是该领导；标题点名领导的人事任免直接当事人仍是该领导；事故类直接当事人为受灾户代表且不与上级撞名",
    !C.err && C.d2who === C.bossName && C.d3who === C.bossName && C.d4who !== C.s4who && C.d4diff, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
