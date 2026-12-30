// 0.93.60 归档（31.8-6 深化）：场面演出卡跨月归档，接话只在当月有效
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], TS = HX.toneShow;
    var p060 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.60'; })[0];
    var k060 = {}; if (p060) (p060.groups || []).forEach(function(g){ k060[g.kind] = (g.items || []).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has060:!!p060 && p060.name==='归档', new060:k060.new||0, tune060:k060.tune||0,
      hasTick: typeof TS.tickMonth === 'function', hasOld: typeof TS.isOldCard === 'function'};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.60、公告头条 0.93.60「归档」（new≥3、tune≥1）、导出 tickMonth/isOldCard",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.pnName === "归档" &&
    A.has060 && A.new060 >= 3 && A.tune060 >= 1 && A.hasTick && A.hasOld, A);

  /* B. 月结归档 + 接话窗口 */
  const B = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    function nextMonth(){ if (G.month >= 12) { G.month = 1; G.year = G.year + 1; } else G.month = G.month + 1; }
    T.cards = []; T.seq = 0; T.byOcc = {meet:0, inspect:0, banquet:0, approve:0}; T.seen = {}; T.lastYm = 0;
    G.year = 1; G.month = 1;
    var c1 = TS.makeCard(G, 'meet', {});
    var r1 = TS.reactCard(G, c1.id, 'follow');
    var c2 = TS.makeCard(G, 'inspect', {});
    var tk0 = TS.tickMonth(G);
    var t0 = {archived:tk0.archived, c1:!!c1.archived, c2:!!c2.archived};
    nextMonth();
    var tk1 = TS.tickMonth(G);
    var t1 = {archived:tk1.archived, missed:tk1.missed, ids:(tk1.ids||[]).join(','), c1:!!c1.archived, c2:!!c2.archived,
      c1m:c1.missed, c2m:c2.missed, c2ay:c2.archivedYm, lastYm:T.lastYm};
    var tk2 = TS.tickMonth(G);
    var t2 = {archived:tk2.archived};
    var snap = JSON.stringify({tr:G.stats.trust, pop:G.stats.popularity, en:G.energy, dis:G.hidden.discipline});
    var rr = TS.reactCard(G, c2.id, 'follow');
    var rr2 = TS.reactCard(G, c1.id, 'callout');
    var after = JSON.stringify({tr:G.stats.trust, pop:G.stats.popularity, en:G.energy, dis:G.hidden.discipline});
    var c3 = TS.makeCard(G, 'meet', {});
    var r3 = TS.reactCard(G, c3.id, 'callout');
    return {r1:r1 && r1.ok, t0:t0, t1:t1, t2:t2, rr:{ok:rr.ok, err:rr.err}, rr2:{ok:rr2.ok, err:rr2.err},
      same: snap === after, r3:r3 && r3.ok, c3arch:!!c3.archived, oldC2:TS.isOldCard(G, c2), oldC3:TS.isOldCard(G, c3),
      ids:c1.id + '/' + c2.id + '/' + c3.id};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 当月月结不归档；跨月月结把往月卡标记 archived（2 张，其中未接话 1 张记 missed），同月再结幂等",
    !B.err && B.r1 === true && B.t0.archived === 0 && B.t0.c1 === false && B.t0.c2 === false &&
    B.t1.archived === 2 && B.t1.missed === 1 && B.t1.c1 === true && B.t1.c2 === true &&
    B.t1.c1m === false && B.t1.c2m === true && B.t1.c2ay === 14 && B.t2.archived === 0 &&
    B.oldC2 === true && B.oldC3 === false, B);
  ok("B2 往月旧卡接不了话（「这张卡是往月的，接话只在当月有效」）且数值不变；已接过的仍回「已经接过了」；当月新卡照常可接",
    !B.err && B.rr.ok === false && B.rr.err.indexOf("往月") >= 0 && B.rr.err.indexOf("当月有效") >= 0 && B.same === true &&
    B.rr2.ok === false && B.rr2.err.indexOf("已经接过") >= 0 && B.r3 === true && B.c3arch === false, B);

  /* C. 界面：往月标记、旧卡只读说明、摘要小卡 */
  const C = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    var c1 = T.cards.filter(function(x){ return x.id === 'ts1'; })[0];
    var c2 = T.cards.filter(function(x){ return x.id === 'ts2'; })[0];
    var c3 = T.cards.filter(function(x){ return x.id === 'ts3'; })[0];
    var hOld = TS.cardHtml(c2), hDone = TS.cardHtml(c1), hNew = TS.cardHtml(c3);
    var mOld = TS.miniCardHtml(c2), mNew = TS.miniCardHtml(c3);
    var bodyOld = TS.bodyHtml('inspect');
    return {
      hOldBadge: hOld.indexOf('ts-arch') >= 0 && hOld.indexOf('往月') >= 0,
      hOldNote: hOld.indexOf('ts-react-old') >= 0 && hOld.indexOf('往月旧卡') >= 0 && hOld.indexOf('只能回看') >= 0,
      hOldNoBtn: hOld.indexOf('ts-react-btn') < 0,
      hDoneBadge: hDone.indexOf('ts-arch') >= 0 && hDone.indexOf('你的接话：顺着官话接') >= 0 && hDone.indexOf('ts-react-old') < 0,
      hNewClean: hNew.indexOf('ts-arch') < 0 && hNew.indexOf('ts-react-old') < 0 && hNew.indexOf('你的接话：当众点破') >= 0,
      mOldBadge: mOld.indexOf('ts-arch') >= 0 && mOld.indexOf('往月') >= 0,
      mNewClean: mNew.indexOf('ts-arch') < 0,
      bodyOld: bodyOld.indexOf('ts-arch') >= 0 && bodyOld.indexOf('往月旧卡') >= 0
    };
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 大卡：往月未接话卡挂「往月」标记、只显示「往月旧卡：当时没接话，现在只能回看」且无接话按钮；已接话旧卡挂标记保留接话；当月新卡无标记",
    !C.err && C.hOldBadge && C.hOldNote && C.hOldNoBtn && C.hDoneBadge && C.hNewClean, C);
  ok("C2 摘要小卡与弹层列表同步：往月旧卡带「往月」标记，当月卡不带；inspect 弹层含往月旧卡只读说明",
    !C.err && C.mOldBadge && C.mNewClean && C.bodyOld, C);

  /* D. 旧档 / 残缺档 / 往返 / 上限 */
  const D = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    var base = {occ:'meet', occName:'会议汇报', y:1, m:1, ay:2000, who:'甲', whoTitle:'职务', official:'a', contrast:'b', cold:'c', micro:'d'};
    var noYm = JSON.parse(JSON.stringify(base)); noYm.id = 'tsNoYm';
    var oldYm = JSON.parse(JSON.stringify(base)); oldYm.id = 'tsOldYm'; oldYm.ym = 1;
    T.cards.push(noYm); T.cards.push(oldYm);
    var tk = TS.tickMonth(G);
    var safe = true, err = '';
    try { tk = TS.tickMonth(G); } catch (e) { safe = false; err = String(e); }
    var rt = JSON.parse(JSON.stringify(G.toneShow));
    var M2 = TS.ensure({ toneShow: rt });
    var c2rt = (M2.cards || []).filter(function(x){ return x.id === 'ts2'; })[0] || {};
    var M3 = TS.ensure({});
    for (var i = 0; i < 26; i++) TS.makeCard(G, 'meet', {});
    return {safe:safe, err:err, noYmArch:!!noYm.archived, oldYmArch:!!oldYm.archived, ids:(tk.ids||[]).join(','),
      rtArch:!!c2rt.archived, rtLen:(M2.cards || []).length, ens: Array.isArray(M3 && M3.cards), capN: T.cards.length};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 旧档：缺 ym 的卡不归档不报错；有 ym 的往月卡照常归档；JSON 往返后 archived 保留；ensure 补 cards；卡数上限 24",
    !D.err && D.safe === true && D.noYmArch === false && D.oldYmArch === true && D.rtArch === true && D.ens === true && D.capN <= 24, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
