// 1.3.6 预算授权当场执行探针：手动档点「授权本年自动预算」立即编算提交、关屏、留回执、不弹原生 confirm、不重复提交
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
    startGame('county', 930611, 'P06');
    G.queue = []; G.ended = null; G.pace = 'fine'; G.paceHold = false;
    G.budget = null; G.pendingBudget = true; G.budgetAuthYear = 0;
    openBudget();
    var confs = 0, _oc = window.confirm;
    window.confirm = function(){ confs++; return false; }; // 若误弹原生框就拒绝，预算将提不上
    var b0 = G.budget ? budgetUsed() : -1, tot = G.budget ? G.budget.total : -1;
    try { paceBudgetPreauthToggle(); } finally { window.confirm = _oc; }
    var r1 = {applied: !!(G.budget && G.budget.applied), pending: G.pendingBudget, screen: G.screen,
      authY: G.budgetAuthYear, year: G.year, confs: confs, used: budgetUsed(), tot: G.budget.total,
      log0: G.paceLog && G.paceLog[0] ? G.paceLog[0].t : "", b0: b0, tot0: tot};
    // 重复点：不应二次扣钱或重复结算 fx（比较财政/政绩不变）
    var fin0 = JSON.stringify(G.local) + "|" + JSON.stringify(G.stats) + "|" + G.fired.length;
    window.confirm = function(){ confs++; return false; };
    try { paceBudgetPreauthToggle(); } finally { window.confirm = _oc; }
    r1.noResubmit = (fin0 === (JSON.stringify(G.local) + "|" + JSON.stringify(G.stats) + "|" + G.fired.length)) && confs === 0;
    // 撤销未落笔的授权：把状态置回未提交（模拟另一年未提交时点两下）
    G.budget = null; G.pendingBudget = true; G.budgetAuthYear = 0; G.pace = 'full'; G.screen = null;
    G.budgetAuthYear = G.year; // 先置授权但未提交
    paceBudgetPreauthToggle(); // 点一下 = 撤销授权
    r1.revokeOk = (G.budgetAuthYear === 0 && (!G.budget || !G.budget.applied));
    return r1;
  })()`);
  ok("手动档点「授权本年自动预算」当场编算提交（不弹 confirm）、关预算屏、留回执、档位落满",
    r.applied === true && r.pending === false && r.screen === null && r.authY === r.year && r.confs === 0
    && r.used === r.tot && r.tot > 0 && r.log0.indexOf("财政预算") >= 0, r);
  ok("已提交后重复点授权不会二次扣款或二次结算", r.noResubmit === true, r);
  ok("预算未落笔时再点一次可撤销授权", r.revokeOk === true, r);
  console.log("SUMMARY probe-budgetauto " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
