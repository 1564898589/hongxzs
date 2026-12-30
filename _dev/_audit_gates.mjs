// 事件门控 lint / 事件触发行动 / 事件重复（内置自检）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("document.readyState==='complete'", 30000);
  await page.eval("(function(){try{localStorage.clear();return 1}catch(e){return 0}})()");
  await page.goto(BASE);
  await page.waitFor("typeof startGame==='function'", 30000);
  const r = await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',515007,'P06');
    var out={};
    try{var g=debugCheckEventGates();out.gates={ok:g.ok,total:g.total,gated:g.gated,issues:(g.issues||[]).slice(0,20)};}catch(e){out.gates={ok:false,err:""+e};}
    try{var d=debugCheckEventDuplicates();out.dups={ok:d.ok,dupIds:d.dupIds.length,noChoices:d.noChoices.length,badCond:d.badCond,badExcl:d.badExcl.length,orphan:d.orphanFacts.length,gated:d.gated,total:d.total,lintIssues:(d.lintIssues||[]).slice(0,15)};}catch(e){out.dups={ok:false,err:""+e};}
    try{var eg=debugCheckEvGate();out.evGate=eg?{ok:!!eg.ok,flags:(eg.flags||[]).slice(0,10)}:{ok:false,err:"null"};}catch(e){out.evGate={ok:false,err:""+e};}
    return out;
  })()`);
  console.log("GATES " + JSON.stringify(r.gates));
  console.log("DUPS " + JSON.stringify(r.dups));
  console.log("EVGATE " + JSON.stringify(r.evGate));
}
