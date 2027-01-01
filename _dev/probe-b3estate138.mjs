// probe-b3estate138.mjs —— 1.3.8 第 3 批专项：房车真实助益 + 政治名分/请托/计谋托管
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
const ok = (n, c, x) => { console.log((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : "")); c ? pass++ : fail++; };

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");

  /* A. 房车助益：宿舍/租房/买房/买车 与月结实打实加状态，UI 与回执写明好处 */
  const a = await page.eval(`(function(){
    try{
      var S=HX.estate.ensure(G), out={};
      out.dorm=HX.estate.benefits(G);
      HX.wealth.post(G,{t:'txn',from:'ext',to:'demand',amt:3000000,note:'测试注资'});
      /* 租房滨河近郊 */
      HX.estate.moveIn(G,{district:1,area:70});
      out.rent=HX.estate.benefits(G);
      HX.estate.moveOut(G);
      /* 买滨河近郊 120 平精装自住 */
      var bh=HX.estate.buyHouse(G,{district:1,area:120,deco:2,mort:false});
      out.own=HX.estate.benefits(G);
      /* 买车 m3 */
      var bc=HX.estate.buyCar(G,'m3');
      out.car=HX.estate.benefits(G);
      /* 成家后月结实加状态 */
      G.fam={marry:1,bond:50,dual:0,spouse:{name:'测试配偶',age:30,apart:0,job:'教师'},kids:[],parents:[]};
      G.energy=50;G.stats.health=70;
      var e0=G.energy,h0=G.stats.health,b0=G.fam.bond;
      S.lastAbs=HX.estate.ensure(G).lastAbs;
      G.month=fin(G.month,1)+1;if(G.month>12){G.month=1;G.year=fin(G.year,1)+1;}
      HX.estate.monthTick(G);
      out.month={dE:G.energy-e0,dH:G.stats.health-h0,dB:G.fam.bond-b0,fxLast:S.fxLast};
      /* 联络互动成功率吃场面加成 */
      var n=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;})[0];
      var visit=INTERACT.filter(function(x){return x.key==='visit';})[0];
      var r0=interactRate(visit,n,getRel(n.id));
      var oldHost=estateHostBonus; var _hb=window.estateHostBonus;
      window.estateHostBonus=function(){return 0;};
      var rNo=interactRate(visit,n,getRel(n.id));
      window.estateHostBonus=_hb;
      out.rate={withHost:r0,without:rNo,host:oldHost(G)};
      /* 界面与回执 */
      G.screen=null;openScreen('estate');
      var txt=document.body.textContent||'';
      out.uiCard=txt.indexOf('房车助益账')>=0;
      var card=document.querySelector('.es-benefit');
      out.cardTxt=card?card.textContent:'';
      /* 回执（actUseCar 走 done） */
      HX.estate.actUseCar(HX.estate.carNow(G).id);
      var S2=HX.estate.ensure(G);
      out.uiT=S2.ui&&S2.ui.t||'';
      closeScreen();
      return out;
    }catch(e){return {err:e.message};}
  })()`);
  ok("A1 宿舍零助益；租滨河近郊精力+1/健康+1/联络+1；自有精装120平叠和睦与联络；m3车加精力+2/联络+2",
    !a.err && a.dorm.energy === 0 && a.dorm.host === 0 && a.rent.energy === 1 && a.rent.health === 1 && a.rent.host >= 1 &&
    a.own.energy >= 1 && a.own.health >= 1 && a.own.bond >= 3 && a.own.host >= 3 &&
    a.car.energy >= 2 && a.car.host >= 5 && a.car.lavish >= 1, a.err ? a : { dorm: a.dorm, rent: a.rent, own: a.own, car: a.car });
  ok("A2 月结实加：精力/健康/夫妻和睦按助益入账并记 fxLast；联络互动成功率直接加场面值",
    !a.err && a.month && a.month.dE > 0 && a.month.dH > 0 && a.month.dB > 0 && a.month.fxLast && a.month.fxLast.e === a.month.dE &&
    a.rate && a.rate.host > 0 && a.rate.withHost - a.rate.without === a.rate.host, a.err ? a : a.month && a.rate);
  ok("A3 安家屏四页签都带「房车助益账」卡并写清来源；成交/用车子回执追加「当前每月助益」",
    !a.err && a.uiCard && /精力/.test(a.cardTxt) && /联络成功率/.test(a.cardTxt) && /当前每月助益/.test(a.uiT) && /精力 \+/.test(a.uiT), a.err ? a : { uiT: a.uiT.slice(0, 80) });

  /* A4 超配风闻：低职级开商务豪车，月结会在冷却后小概率起风闻（不直接定罪） */
  const a4 = await page.eval(`(function(){
    try{
      G.rank=0;G.hidden.audit=0;
      var S=HX.estate.ensure(G);
      HX.wealth.post(G,{t:'txn',from:'ext',to:'demand',amt:4000000,note:'测试注资'});
      HX.estate.buyCar(G,'m4');
      var c4=S.cars.filter(function(c){return c.model==='m4';})[0];
      if(c4)HX.estate.useCar(G,c4.id);
      var B=HX.estate.benefits(G);
      S.lavishAbs=-999;
      var got=null,audit0=fin(G.hidden.audit,0);
      for(var i=0;i<120&&!got;i++){
        S.lastAbs=HX.estate.ensure(G).lastAbs;
        G.month=fin(G.month,1)+1;if(G.month>12){G.month=1;G.year=fin(G.year,1)+1;}
        HX.estate.monthTick(G);
        if(S.lavishMsg)got=S.lavishMsg;
      }
      return {lavish:B.lavish,reasons:B.lavishReasons,got:got,auditUp:fin(G.hidden.audit,0)>audit0,rumor:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  ok("A4 宅车超配：标注风闻风险，月结冷却后确定性起风闻并小幅抬审计印象",
    !a4.err && a4.lavish >= 2 && a4.reasons.length >= 1 && !!a4.got && /风闻/.test(a4.got.t) && a4.auditUp, a4);

  /* B. 政治名分：同乡/党校边不再吞掉盟友/靠山；polAct 五个动作真实生效 */
  const b = await page.eval(`(function(){
    try{
      var out={};
      G.rank=4;
      var ns=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&x.id!==PC_ID;});
      var n1=ns[0],n2=ns[1],n3=ns[2];
      /* 清掉玩家旧边 */
      G.world.bonds=G.world.bonds.filter(function(x){return x.a!==PC_ID&&x.b!==PC_ID;});
      /* 先挂一条同乡边，再结交盟友 → 升级而非静默丢弃 */
      G.world.bonds.push({a:PC_ID,b:n1.id,type:'fellow',w:0.5,src:'同乡',since:G.year,ev:0,pub:0.7,evt:0});
      var r1=ensurePlayerTie(n1.id,'ally','主动结交',0.6,false);
      var e1=bondBetween(PC_ID,n1.id,'ally');
      out.upgrade={ok:r1.ok,upgraded:!!r1.upgraded,type:e1&&e1.type,w:e1&&e1.w,known:getRel(n1.id).known};
      /* 亲眷不另记盟友：polCheck 拦住 */
      var kinN=ns[3]||n1;
      G.world.bonds.push({a:PC_ID,b:kinN.id,type:'kin',w:0.6,src:'亲族',since:G.year,ev:0,pub:1,evt:0});
      out.kinAlly=polCheck(G,kinN,'ally');
      /* 靠山方向：a=靠山,b=玩家；门生：a=玩家,b=门生 */
      var up=ns.filter(function(x){return npcRankFine(x)>G.rank&&x.id!==n1.id;})[0]||n2;
      var dn=ns.filter(function(x){return npcRankFine(x)<G.rank;})[0];
      out.hasUp=!!up;out.hasDn=!!dn;
      if(up){
        var ru=getRel(up.id);ru.like=30;ru.trust=50;ru.known=20;
        G.energy=100;
        polAct(up.id,'patron');
        var eu=bondBetween(PC_ID,up.id,'patron');
        out.patron={a:eu&&eu.a,b:eu&&eu.b,isNpc:!!(eu&&eu.a===up.id&&eu.b===PC_ID),msg:G.flags.polMsg&&G.flags.polMsg.t,
          energy:G.energy,relax:patronTrustRelax(60),cd:polCheck(G,up,'patron').ok};
      }
      if(dn){
        var rd=getRel(dn.id);rd.like=45;rd.trust=45;rd.known=20;G.energy=100;
        polAct(dn.id,'mentor');
        var ed=bondBetween(PC_ID,dn.id,'patron');
        out.mentor={isMen:!!(ed&&ed.a===PC_ID&&ed.b===dn.id),msg:G.flags.polMsg&&G.flags.polMsg.t,favor:rd.favor};
      }
      /* 结交盟友 polAct：好感信任达标 → 成功、扣精力、进冷却、加人脉 */
      var ra=getRel(n2.id);ra.like=50;ra.trust=50;ra.known=20;G.energy=100;
      var peers0=G.stats.peers;
      polAct(n2.id,'ally');
      var ea=bondBetween(PC_ID,n2.id,'ally');
      out.ally={isAlly:!!ea,e:G.energy,peers:G.stats.peers-peers0,msg:G.flags.polMsg&&G.flags.polMsg.t,again:polCheck(G,n2,'ally').ok};
      /* 请托办事：信任/政绩上升、欠人情、关系加深（build .180 起恩情非100%服从，阳性分支用固定骰子隔离随机拒绝，拒绝分支由 probe-ud-power 专项覆盖） */
      var t0=G.stats.trust,a0=G.stats.achievement,f0=fin(ra.favor,0);
      var _od20=HX.d20.forInteract;
      try{ HX.d20.forInteract=function(){return {ok:true,roll:19,dc:12};}; G.energy=100;polAct(n2.id,'ask'); }
      finally{ HX.d20.forInteract=_od20; }
      out.ask={dT:G.stats.trust-t0,dA:G.stats.achievement-a0,dF:fin(ra.favor,0)-f0,msg:G.flags.polMsg&&G.flags.polMsg.t,w:bondBetween(PC_ID,n2.id,'ally').w};
      /* 危机庇护：纪律/审计/风闻/嫌疑下降，名分折损、信任下降 */
      G.hidden.discipline=50;G.hidden.audit=50;G.hidden.suspicion=30;G.expose=G.expose||{};G.expose.heat=40;
      var w0=bondBetween(PC_ID,n2.id,'ally').w,tr0=ra.trust;
      G.energy=100;polAct(n2.id,'shelter');
      out.shelter={dD:G.hidden.discipline-50,dA:G.hidden.audit-50,dH:G.expose.heat-40,dS:G.hidden.suspicion-30,
        dW:Math.round((bondBetween(PC_ID,n2.id,'ally').w-w0)*100)/100,dTr:ra.trust-tr0,msg:G.flags.polMsg&&G.flags.polMsg.t};
      /* 票向与席位 */
      var svAlly=seatVoice({kind:'peer',title:n2.title,p:n2,w:1.2});
      var svRiv=null;
      var rvN=ns.filter(function(x){return x.id!==n1.id&&x.id!==n2.id&&(!up||x.id!==up.id)&&(!dn||x.id!==dn.id);})[0]||ns[ns.length-1];
      G.world.bonds.push({a:PC_ID,b:rvN.id,type:'rival',w:0.5,src:'测试对手',since:G.year,ev:0,pub:0.7,evt:0});
      svRiv=seatVoice({kind:'peer',title:rvN.title,p:rvN,w:1.2});
      var seats=nomSeats(Math.min(G.rank+1,14),null).map(function(s){return s.p&&s.p.id;});
      out.voice={allyV:svAlly.v,allyWhy:svAlly.why.join('|'),rivalV:svRiv.v,rivalWhy:svRiv.why.join('|'),inSeats:seats.indexOf(n2.id)>=0};
      /* 考核与提拔门槛 */
      var base=computeAppraisal();
      out.apprBase=base;
      var savedBonds=G.world.bonds.filter(function(x){return (x.a===PC_ID||x.b===PC_ID);});
      G.world.bonds=G.world.bonds.filter(function(x){return x.a!==PC_ID&&x.b!==PC_ID;});
      var noBond=computeAppraisal();
      G.world.bonds=G.world.bonds.concat(savedBonds);
      out.apprNoBond=noBond;
      /* 关系网卡片与人物菜单 */
      out.card=myBondsCardHtml();
      G.personView=n2.id;
      out.menu=personMenuHtml();
      G.personView=null;
      out.flags={rule:/盟友至多同时维系 4 位/.test(out.card),note:/换岗位后/.test(out.card),pol:/政治往来与请托/.test(out.menu),ally:/结交盟友/.test(out.menu),patron:/拜请靠山/.test(out.menu),ask:/请托办事/.test(out.menu),shel:/危机庇护/.test(out.menu),cardHead:out.card.slice(0,300),menuPol:(out.menu.match(/政治往来[^<]{0,60}/)||[''])[0]};
      return out;
    }catch(e){return {err:e.message};}
  })()`);
  ok("B1 同乡边可升级为盟友（不静默吞掉），亲眷不另记盟友；靠山 a=NPC/b=玩家、门生 a=玩家/b=NPC，靠山放宽信任门槛",
    !b.err && b.upgrade.ok && b.upgrade.upgraded && b.upgrade.type === 'ally' && b.upgrade.w >= 0.6 && b.upgrade.known >= 12 &&
    b.kinAlly && b.kinAlly.ok === false && b.hasUp && b.hasDn && b.patron && b.patron.isNpc && /靠山/.test(b.patron.msg) &&
    b.patron.relax === 56 && b.patron.cd === false &&
    b.mentor && b.mentor.isMen && /门生/.test(b.mentor.msg) && b.mentor.favor >= 1,
    b.err ? b : { upgrade: b.upgrade, kinAlly: b.kinAlly, patron: b.patron, mentor: b.mentor });
  ok("B2 结交盟友/请托办事/危机庇护：扣精力进冷却、信任政绩与欠人情、纪律审计风闻嫌疑下降、名分与信任折损",
    !b.err && b.ally && b.ally.isAlly && b.ally.e === 94 && b.ally.peers === 2 && /盟友/.test(b.ally.msg) && b.ally.again === false &&
    b.ask && b.ask.dT >= 2 && b.ask.dA >= 2 && b.ask.dF === -1 && /组织信任/.test(b.ask.msg) && b.ask.w > 0.6 &&
    b.shelter && b.shelter.dD <= -1 && b.shelter.dA <= -1 && b.shelter.dH <= -1 && b.shelter.dS <= -1 &&
    b.shelter.dW < 0 && b.shelter.dTr === -3 && /纪律/.test(b.shelter.msg),
    b.err ? b : { ally: b.ally, ask: b.ask, shelter: b.shelter });
  ok("B3 名分进票向/提名席位/考核：盟友替你说好话且进提名桌、对手拆台；有名分比无名分考核分更高；卡片与菜单写明",
    !b.err && b.voice && b.voice.allyV > 0.25 && /盟友/.test(b.voice.allyWhy) && b.voice.rivalV < 0 && /梁子/.test(b.voice.rivalWhy) &&
    b.voice.inSeats && b.apprBase > b.apprNoBond &&
    /盟友至多同时维系 4 位/.test(b.card) && /换岗位后/.test(b.card) &&
    /政治往来与请托/.test(b.menu) && /结交盟友/.test(b.menu) && /拜请靠山/.test(b.menu) && /请托办事/.test(b.menu) && /危机庇护/.test(b.menu),
    b.err ? b : { voice: b.voice, appr: [b.apprNoBond, b.apprBase], flags: b.flags });

  /* C. 月度名分：多盟友可并存（上限 4），换岗保留交情够深的盟友、收回泛泛之交与对手 */
  const c = await page.eval(`(function(){
    try{
      var bn=G.npc||{}, boss=bn.boss?findNpc(bn.boss.wid):null;
      var peers=(bn.peers||[]).map(function(p){return findNpc(p.wid);}).filter(function(x){return x&&x.alive!==false;});
      G.world.bonds=G.world.bonds.filter(function(x){return x.a!==PC_ID&&x.b!==PC_ID;});
      var list=closePeople().filter(function(n){return !boss||n.id!==boss.id;});
      list.forEach(function(n){n.metAt=pcMonthIdx()-10;var r=getRel(n.id);r.like=60;r.trust=60;});
      playerBondReview();
      var al=bondsOf(PC_ID).filter(function(x){return x.type==='ally';}).length;
      /* 换岗：交情够深的盟友跟着走，泛泛之交与对手收回 */
      var first=list[0];
      getRel(first.id).like=10;getRel(first.id).trust=10;
      G.world.bonds.push({a:PC_ID,b:list[1].id,type:'rival',w:0.5,src:'测试',since:G.year,ev:0,pub:0.7,evt:0});
      rebuildPlayerBonds(1);
      var kept=bondsOf(PC_ID).filter(function(x){return x.type==='ally';}).map(function(x){return otherOf(x,PC_ID);});
      var rivalLeft=bondsOf(PC_ID).some(function(x){return x.type==='rival';});
      return {al:al,listN:list.length,kept:kept.length,firstKept:kept.indexOf(first.id)>=0,rivalLeft:rivalLeft};
    }catch(e){return {err:e.message};}
  })()`);
  ok("C1 月度评审可同时长出多名盟友（至多 4）；换岗保留交情达标的盟友，泛泛之交与对手收回",
    !c.err && c.al >= Math.min(2, c.listN) && c.al <= 4 && c.kept >= 1 && !c.firstKept && !c.rivalLeft, c);

  /* D. 互动真实转化：走动/宴请月度封顶加组织信任与人脉；提拔亲信结门生；打压结对手；消息里写清 */
  const d = await page.eval(`(function(){
    try{
      G.queue=[];G.screen=null;G.sched.cur=0;G.energy=100;G.personView=null;G.rank=5;
      var bn=G.npc||{}, boss=bn.boss?findNpc(bn.boss.wid):null;
      var peer=(bn.peers||[])[0]?findNpc(bn.peers[0].wid):G.world.npcs.filter(function(x){return x.alive&&x.close;})[0];
      var r=getRel(boss.id);
      var t0=G.stats.trust,p0=G.stats.peers;
      var m0=[];
      for(var i=0;i<4;i++){
        G.queue=[];G.energy=100;G.sched.cur=0;
        var rel=getRel(boss.id);rel.like=80;rel.trust=70;rel.known=20;
        interact(boss.id,'visit');
        var pr=G.queue[0]&&G.queue[0].personResult;
        if(pr)m0.push(pr.msg);
      }
      var dT=G.stats.trust-t0,dP=G.stats.peers-p0;
      /* appoint：直接造一个下级、高好感高信任，走 done ok 分支 */
      var sub=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&npcRankFine(x)<G.rank&&x.id!==PC_ID&&reachOf(x)<2;})[0];
      var apRes=null;
      if(sub){
        var rs=getRel(sub.id);rs.like=90;rs.trust=90;rs.known=20;
        G.queue=[];G.energy=100;G.sched.cur=0;
        for(var k=0;k<12;k++){
          G.queue=[];G.energy=100;G.sched.cur=0;G.month=(G.month%12)+1;
          interact(sub.id,'appoint');
          var pp=G.queue[0]&&G.queue[0].personResult;
          if(pp&&pp.ok){apRes=pp;break;}
        }
      }
      var men=sub?bondBetween(PC_ID,sub.id,'patron'):null;
      /* suppress 结对手 */
      var foe=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&x.id!==PC_ID&&x.id!==(boss&&boss.id)&&x.id!==(sub&&sub.id)&&npcRankFine(x)<G.rank&&reachOf(x)<2;})[0];
      var supRes=null;
      if(foe){
        G.queue=[];G.energy=100;G.sched.cur=0;
        for(var k2=0;k2<12;k2++){
          G.queue=[];G.energy=100;G.sched.cur=0;G.month=(G.month%12)+1;
          interact(foe.id,'suppress');
          var p2=G.queue[0]&&G.queue[0].personResult;
          if(p2&&p2.ok){supRes=p2;break;}
        }
      }
      var riv=foe?bondBetween(PC_ID,foe.id,'rival'):null;
      return {dT:dT,dP:dP,msg:m0[0]||'',msgs:m0.length,
        hasSub:!!sub,apOk:!!apRes,apMsg:apRes&&apRes.msg,menDir:men?(men.a===PC_ID&&men.b===sub.id):null,
        hasFoe:!!foe,supOk:!!supRes,supMsg:supRes&&supRes.msg,hasRiv:!!riv};
    }catch(e){return {err:e.message};}
  })()`);
  ok("D1 私下走动成功会把好感兑成组织信任与人脉（月度封顶：4 次走动信任最多 +5、人脉 +3），结果话里写清转化",
    !d.err && d.dT > 0 && d.dT <= 5 && d.dP > 0 && d.dP <= 3 && /组织信任 \+/.test(d.msg) && d.msgs === 4, d.err ? d : { dT: d.dT, dP: d.dP, msg: d.msg.slice(0, 90) });
  ok("D2 提拔亲信成功直接结门生名分；打压成功结对手名分，结果话里写明往后票向/评议后果",
    !d.err && d.hasSub && d.apOk && d.menDir === true && /门生/.test(d.apMsg || '') &&
    d.hasFoe && d.supOk && d.hasRiv && /梁子/.test(d.supMsg || ''), d.err ? d : { apOk: d.apOk, apMsg: (d.apMsg || '').slice(0, 80), supOk: d.supOk, supMsg: (d.supMsg || '').slice(0, 80) });

  /* E. 计谋：拉拢得手结盟友；托管下不卡岔口（不设 dec、不弹提示、缓一缓自动定夺） */
  const e = await page.eval(`(function(){
    try{
      var out={};
      var ns=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;});
      var t=ns[0];
      G.world.bonds=G.world.bonds.filter(function(x){return x.a!==PC_ID&&x.b!==PC_ID;});
      var s={id:'scSw138',key:'sway',name:'拉拢结交',tname:t.name,target:t.id,months:2,power:50};
      var rm0=G.world.rumors.length;
      schemeAftermath(s,true);
      var al=bondBetween(PC_ID,t.id,'ally');
      out.sway={isAlly:!!al,rumor:(G.world.rumors[0]||{}).text||'',rumorAdded:G.world.rumors.length-rm0};
      /* 托管：新建一计推到岔口，paceAuto=true 时不留 dec、不弹 tip、继续推进直到出结果 */
      G.energy=100;
      var tid=ns[1].id;
      G.schemes=(G.schemes||[]).filter(function(x){return x.status!=='active';});
      startScheme('sway',tid);
      var sc=(G.schemes||[]).filter(function(x){return x.target===tid&&x.status==='active';}).slice(-1)[0];
      if(!sc)return {err:'no scheme'};
      if(G.queue)G.queue.length=0;
      sc.evil=false;sc.leak=0;sc.agents=[];sc.witness=[];sc.power=60;sc.months=0;
      sc.progress=30;sc.phase='prep';sc.intel=[];sc.exposure=10;sc.dec=null;
      var _oldPA=paceAuto;
      paceAuto=function(){return true;};
      var sawDec=false,sawTip=false,finished=false;
      for(var i=0;i<40&&!finished;i++){
        if(G.queue&&G.queue.length){for(var q=0;q<G.queue.length;q++){if(G.queue[q].tip&&/拿个主意/.test((G.queue[q].tip.title||'')))sawTip=true;}G.queue=[];}
        G.month=(G.month%12)+1;
        schemesTick();
        if(sc.dec)sawDec=true;
        if(sc.status!=='active')finished=true;
      }
      /* 已有 dec 的旧档在托管下：下一月按缓一缓自动定夺 */
      var sc2={id:'scDec138',key:'sway',name:'拉拢结交',target:ns[2].id,tname:ns[2].name,months:3,power:50,exposure:40,phase:'exec',progress:60,status:'active',dec:'exec',agents:[],leak:0,evil:false};
      G.schemes.push(sc2);
      var log0=(G.log&&G.log[0]?G.log[0].text:'');
      G.month=(G.month%12)+1;
      schemesTick();
      paceAuto=_oldPA;
      out.auto={sawDec:sawDec,sawTip:sawTip,finished:finished,status:sc.status,
        decCleared:sc2.dec===null,exp:sc2.exposure,pow:sc2.power,log:(G.log&&G.log[0]?G.log[0].text:''),log0:log0};
      return out;
    }catch(e){return {err:e.message};}
  })()`);
  ok("E1 拉拢得手挂盟友名分且风闻顺序不变（近来和 仍居首）；托管下计谋不卡岔口：不设 dec、不弹提示、旧 dec 自动缓一缓（起疑-12、把握-2）",
    !e.err && e.sway && e.sway.isAlly && /近来和/.test(e.sway.rumor) && e.sway.rumorAdded >= 1 &&
    e.auto && e.auto.sawDec === false && e.auto.sawTip === false && e.auto.finished === true &&
    e.auto.decCleared === true && e.auto.exp === 28 && e.auto.pow === 48 && /托管代定/.test(e.auto.log),
    e.err ? e : e.auto ? { sway: e.sway, auto: e.auto } : e);

  console.log(fail ? "SUMMARY FAIL " + fail + "/" + (pass + fail) : "SUMMARY probe-b3estate138 " + pass + "/" + pass + " ALL OK");
  if (fail) process.exitCode = 1;
}
