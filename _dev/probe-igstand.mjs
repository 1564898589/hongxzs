import { writeFileSync } from "node:fs";
// 0.93.92 门路：场合声望按对应摊减免 infoGate 三渠道核实成本
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515087,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.infoGate && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay,.hs-modal').forEach(function(o){o.remove();});return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], IG = HX.infoGate, p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.92';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='门路', lead:pn.lead.slice(-1), nw:k.new||0, tn:k.tune||0, fn: typeof IG.standCosts === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.92「门路」公告置顶且版本无关、standCosts 导出",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.nw >= 2 && A.tn >= 2 && A.fn, A);

  /* B. 零声望：原成本与原按钮文案不变、无门路条 */
  const B = await page.eval(`(function(){try{
    var IG = HX.infoGate, TS = HX.toneShow, T = TS.ensure(G);
    T.stand.meet=0; T.stand.inspect=0; T.stand.banquet=0; T.stand.approve=0;
    G.energy = 80; G.conn = 10;
    var sc = IG.standCosts(G);
    var html = IG.bodyHtml();
    return {sc: sc, wL: IG.verifyWhy(G, 'finance', 'ledger'), wF: IG.verifyWhy(G, 'environment', 'field'),
      hasPerkHtml: html.indexOf('ig-stand-perk') >= 0,
      bL: html.indexOf('调台账 · 7精力') >= 0, bF: html.indexOf('实地暗访 · 12精力') >= 0, bI: html.indexOf('内线透底 · 5精力/2人脉') >= 0};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 零声望时 standCosts 为 12/7/5/2 无 perks，核实按钮仍显示原成本且无门路提示条",
    !B.err && B.sc.fieldE === 12 && B.sc.ledgerE === 7 && B.sc.insiderE === 5 && B.sc.insiderC === 2 && B.sc.perks.length === 0 &&
    B.wL === "" && B.wF === "" && !B.hasPerkHtml && B.bL && B.bF && B.bI, B);

  /* C. 场合专属：交办批复减台账、迎检述职减暗访，饭局 tier 1 不减内线；meet=10 不影响 */
  const C = await page.eval(`(function(){try{
    var TS = HX.toneShow, IG = HX.infoGate, T = TS.ensure(G);
    T.stand.meet=10; T.stand.inspect=10; T.stand.banquet=3; T.stand.approve=6;
    return {sc: IG.standCosts(G)};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 场合专属映射：approve 6 → 台账精力 6，inspect 10 → 暗访精力 10；banquet 3（tier1）不减人脉，meet 10 无成本效果",
    !C.err && C.sc.ledgerE === 6 && C.sc.fieldE === 10 && C.sc.insiderE === 5 && C.sc.insiderC === 2 && C.sc.perks.length === 2, C);

  /* D. 实扣三渠道：暗访扣 10 精力、台账扣 6 精力、饭局 tier3 后内线扣 4 精力 1 人脉 */
  const D = await page.eval(`(function(){try{
    var TS = HX.toneShow, IG = HX.infoGate, T = TS.ensure(G);
    // 先备一名好感足够的内线熟人
    var npc = (G.world.npcs||[]).filter(function(n){return n && n.status==='active' && n.alive!==false;})[0];
    var npcOk = false;
    if (npc && rootGetRel(npc.id)) { rootGetRel(npc.id).like = 50; npcOk = true; }
    function rootGetRel(id){ return typeof getRel === 'function' ? getRel(id) : (G.rel && G.rel[id]); }

    T.stand.approve=6; T.stand.inspect=10; T.stand.banquet=3; T.stand.meet=0;
    G.energy = 50; G.conn = 10;
    var rF = IG.verify(G, 'environment', 'field'), eAfterF = G.energy;
    var rL = IG.verify(G, 'finance', 'ledger'), eAfterL = G.energy;

    T.stand.banquet = 10; // tier 3
    var sc3 = IG.standCosts(G), eBefore = G.energy, cBefore = G.conn;
    var rI = IG.verify(G, 'petition', 'insider');
    return {npcOk: npcOk, rF: {ok:rF.ok, costE:rF.costE, st: G.infoGate.verified.environment.st}, dF: 50 - eAfterF,
      rL: {ok:rL.ok, costE:rL.costE, st: G.infoGate.verified.finance.st}, dL: eAfterF - eAfterL,
      sc3: sc3, rI: {ok:rI.ok, costE:rI.costE, costC:rI.costC, st: G.infoGate.verified.petition.st}, dI_E: eBefore - G.energy, dI_C: cBefore - G.conn};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 实扣验证：暗访实扣 10 精力把握 96、调台账实扣 6 精力把握 91、饭局一言九鼎后内线实扣 4 精力 1 人脉把握 94",
    !D.err && D.npcOk && D.rF.ok && D.rF.costE === 10 && D.dF === 10 && D.rF.st === 96 &&
    D.rL.ok && D.rL.costE === 6 && D.dL === 6 && D.rL.st === 91 &&
    D.sc3.insiderE === 4 && D.sc3.insiderC === 1 && D.rI.ok && D.rI.costE === 4 && D.rI.costC === 1 &&
    D.dI_E === 4 && D.dI_C === 1 && D.rI.st === 94, D);

  /* E. 动态精力门槛与弹层 UI 提示 */
  const E = await page.eval(`(function(){try{
    var IG = HX.infoGate, T = HX.toneShow.ensure(G);
    T.stand.approve=10; T.stand.inspect=6; T.stand.banquet=10; T.stand.meet=0;
    G.infoGate.cool = {}; G.energy = 5;
    var wLow = IG.verifyWhy(G, 'finance', 'ledger'); // approve tier3 → 5，恰好够
    G.energy = 4;
    var w4 = IG.verifyWhy(G, 'finance', 'ledger'); // 4 < 5
    G.energy = 80;
    IG.openDom('finance');
    var perk = document.querySelector('#hxInfoGateOv .ig-stand-perk');
    var btnL = document.querySelector('#hxInfoGateOv .ig-vbtn[data-ch="ledger"]');
    var btnF = document.querySelector('#hxInfoGateOv .ig-vbtn[data-ch="field"]');
    var btnI = document.querySelector('#hxInfoGateOv .ig-vbtn[data-ch="insider"]');
    return {wLow: wLow, w4: w4, hasPerk: !!perk, perkTxt: perk ? perk.textContent : '',
      lTxt: btnL ? btnL.textContent : '', fTxt: btnF ? btnF.textContent : '', iTxt: btnI ? btnI.textContent : ''};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 精力门槛按减免后计算（5 精力可调台账、4 精力提示「精力不足 5」），弹层门路条与三按钮文案显示 5/11/4+1",
    !E.err && E.wLow === "" && E.w4 === "精力不足 5" && E.hasPerk &&
    E.perkTxt.indexOf("交办批复声望") >= 0 && E.perkTxt.indexOf("迎检述职声望") >= 0 && E.perkTxt.indexOf("饭局敬酒声望") >= 0 &&
    E.lTxt.indexOf("5精力") >= 0 && E.fTxt.indexOf("11精力") >= 0 && E.iTxt.indexOf("4精力/1人脉") >= 0, E);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const F = await page.eval(`(function(){try{
    HX.infoGate.openDom('finance');
    var ov = document.getElementById('hxInfoGateOv'), perk = ov.querySelector('.ig-stand-perk');
    var pr = perk ? perk.getBoundingClientRect() : null;
    return {ovSW: ov.scrollWidth, winW: window.innerWidth, hasPerk: !!perk, perkRight: pr ? pr.right : 99999};
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 150));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_igstand_m.png", Buffer.from(s.data, "base64"));
  ok("F1 手机 390px 下门控弹层与门路提示条不横向溢出",
    !F.err && F.hasPerk && F.ovSW <= F.winW + 1 && F.perkRight <= F.winW + 1, F);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
