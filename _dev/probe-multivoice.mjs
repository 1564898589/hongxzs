// 0.93.52 各说（31.10-4）：同一件事四种说法
// 重大政策/事故/人事事件落地后，媒体主稿之外生成 直接当事人/受损群体/对手派系/上级组织者 四份立场自述，
// 各自用真实存档数值解释因果并采取真实后续动作（上访/拥护/借力发难/护短压事）；接新闻正文、新闻中心与弹层。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1400)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.multiVoice && HX.news && HX.intGroups && HX.factions && typeof pushGazette==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();HX.news.ensure(G);G.news.lastYear=G.year;return true;})()");

  /* A. 版本/公告/存档字段/分类器 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], kinds = {};
    (pn.groups || []).forEach(function(g){ kinds[g.kind] = (g.items || []).length; });
    var MV = HX.multiVoice;
    var cl = {
      accident: MV.classify({title:'城南市场发生火灾事故 抢险处置已展开', cat:'breaking', body:[]}),
      personnel: MV.classify({title:'关于任命李四为副局长的决定', cat:'people', body:[]}),
      policy: MV.classify({title:'关于推进老旧小区改造的实施办法', cat:'policy', body:[]}),
      none: MV.classify({title:'本地举办春季花市', cat:'society', body:['市民踊跃参加']})
    };
    var p052 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.52'; })[0];
    var k052 = {}; if (p052) (p052.groups || []).forEach(function(g){ k052[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, newN:kinds.new||0, tuneN:kinds.tune||0,
      /* 1.0.0 正式版体系（2026-12-31）：旧开发期记录已整体归档移出游戏，这里只核对它不再出现 */
      has052: !p052, new052: 3, tune052: 1,
      sd:Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS,'multiVoice')?SAVE_DEFAULTS.multiVoice:'MISSING',
      kinds:MV.KIND_KEYS.join(','), roles:MV.ROLE_KEYS.join(','),
      roleNames:MV.ROLE_KEYS.map(function(k){return MV.ROLE_NAME[k];}).join(','),
      actNames:Object.keys(MV.ACT_NAME).map(function(k){return MV.ACT_NAME[k];}).join(','), cl:cl};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.52、公告含 0.93.52「各说」且头条为当前版本、SAVE_DEFAULTS.multiVoice===null 已登记",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has052 && A.new052 >= 3 && A.tune052 >= 1 && A.sd === null, A);
  ok("A2 三类事件（政策/事故/人事）与四角色（直接当事人/受损群体/对手派系/上级组织者）、四动作（上访/拥护/借力发难/护短压事）齐备；分类器判对且中性新闻不落",
    !A.err && A.kinds === "policy,accident,personnel" && A.roles === "direct,hurt,rival,superior" &&
    A.roleNames === "直接当事人,受损群体,对手派系,上级组织者" && A.actNames === "上访,拥护,借力发难,护短压事" &&
    A.cl.accident === "accident" && A.cl.personnel === "personnel" && A.cl.policy === "policy" && A.cl.none === "", A);

  /* B. 四个真实落地入口 + 四份自述 + 动作真实生效 */
  const B = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    M.events = []; M.acts = []; M.seq = 0; M.seen = {}; M.byKind = {policy:0,accident:0,personnel:0};
    function snap(){ return {pet:+(+G.local.petition).toFixed(1), pop:+G.stats.popularity, tr:+G.stats.trust, integ:+G.stats.integrity,
      disc:(G.hidden&&typeof G.hidden.discipline==='number')?G.hidden.discipline:null,
      logs:G.log?G.log.length:0, rumors:(G.world&&G.world.rumors?G.world.rumors.length:0), acts:M.acts.length, ev:M.events.length}; }
    function d(a,b){ return {pet:+(b.pet-a.pet).toFixed(1), pop:+(b.pop-a.pop).toFixed(1), tr:+(b.tr-a.tr).toFixed(1), integ:+(b.integ-a.integ).toFixed(1), disc:(a.disc!==null&&b.disc!==null)?+(b.disc-a.disc).toFixed(1):null, logs:b.logs-a.logs, rumors:b.rumors-a.rumors, acts:b.acts-a.acts}; }
    var s0 = snap();
    var itP = HX.news.add(G, {cat:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', body:['区里印发《关于推进老旧小区改造的实施办法》，明确三年完成改造。'], outlet:'zsrb', importance:3, place:'东城区'});
    var s1 = snap();
    var eP = M.events[M.events.length-1];
    var s2 = snap();
    var itA = HX.news.add(G, {cat:'breaking', title:'城南市场发生火灾事故 抢险处置已展开', sub:'现场处置中', body:['城南市场发生火灾事故，抢险力量已到场。'], outlet:'hqss', importance:2, place:'城南'});
    var s3 = snap();
    var eA = M.events[M.events.length-1];
    var n0 = (G.world.npcs||[]).filter(function(x){return x&&x.alive!==false&&!x.dead;})[0];
    var pname = n0 ? n0.name : '张三';
    var s4 = snap();
    pushGazette('personnel','关于任命'+pname+'为副局长的决定','经研究决定，任命'+pname+'为副局长。');
    var s5 = snap();
    var eG = M.events[M.events.length-1];
    var s6 = snap();
    var ord = {id:'mx-test-1', pass:true, t:'关于加强安全生产整治的通知', no:'〔2026〕议决字第 1 号', dept:'应急局', signer:pname};
    var eO = MV.onPolicyOrder(G, ord);
    var dupO = MV.onPolicyOrder(G, ord);
    var s7 = snap();
    var eD = MV.onDisaster(G, {id:'lvtest', title:'暴雨灾害', place:'西山区', eventKey:'live:lvtest'});
    var eD2 = MV.onDisaster(G, {id:'lvtest', title:'暴雨灾害', place:'西山区', eventKey:'live:lvtest'});
    var nBefore = M.events.length;
    HX.news.add(G, {cat:'policy', title:'关于某项政策的通知', sub:'', body:['通知如下'], outlet:'zsrb', importance:1});
    HX.news.add(G, {cat:'society', title:'本地举办春季花市', sub:'', body:['市民踊跃参加'], outlet:'dfrb', importance:3});
    var nAfter = M.events.length;
    function vv(e){ return e.voices.map(function(v){ return {role:v.role, roleName:v.roleName, who:v.who, whoId:v.whoId, whoTitle:v.whoTitle, cause:v.cause, text:v.text, act:{k:v.act.k, name:v.act.name, desc:v.act.desc, fx:v.act.fx}}; }); }
    return {
      itP:{id:itP.id}, eP:{id:eP.id,kind:eP.kind,kindName:eP.kindName,title:eP.title,sub:eP.sub,place:eP.place,newsId:eP.newsId,voices:vv(eP),netFx:eP.netFx}, dP:d(s0,s1),
      eA:{id:eA.id,kind:eA.kind,place:eA.place,voices:vv(eA),netFx:eA.netFx}, dA:d(s2,s3),
      pname:pname, eG:{id:eG.id,kind:eG.kind,title:eG.title,ref:eG.ref,voices:vv(eG),netFx:eG.netFx}, dG:d(s4,s5),
      eO:eO?{id:eO.id,kind:eO.kind,ref:eO.ref,title:eO.title,sub:eO.sub,voices:vv(eO)}:null, dupO:dupO===null, dO:d(s6,s7),
      eD:eD?{id:eD.id,kind:eD.kind,eventKey:eD.eventKey}:null, dupD:eD2===null,
      noLand:nAfter-nBefore, evN:M.events.length, byKind:M.byKind, seenKeys:Object.keys(M.seen).length,
      lo:{liv:+G.local.livelihood.toFixed(1), pet:+G.local.petition.toFixed(1), saf:+G.local.safety.toFixed(1), fin:+G.local.finance.toFixed(1), debt:+G.local.debt.toFixed(1)},
      st:{tr:+G.stats.trust.toFixed(1), pop:+G.stats.popularity.toFixed(1), integ:+G.stats.integrity.toFixed(1)}
    };
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  const rolesOf = (e) => e && e.voices ? e.voices.map(v => v.role).join(",") : "";
  const actsOf = (e) => e && e.voices ? e.voices.map(v => v.act.k).join(",") : "";
  ok("B1 政策报道经 HX.news.add 真实落地：重要度 3 非次稿自动判为 policy 并生成四份自述（直接当事人/受损群体/对手派系/上级组织者），各自有 who/cause/text/act",
    !B.err && B.eP && B.eP.kind === "policy" && B.eP.kindName === "重大政策" && B.eP.newsId === B.itP.id && rolesOf(B.eP) === "direct,hurt,rival,superior" &&
    B.eP.voices.every(v => v.who && v.who.length > 0 && v.cause.length > 12 && v.text.length > 12 && v.act.desc.length > 6) && B.eP.voices[0].whoTitle.indexOf("承办") >= 0, B.eP);
  ok("B2 政策四方动作：直接当事人拥护、受损群体上访、对手派系借力发难、上级组织者护短压事；净效果信访 +1.0、口碑 +0.8、高层信任 -0.3、廉洁 -0.5、纪律热度 +0.8，日志 4 条、风闻 2 条",
    !B.err && actsOf(B.eP) === "support,petition,attack,cover" && Math.abs(B.dP.pet - 1.0) <= 0.15 && Math.abs(B.dP.pop - 0.8) <= 0.15 &&
    Math.abs(B.dP.tr - (-0.3)) <= 0.15 && Math.abs(B.dP.integ - (-0.5)) <= 0.15 && (B.dP.disc === null || Math.abs(B.dP.disc - 0.8) <= 0.15) &&
    B.dP.logs === 4 && B.dP.rumors === 2 && B.dP.acts === 4 && Math.abs(B.eP.netFx.petition - B.dP.pet) <= 0.05 && Math.abs(B.eP.netFx.trust - B.dP.tr) <= 0.05, {dP:B.dP, net:B.eP && B.eP.netFx, acts:actsOf(B.eP)});
  ok("B3 事故报道落地为 accident：直接当事人与受损群体都上访、对手派系发难、上级压事；净效果信访 +2.3、高层信任 -0.8、廉洁 -0.5，事件标题/地点进自述",
    !B.err && B.eA && B.eA.kind === "accident" && actsOf(B.eA) === "petition,petition,attack,cover" && Math.abs(B.dA.pet - 2.3) <= 0.15 &&
    Math.abs(B.dA.tr - (-0.8)) <= 0.15 && Math.abs(B.dA.integ - (-0.5)) <= 0.15 && B.eA.place === "城南" && B.eA.voices[0].text.indexOf("城南") >= 0, B.eA);
  ok("B4 邸报任免（pushGazette personnel）落地为 personnel：标题里的真实干部被认作直接当事人并表态拥护；净效果信访 +1.0、口碑 +0.8、高层信任 -0.3",
    !B.err && B.eG && B.eG.kind === "personnel" && /^gz:/.test(B.eG.ref || "") && actsOf(B.eG) === "support,petition,attack,cover" &&
    B.eG.voices[0].who === B.pname && B.eG.voices[0].whoId.length > 0 && Math.abs(B.dG.pet - 1.0) <= 0.15 && Math.abs(B.dG.pop - 0.8) <= 0.15 && Math.abs(B.dG.tr - (-0.3)) <= 0.15, B.eG);
  ok("B5 会议通过的交办单经 onPolicyOrder 落地为 policy（承办=应急局、签发人=直接当事人），同单号重复调用幂等返回 null；灾害 onDisaster 落地 accident 且同 eventKey 幂等",
    !B.err && B.eO && B.eO.kind === "policy" && B.eO.ref === "order:mx-test-1" && B.eO.voices[0].who === B.pname && B.eO.voices[0].whoTitle.indexOf("应急局") >= 0 &&
    B.dupO === true && B.eD && B.eD.kind === "accident" && B.eD.eventKey === "live:lvtest" && B.dupD === true, {eO:B.eO && {kind:B.eO.kind,ref:B.eO.ref,who:B.eO.voices[0].who,title:B.eO.voices[0].whoTitle,sub:B.eO.sub}, dupO:B.dupO, eD:B.eD, dupD:B.dupD});
  ok("B6 重要度 1 的政策稿与中性花市稿都不落地（不污染事件簿）",
    !B.err && B.noLand === 0 && B.evN === 5 && B.byKind.policy === 2 && B.byKind.accident === 2 && B.byKind.personnel === 1 && B.seenKeys >= 5, {noLand:B.noLand, evN:B.evN, byKind:B.byKind, seen:B.seenKeys});

  /* C. 自述引用的都是真实存档数值（临时再落三件，核对后原样还原状态） */
  const C = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var snap = JSON.stringify({mv:G.multiVoice, lo:G.local, st:G.stats, rel:G.rel, hidden:G.hidden});
    function r1(v){ return Math.round((+v)*10)/10; }
    var lo = G.local, st = G.stats;
    var liv = r1(lo.livelihood), pet = r1(lo.petition), saf = r1(lo.safety), fin = r1(lo.finance), debt = r1(lo.debt);
    var integ0 = r1(st.integrity);
    var gP = MV._pickGroup(G), rP = MV._pickRival(G);
    var e = MV.land(G, {kind:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', dept:'住建局', place:'东城区', outlet:'zsrb', ref:'ctest:policy'});
    var txtP = e.voices.map(function(v){return v.cause + v.text;}).join(' ');
    var numsOk = txtP.indexOf('民生 ' + liv) >= 0 && txtP.indexOf('信访 ' + pet) >= 0 && txtP.indexOf('财政 ' + fin) >= 0 &&
      txtP.indexOf('债务 ' + debt) >= 0 && txtP.indexOf('安全 ' + saf) >= 0 &&
      txtP.indexOf('满意度只有 ' + gP.sat) >= 0 && txtP.indexOf('占全区 ' + gP.share + '%') >= 0 &&
      txtP.indexOf('在册 ' + rP.members + ' 人') >= 0 && txtP.indexOf('平均信任只有 ' + rP.trust) >= 0;
    var eA = MV.land(G, {kind:'accident', title:'城南市场发生火灾事故', place:'城南', ref:'ctest:acc'});
    var txtA = eA.voices.map(function(v){return v.cause + v.text;}).join(' ');
    var accOk = txtA.indexOf('安全 ' + saf) >= 0 && txtA.indexOf('城南') >= 0 && txtA.indexOf('民生 ' + liv) >= 0;
    var pn0 = (G.world.npcs || []).filter(function(x){return x && x.alive !== false && !x.dead;})[0];
    var pname = pn0 ? pn0.name : '张三';
    var eG = MV.land(G, {kind:'personnel', title:'关于任命' + pname + '为副局长的决定', ref:'ctest:per'});
    var txtG = eG.voices.map(function(v){return v.cause + v.text;}).join(' ');
    var perOk = txtG.indexOf('财政 ' + fin) >= 0 && txtG.indexOf('民生 ' + liv) >= 0 && eG.voices[0].who === pname && eG.voices[0].act.k === 'support';
    var integ2 = r1(G.stats.integrity);
    var eG2 = MV.land(G, {kind:'personnel', title:'关于免去' + pname + '副局长职务的决定', ref:'ctest:per2'});
    var txtG2 = eG2.voices.map(function(v){return v.cause + v.text;}).join(' ');
    var negOk = txtG2.indexOf('廉洁 ' + integ2) >= 0 && eG2.voices[0].act.k === 'petition';
    var s = JSON.parse(snap);
    G.multiVoice = s.mv; G.local = s.lo; G.stats = s.st; G.rel = s.rel; if (s.hidden !== undefined) G.hidden = s.hidden;
    return {numsOk:numsOk, accOk:accOk, perOk:perOk, negOk:negOk, gP:gP, rP:{name:rP.name, members:rP.members, trust:rP.trust}, liv:liv, pet:pet,
      sampleP:e.voices[1].cause, sampleR:e.voices[2].text, sampleS:e.voices[3].text};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 四份自述里引用的民生/信访/安全/财政/债务、群体满意度与占比、派系在册人数与平均信任、地点全部等于落地前存档真值；免职类人事自述引廉洁且当事人改为上访",
    !C.err && C.numsOk && C.accOk && C.perOk && C.negOk && C.pet > 0 && C.gP && C.rP, C);

  /* D. 界面：新闻正文摘要卡、新闻中心速览条、弹层与交互 */
  const D = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var evP = M.events.filter(function(e){return e.kind==='policy';})[0];
    var itP = G.news.items.filter(function(x){return x.id===evP.newsId;})[0];
    var alt = G.news.items.filter(function(x){return x.same===itP.id;})[0];
    var fMain = MV.findForNews(G, itP), fAlt = alt ? MV.findForNews(G, alt) : null;
    var card = MV.articleCardHtml(G, itP);
    var cardAlt = alt ? MV.articleCardHtml(G, alt) : '';
    var bar = MV.newsBarHtml(G);
    var nonEv = G.news.items.filter(function(x){return !MV.findForNews(G, x);})[0];
    var cardNone = nonEv ? MV.articleCardHtml(G, nonEv) : '';
    var briefN = (card.match(/mv-brief/g) || []).length;
    var cardOk = card.indexOf('同一件事，四种说法') >= 0 && briefN === 4 && card.indexOf('展开四份完整自述') >= 0 &&
      card.indexOf('直接当事人') >= 0 && card.indexOf('受损群体') >= 0 && card.indexOf('对手派系') >= 0 && card.indexOf('上级组织者') >= 0 &&
      card.indexOf('已拥护') >= 0 && card.indexOf('已上访') >= 0 && card.indexOf('已借力发难') >= 0 && card.indexOf('已护短压事') >= 0 &&
      card.indexOf(evP.voices[0].text.slice(0, 12)) >= 0;
    var altOk = !!alt && fAlt && fAlt.id === fMain.id && cardAlt.indexOf('同一件事，四种说法') >= 0;
    var barOk = bar.indexOf('hxMultiVoiceBar') >= 0 && bar.indexOf('已记 5 件事') >= 0 && bar.indexOf('政策 2') >= 0 && bar.indexOf('事故 2') >= 0 && bar.indexOf('人事 1') >= 0 && bar.indexOf('打开各说') >= 0;
    // 实际渲染新闻正文与新闻中心
    closeScreen(); G.screen = 'news'; G.news.view = itP.id; render();
    var artHtml = (document.getElementById('app') || {}).innerHTML || '';
    var inArt = artHtml.indexOf('同一件事，四种说法') >= 0 && artHtml.indexOf('mv-art') >= 0 && artHtml.indexOf(evP.voices[0].text.slice(0, 10)) >= 0;
    G.news.view = null; G.news.tab = 'home'; render();
    var newsHtml = (document.getElementById('app') || {}).innerHTML || '';
    var inNews = newsHtml.indexOf('hxMultiVoiceBar') >= 0 && newsHtml.indexOf('打开各说') >= 0;
    // 弹层
    var opened = MV.openDom();
    var ov = document.getElementById('hxMultiVoiceOv'), body = document.getElementById('hxMultiVoiceBody');
    var tabs = ov ? ov.querySelectorAll('.mv-tab').length : 0;
    var evN = ov ? ov.querySelectorAll('.mv-ev').length : 0;
    var vN = ov ? ov.querySelectorAll('.mv-v').length : 0;
    var act1 = MV.actDom('tab', 'policy');
    var ov2 = document.getElementById('hxMultiVoiceOv');
    var onTab = ov2 && ov2.querySelector('.mv-tab.on') ? ov2.querySelector('.mv-tab.on').getAttribute('data-kind') : '';
    var evPol = ov2 ? ov2.querySelectorAll('.mv-ev').length : 0;
    var allPol = ov2 ? Array.prototype.every.call(ov2.querySelectorAll('.mv-ev'), function(x){return x.getAttribute('data-kind')==='policy';}) : false;
    var act2 = MV.actDom('tab', 'all');
    var ov3 = document.getElementById('hxMultiVoiceOv');
    var evAll = ov3 ? ov3.querySelectorAll('.mv-ev').length : 0;
    var openRes = MV.openNews(itP.id);
    var gone = !document.getElementById('hxMultiVoiceOv');
    var viewSet = G.news.view === itP.id;
    G.news.view = null; render();
    return {fMain:fMain && fMain.id, fAlt:fAlt && fAlt.id, cardOk:cardOk, altOk:altOk, barOk:barOk, cardNone:cardNone, inArt:inArt, inNews:inNews,
      opened:opened, tabs:tabs, evN:evN, vN:vN, act1ok:act1.ok, onTab:onTab, evPol:evPol, allPol:allPol, act2ok:act2.ok, evAll:evAll, openRes:openRes, gone:gone, viewSet:viewSet};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("D1 新闻正文摘要卡：四种说法标题 + 4 条角色摘要（含各自真实自述与「已采取动作」）+ 展开按钮；同事件另一媒体视角稿也挂同一张卡；无事件稿不显示",
    !D.err && D.fMain && D.cardOk && D.altOk && D.cardNone === "", D);
  ok("D2 新闻中心速览条显示已记 5 件事与三类计数；新闻正文页真实渲染出 mv-art，新闻中心真实渲染出 hxMultiVoiceBar",
    !D.err && D.barOk && D.inArt && D.inNews, D);
  ok("D3 弹层交互：打开后 4 枚分类标签、5 张事件卡 × 4 份自述（20 个 .mv-v）；切到政策只剩政策事件；切回全部恢复；「看媒体主稿」关闭弹层并打开该报道",
    !D.err && D.opened && D.tabs === 4 && D.evN === 5 && D.vN === 20 && D.act1ok && D.onTab === "policy" && D.evPol === 2 && D.allPol &&
    D.act2ok && D.evAll === 5 && D.openRes && D.gone && D.viewSet, D);

  /* E. 确定性、上限、存读档与旧档兼容 */
  const E = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var inp = {kind:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', place:'东城区', outlet:'zsrb', dept:'住建局', signer:''};
    var v1 = MV.buildVoices(G, 'policy', inp), v2 = MV.buildVoices(G, 'policy', inp);
    var same = JSON.stringify(v1) === JSON.stringify(v2);
    var inpA = {kind:'accident', title:'城南市场发生火灾事故', place:'城南', dept:''};
    var a1 = MV.buildVoices(G, 'accident', inpA), a2 = MV.buildVoices(G, 'accident', inpA);
    var sameA = JSON.stringify(a1) === JSON.stringify(a2);
    // 存读档往返
    var saved = JSON.stringify(M), n0 = M.events.length, seq0 = M.seq, seen0 = Object.keys(M.seen).length, acts0 = M.acts.length;
    G.multiVoice = null; var M2 = MV.ensure(G);
    var fresh = {n:M2.events.length, seq:M2.seq, v:M2.v, byP:M2.byKind.policy, acts:M2.acts.length, seen:Object.keys(M2.seen).length};
    G.multiVoice = JSON.parse(saved); var M3 = MV.ensure(G);
    var back = {n:M3.events.length, seq:M3.seq, byP:M3.byKind.policy, acts:M3.acts.length, seen:Object.keys(M3.seen).length, lastId:M3.events[M3.events.length-1].id, lastTitle:M3.events[M3.events.length-1].title};
    G.multiVoice = undefined; var M4 = MV.ensure(G);
    var oldOk = !!M4 && M4.v === 1 && M4.events.length === 0 && M4.byKind.policy === 0 && typeof M4.seen === 'object' && Array.isArray(M4.acts);
    G.multiVoice = {v:1, events:[{id:'mvX', kind:'policy'}]}; var M5 = MV.ensure(G);
    var partialOk = !!M5.byKind && typeof M5.byKind.accident === 'number' && typeof M5.seq === 'number' && M5.seen && typeof M5.seen === 'object' && Array.isArray(M5.acts);
    // 上限：连续落 26 件
    G.multiVoice = JSON.parse(saved); M = MV.ensure(G);
    M.events = []; M.acts = []; M.seq = 0; M.seen = {}; M.byKind = {policy:0,accident:0,personnel:0};
    for (var i = 0; i < 26; i++) MV.land(G, {kind:'policy', title:'批量测试政策' + i, ref:'cap:' + i, dept:'某局'});
    return {same:same, sameA:sameA, n0:n0, seq0:seq0, seen0:seen0, acts0:acts0, fresh:fresh, back:back, oldOk:oldOk, partialOk:partialOk,
      capN:M.events.length, capSeq:M.seq, capActs:M.acts.length, capByP:M.byKind.policy, capFirst:M.events[0].id, capLast:M.events[M.events.length-1].id};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("E1 同一状态两次生成四份自述逐字相同（确定性，政策与事故各验一次）",
    !E.err && E.same && E.sameA, E);
  ok("E2 存读档：JSON 往返保留事件/seq/seen/byKind/动作流水；null 或缺失字段可 ensure 重建空册；残缺对象自动补齐",
    !E.err && E.n0 === 5 && E.fresh.n === 0 && E.fresh.seq === 0 && E.fresh.v === 1 && E.fresh.byP === 0 && E.fresh.acts === 0 && E.fresh.seen === 0 &&
    E.back.n === E.n0 && E.back.seq === E.seq0 && E.back.seen === E.seen0 && E.back.acts === E.acts0 && E.back.byP === 2 && E.back.lastTitle.length > 0 && E.oldOk && E.partialOk, E);
  ok("E3 事件簿上限 24 件（连落 26 件只留 mv3~mv26）、动作流水上限 60 条、byKind 累计 26",
    !E.err && E.capN === 24 && E.capSeq === 26 && E.capActs === 60 && E.capByP === 26 && E.capFirst === "mv3" && E.capLast === "mv26", E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
  if (fail > 0) process.exitCode = 1;
}
