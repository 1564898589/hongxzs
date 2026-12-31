// probe-v21-dept.mjs —— V21-3：中央部门差异化玩法（专属行动 + 年度任务 + 调任切换）
// 用法：HX_BASE=http://127.0.0.1:8871/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-dept.mjs
// 4 个优先部门（发改 drc / 财政 mof / 组织 mohrss / 外事经贸 mofcom）+ 1 个一般部门（科技 most）各跑 3 年：
//   ① 行动集不同：getAvailableActions 里带 dp_ 的本部专属行动与部门一一对应
//   ② 年度任务：G.deptTask 年度推进/年底结算，3 年内有完成记录
//   ③ 结果不同：3 年后核心数值变化各不相同
//   ④ 调任切换：换部门后行动集与本部要务卡立刻换成新部门、任务进度重置
// 输出：_dev/v1.0-acceptance/out/v21_dept.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + JSON.stringify(d).slice(0, 420) : "")); };
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval(`(function(){
    window.__errs=[];
    window.onerror=function(m,s,l,c,e){window.__errs.push(String(m));};
    window.confirm=function(){return true;};
    startGame('county',515101,'P06');
    G.queue.length=0; G.screen=null;
    G.rank=10; G.ministry=DEPT_MAP.drc; G.dept='drc'; G.track=DEPT_MAP.drc.track; G.tenure=1;
    render();
    return true;
  })()`);
  await sleep(300);

  // ① 界面：部委阶段主屏出现「本部要务」卡 + 本部专属行动按钮；非部委阶段不出现
  const ui = await page.eval(`(function(){
    var card=document.getElementById('deptTask');
    var txt=card?card.textContent:'';
    var acts=[].slice.call(document.querySelectorAll('.action-grid .act')).map(function(b){return (b.textContent||'').trim().slice(0,20);});
    var dpActs=acts.filter(function(t){return /编制五年规划|审批重大项目|区域协调调度/.test(t);});
    var r={card:!!card, hasName:txt.indexOf('发展改革部')>=0, hasTask:txt.indexOf('年度任务')>=0, dpActs:dpActs.length, errs:window.__errs.slice(0,2)};
    return r;
  })()`);
  rec("ui.deptCard", ui.card && ui.hasName && ui.hasTask && ui.dpActs >= 3 && ui.errs.length === 0, ui);

  const out = await page.eval(`(function(){
    function run(dk,years,opt){
      return simSandbox(function(){
        var P=SIM_PERSONAS.balanced; _simPersona=P;
        var oToast=window.toast; window.toast=function(){};
        try{
          startGame(opt.origin||"county", opt.seed||777001, opt.home||"P06");
          simDrainUi(); setPace("full");
          G.rank=10; G.ministry=DEPT_MAP[dk]; G.dept=dk; G.track=DEPT_MAP[dk].track; G.tenure=1;
          G.queue.length=0; G.screen=null; G.pendingBudget=null;
          try{navbarHtml();}catch(e){}
          function acts(){
            var av=getAvailableActions();
            return (av.shown||[]).map(function(it){return {key:it.act.key,name:it.view.name,dept:it.act.requiredDepartment||""};});
          }
          var a0=acts();
          var dp0=a0.filter(function(x){return x.dept;});
          var card0=deptTaskCardHtml();
          var tc0=deptTaskCur();
          var st0={};Object.keys(G.stats).forEach(function(k){st0[k]=G.stats[k];});
          function clearObstacles(){
            var g=0;
            while(G&&!G.ended&&g++<40){
              if(G.queue&&G.queue.length){ simCloseHead(); continue; }
              if(G.screen){
                if(G.screen==="meetpick"){try{closeScreen();}catch(e){}}
                else if(G.screen==="meeting"){try{simMeetDrive();}catch(e){G.screen=null;}}
                else if(G.screen==="election"){try{simElectDrive();}catch(e){G.screen=null;}}
                else if(G.screen==="budget"){try{closeBudget();}catch(e){}}
                else {try{closeScreen();}catch(e){G.screen=null;}}
                continue;
              }
              if(G.pendingBudget){ if(!G.budget)G.budget=initBudget(); simBudgetFill(); try{confirmBudget();}catch(e){G.pendingBudget=null;} continue; }
              break;
            }
          }
          var myActs=deptActions().map(function(a){return a.key;});
          var yearsDone=0, logs=[];
          for(var yi=0; yi<years && G && !G.ended; yi++){
            var y0=G.year;
            clearObstacles();
            /* 本年度把本部专属行动各办两次（补足精力、每办完一格挪一格），够完成一份年度任务 */
            for(var rep=0;rep<2;rep++){
              myActs.forEach(function(k){
                clearObstacles();
                var gd=0;
                while(G&&!G.ended&&curTimeType()!=="day"&&gd++<6){
                  if(G.sched&&G.sched.cur>=monthCellsN())advanceMonth(); else advanceSlot();
                  clearObstacles();
                }
                if(!G||G.ended)return;
                var a=findAction(k);
                if(!a)return;
                if(G.energy<actCostOf(a)+4)G.energy=100;
                try{ perform(k); }catch(e){ logs.push("performErr:"+k+":"+String(e&&e.message||e)); }
                try{
                  if(G.sched&&G.sched.cur>=monthCellsN())advanceMonth();
                  else if(!(G.queue&&G.queue.length)&&!G.screen&&!G.pendingBudget)advanceSlot();
                }catch(eS){}
              });
            }
            clearObstacles();
            try{ simRunYears(1,{persona:"balanced"}); }catch(e){ logs.push("simErr:"+String(e&&e.message||e)); break; }
            yearsDone++;
            var D=G.deptTask||{};
            logs.push({y:G.year,p:D.p||0,done:!!D.done,idx:D.idx,tasksDone:(D.log||[]).filter(function(x){return x.done;}).length});
          }
          var a1=acts();
          var dp1=a1.filter(function(x){return x.dept;});
          var st1={};Object.keys(G.stats).forEach(function(k){st1[k]=Math.round((G.stats[k]-st0[k])*10)/10;});
          var D=G.deptTask||{};
          var doneN=(D.log||[]).filter(function(x){return x.done;}).length;
          var missN=(D.log||[]).filter(function(x){return x.miss;}).length;
          var card1=deptTaskCardHtml();
          /* 调任：换到另一个部门，看行动集/任务/卡片是否跟着换 */
          var other=(dk==="mof")?"drc":"mof";
          if(G.rank<9||G.rank>10)G.rank=10;   /* 3 年内升到副总理/总理的，回到部委档再验调任 */
          G.ministry=DEPT_MAP[other]; G.dept=other; G.track=DEPT_MAP[other].track;
          var dpAfter=acts().filter(function(x){return x.dept;}).map(function(x){return x.key;});
          var tcAfter=deptTaskCur();
          var cardAfter=deptTaskCardHtml();
          /* 非部委阶段：不应出现本部专属行动与本部要务卡 */
          G.rank=5; G.ministry=null; G.dept=null;
          var dpNon=acts().filter(function(x){return x.dept;});
          var cardNon=deptTaskCardHtml();
          return {
            dk:dk, yearsDone:yearsDone, ended:G&&G.ended?String(G.ended):null, rankEnd:G?G.rank:null,
            actsShown:a0.length, dp0:dp0.map(function(x){return x.key;}), dpNames:dp0.map(function(x){return x.name;}),
            card0:(card0.indexOf(DEPT_MAP[dk].n)>=0), task0:tc0?tc0.t.n:"", need0:tc0?tc0.t.need:0,
            doneN:doneN, missN:missN, log:D.log||[], statsDelta:st1, myActs:myActs,
            afterDept:other, dpAfter:dpAfter, taskAfter:tcAfter?tcAfter.t.n:"", cardAfter:(cardAfter.indexOf(DEPT_MAP[other].n)>=0),
            dpNon:dpNon.length, cardNon:cardNon, logs:logs.slice(0,10)
          };
        }catch(e){ return {dk:dk,err:String(e&&e.stack||e)}; }
        finally{ window.toast=oToast; }
      });
    }
    window.__V21D={run:run};
    return true;
  })()`);

  const plan = [
    { dk: "drc", seed: 777001, origin: "county", home: "P06" },
    { dk: "mof", seed: 4242, origin: "farmer", home: "P11" },
    { dk: "mohrss", seed: 8888, origin: "student", home: "P11" },
    { dk: "mofcom", seed: 777001, origin: "county", home: "P06" },
    { dk: "most", seed: 4242, origin: "farmer", home: "P11" }
  ];
  const rows = [];
  for (const p of plan) {
    const r = await page.eval(`window.__V21D.run(${JSON.stringify(p.dk)}, 3, ${JSON.stringify({ seed: p.seed, origin: p.origin, home: p.home })})`);
    if (r.err) { console.log("FAIL " + p.dk + " " + r.err); rows.push(r); continue; }
    rows.push(r);
    console.log(`  [dept] ${r.dk}: dpActs=${JSON.stringify(r.dp0)} names=${JSON.stringify(r.dpNames)} task0=${r.task0} doneN=${r.doneN} missN=${r.missN} delta=${JSON.stringify(r.statsDelta)} after=${r.afterDept}:${JSON.stringify(r.dpAfter)} taskAfter=${r.taskAfter}`);
  }
  const ok = rows.filter((r) => !r.err);
  rec("dept.actionSetDiffers", ok.length === 5 && new Set(ok.map((r) => r.dp0.join(","))).size === 5 && ok.every((r) => r.dp0.length >= 1 && r.dp0.every((k) => k.indexOf("dp_") === 0)), ok.map((r) => r.dp0));
  rec("dept.taskProgress", ok.length === 5 && ok.every((r) => r.doneN >= 1 && r.card0 && r.task0), ok.map((r) => ({ dk: r.dk, doneN: r.doneN, missN: r.missN, task0: r.task0 })));
  const sigs = ok.map((r) => JSON.stringify(r.statsDelta));
  rec("dept.resultsDiffer", ok.length === 5 && new Set(sigs).size >= 4, ok.map((r) => ({ dk: r.dk, delta: r.statsDelta })));
  rec("dept.transfer", ok.length === 5 && ok.every((r) => r.dpAfter.length >= 1 && r.dpAfter.join(",") !== r.dp0.join(",") && r.cardAfter && r.taskAfter && r.taskAfter !== r.task0), ok.map((r) => ({ dk: r.dk, after: r.afterDept, dpAfter: r.dpAfter, taskAfter: r.taskAfter })));
  rec("dept.nonDeptNone", ok.length === 5 && ok.every((r) => r.dpNon === 0 && r.cardNon === ""), ok.map((r) => ({ dk: r.dk, dpNon: r.dpNon, cardNon: r.cardNon })));

  const pass = res.filter(Boolean).length;
  fs.writeFileSync(OUT + "/v21_dept.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, pass, total: res.length, rows }, null, 1));
  console.log("SUMMARY " + pass + "/" + res.length);
}
