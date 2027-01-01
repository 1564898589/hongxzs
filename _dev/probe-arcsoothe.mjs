// 0.93.65 收心（31.10-5 深化）：本月给够好处后可递台阶，把敌对/变质者拉回戒备/有限合作
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], AL = HX.arcLight, S = AL.SOOTHE || {};
    var p065 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.65'; })[0];
    var k065 = {}; if (p065) (p065.groups || []).forEach(function(g){ k065[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has065:!!p065 && p065.name==='收心', new065:k065.new||0, tune065:k065.tune||0,
      s: [S.n, S.cost, S.need, S.minScore, S.minMoral].join('|'),
      fns: [typeof AL.soothe, typeof AL.giveInfo].join('/')};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.65、公告头条 0.93.65「收心」（new≥3、tune≥1）、SOOTHE 参数（给台阶 · 收心 / 精力 2 / 门槛 8 / 24 / 50）与导出齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver &&
    A.has065 && A.new065 >= 3 && A.tune065 >= 1 && A.s === "给台阶 · 收心|2|8|24|50" && A.fns === "function/function", A);

  /* B. 好处累计 + 收心限制与效果 */
  const B = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var ids = Object.keys(A.people), id = ids[0], id2 = ids[1];
    var p = A.people[id], p2 = A.people[id2];
    G.year = 1; G.month = 1; G.energy = 80;
    p.stage = 'hostile'; p.score = 5; p.moral = 20; p.acts = {forgive:0, concede:0, ally:0, betray:0};
    p.giveYm = -1; p.giveAcc = 0; p.sootheYm = 0; p.manualYm = 0;
    getRel(id).like = -30; getRel(id).trust = 20;
    var g0 = AL.giveInfo(G, p).acc;
    var s0 = AL.soothe(G, id);
    AL.shiftBy(G, id, 2, 0, '场面：测试'); AL.shiftBy(G, id, 2, 0, '场面：测试'); AL.shiftBy(G, id, 2, 0, '场面：测试');
    var g6 = AL.giveInfo(G, p).acc;
    var s6 = AL.soothe(G, id);
    AL.shiftBy(G, id, 2, 0, '场面：测试');
    var g8 = AL.giveInfo(G, p).acc, stageBeforeSoothe = p.stage, scBefore = p.score;
    // 精力不足检查先放在成功之前：临时压精力再恢复
    var enSave = G.energy; G.energy = 1; var sLow = AL.soothe(G, id); G.energy = enSave;
    var en0 = G.energy, like0 = getRel(id).like, tr0 = getRel(id).trust;
    var okS = AL.soothe(G, id);
    var sRepeat = AL.soothe(G, id);
    var after = {sc:p.score, mo:p.moral, st:p.stage, sYm:p.sootheYm, mYm:p.manualYm, energy:G.energy,
      like:getRel(id).like, trust:getRel(id).trust, histKind:(p.history[p.history.length-1]||{}).kind, histNote:(p.history[p.history.length-1]||{}).note,
      actKind:(A.acts[0]||{}).kind, giveAcc:p.giveAcc};
    // 非敌对/变质 & 不在名册
    var sNotBad = AL.soothe(G, id2); // id2 阶段非强制，下面单独把阶段设为 wary 再测
    p2.stage = 'wary';
    var sWary = AL.soothe(G, id2);
    var sNoP = AL.soothe(G, 'no_such_id_65');
    // 跨月归零（1 月好处 8 不带入 2 月）
    G.month = 2;
    var gNew = AL.giveInfo(G, p).acc;
    p.stage = 'hostile'; p.score = 10;
    var sNewMonth = AL.soothe(G, id);
    // manualAct 让利也累计好处（对 id2）
    p2.stage = 'hostile'; p2.score = 5; p2.moral = 20; p2.acts = {forgive:0, concede:0, ally:0, betray:0};
    p2.giveYm = -1; p2.giveAcc = 0; p2.manualYm = 0; G.energy = 80;
    var mR = AL.manualAct(G, id2, 'concede');
    var gManual = AL.giveInfo(G, p2).acc;
    return {g0:g0, s0:s0, g6:g6, s6:s6, g8:g8, stBefore:stageBeforeSoothe, scBefore:scBefore, sLow:sLow,
      en0:en0, like0:like0, tr0:tr0, okS:okS, sRepeat:sRepeat, after:after,
      sWary:sWary, sNoP:sNoP, gNew:gNew, sNewMonth:sNewMonth, mOk:mR && mR.ok, gManual:gManual,
      logHas: JSON.stringify(G.log || []).indexOf('递了台阶') >= 0, annHas: JSON.stringify(G.annals || []).indexOf('收心') >= 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 好处累计按月记：初始 0、三次 +2 后为 6（0/8 与 6/8 拒绝收心）、四次后 8，阶段仍是敌对；精力不足拒绝；门槛未到不能硬递台阶",
    !B.err && B.g0 === 0 && B.s0.ok === false && B.s0.err.indexOf("0 / 8") >= 0 &&
    B.g6 === 6 && B.s6.ok === false && B.s6.err.indexOf("6 / 8") >= 0 &&
    B.g8 === 8 && B.stBefore === "hostile" && B.scBefore === 13 && B.sLow.ok === false && B.sLow.err.indexOf("精力不足") >= 0, B);
  ok("B2 收心成功：敌对 → 戒备（分数 24、善意分 50），精力 -2、like/trust 各 +3、s sootheYm=manualYm=13、历史 kind=soothe、动作流水 kind=soothe、日志与编年史入档；同月再递拒绝",
    !B.err && B.okS && B.okS.ok === true && B.okS.from === "hostile" && B.okS.to === "wary" && B.okS.changed === true && B.okS.energy === -2 &&
    B.after.sc === 24 && B.after.mo === 50 && B.after.st === "wary" && B.after.sYm === 13 && B.after.mYm === 13 &&
    B.after.energy === B.en0 - 2 && B.after.like === B.like0 + 3 && B.after.trust === B.tr0 + 3 &&
    B.after.histKind === "soothe" && B.after.actKind === "soothe" && B.sRepeat.ok === false && B.sRepeat.err.indexOf("本月已经给他递过台阶") >= 0 &&
    B.logHas && B.annHas, B);
  ok("B3 限制：非敌对/变质拒绝、不在名册拒绝、跨月好处归零（0 / 8）；manualAct 让利也计入好处（concede 后 giveAcc=7）",
    !B.err && B.sWary.ok === false && B.sWary.err.indexOf("只有敌对或翻脸反水") >= 0 &&
    B.sNoP.ok === false && B.sNoP.err.indexOf("不在关注名单") >= 0 &&
    B.gNew === 0 && B.sNewMonth.ok === false && B.sNewMonth.err.indexOf("0 / 8") >= 0 &&
    B.mOk === true && B.gManual === 7, B);

  /* C. 面板按钮与 actDom 入口 */
  const C = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var id = Object.keys(A.people)[0], p = A.people[id];
    G.year = 1; G.month = 2; G.energy = 60;
    p.stage = 'hostile'; p.score = 10; p.moral = 20; p.giveYm = G.year * 12 + G.month; p.giveAcc = 8; p.sootheYm = 0;
    var hReady = AL.personHtml(p);
    p.giveAcc = 3;
    var hNot = AL.personHtml(p);
    p.stage = 'wary';
    var hWary = AL.personHtml(p);
    p.stage = 'hostile'; p.giveAcc = 8;
    AL.openDom('all');
    var aOk = AL.actDom('soothe', id);
    var ov = document.getElementById('hxArcLightOv');
    var ovHtml = ov ? ov.innerHTML : '';
    var aAgain = AL.actDom('soothe', id);
    AL.closeDom();
    return {hReady: hReady.indexOf('al-soothe-btn') >= 0 && hReady.indexOf('data-ready="1"') >= 0 && hReady.indexOf('给台阶 · 收心 · 精力 2') >= 0 && hReady.indexOf('本月已给好处 8/8') >= 0,
      hNot: hNot.indexOf('data-ready="0"') >= 0 && hNot.indexOf('本月已给好处 3/8') >= 0,
      hWary: hWary.indexOf('al-soothe-btn') < 0,
      aOk: aOk, aAgain: aAgain,
      ovStage: ovHtml.indexOf('data-stage="wary" data-id="' + id + '"') >= 0,
      id:id};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 敌对/变质卡显示「给台阶 · 收心 · 精力 2」按钮与「本月已给好处 X/8」（够 8 标 data-ready=1）；非敌对/变质卡不显示",
    !C.err && C.hReady && C.hNot && C.hWary, C);
  ok("C2 actDom('soothe', id) 成功执行并刷新弹层（该人卡片阶段变为 wary），同月再调返回 ok:false 与原因",
    !C.err && C.aOk && C.aOk.ok === true && C.aOk.from === "hostile" && C.aOk.to === "wary" && C.ovStage === true &&
    C.aAgain && C.aAgain.ok === false && C.aAgain.err.indexOf("本月已经给他递过台阶") >= 0, C);

  /* D. 旧档缺字段 + 往返 */
  const D = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    var oldP = {id:'oldP', name:'旧档人', stage:'hostile', score:10, moral:20, acts:{forgive:0,concede:0,ally:0,betray:0}, history:[], acts2:0};
    var h = '', okH = true;
    try { h = AL.personHtml(oldP); } catch (e) { okH = false; }
    var gi = AL.giveInfo(G, oldP);
    var p0 = Object.keys(A.people)[0];
    var rt = JSON.parse(JSON.stringify(A.people[p0] || {}));
    return {okH:okH, noErrGive: h.indexOf('本月已给好处 0/8') >= 0, giAcc: gi.acc, rtGive: typeof rt.giveAcc, rtSootheYm: typeof rt.sootheYm};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 旧档人物缺 giveYm/giveAcc/sootheYm：面板按 0/8 显示不报错，giveInfo 返回 acc=0；存档往返保留 giveAcc/sootheYm",
    !D.err && D.okH && D.noErrGive && D.giAcc === 0 && D.rtGive === "number" && D.rtSootheYm === "number", D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
