// 0.93.63 场面账（31.8-6 / 31.10-5 联动深化）：场面接话写进在场人的弧光关系账
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], AL = HX.arcLight;
    var p063 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.63'; })[0];
    var k063 = {}; if (p063) (p063.groups || []).forEach(function(g){ k063[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has063:!!p063 && p063.name==='场面账', new063:k063.new||0, tune063:k063.tune||0,
      hasShift: typeof AL.shiftBy === 'function'};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.63、公告头条 0.93.63「场面账」（new≥2、tune≥1）、导出 shiftBy",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName === "场面账" &&
    A.has063 && A.new063 >= 2 && A.tune063 >= 1 && A.hasShift, A);

  /* B. shiftBy 单元：改分、跨阶段写历史/流水/日志/编年史，无效入参返回 null */
  const B = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G);
    function r1(v){ return Math.round(v*10)/10; }
    var id = Object.keys(A.people)[0], p = A.people[id];
    p.score = 30; p.moral = 50; p.stage = 'wary'; p.acts = {forgive:0, concede:0, ally:0, betray:0};
    var h0 = (p.history || []).length;
    var r1r = AL.shiftBy(G, id, 4, 1, '测试给面子');
    var r2r = AL.shiftBy(G, id, -5, -2, '测试拆台');
    var h1 = (p.history || []).length;
    p.score = 40; p.moral = 50; p.stage = 'coop';
    var r3r = AL.shiftBy(G, id, -5, -2, '场面：当众点破');
    var h2 = (p.history || []).length;
    var lastH = p.history[p.history.length - 1] || {};
    var allLog = JSON.stringify(G.log || []), allAnn = JSON.stringify(G.annals || []);
    var r4r = AL.shiftBy(G, 'no_such_id_xyz', 4, 1, 'x');
    var r5r = AL.shiftBy(G, '', 4, 1, 'x');
    return {r1:{score:r1r && r1r.score, moral:r1r && r1r.moral, dS:r1r && r1r.dScore, dM:r1r && r1r.dMoral, ch:r1r && r1r.changed, from:r1r && r1r.from, to:r1r && r1r.to},
      r2:{score:r2r && r2r.score, moral:r2r && r2r.moral, dS:r2r && r2r.dScore, dM:r2r && r2r.dMoral, ch:r2r && r2r.changed},
      r3:{score:r3r && r3r.score, moral:r3r && r3r.moral, dS:r3r && r3r.dScore, dM:r3r && r3r.dMoral, ch:r3r && r3r.changed, from:r3r && r3r.from, to:r3r && r3r.to, fromN:r3r && r3r.fromName, toN:r3r && r3r.toName},
      h0:h0, h1:h1, h2:h2, lastH:{kind:lastH.kind, cause:lastH.cause, changed:lastH.changed, from:lastH.from, to:lastH.to, note:lastH.note},
      pStage:p.stage, pScore:p.score, pMoral:p.moral,
      act0:{kind:(A.acts[0]||{}).kind, act:(A.acts[0]||{}).act, note:(A.acts[0]||{}).note},
      logHas: allLog.indexOf('场面表态') >= 0, annHas: allAnn.indexOf('（场面表态）') >= 0,
      r4:r4r, r5:r5r, id:id, name:p.name};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 shiftBy：给面子 +4/+1（34/51 未跨阶段不写历史）；拆台 -5/-2（29/49）；跨阶段（有限合作 40 → 戒备 35）changed=true、历史 kind=scene 记 note、动作流水 kind=scene、日志与编年史（场面表态）齐备",
    !B.err && B.r1.score === 34 && B.r1.moral === 51 && B.r1.dS === 4 && B.r1.dM === 1 && B.r1.ch === false && B.r1.from === "wary" && B.r1.to === "wary" &&
    B.r2.score === 29 && B.r2.moral === 49 && B.r2.dS === -5 && B.r2.dM === -2 && B.r2.ch === false &&
    B.r3.score === 35 && B.r3.moral === 48 && B.r3.dS === -5 && B.r3.dM === -2 && B.r3.ch === true &&
    B.r3.from === "coop" && B.r3.to === "wary" && B.r3.fromN === "有限合作" && B.r3.toN === "戒备" &&
    B.h1 === B.h0 && B.h2 === B.h0 + 1 && B.lastH.kind === "scene" && B.lastH.changed === true && B.lastH.note === "场面：当众点破" &&
    B.pStage === "wary" && B.act0.kind === "scene" && B.act0.act === "场面表态" && B.act0.note === "场面：当众点破" &&
    B.logHas && B.annHas && B.r4 === null && B.r5 === null, B);

  /* C. 接话联动：顺着官话接 +4/+1、当众点破 -5/-2、私下打听不动关系账、无名册/无 whoId 不报错 */
  const C = await page.eval(`(function(){try{
    var TS = HX.toneShow, AL = HX.arcLight, A = AL.ensure(G), T = TS.ensure(G);
    T.cards = []; T.seq = 0; T.byOcc = {meet:0, inspect:0, banquet:0, approve:0}; T.seen = {};
    G.energy = 60;
    var X = Object.keys(A.people)[0], pX = A.people[X];
    // follow
    pX.score = 39; pX.moral = 50; pX.stage = 'wary'; pX.acts = {forgive:0, concede:0, ally:0, betray:0};
    var c1 = TS.makeCard(G, 'meet', {}); c1.whoId = X; c1.who = '测在场';
    var rr1 = TS.reactCard(G, c1.id, 'follow');
    var a1 = c1.react && c1.react.arc;
    // callout
    pX.score = 41; pX.moral = 50; pX.stage = 'coop'; pX.acts = {forgive:0, concede:0, ally:0, betray:0};
    var c2 = TS.makeCard(G, 'meet', {}); c2.whoId = X; c2.who = '测在场';
    var rr2 = TS.reactCard(G, c2.id, 'callout');
    var a2 = c2.react && c2.react.arc;
    // dig
    pX.score = 50; pX.moral = 50; pX.stage = 'coop';
    var c3 = TS.makeCard(G, 'meet', {}); c3.whoId = X; c3.who = '测在场';
    var rr3 = TS.reactCard(G, c3.id, 'dig');
    // 不在名册的 whoId
    var c4 = TS.makeCard(G, 'meet', {}); c4.whoId = 'nobody_x_62';
    var rr4 = TS.reactCard(G, c4.id, 'follow');
    // 空 whoId
    var c5 = TS.makeCard(G, 'meet', {}); c5.whoId = '';
    var rr5 = TS.reactCard(G, c5.id, 'callout');
    return {ok1:rr1 && rr1.ok, fx1:c1.react && c1.react.fx, arc1:a1, ft1:c1.react && c1.react.fxText,
      ok2:rr2 && rr2.ok, fx2:c2.react && c2.react.fx, arc2:a2, ft2:c2.react && c2.react.fxText,
      ok3:rr3 && rr3.ok, fx3:c3.react && c3.react.fx, arc3:c3.react && c3.react.arc, ft3:c3.react && c3.react.fxText,
      ok4:rr4 && rr4.ok, fx4:c4.react && c4.react.fx, arc4:c4.react && c4.react.arc, ft4:c4.react && c4.react.fxText,
      ok5:rr5 && rr5.ok, arc5:c5.react && c5.react.arc,
      pX:{score:pX.score, moral:pX.moral, stage:pX.stage}, id1:c1.id, id2:c2.id, id3:c3.id};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 顺着官话接：在场人好感分 +4、善意分 +1（39/50 → 43/51，戒备转有限合作），fx.arcScore/arcMoral、card.react.arc、效果行「在场人…好感分 +4、善意分 +1」「在场人转为有限合作」齐备",
    !C.err && C.ok1 === true && C.fx1 && C.fx1.arcScore === 4 && C.fx1.arcMoral === 1 &&
    C.arc1 && C.arc1.id && C.arc1.changed === true && C.arc1.from === "wary" && C.arc1.to === "coop" && C.arc1.toName === "有限合作" &&
    C.pX && C.ft1.indexOf("在场人") >= 0 && C.ft1.indexOf("好感分 +4") >= 0 && C.ft1.indexOf("善意分 +1") >= 0 && C.ft1.indexOf("在场人转为有限合作") >= 0, C);
  ok("C2 当众点破：在场人好感分 -5、善意分 -2（41/50 → 36/48，有限合作转戒备），效果行含「好感分 -5」「在场人转为戒备」",
    !C.err && C.ok2 === true && C.fx2 && C.fx2.arcScore === -5 && C.fx2.arcMoral === -2 &&
    C.arc2 && C.arc2.changed === true && C.arc2.from === "coop" && C.arc2.to === "wary" && C.arc2.toName === "戒备" &&
    C.ft2.indexOf("好感分 -5") >= 0 && C.ft2.indexOf("在场人转为戒备") >= 0, C);
  ok("C3 私下打听不动关系账（无 arcScore、react.arc 为 null、效果行无「在场人」）；whoId 不在名册或为空时接话照常成功、不写弧光",
    !C.err && C.ok3 === true && C.fx3 && C.fx3.arcScore === undefined && (C.arc3 === null || C.arc3 === undefined) && C.ft3.indexOf("在场人") < 0 &&
    C.ok4 === true && C.fx4 && C.fx4.arcScore === undefined && (C.arc4 === null || C.arc4 === undefined) && C.ft4.indexOf("在场人") < 0 &&
    C.ok5 === true && (C.arc5 === null || C.arc5 === undefined), C);

  /* D. 界面：大卡/小卡带出关系账；旧档 react 无 arc 照常渲染 */
  const D = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    var cards = T.cards || [];
    var followC = cards.filter(function(c){ return c.react && c.react.k === 'follow' && c.react.arc && c.react.arc.changed; })[0] || {};
    var callC = cards.filter(function(c){ return c.react && c.react.k === 'callout' && c.react.arc && c.react.arc.changed; })[0] || {};
    var digC = cards.filter(function(c){ return c.react && c.react.k === 'dig'; })[0] || {};
    var hF = TS.reactHtml(followC), hC = TS.reactHtml(callC), hD = TS.reactHtml(digC);
    var cardF = TS.cardHtml(followC), miniF = TS.miniCardHtml(followC);
    var oldCard = {id:'old63', occ:'meet', occName:'会议汇报', official:'a', contrast:'b', cold:'c', micro:'d',
      react:{k:'follow', n:'顺着官话接', y:1, m:1, ay:2000, fx:{trust:0.3, popularity:-0.2}, text:'场面上的话顺了下去。', fxText:'高层信任 +0.3、口碑 -0.2'}};
    var hOld = '', oldOk = true;
    try { hOld = TS.reactHtml(oldCard) + TS.cardHtml(oldCard); } catch (e) { oldOk = false; }
    return {hF: hF.indexOf('好感分 +4') >= 0 && hF.indexOf('在场人转为有限合作') >= 0,
      hC: hC.indexOf('好感分 -5') >= 0 && hC.indexOf('在场人转为戒备') >= 0,
      hD: hD.indexOf('在场人') < 0,
      cardF: cardF.indexOf('在场人') >= 0 && cardF.indexOf('好感分 +4') >= 0,
      miniF: miniF.indexOf('你的接话：顺着官话接') >= 0 && miniF.indexOf('好感分 +4') >= 0,
      oldOk: oldOk, oldNoArc: hOld.indexOf('在场人') < 0 && hOld.indexOf('你的接话：顺着官话接') >= 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 大卡/小卡显示在场人关系账（好感分 +4 / -5 与阶段变化）；私下打听卡不显示；旧档 react 无 arc 字段照常渲染",
    !D.err && D.hF && D.hC && D.hD && D.cardF && D.miniF && D.oldOk && D.oldNoArc, D);

  /* E. 存档往返 */
  const E = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    var followC = (T.cards || []).filter(function(c){ return c.react && c.react.arc && c.react.arc.changed; })[0] || {};
    var rt = JSON.parse(JSON.stringify(G.toneShow));
    var T2 = TS.ensure({ toneShow: rt });
    var c2 = (T2.cards || []).filter(function(c){ return c.id === followC.id; })[0] || {};
    return {arcRt: !!(c2.react && c2.react.arc && c2.react.arc.changed === true), fxRt: c2.react && c2.react.fx && c2.react.fx.arcScore};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("E1 JSON 往返后 card.react.arc 与 fx.arcScore 保留",
    !E.err && E.arcRt === true && E.fxRt === 4, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
