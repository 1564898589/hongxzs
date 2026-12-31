// probe-v21-pacing.mjs —— V21 测试A基线：标准晋升路线节奏实测（年数→各层级、决策点计数、现实时长估算）
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-pacing.mjs
// 输出：_dev/v1.0-acceptance/out/v21_pacing.json（不写 v1.0-audit）
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval(`(function(){
    window.__PC={};
    var oStep=window.simStepAction, oEv=window.simCloseHead, oAdm=window.simAdminDrive, oMo=window.advanceMonth, oMeet=window.simMeetDrive;
    function reset(){ window.__PC={steps:0,events:0,admins:0,months:0,meets:0,rows:[]}; }
    window.__pcReset=reset;
    window.simStepAction=function(){ var r=oStep.apply(this,arguments); if(r)window.__PC.steps++; return r; };
    window.simCloseHead=function(){ var r=oEv.apply(this,arguments); if(r)window.__PC.events++; return r; };
    window.simAdminDrive=function(){ var r=oAdm.apply(this,arguments); if(r)window.__PC.admins++; return r; };
    window.simMeetDrive=function(){ window.__PC.meets++; return oMeet.apply(this,arguments); };
    window.advanceMonth=function(){ window.__PC.months++; var r=oMo.apply(this,arguments); try{ window.__PC.rows.push({y:G.year,absY:absYear(),rank:G.rank,age:G.age,month:G.month}); }catch(e){} return r; };
    window.__pcRun=function(years,opt){
      reset();
      var t0=Date.now();
      var rep=debugSimulateYears(years,opt);
      var pc=window.__PC;
      return {ms:Date.now()-t0,rep:{ended:rep.ended,rank:rep.rankEnd,stopped:rep.stopped,at:rep.at},
        steps:pc.steps,events:pc.events,admins:pc.admins,meets:pc.meets,months:pc.months,rows:pc.rows};
    };
    return true;
  })()`);
  const plan = [
    { years: 60, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } },
    { years: 60, opt: { persona: "steady", origin: "farmer", seed: 4242, home: "P11" } },
    { years: 60, opt: { persona: "party", origin: "student", seed: 8888, home: "P11" } }
  ];
  const out = [];
  for (const p of plan) {
    const r = await page.eval(`window.__pcRun(${p.years}, ${JSON.stringify(p.opt)})`);
    const rows = r.rows || [];
    const first = (fn) => { const x = rows.find(fn); return x ? x.absY : null; };
    const startAbs = rows.length ? rows[0].absY : null;
    const relY = (abs) => (abs == null || startAbs == null ? null : abs - startAbs);
    const milestones = {
      ke: relY(first((x) => x.rank >= 2)), // 正科（镇长）
      chu: relY(first((x) => x.rank >= 4)), // 正处（县长）
      ting: relY(first((x) => x.rank >= 6)), // 正厅（市长）
      shengbu: relY(first((x) => x.rank >= 8)), // 正部（省长）
      fuguo: relY(first((x) => x.rank >= 11)), // 副国（副总理）
      zhengguo: relY(first((x) => x.rank >= 12)), // 正国（总理/主席/总议事长）
      top: relY(first((x) => x.rank >= 14))
    };
    const decisions = r.steps + r.events + r.meets + r.admins;
    const s = {
      opt: p.opt, ms: r.ms, ended: r.rep.ended, rankEnd: r.rep.rank, stopped: r.rep.stopped, at: r.rep.at,
      startAbs, endAbs: rows.length ? rows[rows.length - 1].absY : null,
      months: r.months, steps: r.steps, events: r.events, meets: r.meets, admins: r.admins, decisions,
      perMonth: r.months ? +(decisions / r.months).toFixed(2) : null,
      milestones,
      estHours10s: +(decisions * 10 / 3600).toFixed(2),
      estHours20s: +(decisions * 20 / 3600).toFixed(2),
      estHours8s: +(decisions * 8 / 3600).toFixed(2)
    };
    out.push(s);
    console.log(`  [A] ${p.opt.persona}/${p.opt.origin}/${p.opt.seed}: ${s.ms}ms months=${s.months} rankEnd=${s.rankEnd} ended=${s.ended || "-"} steps=${s.steps} events=${s.events} meets=${s.meets} admins=${s.admins} decisions=${s.decisions} perMonth=${s.perMonth} ms=${JSON.stringify(milestones)} est@10s=${s.estHours10s}h @20s=${s.estHours20s}h`);
  }
  fs.writeFileSync(OUT + "/v21_pacing.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, out }, null, 1));
  console.log("SUMMARY " + out.length + "/" + plan.length);
}
