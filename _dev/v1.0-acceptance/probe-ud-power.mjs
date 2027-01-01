// 第二阶段：统一权限（11 项正式 + 非正式影响力）、12 项校验、统一事件结构与生命周期、关系史与 BUG-01/10 验证
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.ud", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 260));
  };

  await page.eval(`(function(){
    window.confirm=function(){return true;};
    localStorage.clear();
    startGame('county', 88213, 'P01');
    G.queue=[]; G.screen=null;
    render();
    return true;
  })()`);

  // 1. 数据底座与 11 项正式权限清单
  const r1 = await page.eval(`(function(){
    var U=HX.ud, P=U.power, S=U.ensure();
    var KEYS=P.FORMAL_KEYS.slice();
    G.rank=0; G.dept=null; G.ministry=null; G.flags.crimeCase=null;
    var pw=P.powerOf('pc');
    var allZeroInf = Object.keys(pw.informal).every(function(k){return typeof pw.informal[k]==='number';});
    var formalKeysOnly11 = KEYS.length===11 && KEYS.every(function(k){return typeof pw.formal[k]==='number';});
    var pcFirstEntered = !!S.pcFirsts.entered;
    return {Sok:S.v===1, KEYS:KEYS, formalKeysOnly11:formalKeysOnly11, allZeroInf:allZeroInf, pw:pw, pcFirstEntered:pcFirstEntered};
  })()`);
  rec("S1 底座初始化与 11 项正式权限清单", r1.Sok && r1.formalKeysOnly11 && r1.allZeroInf && r1.pcFirstEntered, r1);
  rec("S2 低职科员正式权限受限（调查/人事/财政/管理/会议均不足门槛），非正式影响力独立存在",
    r1.pw.formal.investigate < 45 && r1.pw.formal.personnel < 50 && r1.pw.formal.fiscal < 45 && r1.pw.formal.manage < 30 && r1.pw.formal.meeting < 35 && r1.pw.informal.total >= 0 && r1.pw.formal.total === undefined,
    r1.pw.formal);

  // 2. 职位/条线/部门决定正式权限；非 active 归零但保留非正式影响力；玩家动态变化
  const r2 = await page.eval(`(function(){
    var U=HX.ud, P=U.power;
    var npcs=G.world.npcs.filter(function(x){return x.alive&&x.status==='active';});
    var t=npcs[0];
    var bak={title:t.title,tier:t.tier,status:t.status,jur:t.jur};
    t.status='active'; t.tier='county'; t.title='纪委书记';
    var disc=P.powerOf(t);
    t.title='组织部长';
    var org=P.powerOf(t);
    t.title='财政局长';
    var finP=P.powerOf(t);
    t.title='副县长';
    var deputy=P.powerOf(t);
    t.status='retire'; t.retireYear=U.absY()-1;
    var ret=P.powerOf(t);
    t.status='investigate';
    var inv=P.powerOf(t);
    t.alive=false; t.status='dead';
    var dead=P.powerOf(t);
    t.alive=bak.alive!==undefined?bak.alive:true; t.title=bak.title; t.tier=bak.tier; t.status=bak.status; t.jur=bak.jur;

    // 玩家职级与部门变动即时反映
    var oldRank=G.rank, oldDept=G.dept, oldMin=G.ministry, oldTrack=G.track;
    G.rank=0; G.dept=null; G.ministry=null; G.track='party';
    var r0=P.powerOf('pc');
    G.rank=6; G.track=trackForRole(6);
    var r6=P.powerOf('pc');
    G.rank=10; G.dept='mof'; G.track='fiscal'; G.ministry={k:'mof',n:'财政部'};
    var fMof=P.powerOf('pc');
    G.dept='edu'; G.track='prop';
    var fEdu=P.powerOf('pc');
    // 在押期间正式权限全部归零
    G.flags.crimeCase={stage:'investigate'};
    var cust=P.powerOf('pc');
    G.flags.crimeCase=null;
    G.rank=oldRank; G.dept=oldDept; G.ministry=oldMin; G.track=oldTrack;
    return {disc:disc, org:org, fin:finP, deputy:deputy, ret:ret, inv:inv, dead:dead, r0:r0, r6:r6, fMof:fMof, fEdu:fEdu, cust:cust};
  })()`);
  rec("S3 职位与条线分化：纪委书记调查权高但财政低，组织部长人事高，财政局长财政高且非万能",
    r2.disc.formal.investigate >= 45 && r2.disc.formal.fiscal < 30 &&
    r2.org.formal.personnel >= 50 && r2.org.formal.investigate < 20 &&
    r2.fin.formal.fiscal >= 50 && r2.fin.formal.investigate < 20 && r2.deputy.isDeputy && !r2.deputy.isHead,
    { disc: r2.disc.formal, org: r2.org.formal, fin: r2.fin.formal });
  const allFormZero = (p) => Object.keys(p.formal).every(k => p.formal[k] === 0);
  rec("S4 退休/在查/死亡 NPC 正式权限全部归零、非正式影响力保留且存在退休标识",
    allFormZero(r2.ret) && r2.ret.informal.total > 0 && r2.ret.situationTags.indexOf("retired") >= 0 &&
    allFormZero(r2.inv) && allFormZero(r2.dead), { ret: r2.ret.informal, inv: r2.inv.status });
  rec("S5 玩家升职/换部门/在押即时改变正式权限（非缓存陈旧值）",
    r2.r6.isHead && r2.r6.formal.decide > r2.r0.formal.decide + 25 &&
    r2.fMof.formal.fiscal > r2.fEdu.formal.fiscal + 20 &&
    !r2.cust.active && allFormZero(r2.cust),
    { r0: r2.r0.formal.decide, r6: r2.r6.formal.decide, mof: r2.fMof.formal.fiscal, edu: r2.fEdu.formal.fiscal });

  // 3. 12 项权限校验（玩家与 NPC 同规则）与程序指引
  const r3 = await page.eval(`(function(){
    var U=HX.ud, P=U.power;
    var npcs=G.world.npcs.filter(function(x){return x.alive;});
    var boss=npcs.filter(function(x){return x.tier==='state'||x.tier==='nation';})[0] || npcs[0];
    var oldRank=G.rank;
    G.rank=0; G.dept=null; G.ministry=null;
    var lowChk=P.checkAction({actor:'pc', target:boss, kind:'investigate', perm:'investigate', minScore:50});
    var lowNpc=npcs.filter(function(x){return x.tier==='town'||x.tier==='county';})[0];
    var npcChk=P.checkAction({actor:lowNpc, target:boss, kind:'investigate', perm:'investigate', minScore:50});
    // 县级纪委书记去查省级/中枢高干：即便本人有调查权，管辖级别也不够（第5项拦截）
    var countyDisc=npcs[1];
    var bt={title:countyDisc.title,tier:countyDisc.tier,status:countyDisc.status,jur:countyDisc.jur};
    countyDisc.title='县纪委书记'; countyDisc.tier='county'; countyDisc.status='active';
    countyDisc.jur='本县';
    var highT=npcs[2];
    var htB={title:highT.title,tier:highT.tier,status:highT.status,jur:highT.jur};
    highT.title='省委书记'; highT.tier='prov'; highT.status='active'; highT.jur='外省';
    var crossChk=P.checkAction({actor:countyDisc, target:highT, kind:'investigate', perm:'investigate'});
    countyDisc.title=bt.title; countyDisc.tier=bt.tier; countyDisc.status=bt.status; countyDisc.jur=bt.jur;
    highT.title=htB.title; highT.tier=htB.tier; highT.status=htB.status; highT.jur=htB.jur;
    // 组织程序未上会
    var procChk=P.checkAction({actor:'pc', kind:'decide', procedure:{needMeeting:true, meetingHeld:false}});
    // 对死者采取行动
    var deadNpc=npcs[3]; var da=deadNpc.alive; deadNpc.alive=false;
    var deadChk=P.checkAction({actor:'pc', target:deadNpc, kind:'talk'});
    deadNpc.alive=da;
    G.rank=oldRank;
    return {lowChk:lowChk, npcChk:npcChk, crossChk:crossChk, procChk:procChk, deadChk:deadChk, explain:P.explainBlock(lowChk)};
  })()`);
  const keys12 = ["identity", "office", "org", "target", "targetOrg", "authority", "resource", "evidence", "procedure", "resistance", "risk", "cost"];
  rec("S6 12 项校验顺序与字段完整（低职玩家调查被第6项正式授权拦截并给监察委程序指引）",
    r3.lowChk.ok === false && r3.lowChk.checks.length === 12 && r3.lowChk.checks.every((c, i) => c.key === keys12[i] && typeof c.detail === "string" && c.detail.length > 0) &&
    r3.lowChk.failed.indexOf("authority") >= 0 && r3.lowChk.missingPerm.indexOf("investigate") >= 0 &&
    r3.lowChk.orgHint.indexOf("监察委员会") >= 0 && r3.lowChk.normalChannel.length > 5 &&
    r3.lowChk.canApplyAuth.length > 5 && r3.lowChk.legalCoord.length > 5 && r3.lowChk.failImpact.length > 5 &&
    r3.explain.indexOf("缺什么权限") >= 0 && r3.explain.indexOf("失败可能的影响") >= 0,
    { failed: r3.lowChk.failed, orgHint: r3.lowChk.orgHint });
  rec("S7 NPC 与玩家受同一权限校验（低职 NPC 同样无调查权限）",
    r3.npcChk.ok === false && r3.npcChk.failed.indexOf("authority") >= 0, { failed: r3.npcChk.failed });
  rec("S8 目标管辖级别与程序前置生效：下级纪委书记查更高干被第5项拦，未上会决策被第9项拦，目标已故第4项拦",
    r3.crossChk.failed.indexOf("targetOrg") >= 0 && r3.procChk.failed.indexOf("procedure") >= 0 && r3.deadChk.failed.indexOf("target") >= 0,
    { cross: r3.crossChk.failed, proc: r3.procChk.failed, dead: r3.deadChk.failed });

  // 4. BUG-01：部门拦截文案正确指出所需部门并附程序渠道
  const r4 = await page.eval(`(function(){
    var a={requiredDepartment:'mohrss', kind:'normal'};
    var b1=actionGate(a,{department:'mof', rank:G.rank||0});
    var b2=actionGate(a,{department:null, rank:G.rank||0});
    return {b1:b1, b2:b2};
  })()`);
  rec("S9 BUG-01 部门不符提示读 requiredDepartment 而非玩家部门，且无「—名单上」残句、附合法协调渠道",
    r4.b1.ok === false && r4.b1.blockedReason.indexOf("不在那拨人里") === 0 &&
    r4.b1.blockedReason.indexOf("人事与编制管理部名单上没有你") >= 0 && r4.b1.blockedReason.indexOf("财政部名单上没有你") < 0 &&
    r4.b2.blockedReason.indexOf("人事与编制管理部名单上没有你") >= 0 && r4.b2.blockedReason.indexOf("—名单上没有你") < 0 &&
    r4.b1.blockedReason.indexOf("协作函") >= 0,
    r4);

  // 5. BUG-10：恩情不保证服从，拒绝不透支 favor，超欠被拒
  const r5 = await page.eval(`(function(){
    var U=HX.ud;
    var ally=G.world.npcs.filter(function(x){return x.alive&&x.status==='active';})[4];
    var rel=getRel(ally.id);
    ally.probity=0.5; ally.persona=ally.persona||{}; ally.persona.risk=0.6; ally.persona.warm=0.7;
    ensurePlayerTie(ally.id,'ally','探针结交',0.8,false);
    var b=bondBetween(PC_ID,ally.id,'ally'); if(b)b.w=0.8;
    var origD20=HX.d20.forInteract;
    var out={};
    try{
      // 阳性对照：无 favor 余量但有盟友名分 + like/trust 60 时 polCheck 仍 ok
      rel.like=60; rel.trust=60; rel.favor=0;
      G.flags.crimeCase=null; G.flags.polCd={}; G.energy=100; G.hidden.discipline=40; G.hidden.audit=40;
      out.positive=polCheck(G,ally,'ask').ok===true;

      // 掷骰拒绝：不生效、不扣 favor、不抬信任政绩，写入关系史
      HX.d20.forInteract=function(){return {ok:false, roll:2, dc:15};};
      var f0=rel.favor, t0=G.stats.trust, a0=G.stats.achievement, e0=G.energy;
      var rRef=polAct(ally.id,'ask');
      out.refused=(rRef && rRef.refused===true && rRef.ok===false) && rel.favor===f0 && G.stats.trust<=t0 && G.stats.achievement===a0 && G.energy<e0 &&
        U.relHistoryOf(ally.id).some(function(x){return x.type==='askRefused';});

      // 掷骰成功：走原有结算 favor -1、信任/政绩上升，写入 askOk
      G.flags.polCd={}; G.energy=100;
      HX.d20.forInteract=function(){return {ok:true, roll:19, dc:12};};
      var f1=rel.favor, t1=G.stats.trust, a1=G.stats.achievement;
      polAct(ally.id,'ask');
      out.accepted=(rel.favor===f1-1 && G.stats.trust>=t1 && G.stats.achievement>=a1) &&
        U.relHistoryOf(ally.id).some(function(x){return x.type==='askOk';});

      // 过度透支拦截：已欠 -4 份人情不能再开口
      rel.favor=-4; G.flags.polCd={};
      out.overdraftBlocked=polCheck(G,ally,'ask').ok===false;

      // 他欠你 3 份大人情：陌生人也能开口一次（graceReturn）
      var stranger=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&x.id!==ally.id;})[8];
      var sr=getRel(stranger.id); sr.favor=3; sr.like=10; sr.trust=10;
      G.flags.polCd={}; G.energy=100;
      var schk=polCheck(G,stranger,'ask');
      out.graceReturn=schk.ok===true && schk.graceReturn===true;

      // 原有冷却拦截时不会误记 askOk
      G.flags.polCd[stranger.id+':ask']=G.year*12+G.month;
      var logN=U.relHistoryOf(stranger.id).filter(function(x){return x.type==='askOk';}).length;
      polAct(stranger.id,'ask');
      out.cooldownNoFalseLog=U.relHistoryOf(stranger.id).filter(function(x){return x.type==='askOk';}).length===logN;
    }finally{
      HX.d20.forInteract=origD20;
    }
    return out;
  })()`);
  rec("S10 BUG-10 恩情不保证服从：拒绝无正收益不扣 favor 并留痕，接受正常结算，人情欠账与冷却不过界",
    r5.positive && r5.refused && r5.accepted && r5.overdraftBlocked && r5.graceReturn && r5.cooldownNoFalseLog, r5);

  // 6. 统一事件结构（第十一部分）+ 生命周期（暂停/恢复/重启/注入证据/获知/过期/归档保护）
  const r6 = await page.eval(`(function(){
    var U=HX.ud;
    var npcs=G.world.npcs;
    var a=npcs[0], b=npcs[1], c=npcs[2];
    var ev=U.evNew({
      kind:'plot_test', title:'测试风波', cause:'因项目利益起冲突', orgs:['测试县县委'],
      people:[a.id], roles:{proposer:[b.id]}, motives:{}, // b 动机补上
      known:['两人当众争执过'], unknown:[{k:'truth1', text:'幕后真指使者是谁'}, {k:'truth2', text:'原始账目去向'}],
      playerIntel:[], evidenceIds:[], stage:'rumor',
      actions:[{id:'ask_around', label:'私下打听', perm:'info', cost:{energy:6}, risk:25}],
      sched:{expiresAt:U.ym()+2}, playerRelated:false
    });
    var fieldsOk = !!(ev.id && ev.cause && ev.at && Array.isArray(ev.people) && Array.isArray(ev.orgs) &&
      ev.roles && ev.motives && Array.isArray(ev.known) && Array.isArray(ev.unknown) && Array.isArray(ev.evidenceIds) &&
      ev.status==='active' && ev.stage==='rumor' && Array.isArray(ev.actions) && ev.actions[0].perm==='info' && ev.actions[0].cost && ev.actions[0].risk!==undefined &&
      ev.result===null && Array.isArray(ev.aftermath) && Array.isArray(ev.history));
    var roles10 = U.ROLES10.length===10 && U.ROLES10.every(function(r){return Array.isArray(ev.roles[r.k]);});
    U.evRole(ev.id,'spreader',c.id,'受人请托放出风声');
    var roleAdded = ev.roles.spreader.indexOf(c.id)>=0 && ev.people.indexOf(c.id)>=0;

    // 信息边界：只获知 truth1 后，unknown 里不再含 truth1，但 truth2 绝不混入 playerIntel
    U.evKnow(ev.id,'truth1','幕后似乎有人在推波助澜','同事私下提醒',55);
    var boundaryOk = ev.playerIntel.length===1 && ev.playerIntel[0].k==='truth1' &&
      !ev.unknown.some(function(u){return u.k==='truth1';}) &&
      !JSON.stringify(ev.playerIntel).includes('原始账目去向');

    // 暂停/恢复顺延期限
    var nowYm=U.ym(), oldY=G.year, oldM=G.month;
    U.evPause(ev.id,'主角被抽调外出学习，事件暂时搁置');
    // 快进 3 个月（暂停中不应过期）
    G.year+=1; G.month=oldM; // 确保 ym 变化 +12
    U.evMonthTick();
    var notExpiredWhilePaused = ev.status==='paused';
    U.evResume(ev.id);
    // 暂停跨度为 +12 个月，原 expiresAt=nowYm+2 顺延为 nowYm+14，所以现在仍未到期
    var resumedNotExpired = ev.status==='active' && ev.sched.expiresAt===nowYm+14;
    U.evMonthTick();
    var stillActiveBeforeDue = ev.status==='active';
    // 推进到 expiresAt 后过期（nowYm+14 落在 oldY+1 年，直接推到 oldY+3 年必过期限）
    G.year=oldY+3; G.month=6;
    U.evMonthTick();
    var expiredOnDue = ev.status==='expired' && ev.result && ev.result.code==='expired';

    // 重启保留历史与旧结果
    var histBefore=ev.history.length;
    U.evRestart(ev.id,'新证人站出来，旧案重查');
    var restarted = ev.status==='active' && ev.result===null && ev.pastResults.length===1 && ev.history.length>histBefore;
    // 注入证据与解决
    U.evInjectEvidence(ev.id,{id:'DOC_TEST_1',label:'原始会议签到簿',kind:'doc',cred:80},a.id,'从档案室借出');
    U.evResolve(ev.id,{code:'partial',label:'部分澄清',text:'查明有人夸大事实'},['两名当事人公开和解']);
    var resolvedOk = ev.status==='resolved' && ev.evidenceIds.indexOf('DOC_TEST_1')>=0 &&
      ev.roles.evidenceProvider.indexOf(a.id)>=0 && ev.aftermath.length===1;
    var expireResolvedIgnored = U.evExpire(ev.id,'尝试覆盖')===false && ev.status==='resolved';

    // 关系史、首次与选择史
    var like0=getRel(a.id).like;
    U.touchRel(a.id,{like:5,trust:3},'探针共同核查账目',{type:'coop',firstKey:'firstCoop'});
    var like1=getRel(a.id).like;
    U.touchRel(a.id,{like:5},'第二次往来',{type:'coop',firstKey:'firstCoop'});
    var firstCoop=U.relFirstsOf(a.id).firstCoop;
    U.logConscience('protect', b.id,'在会议上替他说了一句公道话', ev.id);
    U.logConscience('protect', b.id,'后来又护过一次', ev.id);
    U.logPcFirst('firstTestMilestone','第一次经历风波','探针测试');
    U.logPcFirst('firstTestMilestone','不应覆盖','第二次写');

    G.year=oldY; G.month=oldM;
    var ser=JSON.stringify(G.hxStrife);
    return {
      fieldsOk:fieldsOk, roles10:roles10, roleAdded:roleAdded, boundaryOk:boundaryOk,
      notExpiredWhilePaused:notExpiredWhilePaused, resumedNotExpired:resumedNotExpired, stillActiveBeforeDue:stillActiveBeforeDue,
      expiredOnDue:expiredOnDue, restarted:restarted, resolvedOk:resolvedOk, expireResolvedIgnored:expireResolvedIgnored,
      firstOnce:firstCoop && firstCoop.title==='探针共同核查账目' || (firstCoop && firstCoop.detail==='探针共同核查账目'),
      touchRelLogged:like1===like0+5 && U.relHistoryOf(a.id).length>=1,
      conscCount:G.hxStrife.conscience.byPerson[b.id].protect===2,
      pcFirstOnce:G.hxStrife.pcFirsts.firstTestMilestone.title==='第一次经历风波',
      serLen:ser.length, errCount:U.errors.length, errors:U.errors.slice(0,5)
    };
  })()`);
  rec("S11 统一事件包含第十一部分全部字段、10 类角色与完整行动权限/成本/风险",
    r6.fieldsOk && r6.roles10 && r6.roleAdded, r6);
  rec("S12 信息边界：未核实的 unknown 真相不因获知其它线索而混入玩家已知信息",
    r6.boundaryOk === true, r6);
  rec("S13 生命周期：暂停不过期且恢复顺延期限、到期过期、重启留旧结果与历史、注入证据与解决、终局不可被过期覆盖",
    r6.notExpiredWhilePaused && r6.resumedNotExpired && r6.stillActiveBeforeDue && r6.expiredOnDue && r6.restarted && r6.resolvedOk && r6.expireResolvedIgnored, r6);
  rec("S14 关系史写原因、首次里程碑不覆盖、玩家选择史非单道德值累积、状态可 JSON 序列化且无运行时错误",
    r6.firstOnce && r6.touchRelLogged && r6.conscCount && r6.pcFirstOnce && r6.serLen > 200 && r6.errCount === 0, r6);

  writeFileSync(OUT + "/ud_power.json", JSON.stringify({ pass: res.filter(Boolean).length, total: res.length, detail }, null, 2), "utf8");
  console.log("SUMMARY probe-ud-power " + res.filter(Boolean).length + "/" + res.length);
}
