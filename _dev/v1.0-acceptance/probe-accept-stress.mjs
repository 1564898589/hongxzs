// probe-accept-stress.mjs —— 1.0 最终验收：13 类压力测试（全部在 simSandbox 内隔离执行）
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-accept-stress.mjs
// 输出隔离：_dev/v1.0-acceptance/out/stress.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  const R = await page.eval(`(function(){
    var out=[];
    function finN(x){ return typeof x==='number' && isFinite(x); }
    function snap(){
      try{
        var gdp=0,pop=0,minPop=Infinity,bad=0;
        G.juris.prov.list.forEach(function(e){
          if(e.isNation)return;
          var g=fin(e.gdp,0),p=fin(e.pop,0),L=e.ledger||{};
          if(!finN(g)||!finN(p)||g<=0||p<=0)bad++;
          gdp+=g;pop+=p;if(p<minPop)minPop=p;
          if(!finN(L.revenue)||!finN(L.debt))bad++;
        });
        var N=(G.macro&&G.macro.nation)||{},I=G.intl,C=HX.intlData.COUNTRIES;
        var minStab=100,maxInfl=-100,cbad=0,world=0,maxC=0;
        if(I&&I.c)C.forEach(function(co){var c=I.c[co.id];if(!c)return;
          if(!finN(c.gdp)||!finN(c.pop)||!finN(c.rel)||!finN(c.infl)||!finN(c.stability)||c.gdp<=0||c.pop<=0)cbad++;
          minStab=Math.min(minStab,c.stability);maxInfl=Math.max(maxInfl,c.infl);world+=c.gdp;maxC=Math.max(maxC,c.gdp);});
        var arr=(G.world&&G.world.npcs)||[],alive=0,badAge=0;
        arr.forEach(function(n){if(!n){badAge++;return;}if(!(n.dead||n.deadY))alive++;if(!finN(n.age)||n.age<0||n.age>130)badAge++;});
        var W=HX.wealth.ensure(G),nw=HX.wealth.netWorth(G);
        var loanRemain=0,loanArrears=0,loanBad=0;
        (W.loans||[]).forEach(function(L){if(!finN(L.remain)||!finN(L.arrears)||L.remain<-0.01||L.arrears<-0.01)loanBad++;loanRemain+=fin(L.remain,0);loanArrears+=fin(L.arrears,0);});
        var idx=null;try{var S=HX.stock.ensure(G);idx=S.idx;}catch(e){}
        var entAct=0,entDead=0,entBad=0;
        G.juris.prov.list.forEach(function(e){
          if(e.isNation||!Array.isArray(e.enterprises))return;
          e.enterprises.forEach(function(en){if(!en){entBad++;return;}
            if(en.status==='active'){entAct++; if(!finN(en.revenue)||!finN(en.profit))entBad++;}
            else entDead++;});
        });
        return {absY:absYear(),age:G.age,rank:G.rank,ended:G.ended||null,gdp:Math.round(gdp),pop:Math.round(pop),minPop:Math.round(minPop),
          bad:bad,cbad:cbad,badAge:badAge,infl:N.inflation,u:N.unemployment,cpi:N.cpi,minStab:+minStab.toFixed(1),maxInfl:+maxInfl.toFixed(1),
          world:Math.round(world),maxCShare:world>0?+(maxC/world*100).toFixed(1):null,tension:(I&&I.w)?I.w.tension:null,
          npcN:arr.length,alive:alive,eraN:(G.eraLine||[]).length,newsN:(G.news&&G.news.items)?G.news.items.length:0,
          histN:(function(){var a=G.annals;return Array.isArray(a)?a.length:(a&&Array.isArray(a.arr)?a.arr.length:((G.hist&&G.hist.length)||0));})(),
          netWorth:finN(nw)?+nw.toFixed(2):null,wDemand:finN(W.demand)?W.demand:null,wCash:finN(W.cash)?W.cash:null,
          loanRemain:+loanRemain.toFixed(2),loanArrears:+loanArrears.toFixed(2),loanBad:loanBad,credit:W.credit?W.credit.score:null,
          stockIdx:finN(idx)?idx:null,entAct:entAct,entDead:entDead,entBad:entBad,
          badNums:[gdp,pop,N.inflation,N.unemployment,N.cpi,W.demand,W.cash,nw].filter(function(x){return !finN(x);}).length};
      }catch(e){return {err:String(e)};}
    }
    function fresh(seed){ startGame('county', seed||777001, 'P06'); G.queue=[]; G.screen=null; return G; }
    function runMo(n){ try{ var tot=0,guard=0,last=null; while(tot<n&&guard++<400){ var r=HX.worldClock.fastForward(G, Math.min(120,n-tot), {allowEnded:true}); last=r; if(!r||r.ok===false)return {ok:false,err:r&&r.err||'fastForward failed',adv:tot}; if(!(r.advancedMo>0))break; tot+=r.advancedMo; if(r.paused)continue; } return {ok:true,adv:tot}; }catch(e){ return {ok:false, err:String(e), adv:0}; } }
    function baseInv(s){ return s && !s.err && s.bad===0 && s.cbad===0 && s.badAge===0 && s.badNums===0 && s.minPop>0 && s.loanBad===0 && s.entBad===0; }
    function push(id,name,ok,detail){ out.push({id:id,name:name,ok:!!ok,detail:detail}); }

    // S1 玩家资金为零
    try{
      var r1=simSandbox(function(){
        fresh(770001);
        var W=HX.wealth.ensure(G); W.demand=0; W.cash=0; W.deposits=[]; W.plans=[]; W.funds=[]; W.bonds=[]; G.money=0;
        var s0=snap();
        var go=runMo(24);
        var s1=snap();
        return {go:go,s0:s0,s1:s1};
      });
      push("S1","玩家资金为零仍可推进 24 个月：无崩溃、无负数/NaN 资金、无非法账", r1.go.ok && r1.go.adv>=24 && baseInv(r1.s0) && baseInv(r1.s1) && r1.s1.wDemand>=0 && r1.s1.wCash>=0 && r1.s1.netWorth!==null, {go:r1.go,w0:r1.s0.wDemand,netWorth:r1.s1.netWorth,bad:r1.s1.bad});
    }catch(e){ push("S1","玩家资金为零",false,String(e)); }

    // S2 玩家负债（无钱可还 → 欠款累积）
    try{
      var r2=simSandbox(function(){
        fresh(770002);
        var W=HX.wealth.ensure(G); W.demand=0; W.cash=0;
        W.loans.push({id:"L99",kind:"consumer",name:"个人消费贷款",rate:0.054,principal:200000,remain:200000,termMo:60,monthly:3800,paidMo:0,nextAbs:(G.year*12+G.month-1)+1,startAbs:(G.year*12+G.month-1),lastInt:0,missed:0,arrears:0,status:"active"});
        var go=runMo(36);
        var s=snap();
        return {go:go,s:s};
      });
      push("S2","玩家高负债且无钱还款 36 个月：欠款/罚息/征信按实记账、无负数或 NaN、不崩", r2.go.ok && r2.go.adv>=36 && baseInv(r2.s) && r2.s.loanRemain>=0 && r2.s.loanArrears>=0 && r2.s.credit>=350 && r2.s.credit<=900 && r2.s.netWorth!==null, {go:r2.go,remain:r2.s.loanRemain,arrears:r2.s.loanArrears,credit:r2.s.credit,netWorth:r2.s.netWorth});
    }catch(e){ push("S2","玩家负债",false,String(e)); }

    // S3 财政严重赤字（省债打到年收入 30 倍、财政见底）
    try{
      var r3=simSandbox(function(){
        fresh(770003);
        G.juris.prov.list.forEach(function(e){
          if(e.isNation||!e.ledger)return;
          var rev=Math.max(1,fin(e.ledger.revenue,1));
          e.ledger.debt=rev*30; e.ledger.cash=0;
        });
        var go=runMo(120);
        var s=snap();
        var debtMax=0;G.juris.prov.list.forEach(function(e){if(!e.isNation&&e.ledger&&fin(e.ledger.revenue,0)>0)debtMax=Math.max(debtMax,fin(e.ledger.debt,0)/e.ledger.revenue);});
        return {go:go,s:s,debtMax:+debtMax.toFixed(1)};
      });
      push("S3","省级财政严重赤字（负债=年收入30倍）推进 120 个月：账本有限、无 NaN、不崩", r3.go.ok && r3.go.adv>=120 && baseInv(r3.s) && finN(r3.debtMax) && r3.s.bad===0, {go:r3.go,debtMax:r3.debtMax,gdp:r3.s.gdp,infl:r3.s.infl,u:r3.s.u});
    }catch(e){ push("S3","财政严重赤字",false,String(e)); }

    // S4 大量企业破产（七成企业直接停摆）
    try{
      var r4=simSandbox(function(){
        fresh(770004);
        var n=0,k=0;
        G.juris.prov.list.forEach(function(e){
          if(e.isNation||!Array.isArray(e.enterprises))return;
          e.enterprises.forEach(function(en){if(!en)return;n++;if((n%10)<7){en.status="bankrupt";en.cash=0;en.profit=-Math.abs(fin(en.revenue,100)*0.2);k++;}});
        });
        var go=runMo(60);
        var s=snap();
        return {go:go,s:s,k:k,total:n};
      });
      push("S4","七成企业破产后推进 60 个月：企业账/宏观/股市有限无 NaN、失业率合法、不崩", r4.go.ok && r4.go.adv>=60 && baseInv(r4.s) && r4.s.u>=0 && r4.s.u<=100 && r4.s.gdp>0 && r4.s.entBad===0 && r4.k>0, {go:r4.go,k:r4.k,entAct:r4.s.entAct,entDead:r4.s.entDead,u:r4.s.u,gdp:r4.s.gdp,idx:r4.s.stockIdx});
    }catch(e){ push("S4","大量企业破产",false,String(e)); }

    // S5 人口大幅下降（各省人口砍到三成）
    try{
      var r5=simSandbox(function(){
        fresh(770005);
        G.juris.prov.list.forEach(function(e){if(e.isNation)return;e.pop=Math.max(1,fin(e.pop,0)*0.3);});
        var go=runMo(60);
        var s=snap();
        return {go:go,s:s};
      });
      push("S5","人口骤降七成后推进 60 个月：人口/GDP/宏观有限正数、无 NaN、不崩", r5.go.ok && r5.go.adv>=60 && baseInv(r5.s) && r5.s.pop>0 && r5.s.gdp>0, {go:r5.go,pop:r5.s.pop,gdp:r5.s.gdp,minPop:r5.s.minPop});
    }catch(e){ push("S5","人口大幅下降",false,String(e)); }

    // S6 重要 NPC 死亡（在任一把手与多名高层同日死亡）
    try{
      var r6=simSandbox(function(){
        fresh(770006);
        var killed=0, boss0=(G.npc&&G.npc.boss)?G.npc.boss.id:null;
        var arr=(G.world&&G.world.npcs)||[];
        arr.forEach(function(n){
          if(!n||n.dead||n.deadY)return;
          if(n.id===boss0||(n.tier==='nation'&&n.status==='active'&&killed<8)){
            n.dead=true;n.deadY=absYear();n.status='dead';n.alive=false;killed++;
          }
        });
        var go=runMo(24);
        var s=snap();
        var boss=G.npc&&G.npc.boss;
        return {go:go,s:s,killed:killed,bossAlive:!!(boss&&!boss.dead&&!boss.deadY&&boss.status==='active'),bossName:boss?boss.name:null};
      });
      push("S6","一把手与多名高层突然死亡后推进 24 个月：有接替、无空指针、无 NaN、不崩", r6.go.ok && r6.go.adv>=24 && baseInv(r6.s) && r6.killed>=1 && r6.s.alive>0 && !!r6.bossName, {go:r6.go,killed:r6.killed,bossAlive:r6.bossAlive,bossName:r6.bossName,alive:r6.s.alive});
    }catch(e){ push("S6","重要NPC死亡",false,String(e)); }

    // S7 重要领导人突然离任（玩家在任被就地免职）
    try{
      var r7=simSandbox(function(){
        fresh(770007);
        G.rank=8; try{G.track=trackForRole(8);}catch(e){}
        var s0=snap();
        var topA=null; for(var i=0;i<ACTIONS.length;i++){if(ACTIONS[i]&&ACTIONS[i].top){topA=ACTIONS[i];break;}}
        var topGate0=topA?actionGate(topA,actionContext()):null;
        G.rank=0; try{G.track=trackForRole(0);}catch(e){}
        if(G.hidden)G.hidden.discipline=Math.min(100,fin(G.hidden.discipline,0)+0);
        var topGate1=topA?actionGate(topA,actionContext()):null;
        var go=runMo(12);
        var s=snap();
        return {go:go,s:s,s0rank:s0.rank,topGate0:topGate0&&topGate0.ok,topGate1:topGate1?{ok:topGate1.ok,why:topGate1.blockedReason}:null};
      });
      push("S7","玩家在任被就地免职后：原高位专属职权立即失去、推进 12 个月无 NaN 不崩", r7.go.ok && r7.go.adv>=12 && baseInv(r7.s) && r7.s.rank===0 && (!r7.topGate1||r7.topGate1.ok===false), {go:r7.go,topGate1:r7.topGate1,rank:r7.s.rank});
    }catch(e){ push("S7","重要领导人突然离任",false,String(e)); }

    // S8 连续重大事件（同一月连推 40 个真实事件 + 20 条提示并逐条作答）
    try{
      var r8=simSandbox(function(){
        fresh(770008);
        var ids=EVENTS.slice(0,60).map(function(e){return e.id;});
        var pushed=0;
        for(var i=0;i<ids.length&&pushed<40;i++){
          var ev=cloneEvent(ids[i]); if(!ev)continue; ev.id=ev.id+"__acc"+i; G.queue.push({event:ev}); pushed++;
        }
        for(var t=0;t<20;t++)G.queue.push({tip:{title:"压力提示"+t,ok:true,msg:"连续提示"}});
        var answered=0,guard=0;
        while(G.queue.length&&guard++<300){
          var head=G.queue[0];
          if(head&&head.event){ try{ choose(0); }catch(eC){ G.queue.shift(); } answered++; }
          else G.queue.shift();
        }
        var go=runMo(6);
        var s=snap();
        return {go:go,s:s,pushed:pushed,answered:answered,left:G.queue.length};
      });
      push("S8","同月连推 40 个真实事件与 20 条提示并逐条作答后推进 6 个月：队列清空、无崩溃、无 NaN", r8.go.ok && r8.pushed>=30 && r8.answered>0 && r8.left===0 && baseInv(r8.s), {pushed:r8.pushed,answered:r8.answered,left:r8.left,go:r8.go,bad:r8.s.bad});
    }catch(e){ push("S8","连续重大事件",false,String(e)); }

    // S9 多次重复执行同一决策（同一行动连点 30 次）
    try{
      var r9=simSandbox(function(){
        fresh(770009);
        G.energy=100;
        var act=null; for(var i=0;i<ACTIONS.length;i++){var a=ACTIONS[i];if(a&&!a.top&&a.cost>0&&a.time!=='day'&&a.time!=='night'&&a.open!=='meeting'){act=a;break;}}
        if(!act)return {noAct:true};
        var okN=0,blockedN=0,e0=G.energy,minE=G.energy,maxE=G.energy;
        var origToast=window.toast; window.toast=function(){};
        try{
          for(var k=0;k<30;k++){
            G.queue.length=0;G.screen=null;
            var before=G.energy;
            try{ perform(act.key); }catch(eP){}
            if(G.energy<before)okN++;else blockedN++;
            minE=Math.min(minE,G.energy);maxE=Math.max(maxE,G.energy);
          }
        }finally{window.toast=origToast;}
        var s=snap();
        return {act:act.key,okN:okN,blockedN:blockedN,minE:minE,maxE:maxE,e0:e0,s:s};
      });
      push("S9","同一行动连点 30 次：成功次数受精力/门禁约束、精力不为负不越界、无 NaN 不崩", !r9.noAct && r9.okN>=1 && r9.okN+r9.blockedN===30 && r9.minE>=0 && r9.maxE<=100 && baseInv(r9.s), {act:r9.act,okN:r9.okN,blockedN:r9.blockedN,minE:r9.minE,maxE:r9.maxE});
    }catch(e){ push("S9","多次重复执行同一决策",false,String(e)); }

    // S10 大规模战争（对大国开战并连续推进 36 个月）
    try{
      var r10=simSandbox(function(){
        fresh(770010);
        G.rank=14; try{G.track=trackForRole(14);}catch(e){}
        var I=HX.intl.ensure(G);
        var C=HX.intlData.COUNTRIES;
        var cid=null;
        for(var i=0;i<C.length;i++){ if(I.c[C[i].id]&&C[i].res>=0.3){cid=C[i].id;break;} }
        if(!cid)cid=C[0].id;
        var I2=HX.intl.ensure(G);
        I2.c[cid].rel=10; G.energy=100;
        var res=null; try{ res=HX.intl.act(G,cid,'war'); }catch(eW){ res={ok:false,err:String(eW)}; }
        var go=runMo(36);
        var s=snap();
        var warOn=!!(I2.c[cid].war&&I2.c[cid].war.status==='ongoing');
        return {go:go,s:s,res:res,warOn:warOn,cid:cid};
      });
      push("S10","对大国开战后推进 36 个月：战事状态/紧张度/国内后方账有限无 NaN、不崩", r10.go.ok && r10.go.adv>=36 && baseInv(r10.s) && r10.s.tension>=0 && r10.s.tension<=100, {go:r10.go,cid:r10.cid,res:r10.res&&r10.res.ok,warOn:r10.warOn,tension:r10.s.tension,gdp:r10.s.gdp});
    }catch(e){ push("S10","大规模战争",false,String(e)); }

    // S11 长期不干预（开局后 120 个月不点任何行动）
    try{
      var r11=simSandbox(function(){
        fresh(770011);
        var s0=snap();
        var go=runMo(120);
        var s1=snap();
        return {go:go,s0:s0,s1:s1};
      });
      push("S11","开局后 120 个月零干预：世界照常演化（年份/新闻/编年增长）、无 NaN 不崩", r11.go.ok && r11.go.adv>=120 && baseInv(r11.s1) && r11.s1.absY>r11.s0.absY && r11.s1.newsN>=r11.s0.newsN && r11.s1.histN>0, {go:r11.go,abs0:r11.s0.absY,abs1:r11.s1.absY,news:r11.s1.newsN,hist:r11.s1.histN});
    }catch(e){ push("S11","长期不干预",false,String(e)); }

    // S12 玩家失去职位（无职无权时正式权力全部失效）
    try{
      var r12=simSandbox(function(){
        fresh(770012);
        G.rank=0; try{G.track=trackForRole(0);}catch(e){}
        var blocked=0,total=0,changed=0;
        var origToast=window.toast; window.toast=function(){};
        try{
          for(var i=0;i<ACTIONS.length;i++){
            var a=ACTIONS[i]; if(!a||a.cost<0)continue; total++;
            var g=actionGate((typeof actionView==='function'?actionView(a):a)||a,actionContext());
            var e0=G.energy, st0=JSON.stringify(G.stats);
            G.queue.length=0;G.screen=null;
            try{ perform(a.key); }catch(eP){}
            if(!g.ok){ blocked++; if(G.energy!==e0||JSON.stringify(G.stats)!==st0)changed++; }
          }
        }finally{window.toast=origToast;}
        var go=runMo(12);
        var s=snap();
        return {go:go,s:s,blocked:blocked,total:total,changed:changed};
      });
      push("S12","玩家失去职位后：被门禁挡下的行动点击零改动（精力/属性不变），推进 12 个月无 NaN 不崩", r12.go.ok && r12.go.adv>=12 && baseInv(r12.s) && r12.blocked>=1 && r12.changed===0, {go:r12.go,blocked:r12.blocked,total:r12.total,changed:r12.changed});
    }catch(e){ push("S12","玩家失去职位",false,String(e)); }

    // S13 玩家退休（退场观世 24 个月）
    try{
      var r13=simSandbox(function(){
        fresh(770013);
        G.observe={on:true,ended:'retire',endReason:'压力测试退休'};
        G.ended='retire';
        var W=HX.worldClock.ensure(G);
        Object.keys(W.watch).forEach(function(k){W.watch[k]=false;});
        var s0=snap();
        var go=runMo(24);
        var s1=snap();
        var card=''; try{ card=HX.succession.endingCardHtml?String(HX.succession.endingCardHtml()):''; }catch(eC){}
        return {go:go,s0:s0,s1:s1,cardLen:card.length};
      });
      push("S13","玩家退休转观世后 24 个月：世界继续推进、终局卡可渲染、无 NaN 不崩", r13.go.ok && r13.go.adv>=24 && baseInv(r13.s1) && r13.s1.absY>r13.s0.absY && r13.cardLen>0, {go:r13.go,abs0:r13.s0.absY,abs1:r13.s1.absY,cardLen:r13.cardLen});
    }catch(e){ push("S13","玩家退休",false,String(e)); }

    return out;
  })()`);
  let pass = 0;
  for (const x of R) {
    if (x.ok) pass++;
    console.log((x.ok ? "PASS " : "FAIL ") + x.id + " " + x.name + " :: " + JSON.stringify(x.detail).slice(0, 500));
  }
  fs.writeFileSync(OUT + "/stress.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, R }, null, 1));
  console.log("SUMMARY " + pass + "/" + R.length);
}
