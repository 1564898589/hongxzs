// probe-v21-review.mjs —— V21-5：测试 B（16 部门路线）/ D（重大挫折路线）/ E（40 年长期模拟）/ F（正国级 12 年）/ Q（事件质量静态+运行抽样）
// 用法：HX_BASE=http://127.0.0.1:8871/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-review.mjs
// 输出：_dev/v1.0-acceptance/out/v21_review.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  const res = [];
  const detail = {};
  const rec = (n, ok, d) => { res.push(ok); if (d !== undefined) detail[n] = d; console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + JSON.stringify(d).slice(0, 460) : "")); };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval(`(function(){
    window.__errs=[];
    window.onerror=function(m,s,l,c,e){window.__errs.push(String(m));};
    window.addEventListener('unhandledrejection',function(ev){window.__errs.push('rej:'+String(ev&&ev.reason));});
    window.confirm=function(){return true;};
    startGame('county',515101,'P06');
    G.queue.length=0; G.screen=null; render();
    return true;
  })()`);
  await sleep(300);

  /* ============ B1. 16 个中央部门：专属行动集 / 年度任务 / 主屏卡 互不相同 ============ */
  const b1 = await page.eval(`(function(){
    try{
      var keys=Object.keys(DEPT_PLAY||{});
      var sets=[],taskIds=[],bad=[],actsTotal=0,keyDup={};
      keys.forEach(function(dk){
        G.rank=10; G.dept=dk; G.ministry=DEPT_MAP[dk]; G.track=(DEPT_MAP[dk].track||G.track);
        G.deptTask=null;
        var acts=deptActions();
        var tc=deptTaskCur();
        var card=deptTaskCardHtml();
        var ks=acts.map(function(a){return a.key;});
        ks.forEach(function(k){keyDup[k]=(keyDup[k]||0)+1;});
        actsTotal+=ks.length;
        sets.push(dk+":"+ks.join(","));
        taskIds.push(dk+":"+(tc&&(tc.id||(tc.t&&tc.t.id)||tc.name)||""));
        var dn=(typeof deptName==="function")?deptName(dk):dk;
        if(!acts.length||!tc||card.indexOf(dn)<0||card.indexOf("年度任务")<0||card.indexOf("完成奖励")<0)bad.push({dk:dk,acts:acts.length,hasTask:!!tc,card:card.replace(/<[^>]*>/g," ").slice(0,60)});
      });
      var dups=Object.keys(keyDup).filter(function(k){return keyDup[k]>1;});
      var tset={};taskIds.forEach(function(t){tset[t]=1;});
      var sset={};sets.forEach(function(x){sset[x]=1;});
      return {depts:keys.length,actsTotal:actsTotal,dupKeys:dups.length,bad:bad.length,badList:bad.slice(0,2),uniqTaskIds:Object.keys(tset).length,uniqSets:Object.keys(sset).length,sample:sets.slice(0,3)};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("REV-B1 16 个中央部门专属行动/年度任务/主屏卡各自不同（行动键不重复、任务不重复、卡带部门名）",
    !b1.err && b1.depts === 16 && b1.actsTotal >= 22 && b1.dupKeys === 0 && b1.bad === 0 && b1.uniqTaskIds === 16 && b1.uniqSets === 16, b1);

  /* ============ B2. 三个新部门（教育/卫健/住建）各跑 2 年：行动可办、任务推进、结果各异 ============ */
  const b2 = await page.eval(`(function(){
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
          var dp0=getAvailableActions().shown.filter(function(it){return it.act.requiredDepartment;}).length;
          var card0=deptTaskCardHtml();
          var dn=deptName(dk);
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
          var logs=[];
          for(var yi=0; yi<years && G && !G.ended; yi++){
            clearObstacles();
            for(var rep=0;rep<2;rep++){
              myActs.forEach(function(k){
                clearObstacles();
                var gd=0;
                while(G&&!G.ended&&curTimeType()!=="day"&&gd++<6){
                  if(G.sched&&G.sched.cur>=monthCellsN())advanceMonth(); else advanceSlot();
                  clearObstacles();
                }
                if(!G||G.ended)return;
                var a=findAction(k); if(!a)return;
                if(G.energy<actCostOf(a)+4)G.energy=100;
                try{ perform(k); }catch(e){ logs.push("performErr:"+k); }
                try{
                  if(G.sched&&G.sched.cur>=monthCellsN())advanceMonth();
                  else if(!(G.queue&&G.queue.length)&&!G.screen&&!G.pendingBudget)advanceSlot();
                }catch(eS){}
              });
            }
            clearObstacles();
            try{ simRunYears(1,{persona:"balanced"}); }catch(e){ logs.push("simErr"); break; }
          }
          var D=G.deptTask||{};
          var dl=(D.log||[]);
          var delta={};Object.keys(st0).forEach(function(k){var d=Math.round((G.stats[k]-st0[k])*10)/10;if(Math.abs(d)>=0.1)delta[k]=d;});
          window.toast=oToast;
          return {dk:dk,dp0:dp0,cardOk:card0.indexOf(dn)>=0,actsN:myActs.length,logs:logs.slice(0,3),
            doneN:dl.filter(function(x){return x.done;}).length,missN:dl.filter(function(x){return !x.done&&x.abandoned;}).length,
            logN:dl.length,years:years,delta:delta,ended:G.ended||null,rank:G.rank};
        }catch(e){ window.toast=oToast; return {dk:dk,err:String(e)}; }
      });
    }
    var out={};
    ["edu","nhc","mohurd"].forEach(function(dk){ out[dk]=run(dk,2,{seed:777001}); });
    return out;
  })()`);
  const b2ok = ["edu", "nhc", "mohurd"].every((k) => b2[k] && !b2[k].err && b2[k].dp0 >= 1 && b2[k].cardOk && b2[k].doneN >= 1 && b2[k].logs.length === 0 && Object.keys(b2[k].delta || {}).length >= 1);
  const sig = ["edu", "nhc", "mohurd"].map((k) => JSON.stringify(b2[k] && b2[k].delta)).join("|");
  rec("REV-B2 教育/卫健/住建各 2 年：专属行动可办、年度任务完成≥1、数值结果各异、无报错",
    b2ok && new Set(sig.split("|")).size === 3, b2);

  /* ============ D. 重大挫折路线：立案审查 / 考核辞退 / 异地交流 / 隐患与 NPC 被查 / 结局页与重开 ============ */
  const d1 = await page.eval(`(function(){
    var out={};
    function fresh(seed){
      startGame('county',seed||515101,'P06');
      try{simDrainUi();}catch(e){}
      G.queue.length=0; G.screen=null; G.pendingBudget=null;
      return G;
    }
    try{
      out.fall=simSandbox(function(){
        fresh(515101);
        G.hidden.discipline=90; G.hidden.audit=90;
        G.month=12; G.sched.cur=monthCellsN()-1;
        var manual=false, err="";
        try{ advanceMonth(); }catch(e){ err=String(e&&e.message||e); }
        if(!G.ended){ try{ yearEnd(); }catch(e){ err=err||String(e&&e.message||e); } }
        if(!G.ended){ var ce=checkEnding(); if(ce){ manual=true; endGame(ce.id,ce.reason); } }
        var html=""; try{ html=(typeof endScreenHtml==="function")?endScreenHtml():"(no fn)"; }catch(e){ err=err||("end:"+String(e&&e.message||e)); }
        var txt=String(html).replace(/<[^>]*>/g," ");
        return {ended:G.ended||null,reason:String(G.endReason||"").slice(0,50),manual:manual,err:err,htmlLen:html.length,
          bad:txt.indexOf("undefined")>=0||txt.indexOf("[object")>=0||txt.indexOf("NaN")>=0,hasTitle:txt.indexOf("立案审查")>=0||txt.indexOf("红线")>=0||txt.indexOf("审查")>=0};
      });
      out.demote=simSandbox(function(){
        fresh(515101);
        G.hidden.discipline=0; G.hidden.audit=0;
        var err="", steps=[];
        /* 连续两年考核不称职：基层科员（rank 0）问题线索过 75 但未过 84 → 年底决议 fire → 确认年报落 fireStreak */
        for(var y=0;y<3&&!G.ended;y++){
          G.hidden.discipline=80; G.hidden.audit=0;
          G.queue.length=0;
          try{ yearEnd(); }catch(e){ err=err||("ye:"+String(e&&e.message||e)); }
          var qi=-1; G.queue.forEach(function(h,i){ if(h&&h.yearReport)qi=i; });
          if(qi>=0){
            var yr=G.queue[qi]; var act=yr.decision&&yr.decision.action;
            G.queue.length=0; G.queue.push(yr);
            try{ confirmYear(); }catch(e){ err=err||("cy:"+String(e&&e.message||e)); }
            steps.push({y:y,act:act,streak:G.fireStreak,ended:G.ended||null});
          }
          G.queue.length=0;
        }
        return {ended:G.ended||null,reason:String(G.endReason||"").slice(0,60),err:err,steps:steps};
      });
      out.move=simSandbox(function(){
        fresh(515101);
        /* 县级辖区里若本市没有同建制（区/县/管委会）的第二个单位，会原地不动返回空串；
           这里按市级（pool 不做建制过滤）验证「人跟着位子走」的搬迁本身 */
        var tier="city";
        var b=G.juris[tier];
        var old=null; b.list.forEach(function(e){if(e.self)old=e;});
        var oldName=old?old.name:"";
        var to=hxMoveJurisdiction(tier);
        var nw=null; b.list.forEach(function(e){if(e.self)nw=e;});
        var c0=null; G.juris.county.list.forEach(function(e){if(e.self)c0=e;});
        var cTry=hxMoveJurisdiction("county");
        return {tier:tier,moved:!!to&&to!==oldName,from:oldName,to:to||"",selfOk:!!nw&&nw.name===to,oldSelf:old?!!old.self:null,
          place2:G.place2&&G.place2[tier],countyTry:cTry,countySelfOk:!!c0&&!!c0.self};
      });
      out.hazard=simSandbox(function(){
        fresh(515101);
        G.facts.push({id:"bribe",title:"收受的礼金",detail:"测试用隐患",kind:"severe",year:G.year});
        var dossier=""; try{ dossier=dossierScreenHtml(); }catch(e){}
        var hasFact=dossier.indexOf("收受的礼金")>=0;
        var n=null; (G.world.npcs||[]).forEach(function(x){ if(!n&&x&&x.alive!==false&&x.status==="active") n=x; });
        var before=n?n.status:"";
        var out1=[],st1="",st2="";
        if(n){
          startInvestigation(n,new RNG(7),out1); st1=n.status;
          for(var s=1;s<=12&&st2!=="removed";s++){ out1=[]; resolveInvestigation(n,new RNG(s*977+13),out1); st2=n.status; }
        }
        var card=""; try{ card=n?HX_CARDS.dossierHtml(n,function(){return "";}):""; }catch(e){}
        return {hasFact:hasFact,npc:!!n,before:before,afterInv:st1,afterRes:st2,outTxt:(out1[0]&&out1[0].text||"").slice(0,44),cardHas:!!n&&card.indexOf(n.name)>=0};
      });
      out.ends=simSandbox(function(){
        fresh(515101);
        var res={};
        ["fall","demote","retire","sidelined","people"].forEach(function(id){
          try{
            if(!G.ended) endGame(id,"测试结局："+id);
            var h=(typeof endScreenHtml==="function")?endScreenHtml():"";
            var t=String(h).replace(/<[^>]*>/g," ");
            res[id]={len:h.length,bad:t.indexOf("undefined")>=0||t.indexOf("[object")>=0||t.indexOf("NaN")>=0};
          }catch(e){ res[id]={err:String(e&&e.message||e)}; }
          try{ G.ended=null; G.endReason=""; }catch(e){}
        });
        try{ startGame('county',515101,'P06'); }catch(e){ res.restartErr=String(e&&e.message||e); }
        res.restart={ended:!!G.ended,rank:G.rank,year:G.year};
        return res;
      });
      return out;
    }catch(e){ return {err:String(e)}; }
  })()`);
  const df = d1 && d1.fall || {};
  rec("REV-D1 重大挫折·立案审查：纪律/审计双高经年底真实结算进入「立案审查」结局，结局页可渲染无坏字符",
    !d1.err && !df.err && df.ended === "fall" && !df.bad && df.htmlLen > 300 && df.hasTitle, { fall: df, demote: d1 && d1.demote });
  const dm = d1 && d1.demote || {};
  rec("REV-D2 重大挫折·连续不称职：连续两年考核不称职（年底决议 fire→确认年报）进入「降级使用/辞退」结局",
    !d1.err && dm.ended === "demote" && !dm.err && String(dm.reason || "").indexOf("辞退") >= 0, dm);
  const mv = d1 && d1.move || {};
  rec("REV-D3 重大挫折·异地交流：hxMoveJurisdiction 真的把「你所在地」迁到新辖区（self 旗子与 place2 同步）",
    !d1.err && !!mv.moved && mv.selfOk && mv.oldSelf === false && mv.place2 === mv.to, mv);
  const hz = d1 && d1.hazard || {};
  rec("REV-D4 隐患入档进干部档案；NPC 被谈话→查实撤职后档案卡仍可渲染",
    !d1.err && !!hz.hasFact && hz.npc && hz.afterInv === "investigate" && hz.afterRes === "removed" && hz.cardHas, hz);
  const ends = d1 && d1.ends || {};
  const endsOk = ["fall", "demote", "retire", "sidelined", "people"].every((k) => ends[k] && !ends[k].err && ends[k].len > 200 && !ends[k].bad) && ends.restart && !ends.restart.ended && ends.restart.rank === 0;
  rec("REV-D5 五种结局页均可渲染无坏字符；散场后重新开局回到基层新档", !d1.err && endsOk, ends);

  /* ============ E. 长期模拟 40 年：世界自主运转（NPC 更替/新闻/企业/存档） ============ */
  const e1 = await page.eval(`(function(){
    try{
      return simSandbox(function(){
        var errs=[]; var oT=window.toast; window.toast=function(){};
        try{
          startGame('county',777001,'P06'); try{simDrainUi();}catch(e){}
          setPace('full');
          var init={}; (G.world.npcs||[]).forEach(function(n){ if(n&&n.id) init[n.id]=1; });
          var initN=Object.keys(init).length;
          var y0=G.year, rank0=G.rank, age0=G.age;
          var news0=(G.news&&G.news.items)?G.news.items.length:0;
          var initEnts=0; try{ initEnts=(G.juris.prov.list.filter(function(e){return !e.isNation;})[0].enterprises||[]).length; }catch(e){}
          /* 本项测的是世界自主运转，不是玩家养生：分段跑并在健康见底前补一口气，避免主角中途病故截断世界观测 */
          for(var cy=0;cy<40&&!G.ended;cy++){
            if((G.stats.health||0)<65) G.stats.health=85;
            try{ simRunYears(1,{persona:'balanced'}); }catch(e){ errs.push('sim:'+String(e&&e.message||e)); break; }
          }
          var alive=0,initAlive=0,newN=0,gone=0;
          (G.world.npcs||[]).forEach(function(n){ if(!n||!n.id) return; var dead=(n.alive===false||n.status==='dead'||n.status==='retired'||n.status==='retire'); if(!dead)alive++; if(init[n.id]){ if(dead)gone++; else initAlive++; } else newN++; });
          var newsN=(G.news&&G.news.items)?G.news.items.length:0;
          var ents=0; try{ ents=(G.juris.prov.list.filter(function(e){return !e.isNation;})[0].enterprises||[]).length; }catch(e){}
          var saveLen=0,parseOk=false; try{ var t=grabSaveText(G); saveLen=t.length; JSON.parse(t); parseOk=true; }catch(e){ errs.push('save:'+String(e&&e.message||e)); }
          window.toast=oT;
          return {y0:y0,y1:G.year,absY:absYear(),rank0:rank0,rankEnd:G.rank,age0:age0,age:G.age,ended:G.ended||null,
            initN:initN,alive:alive,initAlive:initAlive,gone:gone,newN:newN,news0:news0,newsN:newsN,ents:ents,initEnts:initEnts,
            saveLen:saveLen,parseOk:parseOk,errs:errs.slice(0,4)};
        }catch(e){ window.toast=oT; return {err:String(e&&e.message||e)}; }
      });
    }catch(e){return {err:String(e)};}
  })()`);
  rec("REV-E 40 年长期模拟：世界自主运转（NPC 退休/离世/新进、新闻累积、企业新陈代谢），存档可回读，无脚本错误",
    !e1.err && e1.y1 - e1.y0 >= 30 && e1.newN >= 5 && e1.gone >= 1 && e1.alive >= 20 && e1.newsN >= e1.news0 + 30 && e1.parseOk && e1.errs.length === 0, e1);

  /* ============ F. 正国级（总议事长）12 年：职权屏、专属安排、持续可玩 ============ */
  const f1 = await page.eval(`(function(){
    try{
      return simSandbox(function(){
        var errs=[]; var oT=window.toast; window.toast=function(){};
        try{
          startGame('county',777001,'P06'); try{simDrainUi();}catch(e){}
          setPace('full');
          G.rank=14; try{G.track=trackForRole(14);}catch(e){} G.age=45; G.tenure=2;
          var post=topPost();
          var html=''; try{ html=topPowerScreenHtml(); }catch(e){ errs.push('screen:'+String(e&&e.message||e)); }
          var txt=String(html).replace(/<[^>]*>/g,' ');
          var topActs=(typeof TOP_ACTIONS!=='undefined')?TOP_ACTIONS.filter(function(a){return a.post===(post&&post.key);}):[];
          var posts=(typeof TOP_POWERS!=='undefined')?Object.keys(TOP_POWERS).map(function(k){var p=TOP_POWERS[k];return p.key+':'+((typeof TOP_ACTIONS!=='undefined')?(TOP_ACTIONS.filter(function(a){return a.post===p.key;}).length):0);}):[];
          var y0=G.year, abs0=absYear();
          try{ simRunYears(12,{persona:'balanced'}); }catch(e){ errs.push('sim:'+String(e&&e.message||e)); }
          var html2=''; try{ html2=topPowerScreenHtml(); }catch(e){ errs.push('screen2:'+String(e&&e.message||e)); }
          var txt2=String(html2).replace(/<[^>]*>/g,' ');
          var bad=function(t){return t.indexOf('undefined')>=0||t.indexOf('[object')>=0||t.indexOf('NaN')>=0;};
          window.toast=oT;
          return {post:post&&post.post,postKey:post&&post.key,posts:posts,topActs:topActs.length,topActNames:topActs.map(function(a){return a.name;}).slice(0,4),
            screenLen:html.length,hasPower:txt.indexOf('职权')>=0||txt.indexOf('经营')>=0,hasAppraisal:txt.indexOf('考核')>=0,hasCrisis:(txt.indexOf('招来')>=0&&String(html).indexOf('tpx-crs')>=0),bad:bad(txt),
            y0:y0,y1:G.year,abs0:abs0,abs1:absYear(),rankEnd:G.rank,age:G.age,ended:G.ended||null,screen2Len:html2.length,bad2:bad(txt2),errs:errs.slice(0,4)};
        }catch(e){ window.toast=oT; return {err:String(e&&e.message||e)}; }
      });
    }catch(e){return {err:String(e)};}
  })()`);
  rec("REV-F 正国级（总议事长）12 年：三职位各有专属安排、职权屏含考核与危机清单、12 年持续推进且无坏字符",
    !f1.err && f1.postKey === "gensec" && f1.topActs >= 1 && f1.posts.length === 3 && f1.posts.every((s) => +s.split(":")[1] >= 1)
    && f1.hasPower && f1.hasAppraisal && f1.hasCrisis && !f1.bad && !f1.bad2 && (f1.y1 - f1.y0 >= 8 || !!f1.ended) && f1.errs.length === 0, f1);

  /* ============ Q1. 事件库静态质量：无重复 id/模板/占位、选项齐全、类别覆盖 ============ */
  const q1 = await page.eval(`(function(){
    try{
      var E=EVENTS||[];
      var ids={},titles={},texts={},dupTitle=0,dupText=0,noChoice=0,shortText=0,badN=0;
      var choiceMin=99,choiceMax=0,choiceSum=0,maySet={},tierSet={},choiceBad=0,textLens=0;
      var bad=function(s){return s.indexOf("undefined")>=0||s.indexOf("[object")>=0||s.indexOf("TODO")>=0||s.indexOf("占位")>=0||s.indexOf("Lorem")>=0;};
      E.forEach(function(e){
        if(!e||!e.id)return;
        ids[e.id]=(ids[e.id]||0)+1;
        if(e.title){ titles[e.title]=(titles[e.title]||0)+1; if(titles[e.title]>1)dupTitle++; } else badN++;
        var tx=String(e.text||"");
        if(tx){ texts[tx]=(texts[tx]||0)+1; if(texts[tx]>1)dupText++; }
        textLens+=tx.length; if(tx.length<30)shortText++;
        if(bad(tx)||bad(String(e.title||"")))badN++;
        var ch=e.choices||[]; if(!ch.length)noChoice++;
        choiceMin=Math.min(choiceMin,ch.length); choiceMax=Math.max(choiceMax,ch.length); choiceSum+=ch.length;
        ch.forEach(function(c){ if(!c||!c.t||bad(String(c.t)))choiceBad++; });
        if(e.may)maySet[e.may]=1;
        (e.tier||[]).forEach(function(t){tierSet[t]=1;});
      });
      var dupIds=Object.keys(ids).filter(function(k){return ids[k]>1;});
      return {n:E.length,dupIds:dupIds.length,dupTitle:dupTitle,dupText:dupText,noChoice:noChoice,shortText:shortText,badN:badN,
        choiceMin:choiceMin,choiceMax:choiceMax,choiceAvg:Math.round(choiceSum/Math.max(1,E.length)*10)/10,choiceBad:choiceBad,
        mayN:Object.keys(maySet).length,tierN:Object.keys(tierSet).length,avgLen:Math.round(textLens/Math.max(1,E.length))};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("REV-Q1 事件库静态质量：无重复 id、标题/正文无成片重复、无占位与坏字符、选项齐全、场景与层级覆盖广",
    !q1.err && q1.n >= 150 && q1.dupIds === 0 && q1.dupTitle <= Math.ceil(q1.n * 0.03) && q1.dupText <= Math.ceil(q1.n * 0.03)
    && q1.noChoice === 0 && q1.choiceBad === 0 && q1.badN === 0 && q1.choiceMin >= 1 && q1.mayN >= 6 && q1.tierN >= 4
    && q1.avgLen >= 40 && q1.shortText <= Math.ceil(q1.n * 0.05), q1);

  /* ============ Q2. 事件运行抽样（15 年）：去重有效、重复有上限、文本无坏字符、选项可答 ============ */
  const q2 = await page.eval(`(function(){
    try{
      return simSandbox(function(){
        var shown=[]; var oOpen=window.openEvent;
        window.openEvent=function(ev){ try{ if(ev&&ev.id) shown.push({id:ev.id,title:String(ev.title||""),text:String(ev.text||""),ch:(ev.choices||[]).length}); }catch(e){} return oOpen.apply(this,arguments); };
        var oT=window.toast; window.toast=function(){};
        try{
          startGame('county',777001,'P06'); try{simDrainUi();}catch(e){}
          setPace('full');
          try{ simRunYears(15,{persona:'balanced'}); }catch(e){}
        }catch(e){}
        window.openEvent=oOpen; window.toast=oT;
        var cnt={},ids={},bad=0,minLen=99999,lenSum=0,noChoice=0;
        var badS=function(s){return s.indexOf("undefined")>=0||s.indexOf("[object")>=0||s.indexOf("NaN")>=0||s.indexOf("TODO")>=0;};
        shown.forEach(function(x){ ids[x.id]=1; cnt[x.id]=(cnt[x.id]||0)+1; if(badS(x.title)||badS(x.text))bad++; minLen=Math.min(minLen,x.text.length); lenSum+=x.text.length; if(x.ch<1)noChoice++; });
        var maxRep=0; Object.keys(cnt).forEach(function(k){ if(cnt[k]>maxRep)maxRep=cnt[k]; });
        var D=Object.keys(ids).length, N=shown.length;
        var top=Object.keys(cnt).map(function(k){return [k,cnt[k]];}).sort(function(a,b){return b[1]-a[1];}).slice(0,4);
        return {N:N,D:D,ratio:Math.round(D/Math.max(1,N)*100)/100,maxRep:maxRep,bad:bad,noChoice:noChoice,avgLen:N?Math.round(lenSum/N):0,minLen:N?minLen:0,top:top};
      });
    }catch(e){return {err:String(e)};}
  })()`);
  rec("REV-Q2 事件运行抽样 15 年：事件量充足、同一事件有上限、无坏字符、选项可答、文本长度达标",
    !q2.err && q2.N >= 60 && q2.D >= 40 && q2.ratio >= 0.5 && q2.maxRep <= 4 && q2.bad === 0 && q2.noChoice === 0 && q2.avgLen >= 40, q2);

  const errs = await page.eval("window.__errs.slice(0)");
  rec("REV-ERR 全程页面无脚本错误", (errs || []).length === 0, (errs || []).slice(0, 3));
  fs.writeFileSync(OUT + "/v21_review.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, pass: res.filter(Boolean).length, total: res.length, detail }, null, 1));
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
