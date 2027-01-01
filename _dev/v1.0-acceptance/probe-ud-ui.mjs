// 第八阶段（71_historyui / 72_musicmood）· 旧事回溯界面、人生档案、人物卡旧账与音乐情绪线索 验收
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.ud&&HX.history&&HX.historyUi&&HX.mood&&HX.worldArc", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 800));
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.eval(`(function(){
    try{localStorage.clear();}catch(e){}
    startGame('county',515101,'P08'); G.queue=[]; G.screen=null;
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

  // 准备两桩旧事：一桩有材料+隐藏真相+未闻死讯的人，一桩已了结有参与者
  const prep = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    G.rank=0; G.energy=100;
    var r=T.mkEv({title:'那年冬天的反映材料', mt:'selective', extraNpcs:1, cause:'一份反映材料牵出的旧事', pcRole:'knower'});
    r.ev.unknown=['HIDDEN_TRUTH_XYZ 真正的幕后安排'];
    r.ev.truth='HIDDEN_TRUTH_XYZ';
    var doc=T.mkDoc(r.ev,{label:'当年的反映材料（原件）', mt:'selective', text:'这是一份当年归档的反映材料原文。'});
    var dead=r.picked[2];
    dead.tier='town'; dead.level=1; dead.title='副主任科员'; dead.terms=[]; dead.jur='外县'; dead.close=false;
    try{ delete G.rel[dead.id]; }catch(e){}
    npcDie(dead, new RNG(41), [], {causeKind:'longIllness', cause:'久病医治无效'});
    G.queue=[];
    var r2=T.mkEv({title:'当年那场会议', mt:'exaggerated', cause:'会上的一段争执'});
    window.__hxT.evA=r.ev.id; window.__hxT.evB=r2.ev.id; window.__hxT.deadId=dead.id;
    window.__hxT.a1=r.a.id; window.__hxT.b1=r.b.id; window.__hxT.doc1=doc.id;
    return {evA:r.ev.id, evB:r2.ev.id, dead:dead.id, doc:doc.id};
  })()`);

  // ---------- U1 干部档案三签不变 + 新增「旧事与人性」区块 ----------
  const u1 = await page.eval(`(function(){
    window._dosTab='over';
    openScreen('dossier');
    var sc=document.querySelector('.screen.dosx-screen');
    var tabs=[].slice.call(sc.querySelectorAll('.dz-tabs .dz-tab')).map(function(b){return b.textContent.replace(/[0-9]+/g,'').trim();});
    var block=sc.querySelector('[data-ocx-dos="1"]');
    var txt=block?block.innerText:'';
    return {tabsN:tabs.length, tabs:tabs.join('|'), onTabs:sc.querySelectorAll('.dz-tab.on').length, onPanels:sc.querySelectorAll('.dz-panel.on').length,
      hasBlock:!!block, hasArc:txt.indexOf('人生档案')>=0, hasDims:txt.indexOf('人性画像')>=0, hasDebt:txt.indexOf('旧事与旧账')>=0,
      hasBtn:!!(block&&block.querySelector('[data-ocx-open]')), secTxt:txt.slice(0,80)};
  })()`);
  rec("U1 干部档案仍保持三签结构（概览/身边人/名录与出身），概览内新增「旧事与人性」区块：人生档案、人性画像、旧事与旧账与入口按钮",
    u1.tabsN === 3 && u1.onTabs === 1 && u1.onPanels === 1 && u1.hasBlock && u1.hasArc && u1.hasDims && u1.hasDebt && u1.hasBtn, u1);

  // ---------- U2 点击入口按钮打开旧事回溯屏；隐藏真相不显示 ----------
  const u2 = await page.eval(`(function(){
    var btn=document.querySelector('.screen.dosx-screen [data-ocx-open]');
    if(!btn) return {noBtn:1};
    btn.click();
    var sc=document.querySelector('.screen.ocx-screen');
    if(!sc) return {noScreen:1, screen:G.screen};
    var txt=sc.innerText;
    var rows=sc.querySelectorAll('[data-ocx-case]').length;
    var stats=sc.querySelectorAll('.ocx-stat').length;
    return {screen:G.screen, rows:rows, stats:stats, hasTitle:txt.indexOf('旧事回溯')>=0, hasCase:txt.indexOf('那年冬天的反映材料')>=0,
      leak:txt.indexOf('HIDDEN_TRUTH_XYZ')>=0, txtLen:txt.length};
  })()`);
  rec("U2 点击「翻开旧事卷宗」进入旧事回溯屏（G.screen=oldcase）：目录列出旧事与统计，隐藏真相（ev.unknown/truth）绝不出现在界面",
    u2.screen === "oldcase" && u2.rows >= 2 && u2.stats === 4 && u2.hasTitle && u2.hasCase && u2.leak === false, u2);

  // ---------- U3 点击卷宗行 → 卷宗详情；人物近况遮罩、材料可读、行动按钮齐全 ----------
  const u3 = await page.eval(`(function(){
    var row=document.querySelector('[data-ocx-case="'+window.__hxT.evA+'"]');
    if(!row) return {noRow:1};
    row.click();
    var d=document.querySelector('[data-ocx-dossier="'+window.__hxT.evA+'"]');
    if(!d) return {noDossier:1};
    var txt=d.innerText;
    var deadEl=d.querySelector('[data-ocx-person="'+window.__hxT.deadId+'"]');
    var acts=d.querySelectorAll('[data-ocx-act]').length;
    var readBtn=d.querySelector('[data-ocx-act="readArchive"]');
    var docTxt=d.querySelector('[data-ocx-doc="'+window.__hxT.doc1+'"]');
    return {acts:acts, deadStatus:deadEl?deadEl.getAttribute('data-ocx-status'):'', deadTxt:deadEl?deadEl.innerText:'',
      hasUnknown:txt.indexOf('尚有 1 项当年未能确认')>=0, leak:txt.indexOf('HIDDEN_TRUTH_XYZ')>=0,
      hasKnown:txt.indexOf('当年卷宗所载')>=0, hasYour:txt.indexOf('你当年所知')>=0, hasRole:txt.indexOf('你当年的位置')>=0,
      hasDocText:docTxt?docTxt.innerText.indexOf('反映材料原文')>=0:false,
      readDisabled:!!(readBtn&&readBtn.disabled), readWhy:readBtn?readBtn.innerText:'',
      hasOutcomeSec:txt.indexOf('复查与结局')>=0, hasHistSec:txt.indexOf('办理记录')>=0};
  })()`);
  rec("U3 卷宗详情：九项行动按钮、当年卷宗所载/你当年所知/你当年的位置/复查与结局/办理记录齐备；未闻死讯者只显示「近况不明」，权限不足的调档按钮置灰并写明缺权限，隐藏真相仍不泄露",
    u3.acts === 9 && u3.deadStatus === "unheard" && u3.deadTxt.indexOf("近况不明") >= 0
    && u3.hasUnknown && u3.leak === false && u3.hasKnown && u3.hasYour && u3.hasRole && u3.hasDocText
    && u3.readDisabled && /权限|职位|不满足/.test(u3.readWhy) && u3.hasOutcomeSec && u3.hasHistSec, u3);

  // ---------- U4 真实点击「了解参与者现状」→ 状态更新为已去世并出现办理记录 ----------
  const u4 = await page.eval(`(function(){
    var btn=document.querySelector('[data-ocx-act="checkPeople"]');
    if(!btn) return {noBtn:1};
    var wasDisabled=btn.disabled;
    btn.click();
    var d=document.querySelector('[data-ocx-dossier="'+window.__hxT.evA+'"]');
    var deadEl=d?d.querySelector('[data-ocx-person="'+window.__hxT.deadId+'"]'):null;
    var banner=document.querySelector('[data-ocx-msg]');
    return {wasDisabled:wasDisabled, deadStatus:deadEl?deadEl.getAttribute('data-ocx-status'):'', deadTxt:deadEl?deadEl.innerText:'',
      banner:banner?banner.innerText.slice(0,60):'', hasFinding:!!(d&&d.querySelector('[data-ocx-finding="peopleChecked"]')),
      histTxt:d?d.innerText.indexOf('了解当年参与者的现状')>=0:false};
  })()`);
  rec("U4 真实点击卷宗内行动「了解参与者现状」：状态由近况不明更新为已去世，查证所得出现对应条目，办理记录与结果提示出现",
    u4.wasDisabled === false && u4.deadStatus === "dead" && /已去世/.test(u4.deadTxt) && u4.hasFinding && u4.histTxt && u4.banner.length > 0, u4);

  // ---------- U5 升到高位后行动真实开放；点击调档 → 查证所得新增条目 ----------
  const u5 = await page.eval(`(function(){
    G.rank=13; G.energy=100;
    render();
    var d=document.querySelector('[data-ocx-dossier="'+window.__hxT.evA+'"]');
    var readBtn=d?d.querySelector('[data-ocx-act="readArchive"]'):null;
    var enabled=!!(readBtn&&!readBtn.disabled);
    if(readBtn) readBtn.click();
    d=document.querySelector('[data-ocx-dossier="'+window.__hxT.evA+'"]');
    var f=d?d.querySelector('[data-ocx-finding="archiveRead"]'):null;
    var recheck=d?d.querySelector('[data-ocx-act="recheckEvidence"]'):null;
    return {enabled:enabled, hasArchiveFinding:!!f, fTxt:f?f.innerText.slice(0,60):'', recheckEnabled:!!(recheck&&!recheck.disabled)};
  })()`);
  rec("U5 升到高位后同一卷宗的调档/重新核验按钮真实解锁；点击调档后查证所得新增「调档」条目（权限真实驱动界面）",
    u5.enabled && u5.hasArchiveFinding && u5.fTxt.length > 4 && u5.recheckEnabled, u5);

  // ---------- U6 人生档案由真实经历生成（不是预设） ----------
  const u6 = await page.eval(`(function(){
    var U=HX.ud, H=HX.history, T=window.__hxT;
    G.rank=0;
    var a0=H.lifeArchive();
    var keys0=a0.entries.map(function(e){return e.key;});
    // 制造真实升职履历
    var r0=G.history[0].rank||0;
    G.history.push({year:G.year,age:G.age,rank:r0+2,title:'副科长',place:'县里',m:G.month||1});
    // 真实良知账（同时应触发被迫沉默情绪）
    U.logConscience('silence', T.a1, '你在会上没有替他说一句话');
    // 真实讣告记录（亲近之人）
    U.ensure().life.deaths[T.b1]={id:T.b1,name:'老同事',deadY:U.absY(),deadM:G.month||1,deathYm:U.ym(),kind:'longIllness',cause:'久病医治无效',group:'close',wasClose:true};
    var a1=H.lifeArchive();
    var byKey={}; a1.entries.forEach(function(e){byKey[e.key]=e;});
    // 人性画像
    var prof=H.conscienceProfile();
    // 档案区块重新渲染看是否带上新经历
    G.screen='dossier'; render();
    var dblk=document.querySelector('[data-ocx-dos="1"]');
    var dtxt=dblk?dblk.innerText:'';
    return {n0:a0.count, k0:keys0.join(','), n1:a1.count,
      hasPromo:!!byKey.firstPromotion, promoTitle:byKey.firstPromotion?byKey.firstPromotion.title:'',
      hasHard:!!byKey.firstHardChoice, hasLoss:!!byKey.firstLoss,
      hasEntered:!!byKey.entered, hasGrace:!!(byKey.firstGrace||Object.keys(byKey).some(function(k){return k.indexOf('grace_')===0;})),
      dimsSilence:prof.dims['沉默'], byPersonN:prof.byPerson.length,
      dossierHasPromo:dtxt.indexOf('第一次升职')>=0, dossierHasHard:dtxt.indexOf('第一次艰难选择')>=0};
  })()`);
  rec("U6 人生档案按实际经历生成：开局只有真实发生过的初入仕途；补入真实升职履历/沉默选择/亲近者讣告后，自动出现第一次升职、第一次艰难选择、第一次失去重要的人，干部档案区块同步显示",
    u6.hasEntered && !/firstPromotion/.test(u6.k0) && u6.n1 > u6.n0 && u6.hasPromo && u6.promoTitle === "第一次升职"
    && u6.hasHard && u6.hasLoss && u6.dimsSilence >= 1 && u6.byPersonN >= 1 && u6.dossierHasPromo && u6.dossierHasHard, u6);

  // ---------- U7 人物档案五签结构不变 + 旧事与旧账区块真实反映后台评价 ----------
  const u7 = await page.eval(`(function(){
    var T=window.__hxT;
    openPerson(T.a1);
    var m=document.querySelector('.person-modal.dz');
    if(!m) return {noModal:1};
    var tabs=[].slice.call(m.querySelectorAll('.dz-tab'));
    var lbl=tabs.map(function(x){return x.textContent.replace(/[0-9]+/g,'').trim();}).join('|');
    var pb=m.querySelector('[data-ocx-pb]');
    var v=HX.history.npcViewOfPc(T.a1);
    var txt=pb?pb.innerText:'';
    var res={tabN:tabs.length, labels:lbl, hasPb:!!pb, pbTxt:txt.slice(0,90),
      hasLabel:txt.indexOf(v.label)>=0, coop:v.cooperation, score:v.score, hasCoop:txt.indexOf('合作意愿')>=0};
    closePerson();
    return res;
  })()`);
  rec("U7 人物档案卡仍为五签（身份·评价|履历|记忆|关系|接触），底部追写「旧事与旧账」：直接读取 npcViewOfPc 的真实评价与合作意愿（沉默旧账已生效）",
    u7.tabN === 5 && u7.labels === "身份·评价|履历|记忆|关系|接触" && u7.hasPb && u7.hasLabel && u7.hasCoop && u7.score < 0, u7);

  // ---------- U8 旧事屏音乐：面对历史旧事 → 逻辑曲目 luomu-legacy ----------
  const u8 = await page.eval(`(function(){
    HX.mood.clear();
    G.rank=13; G.screen='oldcase'; render();
    var w=HX.musicdyn._want();
    return {id:w.id, reason:w.reason||''};
  })()`);
  rec("U8 旧事回溯屏触发「面对历史旧事」情绪曲：逻辑曲目 luomu-legacy（原声直接播、古风走索引翻译，缺素材回落原声）",
    u8.id === "luomu-legacy" && /旧事/.test(u8.reason), u8);

  // ---------- U9 人物离世：先留白再入曲，连续去世不重样 ----------
  const u9 = await page.eval(`(function(){
    var M=HX.mood, T=window.__hxT;
    M._reset(); M._setTiming(9000, 90000);
    G.screen=null; render();
    var before=HX.musicdyn._want().id;
    // 第一次离世：默认先静一静
    var d1=M.triggerDeath(T.a1,{causeKind:'longIllness'});
    var quiet=HX.musicdyn._want();
    // 直接进入匹配曲目（把留白设为 0）
    var t1=M.triggerDeath(T.a1,{causeKind:'longIllness',quietMs:0});
    var w1=HX.musicdyn._want();
    // 连续第二次离世（不同关系/不同人）
    var t2=M.triggerDeath(T.b1,{causeKind:'poison',quietMs:0});
    var w2=HX.musicdyn._want();
    // 清掉线索后回落场景曲
    M.clear();
    var back=HX.musicdyn._want().id;
    var st=M.status();
    M._reset();
    return {before:before, quietId:quiet.id, quietReason:quiet.reason||'', t1:t1.track, w1:w1.id, t2:t2.track, w2:w2.id,
      diff:t1.track!==t2.track, back:back, seq:st.deathSeq, cueKeys:st.cues.join(',')};
  })()`);
  rec("U9 人物离世音乐：先降环境音乐留白（want 返回空），留白后进入匹配曲目；连续两次去世曲目不同；余韵结束自动回落场景曲；十二类情绪线索登记齐全",
    u9.before === "shanhe" && u9.quietId === null && /静/.test(u9.quietReason) && u9.w1 && u9.w2 && u9.diff
    && u9.back === "shanhe" && u9.seq >= 2
    && ["entered","mentor","pressure","meeting","bossFall","silence","parting","death","recall","power","oldcase"].every(function(k){return u9.cueKeys.indexOf(k)>=0;}), u9);

  // ---------- U10 真实挂点：真实死亡（npcDie）触发留白；真实沉默触发被迫沉默曲 ----------
  const u10 = await page.eval(`(function(){
    var M=HX.mood, T=window.__hxT, U=HX.ud;
    M._reset(); M._setTiming(9000, 90000);
    G.screen=null; render();
    var pool=T.fresh();
    var p=pool.filter(function(x){return !window.__hxT.used[x.id];})[0]||pool[0];
    if(!p) return {noNpc:1};
    window.__hxT.used[p.id]=1;
    G.rel=G.rel||{}; G.rel[p.id]={like:85,trust:85};
    p.closeTag='family';
    npcDie(p, new RNG(77), [], {causeKind:'longIllness', cause:'久病医治无效'});
    G.queue=[];
    var c1=M.cue();
    var wq=HX.musicdyn._want();
    M.clear();
    // 真实良知账「选择沉默」→ 被迫沉默曲
    U.logConscience('silence', T.a1, '你又把话咽了回去');
    var c2=M.cue();
    var w2=HX.musicdyn._want();
    M.clear();
    var after=HX.musicdyn._want().id;
    return {deathCue:c1?c1.kind:'', deathTrack:c1?c1.track:'', quietId:wq.id, quietReason:wq.reason||'',
      silenceCue:c2?c2.kind:'', silenceId:w2.id, silenceReason:w2.reason||'', after:after};
  })()`);
  rec("U10 真实事件挂点：npcDie 真实死亡经 prepareDeath 触发离世情绪（先留白、带匹配曲目），真实 logConscience('silence') 触发「被迫沉默」曲 luomu-lonely；清掉线索后回落场景曲",
    u10.deathCue === "death" && !!u10.deathTrack && u10.quietId === null && /静/.test(u10.quietReason)
    && u10.silenceCue === "silence" && u10.silenceId === "luomu-lonely" && /沉默/.test(u10.silenceReason) && u10.after === "shanhe", u10);

  // ---------- U11 获得权力 / 初入仕途 / 领导失势 / 压力 情绪映射（真实月结与入仕挂点） ----------
  const u11 = await page.eval(`(function(){
    var M=HX.mood, U=HX.ud;
    M._reset(); M._setTiming(9000, 90000);
    G.screen=null; render();
    var rk=G.rank;
    var S=U.ensure(); S.mood.lastRank=rk;
    G.rank=rk+1;
    try{ U.tickMonth(); }catch(e){}
    var c1=M.cue();
    var w1=c1?HX.musicdyn._want().id:null;
    G.rank=rk; M.clear();
    // 初入仕途：入仕未满一年首次翻开干部档案
    S.mood.enteredPlayed=0;
    var pf=S.pcFirsts.entered;
    if(pf){ pf.y=U.absY(); pf.m=Math.max(1,(G.month||1)); }
    openScreen('dossier');
    var c2=M.cue();
    var w2=c2?HX.musicdyn._want().id:null;
    closeScreen(); M.clear();
    // 其余情绪映射（导师/压力/失势/回忆/离别）
    var maps={};
    ['mentor','pressure','bossFall','recall','parting','meeting'].forEach(function(k){ M.triggerCue(k); maps[k]=HX.musicdyn._want().id; M.clear(); });
    return {powerCue:c1?c1.kind:'', powerId:w1, enteredCue:c2?c2.kind:'', enteredId:w2, maps:maps};
  })()`);
  rec("U11 情绪映射真实触发：月结发现职级上升→获得权力 luomu-peak；入仕一年内首次翻开干部档案→初入仕途 luomu-ideal；导师/压力/失势/回忆/离别/会议各有对应曲目",
    u11.powerCue === "power" && u11.powerId === "luomu-peak" && u11.enteredCue === "entered" && u11.enteredId === "luomu-ideal"
    && u11.maps.mentor === "npc-mentor" && u11.maps.pressure === "luomu-blocked" && u11.maps.bossFall === "npc-boss-shadow"
    && u11.maps.recall === "luomu-regret" && u11.maps.parting === "luomu-ideal" && u11.maps.meeting === "meet-council", u11);

  // ---------- U12 音乐鉴赏室：配乐/操作音效/事件提示音三路独立管理 ----------
  const u12 = await page.eval(`(function(){
    openScreen('music');
    var box=document.querySelector('.mus-wrap .mx-set');
    var txt=box?box.innerText:'';
    var btn=box?box.querySelector('[data-mus-act="notifyOn"]'):null;
    var sl=box?box.querySelector('[data-mus-cfg="notifyVol"]'):null;
    var cards=document.querySelectorAll('.mus-card').length;
    var cfg0=HX.musicdyn.cfg();
    var g0=window.HX_NOTIFY_GATE?window.HX_NOTIFY_GATE().on:null;
    var before=HX.musicdyn.status();
    if(btn) btn.click();
    var cfg1=HX.musicdyn.cfg();
    var g1=window.HX_NOTIFY_GATE?window.HX_NOTIFY_GATE().on:null;
    var mid=HX.musicdyn.status();
    if(btn) btn.click();
    var cfg2=HX.musicdyn.cfg();
    return {hasBox:!!box, hasNotifyBtn:!!btn, hasSlider:!!sl, hasTxt:txt.indexOf('事件提示音')>=0,
      hasMusicBtn:!!box.querySelector('[data-mus-act="musicOn"]'), hasSfxBtn:!!box.querySelector('[data-mus-act="sfxOn"]'),
      cards:cards, cfg0:cfg0.notifyOn, g0:g0, off:cfg1.notifyOn===false&&g1===false, musicStill:cfg1.musicOn===true&&cfg1.sfxOn===true,
      onAgain:cfg2.notifyOn===true, playing:mid.playing};
  })()`);
  rec("U12 音乐鉴赏室三路独立：新增「事件提示音」开关与音量（HX_NOTIFY_GATE），关掉它不影响背景配乐与操作音效；鉴赏室 72 张曲目卡与既有控件不变",
    u12.hasBox && u12.hasNotifyBtn && u12.hasSlider && u12.hasTxt && u12.hasMusicBtn && u12.hasSfxBtn
    && u12.cards === 72 && u12.cfg0 === true && u12.g0 === true && u12.off && u12.musicStill && u12.onAgain && u12.playing, u12);

  // ---------- U13 真实截图 ----------
  let shots = [];
  try {
    await page.eval(`(function(){ openScreen('oldcase'); HX.historyUi.openCase(window.__hxT.evA); return true; })()`);
    await sleep(250);
    shots.push(await page.shot(OUT + "/ud_ui_oldcase.png"));
    await page.eval(`(function(){ window._dosTab='over'; openScreen('dossier'); return true; })()`);
    await sleep(250);
    shots.push(await page.shot(OUT + "/ud_ui_dossier.png"));
    await page.eval(`(function(){ openPerson(window.__hxT.a1); return true; })()`);
    await sleep(250);
    shots.push(await page.shot(OUT + "/ud_ui_person.png"));
    await page.eval(`(function(){ closePerson(); closeScreen(); G.screen=null; render(); return true; })()`);
  } catch (e) { shots.push("shotErr:" + e.message); }

  // ---------- U14 390 窄屏旧事屏不横向溢出 ----------
  await page.eval(`(function(){ openScreen('oldcase'); HX.historyUi.openCase(window.__hxT.evA); return true; })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const u14 = await page.eval(`(function(){
    var sc=document.querySelector('.screen.ocx-screen');
    var r=sc?sc.getBoundingClientRect():null;
    return {has:!!sc, sw:document.documentElement.scrollWidth, iw:innerWidth, ovf:document.documentElement.scrollWidth>innerWidth+1, w:r?Math.round(r.width):0};
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("U14 390 窄屏：旧事回溯屏与卷宗详情收在屏内，不横向溢出", u14.has && u14.w <= u14.iw && !u14.ovf, u14);

  // ---------- U15 文本质量：新界面无 AI 客服腔/系统提示腔 ----------
  const u15 = await page.eval(`(function(){
    openScreen('oldcase'); HX.historyUi.openCase(window.__hxT.evA);
    var sc=document.querySelector('.screen.ocx-screen');
    var txt=sc?sc.innerText:'';
    var bad=/尊敬的用户|亲爱的玩家|很高兴为您|感谢您的|系统提示|请点击|点击下方|亲，|小助手|为您服务|作为一个AI|欢迎使用/;
    var m=txt.match(bad);
    return {len:txt.length, bad:m?m[0]:'', hasPeriod:txt.indexOf('卷宗')>=0};
  })()`);
  rec("U15 新界面文案审查：无 AI 客服腔/系统提示腔字样，使用档案与旧事口吻", u15.len > 200 && !u15.bad && u15.hasPeriod, u15);

  // ---------- U16 错误为零 ----------
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  const udErr = await page.eval("(window.HX&&HX.ud&&HX.ud.errors)?HX.ud.errors.length:-1");
  rec("U16 控制台与 UD 错误记录为零", errs.length === 0 && udErr === 0, { pageErrors: errs.slice(0, 3), udErrors: udErr });

  const passed = res.filter(Boolean).length;
  const summary = "SUMMARY probe-ud-ui " + passed + "/" + res.length;
  writeFileSync(OUT + "/ud_ui.json", JSON.stringify({ summary, passed, total: res.length, prep, shots, detail }, null, 2));
  console.log(summary);
  console.log("SHOTS " + shots.join(" | "));
}
