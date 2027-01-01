// 0.93.64 记账（31.10-4 / 31.10-5 联动深化）：各说处置与后账写进直接当事人/上级组织者的弧光关系账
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

  /* A. 版本 / 公告 / 导出 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], MV = HX.multiVoice;
    var p064 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.64'; })[0];
    var k064 = {}; if (p064) (p064.groups || []).forEach(function(g){ k064[g.kind] = (g.items || []).length; });
    function row(t,k){ var r = (t[k]||{}); function f(x){ return x ? x[0] + '/' + x[1] : '-'; } return f(r.direct) + '|' + f(r.superior); }
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has064:!!p064 && p064.name==='记账', new064:k064.new||0, tune064:k064.tune||0,
      resp: ['handle','check','hush'].map(function(k){ return k + ':' + row(MV.RESP_ARC, k); }).join(','),
      fol: ['handle','check','hush'].map(function(k){ return k + ':' + row(MV.FOLLOW_ARC, k); }).join(','),
      hasTxt: typeof MV.arcFxTxt === 'function'};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.64、公告头条 0.93.64「记账」（new≥3、tune≥1）、RESP_ARC/FOLLOW_ARC 表齐备、导出 arcFxTxt",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName === "记账" &&
    A.has064 && A.new064 >= 3 && A.tune064 >= 1 && A.hasTxt &&
    A.resp === "handle:4/1|-2/0,check:-3/-1|1/0,hush:-4/-2|1/0" &&
    A.fol === "handle:2/0|-,check:-2/0|1/0,hush:-2/0|-", A);

  /* B. 处置记账：照单 / 核查 / 冷处理 */
  const B = await page.eval(`(function(){try{
    var MV = HX.multiVoice, AL = HX.arcLight, A = AL.ensure(G), M = MV.ensure(G);
    function r1(v){ return Math.round(v*10)/10; }
    G.year = 1; G.month = 1; G.energy = 80;
    M.events = []; M.acts = []; M.follows = []; M.seq = 0; M.seen = {}; M.byKind = {policy:0, accident:0, personnel:0};
    function setP(id, sc, mo, st){ var p = A.people[id]; p.score = sc; p.moral = mo; p.stage = st; p.acts = {forgive:0, concede:0, ally:0, betray:0}; return p; }
    function V(e, role){ return (e.voices || []).filter(function(v){ return v.role === role; })[0] || {}; }
    var e1 = MV.land(G, {kind:'policy', title:'关于推进老旧小区改造的实施办法', sub:'区里印发实施细则', dept:'住建局', place:'东城区', ref:'arc64:a'});
    var dId = V(e1, 'direct').whoId, sId = V(e1, 'superior').whoId;
    setP(dId, 39, 50, 'wary'); setP(sId, 30, 50, 'wary');
    var rH = MV.respond(G, e1.id, 'handle');
    var arc1 = e1.resp.arc || [];
    var pD1 = {score:A.people[dId].score, moral:A.people[dId].moral, stage:A.people[dId].stage, hist:(A.people[dId].history || []).slice(-1)[0] || {}};
    var pS1 = {score:A.people[sId].score, moral:A.people[sId].moral, stage:A.people[sId].stage};
    var e2 = MV.land(G, {kind:'policy', title:'关于加强安全生产整治的通知', dept:'应急局', place:'东城区', ref:'arc64:b'});
    setP(dId, 41, 50, 'coop'); setP(sId, 20, 50, 'wary');
    var rC = MV.respond(G, e2.id, 'check');
    var arc2 = e2.resp.arc || [];
    var pD2 = {score:A.people[dId].score, moral:A.people[dId].moral, stage:A.people[dId].stage, hist:(A.people[dId].history || []).slice(-1)[0] || {}};
    var pS2 = {score:A.people[sId].score, stage:A.people[sId].stage};
    var e3 = MV.land(G, {kind:'policy', title:'关于开展城乡供水一体化的实施意见', dept:'水务局', place:'东城区', ref:'arc64:c'});
    setP(dId, 50, 50, 'coop'); setP(sId, 21, 50, 'wary');
    var rS = MV.respond(G, e3.id, 'hush');
    var arc3 = e3.resp.arc || [];
    var pD3 = {score:A.people[dId].score, moral:A.people[dId].moral, stage:A.people[dId].stage};
    var pS3 = {score:A.people[sId].score, stage:A.people[sId].stage};
    function A0(l){ var a = l[0] || {}, b = l[1] || {}; return {n:l.length, r0:a.role, s0:a.dScore, m0:a.dMoral, ch0:a.changed, to0:a.toName, who0:a.who, r1:b.role, s1:b.dScore, ch1:b.changed}; }
    return {dId:dId, sId:sId, differ: !!dId && !!sId && dId !== sId,
      okH:rH && rH.ok, okC:rC && rC.ok, okS:rS && rS.ok,
      a1:A0(arc1), a2:A0(arc2), a3:A0(arc3),
      pD1:pD1, pS1:pS1, pD2:pD2, pS2:pS2, pD3:pD3, pS3:pS3};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 照单处置：直接当事人 +4/+1（39/50 → 43/51，戒备转有限合作，历史 kind=scene 记「各说：处置·照单处置」）；上级组织者 -2（30 → 28）；resp.arc 两条",
    !B.err && B.differ && B.okH === true && B.a1.n === 2 && B.a1.r0 === "direct" && B.a1.s0 === 4 && B.a1.m0 === 1 && B.a1.ch0 === true && B.a1.to0 === "有限合作" &&
    B.a1.r1 === "superior" && B.a1.s1 === -2 && B.a1.ch1 === false &&
    B.pD1.score === 43 && B.pD1.moral === 51 && B.pD1.stage === "coop" && B.pD1.hist.kind === "scene" && B.pD1.hist.note === "各说：处置·照单处置" &&
    B.pS1.score === 28 && B.pS1.moral === 50 && B.pS1.stage === "wary", B);
  ok("B2 交办核查：直接当事人 -3/-1（41/50 → 38/49，有限合作转戒备）；上级组织者 +1（20 → 21）",
    !B.err && B.okC === true && B.a2.n === 2 && B.a2.r0 === "direct" && B.a2.s0 === -3 && B.a2.m0 === -1 && B.a2.ch0 === true && B.a2.to0 === "戒备" &&
    B.a2.r1 === "superior" && B.a2.s1 === 1 &&
    B.pD2.score === 38 && B.pD2.moral === 49 && B.pD2.stage === "wary" && B.pS2.score === 21 && B.pS2.stage === "wary", B);
  ok("B3 冷处理：直接当事人 -4/-2（50/50 → 46/48，仍在有限合作）；上级组织者 +1（21 → 22）",
    !B.err && B.okS === true && B.a3.n === 2 && B.a3.r0 === "direct" && B.a3.s0 === -4 && B.a3.m0 === -2 && B.a3.ch0 === false &&
    B.a3.r1 === "superior" && B.a3.s1 === 1 &&
    B.pD3.score === 46 && B.pD3.moral === 48 && B.pD3.stage === "coop" && B.pS3.score === 22, B);

  /* C. 后账记账：+1 月 照单/冷处理后账；+2 月 核查后账 */
  const C = await page.eval(`(function(){try{
    var MV = HX.multiVoice, AL = HX.arcLight, A = AL.ensure(G), M = MV.ensure(G);
    var dId = Object.keys(A.people)[0], sId = '';
    // 从 B 段状态取：直接当事人/上级组织者的 id 通过事件 voices 反查
    var e1 = M.events.filter(function(e){ return e.ref === 'arc64:a'; })[0];
    function V(e, role){ return (e.voices || []).filter(function(v){ return v.role === role; })[0] || {}; }
    dId = V(e1, 'direct').whoId; sId = V(e1, 'superior').whoId;
    function nextMonth(){ if (G.month >= 12) { G.month = 1; G.year = G.year + 1; } else G.month = G.month + 1; }
    nextMonth(); // 2 月：e1(照单)、e3(冷处理) 后账到期
    var t2 = MV.tickMonth(G);
    var f1 = e1.resp.follow || {}, f3 = M.events.filter(function(e){ return e.ref === 'arc64:c'; })[0].resp.follow || {};
    var st2 = {d:A.people[dId].score, dm:A.people[dId].moral, s:A.people[sId].score, done:(t2.done || []).length};
    nextMonth(); // 3 月：e2(核查) 后账到期
    var t3 = MV.tickMonth(G);
    var e2 = M.events.filter(function(e){ return e.ref === 'arc64:b'; })[0];
    var f2 = e2.resp.follow || {};
    var st3 = {d:A.people[dId].score, s:A.people[sId].score};
    function F(l){ var a = (l || [])[0] || {}, b = (l || [])[1] || {}; return {n:(l||[]).length, r0:a.role, s0:a.dScore, ch0:a.changed, r1:b.role, s1:b.dScore}; }
    return {t2N:st2.done, f1:F(f1.arc), f3:F(f3.arc), st2:st2, t3N:(t3.done || []).length, f2:F(f2.arc), st3:st3};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 后账记账：+1 月照单后账 直接当事人 +2、冷处理后账 直接当事人 -2（46 → 48 → 46）；+2 月核查后账 直接当事人 -2、上级组织者 +1（上级 22 → 23）",
    !C.err && C.t2N === 2 && C.f1.n === 1 && C.f1.r0 === "direct" && C.f1.s0 === 2 && C.f1.ch0 === false &&
    C.f3.n === 1 && C.f3.r0 === "direct" && C.f3.s0 === -2 && C.st2.d === 46 && C.st2.s === 22 &&
    C.t3N === 1 && C.f2.n === 2 && C.f2.r0 === "direct" && C.f2.s0 === -2 && C.f2.r1 === "superior" && C.f2.s1 === 1 &&
    C.st3.d === 44 && C.st3.s === 23, C);

  /* D. 界面：处置卡/摘要卡/后账块的关系账文案；旧档无 arc 照常 */
  const D = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var e1 = M.events.filter(function(e){ return e.ref === 'arc64:a'; })[0];
    var hR = MV.respHtml(e1), hB = MV.respBriefHtml(e1), hF = MV.followHtml(e1);
    var oldEv = {id:'old64', kind:'policy', kindName:'政策', title:'旧事', ay:2000, y:1, m:1, voices:[], netFx:{},
      resp:{k:'handle', name:'照单处置', y:1, m:1, ay:2000, fx:{energy:-2, petition:-1.6, popularity:0.4, trust:0.6, integrity:0.3}, echo:[], followDone:false}};
    var hOld = '', oldOk = true;
    try { hOld = MV.respHtml(oldEv); } catch (e) { oldOk = false; }
    return {rArc: hR.indexOf('关系账：') >= 0 && hR.indexOf('直接当事人') >= 0 && hR.indexOf('好感分 +4') >= 0 && hR.indexOf('善意分 +1') >= 0 && hR.indexOf('上级组织者') >= 0 && hR.indexOf('好感分 -2') >= 0,
      rTrans: hR.indexOf('（转有限合作）') >= 0,
      bArc: hB.indexOf('mv-art-arc') >= 0 && hB.indexOf('关系账：') >= 0 && hB.indexOf('好感分 +4') >= 0,
      fArc: hF.indexOf('mv-follow-arc') >= 0 && hF.indexOf('关系账：') >= 0 && hF.indexOf('好感分 +2') >= 0,
      oldOk: oldOk, oldNoArc: hOld.indexOf('你的处置：照单处置') >= 0 && hOld.indexOf('关系账：') < 0};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 处置卡即时效果行带「；关系账：直接当事人…好感分 +4、善意分 +1（转有限合作）；上级组织者…好感分 -2」；摘要卡与后账块同样带出关系账；旧档无 arc 照常渲染",
    !D.err && D.rArc && D.rTrans && D.bArc && D.fArc && D.oldOk && D.oldNoArc, D);

  /* E. 往返 */
  const E = await page.eval(`(function(){try{
    var MV = HX.multiVoice, M = MV.ensure(G);
    var e1 = M.events.filter(function(e){ return e.ref === 'arc64:a'; })[0];
    var rt = JSON.parse(JSON.stringify(e1));
    return {arcN: (rt.resp.arc || []).length, arcS: (rt.resp.arc || [])[0] && rt.resp.arc[0].dScore, folArcN: ((rt.resp.follow || {}).arc || []).length};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("E1 JSON 往返后 resp.arc 与 resp.follow.arc 保留",
    !E.err && E.arcN === 2 && E.arcS === 4 && E.folArcN === 1, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
