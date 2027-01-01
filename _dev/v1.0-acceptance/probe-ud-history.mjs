// 第七阶段（70_history）· 历史回溯与玩家自身人性变化 验收
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.ud&&HX.history&&HX.worldArc", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 700));
  };

  await page.eval(`(function(){
    try{localStorage.clear();}catch(e){}
    startGame('county',515009,'P07'); G.queue=[]; G.screen=null;
    HX.story.ensure(); render();
    window.__hxT = {
      used:{},
      fresh:function(){
        return G.world.npcs.filter(function(x){
          return x&&!x.fixed&&!x.villain&&!x.biz&&x.alive!==false&&x.status==='active'&&!x.close&&x.tier!=='state'&&x.level<6
            &&(!G.leadership||!G.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}));
        });
      },
      take:function(n){
        var out=[], pool=window.__hxT.fresh();
        for(var i=0;i<pool.length&&out.length<n;i++){
          var x=pool[i];
          if(window.__hxT.used[x.id]) continue;
          window.__hxT.used[x.id]=1; out.push(x);
        }
        return out;
      },
      mkEv:function(o){
        o=o||{};
        var U=HX.ud, T=window.__hxT;
        var need=2+(o.extra?o.extra.length:0)+(o.extraNpcs||0);
        var picked=T.take(need);
        var a=picked[0], b=picked[1];
        var extra=[];
        if(o.extra) extra=extra.concat(o.extra);
        if(o.extraNpcs) for(var i=2;i<2+o.extraNpcs;i++) extra.push(picked[i].id);
        var people=[a.id,b.id].concat(extra);
        var roles=o.roles||{proposer:[a.id],evidenceProvider:[a.id],knower:[b.id],beneficiary:[a.id]};
        var flags=Object.assign({materialType:o.mt||'selective', targetId:o.targetId||a.id}, o.flags||{});
        var ev=U.evNew({kind:o.kind||'plot', title:o.title||('旧事'+a.name), cause:o.cause||'当年的一桩公案', people:people, roles:roles, flags:flags, playerRelated:o.playerRelated!==false});
        if(o.pcRole) U.evRole(ev, o.pcRole, 'pc');
        if(o.pcAct){ ev.flags.patronCrisis=ev.flags.patronCrisis||{mentorId:a.id}; ev.flags.patronCrisis.playerActions=[{y:U.absY(),m:(G.month||1),actId:'silence',label:'保持沉默',code:'silence',text:'你当年选择了沉默'}]; }
        U.evResolve(ev, {code:o.resCode||'plotSuccess', label:o.resLabel||'当年已有结论', text:'当年按程序作了处理'}, []);
        return {ev:ev, a:a, b:b, c:picked[2]||null, picked:picked};
      },
      mkDoc:function(ev, o){
        o=o||{};
        var U=HX.ud, Pl=U.plots;
        var doc=Pl.evidenceCreate({label:o.label||'当年的反映材料', raw:o.raw||'材料原文', text:o.text||'', materialType:o.mt||'selective', cred:o.cred||60, accessMin:o.accessMin||0, originEv:ev.id, custodyOrg:o.custodyOrg||'县档案室', knownToPc:true, playerSeen:true});
        if(o.lost) doc.lost=true;
        if(o.verified) doc.verified=o.verified;
        if(o.tampered) doc.tampered=true;
        if(o.tamperDetected) doc.tamperDetected=true;
        if(o.preservingCopy) doc.preservingCopy=true;
        U.evInjectEvidence(ev, doc, ev.roles&&ev.roles.proposer&&ev.roles.proposer[0]||null, '归档');
        return doc;
      },
      setYm:function(ym){ G.year=Math.floor((ym-1)/12); G.month=((ym-1)%12)+1; }
    };
    return true;
  })()`);

  // ---------- H1 旧事目录 / 卷宗 / 权限能力 ----------
  const h1 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var r=T.mkEv({title:'旧事甲', mt:'selective'});
    var doc=T.mkDoc(r.ev,{label:'当年的反映材料', mt:'selective'});
    var list=H.listCases();
    var open=H.open(r.ev.id);
    var cap=H.capabilities();
    window.__hxT.ev1=r.ev.id; window.__hxT.a1=r.a.id; window.__hxT.b1=r.b.id; window.__hxT.doc1=doc.id;
    return {found:list.cases.some(function(c){return c.evId===r.ev.id;}), total:list.total,
      ok:open.ok, title:open.title, peopleN:open.people.length, evN:open.evidence.length, actN:open.actions.length,
      capN:Object.keys(cap.actions).length, exposed:(window.HX.history===HX.ud.history), noteLen:(open.note||'').length,
      unknownCount:open.unknownCount, roleNote:(open.yourRole&&open.yourRole.note||'').length};
  })()`);
  rec("H1 旧事目录与卷宗：了结且与玩家相关的旧事进入目录；open 返回卷宗（人物/证据/9 项可采取行动/你的当年角色），HX.history 与 HX.ud.history 同一对象",
    h1.found && h1.ok && h1.title === '旧事甲' && h1.peopleN >= 2 && h1.evN >= 1 && h1.actN === 9 && h1.capN === 9 && h1.exposed && h1.noteLen > 10 && h1.roleNote > 5, h1);

  // ---------- H2 低职位权限边界：能看能问，不能调档/复查/纠正 ----------
  const h2 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history;
    G.rank=0; G.energy=100;
    var id=window.__hxT.ev1;
    var pw=U.power.powerOf('pc');
    var read=H.act(id,'readArchive');
    var recheck=H.act(id,'recheckEvidence');
    var review=H.act(id,'applyReinvestigate');
    var rehab=H.act(id,'seekRehab');
    var people=H.act(id,'checkPeople');
    var cap=H.capabilities();
    return {info:pw.formal.info, rank:pw.rank,
      readBlocked:!!read.blocked&&read.ok===false, readWhy:read.why||'', readMissing:(read.missingPerm||[]).join(','),
      recheckBlocked:!!recheck.blocked&&recheck.ok===false, reviewBlocked:!!review.blocked&&review.ok===false,
      rehabBlocked:!!rehab.blocked&&rehab.ok===false, peopleOk:!!people.ok,
      capRead:cap.actions.readArchive.ok, capReview:cap.actions.applyReinvestigate.ok, capVisit:cap.actions.visitInsider.ok,
      capRecheck:cap.actions.recheckEvidence.ok, capRehab:cap.actions.seekRehab.ok};
  })()`);
  rec("H2 低职位受限：基层科员能了解参与者现状、能私人走访，但调阅内部档案/重新核验/正式申请复查/申请纠正均被权限拦截并给出缺权项",
    h2.info < 25 && h2.readBlocked && /信息访问权限|不满足/.test(h2.readWhy) && h2.readMissing.length > 0
    && h2.recheckBlocked && h2.reviewBlocked && h2.rehabBlocked && h2.peopleOk
    && h2.capRead === false && h2.capReview === false && h2.capRecheck === false && h2.capRehab === false && h2.capVisit === true, h2);

  // ---------- H3 获得更高职位后权限真实变化 ----------
  const h3 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history;
    G.rank=13; G.energy=100;
    var pw=U.power.powerOf('pc');
    var cap=H.capabilities();
    var open=H.open(window.__hxT.ev1);
    return {rank:pw.rank, title:pw.title, info:pw.formal.info, decide:pw.formal.decide, personnel:pw.formal.personnel,
      capRead:cap.actions.readArchive.ok, capReview:cap.actions.applyReinvestigate.ok, capRecheck:cap.actions.recheckEvidence.ok,
      capDecision:cap.actions.reviewDecisionRecord.ok, capRehab:cap.actions.seekRehab.ok,
      openRank:open.yourPowerNow.rank, openTitle:open.yourPowerNow.title};
  })()`);
  rec("H3 多年以后获得高位：职权提升后信息/决策/人事权限真实增长，调档、核验、申请复查与申请纠正随之开放（权限是算出来的，不是写死的）",
    h3.rank === 13 && h3.info >= 55 && h3.decide >= 80 && h3.personnel >= 70
    && h3.capRead && h3.capReview && h3.capRecheck && h3.capDecision && h3.capRehab
    && h3.openRank === 13 && !!h3.openTitle, h3);

  // ---------- H4 调档 + 参与者现状分层获知（未闻死讯不直露） ----------
  const h4 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    G.rank=0; G.energy=100;
    var r=T.mkEv({title:'旧事乙', mt:'exaggerated', extraNpcs:1});
    var d=r.picked[2]; // 将要离世者
    d.tier='town'; d.level=1; d.title='副主任科员'; d.terms=[]; d.jur='外县'; d.close=false;
    try{ delete G.rel[d.id]; }catch(e){}
    npcDie(d, new RNG(41), [], {causeKind:'longIllness', cause:'久病医治无效'});
    var life=HX.life.viewForPlayer(d.id);
    var r2=T.mkEv({title:'旧事丙', mt:'selective', extraNpcs:1});
    var ret=r2.picked[2]; ret.status='retire'; ret.retireYear=U.absY()-2;
    // 把 d 加进 r2 的 people，便于同一卷宗观察三态
    r2.ev.people.push(d.id);
    var openA=H.open(r2.ev.id);
    var beforeDead=openA.people.filter(function(p){return p.id===d.id;})[0];
    var beforeRet=openA.people.filter(function(p){return p.id===ret.id;})[0];
    var beforeAct=openA.people.filter(function(p){return p.id===r2.a.id;})[0];
    G.rank=13; G.energy=100;
    var read=H.act(r2.ev.id,'readArchive');
    var chk=H.act(r2.ev.id,'checkPeople');
    var openB=H.open(r2.ev.id);
    var afterDead=openB.people.filter(function(p){return p.id===d.id;})[0];
    var afterRet=openB.people.filter(function(p){return p.id===ret.id;})[0];
    var afterAct=openB.people.filter(function(p){return p.id===r2.a.id;})[0];
    window.__hxT.ev2=r2.ev.id; window.__hxT.dead2=d.id;
    return {lifeHeard:life.heard,
      bDead:{code:beforeDead&&beforeDead.statusCode,txt:beforeDead&&beforeDead.statusText},
      bRet:{code:beforeRet&&beforeRet.statusCode,txt:beforeRet&&beforeRet.statusText},
      bAct:{code:beforeAct&&beforeAct.statusCode,txt:beforeAct&&beforeAct.statusText},
      readOk:!!read.ok, readCode:read.code, readTxt:read.text||'', hasArchive:openB.findings.some(function(f){return f.code==='archiveRead';}),
      chkOk:!!chk.ok, chkCounts:chk.counts||{}, chkTxt:chk.text||'',
      aDead:{code:afterDead&&afterDead.statusCode,txt:afterDead&&afterDead.statusText},
      aRet:{code:afterRet&&afterRet.statusCode,txt:afterRet&&afterRet.statusText},
      aAct:{code:afterAct&&afterAct.statusCode,txt:afterAct&&afterAct.statusText},
      archiveRead:openB.findings.some(function(f){return f.code==='archiveRead';})};
  })()`);
  rec("H4 调阅档案与了解参与者现状：未获通知的死讯在卷宗里只显示近况不明（不直接泄露），执行 checkPeople 后逐一核清已去世/已退休/仍在职；档案结论与卷宗原文入卷",
    h4.lifeHeard === false
    && h4.bDead.code === 'unheard' && /近况不明/.test(h4.bDead.txt || '')
    && h4.bRet.code === 'retire' && /已退休/.test(h4.bRet.txt || '')
    && h4.bAct.code === 'active' && /仍在职/.test(h4.bAct.txt || '')
    && h4.readOk && h4.readCode === 'archiveRead' && /卷宗/.test(h4.readTxt) && h4.hasArchive
    && h4.chkOk && h4.chkCounts.dead >= 1 && h4.chkCounts.retire >= 1 && h4.chkCounts.active >= 1
    && /已去世/.test(h4.chkTxt) && /已退休/.test(h4.chkTxt)
    && h4.aDead.code === 'dead' && /已去世/.test(h4.aDead.txt || '')
    && h4.aRet.code === 'retire' && /已退休/.test(h4.aRet.txt || '')
    && h4.aAct.code === 'active', h4);

  // ---------- H5 走访知情人：肯说 / 回避 / 已不在 ----------
  const h5 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var r=T.mkEv({title:'旧事丁', mt:'fabricated'});
    H.open(r.ev.id);
    var v1=H.act(r.ev.id,'visitInsider',{roll:0});
    var open1=H.open(r.ev.id);
    var f1=open1.findings.filter(function(f){return f.code==='insiderAccount';})[0];
    var v2=H.act(r.ev.id,'visitInsider',{roll:0.99});
    var deads=open1.people.filter(function(p){return p.id!==r.a.id;});
    // 把仍在世且可寻访的人全部离世
    open1.people.forEach(function(p){
      var n=U.personObj(p.id);
      if(n&&n.alive!==false&&!U.isPcId(n.id)){
        n.tier='town'; n.level=1; n.terms=[]; n.jur='外县'; n.close=false;
        try{ delete G.rel[n.id]; }catch(e){}
        npcDie(n, new RNG(43), [], {causeKind:'longIllness', cause:'久病医治无效'});
      }
    });
    var v3=H.act(r.ev.id,'visitInsider',{roll:0});
    return {v1ok:!!v1.ok, v1code:v1.code, v1person:v1.person&&v1.person.name, v1txt:v1.text||'',
      f1:!!f1, f1txt:f1&&f1.text||'',
      v2code:v2.code, v2txt:v2.text||'',
      v3code:v3.code, v3txt:v3.text||''};
  })()`);
  rec("H5 走访知情人：肯开口者说出材料真实性质并形成知情人证言；再次登门可能只得到滴水不漏的回避；当年的人都不在了则直接落为关键人物已离世线索",
    h5.v1ok && h5.v1code === 'insiderAccount' && !!h5.v1person && h5.f1 && /拼凑|不干净|变了味|掐掉|拔高|不合规矩|不是编的/.test(h5.v1txt + h5.f1txt)
    && h5.v2code === 'insiderEvasive' && /记不太清|滴水不漏|别太较真/.test(h5.v2txt)
    && h5.v3code === 'keyPersonGone' && /不在人世|见不着/.test(h5.v3txt), h5);

  // ---------- H6 联系当年支持者：交出旁证材料（新证据） ----------
  const h6 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var picked=T.take(3); var a=picked[0], b=picked[1], s=picked[2];
    var ev=U.evNew({kind:'plot', title:'旧事戊', cause:'当年的公案', people:[a.id,b.id,s.id], roles:{proposer:[a.id],executor:[b.id],orgBacker:[s.id]}, flags:{materialType:'selective', targetId:a.id}, playerRelated:true});
    U.evResolve(ev, {code:'plotSuccess', label:'当年已有结论'}, []);
    try{
      var pcid=String(U.PC_ID());
      var kill=[[pcid,String(a.id)].sort().join('|'),[pcid,String(b.id)].sort().join('|')];
      G.world.bonds=(G.world.bonds||[]).filter(function(x){ if(!x) return false; var pair=[String(x.a),String(x.b)].sort().join('|'); return kill.indexOf(pair)<0; });
    }catch(e){}
    try{ U.call('addBond',[U.PC_ID(), s.id, 'ally', 0.7, '旧交'], null); }catch(e){}
    G.rel[s.id]={like:30, trust:40, favor:0, fear:0, known:10};
    G.rel[a.id]={like:0, trust:0, favor:0, fear:0, known:0};
    G.rel[b.id]={like:0, trust:0, favor:0, fear:0, known:0};
    H.open(ev.id);
    var trust0=U.fin((U.call('getRel',[s.id],null)||{}).trust,0);
    var c1=H.act(ev.id,'contactSupporter',{roll:0});
    var doc=c1.newDocId?U.plots.evidenceGet(c1.newDocId):null;
    var open=H.open(ev.id);
    var trust1=U.fin((U.call('getRel',[s.id],null)||{}).trust,0);
    window.__hxT.ev6=ev.id; window.__hxT.supDoc=doc?doc.id:null; window.__hxT.supS=s.id;
    return {ok:!!c1.ok, code:c1.code, newDocId:c1.newDocId||null, txt:c1.text||'',
      personId:c1.person&&c1.person.id, expectId:s.id, ev6:ev.id,
      docExists:!!doc, docLabel:doc&&doc.label||'', docOrigin:doc&&doc.originEv||'', docCustody:doc&&doc.custodyOrg||'',
      hasNew:open.findings.some(function(f){return f.code==='newEvidence';}),
      hasSup:open.findings.some(function(f){return f.code==='supporterContacted';}),
      evN:open.evidence.length, trust0:trust0, trust1:trust1};
  })()`);
  rec("H6 联系当年支持者：愿意出头的旧交交出一份按手印的手写旁证（新证据真实入卷、由你保管），并记入旧事卷宗与关系账",
    h6.ok && h6.code === 'supporterContacted' && h6.personId === h6.expectId && !!h6.newDocId && h6.docExists && /旁证/.test(h6.docLabel)
    && h6.docOrigin === h6.ev6 && /代为保管/.test(h6.docCustody) && h6.hasNew && h6.hasSup
    && h6.evN >= 1 && h6.trust1 > h6.trust0 && /牛皮纸|旁证|手印/.test(h6.txt), h6);

  // ---------- H7 重新核查材料：真实核验 + 识破涂改拼接 ----------
  const h7 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var r=T.mkEv({title:'旧事己', mt:'fabricated'});
    var doc=T.mkDoc(r.ev,{label:'被改过的反映材料', mt:'fabricated', tampered:true});
    H.open(r.ev.id);
    G.energy=100; G.rank=13;
    var tries=0, last=null, found=false;
    for(tries=0; tries<12; tries++){
      G.energy=100;
      last=H.act(r.ev.id,'recheckEvidence',{docId:doc.id});
      if(doc.tamperDetected){ found=true; break; }
    }
    var open=H.open(r.ev.id);
    var view=open.evidence.filter(function(x){return x.id===doc.id;})[0];
    return {found:found, tries:tries+1, tamperDetected:!!doc.tamperDetected, verified:doc.verified,
      lastCode:last&&last.code, lastTamper:!!(last&&last.tamperFound), lastTxt:(last&&last.text)||'',
      hasFinding:open.findings.some(function(f){return f.code==='tamperFound';}),
      viewTamper:view?view.tamperedKnown:null, viewVerified:view?view.verified:null};
  })()`);
  rec("H7 重新核查历史材料：以真实职权调用证据核验与勘验，识破材料被人涂改/拼接，核验结论落卷并在卷宗视图标注（未识破前不向玩家泄露 tampered 标记）",
    h7.found && h7.tamperDetected && h7.verified === 'disproved' && h7.lastTamper && h7.hasFinding
    && h7.viewTamper === true && h7.viewVerified === 'disproved' && /勘验|涂改|拼接/.test(h7.lastTxt), h7);

  // ---------- H8 调取决定记录：发现自己当年也参与过某些决定 ----------
  const h8 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var r1=T.mkEv({title:'旧事庚-你在场', mt:'selective', pcRole:'knower'});
    window.__hxT.ev8a=r1.ev.id;
    H.open(r1.ev.id);
    var d1=H.act(r1.ev.id,'reviewDecisionRecord');
    var o1=H.open(r1.ev.id);
    var r2=T.mkEv({title:'旧事辛-你是旁观者', mt:'selective'});
    H.open(r2.ev.id);
    var d2=H.act(r2.ev.id,'reviewDecisionRecord');
    return {ok1:!!d1.ok, self1:!!d1.selfInvolved, txt1:d1.text||'', roles1:(d1.roles||[]).join(','),
      participated:!!(o1.yourRole&&o1.yourRole.participated),
      ok2:!!d2.ok, self2:!!d2.selfInvolved, txt2:d2.text||''};
  })()`);
  rec("H8 调取当年决定记录：卷宗里有你签名/角色时明确指出「原来这件事你也参与过」并列明当时身份与选择；没有你签名时如实说明你当年只是旁观者",
    h8.ok1 && h8.self1 && /你的名字|你也参与过/.test(h8.txt1) && /知情者/.test(h8.roles1) && h8.participated
    && h8.ok2 && h8.self2 === false && /没有你的名字|旁观/.test(h8.txt2), h8);

  // ---------- H9 八类非万能结局全部可达 ----------
  const h9 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var out={};
    // 1 partialClarify：选择性披露材料，核验结论为部分属实/部分存疑
    (function(){
      var r=T.mkEv({title:'结局-部分澄清', mt:'selective'});
      T.mkDoc(r.ev,{mt:'selective', verified:'partial'});
      H.open(r.ev.id); var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.partialClarify={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    // 2 newEvidence：材料未核验，但知情人开口说出内情
    (function(){
      var r=T.mkEv({title:'结局-新证据', mt:'selective'});
      T.mkDoc(r.ev,{mt:'selective'});
      H.open(r.ev.id);
      H.act(r.ev.id,'visitInsider',{roll:0});
      var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.newEvidence={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    // 3 wronglyAccused：完全捏造材料被核验为不能成立
    (function(){
      var r=T.mkEv({title:'结局-错怪好人', mt:'fabricated'});
      T.mkDoc(r.ev,{mt:'fabricated', verified:'disproved'});
      H.open(r.ev.id); var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.wronglyAccused={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    // 4 realProblem：有真实底子被恶意利用，核验属实
    (function(){
      var r=T.mkEv({title:'结局-确有真问题', mt:'realMalicious'});
      T.mkDoc(r.ev,{mt:'realMalicious', verified:'verified'});
      H.open(r.ev.id); var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.realProblem={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    // 5 procedureAbuse：工作失误被政治化、核验属实
    (function(){
      var r=T.mkEv({title:'结局-程序被利用', mt:'mistakePoliticized'});
      T.mkDoc(r.ev,{mt:'mistakePoliticized', verified:'verified'});
      H.open(r.ev.id); var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.procedureAbuse={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    // 6 insufficient：材料未核验、没有新线索
    (function(){
      var r=T.mkEv({title:'结局-证据不足', mt:'selective'});
      T.mkDoc(r.ev,{mt:'selective'});
      H.open(r.ev.id); var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.insufficient={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    // 7 keyPersonGone：关键人物离世 + 材料散佚
    (function(){
      var r=T.mkEv({title:'结局-关键人物离世', mt:'selective'});
      var doc=T.mkDoc(r.ev,{mt:'selective', lost:true});
      r.a.tier='town'; r.a.level=1; r.a.terms=[]; r.a.jur='外县'; r.a.close=false;
      try{ delete G.rel[r.a.id]; }catch(e){}
      npcDie(r.a, new RNG(47), [], {causeKind:'longIllness', cause:'久病医治无效'});
      H.open(r.ev.id); var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.keyPersonGone={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    // 8 unrecoverable：材料散佚但关键人物仍在
    (function(){
      var r=T.mkEv({title:'结局-无法还原', mt:'selective'});
      T.mkDoc(r.ev,{mt:'selective', lost:true});
      H.open(r.ev.id); var x=H.resolveNow(r.ev.id,{roll:0.2});
      out.unrecoverable={code:x.outcome.code, label:x.outcome.label, text:x.outcome.text, evId:r.ev.id, rehab:x.outcome.rehabEligible};
    })();
    var codes=Object.keys(out).map(function(k){return out[k].code;});
    var uniq={}; codes.forEach(function(c){uniq[c]=1;});
    window.__hxT.outcomes=out;
    return {out:out, codes:codes, uniqN:Object.keys(uniq).length};
  })()`);
  const h9ok = h9.uniqN === 8
    && h9.out.partialClarify.code === 'partialClarify' && /部分|存疑|澄清/.test(h9.out.partialClarify.text)
    && h9.out.newEvidence.code === 'newEvidence' && /新材料|新证据|旁证/.test(h9.out.newEvidence.text)
    && h9.out.wronglyAccused.code === 'wronglyAccused' && /错怪|查无实据/.test(h9.out.wronglyAccused.text) && /不能|不等于|不是/.test(h9.out.wronglyAccused.text)
    && h9.out.realProblem.code === 'realProblem' && /确实/.test(h9.out.realProblem.text)
    && h9.out.procedureAbuse.code === 'procedureAbuse' && /程序/.test(h9.out.procedureAbuse.text)
    && h9.out.insufficient.code === 'insufficient' && /证据不足/.test(h9.out.insufficient.text)
    && h9.out.keyPersonGone.code === 'keyPersonGone' && /离世|不在人世/.test(h9.out.keyPersonGone.text)
    && h9.out.unrecoverable.code === 'unrecoverable' && /无法完整还原/.test(h9.out.unrecoverable.text)
    && Object.keys(h9.out).every(k => (h9.out[k].label || '').length > 2 && (h9.out[k].text || '').length > 40);
  rec("H9 八类非万能结局全部可达：部分澄清 / 发现新证据 / 错怪好人 / 确有真问题 / 程序被利用 / 证据不足 / 关键人物离世 / 旧案无法还原，各有独立判定与叙事，不强制平反",
    h9ok, h9);

  // ---------- H10 申请复查按月出结论（不即时、不消耗事件序号） ----------
  const h10 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var r=T.mkEv({title:'旧事壬', mt:'selective'});
    T.mkDoc(r.ev,{mt:'selective', verified:'partial'});
    H.open(r.ev.id);
    G.rank=13; G.energy=100;
    var y0=G.year, m0=G.month, now=U.ym();
    var app=H.act(r.ev.id,'applyReinvestigate',{months:2});
    var rec0=U.ensure().history.cases[r.ev.id];
    var beforeDue={outcome:rec0.outcome, pending:(U.ensure().history.pending||[]).length};
    var early=H.processDue();
    var seqBefore=U.ensure().seq;
    var due=app.dueYm;
    T.setYm(due);
    var done=H.processDue();
    var seqAfter=U.ensure().seq;
    var rec1=U.ensure().history.cases[r.ev.id];
    var notices=U.ensure().notice.items.filter(function(n){return n.kind==='oldCaseReview'&&n.evId===r.ev.id;});
    var again=H.processDue();
    T.setYm(y0*12+m0);
    window.__hxT.ev10=r.ev.id;
    return {ok:!!app.ok, code:app.code, scheduled:!!app.scheduled, dueYm:due, now:now,
      beforeOutcome:beforeDue.outcome, pendingN:beforeDue.pending,
      earlyN:early.resolved.length, doneN:done.resolved.length,
      outcome:rec1.outcome?rec1.outcome.code:null, outcomeLabel:rec1.outcome?rec1.outcome.label:'',
      noticesN:notices.length, againN:again.resolved.length, seqSame:seqBefore===seqAfter,
      histHas:r.ev.history.some(function(h){return h.type==='reinvestigate';})};
  })()`);
  rec("H10 申请调查历史问题：受理后登记排期（不即时给结论），到期由月结自动出结论并写入旧事档案与提示；月结处理不消耗全局事件序号（不扰动既有确定性序列）",
    h10.ok && h10.scheduled && h10.dueYm === h10.now + 2 && h10.beforeOutcome === null && h10.pendingN === 1
    && h10.earlyN === 0 && h10.doneN === 1 && h10.outcome === 'partialClarify' && h10.noticesN >= 1
    && h10.againN === 0 && h10.seqSame && h10.histHas, h10);

  // ---------- H11 获得权力不等于万能：纠正申请看证据与位置，不自动平反 ----------
  const h11 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT, O=T.outcomes;
    G.rank=13; G.energy=100;
    // 1) 明确错怪：高职位 + 高证据强度，但用 roll=0.99 模拟组织不点头 → 仍可被驳回
    var rej=H.act(O.wronglyAccused.evId,'seekRehab',{roll:0.99});
    var recRej=U.ensure().history.cases[O.wronglyAccused.evId];
    // 2) 同一案件再申请：已提过 → 拦截（不能反复纠缠刷结果）
    var again=H.act(O.wronglyAccused.evId,'seekRehab',{roll:0});
    // 3) 确有真问题（不可纠正）→ 直接不受理
    var real=H.act(O.realProblem.evId,'seekRehab',{roll:0});
    var recReal=U.ensure().history.cases[O.realProblem.evId];
    // 4) 关键人物离世 → 不受理
    var gone=H.act(O.keyPersonGone.evId,'seekRehab',{roll:0});
    // 5) 新证据案：不自动平反，未申请前 rehab 为空；申请后结果只可能是 granted/partial/rejected 三者之一
    var recNew0=U.ensure().history.cases[O.newEvidence.evId];
    var autoBefore=recNew0.rehab;
    var nw=H.act(O.newEvidence.evId,'seekRehab',{roll:0});
    var recNew1=U.ensure().history.cases[O.newEvidence.evId];
    return {rejOk:!!rej.ok, rejCode:rej.code, rejLabel:rej.label||'', rejTxt:rej.text||'', recRejCode:recRej.rehab&&recRej.rehab.code,
      againBlocked:!!again.blocked&&again.ok===false, againWhy:again.why||'',
      realBlocked:!!real.blocked&&real.ok===false, realWhy:real.why||'', recRealRehab:recReal.rehab,
      goneBlocked:!!gone.blocked&&gone.ok===false,
      autoBefore:autoBefore, nwOk:!!nw.ok, nwCode:nw.code, nwTxt:nw.text||'', recNewCode:recNew1.rehab&&recNew1.rehab.code,
      newEvOutcomeCode:O.newEvidence.code};
  })()`);
  rec("H11 非万能：查清错怪也不自动平反——申请纠正由证据强度、职权与程序共同决定，可被驳回；同一案不得反复申请；确有真问题或关键人物离世者直接不受理；结论落地前不预置平反结果",
    h11.rejOk && h11.rejCode === 'rejected' && /退回|维持|到此为止/.test(h11.rejTxt) && h11.recRejCode === 'rejected'
    && h11.againBlocked && /已经提过|纠正/.test(h11.againWhy)
    && h11.realBlocked && /不会受理|结论/.test(h11.realWhy) && h11.recRealRehab === null
    && h11.goneBlocked
    && h11.autoBefore === null && h11.nwOk && ['granted', 'partial', 'rejected'].indexOf(h11.nwCode) >= 0 && h11.recNewCode === h11.nwCode
    && /纠正|更正|退/.test(h11.nwTxt), h11);

  // ---------- H12 人性变化画像：不是单一道德值，按类别与对象分别记账 ----------
  const h12 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var ps=T.take(4); var t1=ps[0], t2=ps[1], t3=ps[2], t4=ps[3];
    var evA=U.evGet(window.__hxT.ev1)?window.__hxT.ev1:null;
    U.logConscience('protect', t1.id, '私下提醒'+t1.name+'防范暗中的构陷', evA);
    U.logConscience('silence', t1.id, '在'+t1.name+'遭逢风波时选择沉默自保', evA);
    U.logConscience('help', t2.id, '在'+t2.name+'落难时伸手拉了一把', evA);
    U.logConscience('letDown', t2.id, '辜负了'+t2.name+'的托付', evA);
    U.logConscience('compromise', t3.id, '在'+t3.name+'的事情上作了妥协', evA);
    U.logConscience('responsibility', t4.id, '独自担下了'+t4.name+'留下的烂摊子', evA);
    U.logConscience('seekRehab', t1.id, '为'+t1.name+'的旧事申请纠正', evA);
    var p=H.conscienceProfile();
    var bp1=p.byPerson.filter(function(x){return String(x.id)===String(t1.id);})[0];
    window.__hxT.t1=t1.id; window.__hxT.t2=t2.id; window.__hxT.t3=t3.id; window.__hxT.t4=t4.id;
    return {total:p.total, byKind:p.byKind, dims:p.dims, linesN:(p.lines||[]).length, linesTxt:(p.lines||[]).join('|'),
      bpN:p.byPerson.length, bp1:bp1, immutable:p.immutable, changed:p.changed&&p.changed.flag, changedNote:p.changed&&p.changed.note||'',
      act0Label:p.acts&&p.acts[0]?p.acts[0].label:'', selfInvN:(p.selfInvolvement||[]).length,
      selfInvHas:p.selfInvolvement.some(function(s){return s.evId===window.__hxT.ev8a;})};
  })()`);
  const h12ok = h12.total >= 7 && h12.byKind.protect >= 1 && h12.byKind.silence >= 1 && h12.byKind.help >= 1
    && h12.byKind.letDown >= 1 && h12.byKind.compromise >= 1 && h12.byKind.responsibility >= 1
    && h12.dims['保护'] >= 1 && h12.dims['担当'] >= 1 && h12.dims['沉默'] >= 1 && h12.dims['辜负'] >= 1
    && h12.dims['妥协'] >= 1 && h12.dims['责任'] >= 1
    && h12.linesN >= 4 && /沉默/.test(h12.linesTxt) && /辜负/.test(h12.linesTxt) && /妥协/.test(h12.linesTxt)
    && h12.bpN >= 2 && h12.bp1 && h12.bp1.kinds.protect >= 1 && h12.bp1.kinds.silence >= 1 && h12.bp1.kinds.seekRehab >= 1
    && h12.immutable === true && !!h12.act0Label && h12.changedNote.length > 5;
  rec("H12 玩家自身人性变化：按行为类别（保护/担当/沉默/辜负/伤害/妥协/责任/受恩）与对象分别记账，生成叙事摘要与前后变化，不折算成单一道德值；历史记录不可删除，并纳入你当年参与过的事件",
    h12ok, h12);

  // ---------- H13 历史影响 NPC 评价/信任/合作/回忆 + 真实联动自主行动 ----------
  const h13 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var ps=T.take(2); var nN=ps[0], nP=ps[1];
    U.logConscience('silence', nN.id, '明知'+nN.name+'有难却仍选择沉默自保', null);
    U.logConscience('silence', nN.id, nN.name+'落难时你又一次没有出声', null);
    U.logConscience('letDown', nN.id, '辜负了'+nN.name+'当年的托付', null);
    U.logConscience('protect', nP.id, '私下提醒'+nP.name+'防范暗中的构陷', null);
    U.logConscience('protect', nP.id, '又一次替'+nP.name+'挡下了暗箭', null);
    U.logConscience('standUp', nP.id, '在风波里公开支持'+nP.name, null);
    U.logConscience('help', nP.id, '为'+nP.name+'的事跑前跑后', null);
    var vN=H.npcViewOfPc(nN.id), vP=H.npcViewOfPc(nP.id);
    var kmN=H.keyMomentText(nN.id,'testify'), kmP=H.keyMomentText(nP.id,'protect');
    var recallP=H.recallByNpc(nP.id);
    var actN=U.runNpcAction(nN,'protect','pc');
    var actN2=U.runNpcAction(nN,'court','pc');
    var wrapped=!!U.runNpcAction.__udHistWrapped;
    window.__hxT.npcN=nN.id; window.__hxT.npcP=nP.id; window.__hxT.vNscore=vN.score; window.__hxT.vPscore=vP.score;
    return {vN:{ok:vN.ok,score:vN.score,coop:vN.cooperation,label:vN.label,memN:vN.memories.length,mem0:vN.memories[0]&&vN.memories[0].text},
      vP:{ok:vP.ok,score:vP.score,coop:vP.cooperation,label:vP.label,memN:vP.memories.length},
      kmN:kmN, kmP:kmP, recallOk:recallP.ok, recallMem:recallP.memories.length, recallTxt:recallP.text,
      actN:{ok:actN.ok,success:actN.success,refused:!!actN.historyRefused,summary:actN.summary||''},
      actN2:{ok:actN2.ok,success:actN2.success,refused:!!actN2.historyRefused,summary:actN2.summary||''},
      wrapped:wrapped};
  })()`);
  rec("H13 历史影响 NPC：记着你沉默/辜负的人评价低、合作意愿低，关键时刻会迟疑，并在自主行动中真实拒绝替你说话/被拉拢；念着你情分的人合作意愿高、回忆旧事时态度明显不同",
    h13.vN.ok && h13.vN.score <= -4 && h13.vN.coop < 25 && /戒心/.test(h13.vN.label) && h13.vN.memN >= 3
    && /没忘|迟疑/.test(h13.kmN)
    && h13.vP.ok && h13.vP.score >= 6 && h13.vP.coop >= 70 && /情分/.test(h13.vP.label) && h13.vP.memN >= 3
    && /偏了偏/.test(h13.kmP) && h13.recallOk && h13.recallMem >= 3 && h13.recallTxt.length > 10
    && h13.actN.ok && h13.actN.success === false && h13.actN.refused && /坎过不去/.test(h13.actN.summary)
    && h13.actN2.ok && h13.actN2.success === false && h13.actN2.refused && /亲近不起来/.test(h13.actN2.summary)
    && h13.wrapped === true, h13);

  // ---------- H14 存读档往返 ----------
  const h14 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT, O=T.outcomes;
    var prof0=H.conscienceProfile();
    var vN0=H.npcViewOfPc(T.npcN), vP0=H.npcViewOfPc(T.npcP);
    var caseId=O.wronglyAccused.evId;
    var rec0=U.ensure().history.cases[caseId];
    setSlot(3); save(); flushSave();
    G=null; continueGame(); render();
    var S=U.ensure(), H2=HX.history;
    var rec1=S.history&&S.history.cases?S.history.cases[caseId]:null;
    var prof1=H2.conscienceProfile();
    var vN1=H2.npcViewOfPc(T.npcN), vP1=H2.npcViewOfPc(T.npcP);
    var list=H2.listCases();
    var open=H2.caseOf(caseId);
    var cap=H2.capabilities();
    return {hasHist:!!(S.history&&S.history.cases), recHas:!!rec1,
      outCode0:rec0.outcome&&rec0.outcome.code, outCode1:rec1&&rec1.outcome?rec1.outcome.code:null,
      findings0:rec0.findings.length, findings1:rec1?rec1.findings.length:-1,
      actions0:rec0.actions.length, actions1:rec1?rec1.actions.length:-1,
      rehab0:rec0.rehab&&rec0.rehab.code, rehab1:rec1&&rec1.rehab?rec1.rehab.code:null,
      profTotal0:prof0.total, profTotal1:prof1.total,
      dims1:prof1.dims, bp1:prof1.byPerson.length,
      vNscore1:vN1.score, vPscore1:vP1.score,
      listHas:list.cases.some(function(c){return c.evId===caseId;}),
      openOk:!!open.ok, openOutcome:open.outcome&&open.outcome.code, capOk:!!cap.ok,
      pendingN:(S.history&&S.history.pending||[]).length,
      udErr:U.errors.length};
  })()`);
  rec("H14 存读档往返：旧事卷宗（行动/发现/结局/纠正结果）、人性画像、NPC 对玩家的历史评价与记忆在读档后完整保留且一致",
    h14.hasHist && h14.recHas && h14.outCode1 === 'wronglyAccused' && h14.outCode0 === h14.outCode1
    && h14.findings1 === h14.findings0 && h14.actions1 === h14.actions0
    && h14.rehab1 === 'rejected' && h14.rehab0 === h14.rehab1
    && h14.profTotal1 === h14.profTotal0 && h14.profTotal1 >= 7 && h14.bp1 >= 4
    && h14.dims1['保护'] >= 1 && h14.dims1['沉默'] >= 1
    && h14.vNscore1 <= -4 && h14.vPscore1 >= 6
    && h14.listHas && h14.openOk && h14.openOutcome === 'wronglyAccused' && h14.capOk && h14.udErr === 0, h14);

  // ---------- H15 月度旧事钩子不扰动全局事件序号（保护既有确定性） ----------
  const h15 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    var S=U.ensure();
    var b0=S.seq; H.processDue(); var a0=S.seq;
    var r=T.mkEv({title:'旧事癸', mt:'selective'});
    T.mkDoc(r.ev,{mt:'selective', verified:'partial'});
    H.open(r.ev.id);
    G.rank=13; G.energy=100;
    var app=H.act(r.ev.id,'applyReinvestigate',{months:2});
    var y0=G.year, m0=G.month;
    var b1=U.ensure().seq;
    T.setYm(app.dueYm);
    var done=H.processDue();
    var a1=U.ensure().seq;
    T.setYm(y0*12+m0);
    return {sameEmpty:b0===a0, sameDue:b1===a1, doneN:done.resolved.length,
      outcome:done.resolved[0]&&done.resolved[0].outcome?done.resolved[0].outcome.code:null};
  })()`);
  rec("H15 确定性保护：旧事月度钩子（无待办与到期出结论两种情形）均不消耗全局事件序号 S.seq，不扰动既有世界模拟的确定性序列",
    h15.sameEmpty && h15.sameDue && h15.doneN === 1 && h15.outcome === 'partialClarify', h15);

  // ---------- H16 运行时错误 ----------
  const h16 = await page.eval(`(function(){ return {uErr:HX.ud.errors.length, list:HX.ud.errors.slice(0,5)}; })()`);
  rec("H16 全程无运行时错误（HX.ud.errors 与页面异常均为空）", h16.uErr === 0 && page.errors.length === 0, { h16, pageErrors: page.errors.slice(0, 5) });

  writeFileSync(OUT + "/ud_history.json", JSON.stringify({ pass: res.filter(Boolean).length, total: res.length, detail, pageErrors: page.errors.slice(0, 8) }, null, 2), "utf8");
  console.log("SUMMARY probe-ud-history " + res.filter(Boolean).length + "/" + res.length);
}
