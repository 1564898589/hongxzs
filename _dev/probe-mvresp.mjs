// 0.93.54 回声：各说四份自述落地后，玩家就这件事处置一次（照单处置/交办核查/冷处理），
// 真实改动精力/信访/信任/口碑/廉洁/纪律热度，并生成两段按处置后真值开口的角色回声。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.multiVoice && HX.news && typeof pushGazette==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();HX.news.ensure(G);G.news.lastYear=G.year;return true;})()");

  /* A. 版本 / 公告 / 导出 / 处置表 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], kinds = {};
    (pn.groups || []).forEach(function(g){ kinds[g.kind] = (g.items || []).length; });
    var MV = HX.multiVoice;
    var R = {};
    MV.RESP_KEYS.forEach(function(k){ R[k] = { n: MV.RESP[k].n, cost: MV.RESP[k].cost, d: (MV.RESP[k].d || '').length }; });
    var p054 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.54'; })[0];
    var k054 = {}; if (p054) (p054.groups || []).forEach(function(g){ k054[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has054: !!p054 && p054.name === '回声', new054: k054.new || 0, tune054: k054.tune || 0,
      keys:MV.RESP_KEYS.join(','), R:R,
      hasRespond: typeof MV.respond === 'function', hasRespHtml: typeof MV.respHtml === 'function', hasBrief: typeof MV.respBriefHtml === 'function',
      sd: Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, 'multiVoice') ? SAVE_DEFAULTS.multiVoice : 'MISSING'};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.54、公告含 0.93.54「回声」且头条为当前版本、三处置键与导出函数齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has054 && A.new054 >= 2 && A.tune054 >= 1 &&
    A.keys === "handle,check,hush" && A.hasRespond && A.hasRespHtml && A.hasBrief && A.sd === null, A);
  ok("A2 三处置名称/精力成本正确（照单处置 2 / 交办核查 1 / 冷处理 0），各有说明",
    !A.err && A.R && A.R.handle && A.R.handle.n === "照单处置" && A.R.handle.cost === 2 &&
    A.R.check && A.R.check.n === "交办核查" && A.R.check.cost === 1 &&
    A.R.hush && A.R.hush.n === "冷处理" && A.R.hush.cost === 0 &&
    A.R.handle.d > 8 && A.R.check.d > 8 && A.R.hush.d > 8, A);

  /* B. 三种处置真实改数 + 回声按处置后真值开口 + 限制 */
  const B = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    M.events = []; M.acts = []; M.seq = 0; M.seen = {}; M.byKind = {policy:0, accident:0, personnel:0};
    function r1(v){ return Math.round(v*10)/10; }
    function snap(){ return {en:r1(+G.energy), pet:r1(+G.local.petition), tr:r1(+G.stats.trust), pop:r1(+G.stats.popularity), integ:r1(+G.stats.integrity),
      disc: r1(+((G.hidden && typeof G.hidden.discipline === 'number') ? G.hidden.discipline : 0)),
      logs:(G.log?G.log.length:0), rumors:(G.world && G.world.rumors ? G.world.rumors.length : 0), acts:M.acts.length}; }
    function d(a,b){ return {en:r1(b.en-a.en), pet:r1(b.pet-a.pet), tr:r1(b.tr-a.tr), pop:r1(b.pop-a.pop), integ:r1(b.integ-a.integ), disc:r1(b.disc-a.disc), logs:b.logs-a.logs, rumors:b.rumors-a.rumors, acts:b.acts-a.acts}; }
    function near(x, y){ return Math.abs(x - y) < 0.051; }
    if (typeof G.hidden.discipline !== 'number') G.hidden.discipline = 20;

    // 事件一：政策新闻 → 照单处置
    var it1 = HX.news.add(G, {cat:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', body:['区里印发《关于推进老旧小区改造的实施办法》。'], outlet:'zsrb', importance:3, place:'东城区'});
    var e1 = M.events[M.events.length-1];
    var s0 = snap();
    var res1 = MV.respond(G, e1.id, 'handle');
    var s1 = snap(), d1 = d(s0, s1);
    var afterPet1 = r1(+G.local.petition), afterPop1 = r1(+G.stats.popularity), afterTr1 = r1(+G.stats.trust);
    var echo1 = (e1.resp && e1.resp.echo) || [];

    // 事件二：事故新闻 → 精力不足时拒绝照单处置，交办核查通过
    var it2 = HX.news.add(G, {cat:'breaking', title:'城南市场发生火灾事故 抢险处置已展开', sub:'现场处置中', body:['城南市场发生火灾事故。'], outlet:'hqss', importance:2, place:'城南'});
    var e2 = M.events[M.events.length-1];
    var enKeep = G.energy; G.energy = 1;
    var res2low = MV.respond(G, e2.id, 'handle');
    var s2a = snap();
    var res2 = MV.respond(G, e2.id, 'check');
    var s2b = snap(), d2 = d(s2a, s2b);
    G.energy = enKeep - 1;
    var echo2 = (e2.resp && e2.resp.echo) || [];
    var afterDis2 = r1(+G.hidden.discipline), afterInteg2 = r1(+G.stats.integrity), afterPet2 = r1(+G.local.petition);

    // 事件三：邸报任免 → 冷处理（不费精力）
    var n0 = (G.world.npcs || []).filter(function(x){ return x && x.alive !== false && !x.dead; })[0];
    var pname = n0 ? n0.name : '张三';
    pushGazette('personnel', '关于任命' + pname + '为副局长的决定', '经研究决定，任命' + pname + '为副局长。');
    var e3 = M.events[M.events.length-1];
    var s3a = snap();
    var res3 = MV.respond(G, e3.id, 'hush');
    var s3b = snap(), d3 = d(s3a, s3b);
    var echo3 = (e3.resp && e3.resp.echo) || [];
    var afterPet3 = r1(+G.local.petition);

    // 重复处置 / 未知处置 / 不存在事件
    var resDup = MV.respond(G, e1.id, 'check');
    var resBad = MV.respond(G, e1.id, 'nope');
    var resNo = MV.respond(G, 'mv_none', 'hush');
    return {res1:res1.ok, d1:d1, resp1:e1.resp && {k:e1.resp.k, n:e1.resp.name, ay:e1.resp.ay, m:e1.resp.m, fx:e1.resp.fx},
      echo1:echo1, afterPet1:afterPet1, afterPop1:afterPop1, afterTr1:afterTr1,
      res2low:{ok:res2low.ok, err:res2low.err}, res2:res2.ok, d2:d2, echo2:echo2, afterDis2:afterDis2, afterInteg2:afterInteg2, afterPet2:afterPet2,
      res3:res3.ok, d3:d3, echo3:echo3, afterPet3:afterPet3, resp3k:e3.resp && e3.resp.k,
      resDup:{ok:resDup.ok, err:resDup.err}, resBad:{ok:resBad.ok, err:resBad.err}, resNo:{ok:resNo.ok, err:resNo.err},
      actTop: M.acts[0] && {role:M.acts[0].role, k:M.acts[0].k, name:M.acts[0].name, id:M.acts[0].id},
      actsHas: M.acts.filter(function(a){ return a && a.role === 'you'; }).map(function(a){ return a.k; }).join(','),
      eventsN: M.events.length};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 照单处置真实改数：精力 -2、信访 -1.6、信任 +0.6、口碑 +0.4、廉洁 +0.3；ev.resp 落盘且 acts 记 resp_handle",
    !B.err && B.res1 && B.d1 && Math.abs(B.d1.en + 2) < 0.051 && Math.abs(B.d1.pet + 1.6) < 0.051 && Math.abs(B.d1.tr - 0.6) < 0.051 &&
    Math.abs(B.d1.pop - 0.4) < 0.051 && Math.abs(B.d1.integ - 0.3) < 0.051 && B.d1.logs >= 1 && B.d1.rumors >= 1 && B.d1.acts === 1 &&
    B.resp1 && B.resp1.k === "handle" && B.resp1.n === "照单处置" && typeof B.resp1.ay === "number" &&
    B.actTop && B.actTop.role === "you" && B.actTop.k === "resp_hush" && B.actTop.name === "处置·冷处理" && B.actsHas.indexOf("resp_handle") >= 0 && B.actsHas.indexOf("resp_check") >= 0, B);
  ok("B2 照单处置回声两段按处置后真值开口：受损群体（信访压到 X / 口碑回到 Y）、上级组织者（信访降到 X / 信任 Z）",
    !B.err && B.echo1 && B.echo1.length === 2 && B.echo1[0].role === "hurt" && B.echo1[1].role === "superior" &&
    B.echo1[0].text.indexOf("信访压到 " + B.afterPet1) >= 0 && B.echo1[0].text.indexOf("口碑回到 " + B.afterPop1) >= 0 &&
    B.echo1[1].text.indexOf("信访确实降到 " + B.afterPet1) >= 0 && B.echo1[1].text.indexOf("信任 " + B.afterTr1) >= 0, B);
  ok("B3 精力不足 2 时照单处置被拒（err 含「精力不足」），交办核查（精力 1）通过：精力 -1、纪律热度 +1.0、廉洁 +0.5、信访 -0.5、信任 +0.2",
    !B.err && B.res2low && B.res2low.ok === false && /精力不足/.test(B.res2low.err || "") && B.res2 &&
    Math.abs(B.d2.en + 1) < 0.051 && Math.abs(B.d2.disc - 1.0) < 0.051 && Math.abs(B.d2.integ - 0.5) < 0.051 &&
    Math.abs(B.d2.pet + 0.5) < 0.051 && Math.abs(B.d2.tr - 0.2) < 0.051, B);
  ok("B4 交办核查回声：上级组织者（纪律热度升到 X / 廉洁 Y）、对手派系（信访 Z 倒真降了一点）",
    !B.err && B.echo2 && B.echo2.length === 2 && B.echo2[0].role === "superior" && B.echo2[1].role === "rival" &&
    B.echo2[0].text.indexOf("纪律热度升到 " + B.afterDis2) >= 0 && B.echo2[0].text.indexOf("廉洁 " + B.afterInteg2) >= 0 &&
    B.echo2[1].text.indexOf("信访 " + B.afterPet2) >= 0, B);
  ok("B5 冷处理不费精力：精力 ±0、信访 +0.5、信任 -0.4、口碑 -0.3、廉洁 -0.2；回声：受损群体（信访已经到 X）、对手派系（信访/口碑/信任）",
    !B.err && B.res3 && Math.abs(B.d3.en) < 0.001 && Math.abs(B.d3.pet - 0.5) < 0.051 && Math.abs(B.d3.tr + 0.4) < 0.051 &&
    Math.abs(B.d3.pop + 0.3) < 0.051 && Math.abs(B.d3.integ + 0.2) < 0.051 && B.resp3k === "hush" &&
    B.echo3 && B.echo3.length === 2 && B.echo3[0].role === "hurt" && B.echo3[1].role === "rival" &&
    B.echo3[0].text.indexOf("信访已经到 " + B.afterPet3) >= 0 && B.echo3[1].text.indexOf("信访 " + B.afterPet3) >= 0, B);
  ok("B6 重复处置/未知处置/不存在事件均被拒（ok:false 且给理由）；三件事均落盘",
    !B.err && B.resDup && B.resDup.ok === false && /已经处置过/.test(B.resDup.err || "") &&
    B.resBad && B.resBad.ok === false && /未知处置/.test(B.resBad.err || "") &&
    B.resNo && B.resNo.ok === false && /没有这件事/.test(B.resNo.err || "") && B.eventsN === 3, B);

  /* C. 界面：事件卡/新闻摘要卡/弹层 未处置→按钮，处置后→处置+回声；actDom 真实刷新 */
  const C = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    function cnt(s, sub){ var n = 0, i = 0; while ((i = s.indexOf(sub, i)) >= 0) { n++; i += sub.length; } return n; }
    var e1 = M.events[0], e2 = M.events[1], e3 = M.events[2];
    // 造一件未处置事件用于按钮态
    var it4 = HX.news.add(G, {cat:'policy', title:'关于加强安全生产整治的通知', sub:'即日起实施', body:['区里印发通知，开展安全生产整治。'], outlet:'zsrb', importance:3, place:'东城区'});
    var e4 = M.events[M.events.length - 1];
    var htmlNo = MV.eventHtml(e4);
    var htmlYes = MV.eventHtml(e1);
    var artNo = MV.articleCardHtml(G, it4);
    var artYes = MV.articleCardHtml(G, it4 === it4 ? (function(){ return {id:e1.newsId, title:e1.title}; })() : it4);
    // 真实打开弹层并点一次处置
    MV.openDom('all', e4.id);
    var ov = document.getElementById('hxMultiVoiceOv');
    var ovBefore = ov ? ov.innerHTML : '';
    var ar = MV.actDom('resp', e4.id + '|check');
    var ovAfter = ov ? ov.innerHTML : '';
    var e4resp = M.events[M.events.length - 1].resp;
    MV.closeDom();
    return {noHas:htmlNo.indexOf('mv-resp') >= 0, noBtns:cnt(htmlNo, 'mv-resp-btn'), noTitle:htmlNo.indexOf('你怎么办') >= 0,
      yesHas:htmlYes.indexOf('data-resp="handle"') >= 0, yesTitle:htmlYes.indexOf('你的处置：照单处置') >= 0, yesEcho:cnt(htmlYes, 'mv-echo'), yesFx:htmlYes.indexOf('即时效果：精力 -2') >= 0,
      artNoBtn:cnt(artNo, 'mv-resp-btn'), artNoCls:artNo.indexOf('mv-art-resp') >= 0,
      artYes:artYes.indexOf('你的处置：照单处置') >= 0 && artYes.indexOf('mv-art-resp') >= 0,
      ovBeforeHas: ovBefore.indexOf('你怎么办') >= 0, arOk: ar && ar.ok, arResp: ar && ar.resp,
      ovAfterHas: ovAfter.indexOf('data-resp="check"') >= 0 && ovAfter.indexOf('你的处置：交办核查') >= 0 && ovAfter.indexOf('mv-echo') >= 0,
      e4respK: e4resp && e4resp.k, e4respEcho: e4resp && e4resp.echo ? e4resp.echo.length : 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 未处置事件卡：含 mv-resp 区、3 枚 mv-resp-btn、「你怎么办」提示；处置后事件卡：data-resp=handle、你的处置：照单处置、即时效果：精力 -2、2 段 mv-echo",
    !C.err && C.noHas && C.noBtns === 3 && C.noTitle && C.yesHas && C.yesTitle && C.yesEcho === 2 && C.yesFx, C);
  ok("C2 新闻正文摘要卡同步：未处置 3 枚按钮 + mv-art-resp；已处置显示「你的处置：照单处置」与回声",
    !C.err && C.artNoBtn === 3 && C.artNoCls && C.artYes, C);
  ok("C3 弹层真实操作：openDom 后可见「你怎么办」；actDom('resp', id|check) 返回 ok 并刷新 DOM 为已处置态（交办核查 + 回声）；落盘 ev.resp.k=check",
    !C.err && C.ovBeforeHas && C.arOk && C.arResp === "check" && C.ovAfterHas && C.e4respK === "check" && C.e4respEcho === 2, C);

  /* D. 存读档往返 / 确定性 / 旧档缺 resp / 上限 */
  const D = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var snap = JSON.stringify(M);
    var copy = JSON.parse(snap);
    var e1 = M.events[0];
    // 确定性：echoFor 同输入两次一致
    var g1 = MV.echoFor(G, e1, 'handle'), g2 = MV.echoFor(G, e1, 'handle');
    var det = JSON.stringify(g1) === JSON.stringify(g2);
    // 旧档事件无 resp：可正常渲染按钮并可处置
    var oldEv = JSON.parse(JSON.stringify(e1)); delete oldEv.resp; oldEv.id = 'mv_old';
    M.events.push(oldEv);
    var oldHtml = MV.eventHtml(oldEv);
    var oldRes = MV.respond(G, 'mv_old', 'hush');
    // 上限：acts 不超 60、events 不超 24
    var actsN = M.acts.length, evN = M.events.length;
    // 还原一份干净存档测试 ensure
    var savedMV = JSON.parse(snap); G.multiVoice = savedMV; var M2 = MV.ensure(G);
    var respBack = M2.events[0].resp && M2.events[0].resp.k === 'handle' && M2.events[0].resp.echo && M2.events[0].resp.echo.length === 2;
    // 残缺 ensure
    G.multiVoice = {v:1}; var M3 = MV.ensure(G);
    var partialOk = Array.isArray(M3.events) && Array.isArray(M3.acts) && !!M3.byKind && !!M3.seen;
    return {det:det, oldBtns:oldHtml.indexOf('mv-resp-btn') >= 0, oldResOk:oldRes && oldRes.ok, actsN:actsN, evN:evN,
      respBack:respBack, partialOk:partialOk, actCap: actsN <= 60, evCap: evN <= 24};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("D1 回声确定性（同输入两次完全一致）；旧档事件缺 resp 正常显示按钮且可处置；acts≤60、events≤24 上限不破",
    !D.err && D.det && D.oldBtns && D.oldResOk && D.actCap && D.evCap, D);
  ok("D2 存档往返保留 resp/echo；残缺存档 ensure 补全 events/acts/byKind/seen",
    !D.err && D.respBack && D.partialOk, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
