// 1.0 审计批次1永久回归：自检根因（真读档迁移/起点层级/结案新月）+ NPC在职越权 + crimeCase/G.ended正式权力门禁
// 只打印 FAIL 与 SUMMARY x/y；详细证据写入 HX_AUDIT_EVID 指定路径。
import { writeFileSync } from "node:fs";

const BASE = process.env.HX_AUDIT_BASE || "http://127.0.0.1:8791/index.html";
const EVID = process.env.HX_AUDIT_EVID || "_dev/audit-b1-evidence.json";

export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("typeof startGame==='function' && typeof debugCheckSaveMigration==='function'", 40000);

  const out = await page.eval(`(function(){
    window.confirm=function(){return true;};
    var checks=[];
    function T(name, ok, detail){ checks.push({name:name, ok:!!ok, detail:detail===undefined?null:detail}); }

    // ---------- A. 三项自检真实链路 ----------
    var m1=debugCheckSaveMigration();
    var m2=debugCheckSaveMigration();
    T("SaveMigration 真实读档迁移 ok 且多次稳定", m1.ok===true && m2.ok===true, {
      r1:{ok:m1.ok,flags:m1.flags,badType:m1.badType,miss:m1.miss,missingLadder:m1.missingLadder,dupFacts:m1.dupFacts,loadedFresh:m1.loadedFresh,factsKept:m1.factsKept,gainedByLoad:m1.gainedByLoad},
      r2:{ok:m2.ok,flags:m2.flags,gainedByLoad:m2.gainedByLoad}
    });
    T("SaveMigration 载入零重奖且保留原有 facts", m1.gainedByLoad===0 && m1.factsKept===true && m1.loadedFresh===true,
      {gainedByLoad:m1.gainedByLoad,factsKept:m1.factsKept,loadedFresh:m1.loadedFresh});
    var os1=debugCheckOriginScenes();
    T("OriginScenes 起点专属事件层级与闸门全过", os1 && os1.ok===true, os1&&os1.flags);
    var tl1=debugCheckTrendLayer();
    T("TrendLayer 整局年度结案开新月全过", tl1 && tl1.ok===true && tl1.flags.length===0, tl1&&{ok:tl1.ok,flags:tl1.flags});

    // ---------- B. NPC 非 active 在职越权 ----------
    var bres=simSandbox(function(){
      startGame("city" in (ORIGINS.reduce(function(o,x){o[x.key]=1;return o;},{}))?"city":ORIGINS[0].key,880201,"P06");
      simDrainUi(); G.queue.length=0;
      var R={};
      // B1. npcAtTitle：非 active 本人（哪怕 close=true 或同名继任者在后）不返回
      var nt=(typeof isNpcActive==="function")?isNpcActive:null;
      var base=G.world.npcs.filter(function(x){return x.status==="active"&&x.title&&x.tier!=="nation";})[0];
      var clone=deep(base); clone.id="probe_b1_holder"; clone.close=true; clone.title="__专席探针__";
      G.world.npcs.unshift(clone);
      var nonActSt=["investigate","jailed","convicted","transfer","retire","removed","released"];
      var leakSt=[];
      for(var i=0;i<nonActSt.length;i++){
        clone.status=nonActSt[i]; clone.alive=true;
        var hit=npcAtTitle(clone.tier,"__专席探针__");
        if(hit)leakSt.push(nonActSt[i]+"->"+hit.id);
      }
      clone.status="active";
      var activeHit=npcAtTitle(clone.tier,"__专席探针__");
      R.npcAtTitleOnlyActive=(leakSt.length===0 && activeHit && activeHit.id==="probe_b1_holder");
      R.npcAtTitleLeaks=leakSt;
      // 同名位子上：排在前面的非 active close 人不得挡住后面的 active 继任者
      var st2=G.world.npcs.find(function(x){return x.id==="probe_b1_holder";});
      st2.title=base.title; st2.tier=base.tier; st2.jur=base.jur; st2.status="jailed"; st2.close=true;
      var idxBase=G.world.npcs.indexOf(base);
      var hi2=npcAtTitle(base.tier,base.title);
      R.npcAtTitleSkipsBadForSucc=(hi2 && hi2.status==="active" && hi2.id!=="probe_b1_holder");

      // B2. buildLeadership：jailed/investigate/transfer 不进中央班子，空椅不找非 active 兜底，有 active 继任者则坐继任者
      var L0=LEADERSHIP_POSTS[0], post=L0.post;
      var holders=G.world.npcs.filter(function(x){return x.tier==="state"&&x.title===post&&x.alive;});
      var hp=holders[0]||G.world.npcs.find(function(x){return x.status==="active";});
      G.world.npcs.forEach(function(x){if(x!==hp&&x.tier==="state"&&x.title===post)x.title="__调离旧职__";});
      hp.tier="state";hp.title=post;hp.jur="执政党中央";hp.status="jailed";hp.alive=true;
      buildLeadership();
      var e1=(G.leadership||[]).filter(function(x){return x.post===post;})[0];
      var emptyOk=!!(e1 && !e1.npc);
      // runAudit 能查出“非 active 仍在 G.leadership 引用里”
      hp.status="active";buildLeadership();hp.status="jailed";
      var aud=HX_STATE.runAudit();
      var auditCaught=aud.rows.some(function(r){return r.where==="G.leadership"&&r.id===hp.id;});
      var succ=deep(hp); succ.id="probe_b1_succ"; succ.status="active"; succ.alive=true;
      G.world.npcs.push(succ);
      buildLeadership();
      var e2=(G.leadership||[]).filter(function(x){return x.post===post;})[0];
      R.leadershipEmptyNotJailed=emptyOk;
      R.leadershipSuccIsActive=!!(e2&&e2.npc&&e2.npc.id==="probe_b1_succ");
      R.runAuditCatchesJailedLeader=auditCaught;

      // B3. openMeeting：boss/peers/rival/staff 为服刑/一审/审查/闲职时，不进 roll/hostId/delegs；恢复 active 后班长正常主持
      G.rank=6; G.track=trackForRole(G.rank);
      var tier=postTier();
      var cand=G.world.npcs.filter(function(x){return x.tier===tier&&x.alive;});
      while(cand.length<6){ var c=deep(cand[0]); c.id="probe_fill_"+(cand.length); G.world.npcs.push(c); cand.push(c); }
      var ids5=cand.slice(0,5).map(function(x){x.status="active";return x.id;});
      var badAssign=[["investigate",ids5[0]],["jailed",ids5[1]],["convicted",ids5[2]],["transfer",ids5[3]],["investigate",ids5[4]]];
      G.npc.boss={wid:ids5[0]}; G.npc.disc={wid:ids5[1]}; G.npc.rival={wid:ids5[2]};
      G.npc.peers=[{wid:ids5[3]},{wid:ids5[4]}]; G.npc.staff=[{wid:ids5[1]}];
      // 把 jailed 者推到 boss（hostTag=boss 会优先让 boss 主持）
      G.npc.boss={wid:ids5[1]}; G.npc.rival={wid:ids5[0]}; G.npc.peers=[{wid:ids5[2]},{wid:ids5[3]}];
      badAssign.forEach(function(pair){ var p=findNpc(pair[1]); p.status=pair[0]; p.tier=tier; p.alive=true; });
      G.screen=null; G.meetState=null; G.lastMeetMo=-1;
      var mkey=Object.keys(MEETINGS).filter(function(k){return MEETINGS[k]&&MEETINGS[k].hostTag==="boss"&&!MEETINGS[k].elect;})[0]||"parlia";
      openMeeting(mkey,{force:true});
      var ms=G.meetState, badIds5=badAssign.map(function(x){return x[1];});
      var rollBad=ms?ms.roll.filter(function(id){return badIds5.indexOf(id)>=0;}):["NO_MS"];
      var hostOk=ms&&(badIds5.indexOf(ms.hostId)<0)&&(!ms.hostId||findNpc(ms.hostId).status==="active");
      var delegsStr=ms?JSON.stringify(ms.delegs||{}):"";
      var delegsBad=badIds5.filter(function(id){return delegsStr.indexOf(id)>=0;});
      R.meetExcludesNonActive=(!!ms && rollBad.length===0 && hostOk && delegsBad.length===0);
      R.meetDiag={mkey:mkey,tier:tier,rollLen:ms&&ms.roll.length,rollBad:rollBad,hostId:ms&&ms.hostId,hostOk:hostOk,delegsBad:delegsBad};
      // 阳性对照：同批人恢复 active，班长确实回来主持
      ids5.forEach(function(id){findNpc(id).status="active";});
      G.meetState=null;G.screen=null;G.lastMeetMo=-1;
      openMeeting(mkey,{force:true});
      R.meetActiveBossHosts=!!(G.meetState&&G.meetState.hostId===ids5[1]);
      G.meetState=null;G.screen=null;

      // B4. nomSeats：byWid 熟人座不放非 active
      findNpc(ids5[1]).status="jailed"; findNpc(ids5[2]).status="convicted";
      var seats=nomSeats(G.rank,G.track||null);
      var seatBad=seats.filter(function(s){return s.p&&s.p.status!=="active";}).map(function(s){return s.p.id+":"+s.p.status;});
      R.nomSeatsNoNonActive=(seatBad.length===0 && seats.length>0);
      R.nomSeatDiag=seatBad;
      findNpc(ids5[1]).status="active"; findNpc(ids5[2]).status="active";

      // B5. echoLiveCast：服刑且挂着纪检旧 title 的人不触发纪检回查
      var jn=findNpc(ids5[3]), an=findNpc(ids5[4]);
      jn.status="jailed"; jn.title="纪委书记"; an.status="active";
      var cast=echoLiveCast({involvedCharacters:[{id:jn.id,role:"纪检"},{id:an.id,role:"当事人"}]});
      R.echoCastOnlyActive=(cast.length===1&&cast[0].npc.id===an.id);
      jn.status="active";

      // B6. resolveInvestigation 未查实落 transfer（去闲职与文案一致），且 transfer 到龄退休
      var ip=cand[5]; ip.status="investigate"; ip.alive=true; ip.amb=null;
      var iout=[];
      resolveInvestigation(ip,{chance:function(){return false;}},iout);
      R.investClearToTransfer=(ip.status==="transfer"&&iout.length>0);
      ip.tier="town";ip.age=65;ip.health=90;
      livingTickYear();
      R.transferRetiresAtAge=(ip.status==="retire");
      return R;
    });
    T("npcAtTitle 只返回 active 且不被非 active close 压过", bres.npcAtTitleOnlyActive && bres.npcAtTitleSkipsBadForSucc, {leaks:bres.npcAtTitleLeaks,skip:bres.npcAtTitleSkipsBadForSucc});
    T("buildLeadership 非 active 空椅不兜底、继任者 active、runAudit 能查出", bres.leadershipEmptyNotJailed && bres.leadershipSuccIsActive && bres.runAuditCatchesJailedLeader, {e:bres.leadershipEmptyNotJailed,s:bres.leadershipSuccIsActive,a:bres.runAuditCatchesJailedLeader});
    T("openMeeting roll/hostId/delegs 全排除非 active，active 班长正常主持", bres.meetExcludesNonActive && bres.meetActiveBossHosts, bres.meetDiag);
    T("nomSeats 熟人座位排除非 active", bres.nomSeatsNoNonActive, bres.nomSeatDiag);
    T("echoLiveCast 只含 active（服刑纪检旧 title 不触发回查）", bres.echoCastOnlyActive, null);
    T("调查未查实去闲职 status=transfer 且 transfer 到龄退休", bres.investClearToTransfer && bres.transferRetiresAtAge, bres);

    // ---------- C. 玩家 crimeCase / G.ended 正式权力门禁 ----------
    var cres=simSandbox(function(){
      startGame("county",880301,"P06");
      simDrainUi(); G.queue.length=0; G.screen=null;
      var R={};
      // 找一个 postTier 达到 nation/state 的高职级，解锁 intl/policy 测试
      var highRank=1;
      for(var r=0;r<ROLES.length;r++){ if(!ROLES[r])continue; G.rank=r; var pt=postTier(); if(pt==="nation"||pt==="state"){highRank=r;break;} }
      G.rank=highRank; G.track=trackForRole(G.rank);
      G.tenure=20; G.age=42; G.energy=100;
      // 找一个当前昼夜下本来就能做的工作动作（cost>=0）作为阳性对照
      var workA=null, workCur=G.sched.cur;
      for(var c=0;c<12&&!workA;c++){
        G.sched.cur=c; G.energy=100;
        for(var i=0;i<ACTIONS.length;i++){
          var a=ACTIONS[i];
          if(a&&!(a.cost<0)&&canDo(a)){workA=a;workCur=c;break;}
        }
      }
      G.sched.cur=workCur; G.energy=100; G.screen=null; G.queue.length=0;
      R.workPositive=!!workA;
      R.workKey=workA&&workA.key;

      // 政策阳性对照：ensure 后找一个当前 canOp.ok 的政策操作
      var polPick=null;
      try{
        var P=HX.policy.ensure(G);
        var pids=Object.keys(P.policies||{});
        var ops=["feedback","localPlan","adjustProv","pause","resume","terminate"];
        for(var pi=0;pi<pids.length&&!polPick;pi++){
          var pol=P.policies[pids[pi]];
          for(var oi=0;oi<ops.length;oi++){
            if(HX.policy.canOp(G,pol,ops[oi],pol.id).ok){polPick={id:pol.id,op:ops[oi]};break;}
          }
        }
      }catch(ePol){R.polErr=String(ePol&&ePol.message||ePol);}

      // 国际阳性对照
      var intlPick=null;
      try{
        var I=HX.intl.ensure(G), cids=Object.keys(I.c||{});
        var ikeys=["visit","aid","trade","invest","tech","energy","sanction"];
        for(var ci=0;ci<cids.length&&!intlPick;ci++){
          for(var ki=0;ki<ikeys.length;ki++){
            if(HX.intl.canAct(G,cids[ci],ikeys[ki]).ok){intlPick={id:cids[ci],k:ikeys[ki]};break;}
          }
        }
      }catch(eI){R.intlErr=String(eI&&eI.message||eI);}

      // 谋划阳性对照（挑 reachOf=0 且无需第二对象的非 sow 谋划）
      var schPick=null;
      var nForSch=G.world.npcs.filter(function(n){return n.status==="active"&&n.alive&&reachOf(n)===0;})[0];
      if(nForSch){
        var defs=SCHEME_TYPES.filter(function(d){return d.key!=="sow"&&(!d.req||d.req(nForSch,getRel(nForSch.id)));});
        if(defs.length)schPick={key:defs[0].key,tid:nForSch.id};
      }

      // interact 阳性对照
      var intPick=null;
      var nForInt=G.world.npcs.filter(function(n){return n.status==="active"&&n.alive&&reachOf(n)===0;})[0];
      if(nForInt){
        var ia=INTERACT.filter(function(a){return a.grp!=="权力"&&(!a.need||!a.need(nForInt,getRel(nForInt.id)))&&a.time===curTimeType();})[0]
             ||INTERACT.filter(function(a){return a.grp!=="权力"&&(!a.need||!a.need(nForInt,getRel(nForInt.id)));})[0];
        if(ia){ intPick={id:nForInt.id,key:ia.key}; if(ia.time!==curTimeType()){ for(var cc=0;cc<12;cc++){G.sched.cur=cc;if(curTimeType()===ia.time)break;} } }
      }

      // 正常未涉案态基线采集（用来比对在押时不变化）
      R.polPositive=!!polPick; R.intlPositive=!!intlPick; R.schPositive=!!schPick; R.intPositive=!!intPick;
      // 正常态 startScheme 确实能起一计
      if(schPick){
        G.energy=100; G.queue.length=0; G.screen=null;
        var scLen0=(G.schemes||[]).length;
        startScheme(schPick.key,schPick.tid);
        R.schNormalStarts=(G.schemes||[]).length>scLen0;
        // 把刚起的计撤掉，便于后面在押对照
        G.schemes=(G.schemes||[]).filter(function(s){return !(s.status==="active"&&s.target===schPick.tid);});
      }

      // 立案：真实 playerCrimeAdd + playerCaseStart
      playerCrimeAdd("bribe",{id:"probe_b1_bribe",target:"",tname:""});
      var cs=playerCaseStart(false);
      R.caseStarted=!!cs&&cs.stage==="investigate";
      R.custodyTrue=(typeof playerCustody==="function"&&playerCustody()===true);

      // 1) canDo / actionGate / perform：工作动作全挡，纯休整放行
      G.energy=50; G.screen=null; G.queue.length=0; G.sched.cur=workCur;
      var workLeak=ACTIONS.filter(function(a){return a&&!(a.cost<0)&&canDo(a);}).map(function(a){return a.key;});
      R.workCanDoAllBlocked=(workLeak.length===0 && workA!==null);
      R.workLeakSample=workLeak.slice(0,5);
      R.actionGateBlocked=(typeof actionGate==="function"&&actionGate(workA||{cost:1,time:"day"},(typeof actionContext==="function"?actionContext():null)||{}).ok===false);
      var eB=G.energy, curB=G.sched.cur;
      if(workA){ G.screen=null; G.queue.length=0; perform(workA.key); }
      R.performBlocked=(G.energy===eB && G.sched.cur===curB && G.queue.length===0);
      var restAct=ACTIONS.filter(function(a){return a&&a.cost<0&&!(a.time==="day"&&curTimeType()!=="day")&&!(a.time==="night"&&curTimeType()!=="night");})[0];
      R.restAllowedInCustody=!!(restAct&&canDo(restAct));

      // 2) planDecision / stallTick：跨职级不出现 promote/elect/demote/fire，不触发在押平调
      var dLeaks=[], dCustMiss=[];
      [0,1,3,5,8,11,12,13].forEach(function(rk){
        if(!ROLES[rk])return;
        G.rank=rk; G.tenure=99; G.age=38; G.hidden.discipline=0; G.stats.trust=95; G.stats.integrity=95; G.stats.achievement=95;
        var dd=planDecision(95);
        if(dd.action!=="stay")dLeaks.push(rk+":"+dd.action);
        if(!dd.custodyHold)dCustMiss.push(rk);
      });
      R.planAllStay=dLeaks.length===0&&dCustMiss.length===0;
      R.planDiag={leaks:dLeaks,noFlag:dCustMiss};
      G.stall=15; G.age=58;
      R.stallNoFlatline=(stallTick({action:"stay",custodyHold:true,why:"再压一压"})===null);
      // 正常态标记不误带 custodyHold
      G.flags.crimeCase=null;
      G.rank=1;G.tenure=99;G.age=35;G.stats.achievement=95;
      R.normalPlanNoCustodyFlag=planDecision(95).custodyHold!==true;
      // 恢复立案继续后续检查
      G.flags.crimeCase=cs;

      // 3) 国际：canAct 与 act 双挡，且不扣精力、不写 actYear
      if(intlPick){
        G.rank=highRank; G.track=trackForRole(G.rank);
        // 重挑一个在非冷却下本可用的国际行动（前面未执行过 intl.act，actYear 干净）
        G.energy=80;
        var canB=HX.intl.canAct(G,intlPick.id,intlPick.k);
        var eI0=G.energy, yrI0=HX.intl.ensure(G).c[intlPick.id].actYear[intlPick.k];
        var aI=HX.intl.act(G,intlPick.id,intlPick.k);
        R.intlBlocked=(!canB.ok && aI.ok===false && G.energy===eI0 && HX.intl.ensure(G).c[intlPick.id].actYear[intlPick.k]===yrI0);
        R.intlDiag={canOk:canB.ok,actOk:aI.ok,msg:aI.msg,why:canB.why};
      }

      // 4) 政策：canOp 与 act 双挡
      if(polPick){
        var pcB=HX.policy.canOp(G,HX.policy.ensure(G).policies[polPick.id],polPick.op,polPick.id);
        var pa=HX.policy.act(G,polPick.op,polPick.id);
        R.policyBlocked=(!pcB.ok && pa.ok===false);
        R.polDiag={canOk:pcB.ok,actOk:pa.ok,msg:pa.msg};
      }

      // 5) startScheme / interact / openMeeting：在押全部不执行
      G.rank=highRank; G.track=trackForRole(G.rank); G.energy=90; G.queue.length=0; G.screen=null;
      var scN=(G.schemes||[]).length, eS=G.energy;
      if(schPick){
        // 换一个未在施目标避免命中“已有谋划”前置
        var n2=G.world.npcs.filter(function(n){return n.status==="active"&&n.alive&&reachOf(n)===0&&!(G.schemes||[]).some(function(s){return s.status==="active"&&s.target===n.id;});})[0]||findNpc(schPick.tid);
        startScheme(schPick.key,n2.id);
      }
      R.schBlocked=((G.schemes||[]).length===scN && G.energy===eS);

      var nInt2=findNpc(intPick?intPick.id:0)||nForInt;
      if(intPick&&nInt2){
        G.queue.length=0;G.screen=null;G.sched.cur=0;
        for(var cc2=0;cc2<12;cc2++){G.sched.cur=cc2;if(curTimeType()==="day")break;}
        G.energy=90;
        var eIn=G.energy,curIn=G.sched.cur,qIn=G.queue.length;
        interact(nInt2.id,intPick.key);
        R.interactBlocked=(G.energy===eIn&&G.sched.cur===curIn&&G.queue.length===qIn);
      }
      G.screen=null;G.meetState=null;
      openMeeting("parlia",{force:true});
      R.meetBlockedInCustody=(G.screen===null&&!G.meetState);

      // 6) 在押司法时钟照常推进至终审（证明门禁没有把玩家困死在程序外）
      var stages=[];
      for(var st=0;st<24&&!G.ended;st++){
        G.month=(G.month||1)+1; if(G.month>12){G.month=1;G.year=(G.year||1)+1;}
        if(cs)stages.push(cs.stage+"->");
        playerCaseTick();
        G.queue=G.queue.filter(function(h){return !h||!h.tip;});
        G.screen=null;
      }
      R.judicialReachesFinal=!!(G.ended && G.flags.crimeCase && G.flags.crimeCase.stage==="final");
      R.judicialStages=stages.join(",").slice(0,160);

      // 7) G.ended 门禁：终局后正式动作全失效
      var workEnded=true;
      for(var ei=0;ei<ACTIONS.length;ei++){if(ACTIONS[ei]&&!(ACTIONS[ei].cost<0)&&canDo(ACTIONS[ei]))workEnded=false;}
      R.endedBlocksCanDo=workEnded;
      var eId=intlPick?intlPick.id:Object.keys(HX.intl.ensure(G).c)[0];
      var eK=intlPick?intlPick.k:"visit";
      G.energy=100; HX.intl.ensure(G).c[eId].actYear={};
      var eCan=HX.intl.canAct(G,eId,eK), eE0=G.energy, eAct=HX.intl.act(G,eId,eK);
      R.endedBlocksIntl=(!eCan.ok && eAct.ok===false && G.energy===eE0);
      return R;
    });
    T("在押期间 canDo/actionGate/perform 封工作职权且放行纯休整", cres.workPositive && cres.workCanDoAllBlocked && cres.actionGateBlocked && cres.performBlocked && cres.restAllowedInCustody, {workPositive:cres.workPositive,leaks:cres.workLeakSample,perf:cres.performBlocked,rest:cres.restAllowedInCustody});
    T("在押期间 planDecision 全 stay(custodyHold) 且 stallTick 不平调/不终局", cres.planAllStay && cres.stallNoFlatline && cres.normalPlanNoCustodyFlag, cres.planDiag);
    T("在押期间 intl.canAct/act 同源拦截且不扣精力不改年度记录", cres.intlPositive && cres.intlBlocked, {pos:cres.intlPositive,blk:cres.intlBlocked,diag:cres.intlDiag,err:cres.intlErr});
    T("在押期间 policy.canOp/act 同源拦截", cres.polPositive && cres.policyBlocked, {pos:cres.polPositive,blk:cres.policyBlocked,diag:cres.polDiag,err:cres.polErr});
    T("在押期间 startScheme/interact/openMeeting 全部不执行", cres.schNormalStarts && cres.schBlocked && cres.interactBlocked && cres.meetBlockedInCustody, {norm:cres.schNormalStarts,sch:cres.schBlocked,int:cres.interactBlocked,meet:cres.meetBlockedInCustody,schPos:cres.schPositive,intPos:cres.intPositive});
    T("在押司法时钟正常推进至终审 endGame（不卡死玩家）", cres.judicialReachesFinal, cres.judicialStages);
    T("G.ended 后 canDo/intl 正式动作门禁生效", cres.endedBlocksCanDo && cres.endedBlocksIntl, {can:cres.endedBlocksCanDo,intl:cres.endedBlocksIntl});

    var pass=checks.filter(function(c){return c.ok;}).length;
    return {pass:pass,total:checks.length,checks:checks};
  })()`);

  writeFileSync(EVID, JSON.stringify({ base: BASE, pass: out.pass, total: out.total, checks: out.checks }, null, 2), "utf8");
  for (const c of out.checks) {
    if (!c.ok) console.log("FAIL " + c.name + " :: " + JSON.stringify(c.detail).slice(0, 360));
  }
  console.log("SUMMARY " + out.pass + "/" + out.total);
  return out.pass === out.total;
}
