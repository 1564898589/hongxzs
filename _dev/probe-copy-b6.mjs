// probe-copy-b6.mjs —— 批6 文案拍板落地：文案-1/2/3 + 基金专名/代码
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) { pass++; console.log("PASS " + name); }
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); }
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  const R = await page.eval(`(function(){try{
    startGame('township', 993101, 'P01');
    G.screen=null; G.queue.length=0;
    function cap(fn){
      var toasts=[], _t=window.toast;
      window.toast=function(m){toasts.push(String(m));};
      try{ fn(); } finally { window.toast=_t; }
      return toasts;
    }
    function pick(filter){
      for(var i=0;i<ACTIONS.length;i++){
        var a=ACTIONS[i];
        if(!a||a.top||a.open==='meeting')continue;
        if(a.time==='day'||a.time==='night')continue;
        if(filter(a))return a;
      }
      return null;
    }
    var out={};
    // ---- 文案-2：在押期间政策/外交禁用原因 ----
    G.flags.crimeCase={stage:'investigate',nextAt:G.year*12+G.month+2,y:absYear(),m:G.month};
    var iid=(HX.intlData&&HX.intlData.COUNTRIES&&HX.intlData.COUNTRIES[0])?HX.intlData.COUNTRIES[0].id:null;
    out.intlWhy = iid ? (HX.intl.canAct(G,iid,'visit')||{}).why : null;
    out.polWhy = (HX.policy.canOp(G,null,'proposeNew','x')||{}).why;
    // ---- 文案-1：在押时 perform 显示「这纸文件落不到你手里」而非「精神…」 ----
    var aCust=pick(function(a){return !(a.cost<0);});
    G.queue.length=0; G.screen=null; G.energy=100;
    out.custToasts = aCust ? cap(function(){ perform(aCust.key); }) : ['NO_ACTION'];
    out.custE0 = G.energy;
    // ---- 文案-1：制度门禁（职级不够）显示真实原因 ----
    G.flags.crimeCase=null;
    var rk0=G.rank;
    G.rank=5; G.track=trackForRole(5);
    var aGate=null, gWhy='';
    for(var gi=0;gi<ACTIONS.length&&!aGate;gi++){
      var ga=ACTIONS[gi];
      if(!ga||ga.top||ga.open==='meeting'||ga.cost<0)continue;
      if(ga.time==='day'||ga.time==='night')continue;
      var gav=(typeof actionView==='function')?(actionView(ga)||ga):ga;
      var gres=null; try{ gres=actionGate(gav||ga, actionContext()); }catch(e){}
      if(gres&&!gres.ok&&gres.blockedReason&&gres.blockedReason!=='这纸文件落不到你手里'){ aGate=ga; gWhy=gres.blockedReason; }
    }
    G.queue.length=0; G.screen=null; G.energy=100;
    out.gateKey = aGate?aGate.key:null;
    out.gateWhy = gWhy;
    out.gateToasts = aGate ? cap(function(){ perform(aGate.key); }) : ['NO_ACTION'];
    out.gateE = G.energy;
    // ---- 文案-1：纯精力不足仍说「歇一格」 ----
    G.rank=rk0;
    var aEn=pick(function(a){
      if(!(a.cost>0))return false;
      try{ var av=(typeof actionView==='function')?(actionView(a)||a):a; return actionGate(av||a, actionContext()).ok; }catch(e){ return false; }
    });
    G.queue.length=0; G.screen=null; G.energy=0;
    out.enKey = aEn?aEn.key:null;
    out.enToasts = aEn ? cap(function(){ perform(aEn.key); }) : ['NO_ACTION'];
    // ---- 文案-3：落选提示口径 ----
    out.tipHasNew = (typeof meetPromoElectFinish==='function') && meetPromoElectFinish.toString().indexOf('这一年的收尾按落选办')>=0;
    out.tipHasOld = (typeof meetPromoElectFinish==='function') && meetPromoElectFinish.toString().indexOf('考评不受影响')>=0;
    // ---- 基金专名/代码 ----
    out.funds = (HX.wealth&&HX.wealth.FUNDS||[]).map(function(f){return f.id+'|'+f.code+'|'+f.name;});
    // ---- 旧档兼容：用 id 仍能买到 ----
    try{ var Wf=HX.wealth.ensure(G); Wf.demand=Math.max(fin(Wf.demand,0),200000); var b=HX.wealth.buyFund(G,'f300',1000); out.buyOk=!!(b&&b.ok!==false); }catch(e){ out.buyOk=false; out.buyErr=String(e); }
    return out;
  }catch(e){ return {err:String(e),stack:String(e&&e.stack||'').slice(0,400)}; }})()`);
  if (R.err) { console.log("FAIL runtime " + R.err + " " + R.stack); fail++; }
  else {
    ok("文案-2 在押 intl.canAct 提示为 这纸文件落不到你手里", R.intlWhy === "这纸文件落不到你手里", R.intlWhy);
    ok("文案-2 在押 policy.canOp 提示为 这纸文件落不到你手里", R.polWhy === "这纸文件落不到你手里", R.polWhy);
    ok("文案-1 在押 perform 提示为 这纸文件落不到你手里 且不扣精力", (R.custToasts || []).indexOf("这纸文件落不到你手里") >= 0 && R.custE0 === 100, { t: R.custToasts, e: R.custE0 });
    ok("文案-1 职级门禁 perform 显示真实 blockedReason（非 精神…）", !!R.gateKey && R.gateWhy && (R.gateToasts || []).indexOf(R.gateWhy) >= 0 && (R.gateToasts || []).indexOf("精神还没回过来，歇一格再看") < 0 && R.gateE === 100, { k: R.gateKey, why: R.gateWhy, t: R.gateToasts, e: R.gateE });
    ok("文案-1 纯精力不足仍提示 歇一格", !!R.enKey && (R.enToasts || []).indexOf("精神还没回过来，歇一格再看") >= 0, { k: R.enKey, t: R.enToasts });
    ok("文案-3 落选提示改为 这一年的收尾按落选办 且无 考评不受影响", R.tipHasNew && !R.tipHasOld, { n: R.tipHasNew, o: R.tipHasOld });
    const fs = R.funds || [];
    ok("基金专名/代码已去现实化（990301/990302/990303）", fs.length === 3 && fs[0] === "f300|990301|大盘蓝筹指数基金" && fs[1] === "fdv|990302|红利价值基金" && fs[2] === "fcy|990303|创新成长基金", fs);
    ok("基金 id 不变，旧口径仍可申购 f300", R.buyOk === true, { buyOk: R.buyOk, err: R.buyErr });
  }
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
