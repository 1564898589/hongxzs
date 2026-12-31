// V10.1-M 会议决议落地：十档立场、按位子开闸的会上动议、决议单、
// 财政/部门/项目/纪事出口与交办回告闭环。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-meet.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.rank=4;G.queue=[];G.lastMeetMo=0;G.energy=100;return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && typeof openMeeting==='function'");
  await sleep(300);

  /* 助手：开一场会（重试到人数够），把第一题换成指定议题，全桌答应跟你走以确保通过 */
  await page.eval(`(function(){
    window._mtOpen=function(k){
      for(var i=0;i<6;i++){
        G.screen=null;G.queue=[];G.energy=100;G.rank=4;
        G.month=(G.month%12)+1;G.lastMeetMo=-1;
        try{openMeeting(k);}catch(e){}
        if(G.meetState&&G.meetState.phase==="agenda"){
          /* 上一场会点的名、谈妥的人留在 NPC 身上，换一场会要重新摆事实 */
          G.meetState.attendees.forEach(function(id){
            var n=findNpc(id);if(!n)return;n.follow=false;n.pulled=false;n.calledOn=null;
          });
          return G.meetState;
        }
      }
      return null;
    };
    window._mtAgenda=function(id){
      var src=null;AGENDAS.forEach(function(a){if(a.id===id)src=a;});
      var ag=deep(src);G.meetState.agendas[0]=ag;G.meetState.idx=0;
      return ag;
    };
    window._mtAllFollow=function(){
      var ms=G.meetState;
      ms.attendees.forEach(function(id){var n=findNpc(id);if(n)n.follow=true;});
      return ms.attendees.length;
    };
    return true;
  })()`);

  /* 1) 十四步：步骤表齐全；开场在「议事」，表决后到「定案」，换题回到「沟通/发言」区间 */
  const step14 = await page.eval(`(function(){
    try{
      var ms=_mtOpen("exec");if(!ms)return {err:"no meeting"};
      var s0=meetStepIndex(ms),line0=meetStepLine(ms);
      _mtAllFollow();meetingVote(0);
      var s1=meetStepIndex(G.meetState);
      meetingNext();
      var s2=meetStepIndex(G.meetState);
      return {n:MEET_STEPS.length,words:MEET_STEPS.map(function(x){return x.n;}),
        s0:s0,s1:s1,s2:s2,line0:line0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("STEP14 流程分十四步（召集→回告）：开会停在议事、表决后到定案、进入下一题回到发言区间，屏幕上写第几步",
    !!step14 && !step14.err && step14.n === 14 && step14.words.indexOf("交办") >= 0 && step14.words.indexOf("回告") === 13 &&
    step14.s0 === 4 && step14.s1 === 10 && step14.s2 >= 7 && step14.s2 < 10 &&
    /第 4\/14 步/.test(step14.line0), step14);

  /* 2) 十档立场：每人都有 0–9 档人话；赞成的人档位不低于 7，反对的不高于 2；桌上至少出现三档 */
  const stance = await page.eval(`(function(){
    try{
      var ms=_mtOpen("exec");if(!ms)return {err:"no meeting"};
      var ag=G.meetState.agendas[0],rows=[];
      G.meetState.attendees.forEach(function(id){
        var n=findNpc(id);if(!n)return;
        var sd=stanceDetail(n,ag,ag.options[0]);
        rows.push({id:id,lv:sd.lv,st:sd.st,w:MEET_STANCE_LEVELS[sd.lv]});
      });
      var bad=[];
      rows.forEach(function(r){
        if(!(r.lv>=0&&r.lv<=9))bad.push("lv");
        if(!r.w)bad.push("word");
        if(r.st==="support"&&r.lv<7)bad.push("sup"+r.lv);
        if(r.st==="oppose"&&r.lv>2)bad.push("opp"+r.lv);
        if(r.st==="swing"&&(r.lv<3||r.lv>6))bad.push("sw"+r.lv);
      });
      var distinct={};rows.forEach(function(r){distinct[r.lv]=1;});
      return {n:rows.length,bad:bad.slice(0,5),lvs:rows.map(function(r){return r.lv;}),
        words:rows.map(function(r){return r.w;}).slice(0,3),distinct:Object.keys(distinct).length};
    }catch(e){return {err:e.message};}
  })()`);
  /* 1.3.16 起同路派系的人会往你这边软一档（临时盟友 +0.03），三人桌可能出现两档并存，故下限改为 2 档 */
  chk("STANCE10 十档立场：每人一个档位并有说法，赞成≥7、反对≤2、拿不准落在中间三档，桌上至少两种档位",
    !!stance && !stance.err && stance.n >= 2 && stance.bad.length === 0 &&
    stance.distinct >= 2 && stance.words.every(w => typeof w === "string" && w.length >= 4), stance);

  /* 3) 按位子开闸：自己主持的会能点名、能休会；别人主持的会点不了名，保留意见随时可记 */
  const gate = await page.eval(`(function(){
    try{
      var own=_mtOpen("exec");
      var a1=meetActAvail("call"),a2=meetActAvail("recess"),a3=meetActAvail("dissent");
      var boss=_mtOpen("standing");
      var b1=meetActAvail("call"),b3=meetActAvail("dissent");
      return {ownChair:!own.hostId,a1:a1.ok,a2:a2.ok,a3:a3.ok,
        bossHost:!!(boss&&boss.hostId),b1:b1.ok,b1why:b1.why||"",b3:b3.ok};
    }catch(e){return {err:e.message};}
  })()`);
  chk("GATE 主持的会能点名与休会；书记主持的会轮不到你点名（写清差在哪），保留意见随时能记",
    !!gate && !gate.err && gate.ownChair && gate.a1 && gate.a2 && gate.a3 &&
    gate.bossHost && !gate.b1 && /主持|书记|轮/.test(gate.b1why || "") && gate.b3, gate);

  /* 4) 点名真推进会：被点的人在那一题上分数往你这边挪，只许点一次 */
  const call = await page.eval(`(function(){
    try{
      var ms=_mtOpen("exec");if(!ms)return {err:"no meeting"};
      var ag=null,target=null,aiPick=0;
      for(var ai=0;ai<ms.agendas.length&&!target;ai++){
        var candAg=ms.agendas[ai];if(!candAg.options||!candAg.options.length)continue;
        ms.attendees.forEach(function(id){
          if(target||id===ms.hostId)return;
          var n=findNpc(id);if(!n)return;
          if(stanceDetail(n,candAg,candAg.options[0]).st==="swing"){target=n;ag=candAg;aiPick=ai;}
        });
      }
      if(!target){
        ms.calledThis=0;meetStepAct("call");
        var noneCalled=ms.attendees.every(function(id){var n=findNpc(id);return !n||!n.calledOn;});
        return {noSwingTruthful:noneCalled&&!ms.calledThis};
      }
      ms.idx=aiPick;ms.calledThis=0;
      var s0=stanceDetail(target,ag,ag.options[0]).s;
      var sOther0=ag.options[1]?stanceDetail(target,ag,ag.options[1]).s:null;
      meetStepAct("call");
      var s1=stanceDetail(target,ag,ag.options[0]).s;
      var sOther1=ag.options[1]?stanceDetail(target,ag,ag.options[1]).s:null;
      var again=meetActAvail("call");
      return {name:target.name,called:target.calledOn===ag.id,s0:Math.round(s0*1000)/1000,s1:Math.round(s1*1000)/1000,
        otherDelta:(sOther1!==null)?Math.round((sOther1-sOther0)*1000)/1000:0,
        again:again.ok,againWhy:again.why||"",logs:G.log.filter(function(x){return String(x.text||x.what||"").indexOf("点名")>=0;}).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CALL 点名请摇摆者先发言：主方案分数往上挪一档、对立选项不白加、同一题不能再点第二次（整桌真无摇摆者时不假点）",
    !!call && !call.err && (call.noSwingTruthful ||
      (call.called && call.s1 > call.s0 && call.otherDelta === 0 && !call.again &&
        /点过名/.test(call.againWhy || ""))), call);

  /* 5) 保留意见进账：记下之后表决通过，台账那条决议要带着你保留意见的标记 */
  const dissent = await page.eval(`(function(){
    try{
      var ms=_mtOpen("exec");if(!ms)return {err:"no meeting"};
      _mtAgenda("bud_budget");_mtAllFollow();
      meetStepAct("dissent");
      var flag=!!G.meetState.dissent;
      meetingVote(0);
      var lg=G.agendaLedger[G.agendaLedger.length-1];
      return {flag:flag,lgDissent:lg&&lg.dissent,outcome:lg&&lg.outcome,hasNo:!!(lg&&lg.no)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DISSENT 记下保留意见后照样表决：决议台账那条带着异议标记，决议单有号",
    !!dissent && !dissent.err && dissent.flag && dissent.lgDissent === 1 && dissent.outcome === "pass" && dissent.hasNo, dissent);

  /* 6) 财政出口：预算题通过 → 决议单写明承办与期限，本级账上真记一笔列支，编号入册 */
  const fin = await page.eval(`(function(){
    try{
      var ms=_mtOpen("exec");if(!ms)return {err:"no meeting"};
      var ag=_mtAgenda("bud_budget");_mtAllFollow();
      var led=selfJurisLedger(),q0=(led&&led.queueSpend)||0,rev=led&&led.revenue||0;
      var o0=(G.execOrders||[]).length;
      meetingVote(0);
      var o=G.meetState.lastVote.exec;
      var q1=(selfJurisLedger()||{}).queueSpend||0;
      var exp=Math.round(3*rev*0.01);
      return {pass:G.meetState.lastVote.pass,rev:rev,spend:o&&o.spend,q0:q0,q1:q1,exp:exp,
        dept:o&&o.dept,no:o&&o.no,due:o&&o.due,status:o&&o.status,orders:(G.execOrders||[]).length-o0,
        doc:(function(){var h=document.querySelector(".exec-doc");return h?h.textContent.slice(0,80):"";})()};
    }catch(e){return {err:e.message};}
  })()`);
  chk("EXEC-FIN 预算题通过：决议单有号、承办财政统筹、限四个月回告；本级账本真追加列支（按收入一个百分点折算），决议单上屏",
    !!fin && !fin.err && fin.pass && fin.spend > 0 && Math.abs(fin.spend - fin.exp) <= 2 &&
    Math.abs((fin.q1 - fin.q0) - fin.spend) <= 1 && fin.dept === "财政统筹" && /议决字第/.test(fin.no || "") &&
    fin.orders === 1 && fin.doc.indexOf("决议单") >= 0, fin);

  /* 7) 项目出口：重大立项通过 → 交发展改革承办；交办单带期限，财政同样记一笔 */
  const proj = await page.eval(`(function(){
    try{
      var ms=_mtOpen("exec");if(!ms)return {err:"no meeting"};
      var ag=_mtAgenda("proj_big");_mtAllFollow();
      meetingVote(2);
      var o=G.meetState.lastVote.exec;
      var lg=G.agendaLedger[G.agendaLedger.length-1];
      return {pass:G.meetState.lastVote.pass,dept:o&&o.dept,topic:o&&o.topic,spend:o&&o.spend,
        lgAid:lg&&lg.aid,lgNo:lg&&lg.no};
    }catch(e){return {err:e.message};}
  })()`);
  chk("EXEC-PROJ 重大立项通过：交发展改革承办，台账与交办单同一件、同一个号，列支随决议落地",
    !!proj && !proj.err && proj.pass && proj.dept === "发展改革" && proj.topic === "project" &&
    proj.spend > 0 && proj.lgAid === "proj_big" && /议决字第/.test(proj.lgNo || ""), proj);

  /* 8) 交办闭环：会议选择屏列出交办单；到期未回告转逾期，并留一条警告日志 */
  const loop = await page.eval(`(function(){
    try{
      openScreen("meetpick");
      var txt=document.body.textContent||"";
      var hasOrders=txt.indexOf("交办单")>=0;
      var o=(G.execOrders||[])[0];
      o.due=ledgerNow()-1;
      var logs0=G.log.length;
      meetExecTick();
      var word=meetExecStatusWord(o);
      var logHit=G.log.slice(0,6).some(function(x){return String(x.text||x.what||"").indexOf("交办逾期")>=0;});
      return {hasOrders:hasOrders,status:o.status,word:word,logHit:logHit};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ORDER-LOOP 会议选择屏列出「上一场会的交办单」；到期没回告转「逾期未回」并记一条警告",
    !!loop && !loop.err && loop.hasOrders && loop.status === "late" && loop.word === "逾期未回" && loop.logHit, loop);

  /* 9) 存读档：会中存档恢复后交办单原样；读档落回主屏（引擎本就不留半场会）；决议单字段不丢 */
  const trip = await page.eval(`(function(){
    try{
      closeMeeting();G.queue=[];
      var ms=_mtOpen("exec");
      var oCount=(G.execOrders||[]).length;
      var no0=oCount?(G.execOrders[G.execOrders.length-1].no):"";
      var lg0=oCount?(G.execOrders[G.execOrders.length-1].lg):"";
      save();flushSave();G=null;continueGame();
      var last=(G.execOrders||[])[G.execOrders.length-1]||{};
      var lg=(typeof ledgerFind==="function"&&lg0)?ledgerFind(lg0):null;
      return {orders:(G.execOrders||[]).length,seq:G.execSeq,
        noSame:oCount?(last.no===no0):true,lgOk:lg0?(!!lg&&lg.no===no0):true,
        home:G.screen===null&&!G.meetState};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 会中存档再读：交办单与决议单号原样回来（台账同号），读档落回主屏不留半场会",
    !!trip && !trip.err && trip.orders >= 1 && trip.noSame && trip.lgOk && trip.home, trip);

  /* 10) 同种子同底账：两局同样的会、同样的票与决议单号 */
  const det = await page.eval(`(function(){
    try{
      function run(){
        return simSandbox(function(){
          startGame("county",515007,"jianglan");
          G.rank=4;G.queue=[];G.energy=100;
          for(var t=0;t<6&&!G.meetState;t++){
            G.month=(G.month%12)+1;G.lastMeetMo=-1;G.screen=null;G.energy=100;
            openMeeting("exec");
          }
          if(!G.meetState)return "no";
          var ag=null;AGENDAS.forEach(function(a){if(a.id==="bud_budget")ag=deep(a);});
          G.meetState.agendas[0]=ag;G.meetState.idx=0;
          G.meetState.attendees.forEach(function(id){var n=findNpc(id);if(n)n.follow=true;});
          meetingVote(0);
          var v=G.meetState.lastVote,o=v.exec||{};
          return JSON.stringify({s:v.sup,o:v.opp,a:v.abs,pass:v.pass,no:o.no,sp:o.spend});
        });
      }
      var a=run(),b=run();
      var pa={};try{pa=JSON.parse(a);}catch(e){}
      return {same:a===b&&a!=="no",pass:pa.pass,no:pa.no,len:a.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DET 同种子同开局：两遍的票数与决议单号逐字相同",
    !!det && !det.err && det.same && det.pass === true && /议决字第/.test(det.no || ""), det);

  /* 11) 界面：会场写步骤与十档说法，结果页有决议单；390 窄屏不横向溢出 */
  await page.eval(`(function(){closeMeeting();G.queue=[];var ms=_mtOpen("exec");_mtAllFollow();meetingVote(0);render();return true;})()`);
  await sleep(350);
  const ui = await page.eval(`(function(){
    try{
      var txt=document.body.textContent||"";
      var lvHit=MEET_STANCE_LEVELS.some(function(w){return txt.indexOf(w)>=0;});
      var doc=!!document.querySelector(".exec-doc");
      var overflow=document.documentElement.scrollWidth>window.innerWidth+2;
      return {lvHit:lvHit,doc:doc,overflow:overflow,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 结果页：逐人表态带十档说法、决议单在页面上，桌面无横向溢出",
    !!ui && !ui.err && ui.lvHit && ui.doc && !ui.overflow, ui);
  await sleep(300);
  await page.shot("_dev/shots/v072-meet-result.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const ui390 = await page.eval("(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()");
  chk("UI390 390 窄屏结果页与决议单不横向溢出", !!ui390 && ui390.sw <= ui390.iw + 2, ui390);
  await page.shot("_dev/shots/v072-meet-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);
  await page.eval("(function(){G.screen=null;G.meetState=null;render();return true;})()");
  await sleep(250);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (12 - bad) + "/12 passed");
}