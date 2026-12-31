// 1.3.8 第5批：NPC 多罪并罚判决书 + 玩家刑事司法链（罪名/事实/并罚/附加刑/二审/结局判决书）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 700)); } };

  const A = await page.eval(`(() => {
    startGame('county', 515007, 'P06');
    G.queue = [];
    var cands = G.world.npcs.filter(function (x) { return x.alive && x.status === 'active' && !x.close && x.id !== PC_ID; });
    var p = cands[0], p2 = cands[1];
    var id = p.id;
    HX.worldArc.judicial(id, 'sue', { year: G.year });
    HX.worldArc.judicial(id, 'trial', { year: G.year });
    var rec1 = HX.worldArc.record(id);
    var sue = (rec1.judicial || []).filter(function (x) { return x.stage === 'sue'; })[0] || {};
    var tri = (rec1.judicial || []).filter(function (x) { return x.stage === 'trial'; })[0] || {};
    HX.worldArc.judicial(id, 'convicted', { year: G.year, multi: true });
    var rec2 = HX.worldArc.record(id);
    var st2 = rec2.status, jb2 = !!rec2.jail, yrs2 = rec2.sentenceYears;
    var cj = (rec2.judicial || []).filter(function (x) { return x.stage === 'convicted'; })[0] || {};
    var det = String(cj.detail || '');
    var m1 = /以(.+?)判处有期徒刑(\\d+)年/.exec(det);
    var mExec = /决定执行[^。]*?有期徒刑(\\d+)年/.exec(det);
    var nSent = (det.match(/判处有期徒刑/g) || []).length;
    var rec3 = HX.worldArc.record(id);
    HX.worldArc.judicial(id, 'verdict_eff', { year: G.year });
    var rec4 = HX.worldArc.record(id);
    /* 显式单罪 */
    var id2 = p2.id;
    HX.worldArc.judicial(id2, 'convicted', { year: G.year, crime: '受贿罪', years: 6 });
    var recS = HX.worldArc.record(id2);
    var cjs = (recS.judicial || []).filter(function (x) { return x.stage === 'convicted'; })[0] || {};
    /* 通报 */
    var nt = null;
    try { nt = HX_NOTICE.buildNpcNotice(p, 'convicted'); } catch (e) { nt = { err: String(e) }; }
    return { sueDet: String(sue.detail || ''), triDet: String(tri.detail || ''), det: det, m1: m1 && m1.slice(1), mExec: mExec && mExec[1], nSent: nSent,
      status: st2, jailBefore: jb2, years: yrs2, crimeType: rec2.crimeType,
      notEff: /判决尚未生效/.test(det) && /上诉/.test(det),
      hasFine: /罚金/.test(det), hasExtra: /剥夺政治权利|没收/.test(det), hasCounts: /数罪并罚/.test(det),
      jailAfter: !!(rec4.jail && rec4.jail.years), jailYears: rec4.jail && rec4.jail.years, stAfter: rec4.status,
      single: { det: String(cjs.detail || ''), ok: /以受贿罪判处有期徒刑6年/.test(String(cjs.detail || '')) && /判决尚未生效/.test(String(cjs.detail || '')) && /上诉/.test(String(cjs.detail || '')) },
      notice: nt ? { title: nt.title, body: nt.body, err: nt.err } : null };
  })()`);
  ok("A1 侦查/起诉/审判阶段不写罪名与刑期", !/判处|受贿罪|贪污罪|故意杀人罪/.test(A.sueDet + A.triDet), { sue: A.sueDet, tri: A.triDet });
  ok("A2 多罪并罚判决：数罪并罚+各罪刑期+决定执行刑期，仅一次「判处有期徒刑」", A.nSent === 1 && A.hasCounts && A.hasFine && A.hasExtra && A.m1 && A.m1[0].indexOf("、") > 0 && A.mExec && A.m1[1] === A.mExec, { m1: A.m1, mExec: A.mExec, nSent: A.nSent, det: A.det.slice(0, 220) });
  ok("A3 一审未生效不标服刑，生效后交付执行且刑期一致", A.status === "convicted" && A.jailBefore === false && A.notEff && A.jailAfter && A.jailYears === A.years && A.stAfter === "jailed", { st: A.status, jb: A.jailBefore, ja: A.jailAfter, jy: A.jailYears, y: A.years });
  ok("A4 显式单罪参数被尊重（受贿罪6年）", A.single.ok, A.single);
  ok("A5 一审通报含罪名刑期且无 undefined", A.notice && !A.notice.err && /判处有期徒刑\d+年/.test(A.notice.body) && /尚未生效/.test(A.notice.body) && A.notice.body.indexOf("undefined") < 0, A.notice && { t: A.notice.title, b: String(A.notice.body).slice(0, 180) });

  const B = await page.eval(`(() => {
    startGame('county', 515007, 'P06');
    G.queue = [];
    G.flags.crimes = [];
    playerCrimeAdd('poison', { id: 'scP1', target: 'n9', tname: '张三' });
    playerCrimeAdd('fabricate', { id: 'scF1', target: 'n8', tname: '李四' });
    var plan = playerCaseBuild();
    var out = { plan: plan, nCrimes: (G.flags.crimes || []).length };
    G.hidden.suspicion = 60;
    playerCaseTick();
    var c = G.flags.crimeCase;
    out.started = !!c && c.stage === 'investigate';
    function adv(mo) { G.month += mo; while (G.month > 12) { G.month -= 12; G.year++; } }
    adv(2); playerCaseTick(); out.stage1 = c && c.stage;
    adv(2); playerCaseTick(); out.stage2 = c && c.stage;
    adv(1); playerCaseTick(); out.stage3 = c && c.stage;
    var tip = (G.queue || []).filter(function (q) { return q && q.tip && q.tip.title === '刑事判决书'; })[0];
    out.tip = tip ? { msg: tip.tip.msg, html: tip.tip.html } : null;
    adv(2); playerCaseTick(); out.stage4 = c && c.stage;
    adv(1); playerCaseTick();
    out.stage5 = c && c.stage;
    out.ended = G.ended; out.reason = G.endReason || '';
    out.card = playerJudgmentCardHtml();
    return out;
  })()`);
  ok("B1 犯罪行为账本：下毒→故意杀人罪、构陷→诬告陷害罪，罪名与事实成型", B.nCrimes === 2 && B.plan && B.plan.counts.length === 2 && B.plan.crimeList.indexOf("故意杀人罪") >= 0 && B.plan.crimeList.indexOf("诬告陷害罪") >= 0 && B.plan.years >= 10 && B.plan.years <= 20 && /张三/.test(B.plan.fact) && /李四/.test(B.plan.fact), { plan: B.plan });
  ok("B2 程序推进：立案侦查→审查起诉→提起公诉→一审宣判", B.started && B.stage1 === "sue" && B.stage2 === "trial" && B.stage3 === "convicted", { s: [B.started, B.stage1, B.stage2, B.stage3] });
  ok("B3 一审判决书卡：写明罪名、各罪刑期、数罪并罚、附加刑与上诉权", !!B.tip && /刑事判决书/.test(B.tip.msg) && /故意杀人罪/.test(B.tip.msg) && /诬告陷害罪/.test(B.tip.msg) && /数罪并罚/.test(B.tip.msg) && /剥夺政治权利/.test(B.tip.msg) && /上诉/.test(B.tip.msg) && /张三/.test(B.tip.msg) && /数罪并罚/.test(B.tip.html), B.tip && B.tip.msg.slice(0, 200));
  ok("B4 上诉→二审维持→交付执行并以「落马」结局，结局理由写明罪名刑期", B.stage4 === "appeal" && B.stage5 === "final" && B.ended === "fall" && /故意杀人罪/.test(B.reason) && /有期徒刑\d+年/.test(B.reason) && /维持原判/.test(B.reason), { s4: B.stage4, s5: B.stage5, ended: B.ended, reason: B.reason });
  ok("B5 结局屏挂出刑事判决书卡", /刑事判决书/.test(B.card) && /数罪并罚/.test(B.card) && /剥夺政治权利/.test(B.card), String(B.card).slice(0, 160));

  const C = await page.eval(`(() => {
    startGame('county', 515007, 'P06');
    G.queue = [];
    G.flags.crimes = [];
    G.flags.crimeCase = null;
    var t = G.world.npcs.filter(function (x) { return x.alive && x.id !== PC_ID; })[0];
    schemeAftermath({ id: 'scZ1', key: 'poison', name: '下毒', tname: t.name, target: t.id, months: 3, power: 60 }, true);
    var has1 = (G.flags.crimes || []).some(function (c) { return c.kind === 'murder' && c.tname === t.name; });
    var before = (G.flags.crimes || []).length;
    if (G.schemeAfter) G.schemeAfter.length = 0;
    schemeLater('grave_old', { id: 'scZ1', key: 'poison', name: '下毒', tname: t.name, target: t.id }, 14);
    G.year += 2; schemesAfterTick();
    var after = (G.flags.crimes || []).length;
    return { has1: has1, before: before, after: after, susp: G.hidden.suspicion || 0 };
  })()`);
  ok("C1 计谋得手即入犯罪账本，旧事重提不重复记账", C.has1 && C.before === 1 && C.after === 1, C);

  console.log("SUMMARY pass=" + pass + " fail=" + fail + " total=" + (pass + fail));
}
