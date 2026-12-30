// 0.93.50 内外（31.8-5）：国际关系改本国政局专项探针
// 外部战争/全面制裁/依附危机真实来源 → 稳定派与强硬路线话语权升、发展派预算受挤压、五派在册与信任漂移、政局稳定度漂移并反哺原生状态；
// 玩家对外三条路线（强硬反制/外交缓和/闭关自给）与真实外交动作反过来改变国内派系拥护与高层信任；会议 stanceDetail 接入、UI 与存读档。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.extPol && HX.intl && HX.factions && HX.budgetMix && typeof stanceDetail==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();HX.intl.ensure(G);return true;})()");

  /* A. 版本、入口、存档默认 */
  const A = await page.eval(`(function(){try{
    var pn = (typeof PATCHNOTES!=='undefined'&&PATCHNOTES[0])||{};
    var items = 0, kinds = {};
    (pn.groups||[]).forEach(function(g){ kinds[g.kind]=1; items+=(g.items||[]).length; });
    var api = ['ensure','readExt','shockScores','tickMonth','yearTick','setRoute','onIntlAct','meetStanceShift','bodyHtml','openDom','closeDom','actDom','screenCardHtml','intlBarHtml'];
    var missing = api.filter(function(k){ return !HX.extPol[k]; });
    return {ver:GAME_VERSION, pnV:pn.v, pnN:pn.name, kinds:Object.keys(kinds), items:items, missing:missing, sd:SAVE_DEFAULTS.extPol};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.50「内外」公告头部含 new/tune 条目且 HX.extPol 接口齐全、SAVE_DEFAULTS 登记 extPol:null",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.items >= 1 && A.missing.length === 0 && A.sd === null, A);

  /* B. 外部三项真实读取：基线平静 vs 高压 */
  const B = await page.eval(`(function(){try{
    var I = HX.intl.ensure(G), ids = Object.keys(I.c);
    ids.forEach(function(id){ var c=I.c[id]; c.sanctionBy=false; c.sanction=false; c.war=null; c.rel=55; });
    Object.keys(I.p).forEach(function(k){ if(I.p[k]){ I.p[k].war=null; I.p[k].sanc=''; } });
    I.w.oil=100; I.w.food=100; I.w.fx=100; I.w.tension=30; I.w.shock='';
    G.extPol = null; var P = HX.extPol.ensure(G);
    var ext0 = HX.extPol.readExt(G), sc0 = HX.extPol.shockScores(G, ext0, P);
    // 高压场景：本国与 1 国交战 2 年、6 个最大经济体制裁本国、能源粮食汇率危机
    var byGdp = ids.slice().sort(function(a,b){ return (I.c[b].gdp||0)-(I.c[a].gdp||0); });
    var warId = byGdp[0]; I.c[warId].war = {status:'ongoing', startYear:G.year-2, score:10, on:true};
    for(var i=1;i<=6;i++){ I.c[byGdp[i]].sanctionBy = true; }
    I.w.oil=160; I.w.food=150; I.w.fx=82; I.w.tension=85; I.w.shock='能源危机';
    var ext1 = HX.extPol.readExt(G), sc1 = HX.extPol.shockScores(G, ext1, P);
    // damp 缓冲：闭关自给后依附危机折减
    P.damp = 0.30; var scD = HX.extPol.shockScores(G, ext1, P); P.damp = 0;
    return {base:{war:sc0.war,sanc:sc0.sanc,dep:sc0.depend,press:sc0.press},
      hi:{war:sc1.war,sanc:sc1.sanc,dep:sc1.depend,press:sc1.press},
      ext1:{warSelf:ext1.warSelf,warYrs:ext1.warYrs,sancCnt:ext1.sancCnt,sancShare:Math.round(ext1.sancGdpShare*100),oil:ext1.oil,food:ext1.food,fx:ext1.fx,shock:ext1.shock,targetId:ext1.targetId,warId:warId},
      damp:{dep:scD.depend, rawDep:sc1.raw.depend, war:scD.war, press:scD.press, press0:sc1.press}};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,200)};}})()`);
  ok("B1 平静世界外部压力低（三项冲击≈0、综合<25）",
    !B.err && B.base.war === 0 && B.base.sanc === 0 && B.base.dep === 0 && B.base.press < 25, B);
  ok("B2 交战+6 国全面制裁+能源粮食汇率危机：三项冲击均真实读出（战争≥55、制裁≥80、依附≥50、综合≥60），制裁占比≥28%",
    !B.err && B.hi.war >= 55 && B.hi.sanc >= 80 && B.hi.dep >= 50 && B.hi.press >= 60 &&
    B.ext1.warSelf === 1 && B.ext1.warYrs === 2 && B.ext1.sancCnt >= 6 && B.ext1.sancShare >= 28 &&
    B.ext1.oil === 160 && B.ext1.food === 150 && B.ext1.fx === 82 && B.ext1.shock === "能源危机" && B.ext1.targetId === B.ext1.warId, B);
  ok("B3 闭关自给 damp 真实折减依附危机（depend 明显下降）并小幅降低综合压力",
    !B.err && B.damp.dep < B.damp.rawDep - 15 && B.damp.press < B.damp.press0 && B.damp.war < B.hi.war, B);

  /* C. 高压月度：硬话权升、预算被压、稳定度与派系力量/信任漂移 */
  const C = await page.eval(`(function(){try{
    var I = HX.intl.ensure(G);
    G.stats.trust = 50; G.stats.peers = 45; G.stats.popularity = 45;
    G.local.trust = undefined;
    G.local.petition = 40; G.local.safety = 50; G.local.economy = 50; G.local.finance = 50; G.local.livelihood = 50; G.local.environment = 50; G.local.debt = 30;
    G.extPol = null; var P = HX.extPol.ensure(G); P.polStab = 55; P.hardline = 20; P.squeeze = 0; P.damp = 0;
    G.factionLedger = [];
    var B = HX.budgetMix.ensure(G); B.applied = {edu:24, med:26, infra:22, sec:12, biz:16}; B.draft = {edu:24, med:26, infra:22, sec:12, biz:16}; B.facRel = {dev:0,stab:0,live:0,eco:0,prag:0};
    var st0 = HX.factions.stats(G);
    var stab0 = st0.byKey.stab.members, stabShare0 = st0.byKey.stab.share, dev0 = st0.byKey.dev.members, devShare0 = st0.byKey.dev.share;
    var npcs = G.world.npcs.filter(function(n){ return n && n.alive!==false && !n.dead && G.rel && G.rel[n.id] && typeof G.rel[n.id].trust==='number'; });
    var trust0 = {}; npcs.forEach(function(n){ trust0[n.id] = { f:n.faction, t:G.rel[n.id].trust }; });
    // 走 8 个月高压月度
    G.month = 1;
    for (var k=0;k<8;k++){ P.lastYm = 0; HX.extPol.tickMonth(G); G.month = (G.month % 12) + 1; if (G.month === 1) G.year++; }
    var st1 = HX.factions.stats(G);
    var moved = (G.factionLedger||[]).filter(function(L){ return L && L.extPol===1 && L.act==='转投' && L.f==='stab'; });
    var movedOk = moved.length > 0 && moved.every(function(L){ var n = G.world.npcs.filter(function(x){return x.id===L.t;})[0]; return n && n.faction==='stab' && n.focus && n.focus.length>0; });
    var stabTrustUp = 0, stabTrustDown = 0, devTrustUp = 0, devTrustDown = 0;
    npcs.forEach(function(n){ var o = trust0[n.id]; var now = G.rel[n.id].trust; if (o.f==='stab'){ if(now>o.t) stabTrustUp++; else if(now<o.t) stabTrustDown++; } if (o.f==='dev'){ if(now>o.t) devTrustUp++; else if(now<o.t) devTrustDown++; } });
    return {
      press:P.press, polStab:P.polStab, hardline:P.hardline, squeeze:P.squeeze,
      stab:{m0:stab0,m1:st1.byKey.stab.members,sh0:stabShare0,sh1:st1.byKey.stab.share,t1:st1.byKey.stab.trust},
      dev:{m0:dev0,m1:st1.byKey.dev.members,sh0:devShare0,sh1:st1.byKey.dev.share,t1:st1.byKey.dev.trust},
      bud:{biz:B.applied.biz, infra:B.applied.infra, sec:B.applied.sec, med:B.applied.med, edu:B.applied.edu, sum:Math.round((B.applied.biz+B.applied.infra+B.applied.sec+B.applied.med+B.applied.edu)*100)/100, facDev:B.facRel.dev, facStab:B.facRel.stab},
      native:{trust:G.stats.trust, petition:G.local.petition, safety:G.local.safety},
      movedN:moved.length, movedOk:movedOk, histN:P.stabHist.length, logN:P.log.length,
      trustDirs:{stabTrustUp:stabTrustUp, stabTrustDown:stabTrustDown, devTrustUp:devTrustUp, devTrustDown:devTrustDown}
    };
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 高压月度：综合压力≥60、强硬话语权由 20 明显抬升、发展派预算被压且总和恒等 100（biz/infra 降、sec/med 升）",
    !C.err && C.press >= 60 && C.hardline > 30 && C.squeeze > 5 &&
    C.bud.biz < 16 && C.bud.infra < 22 && C.bud.sec > 12 && C.bud.med > 26 && C.bud.edu === 24 && Math.abs(C.bud.sum - 100) < 0.01 && C.bud.facDev < 0 && C.bud.facStab > 0, C);
  ok("C2 五派力量对比真实漂移：稳定派在册人数与占比上升、发展派下降，转投记录带 extPol 标记且 NPC 真实改 faction/focus",
    !C.err && C.stab.m1 > C.stab.m0 && C.stab.sh1 > C.stab.sh0 && C.dev.m1 < C.dev.m0 && C.dev.sh1 < C.dev.sh0 && C.movedN >= 1 && C.movedOk, C);
  ok("C3 派系信任漂移：稳定派成员信任净上升、发展派成员信任净下降",
    !C.err && C.trustDirs.stabTrustUp > C.trustDirs.stabTrustDown && C.trustDirs.devTrustDown > C.trustDirs.devTrustUp, C);
  ok("C4 政局稳定度漂移并反哺原生状态：polStab 下降、高层信任下降、信访上升、安全下降，月度史与日志落盘",
    !C.err && C.polStab < 55 && C.native.trust < 50 && C.native.petition > 40 && C.native.safety < 50 && C.histN >= 8 && C.logN >= 1, C);

  /* D. 预算挤压下限与不越界 */
  const D = await page.eval(`(function(){try{
    var P = HX.extPol.ensure(G), B = HX.budgetMix.ensure(G);
    for (var k=0;k<50;k++){ P.lastYm = 0; HX.extPol.applyBudgetSqueeze(G, 100, P); }
    var sum = Math.round((B.applied.biz+B.applied.infra+B.applied.sec+B.applied.med+B.applied.edu)*100)/100;
    return {biz:B.applied.biz, infra:B.applied.infra, sec:B.applied.sec, med:B.applied.med, edu:B.applied.edu, sum:sum, sq:P.squeeze};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 持续极限挤压 50 次后 biz≥8、infra≥10、总和仍精确 100%、edu 不动且 squeeze 累计为正",
    !D.err && D.biz >= 8 && D.infra >= 10 && Math.abs(D.sum - 100) < 0.01 && D.edu === 24 && D.sq > 0, D);

  /* E. 对外路线：强硬反制 / 冷却 / 外交缓和 / 闭关自给 */
  const E = await page.eval(`(function(){try{
    var I = HX.intl.ensure(G), ids = Object.keys(I.c);
    ids.forEach(function(id){ var c=I.c[id]; c.sanctionBy=false; c.sanction=false; c.war=null; c.rel=55; });
    I.w.tension=30; I.w.oil=100; I.w.food=100; I.w.fx=100; I.w.shock='';
    G.energy=100; G.stats.trust=50; G.stats.peers=45; G.local.finance=50; G.local.economy=50; G.local.petition=40; G.local.safety=50;
    G.extPol=null; var P=HX.extPol.ensure(G); P.polStab=55; P.hardline=30;
    // 设一个施压源：A 制裁本国且关系 30
    var tgt = ids[0]; I.c[tgt].sanctionBy=true; I.c[tgt].rel=30;
    var npcs = G.world.npcs.filter(function(n){ return n && n.alive!==false && !n.dead && G.rel && G.rel[n.id] && typeof G.rel[n.id].trust==='number' && (n.faction==='stab'||n.faction==='dev'||n.faction==='prag'); });
    function avgTrust(f){ var a=npcs.filter(function(n){return n.faction===f;}), s=0; a.forEach(function(n){s+=G.rel[n.id].trust;}); return a.length? s/a.length : 0; }
    var t0={stab:avgTrust('stab'),dev:avgTrust('dev')};
    var rHard = HX.extPol.setRoute(G, 'hard');
    var t1={stab:avgTrust('stab'),dev:avgTrust('dev')};
    var cH=I.c[tgt];
    var hardSnap={ok:rHard.ok, route:P.route, cSanc:cH.sanction, cRel:cH.rel, tension:I.w.tension, hardline:P.hardline, polStab:P.polStab, energy:G.energy, trust:G.stats.trust, fin:G.local.finance, log0:P.log[0], eff:rHard.eff, dStab:t1.stab-t0.stab, dDev:t1.dev-t0.dev};
    var coolTry = HX.extPol.setRoute(G, 'dove');
    var sameTry = HX.extPol.setRoute(G, 'hard');
    // 冷却期满 4 个月后：外交缓和（目标 B 制裁本国、关系 40 → 49 解除）
    function adv(n){ for(var q=0;q<n;q++){ G.month++; if(G.month>12){G.month=1;G.year++;} } }
    adv(4); G.energy=100;
    I.c[tgt].sanctionBy=false; I.c[tgt].sanction=false; I.c[tgt].rel=55;
    var tgt2 = ids[1]; I.c[tgt2].sanctionBy=true; I.c[tgt2].rel=40;
    var p0={dev:avgTrust('dev'),prag:avgTrust('prag'),stab:avgTrust('stab')};
    var hl0=P.hardline, ten0=I.w.tension, pet0=G.local.petition, peers0=G.stats.peers, tr0=G.stats.trust;
    var rDove = HX.extPol.setRoute(G, 'dove');
    var p1={dev:avgTrust('dev'),prag:avgTrust('prag'),stab:avgTrust('stab')};
    var cD=I.c[tgt2];
    var doveSnap={ok:rDove.ok, route:P.route, rel:cD.rel, sancBy:cD.sanctionBy, tension:I.w.tension, hardline:P.hardline, dDev:p1.dev-p0.dev, dPrag:p1.prag-p0.prag, dStab:p1.stab-p0.stab, dPet:G.local.petition-pet0, dPeers:G.stats.peers-peers0, dTrust:G.stats.trust-tr0, eff:rDove.eff};
    // 闭关自给：高压依附场景
    adv(4); G.energy=100;
    I.w.oil=160; I.w.food=150; I.w.fx=80; I.w.tension=85; I.w.shock='能源危机';
    G.local.finance=50; G.local.economy=50; G.stats.trust=50;
    var scPre = HX.extPol.shockScores(G, HX.extPol.readExt(G), P);
    var q0={dev:avgTrust('dev'),stab:avgTrust('stab')};
    var rAut = HX.extPol.setRoute(G, 'autarky');
    var q1={dev:avgTrust('dev'),stab:avgTrust('stab')};
    var damp1=P.damp, fin1=G.local.finance;
    for (var q2=0;q2<3;q2++){ P.lastYm=0; var tk = HX.extPol.tickMonth(G); adv(1); }
    var scPost = HX.extPol.shockScores(G, HX.extPol.readExt(G), P);
    return {hard:hardSnap, coolOk:coolTry.ok, coolErr:coolTry.err, sameOk:sameTry.ok,
      dove:doveSnap, aut:{ok:rAut.ok, route:P.route, damp1:damp1, damp2:P.damp, dDev:q1.dev-q0.dev, dStab:q1.stab-q0.stab, finD:fin1-50, eff:rAut.eff, depPre:scPre.depend, depPost:scPost.depend, rawDep:scPre.raw.depend, pressPre:scPre.press, pressPost:scPost.press, tkDamp:tk.ran}};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("E1 强硬反制：施压源国被真实列入本国反制清单、关系-12、紧张+4、强硬话语权+8、稳定派信任升/发展派降、高层信任升、耗精力6并落日志",
    !E.err && E.hard.ok && E.hard.route === "hard" && E.hard.cSanc === true && Math.abs(E.hard.cRel - 18) < 0.01 && E.hard.tension === 34 &&
    E.hard.hardline === 38 && E.hard.dStab > 0 && E.hard.dDev < 0 && E.hard.trust > 50 && E.hard.fin === 49 && E.hard.energy === 94 &&
    E.hard.log0 && E.hard.log0.k === "route:hard" && /反制/.test(E.hard.eff || ""), E);
  ok("E2 对外路线三月冷却：刚切完立即再切被拒、切回当前路线也被拒",
    !E.err && E.coolOk === false && /三个月/.test(E.coolErr || "") && E.sameOk === false, E);
  ok("E3 外交缓和：目标国关系+9 且跨过 45 解除对方制裁、紧张-3、强硬话语权-4、务实/民生/发展派信任升而稳定派降、信访-1、人脉+1、耗精力8",
    !E.err && E.dove.ok && E.dove.route === "dove" && Math.abs(E.dove.rel - 49) < 0.01 && E.dove.sancBy === false && E.dove.tension === 31 &&
    E.dove.hardline === 34 && E.dove.dDev > 0 && E.dove.dPrag > 0 && E.dove.dStab < 0 && E.dove.dPet === -1 && E.dove.dPeers === 1 && /解除/.test(E.dove.eff || ""), E);
  ok("E4 闭关自给：damp 即时+8 并随月续升、发展派信任降/稳定派升、财政-1.2；高压下依附危机被 damp 折减且综合压力下降",
    !E.err && E.aut.ok && E.aut.route === "autarky" && E.aut.damp1 === 0.08 && E.aut.damp2 > 0.08 && E.aut.dDev < 0 && E.aut.dStab > 0 &&
    Math.abs(E.aut.finD + 1.2) < 0.01 && E.aut.depPost < E.aut.rawDep - 10 && E.aut.pressPost < E.aut.pressPre && /缓冲/.test(E.aut.eff || ""), E);

  /* F. 路线与压力反作用会议表态 + stanceDetail 真接入 */
  const F = await page.eval(`(function(){try{
    var P = HX.extPol.ensure(G);
    var stabNpc = {id:'epS', name:'稳定派测试', faction:'stab', persona:{amb:.4,guile:.5,warm:.5,risk:.3}, toneBias:-0.4, level:2, focus:['petition','safety'], probity:0.6};
    var devNpc = {id:'epD', name:'发展派测试', faction:'dev', persona:{amb:.8,guile:.4,warm:.4,risk:.8}, toneBias:0.5, level:2, focus:['economy','achievement'], probity:0.5};
    var hardOpt = {t:'加强安全排查与应急管控', d:'开展维稳整治，防范风险', tone:-0.3, fx:{safety:4, petition:-3}};
    var devOpt = {t:'扩大招商投资与开放合作', d:'上项目促发展，引入外资贸易', tone:0.4, fx:{economy:5, achievement:3}};
    var ag = {id:'epAg', t:'测试议题', options:[hardOpt, devOpt]};
    // 低压力基线
    P.press = 10; P.hardline = 20; P.route = '';
    var bStabH = HX.extPol.meetStanceShift(stabNpc, ag, hardOpt), bStabD = HX.extPol.meetStanceShift(stabNpc, ag, devOpt);
    var bDevD = HX.extPol.meetStanceShift(devNpc, ag, devOpt), bDevH = HX.extPol.meetStanceShift(devNpc, ag, hardOpt);
    // 高压 + 强硬路线
    P.press = 80; P.hardline = 75; P.route = 'hard';
    var hStabH = HX.extPol.meetStanceShift(stabNpc, ag, hardOpt), hStabD = HX.extPol.meetStanceShift(stabNpc, ag, devOpt);
    var hDevD = HX.extPol.meetStanceShift(devNpc, ag, devOpt), hDevH = HX.extPol.meetStanceShift(devNpc, ag, hardOpt);
    // 缓和路线下发展派在开放议题上更受支持
    P.route = 'dove';
    var dDevD = HX.extPol.meetStanceShift(devNpc, ag, devOpt), dStabH = HX.extPol.meetStanceShift(stabNpc, ag, hardOpt);
    // 真 NPC 走 stanceDetail：同一 NPC 同一选项，高压力+强硬路线 vs 低压力基线分值差
    var realStab = G.world.npcs.filter(function(n){ return n && n.alive!==false && !n.dead && n.faction==='stab'; })[0];
    var realDev = G.world.npcs.filter(function(n){ return n && n.alive!==false && !n.dead && n.faction==='dev'; })[0];
    function sd(n){ try { return stanceDetail(n, ag, hardOpt).s; } catch(e){ return null; } }
    P.press = 10; P.hardline = 20; P.route = '';
    var sdLow = realStab ? sd(realStab) : null;
    P.press = 80; P.hardline = 75; P.route = 'hard';
    var sdHigh = realStab ? sd(realStab) : null;
    var shiftReal = realStab ? HX.extPol.meetStanceShift(realStab, ag, hardOpt) : null;
    var realDevShiftLow = 0, realDevShiftHigh = 0;
    if (realDev) { P.press=10; P.route=''; realDevShiftLow = HX.extPol.meetStanceShift(realDev, ag, devOpt); P.press=80; P.hardline=75; P.route='hard'; realDevShiftHigh = HX.extPol.meetStanceShift(realDev, ag, devOpt); }
    return {bStabH:bStabH, bStabD:bStabD, bDevD:bDevD, bDevH:bDevH, hStabH:hStabH, hStabD:hStabD, hDevD:hDevD, hDevH:hDevH, dDevD:dDevD, dStabH:dStabH,
      sdLow:sdLow, sdHigh:sdHigh, shiftReal:shiftReal, realStab:realStab&&realStab.id, realDev:realDev&&realDev.id, realDevShiftLow:realDevShiftLow, realDevShiftHigh:realDevShiftHigh};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("F1 高压下稳定派在安全秩序议题上表态权重显著抬升、在发展议题上转为负向；发展派在发展议题上的加权被压低",
    !F.err && F.hStabH > F.bStabH + 0.05 && F.hStabD < 0 && F.hDevD < F.bDevD && F.hDevH < F.bDevH, F);
  ok("F2 路线反作用：强硬路线再抬稳定派安全表态；缓和路线抬发展派开放表态并压稳定派强硬表态",
    !F.err && F.hStabH > F.dStabH && F.dDevD > F.hDevD, F);
  ok("F3 真实 NPC 的 stanceDetail 已接入：高压力+强硬路线下稳定派真人对安全选项分值抬升量=meetStanceShift，且发展派真实 NPC 在高压下权重被压",
    !F.err && F.sdLow !== null && F.sdHigh !== null && Math.abs((F.sdHigh - F.sdLow) - F.shiftReal) < 1e-6 && F.shiftReal > 0.05 && F.realDevShiftHigh < F.realDevShiftLow, F);

  /* G. 真实外交动作反作用国内（HX.intl.act 钩子） */
  const G = await page.eval(`(function(){try{
    var I = HX.intl.ensure(G), ids = Object.keys(I.c);
    ids.forEach(function(id){ var c=I.c[id]; c.sanctionBy=false; c.sanction=false; c.war=null; c.rel=60; c.actYear={}; });
    I.w.tension=30;
    G.extPol = null; var P = HX.extPol.ensure(G); P.hardline=30; P.polStab=55;
    G.energy = 100; G.stats.trust = 50;
    G.rank = Math.max(G.rank || 0, 11);
    var npcs = G.world.npcs.filter(function(n){ return n && n.alive!==false && !n.dead && G.rel && G.rel[n.id] && typeof G.rel[n.id].trust==='number' && (n.faction==='stab'||n.faction==='dev'||n.faction==='prag'); });
    function avgTrust(f){ var a=npcs.filter(function(n){return n.faction===f;}), s=0; a.forEach(function(n){s+=G.rel[n.id].trust;}); return a.length? s/a.length : 0; }
    var t0={stab:avgTrust('stab'),dev:avgTrust('dev')};
    var rS = HX.intl.act(G, ids[0], 'sanction');
    var t1={stab:avgTrust('stab'),dev:avgTrust('dev')};
    var hl1 = P.hardline, logS = P.log[0];
    G.energy = 100;
    var t2={stab:avgTrust('stab'),dev:avgTrust('dev')};
    var rV = HX.intl.act(G, ids[1], 'visit');
    var t3={stab:avgTrust('stab'),dev:avgTrust('dev')};
    var hl2 = P.hardline, logV = P.log[0];
    return {rSok:rS.ok, rSmsg:rS.msg, hl1:hl1, dStabS:t1.stab-t0.stab, dDevS:t1.dev-t0.dev, logS:logS,
      rVok:rV.ok, rVmsg:rV.msg, hl2:hl2, dStabV:t3.stab-t2.stab, dDevV:t3.dev-t2.dev, logV:logV, actsN:P.acts.length};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("G1 真实外交动作钩子：HX.intl.act 制裁→强硬话语权+4、稳定派信任升/发展派降；访问→强硬话语权-2、务实发展派信任升/稳定派降；均记入内外台账",
    !G.err && G.rSok && G.hl1 === 34 && G.dStabS > 0 && G.dDevS < 0 && G.logS && G.logS.k === "sanction" &&
    G.rVok && G.hl2 === 32 && G.dStabV < 0 && G.dDevV > 0 && G.logV && G.logV.k === "visit" && G.actsN >= 2, G);

  /* H. 年度结算 yearTick 与低压力无副作用 */
  const H = await page.eval(`(function(){try{
    var I = HX.intl.ensure(G), ids = Object.keys(I.c);
    ids.forEach(function(id){ var c=I.c[id]; c.sanctionBy=false; c.sanction=false; c.war=null; c.rel=55; });
    I.w.oil=100; I.w.food=100; I.w.fx=100; I.w.tension=30; I.w.shock='';
    // 先测低压力月结：不压预算、不转投
    G.local.petition=40; G.local.safety=50; G.local.economy=50; G.local.finance=50;
    G.extPol=null; var P=HX.extPol.ensure(G); P.polStab=55; P.squeeze=0;
    var B=HX.budgetMix.ensure(G); B.applied={edu:24,med:26,infra:22,sec:12,biz:16}; B.draft={edu:24,med:26,infra:22,sec:12,biz:16};
    G.factionLedger=[]; P.lastYm=0;
    var low = HX.extPol.tickMonth(G);
    var lowOk = low.press < 35 && P.squeeze === 0 && G.factionLedger.length === 0 && B.applied.biz === 16 && B.applied.infra === 22 && Math.abs(P.polStab - 55) <= 4;
    // 高压年度
    var byGdp = ids.slice().sort(function(a,b){ return (I.c[b].gdp||0)-(I.c[a].gdp||0); });
    I.c[byGdp[0]].war = {status:'ongoing', startYear:G.year-1, score:12, on:true};
    for(var i=1;i<=6;i++){ I.c[byGdp[i]].sanctionBy = true; }
    I.w.oil=155; I.w.food=148; I.w.tension=85; I.w.shock='能源危机';
    P.lastYear = 0; G.stats.trust=50; G.local.finance=50;
    var reps=[]; var r1 = HX.extPol.yearTick(G, reps);
    var r2 = HX.extPol.yearTick(G, reps);
    return {lowOk:lowOk, lowPress:low.press, lowSq:P.squeeze, r1ok:!!r1, line:r1&&r1.line, repsN:reps.length, r2:r2, log0:P.log[0], trust:G.stats.trust, fin:G.local.finance, moved:r1&&r1.movedNpc};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("H1 低压力月份无副作用：不压预算、不转投、稳定度平稳",
    !H.err && H.lowOk, H);
  ok("H2 高压年度结算：报告含外局压政局/交战/全面制裁/依附危机/稳定度/预算挤压，编年与日志落盘，全面制裁拖累高层信任与财政，同年重复调用幂等",
    !H.err && H.r1ok && /外局压政局/.test(H.line || "") && /交战/.test(H.line || "") && /全面制裁/.test(H.line || "") && /依附危机/.test(H.line || "") &&
    H.repsN === 1 && H.r2 === null && H.log0 && H.log0.k === "year" && H.trust < 50 && H.fin < 50, H);

  /* I. UI：派系格局屏入口卡片、国际屏速览、弹层内容与按钮交互 */
  await page.eval("(function(){try{closeScreen();G.screen='factions';render();return true;}catch(e){return false;}})()");
  await page.waitFor("document.querySelector('#hxExtPolCard') || document.body.innerText.indexOf('外部冲击与国内政局')>=0");
  const I1 = await page.eval(`(function(){try{
    var card = document.getElementById('hxExtPolCard');
    var app = document.getElementById('app');
    var inFac = !!card && /外部冲击与国内政局/.test(card.innerText) && /压力/.test(card.innerText) && /对外路线/.test(card.innerText);
    var opened = HX.extPol.openDom();
    var ov = document.getElementById('hxExtPolOv');
    var txt = ov ? ov.innerText : '';
    var hasParts = /一、外部三项来源/.test(txt) && /二、对外路线/.test(txt) && /三、五派力量对比/.test(txt) && /四、发展派预算受挤压/.test(txt) && /五、本国政局稳定度/.test(txt) && /六、近期内外联动记录/.test(txt);
    var btns = ov ? ov.querySelectorAll('button[onclick*="actDom"]').length : 0;
    var pressTxt = (txt.match(/压力\\s*(\\d+)\\s*\\/\\s*100/) || [])[1];
    var polTxt = (txt.match(/政局稳定度\\s*(\\d+)/) || [])[1];
    // 按钮交互：走 actDom 切到 hard（若冷却中则至少验证返回对象结构）
    G.energy = 100; G.extPol.routeCool = 0; G.extPol.route = ''; 
    var act = HX.extPol.actDom('route','hard');
    var after = document.getElementById('hxExtPolOv');
    var changed = after && /强硬反制（当前）/.test(after.innerText);
    var closed = HX.extPol.closeDom() && !document.getElementById('hxExtPolOv');
    // 国际屏速览
    G.screen='intl'; render();
    var bar = document.getElementById('hxExtPolBar');
    var inIntl = !!bar && /外部冲击/.test(bar.innerText) && /政局稳定度/.test(bar.innerText);
    // 会议界面源码钩子
    var meetHook = meetingHtml.toString().indexOf('HX.extPol.openDom') >= 0;
    return {inFac:inFac, opened:opened, hasParts:hasParts, btns:btns, pressTxt:pressTxt, polTxt:polTxt, actOk:act.ok, changed:changed, closed:closed, inIntl:inIntl, meetHook:meetHook};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("I1 派系格局屏渲染出「外部冲击与国内政局」入口卡（含压力/对外路线）；弹层六节齐全、三枚路线按钮、关闭按钮可用",
    !I1.err && I1.inFac && I1.opened && I1.hasParts && I1.btns === 3 && I1.pressTxt !== undefined && I1.polTxt !== undefined && I1.closed, I1);
  ok("I2 弹层路线按钮交互生效（actDom 切换 hard 后刷新显示当前路线）；国际屏顶部渲染速览条；会议界面已挂入口",
    !I1.err && I1.actOk && I1.changed && I1.inIntl && I1.meetHook, I1);

  /* J. 确定性与存读档 */
  const J = await page.eval(`(function(){try{
    var P = HX.extPol.ensure(G);
    var extA = JSON.stringify(HX.extPol.readExt(G));
    var scA = JSON.stringify(HX.extPol.shockScores(G, HX.extPol.readExt(G), P));
    var extB = JSON.stringify(HX.extPol.readExt(G));
    var scB = JSON.stringify(HX.extPol.shockScores(G, HX.extPol.readExt(G), P));
    // factionMoves 确定性：同状态重复两次得到同一批人
    var snap = {}; G.world.npcs.forEach(function(n){ if(n) snap[n.id] = n.faction; });
    function restore(){ G.world.npcs.forEach(function(n){ if(n && snap[n.id]!==undefined) n.faction = snap[n.id]; }); }
    G.factionLedger=[]; P.press=80; restore();
    var m1 = HX.extPol.factionMoves(G, 80, P, {hard:0,dove:0,autarky:0}).map(function(x){return x.id;}).join(',');
    restore(); G.factionLedger=[];
    var m2 = HX.extPol.factionMoves(G, 80, P, {hard:0,dove:0,autarky:0}).map(function(x){return x.id;}).join(',');
    restore();
    // 存读档：JSON 往返保留全部字段
    P.route='dove'; P.polStab=41.5; P.squeeze=7.2; P.stabHist=[{y:G.year,m:1,s:50,p:40,hl:30,sq:1}]; P.log=[{y:G.year,m:1,k:'route:dove',text:'x'}];
    var saved = JSON.stringify(G.extPol);
    G.extPol = null; HX.extPol.ensure(G);
    var fresh = {route:G.extPol.route, hist:G.extPol.stabHist.length, log:G.extPol.log.length, sq:G.extPol.squeeze};
    G.extPol = JSON.parse(saved); var P2 = HX.extPol.ensure(G);
    var back = {route:P2.route, polStab:P2.polStab, sq:P2.squeeze, hist:P2.stabHist.length, log:P2.log.length};
    // 旧档缺 extPol 字段也能 ensure
    G.extPol = undefined; var P3 = HX.extPol.ensure(G);
    return {sameExt:extA===extB, sameSc:scA===scB, m1:m1, m2:m2, detOk:m1===m2 && m1.length>0, fresh:fresh, back:back, oldOk:!!P3 && P3.v===1};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("J1 纯函数读值与派系转投抽样均确定性（同状态两次结果逐字相同）",
    !J.err && J.sameExt && J.sameSc && J.detOk, J);
  ok("J2 存读档与旧档兼容：JSON 往返完整保留路线/稳定度/挤压/历史/日志，缺字段或 null 可 ensure 重建",
    !J.err && J.fresh.route === '' && J.fresh.hist === 0 && J.back.route === "dove" && J.back.polStab === 41.5 && J.back.sq === 7.2 && J.back.hist === 1 && J.back.log === 1 && J.oldOk, J);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
  if (fail > 0) process.exitCode = 1;
}
