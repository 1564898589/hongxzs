// 第六阶段（60_life）· 人生/退休/生离死别/回忆/关系史/档案分层获知 验收
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.ud&&HX.life&&HX.worldArc", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 600));
  };
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  await page.eval(`(function(){
    try{localStorage.clear();}catch(e){}
    startGame('county',515007,'P06'); G.queue=[]; G.screen=null;
    HX.story.ensure(); render();
    return true;
  })()`);

  // ---------- L1 死因显式分类 ----------
  const l1 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), out={};
    function fresh(){
      return G.world.npcs.filter(function(x){
        return x&&!x.fixed&&!x.villain&&!x.biz&&x.alive!==false&&x.status==='active'&&!x.close&&x.tier!=='state'&&x.level<6
          &&(!G.leadership||!G.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}));
      });
    }
    var pool=fresh(), kinds=['oldAge','longIllness','suddenIllness','accident','overwork'], res={};
    for(var i=0;i<kinds.length&&i<pool.length;i++){
      var p=pool[i], o=[];
      var opt={causeKind:kinds[i]};
      if(kinds[i]==='accident') opt.cause='外出途中遭遇意外事故，不幸身亡';
      npcDie(p,new RNG(101+i),o,opt);
      var d=S.life.deaths[p.id];
      res[kinds[i]]={dk:p.deathKind,dc:p.deathCause||'',kind:d?d.kind:'',tk:d?d.trueKind:'',steps:d&&d.tenSteps?d.tenSteps.length:0,dead:p.alive===false&&p.status==='dead',outTxt:o&&o[0]?o[0].text:''};
    }
    var pv=pool[kinds.length];
    if(pv){
      npcDie(pv,new RNG(77),[],{causeKind:'poison',cause:'突发急症，经抢救无效'});
      var dv=S.life.deaths[pv.id];
      res.poison={dk:pv.deathKind,dc:pv.deathCause||'',kind:dv?dv.kind:'',tk:dv?dv.trueKind:'',steps:dv&&dv.tenSteps?dv.tenSteps.length:0};
    }
    var first=pool[0]&&S.life.deaths[pool[0].id];
    var stepKeys=first?first.tenSteps.map(function(x){return x.key;}).join(','):'';
    var phrase={};
    ['oldAge','longIllness','suddenIllness','accident'].forEach(function(k){ phrase[k]=L.prepareDeathPublicKind({id:'t_'+k,age:70,health:50},{causeKind:k}); });
    phrase.funeral=L.funeralCausePhrase(pool[0]);
    return {res:res,stepKeys:stepKeys,phrase:phrase,byKind:S.life.stats.byKind,deathsN:S.life.stats.deaths};
  })()`);
  const l1ok = l1.res && ['oldAge', 'longIllness', 'suddenIllness', 'accident', 'overwork'].every(k =>
      l1.res[k] && l1.res[k].dk === k && l1.res[k].kind === k && l1.res[k].tk === k && !!l1.res[k].dc && l1.res[k].steps === 10 && l1.res[k].dead && /走了/.test(l1.res[k].outTxt || ''))
    && l1.res.poison && l1.res.poison.dk === 'suddenIllness' && l1.res.poison.kind === 'suddenIllness' && l1.res.poison.tk === 'poison'
    && l1.res.poison.dc === '突发急症，经抢救无效' && l1.res.poison.steps === 10
    && /trigger/.test(l1.stepKeys) && /knowTiming/.test(l1.stepKeys) && /cause/.test(l1.stepKeys) && /archive/.test(l1.stepKeys) && /cease/.test(l1.stepKeys)
    && !!l1.phrase.oldAge && !!l1.phrase.longIllness && !!l1.phrase.suddenIllness && !!l1.phrase.accident
    && l1.phrase.oldAge !== l1.phrase.longIllness && l1.phrase.funeral
    && l1.byKind.oldAge >= 1 && l1.byKind.longIllness >= 1 && l1.byKind.suddenIllness >= 1 && l1.byKind.accident >= 1 && l1.byKind.overwork >= 1;
  rec("L1 死因显式分类：五类死因 + 暗害公开表述/内部真值分离（poison→公开 suddenIllness、真值 poison），十步流程与分类统计齐全", l1ok, l1);

  // ---------- L2 死后状态 / 十步补全 / 权限归零 / 档案保留 ----------
  const l2 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), out={};
    var p=G.world.npcs.filter(function(x){
      return x&&x.alive!==false&&x.status==='active'&&!x.close&&!x.fixed&&!x.villain&&!x.biz&&x.tier!=='state'&&x.level<6&&!S.life.deaths[x.id]
        &&(!G.leadership||!G.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}));
    })[0];
    var o=[]; npcDie(p,new RNG(5),o,{causeKind:'longIllness',cause:'久病医治无效'});
    var d=S.life.deaths[p.id];
    var pw=HX.ud.power.powerOf(p), fs=0;
    if(pw&&pw.formal)for(var k in pw.formal)fs+=pw.formal[k]||0;
    var wrec=HX.worldArc.record(p.id);
    var inWorld=G.world.npcs.indexOf(p)>=0;
    var step7=d&&d.tenSteps&&d.tenSteps[6]?d.tenSteps[6].text:'';
    var step8=d&&d.tenSteps&&d.tenSteps[7]?d.tenSteps[7].text:'';
    var enriched=!!(d&&d.enriched);
    npcDie(p,new RNG(6),o);
    return {id:p.id,dead:p.alive===false&&p.status==='dead',inWorld:inWorld,rec:!!wrec&&!!wrec.death,cause:wrec&&wrec.death?wrec.death.cause:'',
      steps:d?d.tenSteps.length:0,enriched:enriched,step7:step7,step8:step8,formalSum:fs,outN:o.length,deathsN:S.life.stats.deaths};
  })()`);
  rec("L2 死后流程：alive=false/status=dead、正式权限归零、名册与档案永久保留、十步流程 10 步且讣告结算后补全（不重复记死）",
    l2.dead && l2.inWorld && l2.rec && l2.cause === '久病医治无效' && l2.steps === 10 && l2.enriched
    && /正式权限/.test(l2.step7) && /归零/.test(l2.step7) && /未在全局报纸公开发讣告|公开讣告/.test(l2.step8)
    && l2.formalSum === 0 && l2.outN === 1, l2);

  // ---------- L3 按亲疏分级获知（close/public 立即全知；circle/edge 延迟、含糊、不泄露） ----------
  const l3 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), out={};
    var DD=S.life.deaths||{};
    function fresh(){
      return G.world.npcs.filter(function(x){
        return x&&x.alive!==false&&x.status==='active'&&!x.close&&!x.fixed&&!x.villain&&!x.biz&&x.tier!=='state'&&x.level<6&&!DD[x.id]
          &&(!G.leadership||!G.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}));
      });
    }
    var b=G.npc&&G.npc.boss?findNpc(G.npc.boss.wid):null;
    if(!b){ var c0=fresh()[0]; c0.close=true; c0.closeTag='boss'; G.npc.boss={name:c0.name,wid:c0.id,role:c0.title,trait:c0.trait}; b=c0; }
    var bRel=G.rel[b.id]||{}; bRel.like=60; bRel.trust=60; bRel.known=10; G.rel[b.id]=bRel; b.close=true;
    var ob=[]; npcDie(b,new RNG(11),ob,{causeKind:'suddenIllness',cause:'突发心梗，经抢救无效'});
    var db=S.life.deaths[b.id];
    out.close={id:b.id,group:db.group,heard:db.heard,causeKnown:db.causeKnown,level:db.detailLevel,outTxt:ob[0]?ob[0].text:'',outN:ob.length};

    var pp=fresh().filter(function(x){return x.tier==='prov'||x.level>=5;})[0];
    if(pp){
      pp.close=false; var op=[]; npcDie(pp,new RNG(12),op,{causeKind:'oldAge',cause:'年老体衰，寿终正寝'});
      var dp=S.life.deaths[pp.id];
      out.public={id:pp.id,group:dp.group,heard:dp.heard,causeKnown:dp.causeKnown,level:dp.detailLevel,outTxt:op[0]?op[0].text:'',outN:op.length};
    }

    var pc=fresh().filter(function(x){return x.tier!=='prov'&&x.level<5&&x.tier!=='city';})[0];
    pc.tier='town'; pc.level=1; pc.title='副主任科员'; pc.terms=[]; pc.jur='外县'; pc.close=false;
    G.rel[pc.id]={known:6,like:8,trust:5,favor:0,fear:0};
    var oc=[]; npcDie(pc,new RNG(13),oc,{causeKind:'longIllness',cause:'旧疾复发，经多方医治无效'});
    var dc=S.life.deaths[pc.id];
    var filtC=L.filterYearOut([{kind:'death',depth:0,related:[pc.id],text:'x'},{kind:'fall',depth:0,related:[pc.id],text:'y'}]);
    out.circle={id:pc.id,group:dc.group,heard:dc.heard,causeKnown:dc.causeKnown,delay:dc.delayMonths,inQueue:dc.inQueue,dueYm:dc.dueYm,nowYm:HX.ud.ym(),
      outN:oc.length,filtN:filtC.length,filtKinds:filtC.map(function(x){return x.kind;}).join(','),realCause:dc.cause};
    var g0=G.year,m0=G.month;
    var tgt=dc.dueYm; G.year=Math.floor((tgt-1)/12); G.month=((tgt-1)%12)+1;
    var del=L.deliverDue(); var vc=L.viewForPlayer(pc.id);
    out.circleAfter={del:del,heard:dc.heard,causeKnown:dc.causeKnown,level:dc.detailLevel,missed:dc.missedFarewell,vCause:vc.cause,vVague:vc.vagueCause,vLevel:vc.detailLevel,vSummary:vc.summary};
    G.year=g0; G.month=m0;

    var pe=fresh().filter(function(x){
      if(x.id===pc.id||x.tier==='prov'||x.level>=5||x.tier==='city')return false;
      if(typeof bondBetween==='function'&&bondBetween('pc',x.id))return false;
      return true;
    })[0];
    pe.tier='town'; pe.level=1; pe.title='科员'; pe.terms=[]; pe.jur='外县'; pe.close=false; pe.home='远乡'; pe.place='远乡';
    delete G.rel[pe.id];
    try{ if(G.story&&G.story.mem) delete G.story.mem[pe.id]; }catch(eE){}
    var oe=[]; npcDie(pe,new RNG(14),oe,{causeKind:'accident',cause:'外出途中遭遇意外事故，不幸身亡'});
    var de=S.life.deaths[pe.id];
    out.edge={id:pe.id,group:de.group,heard:de.heard,delay:de.delayMonths,inQueue:de.inQueue,dueYm:de.dueYm,outN:oe.length};
    var tgt2=de.dueYm; G.year=Math.floor((tgt2-1)/12); G.month=((tgt2-1)%12)+1;
    var del2=L.deliverDue(); var ve=L.viewForPlayer(pe.id);
    out.edgeAfter={del:del2,heard:de.heard,causeKnown:de.causeKnown,level:de.detailLevel,missed:de.missedFarewell,vCause:ve.cause,vSummary:ve.summary};
    G.year=g0; G.month=m0;
    return out;
  })()`);
  const l3ok = l3.close && l3.close.group === 'close' && l3.close.heard === true && l3.close.causeKnown === true && l3.close.level === 'full'
      && /走了/.test(l3.close.outTxt) && /突发心梗，经抢救无效/.test(l3.close.outTxt) && /家里人托人捎话/.test(l3.close.outTxt)
    && l3.public && l3.public.group === 'public' && l3.public.heard === true && l3.public.causeKnown === true && l3.public.level === 'public'
      && /年老体衰，寿终正寝/.test(l3.public.outTxt)
    && l3.circle && l3.circle.group === 'circle' && l3.circle.heard === false && l3.circle.causeKnown === false && l3.circle.inQueue === true
      && l3.circle.delay >= 2 && l3.circle.delay <= 5 && l3.circle.outN === 1 && l3.circle.filtN === 1 && l3.circle.filtKinds === 'fall'
    && l3.circleAfter.del >= 1 && l3.circleAfter.heard === true && l3.circleAfter.causeKnown === false && l3.circleAfter.level === 'vague'
      && l3.circleAfter.missed === true && l3.circleAfter.vCause === null && !!l3.circleAfter.vVague
      && (l3.circleAfter.vSummary || '').indexOf('突发心梗，经抢救无效') < 0
    && l3.edge && l3.edge.group === 'edge' && l3.edge.heard === false && l3.edge.inQueue === true && l3.edge.delay >= 8 && l3.edge.delay <= 36 && l3.edge.outN === 1
    && l3.edgeAfter.del >= 1 && l3.edgeAfter.heard === true && l3.edgeAfter.causeKnown === false && l3.edgeAfter.level === 'archive'
      && l3.edgeAfter.missed === true && l3.edgeAfter.vCause === null && (l3.edgeAfter.vSummary || '').indexOf('意外') < 0;
  rec("L3 分级获知：亲近/公开层级当月即知真实死因；同系统熟人滞后 2–5 月且只知大概（causeKnown=false）、边缘关系滞后 8–36 月仅见卒年，未投递前 filterYearOut 拦截风闻", l3ok, l3);

  // ---------- L4 档案惰性发现 ----------
  const l4 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), DD=S.life.deaths||{};
    var pe=G.world.npcs.filter(function(x){
      if(!x||x.alive===false||x.status!=='active'||x.close||x.fixed||x.villain||x.biz||x.tier==='state'||x.level>=6||DD[x.id])return false;
      if(G.leadership&&G.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}))return false;
      if(x.tier==='prov'||x.tier==='city')return false;
      if(typeof bondBetween==='function'&&bondBetween('pc',x.id))return false;
      return true;
    })[0];
    pe.tier='town'; pe.level=1; pe.title='科员'; pe.terms=[]; pe.jur='外县'; pe.close=false; pe.home='远乡'; pe.place='远乡';
    delete G.rel[pe.id];
    try{ if(G.story&&G.story.mem) delete G.story.mem[pe.id]; }catch(eE){}
    npcDie(pe,new RNG(21),[],{causeKind:'longIllness',cause:'测试罕见死因X9'});
    var wrec=HX.worldArc.record(pe.id);
    var av0=L.archiveViewOf(pe.id,wrec);
    var v0=L.viewForPlayer(pe.id);
    var n0=(S.life.stats&&S.life.stats.archiveDiscovered)||0;
    var v1=L.viewForPlayer(pe.id,{inspect:true});
    var n1=(S.life.stats&&S.life.stats.archiveDiscovered)||0;
    var v1b=L.viewForPlayer(pe.id,{inspect:true});
    var n2=(S.life.stats&&S.life.stats.archiveDiscovered)||0;
    var av1=L.archiveViewOf(pe.id,wrec);
    var d=S.life.deaths[pe.id];
    return {id:pe.id,name:pe.name,
      av0Heard:av0.heard,av0Row:av0.rowText,av0Status:av0.statusText,av0Banner:av0.showObitBanner,
      v0Heard:v0.heard,
      v1Heard:v1.heard,v1Cause:v1.cause,v1CauseKnown:v1.causeKnown,v1Level:v1.detailLevel,v1Missed:v1.missedFarewell,v1Sum:v1.summary,
      n0:n0,n1:n1,n2:n2,delivered:d.delivered,level:d.detailLevel,
      av1Heard:av1.heard,av1CauseKnown:av1.causeKnown,av1Row:av1.rowText,av1Kv:av1.deathKv,av1Note:av1.deathNote,av1Banner:av1.showObitBanner,
      realCause:d.cause
    };
  })()`);
  rec("L4 档案惰性发现：未主动查档前 heard=false 不显示卒年；查档一次才记卒年（detailLevel=archive、causeKnown=false、错过送别），再次查档不重复计数",
    l4.av0Heard === false && l4.av0Row === '' && l4.av0Banner === false && l4.v0Heard === false
    && l4.v1Heard === true && l4.v1Cause === null && l4.v1CauseKnown === false && l4.v1Level === 'archive' && l4.v1Missed === true
    && l4.n1 === l4.n0 + 1 && l4.n2 === l4.n1 && l4.delivered === true
    && l4.av1Heard === true && l4.av1CauseKnown === false && /年逝世/.test(l4.av1Row) && /具体逝世原因你尚未得知/.test(l4.av1Kv)
    && l4.av1Note.indexOf('测试罕见死因X9') < 0 && l4.realCause === '测试罕见死因X9', l4);

  // ---------- L5 worldArc UI 未获知不泄露真实死因；已获知显示真实死因 ----------
  await page.eval("(function(){openScreen('worldarc');return true;})()");
  await page.waitFor("document.querySelector('.wa-wrap')", 8000);
  await sleep(200);
  const l5a = await page.eval(`(function(){
    HX.worldArc.setTab('people');
    var S=HX.ud.ensure(), DD=S.life.deaths||{}, g=window.G;
    var u=g.world.npcs.filter(function(x){
      if(!x||x.alive===false||x.status!=='active'||x.close||x.fixed||x.villain||x.biz||x.tier==='state'||x.level>=6||DD[x.id])return false;
      if(g.leadership&&g.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}))return false;
      if(x.tier==='prov'||x.tier==='city')return false;
      if(typeof bondBetween==='function'&&bondBetween('pc',x.id))return false;
      return true;
    })[0];
    u.tier='town';u.level=1;u.title='科员';u.terms=[];u.jur='外县';u.close=false;u.home='远乡';u.place='远乡';
    delete g.rel[u.id];
    try{ if(g.story&&g.story.mem) delete g.story.mem[u.id]; }catch(eE){}
    npcDie(u,new RNG(22),[],{causeKind:'longIllness',cause:'未闻罕见死因Z7'});
    HX.worldArc.setQ(u.name);
    var row=document.querySelector('.wa-row[data-id="'+u.id+'"]');
    var rowTxt=row?row.textContent:'';
    return {id:u.id,hasRow:!!row,rowTxt:rowTxt,leak:rowTxt.indexOf('未闻罕见死因Z7')>=0,hasDeath:rowTxt.indexOf('年逝世')>=0};
  })()`);
  await page.eval("(function(){HX.worldArc.setQ('');return true;})()");
  await sleep(150);
  await page.eval(`(function(){HX.worldArc.view(${JSON.stringify(l4.id)});return true;})()`);
  await sleep(250);
  const l5b = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    return {len:t.length,leak:t.indexOf('测试罕见死因X9')>=0,hasDead:t.indexOf('已故')>=0,
      hasMasked:t.indexOf('具体逝世原因你尚未得知')>=0||t.indexOf('具体情形你尚未打听清楚')>=0,
      hasAfter:t.indexOf('身后与反响')>=0,hasNews:t.indexOf('相关新闻')>=0};
  })()`);
  await page.eval(`(function(){HX.worldArc.view(${JSON.stringify(l3.close.id)});return true;})()`);
  await sleep(250);
  const l5c = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    return {len:t.length,hasCause:t.indexOf('突发心梗，经抢救无效')>=0,hasAfter:t.indexOf('身后与反响')>=0,hasFam:t.indexOf('王氏')>=0||t.indexOf('家属')>=0};
  })()`);
  rec("L5 世界档案界面分层：未获知者列表不写卒年；打开其档案只显示「已故」与含糊说明，绝不泄露真实死因；亲近/公开逝者则显示真实死因与身后反响",
    l5a.hasRow && l5a.leak === false && l5a.hasDeath === false
    && l5b.len > 100 && l5b.leak === false && l5b.hasDead === true && l5b.hasMasked === true && l5b.hasAfter === true && l5b.hasNews === true
    && l5c.hasCause === true && l5c.hasAfter === true, { l5a, l5b, l5c });

  // ---------- L6 分化反响 ----------
  const l6 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), g=window.G;
    var act=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.fixed&&!x.biz;});
    var cnt={}; act.forEach(function(x){cnt[x.tier]=(cnt[x.tier]||0)+1;});
    var bestTier=null,bestN=0; for(var k in cnt) if(cnt[k]>bestN){bestN=cnt[k];bestTier=k;}
    var p=act.filter(function(x){return x.tier===bestTier&&!x.close&&!x.villain&&x.id!==G.npc.boss&&x.id!==G.npc.rival;})[0];
    var rival=act.filter(function(x){return x.id!==p.id&&x.tier===p.tier;})[0];
    var ally=act.filter(function(x){return x.id!==p.id&&x.id!==rival.id&&x.tier===p.tier;})[1];
    var deadCol=act.filter(function(x){return x.id!==p.id&&x.id!==rival.id&&x.id!==ally.id;})[2];
    var S0=HX.story.ensure(); S0.kin=S0.kin||{};
    S0.kin[p.id]={spouse:{name:'王氏',age:55},children:[{name:'小强',age:20}],parents:{alive:false}};
    g.world.bonds.push({a:p.id,b:rival.id,type:'rival',w:0.8});
    g.world.bonds.push({a:p.id,b:ally.id,type:'ally',w:0.7});
    g.world.bonds.push({a:p.id,b:deadCol.id,type:'colleague',w:0.6});
    deadCol.alive=false; deadCol.status='dead';
    p.tier=bestTier; p.title='副职'; p.level=(typeof TIER_LEVEL!=='undefined'&&TIER_LEVEL[bestTier])||3; p.close=false;
    npcDie(p,new RNG(31),[],{causeKind:'longIllness',cause:'久病医治无效'});
    var wrec=HX.worldArc.record(p.id);
    var rcs=wrec&&wrec.reactions?wrec.reactions:[];
    var txt=rcs.map(function(x){return (x.type||'')+':'+(x.name||'')+':'+(x.text||'');}).join('|');
    var fam=rcs.filter(function(x){return x.type==='family';});
    var riv=rcs.filter(function(x){return x.type==='rival';});
    var suc=rcs.filter(function(x){return x.type==='succession';});
    var rec2=L.buildReactions(p,{faction:'清流'},g);
    var hasFac=rec2.some(function(x){return x.type==='faction'&&/清流/.test(x.text||'');});
    return {n:rcs.length,txt:txt,
      hasFam:fam.some(function(x){return /王氏/.test(x.text||'');})&&fam.some(function(x){return /小强/.test(x.text||'');}),
      hasRival:riv.length>=1&&riv.some(function(x){return /没有去吊唁|政敌|不对付|没露面/.test(x.text||'');}),
      rivalPositive:riv.some(function(x){return /前往吊唁，送了最后一程/.test(x.text||'');}),
      deadLeak:txt.indexOf(deadCol.name)>=0,
      sucN:suc.length,hasFac:hasFac};
  })()`);
  rec("L6 身后反响分化：按真实家庭账写家属悼念；政敌不吊唁只按官样文章/沉默；已故者不出现在吊唁名单；在职逝者引发同层争位；派系表态按真实派系",
    l6.hasFam && l6.hasRival && l6.rivalPositive === false && l6.deadLeak === false && l6.sucN >= 1 && l6.hasFac, l6);

  // ---------- L7 回忆引擎 + 重逢场景真实化 ----------
  const l7 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), g=window.G;
    var n=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.fixed&&!x.biz&&!x.villain&&x.id!==G.npc.boss;})[0];
    var n0=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&x.id!==n.id&&!x.fixed&&!x.biz&&!x.villain&&x.id!==G.npc.boss;})[0];
    var origDeeds=HX.patron&&HX.patron.deedsOf;
    if(HX.patron) HX.patron.deedsOf=function(){return [];};
    function wipe(x){
      x.mem=[]; x.lifeEv=[];
      if(S.mem) delete S.mem[x.id];
      if(S.relLog) delete S.relLog[x.id];
      if(S.relFirsts) delete S.relFirsts[x.id];
      if(g.story&&g.story.mem) delete g.story.mem[x.id];
      if(g.rel) delete g.rel[x.id];
    }
    wipe(n); wipe(n0);
    var rf0=L.recallFacts(n);
    n.mem=[{text:'那年汛期他和你一起守了三天三夜的大堤',year:g.year,month:1,cls:'good'}];
    var rf1=L.recallFacts(n);
    var c=HX.story.ctx();
    var t1=L.reunionSceneBind({close:[{n:n,role:'老同事'}]});
    var txt1=L.reunionSceneText(t1);
    var ch1=L.reunionSceneChoices(t1);
    var t0=L.reunionSceneBind({close:[{n:n0,role:'老同事'}]});
    var txt0=L.reunionSceneText(t0);
    var leak=function(s){return /[{][A-Z_]+[}]/.test(String(s||''));};
    if(HX.patron) HX.patron.deedsOf=origDeeds;
    return {
      nId:n.id,
      rf0Has:rf0.hasMaterial,rf0Line:rf0.line,rf0NoFake:rf0.line.indexOf('熬夜写材料')<0,
      rf1Has:rf1.hasMaterial,rf1Line:rf1.line,rf1Real:rf1.line.indexOf('守了三天三夜的大堤')>=0,
      t1Name:t1.NAME===n.name,t1Has:t1.HAS_MAT,t1Mem:t1.MEM_T,
      txt1Name:txt1.indexOf(n.name)>=0,txt1Leak:leak(txt1),txt1Real:txt1.indexOf('守了三天三夜的大堤')>=0,
      ch1N:ch1.length,ch1Meta:ch1[0]&&ch1[0].v9&&ch1[0].v9.schedule&&ch1[0].v9.schedule.meta?ch1[0].v9.schedule.meta.npcId:'',
      ch1Book:ch1[0]&&ch1[0].v9&&ch1[0].v9.schedule&&ch1[0].v9.schedule.meta?String(ch1[0].v9.schedule.meta.bookedYm||''):'',
      ch1NoFake:JSON.stringify(ch1).indexOf('熬夜写材料')<0,
      t0Has:t0.HAS_MAT,t0Mem:t0.MEM_T,txt0NoFake:txt0.indexOf('熬夜写材料')<0,txt0Leak:leak(txt0)
    };
  })()`);
  rec("L7 回忆引擎不编造：无素材时明写「想不起」且不出现「熬夜写材料」；有真实 mem 时引用原文；重逢场景姓名/旧事/留约对象全部真实且无占位符泄漏",
    l7.rf0Has === false && /想不起/.test(l7.rf0Line) && l7.rf0NoFake
    && l7.rf1Has === true && l7.rf1Real
    && l7.t1Name === true && l7.t1Has === 1 && l7.t1Mem.indexOf('守了三天三夜的大堤') >= 0
    && l7.txt1Name === true && l7.txt1Leak === false && l7.txt1Real === true
    && l7.ch1N === 3 && l7.ch1Meta === l7.nId && l7.ch1Book !== '' && l7.ch1NoFake
    && l7.t0Has === 0 && /想不起/.test(l7.t0Mem) && l7.txt0NoFake && l7.txt0Leak === false, l7);

  // ---------- L8 重逢留约：活/死两套文案与选项 ----------
  const l8 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), g=window.G;
    var n=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.fixed&&!x.biz&&!x.villain;})[0];
    n.mem=[{text:'当年一起在防汛指挥部熬过几个通宵',year:g.year,month:1,cls:'good'}];
    var nowYm=HX.ud.ym();
    var b1=L.reunionLaterBind({},{npcId:n.id,bookedYm:String(nowYm-24)});
    var c1=L.reunionLaterChoices(b1);
    var n2=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&x.id!==n.id&&!x.fixed&&!x.biz&&!x.villain&&!x.close;})[0];
    npcDie(n2,new RNG(41),[],{causeKind:'longIllness',cause:'久病医治无效'});
    var b2=L.reunionLaterBind({},{npcId:n2.id,bookedYm:String(nowYm-24)});
    var c2=L.reunionLaterChoices(b2);
    return {aliveDead:b1.DEAD,aliveOut:b1.OUT,aliveWhy:b1.WHY,aliveN:c1.length,aliveName:c1[0].v9.chron.text.indexOf(n.name)>=0,
      deadDead:b2.DEAD,deadOut:b2.OUT,deadWhy:b2.WHY,deadLine:b2.LINE,deadN:c2.length,deadChron0:c2[0].v9.chron.title,deadNpc:b2.NPC_ID};
  })()`);
  rec("L8 说好再聚的那顿饭：人在→「拖了两年才成行」+ 三项；人已不在→「没能吃成」+ 讣告说明 + 两项（送还照片/迟到的花圈）",
    l8.aliveDead === 0 && /拖了两年才成行/.test(l8.aliveOut) && l8.aliveN === 3 && l8.aliveName === true
    && l8.deadDead === 1 && /没能吃成/.test(l8.deadOut) && /讣告/.test(l8.deadWhy) && l8.deadN === 2 && l8.deadChron0 === '送还照片' && !!l8.deadNpc, l8);

  // ---------- L9 退休：幂等、权限归零、私交保留、身边人与领导名单无残留、学生池过滤 ----------
  const l9 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), g=window.G;
    var p=g.world.npcs.filter(function(x){
      return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.fixed&&!x.biz&&!x.villain&&!x.close&&x.tier!=='state'
        &&(!g.leadership||!g.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}));
    })[0];
    g.rel[p.id]={known:12,like:30,trust:30,favor:0,fear:0};
    g.world.bonds.push({a:'pc',b:p.id,type:'patron',w:0.7});
    var stu0=studentsInPost().some(function(x){return x.id===p.id;});
    g.npc.boss={name:p.name,wid:p.id,role:p.title,trait:p.trait};
    p.close=true; p.closeTag='boss';
    g.leadership=g.leadership||[]; g.leadership.push({post:'测试岗',npc:p});
    delete p.home;
    var out=[]; npcRetire(p,null,out);
    var outN1=out.length;
    var lr=L.retireLifeOf(p.id);
    var hr=(p.lifeEv||[]).filter(function(e){return e&&e.k==='homeRetire';});
    var hrHome=p.place||p.jur||'原籍';
    npcRetire(p,null,out);
    var hr2=(p.lifeEv||[]).filter(function(e){return e&&e.k==='homeRetire';});
    var pw=HX.ud.power.powerOf(p), fs=0; if(pw&&pw.formal)for(var k in pw.formal)fs+=pw.formal[k]||0;
    var cp=closePeople();
    var stu1=studentsInPost().some(function(x){return x.id===p.id;});
    var lbOk=safeBuildLeadership()===true;
    var lbHas=(g.leadership||[]).some(function(l){return l.npc&&l.npc.id===p.id;});
    return {id:p.id,status:p.status,retY:p.retireYear||0,outN1:outN1,outN2:out.length,
      hrN:hr.length,hrN2:hr2.length,hrTxt:hr[0]?hr[0].t:'',hrHome:hrHome,
      retireTrack:!!lr&&lr.months>=0,relLike:g.rel[p.id]?g.rel[p.id].like:null,formalSum:fs,
      bossChanged:g.npc.boss&&g.npc.boss.wid!==p.id,cpAllActive:cp.length>0&&cp.every(function(x){return x.status==='active';}),cpHasP:cp.some(function(x){return x.id===p.id;}),
      stu0:stu0,stu1:stu1,lbOk:lbOk,lbHas:lbHas};
  })()`);
  rec("L9 退休：retireYear/homeRetire 幂等且 home 有兜底、退休生活追踪入账、正式权限恒 0、私交保留；身边人/学生池不再引用退休者，领导名单重挂后无其席位",
    l9.status === 'retire' && l9.retY > 0 && l9.outN1 === 1 && l9.outN2 === 1 && l9.hrN === 1 && l9.hrN2 === 1
    && l9.hrTxt.indexOf(l9.hrHome) >= 0 && l9.retireTrack === true && l9.relLike === 30 && l9.formalSum === 0
    && l9.bossChanged === true && l9.cpAllActive === true && l9.cpHasP === false
    && l9.stu0 === true && l9.stu1 === false && l9.lbOk === true && l9.lbHas === false, l9);

  // ---------- L10 退休后月度模拟 ----------
  const l10 = await page.eval(`(function(){
    var L=HX.life, S=HX.ud.ensure(), g=window.G;
    var p=g.world.npcs.filter(function(x){return x&&x.id===${JSON.stringify(l9.id)};})[0];
    var act=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.biz&&x.id!==p.id&&x.age<50;});
    var col=act[0], st=act[1]||act[0];
    g.world.bonds.push({a:p.id,b:col.id,type:'colleague',w:0.85});
    g.world.bonds.push({a:p.id,b:st.id,type:'patron',w:0.85});
    var startYm=HX.ud.ym();
    for(var i=0;i<36;i++){
      g.month=(g.month%12)+1; if(g.month===1)g.year++;
      HX.ud.tickMonth();
    }
    var lr=L.retireLifeOf(p.id)||{months:0,log:[],contacts:0,guides:0};
    var pw=HX.ud.power.powerOf(p), fs=0; if(pw&&pw.formal)for(var k in pw.formal)fs+=pw.formal[k]||0;
    return {months:lr.months,logN:(lr.log||[]).length,contacts:lr.contacts||0,guides:lr.guides||0,
      kinds:(lr.log||[]).map(function(x){return x.kind;}).join(','),sample:(lr.log&&lr.log[0])?lr.log[0].text:'',
      formalSum:fs,status:p.status,errs:HX.ud.errors.length};
  })()`);
  rec("L10 退休生活月度模拟：推进 3 年后退休者生活轨迹持续记录（往来/指导后辈/与原单位疏离或保持私交），正式权限仍为 0，无运行时错误",
    l10.months >= 30 && l10.logN >= 1 && (l10.contacts + l10.guides) >= 1 && l10.sample.length > 10 && l10.formalSum === 0 && l10.status === 'retire' && l10.errs === 0, l10);

  // ---------- L11 调查/撤职/调离后身边人补位与领导名单同步 ----------
  const l11 = await page.eval(`(function(){
    var S=HX.ud.ensure(), g=window.G;
    function pick(used){
      return g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.fixed&&!x.biz&&!x.villain&&!x.close&&x.tier!=='state'&&used.indexOf(x.id)<0
        &&(!g.leadership||!g.leadership.some(function(l){return l.npc&&l.npc.id===x.id;}));})[0];
    }
    var p1=pick([]);
    g.npc.boss={name:p1.name,wid:p1.id,role:p1.title,trait:p1.trait}; p1.close=true; p1.closeTag='boss';
    var o1=[]; startInvestigation(p1,new RNG(51),o1);
    var st1=p1.status;
    resolveInvestigation(p1,{chance:function(){return true;},range:function(){return 0;}},o1);
    var b1=g.npc.boss?g.npc.boss.wid:null;
    var cp1=closePeople();
    var p2=pick([p1.id]);
    g.npc.boss={name:p2.name,wid:p2.id,role:p2.title,trait:p2.trait}; p2.close=true; p2.closeTag='boss';
    var o2=[]; startInvestigation(p2,new RNG(52),o2);
    resolveInvestigation(p2,{chance:function(){return false;},range:function(){return 0;}},o2);
    var b2=g.npc.boss?g.npc.boss.wid:null;
    var cp2=closePeople();
    return {st1:st1,p1Status:p1.status,boss1Changed:!!b1&&b1!==p1.id,cp1Active:cp1.length>0&&cp1.every(function(x){return x.status==='active';}),
      p2Status:p2.status,boss2Changed:!!b2&&b2!==p2.id,cp2Active:cp2.length>0&&cp2.every(function(x){return x.status==='active';})};
  })()`);
  rec("L11 接受谈话/查实撤职/查后调离：状态真实落地，身边人当场补位且名单里不再出现已撤职/调离者",
    l11.st1 === 'investigate' && l11.p1Status === 'removed' && l11.boss1Changed && l11.cp1Active
    && l11.p2Status === 'transfer' && l11.boss2Changed && l11.cp2Active, l11);

  // ---------- L12 ambitionTick 动态窗口 / 同年幂等 / 两年 failedBid / 真实晋升 ----------
  const l12 = await page.eval(`(function(){
    var S=HX.ud.ensure(), g=window.G;
    var pool=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.fixed&&!x.biz&&!x.villain&&!x.close;});
    var p=null, d1={}, y1=0, y2=0, iAfter2=0, y3=0, hist='', failStreak=0;
    for(var ci=0; ci<pool.length && ci<24; ci++){
      var cand=pool[ci];
      cand.age=62; cand.health=12; cand.risk=100; cand.plotRisk=100; cand.udSidelined=true; cand.udPowerCutUntil=HX.ud.ym()+60; cand.udFailStreak=2;
      cand.persona={amb:0.1,guile:0.5,warm:0.5,risk:0.5}; cand.probity=0.2; cand.trait='';
      cand.tier='town'; cand.title='科员'; cand.level=1;
      cand.amb={i:0,rungs:[{y:g.year-1,tier:'city',title:'副市长'}],lastEvalY:-1};
      if(g.world.bonds) g.world.bonds=g.world.bonds.filter(function(b){return !(b&&b.type==='patron'&&b.b===cand.id);});
      var oo0=[]; ambitionTick(cand,oo0);
      var dd=cand.amb.lastDecision||{};
      if(dd.act==='defer'){ p=cand; d1=dd; break; }
    }
    if(p){
      y1=p.amb.deferMap&&p.amb.deferMap[0]?p.amb.deferMap[0].years:0;
      var out2=[]; ambitionTick(p,out2);
      y2=p.amb.deferMap&&p.amb.deferMap[0]?p.amb.deferMap[0].years:0;
      iAfter2=p.amb.i;
      g.year=g.year+1;
      var out3=[]; ambitionTick(p,out3);
      y3=p.amb.deferMap&&p.amb.deferMap[0]?p.amb.deferMap[0].years:0;
      var goal=HX.ud.goalsOf(p,false)||{};
      hist=(goal.history||[]).map(function(h){return h.reason||'';}).join('|');
      failStreak=p.udFailStreak||0;
    }
    // 真实晋升：换一个条件充足的人
    var promoted=null;
    for(var i=0;i<pool.length&&i<16;i++){
      var q=pool[i]; if(q.id===p.id)continue;
      q.age=42; q.health=95; q.risk=0; q.plotRisk=0; q.udSidelined=false; q.udPowerCutUntil=0; q.udFailStreak=0;
      q.persona={amb:0.9,guile:0.5,warm:0.6,risk:0.3}; q.probity=0.7; q.trait='';
      q.tier='town'; q.title='科员'; q.level=1;
      q.amb={i:0,rungs:[{y:g.year,tier:'city',title:'副市长'}],lastEvalY:-1};
      var boss=pool.filter(function(x){return x.id!==q.id&&x.status==='active';})[0];
      if(boss) g.world.bonds.push({a:boss.id,b:q.id,type:'patron',w:0.9});
      var oo=[]; ambitionTick(q,oo);
      if(q.amb.i===1&&q.title==='副市长'&&q.tier==='city'){
        promoted={id:q.id,i:q.amb.i,title:q.title,tier:q.tier,gaz:oo.some(function(x){return x&&x.kind==='gazette';}),act:q.amb.lastDecision?q.amb.lastDecision.act:''};
        break;
      }
    }
    return {deferAct:d1.act,deferScore:d1.score,deferWhy:(d1.reasons||[]).join(';'),y1:y1,y2:y2,y3:y3,iAfter2:iAfter2,
      hist:hist,failStreak:failStreak,promoted:promoted};
  })()`);
  rec("L12 野心晋升动态窗口：条件不足时到点也延期并记原因、同年重复调用不累加、连续两年未成触发有因重估（failedBid）；条件成熟时真实晋升级职并落邸报",
    l12.deferAct === 'defer' && l12.y1 === 1 && l12.y2 === 1 && l12.y3 === 2 && l12.iAfter2 === 0
    && /争了两次都没成/.test(l12.hist) && l12.failStreak >= 1
    && l12.promoted && l12.promoted.title === '副市长' && l12.promoted.gaz === true && l12.promoted.act === 'apply', l12);

  // ---------- L13 关系史 7.1 ----------
  const l13 = await page.eval(`(function(){
    var L=HX.life, g=window.G;
    var n=g.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==='active'&&x.id!=='pc'&&!x.fixed;})[0];
    L.recordRelationEvent(n.id,'importantHelp','关键提拔','在关键时候提了他一把',{delta:{like:6,trust:5},actor:'player'});
    L.recordRelationEvent(n.id,'firstCoop','第一次合作','一起把一件难事办成了',{firstKey:'firstCoop',actor:'player'});
    L.recordRelationEvent(n.id,'clash','发生争执','为一个项目怎么上争得面红耳赤',{actor:'player'});
    var h=L.relationHistoryFor(n.id);
    var canon=Object.keys(h.byKind).filter(function(k){return k.indexOf('canon_')===0;});
    return {id:n.id,logN:(h.log||[]).length,byHelp:h.byKind.importantHelp||0,byCoop:h.byKind.firstCoop||0,byClash:h.byKind.clash||0,
      canon:canon.join(','),firsts:!!(h.firsts&&h.firsts.firstCoop),grace:h.obligation?h.obligation.grace:null,
      note:h.obligation?h.obligation.note:'',detail0:(h.log[0]||{}).detail||''};
  })()`);
  rec("L13 关系史 7.1：重要帮助/首次合作/争执等经历带真实原因入账并归并到标准语义桶，恩情账与「影响意愿但不覆盖原则」说明齐备",
    l13.logN >= 3 && l13.byHelp >= 1 && l13.byCoop >= 1 && l13.byClash >= 1 && /canon_importantHelp/.test(l13.canon)
    && l13.firsts === true && /不能覆盖/.test(l13.note) && l13.detail0.length > 0, l13);

  // ---------- L14 存读档往返 ----------
  const l14 = await page.eval(`(function(){
    setSlot(3); save(); flushSave();
    G=null; continueGame(); render();
    var g=window.G, L=HX.life, S=HX.ud.ensure();
    var d1=S.life&&S.life.deaths?S.life.deaths[${JSON.stringify(l4.id)}]:null;
    var v1=L.viewForPlayer(${JSON.stringify(l4.id)});
    var lr=L.retireLifeOf(${JSON.stringify(l9.id)});
    var h=L.relationHistoryFor(${JSON.stringify(l13.id)});
    var dead2=S.life&&S.life.deaths?S.life.deaths[${JSON.stringify(l3.circle.id)}]:null;
    return {hasLife:!!(S&&S.life&&S.life.deaths),
      d1Steps:d1&&d1.tenSteps?d1.tenSteps.length:0,d1Heard:d1?d1.heard:null,
      v1Heard:v1.heard,v1Cause:v1.cause,v1Level:v1.detailLevel,
      retMonths:lr?lr.months:-1,retLog:lr?(lr.log||[]).length:-1,
      relLog:(h.log||[]).length,relByHelp:h.byKind.importantHelp||0,
      cHeard:dead2?dead2.heard:null,cCauseKnown:dead2?dead2.causeKnown:null,cLevel:dead2?dead2.detailLevel:null,
      udErr:HX.ud.errors.length};
  })()`);
  rec("L14 存读档往返：死亡十步/分级获知状态（延迟、含糊、档案发现）/退休生活轨迹/关系史记录读档后完整保留",
    l14.hasLife && l14.d1Steps === 10 && l14.d1Heard === true && l14.v1Heard === true && l14.v1Cause === null && l14.v1Level === 'archive'
    && l14.retMonths >= 30 && l14.retLog >= 1 && l14.relLog >= 3 && l14.relByHelp >= 1
    && l14.cHeard === true && l14.cCauseKnown === false && l14.cLevel === 'vague' && l14.udErr === 0, l14);

  // ---------- L15 v9-funeral 死因短语（无占位符泄漏，保留锁定文案） ----------
  const l15 = await page.eval(`(function(){
    var S=HX.story, p=S.packById['v9-funeral'];
    var n=window.G.world.npcs.filter(function(x){return x&&x.alive===false&&x.deathCause&&x.status==='dead';})[0];
    if(!n) return {err:'no dead npc'};
    var c=S.ctx();
    var leak=function(s){return /[{][A-Z_]+[}]/.test(String(s||''));};
    var tClose=p.bind(c,{npcId:n.id,y:HX.ud.absY(),m:(window.G.month||1),extra:{tie:'close'}});
    var txtClose=p.textFn(c,tClose);
    var tWeak=p.bind(c,{npcId:n.id,y:HX.ud.absY(),m:(window.G.month||1),extra:{tie:'weak'}});
    var txtWeak=p.textFn(c,tWeak);
    var tFar=p.bind(c,{npcId:n.id,y:HX.ud.absY(),m:(window.G.month||1),extra:{tie:'far'}});
    var txtFar=p.textFn(c,tFar);
    return {cause:n.deathCause,cp:tClose.CAUSE_PHRASE,yr:tClose.YEAR,t:tClose.T,
      closeCause:txtClose.indexOf(n.deathCause)>=0,closeLeak:leak(txtClose),closeKeep:/第二行/.test(txtClose)&&/最后一次跟你说话/.test(txtClose),
      weakCause:txtWeak.indexOf(n.deathCause)>=0,weakLeak:leak(txtWeak),weakBack:/后排/.test(txtWeak),
      farLeak:leak(txtFar),farLen:txtFar.length,farNo:/第二行/.test(txtFar)||/最后一次跟你说话/.test(txtFar),
      farCause:txtFar.indexOf(n.deathCause)>=0,choicesClose:p.choicesFn(c,tClose).length,choicesFar:p.choicesFn(c,tFar).length};
  })()`);
  rec("L15 讣告场景：死因短语按真实 deathCause 生成（衰老/久病/突发/意外各不相同），close/weak/far 三档无占位符泄漏且保留第二行/后排等锁定文案",
    l15.cause && l15.cp === l15.cause && !!l15.yr && !!l15.t && l15.closeCause && !l15.closeLeak && l15.closeKeep
    && l15.weakCause && !l15.weakLeak && l15.weakBack && !l15.farLeak && l15.farLen > 80 && l15.farNo === false
    && l15.choicesClose === 3 && l15.choicesFar === 3, l15);

  // ---------- L16 运行时错误 ----------
  const l16 = await page.eval(`(function(){ return {uErr:HX.ud.errors.length, list:HX.ud.errors.slice(0,5)}; })()`);
  rec("L16 全程无运行时错误（HX.ud.errors 与页面异常均为空）", l16.uErr === 0 && page.errors.length === 0, { l16, pageErrors: page.errors.slice(0, 5) });

  writeFileSync(OUT + "/ud_life.json", JSON.stringify({ pass: res.filter(Boolean).length, total: res.length, detail, pageErrors: page.errors.slice(0, 8) }, null, 2), "utf8");
  console.log("SUMMARY probe-ud-life " + res.filter(Boolean).length + "/" + res.length);
}
