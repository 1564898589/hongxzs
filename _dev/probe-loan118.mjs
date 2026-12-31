// 1.1.8 银行贷款记账守恒回归：余额不足零扣款、递增台账键不撞 dup、部分月供只把未收差额记欠缴、
// 计息等额本息摊还（remain 减排期本金、差额进 arrears），补缴清 arrears 不二次扣 remain、总负债含 remain+arrears、结清状态与存读档往返。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-loan118.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
const ok = (name, cond, info) => {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); }
};

export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("typeof startGame==='function' && window.HX && HX.wealth", 30000);

  const r = await page.eval(`(function(){
    try {
      return simSandbox(function(){
        startGame('county',515118,'P06'); G.queue=[]; G.screen=null;
        var W = HX.wealth, out = {};
        function freshLoan(principal, termMo, bal) {
          G.wealth = null;
          var w = W.ensure(G);
          w.loans = []; w.credit.score = 780;
          w.cash = 0; w.demand = bal || 0;
          w.ledger.length = 0; w.hist.length = 0;
          var ap = W.applyLoan(G, 'consumer', principal, termMo);
          if (!ap.ok) return { err: ap.err };
          // 放款进了 demand，测试前把余额精确重置为 bal，避免把放款余额误算成可还款来源
          w.demand = bal || 0; w.cash = 0; w.ledger.length = 0;
          return { L: w.loans[0], W: w };
        }
        function stepMonth(w) {
          G.month++; if (G.month > 12) { G.month = 1; G.year++; G.age++; }
          var mark = w.ledger.length;
          HX.wealth.monthTick(G);
          var s = 0;
          for (var i = mark; i < w.ledger.length; i++) {
            var e = w.ledger[i];
            if (e && e.ty === "loanpay") s += e.amt;
          }
          return Math.round(s * 100) / 100;
        }

        // 1. 余额不足点提前结清：一分不扣、债务不变、返回 ok:false
        var a = freshLoan(24000, 24, 8000);
        if (a.err) return { err: "setup1:" + a.err };
        var L1 = a.L, w1 = a.W;
        var r0 = L1.remain, a0 = L1.arrears;
        var pp1 = W.prepayLoan(G, L1.id);
        out.zeroPrepay = pp1.ok === false && (w1.demand + w1.cash) === 8000 && L1.remain === r0 && L1.arrears === a0;

        // 2. 补足余额后同月重试提前结清：成功、不撞 dup、状态 paid、负债清零
        w1.demand = 40000;
        var pp2 = W.prepayLoan(G, L1.id);
        out.retryPrepay = pp2.ok === true && L1.status === "paid" && L1.remain === 0 && L1.arrears === 0 && (w1.demand + w1.cash) >= 0;
        var nwPaid = W.netWorth(G);
        out.paidNetWorthClean = isFinite(nwPaid);

        // 3. 余额不足补缴欠款：一分不扣；补足后同月重试成功且 remain 不被二次扣减
        var b = freshLoan(24000, 24, 50000);
        if (b.err) return { err: "setup2:" + b.err };
        var L2 = b.L, w2 = b.W;
        // 连续两个月只给半期月供，制造欠缴
        for (var m = 0; m < 2; m++) {
          w2.cash = 0; w2.demand = Math.round(L2.monthly * 50) / 100;
          stepMonth(w2);
        }
        var arr2 = L2.arrears, rem2 = L2.remain, dueArr = Math.round(arr2 * 105) / 100;
        out.arrearsCreated = arr2 > 0 && rem2 < 24000;
        w2.demand = dueArr * 0.4; w2.cash = 0;
        var pa1 = W.payArrears(G, L2.id);
        out.zeroArrears = pa1.ok === false && Math.abs((w2.demand + w2.cash) - dueArr * 0.4) < 0.02 && L2.arrears === arr2;
        w2.demand = dueArr + 500; w2.cash = 0;
        var balBeforePa = w2.demand + w2.cash;
        var pa2 = W.payArrears(G, L2.id);
        out.retryArrears = pa2.ok === true && L2.arrears === 0 && L2.remain === rem2 && Math.abs((w2.demand + w2.cash) - (balBeforePa - dueArr)) < 0.02;

        // 4. 部分月供守恒：remain+arrears 只减实扣 got（用 loanpay 台账核对实扣额）
        var c = freshLoan(24000, 24, 50000);
        if (c.err) return { err: "setup3:" + c.err };
        var L3 = c.L, w3 = c.W;
        w3.cash = 0; w3.demand = Math.round(L3.monthly * 60) / 100;
        var liab0 = L3.remain + L3.arrears;
        var gotLedger = stepMonth(w3);
        var liab1 = L3.remain + L3.arrears;
        out.partialConserve = Math.abs((liab0 + (L3.lastInt || 0) - gotLedger) - liab1) < 0.05 && L3.arrears > 0 && gotLedger < L3.monthly;
        out.partialDetail = { liab0: liab0, liab1: liab1, got: gotLedger, monthly: L3.monthly, remain: L3.remain, arrears: L3.arrears };

        // 5. netWorth 同时扣 remain 与 arrears
        G.wealth.stocks && (G.wealth.stocks = []);
        var nw0 = W.netWorth(G);
        var savedArr = L3.arrears, savedRem = L3.remain;
        L3.arrears = 0;
        var nwNoArr = W.netWorth(G);
        L3.arrears = savedArr; L3.remain = 0;
        var nwNoRem = W.netWorth(G);
        L3.remain = savedRem;
        out.netWorthParts = Math.abs((nwNoArr - nw0) - savedArr) < 0.05 && Math.abs((nwNoRem - nw0) - savedRem) < 0.05;

        // 6. 最后一期只剩欠缴时，补缴清欠即置 paid 且不再计息重复收
        L3.remain = 0; L3.arrears = 500; L3.status = "active";
        w3.demand = 2000; w3.cash = 0;
        var pa3 = W.payArrears(G, L3.id);
        out.tailPaid = pa3.ok === true && L3.status === "paid" && L3.remain === 0 && L3.arrears === 0;

        // 7. 存读档往返 G.wealth 不变
        var d = freshLoan(36000, 36, 30000);
        var L4 = d.L, w4 = d.W;
        w4.demand = 200; stepMonth(w4);
        var txt = grabSaveText(G), back = inflateSave(JSON.parse(txt));
        var bw = back.wealth && back.wealth.loans && back.wealth.loans[0];
        out.saveRoundtrip = !!bw && bw.remain === L4.remain && Math.abs(bw.arrears - L4.arrears) < 0.001 && bw.status === L4.status;
        return out;
      });
    } catch (e) { return { err: String(e && e.stack || e) }; }
  })()`);

  if (r && r.err) ok("运行无异常", false, r);
  else {
    ok("余额不足提前结清：ok:false 且一分不扣、债务不变", r.zeroPrepay === true, r);
    ok("补足余额同月重试提前结清：成功、不撞 dup、paid 结清", r.retryPrepay === true, r);
    ok("制造逾期后欠缴入账且排期本金已划出", r.arrearsCreated === true, r);
    ok("余额不足补缴欠款：ok:false 且一分不扣、欠缴不变", r.zeroArrears === true, r);
    ok("补足后同月补缴欠款成功：清 arrears 且不二次扣 remain、现金扣款精确", r.retryArrears === true, r);
    ok("部分月供计息守恒：remain+arrears 恰变当期利息减实扣额（台账核对）且差额进欠缴", r.partialConserve === true, r.partialDetail);
    ok("净资产把 remain 与 arrears 都计入负债", r.netWorthParts === true, r);
    ok("最后一期只剩欠缴时补缴即 paid 结清", r.tailPaid === true, r);
    ok("贷款账本存读档往返一致", r.saveRoundtrip === true, r);
  }
  console.log("SUMMARY probe-loan118 " + pass + "/" + (pass + fail));
  if (fail) throw new Error("probe-loan118 failed: " + fail);
}
