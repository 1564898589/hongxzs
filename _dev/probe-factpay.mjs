// 1.3.6 伏笔闭环探针：27 个原先落入 default 空睡的伏笔，逐个到点必须有下文、不抛错、状态不留脏数据
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (n, c, x) => { if (c) pass++; else { fail++; console.log("FAIL " + n + " " + JSON.stringify(x === undefined ? "" : x).slice(0, 700)); } };
  await page.goto(base);
  await page.waitFor("document.readyState==='complete'", 30000);
  await page.eval("(function(){try{localStorage.clear();return 1}catch(e){return 0}})()");
  await page.goto(base);
  await page.waitFor("typeof startGame==='function'", 30000);
  const r = await page.eval(`(function(){
    startGame('county', 930427, 'P06');
    G.queue = []; G.ended = null;
    var ids = Object.keys(FACT_PAYOFF);
    var unknown = ids.filter(function(k){ return typeof FACT_PAYOFF[k] !== 'object'; });
    var det = ids.filter(function(k){ return FACT_PAYOFF[k].p === null || FACT_PAYOFF[k].once === true || k === 'last_placements'; });
    // 1) 确定性伏笔：到点 100% 结算出册
    var detLeft = [];
    det.forEach(function(k){
      var n0 = G.facts.length, fired0 = G.fired.length;
      G.facts.push({id:k, title:"测"+k, detail:"d", kind:"severe", year:G.year-1, month:1, fireYear:G.year, dormant:0});
      var reps = [];
      try { resolveFacts(reps); } catch(e) { detLeft.push(k+":ERR:"+e.message); return; }
      var still = G.facts.some(function(f){return f.id===k;});
      var moved = G.fired.length > fired0;
      var wrote = reps.some(function(s){ return s.indexOf("测"+k)!==0; }); // 结算句是具体下文，不是默认套话
      if (still || !moved || !wrote) detLeft.push(k+":still="+still+",moved="+moved+",wrote="+wrote);
    });
    G.facts = G.facts.filter(function(f){ return ids.indexOf(f.id)<0; });
    // 2) 概率型伏笔：连续 30 年到点结算，全部最终了结（进 fired 或自然沉没出口），且不留 NaN
    var probLeft = [];
    ids.forEach(function(k){
      if (det.indexOf(k)>=0) return;
      G.facts.push({id:k, title:"测"+k, detail:"d", kind:FACT_PAYOFF[k].p, year:G.year, month:1, fireYear:G.year, dormant:0});
      for (var y=0; y<30 && G.facts.some(function(f){return f.id===k;}); y++) {
        G.facts.forEach(function(f){ if (f.id===k) f.fireYear = G.year; });
        try { resolveFacts([]); } catch(e) { probLeft.push(k+":ERR:"+e.message); break; }
        G.year += 1; G.age += 1; G.month = 12; // 触发环境推进但只跑一次结算
      }
      if (G.facts.some(function(f){return f.id===k;})) probLeft.push(k+":never-settled");
    });
    var badNums = [];
    ["trust","achievement","popularity","integrity","peers","audit","suspicion","safety","petition"].forEach(function(kk){
      if (G.stats && kk in G.stats && !isFinite(G.stats[kk])) badNums.push("stats."+kk);
      if (G.hidden && kk in G.hidden && !isFinite(G.hidden[kk])) badNums.push("hidden."+kk);
    });
    return {total:ids.length, unknown:unknown, detLeft:detLeft, probLeft:probLeft, badNums:badNums, firedN:G.fired.length};
  })()`);
  ok("27 笔先前空睡的伏笔全部登记了结算规则", r.total === 27 && r.unknown.length === 0, r);
  ok("确定性伏笔（正面交接/冷水三笔等）到点一次结算出册并写出专属下文", r.detLeft.length === 0, r.detLeft);
  ok("概率型伏笔在 30 年内全部了结、不抛错、不留 NaN", r.probLeft.length === 0 && r.badNums.length === 0, { left: r.probLeft, nan: r.badNums });
  console.log("SUMMARY probe-factpay " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
