// 第三阶段：NPC 自主政治博弈、五大原型与目标、栽赃完整因果链、7 类材料、10 类反调查、案件裁决与 BUG-14 验证
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.ud&&HX.ud.plots", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 500));
  };

  await page.eval(`(function(){
    window.confirm=function(){return true;};
    localStorage.clear();
    startGame('city', 88219, 'P01');
    G.queue=[]; G.screen=null;
    render();
    var U=HX.ud;
    window.__t = {
      used: {},
      errWrap: function (fn) { try { return fn(); } catch (e) { return { __ex: String(e && (e.stack || e.message) || e) }; } },
      isCloseToPc: function (id) {
        var bs = bondsOf(id) || [];
        for (var i = 0; i < bs.length; i++) {
          var b = bs[i];
          if ((b.a === 'pc' || b.b === 'pc') && (b.type === 'patron' || b.type === 'ally' || b.type === 'sworn') && (b.w || 0) >= 0.45) return true;
        }
        var r = getRel(id);
        return !!(r && r.trust >= 55);
      },
      pickNpcs: function (n, minRank) {
        var out = [], U = HX.ud;
        for (var i = 0; i < G.world.npcs.length && out.length < n; i++) {
          var x = G.world.npcs[i];
          if (!x || x.alive === false || x.status !== 'active' || this.used[x.id]) continue;
          if (this.isCloseToPc(x.id)) continue;
          if (minRank !== undefined && U.power.powerOf(x).rank < minRank) continue;
          this.used[x.id] = 1;
          out.push(x);
        }
        return out;
      },
      advMonthIso: function () {
        G.month++; if (G.month > 12) { G.month = 1; G.year++; }
        if (typeof investigateTick === 'function') investigateTick();
        U.evMonthTick();
      },
      cleanupPlots: function () {
        var U = HX.ud;
        U.evList(function (e) { return e.kind === 'plot' && (e.status === 'active' || e.status === 'paused'); }).forEach(function (e) {
          U.plots.collapse(e, '测试隔离清理');
        });
      }
    };
    return true;
  })()`);

  // P1 五大原型映射、五维权重归一与主导原型
  const p1 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, base=G.world.npcs[0];
      var cases=[
        {trait:'谨小慎微', exp:'cautious', pr:{amb:.25,guile:.4,warm:.45,risk:.15}, prob:.55, age:45},
        {trait:'作风强硬', exp:'ambitious', pr:{amb:.9,guile:.4,warm:.3,risk:.65}, prob:.5, age:38},
        {trait:'讲人情', exp:'affectionate', pr:{amb:.45,guile:.55,warm:.92,risk:.4}, prob:.55, age:48},
        {trait:'城府极深', exp:'realistic', pr:{amb:.62,guile:.95,warm:.35,risk:.45}, prob:.4, age:50},
        {trait:'书生气重', exp:'principled', pr:{amb:.4,guile:.35,warm:.55,risk:.35}, prob:.95, age:46}
      ];
      var archOk=true, domOk=true, sumOk=true, archs=[];
      cases.forEach(function(c){
        var n=JSON.parse(JSON.stringify(base)); n.id='SYN_'+c.exp; n.trait=c.trait; n.persona=c.pr; n.probity=c.prob; n.age=c.age;
        var m=U.personaModel(n);
        archs.push(m.arch);
        if(m.arch!==c.exp || m.archName!==U.ARCH_NAME[c.exp]) archOk=false;
        var ks=Object.keys(m.weights), s=0, maxK=null, maxV=-1;
        ks.forEach(function(k){ s+=m.weights[k]; if(m.weights[k]>maxV){maxV=m.weights[k];maxK=k;} });
        if(ks.length!==5 || Math.abs(s-1)>0.01) sumOk=false;
        if(maxK!==c.exp) domOk=false;
      });
      var all16Mapped = TRAITS.every(function(t){ var n={trait:t, probity:.5, persona:{}, age:45}; return !!U.ARCH_NAME[U.personaModel(n).arch]; });
      return {archOk:archOk, domOk:domOk, sumOk:sumOk, all16Mapped:all16Mapped, archs:archs, traitsLen:TRAITS.length};
    });
  })()`);
  rec("P1 五大性格原型映射、16 种特质全覆盖与五维权重归一主导", p1.archOk && p1.domOk && p1.sumOk && p1.all16Mapped && p1.traitsLen === 16, p1);

  // P2 三层目标 7 字段、有因重估（from/to/reason 准确）、重大经历性格微调非随机翻转
  const p2 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, n=window.__t.pickNpcs(1)[0];
      var g0=U.goalsOf(n);
      var fields=['lifeGoal','careerGoal','stageGoal','shortPlan','problem','privateWorry','expectation'];
      var fOk=fields.every(function(k){return typeof g0[k]==='string' && g0[k].length>=4;});
      U.reassessGoal(n, '测试设定：原本谋求晋升', 'testInit', 'promote');
      var revAfterInit = U.goalsOf(n).revision;
      var sameBeforeTrigger = (U.goalsOf(n).kind==='promote' && U.goalsOf(n).revision===revAfterInit);
      var histLen0 = U.goalsOf(n).history.length;
      U.reassessGoal(n, '靠山突然倒台、风声骤紧，不得不先求自保', 'patronFall');
      var g1=U.goalsOf(n), hLast=g1.history[g1.history.length-1];
      var patronOk = (g1.kind==='survive' || g1.kind==='cover') && hLast.from==='promote' && hLast.to===g1.kind && hLast.reason.indexOf('靠山')>=0 && g1.history.length>histLen0 && g1.revision===revAfterInit+1;
      var w1=U.personaModel(n).weights;
      U.reassessGoal(n, '被多年亲信出卖，心灰意冷', 'betrayed', 'strike');
      var w2=U.personaModel(n).weights;
      var shiftOk = U.fin(n.udCharShift && n.udCharShift.realistic, 0) > 0 && U.fin(n.udCharShift && n.udCharShift.affectionate, 0) < 0 && Math.abs(w2.realistic - w1.realistic) < 0.12;
      var noRandomFlip = (function(){ var r0=g1.revision; U.goalsOf(n); U.goalsOf(n); return U.goalsOf(n).revision >= r0 && typeof U.goalsOf(n).kind==='string'; })();
      return {fOk:fOk, sameBeforeTrigger:sameBeforeTrigger, patronOk:patronOk, shiftOk:shiftOk, noRandomFlip:noRandomFlip, lastHist:hLast, cs:n.udCharShift};
    });
  })()`);
  rec("P2 目标七字段、重大经历有因重估（from/to/reason）与性格长期小幅微调", p2.fOk && p2.sameBeforeTrigger && p2.patronOk && p2.shiftOk && p2.noRandomFlip, p2);

  // P3 21 行为键覆盖指令清单
  const p3 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud;
      var keys=U.POL_ACT_TYPES.map(function(a){return a.k;});
      var names=U.POL_ACT_TYPES.map(function(a){return a.n;});
      var mustNames=['拉拢','建立联盟','交换利益','争夺职位','争取上级支持','发展人际关系','排挤竞争者','举报他人','保护支持者','暗中调查','利用组织程序','传播消息','隐瞒信息','选择沉默','背叛盟友','重新站队','进行妥协','寻求和解','进行报复','试图恢复影响力'];
      var miss=mustNames.filter(function(m){return names.indexOf(m)<0;});
      var mustKeys=['swapFavor','benefitDeal'];
      var missK=mustKeys.filter(function(k){return keys.indexOf(k)<0;});
      var n=window.__t.pickNpcs(1)[0], t=window.__t.pickNpcs(1)[0];
      var scoresOk=keys.every(function(k){ var s=U.polCandidateScore(n, k, t); return typeof s==='number' && isFinite(s) && s>=0; });
      return {len:keys.length, miss:miss, missK:missK, scoresOk:scoresOk};
    });
  })()`);
  rec("P3 21 种 NPC 政治行为键齐全（覆盖 19 动词清单）且效用评分有效", p3.len === 21 && p3.miss.length === 0 && p3.missK.length === 0 && p3.scoresOk, p3);

  // P4 退休/非 active 正式行为被拒，非正式与恢复影响力不恢复正式职权
  const p4 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, P=U.power;
      var pair=window.__t.pickNpcs(2), r=pair[0], other=pair[1];
      var bak={status:r.status, retireYear:r.retireYear, title:r.title};
      r.status='retire'; r.retireYear=U.absY()-3;
      var pwR=P.powerOf(r);
      var formalZero=Object.keys(pwR.formal).every(function(k){return pwR.formal[k]===0;}) && !pwR.active;
      var infKept = pwR.informal.total >= 0;
      var mRes=U.runNpcAction(r, 'marginalize', other);
      var pRes=U.runNpcAction(r, 'procedure', null);
      var repRes=U.runNpcAction(r, 'report', other);
      var sRes=U.runNpcAction(r, 'silence', null);
      var recRes=U.runNpcAction(r, 'recover', null);
      var pwAfter=P.powerOf(r);
      var stillNoFormal = !pwAfter.active && Object.keys(pwAfter.formal).every(function(k){return pwAfter.formal[k]===0;});
      r.status='active'; delete r.retireYear;
      var protPc=U.runNpcAction(r, 'protect', 'pc');
      r.status=bak.status; r.retireYear=bak.retireYear;
      return {formalZero:formalZero, infKept:infKept, mBlocked:!mRes.ok, pBlocked:!pRes.ok, repBlocked:!repRes.ok, sOk:sRes.ok, recOk:recRes.ok, stillNoFormal:stillNoFormal, protPcOk:protPc.ok, protPcMsg:protPc.summary};
    });
  })()`);
  rec("P4 非 active/退休正式权限归零且正式行为被拒，recover 不恢复正式职权", p4.formalZero && p4.mBlocked && p4.pBlocked && p4.repBlocked && p4.sOk && p4.recOk && p4.stillNoFormal && p4.protPcOk, p4);

  // P5 正式行为走权限门槛（marginalize=coordinate, procedure=propose）
  const p5 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, P=U.power;
      var npcs=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active';});
      var low=null, highC=null, highP=null;
      npcs.forEach(function(x){
        var pw=P.powerOf(x);
        if(!pw) return;
        if(pw.formal.coordinate < (P.PERM_MIN.coordinate||35) && pw.formal.propose < (P.PERM_MIN.propose||35) && !low) low=x;
        if(pw.can.coordinate && !highC) highC=x;
        if(pw.can.propose && !highP) highP=x;
      });
      var rival=window.__t.pickNpcs(1)[0];
      var lowM = low ? U.runNpcAction(low, 'marginalize', rival) : null;
      var lowP = low ? U.runNpcAction(low, 'procedure', null) : null;
      var hiM = highC ? U.runNpcAction(highC, 'marginalize', rival) : null;
      var hiP = highP ? U.runNpcAction(highP, 'procedure', null) : null;
      return {
        lowMBlocked: lowM ? (!lowM.ok && !!(lowM.missingPerm || lowM.chk)) : true,
        lowPBlocked: lowP ? (!lowP.ok && !!(lowP.missingPerm || lowP.chk)) : true,
        hiMNotPermBlocked: hiM ? !(hiM.missingPerm || (hiM.chk && !hiM.chk.ok)) : false,
        hiPNotPermBlocked: hiP ? !(hiP.missingPerm || (hiP.chk && !hiP.chk.ok)) : false,
        lowInfo: low ? { coord: P.powerOf(low).formal.coordinate, prop: P.powerOf(low).formal.propose } : null
      };
    });
  })()`);
  rec("P5 NPC 排挤/组织程序行为受 12 项正式权限门槛约束（与玩家同规则）", p5.lowMBlocked && p5.lowPBlocked && p5.hiMNotPermBlocked && p5.hiPNotPermBlocked, p5);

  // P6 7 类材料性质与证据访问权限
  const p6 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, Pl=U.plots, P=U.power;
      var ks=['fabricated','exaggerated','selective','realMalicious','mistakePoliticized','taintedSource','unfairProcedure'];
      var allK=ks.every(function(k){ return U.MATERIAL_TYPES.some(function(m){return m.k===k && typeof m.sustain==='number' && m.n && m.desc;}); });
      var sFab=Pl.materialInfo('fabricated').sustain, sReal=Pl.materialInfo('realMalicious').sustain, sTaint=Pl.materialInfo('taintedSource').sustain;
      var sustainOk = sFab===10 && sTaint<sFab+20 && sReal>=60 && sReal>sFab;
      var doc=Pl.evidenceCreate({label:'测试机密原件', materialType:'selective', accessMin:88, custodyOrg:'监察案卷保密室'});
      var lowN=null, midN=null;
      G.world.npcs.forEach(function(x){
        if(!x||x.alive===false||x.status!=='active') return;
        var pw=P.powerOf(x);
        if(pw.formal.info < 20 && !lowN) lowN=x;
        if(pw.formal.info >= 30 && !midN) midN=x;
      });
      var accHigh=lowN ? Pl.canAccessEvidence(lowN, doc) : {ok:true};
      var docLow=Pl.evidenceCreate({label:'一般公开工作通报', accessMin:5});
      var accLow=midN ? Pl.canAccessEvidence(midN, docLow) : {ok:true};
      var deadDoc=Pl.canAccessEvidence({id:'NO_SUCH'}, doc);
      return {allK:allK, sustainOk:sustainOk, deniedHigh:!accHigh.ok, okLow:accLow.ok, deniedInvalid:!deadDoc.ok, docFields:(typeof doc.verified!=='undefined' && typeof doc.disputed==='boolean' && typeof doc.tampered==='boolean' && typeof doc.custodyOrg==='string' && Array.isArray(doc.history))};
    });
  })()`);
  rec("P6 七类材料性质齐全、维持力区分合理，证据档案字段完整且受访问权限约束", p6.allK && p6.sustainOk && p6.deniedHigh && p6.okLow && p6.deniedInvalid && p6.docFields, p6);

  // P7 完整因果链：未经 procedure 绝不直接改 status=investigate；多角色与认知分层；信息边界
  const p7 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, Pl=U.plots;
      window.__t.cleanupPlots();
      var init=window.__t.pickNpcs(1)[0], tg=window.__t.pickNpcs(1)[0];
      var origStatus=tg.status;
      var ev=Pl.startPlot(init, tg, {pattern:'fullFrame', initialStage:'sounding', materialType:'fabricated', force:true, silent:true});
      ev.flags.distrust=0; ev.flags.cohesion=96;
      var initPlayerIntel=ev.playerIntel.length;
      var unkLen=ev.unknown.length;
      var statusBeforeProcClean=true, sawProcedureBeforeInvestigate=false, statusChangedPreProcedure=false;
      var months=0;
      while (months < 40) {
        var stNow = tg.status;
        var reachedProc = ev.stageLog.some(function(s){return s.stage==='procedure';});
        if (stNow !== origStatus && !reachedProc) statusChangedPreProcedure = true;
        if (stNow === 'investigate') {
          if (reachedProc && ev.flags.caseOpened && tg.caseBy==='npc_report') sawProcedureBeforeInvestigate = true;
          break;
        }
        if (U.isTerminal(ev.status)) break;
        window.__t.advMonthIso();
        months++;
      }
      var roleCounts={};
      U.ROLES10.forEach(function(r){ roleCounts[r.k]=(ev.roles[r.k]||[]).length; });
      var filledRoles=Object.keys(roleCounts).filter(function(k){return roleCounts[k]>0;}).length;
      var pbVals=Object.keys(ev.flags.participantBelief||{}).map(function(k){return ev.flags.participantBelief[k];});
      var uniqPb=pbVals.filter(function(v,i,a){return a.indexOf(v)===i;});
      var beliefsOk = pbVals.length>0 && uniqPb.every(function(v){return ['full','partial','lied','unaware'].indexOf(v)>=0;}) && uniqPb.indexOf('lied')>=0 && uniqPb.indexOf('unaware')>=0;
      // 信息边界：initial 时无 playerIntel，且不知内情者没获得 k_init/k_material/k_circle 对应真相（检查 unknown 仍是内部真相原文且不被直接暴露）
      var unknownStillHasInit = ev.unknown.some(function(u){return u.k==='k_init';}) || ev.flags.caseOpened; // 玩家不知发起者时 k_init 仍在 unknown（若结案前未公开则保留）
      var intelLeaks = ev.playerIntel.filter(function(it){return it.k==='k_init' || it.k==='k_material' || it.k==='k_circle';});
      var doc=Pl.evidenceGet(ev.flags.materialDocId);
      return {
        evOk: !!ev, initPlayerIntel:initPlayerIntel, unkLen:unkLen,
        statusChangedPreProcedure:statusChangedPreProcedure, sawProcedureBeforeInvestigate:sawProcedureBeforeInvestigate,
        caseOpened:ev.flags.caseOpened, stage:ev.stage, months:months,
        filledRoles:filledRoles, roleCounts:roleCounts, uniqPb:uniqPb, beliefsOk:beliefsOk,
        intelLeakCount:intelLeaks.length, hasDoc:!!doc, docTampered:doc&&doc.tampered, docVerifiedInit:(doc&&doc.verified===false)||doc
      };
    });
  })()`);
  rec("P7 栽赃完整因果链：未过 procedure 绝不直改 status，立案须 caseOpened+npc_report+监察渠道", p7.evOk && !p7.statusChangedPreProcedure && (p7.caseOpened ? p7.sawProcedureBeforeInvestigate : true), p7);
  rec("P8 10 类角色多类真实填充、参与者认知分 full/partial/lied/unaware 且有档案材料", p7.filledRoles >= 6 && p7.beliefsOk && p7.hasDoc, { filledRoles: p7.filledRoles, roleCounts: p7.roleCounts, uniqPb: p7.uniqPb });
  rec("P9 玩家对纯 NPC-NPC 阴谋不自动全知（初始 playerIntel=0，unknown 真相键不直接泄露进 playerIntel）", p7.initPlayerIntel === 0 && p7.unkLen >= 3 && p7.intelLeakCount === 0, { initPlayerIntel: p7.initPlayerIntel, unkLen: p7.unkLen, intelLeakCount: p7.intelLeakCount });

  // P10 结局多样性：多批多材料/多目标清正度推进至完结，至少 3 种不同结局 code，无统一强杀
  const p10 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, Pl=U.plots;
      window.__t.cleanupPlots();
      var scen=[
        {mt:'fabricated', pat:'quickStrike', prob:0.93},
        {mt:'realMalicious', pat:'fullFrame', prob:0.18},
        {mt:'exaggerated', pat:'backroomPush', prob:0.45},
        {mt:'selective', pat:'whisperWar', prob:0.82},
        {mt:'taintedSource', pat:'fullFrame', prob:0.90},
        {mt:'unfairProcedure', pat:'quickStrike', prob:0.35},
        {mt:'mistakePoliticized', pat:'whisperWar', prob:0.88},
        {mt:'fabricated', pat:'fullFrame', prob:0.80},
        {mt:'realMalicious', pat:'quickStrike', prob:0.25},
        {mt:'exaggerated', pat:'whisperWar', prob:0.75},
        {mt:'selective', pat:'fullFrame', prob:0.30},
        {mt:'taintedSource', pat:'backroomPush', prob:0.55}
      ];
      var results=[], allTerminal=true, totalDeaths=0, codes={};
      for (var batch=0; batch<scen.length; batch+=4) {
        var group=[];
        for (var j=batch; j<Math.min(batch+4, scen.length); j++) {
          var sc=scen[j];
          var pair=window.__t.pickNpcs(2); if(pair.length<2) break;
          var init=pair[0], tg=pair[1];
          tg.probity=sc.prob;
          var ev=Pl.startPlot(init, tg, {pattern:sc.pat, materialType:sc.mt, force:true, silent:true, maxMonths:40});
          group.push({ev:ev, tg:tg, probBefore:sc.prob});
        }
        var m=0;
        while(m<52) {
          var anyActive=group.some(function(g){return g.ev && g.ev.status==='active';});
          if(!anyActive) break;
          window.__t.advMonthIso();
          m++;
        }
        group.forEach(function(g){
          var ev=g.ev; if(!ev) return;
          var term=U.isTerminal(ev.status);
          if(!term) { allTerminal=false; U.plots.collapse(ev,'测试收尾'); }
          var code=(ev.result && ev.result.code) || 'none';
          codes[code]=(codes[code]||0)+1;
          if(code==='targetDied') totalDeaths++;
          results.push({code:code, mt:g.ev.flags.materialType, pat:g.ev.flags.pattern, status:ev.status, caseOpened:ev.flags.caseOpened, m:m});
        });
      }
      var uniq=Object.keys(codes);
      window.__t.cleanupPlots();
      return {total:results.length, allTerminal:allTerminal, uniqCodes:uniq, codes:codes, totalDeaths:totalDeaths, sample:results.slice(0,12), errCount:U.errors.length, errors:U.errors.slice(0,4)};
    });
  })()`);
  rec("P10 多桩不同材料/节奏/底子的阴谋推进至完结，结局至少 3 种且不固定成功/强杀", p10.total >= 8 && p10.allTerminal && p10.uniqCodes.length >= 3 && p10.totalDeaths < p10.total, p10);

  // P11 高猜忌低凝聚自动瓦解 + collapse 入口
  const p11 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, Pl=U.plots;
      var pair=window.__t.pickNpcs(4);
      var ev1=Pl.startPlot(pair[0], pair[1], {pattern:'fullFrame', materialType:'fabricated', force:true, silent:true});
      ev1.flags.distrust=97; ev1.flags.cohesion=5; ev1.flags.exitedMembers=[pair[2].id, pair[3].id];
      U.evMonthTick();
      var autoCollapsed = ev1.status==='resolved' && ev1.result && ev1.result.code==='collapsed';
      var ev2=Pl.startPlot(pair[2], pair[3], {pattern:'quickStrike', materialType:'exaggerated', force:true, silent:true});
      Pl.collapse(ev2.id, '上级及时叫停了这个小圈子动作');
      var manualCollapsed = ev2.status==='resolved' && ev2.result && ev2.result.code==='collapsed';
      return {autoCollapsed:autoCollapsed, manualCollapsed:manualCollapsed, code1:ev1.result&&ev1.result.code, code2:ev2.result&&ev2.result.code};
    });
  })()`);
  rec("P11 参与者高猜忌低凝聚自动提前瓦解（collapsed）与手动 collapse 入口", p11.autoCollapsed && p11.manualCollapsed, p11);

  // P12 反调查 10 行动：权限/察觉/证据约束、全部留痕
  const p12 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, Pl=U.plots;
      var pair=window.__t.pickNpcs(2), tg=pair[1], init=pair[0];
      var ev=Pl.startPlot(init, tg, {pattern:'fullFrame', materialType:'fabricated', force:true, silent:true});
      // 低察觉无证据反击必须拒绝
      ev.flags.suspicion=8; ev.flags.defense.evidence=0; ev.flags.defense.clarity=0;
      var perpRisk0=U.fin(init.risk,30), perpPR0=U.fin(init.plotRisk,0);
      var lowFight=Pl.runDefenseAct(tg, 'fightBack', ev);
      var lowRefuse = !lowFight.ok && U.fin(init.risk,30)===perpRisk0 && U.fin(init.plotRisk,0)===perpPR0;
      var lowReflect=Pl.runDefenseAct(tg, 'reflect', ev);
      // 高察觉充足证据后 10 项逐一执行
      ev.flags.suspicion=72; ev.flags.defense.evidence=50; ev.flags.defense.clarity=48;
      var acts=U.DEFENSE_ACTS.map(function(a){return a.k;});
      var results=[], h0=ev.history.length;
      acts.forEach(function(k){ var r=Pl.runDefenseAct(tg, k, ev); results.push({k:k, ok:r.ok, text:!!r.text}); });
      var f=ev.flags;
      var allReturned=results.every(function(r){return typeof r.ok==='boolean' && r.text;});
      var lastKeys=(f.defense.lastActs||[]).map(function(x){return x.k;});
      var covers10=acts.every(function(k){return lastKeys.indexOf(k)>=0;});
      var highFightOk = (f.defense.fight>=15) && (U.fin(init.risk,30)>perpRisk0 || U.fin(init.plotRisk,0)>perpPR0);
      var boundsOk = ['notice','evidence','support','clarity','fight'].every(function(k){var v=f.defense[k]; return v>=0 && v<=100;}) && f.suspicion>=0 && f.suspicion<=100;
      window.__t.cleanupPlots();
      return {actCount:acts.length, lowRefuse:lowRefuse, lowReflectRejected:!lowReflect.ok, allReturned:allReturned, covers10:covers10, lastLen:(f.defense.lastActs||[]).length, histDelta:ev.history.length-h0, highFightOk:highFightOk, boundsOk:boundsOk};
    });
  })()`);
  rec("P12 反调查 10 种行动齐全、逐个执行留 lastActs/history 痕迹，低察觉反击/无据反映被拒", p12.actCount === 10 && p12.lowRefuse && p12.allReturned && p12.covers10 && p12.lastLen >= 10 && p12.histDelta >= 10 && p12.highFightOk && p12.boundsOk, p12);

  // P13 npc_report 裁决三走向（removed 系 / admonish / clean）+ 全局 investigateTick 不误扣玩家 peers/audit
  const p13 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, Pl=U.plots;
      var tgs=window.__t.pickNpcs(3);
      function makeCase(tg, spec) {
        var init=window.__t.pickNpcs(1)[0];
        var ev=Pl.startPlot(init, tg, {pattern:'quickStrike', initialStage:'material', materialType:spec.mt, force:true, silent:true});
        if (ev.stage!=='material') { U.evStage(ev,'material'); }
        // 确保材料档案存在
        var doc=Pl.evidenceCreate({label:'测试案卷材料', materialType:spec.mt, cred:spec.cred, verified:spec.verified||false, accessMin:45, originEv:ev.id});
        ev.flags.materialDocId=doc.id;
        ev.secret.truthScore=spec.truth;
        ev.flags.defense.clarity=spec.clarity; ev.flags.defense.evidence=spec.ev; ev.flags.defense.support=0;
        ev.flags.caseOpened=true;
        U.evStage(ev,'investigating');
        tg.status='investigate'; tg.caseBy='npc_report'; tg.caseEvId=ev.id; tg.caseUntil=U.ym();
        return {tg:tg, ev:ev, doc:doc};
      }
      var c1=makeCase(tgs[0], {mt:'realMalicious', truth:95, cred:90, verified:'verified', clarity:0, ev:0});
      var c2=makeCase(tgs[1], {mt:'selective', truth:86, cred:50, clarity:10, ev:10});
      var c3=makeCase(tgs[2], {mt:'fabricated', truth:10, cred:30, verified:'disproved', clarity:40, ev:30});
      var peers0=G.stats.peers, audit0=G.hidden.audit;
      investigateTick(); // 调全局原函数，靠 before 钩子结算 npc_report
      var peersUnchanged=(G.stats.peers===peers0 && G.hidden.audit===audit0);
      var r1=c1.ev.flags.caseVerdict, r2=c2.ev.flags.caseVerdict, r3=c3.ev.flags.caseVerdict;
      var c1Out = r1 && r1.outcome==='removed' && ['removed','transfer','retire'].indexOf(c1.tg.status)>=0 && c1.tg.caseBy===null;
      var c2Out = r2 && r2.outcome==='admonish' && c2.tg.status==='active' && c2.tg.caseBy===null;
      var c3Out = r3 && r3.outcome==='clean' && c3.tg.status==='active' && c3.doc.verified==='disproved' && r3.proceduralFlaw===true;
      var c1PwZero = (function(){var pw=U.power.powerOf(c1.tg); return !pw.active && Object.keys(pw.formal).every(function(k){return pw.formal[k]===0;});})();
      // 再推进 2 个月，三桩事件在 fallout 后正常终局且不倒退回 pressure
      window.__t.advMonthIso(); window.__t.advMonthIso();
      var finOk = [c1,c2,c3].every(function(c){ return U.isTerminal(c.ev.status) && c.ev.stage==='closed' && !!c.ev.result && c.ev.result.code!=='none'; });
      var codes=[c1,c2,c3].map(function(c){return c.ev.result && c.ev.result.code;});
      window.__t.cleanupPlots();
      return {peersUnchanged:peersUnchanged, c1Out:c1Out, c2Out:c2Out, c3Out:c3Out, c1PwZero:c1PwZero, finOk:finOk, codes:codes, sub:[r1&&r1.substantiation, r2&&r2.substantiation, r3&&r3.substantiation], st1:c1.tg.status};
    });
  })()`);
  rec("P13 npc_report 裁决三分支（查实去职/诫勉留任/查无实据含反查标记）且撤职后正式权限归零", p13.c1Out && p13.c2Out && p13.c3Out && p13.c1PwZero, p13);
  rec("P14 调全局 investigateTick() 前置结算 npc_report 不误扣玩家 peers/audit，结案收尾正常终局", p13.peersUnchanged && p13.finOk, p13);

  // P15 BUG-14：hxPlotResolve frame 不再直写 investigate，交接 UD 事件；旧 margin 原逻辑保留
  const p15 = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud;
      window.__t.cleanupPlots();
      var pair=window.__t.pickNpcs(4);
      var by=pair[0], tg=pair[1], tg2=pair[2];
      tg.probity=0.2; // 旧逻辑必触发 status='investigate'
      var st0=tg.status, pr0=tg.plotRisk||0;
      var s={id:'S_FRAME_T1', key:'frame', target:tg.id, status:'running', stage:2, retarget:0};
      var out=[];
      hxPlotResolve(s, by, tg, out);
      var ev=s.udEvId ? U.evGet(s.udEvId) : null;
      var notDirectInvestigate = (tg.status===st0 && tg.status!=='investigate' && (tg.plotRisk||0)===pr0);
      var handoff = !!(ev && ev.kind==='plot' && (ev.status==='active'||U.isTerminal(ev.status))) && s.status==='rest' && s.retarget===99;
      var rumorSoft = out.some(function(o){ return o && o.text && o.text.indexOf('收拢')>=0 && o.text.indexOf('说不准')>=0; });
      // margin 原分支保持
      var s2={id:'S_MARGIN_T1', key:'margin', target:tg2.id, status:'running', retarget:0};
      var out2=[]; var prBefore=tg2.plotRisk||0;
      hxPlotResolve(s2, by, tg2, out2);
      var marginOrig = !s2.udEvId && (tg2.plotRisk||0)===prBefore+4 && out2.length>=1 && U.relHistoryOf(tg2.id).some(function(x){return x.type==='npcPlot:margin';});
      window.__t.cleanupPlots();
      return {notDirectInvestigate:notDirectInvestigate, handoff:handoff, rumorSoft:rumorSoft, marginOrig:marginOrig, sStatus:s.status, tgStatus:tg.status};
    });
  })()`);
  rec("P15 BUG-14 修复：旧 frame 不再直写 investigate 而交接 UD 因果链，旧 margin 原逻辑与关系史正常", p15.notDirectInvestigate && p15.handoff && p15.rumorSoft && p15.marginOrig, p15);

  // P16 认知账、举报受理约束、knower 角色月结补齐与 24 个月真实 advanceMonth 自主博弈
  const p16a = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, Pl=U.plots;
      var pair=window.__t.pickNpcs(3), a=pair[0], b=pair[1], c=pair[2];
      var bel0=U.beliefOf(a.id, b.id);
      var pb0=bel0.probityBelief, is0=bel0.issueRumor;
      U.learnAbout(a.id, b.id, {probity:0.15, issueStrength:85, source:'正式核查'}, 0.8);
      var bel1=U.beliefOf(a.id, b.id);
      var learnOk = bel1.probityBelief < pb0 && bel1.issueRumor > is0 && bel1.source==='正式核查';
      // 低证据举报是权利但不自动立案
      b.probity=0.95;
      var repLow=Pl.fileReport(c, b, {evidenceStrength:2, materialType:'fabricated'});
      var lowReportOk = repLow && repLow.accepted===false && typeof repLow.summary==='string' && repLow.evidenceId && b.status==='active';
      // 玩家具名举报接口不因 personObj(G) 而丢 id / 报错
      var repPc=Pl.fileReport('pc', b, {evidenceStrength:2, materialType:'fabricated'});
      var pcReportOk = repPc && typeof repPc.accepted==='boolean' && G.hxStrife.events[repPc.evId] && G.hxStrife.events[repPc.evId].playerRelated===true && G.hxStrife.events[repPc.evId].roles.proposer[0]==='pc';
      window.__t.cleanupPlots();
      // knower 角色月结钩子
      var d=window.__t.pickNpcs(2), evK=Pl.startPlot(d[0], d[1], {pattern:'fullFrame', initialStage:'material', materialType:'selective', force:true, silent:true});
      G.month++; if(G.month>12){G.month=1;G.year++;}
      U.tickMonth(); // 触发 onMonth（含 knower 种子）与月结
      var knowerOk = (evK.roles.knower||[]).length>=1;
      window.__t.cleanupPlots();
      return {learnOk:learnOk, lowReportOk:!!lowReportOk, pcReportOk:!!pcReportOk, knowerOk:knowerOk, Uerr:U.errors.slice(0,4)};
    });
  })()`);
  rec("P16 认知账按信息更新（非直读隐藏值）、低证据举报不自动立案、玩家举报正常归属与 knower 角色补齐", p16a.learnOk && p16a.lowReportOk && p16a.pcReportOk && p16a.knowerOk, p16a);

  const p16b = await page.eval(`(function(){
    return window.__t.errWrap(function(){
      var U=HX.ud, S=U.ensure();
      var monthsRun=0;
      for (var i=0;i<24;i++) {
        try { advanceMonth(); } catch (e) { return {__ex:'advanceMonth@'+i+': '+(e.stack||e.message), monthsRun:monthsRun}; }
        G.queue=[]; if (G.screen && G.screen!=='main') G.screen=null;
        monthsRun++;
        if (G.ended) break;
      }
      var actTypes=Object.keys(S.actCounts||{});
      var npcRelCount=Object.keys(S.npcRel||{}).length;
      var ser=JSON.stringify(G.hxStrife);
      var savePackHas=SAVE_PACK_FIELDS.indexOf('hxStrife')>=0;
      return {
        monthsRun:monthsRun, ended:!!G.ended, actLogLen:(S.npcActLog||[]).length,
        actTypesCount:actTypes.length, actTypes:actTypes, wonTotal:Object.keys(S.actWon||{}).reduce(function(a,k){return a+S.actWon[k];},0),
        npcRelCount:npcRelCount, serLen:ser.length, savePackHas:savePackHas,
        errCount:U.errors.length, errors:U.errors.slice(0,5)
      };
    });
  })()`);
  rec("P17 24 个月真实 advanceMonth 后 NPC 自主博弈持续发生（多类行为与成败区分）、关系网演化、数据有界可序列化且零内部异常",
    !p16b.__ex && p16b.monthsRun >= 20 && p16b.actLogLen > 15 && p16b.actTypesCount >= 5 && p16b.npcRelCount > 0 && p16b.serLen < 3500000 && p16b.savePackHas && p16b.errCount === 0, p16b);

  const pageErrs = (page.errors || []).slice(0, 10);
  rec("P18 真实浏览器页面零运行时/控制台异常", pageErrs.length === 0, { pageErrors: pageErrs });

  writeFileSync(OUT + "/ud_politics.json", JSON.stringify({ pass: res.filter(Boolean).length, total: res.length, detail }, null, 2), "utf8");
  console.log("SUMMARY probe-ud-politics " + res.filter(Boolean).length + "/" + res.length);
}
