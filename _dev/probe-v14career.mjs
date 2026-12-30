// P2c 职业分流与入仕：新生代成年按门第/地区/天资分流；公务一路进候补名册，
// 乡镇出缺时走既有 makePerson 接进来（带出生起底的一生履历），此后走 npcMoveUp。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14career.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(300);

  /* 1) 分流本身：25 年出列的人条条有去向；去向都在十类之内；候补名册字段齐全、天资过线 */
  const route = await page.eval(`(function(){
    try{
      G.world.cohorts=[];G.world.cohortSeq=0;G.world.cohortStat={born:0,grad:0};G.world.cadres=[];
      /* 25 年只出列三届，候补名册够不够人看运气；走满 30 年再点账 */
      for(var i=0;i<30;i++){G.year++;G.age++;cohortTick();}
      var W=G.world, C=W.cohortStat.careers||{}, tot=0, keys=Object.keys(C), unknown=[];
      keys.forEach(function(k){tot+=C[k];if(!COHORT_CAREER.some(function(o){return o.k===k;}))unknown.push(k);});
      var badCad=[], eduOk=["大专","本科","硕士","博士","在职研究生","党校研究生"], bgOk=["考公出身","基层出身","选调出身"];
      W.cadres.forEach(function(c){
        if(!c.id||typeof c.y!=="number"||!c.p)badCad.push("id");
        if(c.sex!=="男"&&c.sex!=="女")badCad.push("sex");
        if(!(c.pot>=COHORT_POT_MIN))badCad.push("pot");
        if(eduOk.indexOf(c.edu)<0)badCad.push("edu");
        if(bgOk.indexOf(c.bg)<0)badCad.push("bg");
        if(!c.trait||TRAITS.indexOf(c.trait)<0)badCad.push("trait");
      });
      var nk=G.world.npcs.filter(function(p){return String(p.id).charAt(0)==="k";}).length;
      return {grad:W.cohortStat.grad,tot:tot,keys:keys.length,unknown:unknown.slice(0,4),
        cadres:W.cadres.length,badCad:badCad.slice(0,6),kNpcs:nk,
        sample:W.cadres[0]?(W.cadres[0].fam+"/"+W.cadres[0].edu+"/"+W.cadres[0].bg+"/"+W.cadres[0].pot):null};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ROUTE 出列者条条登记去向（合计=出列数），去向都在十类之内；候补名册字段齐全、天资过线、学历与出身名目合法；队列不直接造人",
    !!route && !route.err && route.grad > 50 && route.tot === route.grad && route.unknown.length === 0 &&
    route.keys >= 8 && route.cadres > 0 && route.badCad.length === 0 && route.kNpcs === 0, route);

  /* 2) 门第分流：同样的天资与地区，干部家的孩子进机关更多，农家的孩子留在土地上的更多 */
  const famBias = await page.eval(`(function(){
    try{
      function share(fam,dev,career){
        var n=0;
        for(var i=0;i<400;i++){
          var c={id:"t"+i,fam:fam,pot:60,p:"P06"};
          var r=new RNG(strHash("probe-career|"+fam+"|"+i));
          if(cohortCareerPick(c,r,dev)===career)n++;
        }
        return n;
      }
      return {cadGov:share("干部家庭",1,"公务"),farmGov:share("农家",1,"公务"),
        farmAgri:share("农家",1,"农业"),cadAgri:share("干部家庭",1,"农业")};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FAM 门第改去向：干部家庭出公务的比例明显高于农家，农家留农业的比例明显高于干部家庭（同一颗骰子序列、同样天资）",
    !!famBias && !famBias.err && famBias.cadGov >= famBias.farmGov + 15 &&
    famBias.farmAgri >= famBias.cadAgri + 15, famBias);

  /* 3) 地区分流：同一门第同一颗骰子，穷省留农业更多，富省进金融商务的更多 */
  const regBias = await page.eval(`(function(){
    try{
      function share(dev,career){
        var n=0;
        for(var i=0;i<400;i++){
          var c={id:"t"+i,fam:"工人家庭",pot:60,p:"P06"};
          var r=new RNG(strHash("probe-region|"+dev+"|"+i));
          if(cohortCareerPick(c,r,dev)===career)n++;
        }
        return n;
      }
      return {poorAgri:share(0.45,"农业"),richAgri:share(1.8,"农业"),
        poorFin:share(0.45,"金融商务"),richFin:share(1.8,"金融商务")};
    }catch(e){return {err:e.message};}
  })()`);
  chk("REGION 地区改去向：穷省样本留农业的比例明显高于富省，富省进金融商务的比例明显高于穷省",
    !!regBias && !regBias.err && regBias.poorAgri >= regBias.richAgri + 8 &&
    regBias.richFin >= regBias.poorFin + 8, regBias);

  /* 4) 入仕：乡镇科室有空位时，候补名册上的人走 makePerson 接进来 ——
        本省出身、家世学历对得上、年龄=出列年头、带出生起底的履历，一年至多两人 */
  const intake = await page.eval(`(function(){
    try{
      var W=G.world, ay=absYear();
      var roster=W.cadres.length;
      var byId={};W.cadres.forEach(function(c){byId[c.id]=c;});
      var used0={};
      W.npcs.forEach(function(x){if(x&&x.tier==="town"&&x.alive&&x.status==="active")used0[x.title]=1;});
      var free0=W_TITLES.town.depts.filter(function(z){return !used0[z];});
      var n0=W.npcs.length, out=[];
      fillWorldVacancies(out);
      var fresh=W.npcs.slice(n0);
      var got=fresh.filter(function(p){return !!p.cohort;});
      var bad=[], hit=null;
      got.forEach(function(p){
        var c=byId[p.cohort.id];
        if(!c){bad.push("notInRoster");return;}
        hit=hit||{p:p,c:c};
        if(p.tier!=="town")bad.push("tier");
        if(free0.indexOf(p.title)<0)bad.push("seat");
        if(p.age!==ay-c.y)bad.push("age");
        if(p.edu!==c.edu)bad.push("edu");
        if(p.bg!==cohortBg(c.fam))bad.push("bg");
        if(p.home!==cohortProvName(c.p))bad.push("home");
        if(p.gender!==c.sex)bad.push("sex");
        if(p.trait!==c.trait)bad.push("trait");
      });
      var lifeOk=null,sum="";
      if(hit){
        var st=HX.npcLife.stages(hit.p,G);
        var born=st.filter(function(s){return s[1]==="born";})[0];
        lifeOk={born:!!born,bornY:born&&born[0],bornTxt:born&&born[2],
          school:st.some(function(s){return s[1]==="school";}),
          work:st.some(function(s){return s[1]==="work";}),
          post:st.some(function(s){return s[1]==="post";})};
        sum=HX.npcLife.summary(hit.p,G);
      }
      return {roster:roster,free:free0.length,fresh:fresh.length,got:got.length,bad:bad.slice(0,6),
        left:W.cadres.length,
        texts:out.filter(function(x){return x.kind==="newcomer";}).map(function(x){return x.text.slice(0,16);}).slice(0,4),
        lifeOk:lifeOk,home:hit?hit.p.home:null,sum:sum.slice(0,60),
        badAge:got.filter(function(p){return p.age<COHORT_KEEP||p.age>COHORT_KEEP+8;}).length,
        entrantId:hit?hit.p.id:null,entrantName:hit?hit.p.name:null};
    }catch(e){return {err:e.message};}
  })()`);
  chk("INTAKE 乡镇空科室先由候补名册接人（一年至多 COHORT_INTAKE 名）：坐在空位上，出身/家世/学历/年龄逐一对应；履历从出生年起（出生地=本省），有求学、参加工作与现任三条",
    !!intake && !intake.err && intake.roster >= 1 && intake.free >= 3 && intake.got >= 1 && intake.got <= 4 &&
    intake.fresh === intake.got && intake.left === intake.roster - intake.got && intake.bad.length === 0 && intake.badAge === 0 &&
    !!intake.lifeOk && intake.lifeOk.born && intake.lifeOk.school && intake.lifeOk.work && intake.lifeOk.post &&
    intake.lifeOk.bornY > 1900 && intake.lifeOk.bornTxt === intake.home && intake.sum.indexOf("年生") >= 0, intake);

  /* 5) 升迁走既有 npcMoveUp：接进来的人升一级，履历跟着记一条任职 */
  const moveup = await page.eval(`(function(){
    try{
      var W=G.world;
      var p=W.npcs.filter(function(x){return x.alive&&x.status==="active"&&x.cohort&&x.tier==="town";})[0];
      if(!p)return {err:"no entrant"};
      var before=HX.npcLife.stages(p,G).length, terms0=(p.terms||[]).length, out=[];
      var fake={chance:function(){return true;},pick:function(a){return a[0];}};
      npcMoveUp(p,fake,out);
      var after=HX.npcLife.stages(p,G).length;
      return {tier:p.tier,terms:terms0+"->"+(p.terms||[]).length,stages:before+"->"+after,
        rumors:out.length,last:(p.terms||[])[(p.terms||[]).length-1]&&(p.terms||[])[(p.terms||[]).length-1].title};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MOVEUP 新干部当场升任上一级（走既有 npcMoveUp），任职记录与一生履历各多一条",
    !!moveup && !moveup.err && moveup.tier !== "town" && moveup.terms === "1->2" && moveup.stages !== "0->0" &&
    parseInt(moveup.stages.split("->")[1]) > parseInt(moveup.stages.split("->")[0]), moveup);

  /* 6) 同种子同底账：三局同样的 30 年（沙箱），名册与去向账逐字相同 */
  const det = await page.eval(`(function(){
    try{
      function run(){
        return simSandbox(function(){
          startGame("county",515007,"jianglan");
          G.world.cohorts=[];G.world.cohortSeq=0;G.world.cohortStat={born:0,grad:0};G.world.cadres=[];
          for(var i=0;i<30;i++){G.year++;G.age++;cohortTick();}
          return JSON.stringify({c:G.world.cadres,k:G.world.cohortStat.careers});
        });
      }
      var a=run(), b=run();
      var probe={};try{probe=JSON.parse(a);}catch(e){}
      return {same:a===b,len:a?a.length:0,cadres:(probe.c||[]).length,careers:Object.keys(probe.k||{}).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DET 同种子同开局走 30 年，两遍的候补名册与去向账逐字相同",
    !!det && !det.err && det.same && det.len > 40 && det.cadres > 0 && det.careers >= 6, det);

  /* 7) 边界：名册有上限，等不到缺的人到期出册 */
  const bound = await page.eval(`(function(){
    try{
      var W=G.world, ay=absYear();
      var dev=cohortDev("P06");
      function govId(start){
        for(var i=start;i<start+4000;i++){
          var id="zz"+i, r=new RNG(strHash("career|"+fin(G.seed,0)+"|"+id));
          if(cohortCareerPick({id:id,fam:"农家",pot:90,p:"P06"},r,dev)==="公务")return id;
        }
        return null;
      }
      W.cadres=[];
      var capHit=null;
      for(var i=0;i<COHORT_CADRE_CAP+30;i++){
        var id=govId(i*7+1);
        cohortRoute({id:id,y:ay-COHORT_KEEP,p:"P06",sex:"男",fam:"农家",pot:90,trait:"求稳务实"},W);
      }
      var overCap=W.cadres.length;
      W.cadres=[{id:"old1",y:ay-45,p:"P06",sex:"男",fam:"农家",pot:80,trait:"求稳务实",edu:"本科",bg:"基层出身"}];
      var oldTake=cohortCadreTake(), afterOld=W.cadres.length;
      W.cadres=[{id:"new1",y:ay-COHORT_KEEP,p:"P06",sex:"男",fam:"农家",pot:80,trait:"求稳务实",edu:"本科",bg:"基层出身"}];
      var freshTake=cohortCadreTake(), afterFresh=W.cadres.length;
      return {overCap:overCap,cap:COHORT_CADRE_CAP,oldTake:!!oldTake,afterOld:afterOld,
        freshTake:freshTake&&freshTake.id,afterFresh:afterFresh};
    }catch(e){return {err:e.message};}
  })()`);
  chk("BOUND 候补名册压在上限内；候缺超年限的人到期出册（取不到），当年出列的人当场能取",
    !!bound && !bound.err && bound.overCap === bound.cap &&
    !bound.oldTake && bound.afterOld === 0 && bound.freshTake === "new1" && bound.afterFresh === 0, bound);

  /* 8) 老档迁移：缺这两格的老局读档即建空，当年年结照常记新生代 */
  const mig = await page.eval(`(function(){
    try{
      save();flushSave();G=null;continueGame();
      delete G.world.cadres;delete G.world.cohortStat.careers;
      save();flushSave();G=null;continueGame();
      var has=Array.isArray(G.world.cadres)&&!!G.world.cohortStat.careers;
      var empty=G.world.cadres.length;
      G.world.cohorts=[];G.world.cohortSeq=0;G.world.cohortStat={born:0,grad:0};
      livingTickYear();
      return {has:has,empty:empty,cadres:G.world.cadres.length,careers:Object.keys(G.world.cohortStat.careers||{}).length,
        cohorts:G.world.cohorts.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MIGRATE 旧档缺候补名册与去向账：读档即建空，当年年结照常记新一代，不补往年",
    !!mig && !mig.err && mig.has && mig.empty === 0 && mig.cadres === 0 && mig.careers === 0 && mig.cohorts >= 10, mig);

  /* 9) 存读档往返：名册与去向账原样回来 */
  const trip = await page.eval(`(function(){
    try{
      var W=G.world, ay=absYear();
      W.cadres=[{id:"s1",y:ay-COHORT_KEEP,p:"P06",sex:"女",fam:"教师家庭",pot:77,trait:"谨小慎微",edu:"本科",bg:"考公出身"}];
      W.cohortStat.careers["公务"]=3;W.cohortStat.careers["农业"]=5;
      save();flushSave();G=null;continueGame();
      return {n:G.world.cadres.length,id:G.world.cadres[0]&&G.world.cadres[0].id,
        gov:G.world.cohortStat.careers["公务"],agri:G.world.cohortStat.careers["农业"]};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 读档后候补名册与去向账原样回来",
    !!trip && !trip.err && trip.n === 1 && trip.id === "s1" && trip.gov === 3 && trip.agri === 5, trip);

  /* 10) 性能：分流与记账一年一次，60 年总耗时在预算内 */
  const perf = await page.eval(`(function(){
    try{
      G.world.cohorts=[];G.world.cohortSeq=0;G.world.cohortStat={born:0,grad:0};G.world.cadres=[];
      var t0=(window.performance&&performance.now)?performance.now():Date.now();
      for(var i=0;i<60;i++){G.year++;G.age++;cohortTick();}
      var t1=(window.performance&&performance.now)?performance.now():Date.now();
      return {ms:+(t1-t0).toFixed(1),cadres:G.world.cadres.length,careers:Object.keys(G.world.cohortStat.careers).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PERF 分流与记账 60 年总计 < 300ms（单年 < 3ms）",
    !!perf && !perf.err && perf.ms < 300, perf);

  /* 上面几项把世界年岁往前推了几十年，玩家也跟着老到一百多岁；
     截图前重开一局干净的，看的才是真实首界面。 */
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(400);
  await page.shot("_dev/shots/v14career-main-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  await page.shot("_dev/shots/v14career-main-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (10 - bad) + "/10 passed");
}