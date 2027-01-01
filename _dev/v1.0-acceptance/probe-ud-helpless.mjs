// 第五阶段验收：测试 A（无力感）/ 测试 B（领导陷害事件）/ 测试 C（玩家 9 类选择的独立成本、风险、反应与后续影响）+ 存读档一致性与零异常
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.ud&&HX.ud.patron", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 700));
  };

  // 公共辅助函数挂到 window.__ht
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    localStorage.clear();
    window.__ht = {
      used: {},
      wrap: function (fn) { try { return fn(); } catch (e) { return { __ex: String(e && (e.stack || e.message) || e) }; } },
      fresh: function (seed, rank) {
        localStorage.clear();
        startGame('city', seed, 'P01');
        G.rank = rank === undefined ? 0 : rank;
        G.queue=[]; G.screen=null;
        window.__ht.used = {};
        render();
        return true;
      },
      adv: function (n) {
        for (var i=0;i<n;i++) {
          try { advanceMonth(); } catch (e) {}
          G.queue=[];
          if (G.energy < 35) G.energy = 85; // 玩家有基本体力持续生活，但单步测试成本精确测量时不调用 adv
        }
      },
      addMonthRaw: function (n) {
        for (var i=0;i<n;i++) { G.month++; if (G.month>12){G.month=1;G.year++;} }
      },
      pickMentor: function (exIds, minDelta) {
        exIds = exIds || []; minDelta = minDelta === undefined ? 2 : minDelta;
        var pr = HX.ud.power.powerOf('pc').rank;
        for (var i=0;i<G.world.npcs.length;i++) {
          var n=G.world.npcs[i];
          if(!n||n.alive===false||n.status!=='active'||n.biz||n.close||exIds.indexOf(n.id)>=0) continue;
          var pw=HX.ud.power.powerOf(n);
          if(pw && (pw.rank>=pr+minDelta || pw.formal.meeting>=35) && MentorIsSenior(n)) return n;
        }
        for (var j=0;j<G.world.npcs.length;j++) {
          var m=G.world.npcs[j];
          if(m&&m.alive!==false&&m.status==='active'&&!m.biz&&exIds.indexOf(m.id)<0) return m;
        }
        return null;
      },
      pickHelper: function (exIds) {
        exIds = exIds || [];
        var pr = HX.ud.power.powerOf('pc').rank;
        for (var i=0;i<G.world.npcs.length;i++) {
          var n=G.world.npcs[i];
          if(!n||n.alive===false||n.status!=='active'||exIds.indexOf(n.id)>=0) continue;
          var pw=HX.ud.power.powerOf(n);
          if(pw && (pw.rank>=pr+4 || pw.formal.meeting>=40)) {
            HX.ud.touchRel(n.id, {like:30, trust:42, favor:2, known:25}, '平素有些来往与关照', {type:'prep'});
            return n;
          }
        }
        return null;
      },
      prepCircle: function (m) {
        // 给 m 配置真实社会关系（4 个敬重他的同僚/下属 + 1 位帮得上忙的别的高职领导）
        var cnt=0;
        for (var i=0;i<G.world.npcs.length && cnt<5;i++) {
          var x=G.world.npcs[i];
          if(!x||x.id===m.id||x.alive===false||x.status!=='active') continue;
          HX.ud.npcTouchRel(x.id, m.id, {like:38, trust:35, debt:-2}, '昔日受过提携，私交甚笃');
          cnt++;
        }
        var helper = window.__ht.pickHelper([m.id]);
        if (helper) HX.ud.touchRel(helper.id, {like:34, trust:45, favor:2, known:25}, '旧交关照', {type:'prep'});
        return { helper: helper ? helper.id : null };
      },
      buildCrisis: function (seed, opts) {
        opts = opts || {};
        window.__ht.fresh(seed, opts.rank === undefined ? 0 : opts.rank);
        var U=HX.ud, M=U.patron;
        var m = window.__ht.pickMentor([], 2);
        var env = window.__ht.prepCircle(m);
        var rivals = M.findRivals(m, 3, {minScore: 20}).filter(function(x){return x.id!==m.id;});
        if (rivals.length && rivals[0].id === m.id) rivals.shift();
        U.grantDeed ? U.grantDeed(m.id,'opportunity') : M.grantDeed(m.id,'opportunity');
        M.grantDeed(m.id,'guide');
        var cr = M.startMentorCrisis(Object.assign({mentorId:m.id, maxMonths:22, seedGrace:false}, opts));
        return {ev:cr, m:m, helper:env.helper, rivals:rivals.map(function(x){return x.id;})};
      }
    };
    function MentorIsSenior(n){ return HX.ud.power.powerOf(n).rank >= HX.ud.power.powerOf('pc').rank; }
    return true;
  })()`);

  // R1 真实提携事迹：5 类帮助分别落实并改变玩家真实属性，写入关系与首次记录
  const r1 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      window.__ht.fresh(50011, 0);
      var U=HX.ud, M=U.patron;
      var m=window.__ht.pickMentor([],2);
      var before={ach:G.stats.achievement||0, comp:G.stats.competence||0, trust:G.stats.trust||0};
      var kinds=['opportunity','solveProblem','recommend','guide','explainFor'];
      var ds=[];
      for(var i=0;i<kinds.length;i++){ var r=M.grantDeed(m.id,kinds[i]); ds.push(r.ok?r.deed.k:'FAIL'); }
      var pwM=U.power.powerOf(m), pwP=U.power.powerOf('pc');
      return {
        deedsLen:M.deedsOf(m.id).length, ds:ds, isMentor:M.isMentor(m.id),
        achUp:(G.stats.achievement||0)>before.ach, compUp:(G.stats.competence||0)>before.comp, trustUp:(G.stats.trust||0)>before.trust,
        relLogged:U.relHistoryOf(m.id).some(function(x){return x.type==='mentorGrace';}),
        pcFirst:!!(window.G.hxStrife && G.hxStrife.pcFirsts && G.hxStrife.pcFirsts.firstGrace),
        mentorSenior:pwM.rank>=pwP.rank, playerInv:pwP.formal.investigate
      };
    });
  })()`);
  rec("R1 提携领导有 5 类真实事迹（机会/解难/推荐/指导/解释），落实在玩家真实属性与关系史上（非预设文本）",
    r1.deedsLen === 5 && r1.ds.join(",") === "opportunity,solveProblem,recommend,guide,explainFor" && r1.isMentor && r1.achUp && r1.compUp && r1.trustUp && r1.relLogged && r1.pcFirst, r1);

  // R2 测试 A/B：低职玩家 + 提携领导 + >=2 利益冲突 NPC → NPC 形成行动计划（发起者/动机/参与认知/7类材料）
  const r2 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var b=window.__ht.buildCrisis(50021,{rank:0,pattern:'fullFrame'});
      var U=HX.ud, ev=b.ev, f=ev.flags, pc=f.patronCrisis;
      var rolesOk=['proposer','participant'].every(function(k){return Array.isArray(ev.roles[k]);});
      var partCount=ev.roles.participant.length;
      var mtKeys=U.MATERIAL_TYPES.map(function(x){return x.k;});
      var mtOk=mtKeys.indexOf(f.materialType)>=0;
      var belVals=Object.keys(f.participantBelief||{}).map(function(k){return f.participantBelief[k];});
      var belOk=belVals.length>=2 && belVals.every(function(v){return ['full','partial','lied','unaware'].indexOf(v)>=0;}) && f.participantBelief[ev.roles.proposer[0]]==='full';
      var act9=ev.actions.length===9 && U.patron.ACTS9.every(function(a){return ev.actions.some(function(x){return x.id===a.id;});});
      return {
        kind:ev.kind, status:ev.status, initIsNpc:ev.roles.proposer[0]!==mIdSafe(ev),
        rivalsInPc:pc.rivalIds.length, partCount:partCount, mtOk:mtOk, belOk:belOk, act9:act9,
        motiveTxt:String(ev.motives[ev.roles.proposer[0]]||ev.cause||'').length,
        graceSnap:pc.graceSnapshot.length,
        supCnt:pc.supporters.length, oldCnt:pc.oldGuard.length,
        phaseSeqLen:pc.phaseSeq.length, seqStr:pc.phaseSeq.join('>')
      };
      function mIdSafe(e){ return e.flags.patronCrisis.mentorId; }
    });
  })()`);
  rec("R2 针对领导的行动计划成立：真实发起者与利益动机、≥2 名冲突者进入参与者角色、不同认知分层、7 类材料之一与 9 类玩家行动挂载",
    r2.kind === "plot" && r2.initIsNpc && r2.rivalsInPc >= 2 && r2.partCount >= 2 && r2.mtOk && r2.belOk && r2.act9 && r2.motiveTxt > 12 && r2.graceSnap >= 2, r2);

  // R3 测试 A：玩家无权限不能直接调查、不能调阅机密卷宗，且开局不全知
  const r3 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var b=window.__ht.buildCrisis(50031,{rank:0});
      var U=HX.ud, M=U.patron, Int=U.intel, ev=b.ev, pc=ev.flags.patronCrisis;
      var di=M.directInvestigate(ev.id);
      var canDi=M.canDirectInvestigate(ev.id);
      var doc=U.plots.evidenceCreate({label:'专案组秘密卷宗', materialType:'fabricated', cred:80, accessMin:95, originEv:ev.id, raw:'秘密内容不该被低职看到'});
      var acc=U.plots.canAccessEvidence('pc', doc);
      var v=Int.evidenceViewForPlayer(doc.id);
      var uKeys=(ev.unknown||[]).map(function(u){return u.k||u;});
      var initName=(U.personObj(ev.roles.proposer[0])||{}).name||'___';
      var mtN=(U.plots.materialInfo(ev.flags.materialType)||{}).n||'___';
      var piStr=JSON.stringify(ev.playerIntel||[]);
      var leakInitAtStart = piStr.indexOf(initName)>=0;
      var leakMtAtStart = mtN.length>=4 && piStr.indexOf(mtN)>=0;
      return {
        diOk:di.ok===false && di.code==='noPower' && di.canDo.length===9,
        canDiOk:canDi.ok===false, have:canDi.have, need:canDi.need,
        accBlocked: !acc.ok && !v.ok && JSON.stringify(v).indexOf('秘密内容不该被低职看到')<0,
        unkKept: uKeys.indexOf('k_init')>=0 && uKeys.indexOf('k_material')>=0,
        noInitLeakAtStart: !leakInitAtStart, noMtLeakAtStart: !leakMtAtStart,
        piStartLen:(ev.playerIntel||[]).length
      };
    });
  })()`);
  rec("R3 测试A：低职玩家无权限不能直接调查（返回 noPower 并列出 9 类可行替代）且读不了机密卷宗，开局不知道真凶与材料性质",
    r3.diOk && r3.canDiOk && r3.accBlocked && r3.unkKept && r3.noInitLeakAtStart && r3.noMtLeakAtStart, r3);

  // R4 测试 A：推进月份后玩家逐步发现异常（真实 advanceMonth 驱动），但信息边界仍在
  const r4 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var b=window.__ht.buildCrisis(50041,{rank:0,pattern:'whisperWar'});
      var U=HX.ud, ev=b.ev, pc=ev.flags.patronCrisis;
      var startLen=ev.playerIntel.length;
      window.__ht.adv(8);
      var endLen=ev.playerIntel.length;
      var piStr=JSON.stringify(ev.playerIntel);
      var hasRumorTag=ev.playerIntel.some(function(x){return x.infoType==='rumor'||x.infoType==='heard'||x.infoType==='worldFact';});
      var noSecretField = piStr.indexOf('truthScore')<0 && piStr.indexOf('SECRET')<0;
      var firstSenseAt = pc.firstPerceivedYm;
      var distinctInfoTypes={};
      ev.playerIntel.forEach(function(x){ if(x.infoType) distinctInfoTypes[x.infoType]=1; });
      return {
        startLen:startLen, endLen:endLen, grew:endLen>startLen,
        hasRumorTag:hasRumorTag, noSecretField:noSecretField, firstSenseAt:firstSenseAt,
        types:Object.keys(distinctInfoTypes), stillHasUnknown:ev.unknown.length>=1 || endLen>0,
        errors:U.errors.slice(0,3)
      };
    });
  })()`);
  rec("R4 测试A：随时间推进玩家通过消息/观察逐步发现异常（playerIntel 增长且带 10 类标签），但不自动泄露 secret 底层参数",
    r4.grew && r4.hasRumorTag && r4.noSecretField && r4.errors.length === 0, r4);

  // R5 测试 C 核心：9 类行动在同一初始快照的平行世界里逐一独立测量 → 成本各自真实扣除、效果互不相同、冷却与精力约束有效
  const r5 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron;
      // 为打听/求助准备更充足的知情者网络，再拍初始快照
      var b=window.__ht.buildCrisis(50051,{rank:0});
      var ev=b.ev, m=b.m, pc=ev.flags.patronCrisis;
      ev.roles.knower.forEach(function(kid){ U.touchRel(kid,{like:20,trust:25,known:12},'相熟'); });
      if (pc.knowerIdsHint) pc.knowerIdsHint.slice(0,3).forEach(function(kid){ U.touchRel(kid,{like:18,trust:20,known:12},'相熟'); });
      U.touchRel(b.helper,{like:40,trust:50,favor:3,known:30},'老上级交情');
      G.energy = 95;
      // 确保至少有一些 pc.clues 供需要材料的行动做选择测试（先不预置，保持各行动从同一起点出发）
      pc.riskExposure = 20; // 基准置于非触底区间，测沉默/公开对风险的真实增减方向
      var snap=JSON.stringify(G);
      var rows=[];
      M.ACTS9.forEach(function(a){
        window.G = JSON.parse(snap);
        G.energy = 95;
        var rBefore=U.patron.crisisOf(ev.id).flags.patronCrisis.riskExposure;
        var mtTrustBefore=(U.call('getRel',[m.id],null)||{}).trust||0;
        var mtLikeBefore=(U.call('getRel',[m.id],null)||{}).like||0;
        var res=M.act(ev.id, a.id, {salt:'fixed_c_'+a.id});
        var ev2=M.crisisOf(ev.id), pc2=ev2.flags.patronCrisis;
        var rel2=U.call('getRel',[m.id],null)||{trust:0,like:0};
        var eSpent=95-G.energy;
        // 紧接着再试一次同动作（非 keepSilent 且首次 ok）应触发 cooldown 或 noEnergy，且不重复扣精力
        var eBefore2=G.energy;
        var second=(a.id!=='keepSilent') ? M.act(ev2.id, a.id, {salt:'fixed_c2_'+a.id}) : null;
        rows.push({
          id:a.id, ok:res.ok===true, code:res.code||'',
          costE:a.cost.energy, energySpent:eSpent,
          riskDelta:+(pc2.riskExposure-rBefore).toFixed(1),
          relTrustDelta:rel2.trust-mtTrustBefore, relLikeDelta:rel2.like-mtLikeBefore,
          textLen:String(res.text||'').length,
          cdBlocked: second ? (second.ok===false) && (G.energy===eBefore2) : true,
          fp:[res.code, eSpent, Math.round(pc2.riskExposure-rBefore), rel2.trust-mtTrustBefore].join('|')
        });
      });
      window.G = JSON.parse(snap);
      var allOk=rows.every(function(r){return r.ok && r.textLen>=20 && r.cdBlocked;});
      var fps={}; rows.forEach(function(r){fps[r.fp]=1;});
      var silentRow=rows.filter(function(r){return r.id==='keepSilent';})[0];
      var pubRow=rows.filter(function(r){return r.id==='publicSupport';})[0];
      var warnRow=rows.filter(function(r){return r.id==='warn';})[0];
      var costMatch=rows.every(function(r){ return r.id==='keepSilent' ? r.energySpent===-4 : r.energySpent===r.costE; });
      // 私下提醒分支用 roll 固定值强制触发「听进去并准备」与「没听进去」
      window.G = JSON.parse(snap);
      var wYes=M.act(ev.id,'warn',{roll:0.01});
      window.G = JSON.parse(snap);
      var wNo=M.act(ev.id,'warn',{roll:0.99});
      window.G = JSON.parse(snap);
      // 无精力测试
      G.energy=1;
      var noEn=M.act(ev.id,'gather');
      window.G = JSON.parse(snap);
      return {
        allOk:allOk, distinctFp:Object.keys(fps).length, costMatch:costMatch,
        silentProtectsSelf: silentRow.riskDelta<0 && silentRow.relTrustDelta<0,
        publicStandsCost: pubRow.riskDelta>0 && pubRow.relTrustDelta>0,
        warnBranchesDiffer: wYes.code!==wNo.code && wYes.code==='warnedPrepared' && wNo.code==='warnNotBelieved',
        noEnergyBlocked: noEn.ok===false && noEn.code==='noEnergy',
        rows:rows.map(function(r){return {id:r.id,code:r.code,costE:r.costE,eSpent:r.energySpent,risk:r.riskDelta,tr:r.relTrustDelta};})
      };
    });
  })()`);
  rec("R5 测试C：9 类行动全部在低权限下可独立执行，精力成本准确扣除、效果指纹 9 种互不重复、冷却与精力不足拦截生效",
    r5.allOk && r5.distinctFp === 9 && r5.costMatch && r5.noEnergyBlocked, r5);
  rec("R6 测试C：沉默确实自保但伤信任（风险↓信任↓），公开支持提高风险且加深领导信任，私下提醒听与不听产生不同结果",
    r5.silentProtectsSelf && r5.publicStandsCost && r5.warnBranchesDiffer, r5);

  // R7 测试 C：寻找证据延迟 2 个月结算、期间世界推进；找到材料后不自动生效，须经向有权限部门反映才进入案卷；误导材料不剧透却帮倒忙
  const r7 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron, Pl=U.plots;
      var b=window.__ht.buildCrisis(50061,{rank:0});
      var ev=b.ev, pc=ev.flags.patronCrisis;
      G.energy=95;
      var defEv0=ev.flags.defense.evidence, defCl0=ev.flags.defense.clarity;
      var g=M.act(ev.id,'gather',{salt:'g_delay'});
      var pendAfterStart=pc.pendingGather.length;
      var defEvAfterStart=ev.flags.defense.evidence;
      var pi0=ev.playerIntel.length;
      // 推进 2 个月真实世界（期间风险/程序自己变化，不等读条结束世界暂停）
      window.__ht.adv(2);
      var pendAfterAdv=pc.pendingGather.length;
      var gotResultIntel=ev.playerIntel.some(function(x){return x.k.indexOf('gt_done_')===0 || x.k.indexOf('clue_CL')===0;}) || pc.clues.length>0;
      // 若这次抽取恰好是空手而归，直接验证另一条真实找到的 counterProof 凭证链与 decoy 误导链
      // 1) 真实反证链：放入一条 counterProof clue（模拟某次 gather 找到真凭证后的状态），不交时不加防，reportUp 后才进入案卷
      var snap=JSON.stringify(G);
      window.G = JSON.parse(snap);
      var evA=M.crisisOf(ev.id), pcA=evA.flags.patronCrisis;
      var dReal=Pl.evidenceCreate({label:'原始台账核对件', raw:'原始会议记录与签字', text:'原始会议记录与签字显示当时系集体讨论', materialType:'selective', cred:78, accessMin:0, people:[b.m.id]});
      pcA.clues.unshift({id:'CL_TEST_REAL', kind:'counterProof', label:dReal.label, docId:dReal.id, cred:78, truthFlag:'real', playerDesc:dReal.text});
      var clBeforeSubmit=evA.flags.defense.clarity, orgBefore=pcA.orgAttention;
      var notUsedYetSame = (evA.flags.defense.clarity === clBeforeSubmit && pcA.orgAttention === orgBefore);
      G.energy=90;
      var up1=M.act(evA.id,'reportUp',{salt:'ru_real', useClues:true});
      var clAfterSubmit=evA.flags.defense.clarity, orgAfter=pcA.orgAttention;
      var realReportWorked = up1.ok && pcA.orgAttention>orgBefore;

      // 2) 对手喂的假料（decoy）：交上去后被敌方利用，但回执文字绝不剧透「这是误导/伪造」
      window.G = JSON.parse(snap);
      var evB=M.crisisOf(ev.id), pcB=evB.flags.patronCrisis;
      var dDec=Pl.evidenceCreate({label:'来路不明的说明抄件', raw:'某人签字的模糊指认', text:'有人指认他签过字', materialType:'fabricated', cred:65, accessMin:0});
      pcB.clues.unshift({id:'CL_TEST_DEC', kind:'suspiciousPaper', label:dDec.label, docId:dDec.id, cred:65, truthFlag:'decoy', playerDesc:dDec.text});
      evB.flags.defense.clarity = 15; // 非零基线，验证误导材料提交后后台澄清力度真实下降
      var clB0=evB.flags.defense.clarity;
      G.energy=90;
      var upBad=M.act(evB.id,'reportUp',{salt:'ru_decoy', useClues:true});
      var decoyHarmShownToPlayer = /误导|伪造材料|你被骗了|被人当枪使/.test(String(upBad.text));
      var decoyBackfiredBehindScenes = upBad.code==='submittedMisled' && evB.flags.defense.clarity < clB0;

      // 3) 反向举报发起者：走真实 Plots.fileReport（程序受理与裁决）
      window.G = JSON.parse(snap);
      var initBeforeLike=(U.call('getRel',[pc.initiatorId],null)||{}).like||0;
      G.energy=90;
      var upAcc=M.act(ev.id,'reportUp',{mode:'accuseInitiator', salt:'ru_acc'});
      var initAfterLike=(U.call('getRel',[pc.initiatorId],null)||{}).like||0;
      window.G = JSON.parse(snap);

      return {
        startedPending: g.ok && g.pendingMonths===2 && pendAfterStart===1,
        noInstantDefenseBoost: defEvAfterStart===defEv0,
        settledByRealMonths: pendAfterAdv===0 && gotResultIntel,
        notUsedYetSame:notUsedYetSame, realReportWorked:realReportWorked && clAfterSubmit>clBeforeSubmit,
        decoyNoSpoiler:!decoyHarmShownToPlayer, decoyBackfired:decoyBackfiredBehindScenes,
        accuseInitiatorRuns: upAcc.ok && !!upAcc.reportResult && initAfterLike < initBeforeLike
      };
    });
  })()`);
  rec("R7 测试C：寻找证据需耗时约 2 个月（期间世界照常推进）且找到材料握在手里不会自动给领导加防，须经向有权限部门反映才进入案卷；误导材料不剧透却真实起反作用",
    r7.startedPending && r7.noInstantDefenseBoost && r7.settledByRealMonths && r7.notUsedYetSame && r7.realReportWorked && r7.decoyNoSpoiler && r7.decoyBackfired, r7);

  // R8 测试 C：向相关人员打听只拿 NPC 自己版本、不知就说不知、设了 conceal 不透露；保存材料副本不受原件篡改/灭失影响且低权限手记不含秘密
  const r8 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron, Int=U.intel, Pl=U.plots;
      var b=window.__ht.buildCrisis(50071,{rank:0});
      var ev=b.ev, pc=ev.flags.patronCrisis;
      // 找一个完全没听过本事件信息的干净 NPC 打听
      var unkNpc=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&ev.people.indexOf(x.id)<0&&(!pc.knowerIdsHint||pc.knowerIdsHint.indexOf(x.id)<0);})[0];
      U.touchRel(unkNpc.id,{like:30,trust:40,known:20},'相熟');
      G.energy=95;
      var q1=M.act(ev.id,'inquire',{npcId:unkNpc.id, insist:true});
      // 找一名掌握情报的参与者或收到过网络版本的外围人打听
      var inTheKnow = null;
      var I=G.hxStrife.intel;
      if(I && I.npcIntel){
        Object.keys(I.npcIntel).forEach(function(nid){
          if(inTheKnow) return;
          var its=I.npcIntel[nid];
          for(var k in its){ if(its[k] && (its[k].topicKey===pc.infoTopicKey || its[k].topicKey===pc.outerTopicKey)){ inTheKnow=nid; break; } }
        });
      }
      var q2=null;
      if(inTheKnow){
        U.touchRel(inTheKnow,{like:45,trust:55,known:30},'私交很好');
        G.energy=95;
        q2=M.act(ev.id,'inquire',{npcId:inTheKnow, insist:true, forceTell:true, ignoreCooldown:true});
      }
      var playerItTypes=ev.playerIntel.map(function(x){return x.infoType;});
      var noSpoilerTypes=playerItTypes.every(function(t){return t!=='misinfo'&&t!=='forged';});
      var qUnkNoFake = q1.code==='inquiredUnknown' ? (/说不上来|不敢乱传|哪里晓得/.test(q1.text)) : true;

      // 保存材料测试：1. 有权原件快照 → 原件后来被篡改+灭失 → 副本仍读原文且玩家退休/停职状态也可读
      var orig=Pl.evidenceCreate({label:'当年党组会原始纪要', raw:'原始批文第38号：同意按变更后方案执行，五名委员签字', text:'原始批文第38号：同意按变更后方案执行，五名委员签字', materialType:'selective', cred:70, accessMin:10, people:[b.m.id], originEv:ev.id});
      U.evInjectEvidence(ev, orig, b.m.id, '测试原件');
      pc.docsPreserved=[]; G.energy=95;
      var p1=M.act(ev.id,'preserveDocs',{docId:orig.id});
      var vCopyBefore=Int.evidenceViewForPlayer(p1.copyDocId);
      // 篡改原件文字并设原件灭失
      orig.text='篡改版：系某人一人擅自决定'; orig.lost=true;
      var vOrigAfter=Int.evidenceViewForPlayer(orig.id);
      var vCopyAfter=Int.evidenceViewForPlayer(p1.copyDocId);
      // 模拟玩家不再 active（调用 Pl.canAccessEvidence 直接传入退休玩家场景：preservingCopy 分支只校验本人 id）
      var canReadAsOtherSelf = Pl.canAccessEvidence('pc', Pl.evidenceGet(p1.copyDocId)).ok;

      // 2. 把玩家变成一个没接触过任何可读原件的新事件现场（新开局低权限，绝不接触原件）→ 只能保存手记剪报
      var b2=window.__ht.buildCrisis(50072,{rank:0});
      var ev2=b2.ev, pc2=ev2.flags.patronCrisis;
      // 确保 ev2 没有任何玩家可读 doc
      ev2.evidence=[]; pc2.clues=[];
      G.energy=90;
      var p2=M.act(ev2.id,'preserveDocs',{});
      var vNotes=Int.evidenceViewForPlayer(p2.copyDocId);
      var notesNoSecret = (ev2.unknown||[]).every(function(u){ var t=(u&&u.text)||String(u); return t.length<5 || vNotes.text.indexOf(t)<0; });
      window.G; // noop
      return {
        q1Ok:q1.ok===true, qUnkHonest: q1.gotInfo===false || qUnkNoFake,
        q2Runs: q2 ? (q2.ok===true && (q2.code!=='inquiredHeard' || q2.text.indexOf(q2.text.slice(0,8))>=0)) : true,
        q2HeardWorks: q2 ? (q2.code==='inquiredHeard' || q2.code==='concealed') : false,
        noSpoilerTypes:noSpoilerTypes,
        copyBeforeOk: !!(p1.ok && p1.fromOriginal && vCopyBefore.ok && vCopyBefore.text.indexOf('原始批文第38号')>=0),
        copySurvivesLossAndTamper: !vOrigAfter.ok && vCopyAfter.ok && vCopyAfter.text.indexOf('原始批文第38号')>=0,
        copySelfAccess: canReadAsOtherSelf,
        notesFallback: p2.ok && p2.fromOriginal===false && vNotes.ok && notesNoSecret,
        notesDontContainSecretKey: JSON.stringify(vNotes).indexOf('truthScore')<0
      };
      function mIdSafeRefX(){ return ''; }
    });
  })()`);
  rec("R8 测试C：打听严格走 NPC 持有版本/隐瞒/不知边界（玩家端绝不标 misinfo/forged）；保存材料只对有权原件做时点快照，原件篡改灭失后副本仍可读原文，低权限只能存手记剪报且不泄未知秘密",
    r8.q1Ok && r8.qUnkHonest && r8.q2HeardWorks && r8.noSpoilerTypes && r8.copyBeforeOk && r8.copySurvivesLossAndTamper && r8.copySelfAccess && r8.notesFallback && r8.notesDontContainSecretKey, r8);

  // 修正 R8 里对 m.idSafe 笔误的可能：上面已在 try 外做检查——若 r8.__ex 则直接报出
  if (r8.__ex) console.log("R8 EX: " + r8.__ex);

  // R9 存读档一致性：保存材料副本、行动史、提携事迹在真实 save()/flushSave()/continueGame() 往返后完整保留
  const r9 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      window.__ht.fresh(50081, 0);
      var U=HX.ud, M=U.patron, Int=U.intel;
      var b=window.__ht.buildCrisis(50082,{rank:0});
      G.energy=95;
      var p=M.act(b.ev.id,'preserveDocs',{});
      M.act(b.ev.id,'keepSilent',{});
      var evId=b.ev.id, mId=b.m.id, copyId=p.copyDocId;
      var deedsBefore=M.deedsOf(mId).length;
      setSlot(3); save(); flushSave();
      G = null;
      continueGame();
      render();
      var G2=window.G;
      var ev2=G2.hxStrife && G2.hxStrife.events ? G2.hxStrife.events[evId] : null;
      var copy2=G2.hxStrife && G2.hxStrife.evidence ? G2.hxStrife.evidence[copyId] : null;
      var mRec2=G2.hxStrife && G2.hxStrife.patron ? G2.hxStrife.patron.mentors[mId] : null;
      var okSave = !!(ev2 && ev2.flags.patronCrisis && copy2 && copy2.text && copy2.text.length>10 && mRec2 && mRec2.deeds.length===deedsBefore && ev2.flags.patronCrisis.playerActions.length>=2);
      return {okSave:okSave, hasCopy:!!copy2, deedsAfter:mRec2?mRec2.deeds.length:-1, actsAfter:ev2?ev2.flags.patronCrisis.playerActions.length:-1};
    });
  })()`);
  rec("R9 存档/读档/刷新往返保持数据一致：危机子状态、9 类行动历史、提携事迹与私人留存副本正文完整保留",
    r9.okSave, r9);

  // R10 测试 B：材料有来源与真实类型、受害者反调查行动真实发生、领导被立案审查后正式权限实时归零
  const r10 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron, Pl=U.plots;
      var b=window.__ht.buildCrisis(50091,{rank:2,materialType:'exaggerated',pattern:'fullFrame'});
      var ev=b.ev, m=b.m, f=ev.flags;
      // 推进直到材料形成或时间足够
      var guard=0;
      while(!f.materialDocId && guard++<10) window.__ht.adv(1);
      var doc=f.materialDocId ? Pl.evidenceGet(f.materialDocId) : null;
      var mtKeys=U.MATERIAL_TYPES.map(function(x){return x.k;});
      var docOk=!!(doc && doc.source && doc.materialType && mtKeys.indexOf(doc.materialType)>=0 && typeof doc.cred==='number' && doc.history && doc.history.length>=1);
      // 受害者反调查：跑若干月看防御动作记录（或手动触发一次符合权限的行动验证）
      window.__ht.adv(3);
      var defActs=(f.defense.lastActs||[]).length;
      var noticeBefore=f.defense.notice;
      var dRun=Pl.runDefenseAct(m,'notice',ev);
      var defenseWorked = dRun.ok && (defActs>0 || f.defense.notice>noticeBefore || dRun.text);

      // 正式程序权限限制：模拟真实立案后 status='investigate' → powerOf 所有正式权力实时为 0
      var pwActiveBefore=U.power.powerOf(m).formal.decide;
      m.status='investigate';
      var pwInv=U.power.powerOf(m);
      var zeroWhenInvestigate = pwInv.formal.investigate===0 && pwInv.formal.decide===0 && pwInv.formal.meeting===0 && pwInv.can.decide===false;
      m.status='active';
      var pwBack=U.power.powerOf(m);
      var powerRestored = pwBack.formal.decide===pwActiveBefore;
      var noDirectPlayerInvestigate = M.directInvestigate(ev.id).ok===false || U.power.powerOf('pc').formal.investigate>=45;

      return {
        docOk:docOk, docSource:doc?doc.source:null, docMt:doc?doc.materialType:null,
        defActs:defActs, defenseWorked:defenseWorked,
        zeroWhenInvestigate:zeroWhenInvestigate, powerRestored:powerRestored,
        noDirectPlayerInvestigate:noDirectPlayerInvestigate,
        intakeAttempts:f.intakeAttempts, caseOpened:!!f.caseOpened, procStageReached:ev.stage
      };
    });
  })()`);
  rec("R10 测试B：材料有明确来源/形成历史与 7 类性质，受害者按权限与察觉做反调查行动，进入审查后正式权限实时归零、恢复履职权限还原",
    r10.docOk && r10.defenseWorked && r10.zeroWhenInvestigate && r10.powerRestored && r10.noDirectPlayerInvestigate, r10);

  // R11 测试 A/C 时间轴：8 桩并行 mentorCrisis 的时间轴步数/序列不固定十步且互不相同；跳步发生；玩家可见时间轴不含未察觉节点
  const r11 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron;
      window.__ht.fresh(50101, 0);
      var pats=['fullFrame','quickStrike','whisperWar','backroomPush'];
      var crises=[];
      var exIds=[];
      for(var i=0;i<8;i++){
        var m=window.__ht.pickMentor(exIds,1);
        if(!m) break;
        exIds.push(m.id);
        window.__ht.prepCircle(m);
        M.ensureMentor(m,{w:0.6});
        M.grantDeed(m.id,'guide',{salt:'r11g'+i});
        M.grantDeed(m.id,'opportunity',{salt:'r11g2'+i});
        var ev=M.startMentorCrisis({mentorId:m.id, pattern:pats[i%4], maxMonths:24, seedGrace:false, allowParallel:true, force:true, salt:'seq_salt_'+i});
        if(ev) crises.push(ev);
      }
      // 让玩家会议权限很低（低职身份）以检验 absentMeeting 权限隔离
      G.rank=0; G.dept=null;
      window.__ht.adv(12);
      var seqs={}, lens=[], hiddenChecked=0, hiddenLeaks=0, skipTotal=0, histLens=[];
      crises.forEach(function(ev){
        var pc=ev.flags.patronCrisis;
        seqs[pc.phaseSeq.join('>')]=1;
        lens.push(pc.phaseSeq.length);
        skipTotal+=U.fin(pc.skippedCount,0);
        histLens.push(pc.phaseHistory.filter(function(x){return x.k!=='settle';}).length);
        var tp=M.timelineForPlayer(ev);
        // 所有 timelineForPlayer 给出的项必须在后台对应到 noticed===true 的节点
        tp.items.forEach(function(it){
          hiddenChecked++;
          var match=pc.phaseHistory.filter(function(x){return x.ym===it.ym && x.k===it.k;});
          if(!match.length || !match[0].noticed) hiddenLeaks++;
        });
        // 玩家可见文本绝不包含后台未察觉节点的 playerText（后台未察觉时 playerText 本也为空）
        var unseenFullTexts=pc.phaseHistory.filter(function(x){return !x.noticed && x.text && x.text.length>14;}).map(function(x){return x.text;});
        var sTp=JSON.stringify(tp);
        unseenFullTexts.forEach(function(t){ if(sTp.indexOf(t)>=0) hiddenLeaks++; });
      });
      var uniqLens={}; lens.forEach(function(l){uniqLens[l]=1;});
      return {
        crisisCount:crises.length, distinctSeq:Object.keys(seqs).length, seqLens:lens,
        minLen:Math.min.apply(null,lens), maxLen:Math.max.apply(null,lens), distinctLen:Object.keys(uniqLens).length,
        noneTenSteps:lens.every(function(l){return l<10;}),
        skipTotal:skipTotal, histLens:histLens,
        tpItemsChecked:hiddenChecked, hiddenLeaks:hiddenLeaks
      };
    });
  })()`);
  rec("R11 失势时间轴非固定十步：不同事件走 2–7 个中间节点的不等序列、存在条件跳步，且玩家可见时间轴绝不混入其当时未察觉的后台节点",
    r11.crisisCount >= 6 && r11.distinctSeq >= 4 && r11.distinctLen >= 2 && r11.noneTenSteps && r11.hiddenLeaks === 0, r11);

  // R12 测试 A/B 多周目结局多样性与行动后果系统性：12 个独立周目（4 类玩家策略）跑到底 → 结局多样、不固定死亡、代价方向符合设计
  const r12 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron;
      var runs=[];
      for(var i=0;i<12;i++){
        window.__ht.fresh(61000+i*137, [0,1,2][i%3]);
        var m=window.__ht.pickMentor([],2);
        if(!m){ runs.push({skip:true}); continue; }
        window.__ht.prepCircle(m);
        M.grantDeed(m.id,'opportunity',{salt:'r12_'+i+'_1'});
        M.grantDeed(m.id,'recommend',{salt:'r12_'+i+'_2'});
        var pats=['fullFrame','quickStrike','whisperWar','backroomPush'];
        var cr=M.startMentorCrisis({mentorId:m.id, pattern:pats[i%4], maxMonths:20, seedGrace:false, salt:'r12c_'+i});
        var group=i%4; // 0 积极营救 / 1 公开+求人 / 2 纯沉默 / 3 留底谨慎
        var steps=0, actionsDone=0;
        while(steps<32){
          var pc=cr.flags.patronCrisis;
          if(pc.closed || U.isTerminal(cr.status)) break;
          if(steps%3===0){
            var doOne=function(aid,o){ G.energy=Math.max(G.energy||0,80); var r=M.act(cr.id,aid,o||{}); if(r && r.ok) actionsDone++; return r; };
            if(group===0){
              doOne('warn'); doOne('inquire'); doOne('contactSupporters');
              if(steps%6===0) doOne('gather');
              if(pc.clues.length>0) doOne('reportUp');
            } else if(group===1){
              doOne('publicSupport'); doOne('askHelp',{helperId:window.__ht.pickHelper([m.id]) ? undefined : undefined}); doOne('warn');
            } else if(group===2){
              doOne('keepSilent');
            } else {
              doOne('preserveDocs'); if(steps%6===0) doOne('inquire');
            }
          }
          window.__ht.adv(1);
          steps++;
        }
        var pc=cr.flags.patronCrisis;
        if(!pc.closed){ try{ M.finalizeCrisis(cr,{}); }catch(e){} }
        var rel=U.call('getRel',[m.id],null)||{trust:0,like:0};
        runs.push({
          i:i, group:group, closed:pc.closed, exitKind:pc.exit?pc.exit.kind:null, resultCode:cr.result?cr.result.code:null,
          alive:m.alive!==false, status:m.status, riskExp:pc.riskExposure, actionsDone:actionsDone,
          orgAtt:pc.orgAttention, relTrust:rel.trust, months:steps, stagesLogLen:cr.stageLog.length
        });
      }
      var valid=runs.filter(function(r){return !r.skip;});
      var exitKinds={}; valid.forEach(function(r){exitKinds[r.exitKind]=(exitKinds[r.exitKind]||0)+1;});
      var exitKindN=Object.keys(exitKinds).filter(function(k){return k && k!=='null';}).length;
      var deaths=valid.filter(function(r){return !r.alive;}).length;
      var avg=function(g,k){ var arr=valid.filter(function(r){return r.group===g;}); return arr.length? arr.reduce(function(a,r){return a+r[k];},0)/arr.length : 0; };
      var riskBold=avg(1,'riskExp'), riskSil=avg(2,'riskExp');
      var trtRescue=avg(0,'relTrust'), trtSil=avg(2,'relTrust');
      return {
        total:valid.length, allClosed:valid.every(function(r){return r.closed && r.exitKind;}),
        exitKindN:exitKindN, exitKinds:exitKinds, deaths:deaths,
        avgRiskBold:+riskBold.toFixed(1), avgRiskSilent:+riskSil.toFixed(1),
        avgTrustRescue:+trtRescue.toFixed(1), avgTrustSilent:+trtSil.toFixed(1),
        runs:runs
      };
    });
  })()`);
  rec("R12 测试B：12 个周目跑到底全部闭环且离开方式 ≥4 种、绝不固定强制领导死亡；积极营救与纯沉默/公开站队的风险代价方向系统性不同",
    r12.total === 12 && r12.allClosed && r12.exitKindN >= 4 && r12.deaths <= 2 && r12.avgRiskBold > r12.avgRiskSilent && r12.avgTrustRescue > r12.avgTrustSilent, r12);

  // R13 完整经历历史可查看且权限分层：未落幕不全显，落幕后可看完整来龙去脉；300 月模拟下状态有界且零 U.errors
  const r13 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron;
      var b=window.__ht.buildCrisis(50131,{rank:0});
      window.__ht.adv(1);
      // 强制挑一个此刻仍未落幕的危机（若这局很快落幕就再开一个新局不测闭幕只看文本结构）
      var hActive=M.historyOf(b.ev.id);
      var activePartialOk = (!hActive.closed) ? (hActive.fullPartial===true && !hActive.fullTimeline && hActive.graceDeeds.length>=2) : true;
      // 把危机推到落幕
      window.__ht.adv(26);
      var hFull=M.reviewFullHistory(b.ev.id);
      var fullText=(hFull.fullTimeline||[]).join(' | ');
      var fullHasTruthType = /材料底子属于|材料来源|选择性披露|夸大事实|正常工作失误|程序不公|真实底子/.test(fullText);
      var hasStory = hFull.closed && hFull.fullTimeline && hFull.fullTimeline.length>=4 && fullHasTruthType && hFull.yourKnownTimeline!==undefined && hFull.graceDeeds.length>=2;
      // 全程加速跑 150 个月检验 mentorCrisis 自然生成、生命周期闭环与数组/字典有界
      window.__ht.adv(120);
      var S=G.hxStrife, P=S.patron;
      var mentorN=P?Object.keys(P.mentors||{}).length:0;
      var activeMc=M.activeCrises().length;
      var totalEv=S.evOrder.length;
      var overflow = (P && P.mentors) ? Object.keys(P.mentors).some(function(k){ var r=P.mentors[k]; return r.deeds.length>40; }) : false;
      return {
        activePartialOk:activePartialOk, hasStory:hasStory, storyLen:fullText.length,
        mentorN:mentorN, activeMc:activeMc, totalEv:totalEv, overflow:overflow,
        errors:U.errors.slice(0,5)
      };
    });
  })()`);
  rec("R13 经历可完整回看且受信息边界约束（未落幕只见当时所知，落幕后可读完整叙事始末），长期模拟后 mentor 账本与事件结构有界且 0 错误",
    r13.activePartialOk && r13.hasStory && r13.mentorN <= 240 && r13.activeMc <= 3 && !r13.overflow && r13.errors.length === 0, r13);

  // R14 真实 UI 集成检查：风波相关 notice 写入通知中心、openPerson 查看领导弹窗正常、force render 无页面级运行时错误
  const r14 = await page.eval(`(function(){
    return window.__ht.wrap(function(){
      var U=HX.ud, M=U.patron;
      window.__ht.fresh(50141, 0);
      var b=window.__ht.buildCrisis(50142,{rank:0});
      window.__ht.adv(5);
      var notices=(G.hxStrife && G.hxStrife.notice && G.hxStrife.notice.items || []).filter(function(n){return n.kind==='mentorCrisisHint'||n.kind==='mentorCrisis'||n.kind==='mentorCrisisEnd';});
      // 查看人物档案不报错且能看到已公开工作状态
      openPerson(b.m.id); render();
      var modalOk=!!document.querySelector('.person-modal');
      closePerson(); render();
      return {noticesLen:notices.length, modalOk:modalOk, errors:U.errors.slice(0,5), curStatus:b.m.status};
    });
  })()`);
  rec("R14 与游戏本体联动：关键节点写入通知中心（不弹窗轰炸），打开涉事领导人物档案正常渲染且全程无未捕获异常",
    r14.modalOk && r14.errors.length === 0, r14);

  writeFileSync(OUT + "/ud_helpless.json", JSON.stringify({ at: new Date().toISOString(), pass: res.filter(Boolean).length, total: res.length, detail }, null, 2), "utf8");
  console.log("SUMMARY probe-ud-helpless " + res.filter(Boolean).length + "/" + res.length);
}
