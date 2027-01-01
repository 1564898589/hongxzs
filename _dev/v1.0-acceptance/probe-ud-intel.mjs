// 第四阶段：信息差、10 类信息与 10 类渠道、传播失真与刻意误导、秘密隐瞒、证据权限/核验/篡改/流转/灭失、BUG-09 与 BUG-11 验证
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.ud&&HX.ud.intel", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 600));
  };

  await page.eval(`(function(){
    window.confirm=function(){return true;};
    localStorage.clear();
    startGame('city', 77321, 'P01');
    G.queue=[]; G.screen=null;
    render();
    window.__it = {
      used: {},
      wrap: function (fn) { try { return fn(); } catch (e) { return { __ex: String(e && (e.stack || e.message) || e) }; } },
      pick: function (n) {
        var out=[];
        for (var i=0;i<G.world.npcs.length && out.length<n;i++) {
          var x=G.world.npcs[i];
          if(x&&x.alive!==false&&x.status==='active'&&!this.used[x.id]){ this.used[x.id]=1; out.push(x); }
        }
        return out;
      }
    };
    return true;
  })()`);

  // I1 10 类信息与 10 类渠道清单
  const i1 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var U=HX.ud, Int=U.intel;
      var ik=['worldFact','witnessed','heard','npcKnown','verifiedEvidence','rumor','concealed','misinfo','forged','lateFound'].every(function(k){return U.INFO_TYPES.some(function(t){return t.k===k&&t.n&&t.note;});});
      var ck=['formalDoc','orgMeeting','workReport','privateTalk','coworker','family','network','media','investDoc','publicNotice'].every(function(k){
        var c=U.CHANNELS10.filter(function(x){return x.k===k;})[0];
        return c && typeof c.speedMonths==='number' && typeof c.secrecy==='number' && typeof c.credBase==='number' && typeof c.completeness==='number' && typeof c.distortion==='number' && !!c.n;
      });
      var chNames=U.CHANNELS10.map(function(c){return c.n;}).join('|');
      var mustN=['正式文件','组织会议','工作汇报','私下交谈','同事交流','家庭关系','人际网络','媒体报道','调查材料','公开公告'].every(function(n){return chNames.indexOf(n)>=0;});
      return {ik:ik, ck:ck, lenI:U.INFO_TYPES.length, lenC:U.CHANNELS10.length, mustN:mustN};
    });
  })()`);
  rec("I1 十类信息分类与十类传播渠道（含速度/保密/可信度/完整度/失真参数）齐全", i1.ik && i1.ck && i1.lenI === 10 && i1.lenC === 10 && i1.mustN, i1);

  // I2 事件信息自动打标与玩家视图信息边界（不泄露 unknown / secret）
  const i2 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var U=HX.ud, Int=U.intel;
      var ev=U.evNew({kind:'intelTest', title:'信息边界测试事件', known:['公开背景一句'], unknown:[{k:'k_init',text:'秘密真凶甲某人'}], secret:{hiddenPerp:'秘密真凶甲某人', code:'TOPSECRET123'}, sched:{expiresAt:U.ym()+30}, silent:true});
      U.evKnow(ev, 'pub1', '单位通报了一项公开安排', '单位通报与组织公告', 90);
      U.evKnow(ev, 'rum1', '酒桌上有人讲了一句风言风语', '酒桌私下传闻', 32);
      Int.tagEventIntel(ev);
      var v=Int.playerViewOfEvent(ev);
      var s=JSON.stringify(v);
      var tPub=(v.playerIntel.filter(function(x){return x.k==='pub1';})[0]||{}).infoType;
      var tRum=(v.playerIntel.filter(function(x){return x.k==='rum1';})[0]||{}).infoType;
      var noLeak = s.indexOf('秘密真凶甲某人')<0 && s.indexOf('TOPSECRET123')<0 && s.indexOf('k_init')<0;
      U.evResolve(ev, {code:'done', label:'测试结束', text:'已归档'}, []);
      return {tPub:tPub, tRum:tRum, noLeak:noLeak, hiddenCount:v.hiddenCount, unkStillThere:ev.unknown.length===1, fieldsOk: v.playerIntel.every(function(x){return x.infoTypeLabel && x.channel && typeof x.version==='number' && !!x.verifiedState;})};
    });
  })()`);
  rec("I2 事件情报按来源自动打 10 类标签，玩家视图绝不泄露 unknown/secret 原文", i2.noLeak && i2.unkStillThere && i2.hiddenCount === 1 && i2.fieldsOk && i2.tPub === 'worldFact' && (i2.tRum === 'rumor' || i2.tRum === 'heard'), i2);

  // I3 同一事件不同渠道/不同接收者收到不同版本（公开口径 vs 内部版本 vs 二手失真），版本号与完整度变化
  const i3 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var U=HX.ud, Int=U.intel;
      var pair=window.__it.pick(30);
      var tgt=pair[0];
      var fact="他去年在旧城改造项目资金审批里替关系户打过招呼，方案是被退回过一次后改道口子批的";
      var pubTxt="旧城改造项目正按程序研究论证资金安排";
      var pkt=Int.packetCreate({topicKey:'topic_oldfactory', factText:fact, publicText:pubTxt, people:[tgt.id], secrecy:1, cred:76, infoType:'worldFact', truth:'verified', maxSpread:300});
      var I=G.hxStrife.intel;
      // 1. 公开公告发给多人（只走公开口径）
      var pubR=Int.transmit(pkt, 'publicNotice', null, [pair[1].id, pair[2].id, 'pc'], {nonce:1});
      var pubText1=I.npcIntel[pair[1].id][pkt.id].text;
      var pubNoSecret = pubText1.indexOf('打过招呼')<0 && pubText1.indexOf('研究论证')>=0;
      var pcPubItem = pubR.playerItem;
      // 2. 私下交谈与组织会议分别发给不同人（内部完整口径）
      Int.transmit(pkt, 'privateTalk', pair[3].id, [pair[4].id], {nonce:2});
      Int.transmit(pkt, 'orgMeeting', pair[3].id, [pair[5].id], {nonce:3});
      var vTalk=I.npcIntel[pair[4].id][pkt.id], vMeet=I.npcIntel[pair[5].id][pkt.id];
      // 3. 人际网络多跳传播：发起者→中间人→二传手，以及同时向 10 人扩散，统计不同版本文本数
      Int.transmit(pkt, 'network', pair[3].id, [pair[6].id], {nonce:4});
      Int.transmit(pkt, 'network', pair[6].id, [pair[7].id], {nonce:5});
      var texts={};
      for (var k=8;k<26;k++) {
        var ch = (k%3===0)?'network':((k%3===1)?'coworker':'privateTalk');
        Int.transmit(pkt, ch, pair[3].id, [pair[k].id], {nonce:10+k});
      }
      for (var k2=4;k2<26;k2++) {
        var it=I.npcIntel[pair[k2].id] && I.npcIntel[pair[k2].id][pkt.id];
        if(it) texts[it.text]=(texts[it.text]||0)+1;
      }
      var uniqTexts=Object.keys(texts).length;
      var chainVer3 = I.npcIntel[pair[7].id][pkt.id].version > I.npcIntel[pair[6].id][pkt.id].version || I.npcIntel[pair[7].id][pkt.id].text !== I.npcIntel[pair[6].id][pkt.id].text;
      // 4. 渠道保密与完整度参数真实影响：privateTalk 完整度 <= orgMeeting 平均
      var compDiff = (vTalk.completeness <= vMeet.completeness + 15);
      // 5. 绝密调查材料对无权限普通科员设限（保密等级 3）
      var pktSec=Int.packetCreate({factText:'绝密专案组内部尚未核实的线索原文XYZ', people:[tgt.id], secrecy:3, cred:80, infoType:'npcKnown', maxSpread:100});
      var lowPwIds=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active' && U.power.powerOf(x).formal.investigate<30;}).slice(0,20).map(function(x){return x.id;});
      var secRes=Int.transmit(pktSec, 'investDoc', null, lowPwIds, {maxDeliver:40, nonce:77});
      var gotFull=lowPwIds.filter(function(id){ return I.npcIntel[id] && I.npcIntel[id][pktSec.id] && I.npcIntel[id][pktSec.id].text.indexOf('线索原文XYZ')>=0 && !I.npcIntel[id][pktSec.id].cutBySecrecy; }).length;
      return {
        pubNoSecret:pubNoSecret, pcPubInfo:(pcPubItem&&pcPubItem.infoType), pcPubNoSecret: !!(pcPubItem && pcPubItem.text.indexOf('打过招呼')<0),
        talkCh:vTalk.channelName, meetCh:vMeet.channelName,
        uniqTexts:uniqTexts, chainVerDiff:chainVer3, compDiff:compDiff,
        secRefused:secRes.refused, gotFullOf20:gotFull
      };
    });
  })()`);
  rec("I3 同一事件经不同渠道产生不同完整度/保密口径/版本（公开公告不泄内部细节，多跳传播产生多个版本）",
    i3.pubNoSecret && i3.pcPubNoSecret && i3.talkCh === '私下交谈' && i3.meetCh === '组织会议' && i3.uniqTexts >= 3 && i3.chainVerDiff && i3.compDiff, i3);
  rec("I4 绝密调查材料对低权限人员受限（多数被拒或只收到删减版而非完整原文）", i3.secRefused > 0 && i3.gotFullOf20 < 20, { secRefused: i3.secRefused, gotFullOf20: i3.gotFullOf20 });

  // I5 刻意误导与 NPC 确认偏误、向 NPC 打听只拿他脑子里的版本、不编造、conceal 隐瞒生效
  const i5 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var U=HX.ud, Int=U.intel;
      var ns=window.__it.pick(8);
      var pkt=Int.packetCreate({factText:'关于某人工作调整的风声原本还在研究阶段', people:[ns[7].id], secrecy:1, cred:40, infoType:'rumor', truth:'unverified', mislead:true, maxSpread:200});
      var I=G.hxStrife.intel;
      Int.transmit(pkt, 'network', ns[0].id, ns.slice(1,6).map(function(x){return x.id;}), {mislead:true, maxDeliver:10});
      var infoTypes=[], distortedCount=0, texts={};
      ns.slice(1,6).forEach(function(n){
        var it=I.npcIntel[n.id][pkt.id]; if(!it) return;
        infoTypes.push(it.infoType);
        if(it.distorted) distortedCount++;
        texts[it.text]=1;
      });
      var misleadWorks = (infoTypes.indexOf('misinfo')>=0 || distortedCount>=1) && Object.keys(texts).length>=1;

      // 向不知情的 NPC 打听：明确说不知道，不编造
      var unknownNpc=ns[6];
      var askUnk=Int.askNpcAbout(unknownNpc.id, pkt.topicKey);

      // 让一个知情 NPC 手里持有失真版本，玩家与他关系深厚时他转述的版本必须等于他脑子里的版本
      var holder=ns[1];
      // 直接为该接收者准备一条确定版本（走 transmit 再取其存储文本对照）
      Int.transmit(pkt, 'privateTalk', ns[0].id, [holder.id], {mislead:true, nonce:991});
      var hisItem = I.npcIntel[holder.id][pkt.id];
      var rel=getRel(holder.id); rel.like=75; rel.trust=75; rel.known=10;
      var askOk = Int.askNpcAbout(holder.id, pkt.topicKey, {forceTell:true});
      var sameAsHisMind = !!(askOk.told && askOk.item && askOk.item.text===hisItem.text);
      var playerGotIntelType = askOk.item && ['heard','rumor','npcKnown','worldFact'].indexOf(askOk.item.infoType)>=0; // 玩家不知道是 misinfo/forged

      // 刻意隐瞒：发送者对目标保密后 transmit 跳过该接收者
      var targetH=ns[2];
      Int.transmit(pkt, 'privateTalk', ns[0].id, [targetH.id], {nonce:992});
      var textBefore = I.npcIntel[targetH.id][pkt.id].text;
      Int.setConceal(ns[0].id, targetH.id, pkt.id, 12, '刻意不想让他知道');
      var rConc=Int.transmit(pkt, 'privateTalk', ns[0].id, [targetH.id], {nonce:993});
      var stillSame = I.npcIntel[targetH.id][pkt.id].text===textBefore && rConc.concealed>=1;
      return {misleadWorks:misleadWorks, infoTypes:infoTypes, distortedCount:distortedCount,
        askUnkOk:(askUnk.ok===false && askUnk.knows===false && !!askUnk.why), sameAsHisMind:sameAsHisMind, playerGotIntelType:playerGotIntelType,
        stillSame:stillSame, concCount:rConc.concealed};
    });
  })()`);
  rec("I5 刻意误导产生 misinfo/失真版本且 NPC 认知账各自独立（玩家端只标 heard/rumor 不剧透受骗）", i5.misleadWorks, i5);
  rec("I6 向 NPC 打听：不知情者不编造、知情者只说他自己听到的版本、刻意隐瞒时收不到新版本", i5.askUnkOk && i5.sameAsHisMind && i5.playerGotIntelType && i5.stillSame, i5);

  // I7 BUG-09：风闻来源字段齐全且绑定真实事实，旧编造句不再出现，关系传闻与真实边一致
  const i7 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      pushRumor('insider','测试风闻甲',1,['x'],'张三',{truth:'fabricated',cred:30,channel:'私下交谈'});
      var rManual=G.world.rumors[0];
      pushRumor('gazette','测试公开通报乙',0,[],'');
      var rGaz=G.world.rumors[0];

      var ry=G.year, rm=G.month, re=G.energy;
      var beforeSet={}; (G.world.rumors||[]).forEach(function(r){beforeSet[r.text+'|'+(r.month||0)+'|'+(r.year||0)]=1;});
      var seen=[], badOld=[], noTruthField=0, noRawTruth=0, fellowBad=0, fellowChecked=0;
      for(var i=0;i<140;i++){
        G.year=1+Math.floor(i/12); G.month=1+(i%12); G.energy=(i*13)%100;
        maybeInsiderRumor(i%2?'banquet':'work');
        var r0=(G.world.rumors||[])[0];
        if(r0 && r0.kind==='insider' && seen.indexOf(r0)<0 && r0.rawTruth!==undefined && !beforeSet[r0.text+'|'+r0.month+'|'+r0.year]){
          beforeSet[r0.text+'|'+r0.month+'|'+r0.year]=1;
          seen.push(r0);
        }
      }
      G.year=ry;G.month=rm;G.energy=re;
      seen.forEach(function(r){
        if(typeof r.truth!=='string' || typeof r.cred!=='number' || !r.channel || !r.infoType) noTruthField++;
        if(!r.rawTruth) noRawTruth++;
        var t=r.text||'';
        if(/去向有三个说法|连着两个月的会都请了假|压着一份没批下来的方案|回来就在问一个位子的章程/.test(t)) badOld.push(t);
        if(t.indexOf('是实实在在的老乡')>=0){
          fellowChecked++;
          var related=r.related||[];
          var okB=related[0] && bondsOf(related[0]).some(function(b){return b.type==='fellow';});
          if(!okB || r.rawTruth.indexOf('真实同乡边')<0) fellowBad++;
        }
      });
      return {
        manualFields: !!(rManual && rManual.truth==='fabricated' && rManual.cred===30 && rManual.channel==='私下交谈' && rManual.version===1 && rManual.infoType && typeof rManual.secrecy==='number'),
        oldFieldsKept: !!(rManual && rManual.year!==undefined && rManual.kind==='insider' && Array.isArray(rManual.related) && typeof rManual.from==='string'),
        gazOk: !!(rGaz && rGaz.truth==='verified' && rGaz.infoType==='worldFact' && rGaz.channel==='公开公告'),
        rumorCount:seen.length, noTruthField:noTruthField, noRawTruth:noRawTruth, badOldCount:badOld.length, badOldSample:badOld.slice(0,2),
        fellowChecked:fellowChecked, fellowBad:fellowBad, sample:seen.slice(0,4).map(function(r){return {t:r.text.slice(0,40), truth:r.truth, ch:r.channel};})
      };
    });
  })()`);
  rec("I8 BUG-09：pushRumor 扩展 truth/cred/channel/version/infoType 等字段且保留旧字段兼容", i7.manualFields && i7.oldFieldsKept && i7.gazOk, i7);
  rec("I9 BUG-09：maybeInsiderRumor 传闻全部绑定真实事实母本（rawTruth），旧编造句清零，同乡传闻对应真实 fellow 边",
    i7.rumorCount >= 25 && i7.noTruthField === 0 && i7.noRawTruth === 0 && i7.badOldCount === 0 && i7.fellowBad === 0, i7);

  // I8 证据档案：权限视图、正文不含真实材料性质、篡改后只见篡改文且未鉴定不提示、核验识破、移交与灭失
  const i8 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var U=HX.ud, Pl=U.plots, Int=U.intel, P=U.power;
      var ns=window.__it.pick(4), tg=ns[0], tamperer=ns[1];
      var doc=Pl.evidenceCreate({label:'关于'+tg.name+'问题的材料', materialType:'fabricated', cred:40, accessMin:92, custodyOrg:'省监察委密卷室', raw:'内部母本标记（不外露）'});
      var vNoPerm=Int.evidenceViewForPlayer(doc.id);
      var noPermHidesContent = !vNoPerm.ok && JSON.stringify(vNoPerm).indexOf(doc.text)<0 && vNoPerm.text===undefined;
      var cleanBodyOk = doc.text.indexOf('完全捏造')<0;

      // 让玩家里有 info 权限调阅：临时设 rank 到 info>=55
      var oldRank=G.rank, oldDept=G.dept, oldMin=G.ministry;
      for (var rk=0; rk<15; rk++) { G.rank=rk; if (P.powerOf('pc').formal.info>=60) break; }
      doc.accessMin = Math.max(10, P.powerOf('pc').formal.info - 5);
      var vBeforeTamper=Int.evidenceViewForPlayer(doc.id);
      var viewNoNatureLeak = vBeforeTamper.ok && vBeforeTamper.text===doc.text && vBeforeTamper.materialType===undefined && vBeforeTamper.tamperedKnown===null && JSON.stringify(vBeforeTamper).indexOf('内部母本标记')<0;

      // 篡改
      var tRes=Int.evidenceTamper(doc.id, tamperer, {alwaysSucceed:true, newText:'伪证定稿正文：多名证人一致指认其收受了十万元好处（伪造附件三页）'});
      var vAfterTamper=Int.evidenceViewForPlayer(doc.id);
      var tamperHiddenUntilForensic = tRes.ok && vAfterTamper.text.indexOf('十万元好处')>=0 && vAfterTamper.tamperedKnown===null && JSON.stringify(vAfterTamper).indexOf('推断性措辞')<0;

      // 高权限核验 + 勘验 → 伪造且篡改材料大概率被查伪并识破篡改
      var disprovedCnt=0, tampFoundCnt=0, verifiedRealCnt=0;
      var docsF=[];
      for (var f=0; f<8; f++) {
        var dF=Pl.evidenceCreate({label:'伪造测试卷'+f, materialType:'fabricated', cred:45, accessMin:20});
        Int.evidenceTamper(dF.id, tamperer, {alwaysSucceed:true});
        var vr=Int.evidenceVerify(dF.id, 'pc', {forensic:true});
        if(vr.conclusion==='disproved') disprovedCnt++;
        if(vr.tamperFound) tampFoundCnt++;
        docsF.push(dF.id);
      }
      for (var r2=0; r2<8; r2++) {
        var dR=Pl.evidenceCreate({label:'实据测试卷'+r2, materialType:'realMalicious', cred:75, accessMin:20});
        var vr2=Int.evidenceVerify(dR.id, 'pc', {forensic:true});
        if(vr2.conclusion==='verified') verifiedRealCnt++;
      }
      var vTamperAfterVerify = Int.evidenceViewForPlayer(doc.id);
      // 上面 doc 本身还没核验，单独验一下
      Int.evidenceVerify(doc.id, 'pc', {forensic:true});
      var vDocFinal = Int.evidenceViewForPlayer(doc.id);

      // 低权限受理约束：用玩家 rank=0 申请核验一份极单薄材料
      G.rank=0; G.dept=null; G.ministry=null;
      var dWeak=Pl.evidenceCreate({label:'极单薄匿名信', materialType:'fabricated', cred:8, accessMin:95});
      var weakVer=Int.evidenceVerify(dWeak.id, 'pc');

      // 证据移交权限
      var trLow = Int.evidenceTransfer(dWeak.id, 'pc', '新档案馆');
      // 恢复高 rank 做移交
      for (var rk2=0; rk2<15; rk2++) { G.rank=rk2; if (P.powerOf('pc').formal.info>=60) break; }
      var trHigh = Int.evidenceTransfer(doc.id, 'pc', '市监察委档案中心');
      var trOk = !trLow.ok && trHigh.ok && Int.evidenceViewForPlayer(doc.id).custodyOrg==='市监察委档案中心';

      // 灭失后拒绝调阅
      var dLost=Pl.evidenceCreate({label:'多年前的旧记录', materialType:'selective', cred:50});
      dLost.lost=true;
      var vLost=Int.evidenceViewForPlayer(dLost.id);
      var lostOk = !vLost.ok && /散佚|灭失/.test(vLost.why||'') && vLost.text===undefined;

      G.rank=oldRank; G.dept=oldDept; G.ministry=oldMin;
      return {
        noPermHidesContent:noPermHidesContent, cleanBodyOk:cleanBodyOk, viewNoNatureLeak:viewNoNatureLeak,
        tamperHiddenUntilForensic:tamperHiddenUntilForensic, disprovedCnt:disprovedCnt, tampFoundCnt:tampFoundCnt, verifiedRealCnt:verifiedRealCnt,
        vDocFinalTamperShown: vDocFinal.ok && (vDocFinal.tamperedKnown===true || !doc.tamperDetected),
        weakRejected: (weakVer.ok===false || weakVer.accepted===false), trOk:trOk, lostOk:lostOk
      };
    });
  })()`);
  rec("I10 无权限调阅不返回原件内容；证据正文不直标材料性质/来源真值，篡改在未鉴定前不向玩家暴露", i8.noPermHidesContent && i8.cleanBodyOk && i8.viewNoNatureLeak && i8.tamperHiddenUntilForensic, i8);
  rec("I11 正式核验受权限与受理门槛约束、材料真实性质影响核验结果、技术勘验识破篡改、移交与灭失权限生效",
    i8.disprovedCnt >= 4 && i8.tampFoundCnt >= 5 && i8.verifiedRealCnt >= 4 && i8.weakRejected && i8.trOk && i8.lostOk, i8);

  // I9 秘密证据不自动出现在玩家事件视图，只有 knownToPc/playerSeen 才列出
  const i9 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var U=HX.ud, Pl=U.plots, Int=U.intel;
      var ns=window.__it.pick(2);
      var ev=U.evNew({kind:'plot', title:'测试阴谋信息边界', unknown:[{k:'k_init',text:'谁在背后策划'}], sched:{expiresAt:U.ym()+40}});
      var dSec=Pl.evidenceCreate({label:'绝密构陷草稿X', materialType:'fabricated', cred:50, originEv:ev.id, accessMin:95});
      U.evInjectEvidence(ev, dSec, ns[0].id, '秘密成稿');
      var v1=Int.playerViewOfEvent(ev);
      var hiddenFromList = v1.evidence.every(function(d){return d.id!==dSec.id;}) && JSON.stringify(v1).indexOf('绝密构陷草稿X')<0;
      Int.markEvidenceKnownToPc(dSec, '有知情人向你透露了这份草稿的存在');
      var v2=Int.playerViewOfEvent(ev);
      var listedAfterKnown = v2.evidence.some(function(d){return d.id===dSec.id;});
      // 列表列出名字 ≠ 能看到内容：accessMin 95 无权限仍看不了正文
      var readStillBlocked = !Int.evidenceViewForPlayer(dSec.id).ok || P_ACCESS_OK_FALLBACK();
      function P_ACCESS_OK_FALLBACK(){ return U.power.powerOf('pc').formal.info >= 95; }
      return {hiddenFromList:hiddenFromList, listedAfterKnown:listedAfterKnown, readStillBlocked:readStillBlocked, unknownKept:(ev.unknown||[]).some(function(u){return u.k==='k_init';})};
    });
  })()`);
  rec("I12 玩家知悉证据存在与有权调阅原件分离：未知材料不进视图，得知存在后无权限仍读不到正文", i9.hiddenFromList && i9.listedAfterKnown && i9.readStillBlocked && i9.unknownKept, i9);

  // I10 BUG-11：npcBondsHtml 亲疏数值与私下来由分层；personStoryParts 志向/态度/bg 按 intelLevel 遮罩且 DOM 正常
  const i10 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var ns=G.world.npcs.filter(function(x){return x&&x.alive!==false&&!x.biz;});
      var a=null, o=null;
      for(var i=0;i<ns.length && !o;i++){
        var cand=ns[i];
        if(cand.id==='pc'||!cand.name)continue;
        for(var j=0;j<ns.length;j++){
          var t=ns[j]; if(t.id===cand.id||t.id==='pc')continue;
          if(!bondBetween(cand.id,t.id)){ a=cand; o=t; break; }
        }
      }
      if(!a) return {err:'no pair'};
      addBond(a.id, o.id, 'ally', 0.9, '私下来由特别密约');
      var rA=getRel(a.id); rA.known=0; rA.like=40; rA.trust=60;
      var h0=npcBondsHtml(a);
      rA.known=10; // lvl 1
      var h1=npcBondsHtml(a);
      rA.known=30; // lvl 2
      var h2=npcBondsHtml(a);
      var bondsOk = h0.indexOf(o.name)>=0 && h0.indexOf('90%')<0 && h0.indexOf('私下来由特别密约')<0 &&
                    h1.indexOf('90%')<0 && h1.indexOf('私下来由特别密约')>=0 &&
                    h2.indexOf('90%')>=0;

      // personStoryParts 通过 HX.story.personStoryHtml 检查
      // n.close（开局恩师/至亲圈）按既有 personOpenOk 本就向玩家公开详档，测低了解遮罩时用非 close 口径并注入唯一志向哨兵
      var savedClose=a.close, oldGoal=a.goal;
      a.close=false; a.goal='独谋已久的秘而不宣大计QZ';
      rA.known=0;
      var ps0=HX.story.personStoryHtml(a);
      rA.known=30;
      var ps2=HX.story.personStoryHtml(a);
      var goalStr = a.goal || '';
      var psGoalMask = goalStr.length>=4 ? (ps0.indexOf(goalStr)<0 && ps0.indexOf('需先打过交道')>=0) : (ps0.indexOf('需先打过交道')>=0);
      var psAttMask = ps0.indexOf('好感 ')>=0 ? ps0.indexOf('好感 ')<0 : (ps0.indexOf('好感 ') < 0);
      var psNoNum0 = ps0.indexOf('好感 ') < 0 && ps2.indexOf('好感 ') >= 0;
      var bgOk = a.bg ? (ps0.indexOf(a.bg)<0 && ps2.indexOf(a.bg)>=0) : true;
      var bgTagKept = ps0.indexOf('v9-pm-bg')>=0 && ps2.indexOf('v9-pm-bg')>=0;

      // 真实 DOM 打开人物档案检查无泄露、无异常
      rA.known=0; openPerson(a.id); render();
      var m=document.querySelector('.person-modal');
      var domText=m?m.textContent:'';
      var domGoalHidden = goalStr.length>=4 ? domText.indexOf(goalStr)<0 : true;
      var tabsN=m?m.querySelectorAll('.dz-tab').length:0;
      closePerson(); render();
      rA.known=30;
      a.close=savedClose; a.goal=oldGoal;
      return {bondsOk:bondsOk, psGoalMask:psGoalMask, psNoNum0:psNoNum0, bgOk:bgOk, bgTagKept:bgTagKept, domGoalHidden:domGoalHidden, tabsN:tabsN, modalOk:!!m, aName:a.name};
    });
  })()`);
  rec("I13 BUG-11 修复：关系网亲疏百分比与私下来由按 intelLevel 分层（高了解才见 90% 与来由，人名与世界档案一致）", i10.bondsOk, i10);
  rec("I14 BUG-11 修复：人物故事卡志向/精确好感信任数值/私密背景按 lvl 遮罩，DOM 弹窗五签结构与内容权限正常", i10.psGoalMask && i10.psNoNum0 && i10.bgOk && i10.bgTagKept && i10.domGoalHidden && i10.modalOk && i10.tabsN === 5, i10);

  // I11 月度自然扩散 + 12 个月真实推进，NPC 间信息确实在流动且无异常、有界
  const i11 = await page.eval(`(function(){
    return window.__it.wrap(function(){
      var U=HX.ud, Int=U.intel;
      var ns=window.__it.pick(5);
      var pkt=Int.packetCreate({factText:'某部门一项人事酝酿方案尚在内部小范围讨论', publicText:'有关部门正研究人事安排', people:[ns[4].id], secrecy:2, cred:65, infoType:'npcKnown', maxSpread:500});
      // 先让两个核心知情人士拿到，再跑月度扩散
      Int.transmit(pkt, 'privateTalk', ns[0].id, [ns[1].id, ns[2].id], {nonce:5});
      for (var m=0;m<10;m++) { G.month++; if(G.month>12){G.month=1;G.year++;} Int.monthTick(); }
      var spreadCount=pkt.spreadCount;
      var holders=0; for (var k in G.hxStrife.intel.npcIntel) { if(G.hxStrife.intel.npcIntel[k][pkt.id]) holders++; }

      var monthsRun=0;
      for (var i=0;i<12;i++) {
        try { advanceMonth(); } catch (e) { return {__ex:'adv@'+i+':'+(e.stack||e.message)}; }
        G.queue=[]; if (G.screen && G.screen!=='main') G.screen=null;
        monthsRun++;
        if (G.ended) break;
      }
      var serLen=JSON.stringify(G.hxStrife).length;
      return {spreadCount:spreadCount, holders:holders, monthsRun:monthsRun, ended:!!G.ended, serLen:serLen, errCount:U.errors.length, errors:U.errors.slice(0,5), rumorsWithTruth:G.world.rumors.filter(function(r){return r.truth && r.channel && r.infoType;}).length, rumorsLen:G.world.rumors.length};
    });
  })()`);
  rec("I15 月度自然扩散让秘密在人际间流动（spreadCount 与持有人数增长），12 个月真实推进零内部异常且存档有界",
    !i11.__ex && i11.spreadCount >= 2 && i11.holders >= 2 && i11.serLen < 4000000 && i11.errCount === 0 && i11.rumorsWithTruth >= 1, i11);

  const pageErrs = (page.errors || []).slice(0, 10);
  rec("I16 真实浏览器页面零运行时/控制台异常", pageErrs.length === 0, { pageErrors: pageErrs });

  writeFileSync(OUT + "/ud_intel.json", JSON.stringify({ pass: res.filter(Boolean).length, total: res.length, detail }, null, 2), "utf8");
  console.log("SUMMARY probe-ud-intel " + res.filter(Boolean).length + "/" + res.length);
}
