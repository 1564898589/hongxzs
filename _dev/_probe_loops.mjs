// 非金融玩法真实可玩闭环与逻辑探针（晋升/大会选举人情/派系/政策财政招商/国际传导/牌桌/多代传承）
// 只打 FAIL 与 SUMMARY，完整证据写 EVID_OUT
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8791/index.html";
const EVID = process.env.EVID_OUT || "_dev/_ckpt/loops_evidence.json";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    var BGQ={urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"};
    startGame('county',515007,'P06',null,null,null,BGQ);
    return true;
  })()`);
  await page.waitFor("G && G.world && G.world.npcs.length");

  const results = [];
  const add = (id, name, ok, data) => results.push({ id, name, ok: !!ok, data });
  const run = async (fnBody) => {
    const src = `(function(){
      function setRel(id, like, trust, favor){
        var r=getRel(id);
        r.like=like; r.trust=trust; r.favor=favor||0; r.fear=0; r.known=10;
        return r;
      }
      function stepMonths(n){
        var err=null;
        for(var i=0;i<n;i++){
          try{ advanceMonth(); }catch(e){ err=String(e&&e.message||e); break; }
        }
        return {year:G.year, month:G.month, absY:absYear(), ended:G.ended||null, err:err};
      }
      try{
        return (function(){
          ${fnBody}
        })();
      }catch(e){ return {__err: String(e && (e.stack || e.message || e))}; }
    })()`;
    return page.eval(`simSandbox(function(){ return ${src}; })`);
  };

  /* ===== L. 仕途晋升与逻辑 ===== */
  const l1 = await run(`
    G.rank=2; G.tenure=8; G.age=36; G.stats.achievement=60; G.stats.trust=62; G.stats.peers=55;
    G.stats.popularity=55; G.stats.integrity=80; G.stats.competence=60; G.hidden.discipline=10; G.merit=0;
    var seats=nomSeats(3, null).filter(function(s){return s.p;});
    var keepRel=JSON.parse(JSON.stringify(G.rel||{}));
    var cold=0, hot=0, N=120, coldVoice=[], hotVoice=[], coldKnown=0, hotKnown=0;
    for(var pass=0;pass<2;pass++){
      for(var i=0;i<N;i++){
        G.seed=515007+i*7919; G.year=5;
        var sids=seats.map(function(s){return s.p.id;});
        for(var k=0;k<sids.length;k++){
          if(pass===0) setRel(sids[k], -10, 20, 0);
          else setRel(sids[k], 90, 88, 3);
        }
        var d=planDecision(70);
        if(d.voice){ if(pass===0){coldVoice.push(d.voice.score); coldKnown+=d.voice.known;} else {hotVoice.push(d.voice.score); hotKnown+=d.voice.known;} }
        if(d.action==="promote"||d.action==="elect"){ if(pass===0)cold++; else hot++; }
      }
    }
    G.rel=keepRel;
    var avg=function(a){return a.length?a.reduce(function(x,y){return x+y;},0)/a.length:0;};
    return {n:N, coldRate:cold/N, hotRate:hot/N, diff:hot/N-cold/N,
      coldVoiceAvg:Math.round(avg(coldVoice)*1000)/1000, hotVoiceAvg:Math.round(avg(hotVoice)*1000)/1000,
      coldKnownAvg:Math.round(coldKnown/N*10)/10, hotKnownAvg:Math.round(hotKnown/N*10)/10, seats:seats.length};
  `);
  add("L1", "晋升比较线：有人替你说话显著高于冷关系/唱反调且非恒过恒拒", l1.diff >= 0.06 && l1.hotRate <= 0.97 && l1.coldRate < 0.95, l1);

  const l2 = await run(`
    var rows=[];
    var ages=[27,31,36,40,44,48,51,53,55,57,59,61];
    for(var r=0;r<=11;r++){
      G.rank=r; G.tenure=30; G.age=ages[r]; G.stats.achievement=72; G.stats.trust=70; G.stats.integrity=82;
      G.stats.peers=62; G.stats.popularity=60; G.stats.competence=68; G.hidden.discipline=10; G.merit=0;
      var au=promoAudit(75);
      var okN=0, N=120;
      for(var i=0;i<N;i++){ G.seed=88001+i*3571; G.year=10; var d=planDecision(75); if(d.action==="promote"||d.action==="elect")okN++; }
      G.age=59; var au59=promoAudit(75);
      rows.push({rank:r, ageUsed:ages[r], overAgeNow:au.overAge, need:au.need, eff:au.eff, rate:Math.round(okN/N*100)/100, overAge59:au59.overAge, reason59:au59.why||""});
    }
    return {rows:rows};
  `);
  const l2bad = (l2.rows || []).filter(r => r.rate <= 0 || r.rate > 0.98);
  add("L2", "各职级满足条件后提拔/获提名通道畅通（不0%锁死也不100%保送）", !l2.__err && l2bad.length === 0, { bad: l2bad, rows: l2.rows || l2 });

  const l3 = await run(`
    G.rank=1; G.tenure=0; G.age=30;
    var d=planDecision(98);
    return {action:d.action, need:d.audit&&d.audit.need, why:d.why||""};
  `);
  add("L3", "任职年限不足时不提拔（阳性对照）", (l3.action === "stay" || l3.action === "demote"), l3);

  /* ===== E. 大会、选举与人情/派系兑现 ===== */
  // E1a: 高级别差额大会（ELECTIONS 11），纯私交（不设名分、固定对手与基础分）对单位投票的影响
  const e1 = await run(`
    G.rank=10; G.stats.achievement=72; G.stats.trust=68; G.stats.peers=68; G.stats.popularity=66;
    G.stats.integrity=80; G.stats.competence=72; G.hidden.discipline=10; G.charter=null; G.expose=null;
    var hiNpcs=G.world.npcs.filter(function(n){return n.alive&&n.status==="active"&&(n.tier==="prov"||n.tier==="nation"||n.tier==="state");});
    var keepRel=JSON.parse(JSON.stringify(G.rel||{}));
    // 场景冷：私交差
    hiNpcs.forEach(function(n){ setRel(n.id, -10, 20, 0); });
    startElection(11);
    var stCold=G.elect.st;
    var rivalsCopy=JSON.parse(JSON.stringify(stCold.rivals));
    var scoreFixed=electScore(11);
    stCold.rivals=JSON.parse(JSON.stringify(rivalsCopy)); stCold.score=scoreFixed;
    var coldSup=electCount().sup;
    G.elect.st=null;
    // 场景热：纯私交好（不设 ally/patron 名分，避免对手换人混淆）
    hiNpcs.forEach(function(n){ setRel(n.id, 95, 92, 4); });
    startElection(11);
    var stHot=G.elect.st;
    stHot.rivals=JSON.parse(JSON.stringify(rivalsCopy)); stHot.score=scoreFixed;
    var hotSup=electCount().sup;
    G.elect.st=null; G.rel=keepRel;
    return {total:stHot.units.length, coldSup:coldSup, hotSup:hotSup, diff:hotSup-coldSup, rivals:rivalsCopy.length};
  `);
  add("E1", "高级别大会(ELECTIONS)：私交拉满的人在会上真能多替你拉票/投票（固定对手）", e1.diff >= 3, e1);

  // E1b: 具名好友是否在高级别大会替你游说具体投票单位
  const e1b = await run(`
    G.rank=10; G.stats.achievement=72; G.stats.trust=68; G.stats.peers=68; G.stats.popularity=66;
    G.stats.integrity=80; G.stats.competence=72;
    var pid=(typeof PC_ID!=="undefined")?PC_ID:"pc";
    var hiNpcs=G.world.npcs.filter(function(n){return n.alive&&n.status==="active"&&(n.tier==="prov"||n.tier==="nation"||n.tier==="state");});
    var keepBonds=JSON.parse(JSON.stringify(G.world.bonds||[])), keepRel=JSON.parse(JSON.stringify(G.rel||{}));
    // 先把好友边清掉，构造「没有具名好友」基准
    G.world.bonds=(G.world.bonds||[]).filter(function(b){return b.a!==pid&&b.b!==pid;});
    startElection(11);
    var st0=G.elect.st, rivals0=JSON.parse(JSON.stringify(st0.rivals)), score0=st0.score;
    var sup0=electCount().sup, f0=st0.netInfo?st0.netInfo.friends.length:0;
    G.elect.st=null;
    // 加 12 位具名盟友（ally w=0.9）与深厚私交
    var allies=hiNpcs.slice(0,12);
    allies.forEach(function(n){ setRel(n.id, 95, 92, 3); G.world.bonds.push({a:pid,b:n.id,type:"ally",w:0.9,src:"probe",since:G.year}); });
    startElection(11);
    var st1=G.elect.st;
    st1.rivals=JSON.parse(JSON.stringify(rivals0)); st1.score=score0; // 固定对手与基础分，只看好友本人对票的作用
    var sup1=electCount().sup, f1=st1.netInfo?st1.netInfo.friends.length:0;
    var nomFriends=(st1.nom&&st1.nom.friends)?st1.nom.friends.length:0;
    G.elect.st=null; G.world.bonds=keepBonds; G.rel=keepRel;
    return {sup0:sup0, sup1:sup1, diff:sup1-sup0, friendsBefore:f0, friendsAfter:f1, nomFriends:nomFriends, total:st1.units.length};
  `);
  add("E1b", "高级别大会：具名盟友在固定对手与基础分下真能多争取投票单位（非只改名单文案）", e1b.diff >= 2, e1b);

  // E2: 同派系推举（高级别大会 ELECTIONS 11 单位票 + 对手回避）
  const e2 = await run(`
    G.rank=10; G.stats.achievement=70; G.stats.trust=65; G.stats.peers=65; G.stats.popularity=65;
    G.stats.integrity=80; G.stats.competence=70;
    var oldPFC=window.playerFactionClout;
    var out={};
    try{
      // 无归属
      window.playerFactionClout=function(){return {k:"",n:"",support:40,lv:0};};
      startElection(11);
      var st0=G.elect.st, r0=JSON.parse(JSON.stringify(st0.rivals)), sc0=electScore(11);
      st0.score=sc0; var sup0=electCount().sup;
      G.elect.st=null;
      // 发展派自己人 lv3
      window.playerFactionClout=function(){return {k:"develop",n:"发展派",support:80,lv:3};};
      startElection(11);
      var st1=G.elect.st;
      // 先留存「发展派自己人」这次开选生成的原始对手名单，再覆盖成固定对手只比票数差
      var r1own=JSON.parse(JSON.stringify(st1.rivals));
      st1.rivals=JSON.parse(JSON.stringify(r0)); st1.score=sc0;
      var sup1=electCount().sup;
      // 派系归属修正对手：同派系（含匿名化名对手）是否不出场竞争
      var facPool=G.world.npcs.filter(function(n){return n.alive&&n.status==="active"&&hxFacOf(n)==="dev";}).length;
      var rivalSame=(r1own||[]).filter(function(rv){
        var n=rv.id?findNpc(rv.id):null;
        var f=n?hxFacOf(n):rv.fac;
        return f==="dev";
      }).length;
      out={same:{sup:sup1}, none:{sup:sup0}, diff:sup1-sup0, total:st1.units.length, devNpcs:facPool, devRivals:rivalSame, ownRivals:r1own.map(function(x){return x.name;}), nomJointFac:st1.nom.jointFac, nomNeed:st1.nom.need};
      G.elect.st=null;
    }finally{ window.playerFactionClout=oldPFC; }
    return out;
  `);
  add("E2", "高级别大会：同派系（lv3自己人）真实多推票且同派对手回避", e2.diff >= 2 && e2.devRivals === 0, e2);

  // E3: 正职大会选举（meetElect promote）私交兑现（阳性对照候选）
  const e3 = await run(`
    G.rank=3; G.stats.achievement=65; G.stats.trust=60; G.stats.peers=58; G.stats.popularity=58;
    G.stats.integrity=80; G.stats.competence=62;
    var pool=G.world.npcs.filter(function(n){return n.alive&&n.status==="active"&&n.tier!=="town";}).slice(0,60);
    pool.forEach(function(n){ensureMeetProfile(n);});
    var ids=pool.map(function(n){return n.id;});
    var keepRel=JSON.parse(JSON.stringify(G.rel||{}));
    var ms={seed:4242, attendees:ids, roll:ids, delegs:[], phase:"agenda", history:[]};
    var ag={kind:"elect", elect:{mode:"promote", targetRank:4, seat:"县长", platform:null, promise:false,
      cands:[{key:"you",id:null,name:"你",title:"副县长",fac:null,focus:[],tone:0,base:0},
             {key:"c_rival",id:"r999",name:"对手",title:"副县长",place:"",fac:"stab",focus:[],tone:0,base:54}] }};
    pool.forEach(function(n){setRel(n.id, 20, 25, 0); n.faction="stab";});
    var cCold=meetElectCast(ms, ag);
    pool.forEach(function(n){setRel(n.id, 92, 88, 2);});
    var cHot=meetElectCast(ms, ag);
    G.rel=keepRel;
    return {coldVotes:cCold.votes.you, hotVotes:cHot.votes.you, diff:cHot.votes.you-cCold.votes.you, total:cHot.totalPresent, rivalCold:cCold.votes["c_rival"]};
  `);
  add("E3", "正职大会选举(meetElect)：代表私交好坏真实改变逐票投你的结果（阳性对照）", e3.diff >= 15, e3);

  // E4: 正职大会同派系投票兑现（阳性对照候选）
  const e4 = await run(`
    G.rank=3; G.stats.achievement=65; G.stats.trust=60; G.stats.peers=58; G.stats.popularity=58;
    G.stats.integrity=80; G.stats.competence=62;
    var pool=G.world.npcs.filter(function(n){return n.alive&&n.status==="active";}).slice(0,60);
    pool.forEach(function(n,i){ensureMeetProfile(n); setRel(n.id, 35, 35, 0); n.faction=(i<30?"dev":"stab");});
    var ids=pool.map(function(n){return n.id;});
    var ms={seed:4343, attendees:ids, roll:ids, delegs:[], phase:"agenda", history:[]};
    var ag={kind:"elect", elect:{mode:"promote", targetRank:4, seat:"县长", platform:null, promise:false,
      cands:[{key:"you",id:null,name:"你",title:"副县长",fac:null,focus:[],tone:0,base:0},
             {key:"c_rival",id:"r998",name:"对手",title:"副县长",place:"",fac:"stab",focus:[],tone:0,base:52}] }};
    var oldPFC=window.playerFactionClout, out={};
    try{
      window.playerFactionClout=function(){return {k:"develop",n:"发展派",support:80,lv:3};};
      var c=meetElectCast(ms, ag);
      var devYes=0, stabYes=0;
      c.detail.forEach(function(d,i){ if(d.vote==="you"){ if(i<30)devYes++; else stabYes++; } });
      out={devYes:devYes, stabYes:stabYes, diff:devYes-stabYes, you:c.votes.you, rival:c.votes["c_rival"], abst:c.abst};
    }finally{ window.playerFactionClout=oldPFC; }
    return out;
  `);
  add("E4", "正职大会选举：同路派系代表比异路派系明显更投你（阳性对照）", e4.diff >= 8, e4);

  // E5: 补选玩家投票记情（真实走 meetElectVote -> meetElectSettleByl）
  const e5 = await run(`
    var pool=G.world.npcs.filter(function(n){return n.alive&&n.status==="active"&&n.tier==="county";}).slice(0,30);
    if(pool.length<6) pool=G.world.npcs.filter(function(n){return n.alive&&n.status==="active";}).slice(0,30);
    pool.forEach(function(n){ensureMeetProfile(n); setRel(n.id, 90, 90, 2); n.faction="dev";});
    var c0=pool[0], c1=pool[1];
    var ids=pool.map(function(n){return n.id;});
    var ag={id:"byl_probe", kind:"elect", topic:"elect", t:"补选副县长", tier:["county"], options:[],
      elect:{mode:"byelection", targetRank:null, seat:"副县长", seatPlace:c0.place||"", mine:false,
        cands:[{key:"c_"+c0.id, id:c0.id, name:c0.name, title:c0.title, fac:"dev", focus:[], tone:0, base:45},
               {key:"c_"+c1.id, id:c1.id, name:c1.name, title:c1.title, fac:"stab", focus:[], tone:0, base:40}],
        platform:null, promise:false, visited:{}, visitUsed:0}};
    var ms={seed:9191, phase:"agenda", agendas:[ag], idx:0, attendees:ids, roll:ids, delegs:[], history:[], name:"补选测试会"};
    var oldMs=G.meetState; G.meetState=ms;
    var r0=getRel(c0.id).like, f0=getRel(c0.id).favor||0;
    var beforeJSON=JSON.stringify(c0.memory||c0.mem||c0.lifeEv||[]);
    meetElectVote(0); // 玩家投给 0 号候选人
    var afterMs=G.meetState;
    G.meetState=oldMs;
    var lv=ms.lastVote||{};
    var r1=getRel(c0.id).like, f1=getRel(c0.id).favor||0;
    var afterJSON=JSON.stringify(c0.memory||c0.mem||c0.lifeEv||[]);
    return {pass:lv.pass, winnerKey:lv.winnerKey, myVoteKey:lv.myVoteKey, mineFlag:lv.mine,
      likeDelta:r1-r0, favorDelta:f1-f0, memChanged:beforeJSON!==afterJSON, agOutcome:ag.outcome||""};
  `);
  add("E5", "补选投给当选者后记情兑现（页面承诺『你这一票投给谁，谁记你的情』）",
    e5.pass && e5.myVoteKey === e5.winnerKey ? (e5.favorDelta > 0 || e5.likeDelta >= 5 || e5.memChanged) : false, e5);

  // E6: 正职大会两人竞争废选率（票多者过不了半导致无人当选）
  const e6 = await run(`
    G.rank=3; G.stats.achievement=62; G.stats.trust=56; G.stats.peers=56; G.stats.popularity=55;
    G.stats.integrity=80; G.stats.competence=60;
    var pool=G.world.npcs.filter(function(n){return n.alive&&n.status==="active";}).slice(0,60);
    pool.forEach(function(n){ensureMeetProfile(n); setRel(n.id, 48, 45, 0);});
    var ids=pool.map(function(n){return n.id;});
    var noWinner=0, youWin=0, rivWin=0, N=200;
    for(var i=0;i<N;i++){
      var ms={seed:10000+i*131, attendees:ids, roll:ids, delegs:[], phase:"agenda", history:[]};
      var ag={kind:"elect", elect:{mode:"promote", targetRank:4, seat:"县长", platform:null, promise:false,
        cands:[{key:"you",id:null,name:"你",title:"副县长",fac:null,focus:[],tone:0,base:0},
               {key:"c_rival",id:"r997",name:"对手",title:"副县长",place:"",fac:"stab",focus:[],tone:0,base:48}] }};
      var c=meetElectCast(ms, ag), tot=c.totalPresent, need=Math.floor(tot/2)+1;
      var you=c.votes.you, riv=c.votes["c_rival"];
      if(you>=need && you>riv) youWin++;
      else if(riv>=need && riv>you) rivWin++;
      else noWinner++;
    }
    return {N:N, youWinRate:youWin/N, rivWinRate:rivWin/N, noWinnerRate:noWinner/N};
  `);
  add("E6", "正职两人大会选举废选率合理（无人过半导致选不出的比例<20%）", e6.noWinnerRate < 0.20, e6);

  /* ===== P. 政策、财政、招商、建设 ===== */
  const p1 = await run(`
    G.rank=10; G.tenure=3; G.age=52; G.stats.trust=78; G.stats.integrity=86; G.stats.competence=76; G.energy=100;
    G.flags=G.flags||{}; G.flags.crimeCase=null;
    HX.policy.boot(G);
    var T=HX.policy.TPL, keys=Object.keys(T);
    var tpl=T.p_industry||T[keys[0]];
    var chk=HX.policy.canOp(G, null, "proposeNew", tpl.id);
    var r=HX.policy.act(G, "proposeNew", tpl.id);
    var P=HX.policy.ensure(G);
    var pidObj=null; Object.keys(P.policies||{}).forEach(function(k){var p=P.policies[k]; if(p&&p.tplId===tpl.id) pidObj=p;});
    var stage0=pidObj?pidObj.stage:null;
    var hist0=pidObj&&pidObj.records?pidObj.records.length:0;
    for(var y=0;y<3;y++){ G.year++; HX.policy.tick(G, []); }
    var hist1=pidObj&&pidObj.records?pidObj.records.length:(pidObj&&pidObj.hist?pidObj.hist.length:0);
    return {tplId:tpl.id, tplName:tpl.name, canOk:chk.ok, canWhy:chk.why||"", actOk:r.ok, actMsg:r.msg||"",
      found:!!pidObj, stage0:stage0, stageEnd:pidObj?pidObj.stage:null, hist0:hist0, hist1:hist1,
      pidKeys:pidObj?Object.keys(pidObj).slice(0,30):[]};
  `);
  add("P1", "政策系统：部委级以上立项获准进入实施并逐年推进有执行记录", p1.canOk && p1.actOk && p1.stage0 === "implementing" && (p1.stageEnd === "implementing" || p1.stageEnd === "adjusting"), p1);

  const p1b = await run(`
    G.rank=0; G.flags=G.flags||{}; G.flags.crimeCase=null;
    HX.policy.boot(G);
    var keys=Object.keys(HX.policy.TPL), tpl=HX.policy.TPL[keys[0]];
    var r0=HX.policy.canOp(G, null, "proposeNew", tpl.id);
    G.flags.crimeCase={stage:"trial", nextAt:999999};
    var rc=HX.policy.canOp(G, null, "proposeNew", tpl.id);
    G.flags.crimeCase=null;
    return {rank0Ok:r0.ok, custodyOk:rc.ok, rank0Why:r0.why||"", custodyWhy:rc.why||""};
  `);
  add("P1b", "政策门禁：低职级与在押不能立项（阳性对照）", !p1b.rank0Ok && !p1b.custodyOk, p1b);

  const p1c = await run(`
    HX.policy.boot(G);
    G.rank=10; G.flags=G.flags||{}; G.flags.crimeCase=null; G.energy=100; G.stats.trust=80;
    var keys=Object.keys(HX.policy.TPL), tpl=HX.policy.TPL.p_industry||HX.policy.TPL[keys[0]];
    HX.policy.act(G, "proposeNew", tpl.id);
    G.year++; HX.policy.tick(G, []);
    var worldProv=WORLD.province;
    var P=HX.policy.ensure(G), pol=null;
    Object.keys(P.policies).forEach(function(k){ if(P.policies[k].tplId===tpl.id) pol=P.policies[k]; });
    if(!pol) return {noPol:true};
    var newProv=null;
    Object.keys(pol.regional||{}).forEach(function(rn){ if(!newProv && rn!==worldProv) newProv=rn; });
    if(!newProv) newProv = G.juris.prov.list.filter(function(r){return !r.isNation && r.name!==worldProv;})[0].name;
    G.place2=G.place2||{}; G.place2.prov=newProv;
    G.rank=3; G.energy=100; G.stats.trust=80;
    var regNew=pol.regional&&pol.regional[newProv], regOld=pol.regional&&pol.regional[worldProv];
    var oldLast=regOld?regOld.lastFbYear:null, newLast0=regNew?regNew.lastFbYear:null;
    var can=HX.policy.canOp(G, pol, "feedback", null);
    var res=HX.policy.act(G, "feedback", pol.id);
    var regOldAfter=pol.regional&&pol.regional[worldProv], regNewAfter=pol.regional&&pol.regional[newProv];
    return {worldProv:worldProv, newProv:newProv, polId:pol.id, stage:pol.stage, canOk:can.ok, canWhy:can.why||"",
      actOk:res.ok, actMsg:res.msg||"", newLast0:newLast0, newLastFb:regNewAfter?regNewAfter.lastFbYear:null,
      oldLastBefore:oldLast, oldLastAfter:regOldAfter?regOldAfter.lastFbYear:null, year:G.year};
  `);
  add("P1c", "政策执行属地：调任外省后『本省执行反馈』落在当前任职省（非开局省写死）",
    p1c.actOk && p1c.newLastFb === p1c.year && p1c.oldLastAfter !== p1c.year && p1c.oldLastAfter === p1c.oldLastBefore, p1c);

  const p2 = await run(`
    G.rank=4; G.energy=100;
    var M=HX.macro.ensure(G);
    var prov0=(G.place2&&G.place2.prov)||(WORLD&&WORLD.province);
    // 先把玩家放到外省任职检验招商默认落点：直接指定当前任职省 vs 默认
    var item=HX.macro.addLead(G, {industry:null});
    var steps=[];
    if(item){
      for(var s=0;s<8;s++){
        G.month++; if(G.month>12){G.month=1;G.year++;} G.energy=100;
        var r=HX.macro.advancePromote(G, item.id, {});
        steps.push({ok:r.ok, stage:item.stage, msg:r.msg||""});
        if(item.stage==="ramp"||item.stage==="exit"||item.status==="exited") break;
      }
    }
    var ent=item&&item.entId?HX.macro.findEnterprise(G, item.entId):null;
    return {provDefault:item?item.prov:null, curProv:prov0, stage:item?item.stage:null, entId:item?item.entId:null,
      entFound:!!ent, entStatus:ent?ent.status:null, emp:ent?ent.employees:null, rev:ent?ent.revenue:null, steps:steps.slice(-3)};
  `);
  add("P2", "招商链：线索→洽谈→签约→落地生成真实企业并推进达产", p2.stage === "ramp" || (p2.entFound && p2.entStatus === "active" && p2.stage !== "lead" && p2.stage !== "talk"), p2);

  const p2b = await run(`
    G.flags=G.flags||{};
    G.rank=4; G.energy=100;
    var r1=HX.macro.addLead(G, {});
    G.flags.crimeCase={stage:"trial", nextAt:999999};
    G.month++; G.energy=100;
    var r2=HX.macro.addLead(G, {});
    G.flags.crimeCase=null;
    G.rank=0; G.month++; G.energy=100;
    var r3=HX.macro.addLead(G, {});
    // 调任外省后默认招商落点
    var oldWorld=WORLD.province;
    var newProv=G.juris.prov.list.filter(function(r){return !r.isNation && r.name!==oldWorld;})[0].name;
    G.place2=G.place2||{}; G.place2.prov=newProv;
    G.rank=4; G.month++; G.energy=100;
    var r4=HX.macro.addLead(G, {});
    return {normalLead:!!r1, custodyLead:!!r2, rank0Lead:!!r3, transferLeadProv:r4?r4.prov:null, transferCurProv:newProv, worldProv:oldWorld};
  `);
  add("P2b", "招商权限与属地：在押不得新立招商、调任后默认落在当前任职省（非开局省）",
    p2b.normalLead && !p2b.custodyLead && p2b.transferLeadProv === p2b.transferCurProv, p2b);

  const p2c = await run(`
    // 玩家调任外省后，招商默认落点是否跟随当前任职省而非开局省
    var oldProv=WORLD.province;
    var newProv=G.juris.prov.list.filter(function(r){return !r.isNation && r.name!==oldProv;})[0].name;
    // 用 hxMoveJurisdiction 或直接改 place2/juris 落点模拟调任
    if(G.place2) G.place2.prov=newProv;
    WORLD.province=oldProv; // WORLD.province 是世界设定开局省，不随调任变
    if(typeof G.juris==="object" && G.juris.prov) G.juris.cur=newProv;
    // 看 HX.macro.locate 认定玩家当前省是哪
    var loc=null; try{ loc=HX.macro.locate(G); }catch(e){}
    return {oldProv:oldProv, newProv:newProv, loc:JSON.stringify(loc)};
  `);
  // 先只记录 locate 口径，不直接判失败，留给核对后定

  /* ===== I. 国际⇄国内传导 ===== */
  const i1 = await run(`
    // 真实推进 24 个月：制裁主要贸易伙伴 vs 不制裁（两种子各跑两次同种子对比需要两次独立沙盒；先在单沙盒测事件驱动接口）
    HX.intl.ensure(G);
    var I=HX.intl.ensure(G), keys=Object.keys(I.c||{});
    var cid=keys[0], c=I.c[cid];
    return {countries:keys.length, sampleCid:cid, keysC:Object.keys(c), hasOnWorldEvent:typeof HX.intl.onWorldEvent==="function", canActLvl:HX.intl._lvl(G)};
  `);
  add("I0", "国际系统账本与接口就绪（前置探查）", i1.countries > 10 && i1.hasOnWorldEvent, i1);

  // 两次独立 run（各自完整 simSandbox 深拷贝恢复 G，且 Math.random 同种子），保证对照组/冲击组起点完全一致
  function i1Body(shock){ return `
    HX.intl.ensure(G); HX.macro.ensure(G);
    G.year=1; G.month=12; G.ended=null; G.flags=G.flags||{}; G.flags.crimeCase=null;
    G.rank=2; G.tenure=0; G.age=35;
    var I=HX.intl.ensure(G);
    if(${shock?"true":"false"}){
      var cids=Object.keys(I.c);
      for(var i=0;i<8;i++){ var c=I.c[cids[i]]; c.sanctionBy=true; c.sanction=false; c.rel=5; if(c.treaties){c.treaties.trade=false;c.treaties.invest=false;} }
      if(I.w){ I.w.tension=85; }
    }
    var trace=[], errs=[];
    for(var y=0;y<2;y++){
      G.year++;
      try{ HX.intl.yearTick(G, []); }catch(eI){ errs.push("intl:"+eI.message); }
      try{ economyYearTick([]); }catch(eEco){ errs.push("eco:"+eEco.message); }
      var gSum=0, expSum=0, uSum=0, n=0, tsSum=0, tsN=0, profSum=0, sancN=0;
      (G.juris.prov.list||[]).forEach(function(r){
        if(r.isNation)return; n++; gSum+=(r.gdp||0);
        var led=r.ledger||{}; expSum+=(led.exports||0); uSum+=(led.unemployment||0);
        (r.enterprises||[]).forEach(function(en){ if(en.status==="active"){tsSum+=(en.tradeShock||0); profSum+=(en.profit||0); tsN++;} });
      });
      Object.keys(I.c||{}).forEach(function(cid){ if(I.c[cid].sanctionBy) sancN++; });
      var cl=(G.intl&&G.intl.climate)||null;
      trace.push({year:G.year, gdp:Math.round(gSum*10)/10, exp:Math.round(expSum), u:Math.round(uSum/Math.max(1,n)*100)/100,
        clY:cl?cl.y:null, clNet:cl?cl.net:null, clSanc:cl?cl.sancCost:null, clTariff:cl?cl.tariff:null, sancByN:sancN,
        avgTradeShock:tsN?Math.round(tsSum/tsN*10000)/10000:0, profSum:Math.round(profSum)});
    }
    return {trace:trace, errs:errs};
  `; }
  const i1c = await run(i1Body(false));
  const i1s = await run(i1Body(true));
  const cEnd = (i1c.trace || []).slice(-1)[0] || {}, sEnd = (i1s.trace || []).slice(-1)[0] || {};
  const gdpDiffPct = cEnd.gdp > 0 ? (sEnd.gdp - cEnd.gdp) / cEnd.gdp * 100 : 0;
  const expDiffPct = cEnd.exp > 0 ? (sEnd.exp - cEnd.exp) / cEnd.exp * 100 : 0;
  add("I1", "国际→国内传导（同种子独立沙盒A/B对照）：8国联合制裁+废协定两年后，国内GDP或出口显著低于无制裁对照组",
    !!(cEnd.gdp && sEnd.gdp) && !(i1c.errs||[]).length && !(i1s.errs||[]).length && (gdpDiffPct < -0.4 || expDiffPct < -2) && (sEnd.clNet < cEnd.clNet),
    { gdpDiffPct: Math.round(gdpDiffPct * 100) / 100, expDiffPct: Math.round(expDiffPct * 100) / 100,
      cErr:i1c.__err||null, sErr:i1s.__err||null, cTrace:i1c.trace||i1c.errs, sTrace:i1s.trace||i1s.errs, cEnd: cEnd, sEnd: sEnd });

  /* ===== K. 牌桌社交与资金风控 ===== */
  const k1 = await run(`
    var W=HX.wealth.ensure(G); W.cash=500000; W.demand=100000;
    var npcs=G.world.npcs.filter(function(n){return n.alive&&n.status==="active"&&n.close;}).slice(0,3);
    if(npcs.length<3) npcs=G.world.npcs.filter(function(n){return n.alive&&n.status==="active";}).slice(0,3);
    var invited=npcs.map(function(n){return n.id;});
    invited.forEach(function(id){ setRel(id, 40, 40, 0); });
    HX.poker._manual(true);
    var op=HX.poker.open(4, 2000, {type:"private", invited:invited, from:invited[0], venue:"老街茶馆包间"});
    var like0=invited.map(function(id){return getRel(id).like;});
    var trust0=invited.map(function(id){return getRel(id).trust;}), favor0=invited.map(function(id){return getRel(id).favor;});
    var memBefore=invited.map(function(id){var n=findNpc(id); return JSON.stringify(n.mem||n.memory||n.lifeEv||[]);});
    var handsDone=0, raises=0;
    for(var h=0;h<10;h++){
      var st=HX.poker.state();
      if(!st.on) break;
      if(st.status!=="betting"){ var rn=HX.poker.act("next"); if(!rn||!rn.ok) break; }
      var guard=0;
      while(guard++<900){
        st=HX.poker.state();
        if(!st.on||st.status!=="betting") break;
        if(st.turn===0){
          // 主动加注打法，检验「看你怎样打」的关系反馈
          var r = (guard%4===0) ? HX.poker.act("raise", st.bb*3) : HX.poker.act(st.toCall>0?"call":"check");
          if(!r||!r.ok) r=HX.poker.act(st.toCall>0?"call":"check");
          if(!r||!r.ok) HX.poker.act("fold");
        }else{
          HX.poker._step();
        }
      }
      if(h<3) raises+=guard;
      var st2=HX.poker.state();
      if(st2.handNo>h+1||!st2.on) handsDone++;
    }
    var like1=invited.map(function(id){return getRel(id).like;});
    var trust1=invited.map(function(id){return getRel(id).trust;}), favor1=invited.map(function(id){return getRel(id).favor;});
    var stEnd=HX.poker.state();
    var handsStat=stEnd.stat?stEnd.stat.hands:0, discAfterPoker=G.hidden?G.hidden.discipline:null;
    try{ HX.poker.close(); HX.poker._manual(false); }catch(eC){}
    var dLike=like1.map(function(v,i){return v-like0[i];});
    var dTrust=trust1.map(function(v,i){return v-trust0[i];}), dFavor=favor1.map(function(v,i){return v-favor0[i];});
    var pkpReal=(G.pokerLog||[]).filter(function(e){return e.n>0;}).length;
    return {openOk:op&&op.ok, handsStat:handsStat, pkpReal:pkpReal, handNo:stEnd.handNo, status:stEnd.status,
      dLike:dLike, dTrust:dTrust, dFavor:dFavor, discAfterPoker:discAfterPoker};
  `);
  add("K1", "牌桌社交：真打完多局牌后与同桌真人NPC的好感/信任/人情发生可追溯变化（非只有记忆一句话）",
    k1.openOk && k1.pkpReal >= 5 && (k1.dLike.some(function(v){return v!==0;}) || k1.dTrust.some(function(v){return v!==0;}) || k1.dFavor.some(function(v){return v!==0;})),
    k1);

  const k3 = await run(`
    // 上桌未打一手时，净资产应守恒（筹码仍在自己手里，只是换了一种形态）
    var W=HX.wealth.ensure(G); W.cash=100000; W.demand=200000;
    HX.poker._manual(true);
    var nw0=HX.wealth.netWorth(G);
    HX.poker.open(4, 20000, {type:"normal"});
    var nwSeated=HX.wealth.netWorth(G);
    var st=HX.poker.state();
    var stack0=st.seats[0]?st.seats[0].stack:0;
    HX.poker.close();
    HX.poker._manual(false);
    var nwClosed=HX.wealth.netWorth(G);
    return {nw0:nw0, nwSeated:nwSeated, nwClosed:nwClosed, stack0:stack0, buyIn:st.buyIn, cashAfterClose:W.cash};
  `);
  add("K3", "牌桌财务并表：买入筹码未输钱时个人净资产不凭空蒸发，离桌结清后回到原位（误差<手续费）",
    k3.stack0 > 0 && Math.abs(k3.nwSeated - k3.nw0) <= 500 && Math.abs(k3.nwClosed - k3.nw0) <= 500, k3);

  const k2 = await run(`
    var W=HX.wealth.ensure(G);
    W.cash=300; W.demand=300;
    var r=HX.poker.open(4, 100000, {type:"high"});
    return {ok:r&&r.ok, err:r&&(r.err||r.msg)||"", cashAfter:W.cash, chips:G.poker?G.poker.chips:null};
  `);
  add("K2", "牌桌资金风控：现金只有300元时买入10万筹码被拒绝（不能白嫖筹码）", !k2.ok, k2);

  const k4 = await run(`
    var W=HX.wealth.ensure(G); W.cash=100000; W.demand=0;
    HX.poker._manual(true);
    var cash0=W.cash, rows=[];
    for(var i=0;i<5;i++){
      var o=HX.poker.open(4,20000,{type:"normal"});
      var c1=HX.poker.close();
      rows.push({openOk:o&&o.ok, err:o&&(o.err||o.msg)||"", cashAfter:Math.round(W.cash*100)/100});
    }
    HX.poker._manual(false);
    return {cash0:cash0, cashEnd:W.cash, diff:Math.round((W.cash-cash0)*100)/100, rows:rows};
  `);
  add("K4", "牌桌防刷：同月连续5次立即开关桌不带来净收益（杜绝固定牌面/代打/撞键刷钱）",
    k4.diff <= 0 && k4.diff >= -2000, k4);

  const k5 = await run(`
    var W=HX.wealth.ensure(G); W.cash=500000; W.demand=100000;
    G.rank=5; G.hidden=G.hidden||{}; G.hidden.discipline=10;
    var npcs=G.world.npcs.filter(function(n){return n.alive&&n.status==="active"&&n.close;}).slice(0,3);
    if(npcs.length<3) npcs=G.world.npcs.filter(function(n){return n.alive&&n.status==="active";}).slice(0,3);
    var invited=npcs.map(function(n){return n.id;});
    invited.forEach(function(id){ setRel(id, 55, 55, 0); });
    HX.poker._manual(true);
    var disc0=G.hidden.discipline;
    var op=HX.poker.open(4, 2000, {type:"private", invited:invited, from:invited[0], venue:"云顶会所包间"});
    for(var h=0;h<10;h++){
      var st=HX.poker.state();
      if(!st.on) break;
      if(st.status!=="betting"){ var rn=HX.poker.act("next"); if(!rn||!rn.ok) break; }
      var guard=0;
      while(guard++<900){
        st=HX.poker.state();
        if(!st.on||st.status!=="betting") break;
        if(st.turn===0){
          var r = HX.poker.act(st.toCall>0?"call":"check");
          if(!r||!r.ok) r=HX.poker.act("fold");
        }else{ HX.poker._step(); }
      }
    }
    var disc1=G.hidden.discipline;
    var riskLog=(G.pokerLog||[]).slice(-10).map(function(e){return e.risk;});
    var handNo=HX.poker.state().handNo||0;
    try{ HX.poker.close(); HX.poker._manual(false); }catch(eC){}
    G.rank=0;
    return {openOk:op&&op.ok, disc0:disc0, disc1:disc1, dDisc:disc1-disc0, riskLog:riskLog, handNo:handNo};
  `);
  add("K5", "牌桌纪律风险：在职官员在会所包间与熟人打高风险牌局，纪律风险随牌局累计上升",
    k5.openOk && k5.dDisc >= 1, k5);

  const k5b = await run(`
    var W=HX.wealth.ensure(G); W.cash=500000; W.demand=100000;
    G.rank=0; G.hidden=G.hidden||{}; G.hidden.discipline=10;
    HX.poker._manual(true);
    var disc0=G.hidden.discipline;
    var op=HX.poker.open(4, 2000, {type:"normal"});
    for(var h=0;h<10;h++){
      var st=HX.poker.state();
      if(!st.on) break;
      if(st.status!=="betting"){ var rn=HX.poker.act("next"); if(!rn||!rn.ok) break; }
      var guard=0;
      while(guard++<900){
        st=HX.poker.state();
        if(!st.on||st.status!=="betting") break;
        if(st.turn===0){
          var r = HX.poker.act(st.toCall>0?"fold":"check");
          if(!r||!r.ok) r=HX.poker.act("fold");
        }else{ HX.poker._step(); }
      }
    }
    var disc1=G.hidden.discipline;
    var riskLog=(G.pokerLog||[]).slice(-10).map(function(e){return e.risk;});
    var handNo=HX.poker.state().handNo||0;
    try{ HX.poker.close(); HX.poker._manual(false); }catch(eC){}
    return {openOk:op&&op.ok, disc0:disc0, disc1:disc1, dDisc:disc1-disc0, riskLog:riskLog, handNo:handNo};
  `);
  add("K5b", "牌桌纪律风险对照：普通临街棋牌室、非在职官员打10手不触发纪律风险",
    k5b.openOk && k5b.dDisc === 0, k5b);

  /* ===== S. 多代传承与家庭 ===== */
  const s1 = await run(`
    // 造一名 24 岁子女并培养到可接棒条件或直接检查 quote
    G.age=56; G.ended=null; G.flags=G.flags||{}; G.flags.crimeCase=null;
    G.fam=G.fam||{}; G.fam.kids=G.fam.kids||[];
    var by=absYear()-24;
    var kid={name:"测子女", gender:"男", birth:by, age:24, alive:true};
    G.fam.kids.push(kid);
    var idx=G.fam.kids.length-1;
    var q=HX.succession.quote(G, idx);
    var r=HX.succession.succeedWith(G, idx);
    var steps=stepMonths(12);
    var W=HX.wealth.ensure(G);
    var salRows=W.ledger.filter(function(e){return e.ty==="salary";}).slice(-3).map(function(e){return {y:e.y,m:e.m,amt:e.amt};});
    return {quote:q.ok, quoteErr:q.err||"", succOk:r.ok, succErr:r.err||"", newName:G.pcName, newRank:G.rank, newAge:G.age,
      ended:G.ended, custody:playerCustody(), steps:steps, lastSalary:salRows, gen:HX.succession.ensure(G).gen};
  `);
  add("S1", "子女接棒：接棒后清除落幕态、新角色可连续推进12个月并正常领薪生活", s1.succOk && !s1.ended && !s1.steps.err && s1.steps.year !== undefined && s1.lastSalary.length > 0, s1);

  const s2 = await run(`
    // 前代在押未结案时由子女接棒：案底与在押状态不得遗传给子女
    G.age=58; G.ended=null;
    G.flags=G.flags||{};
    G.flags.crimeCase={stage:"trial", y:absYear(), m:G.month, nextAt:absYear()*12+G.month+1, plan:{crimeList:"受贿罪", years:5}};
    G.fam=G.fam||{}; G.fam.kids=G.fam.kids||[];
    G.fam.kids.push({name:"测次子女", gender:"男", birth:absYear()-25, age:25, alive:true});
    var idx=G.fam.kids.length-1;
    var q=HX.succession.quote(G, idx);
    var r=HX.succession.succeedWith(G, idx);
    return {quoteOk:q.ok, quoteErr:q.err||"", succOk:r.ok, succErr:r.err||"", custodyAfter:playerCustody(),
      crimeCaseLeft: !!(G.flags && G.flags.crimeCase), stageLeft: G.flags&&G.flags.crimeCase?G.flags.crimeCase.stage:null};
  `);
  add("S2", "传承逻辑：上一代在押案底不遗传给下一代（接棒后不仍处于在押状态）", s2.succOk && !s2.custodyAfter, s2);

  const s3 = await run(`
    var cands=HX.succession.possessCandidates(G);
    var npc=cands&&cands[0];
    var out={npc:npc?npc.name:null, candN:cands?cands.length:0};
    if(!npc) return out;
    G.flags=G.flags||{};
    G.flags.crimeCase={stage:"sue", y:absYear(), m:G.month, nextAt:absYear()*12+G.month+2};
    G.ended="fall";
    var err="";
    try{
      var pq=HX.succession.possessQuote(G, npc.id);
      out.pqOk=pq.ok; out.pqErr=pq.err||"";
      if(pq.ok){ var pr=HX.succession.succeedAsNpc(G, npc.id); out.prOk=pr.ok; out.prErr=pr.err||""; out.okDone=!!pr.ok; }
    }catch(e){ err=String(e.message||e); }
    out.custodyAfter=playerCustody();
    out.ended=G.ended;
    out.err=err;
    return out;
  `);
  add("S3", "传承逻辑：落幕附身接续后不继承上一代在押案底", !!(s3.okDone && !s3.custodyAfter && !s3.ended), s3);

  const s3b = await run(`
    // 门生接续（在世主动交棒给门生）：同样不得继承上一代在押案底
    G.age=58; G.ended=null;
    var cands=G.world.npcs.filter(function(n){
      if(!n||!n.alive||n.status!=="active"||n.close||n.fixed||n.villain)return false;
      if(n.tier==="town")return false;
      var a=fin(n.age,30); if(a<24||a>56)return false;
      var rk=(typeof npcRankOf==="function")?npcRankOf(n):1; return rk<=11;
    });
    var npc=cands[0]||null;
    var out={npc:npc?npc.name:null, candN:cands.length};
    if(npc){
      setRel(npc.id, 88, 86, 3);
      try{ ensurePlayerTie(npc.id,"patron","亲手提拔",0.85,true); }catch(eM){ out.tieErr=String(eM.message||eM); }
    }
    G.flags=G.flags||{};
    G.flags.crimeCase={stage:"trial", y:absYear(), m:G.month, nextAt:absYear()*12+G.month+1};
    if(npc){
      try{
        var dq=HX.succession.discipleQuote?HX.succession.discipleQuote(G, npc.id):{ok:false,err:"no discipleQuote"};
        out.dqOk=dq&&dq.ok; out.dqErr=(dq&&(dq.err||dq.why))||"";
        if(dq&&dq.ok){ var dr=HX.succession.succeedAsDisciple(G, npc.id); out.drOk=dr.ok; out.drErr=dr.err||""; }
      }catch(eD){ out.err=String(eD.message||eD); }
    }
    out.custodyAfter=playerCustody();
    return out;
  `);
  add("S3b", "传承逻辑：门生接续完成时同样不继承上一代在押案底",
    !!(s3b.dqOk && s3b.drOk && !s3b.custodyAfter), s3b);

  // N1: 世界NPC自主人生推进（阳性对照：世界是否自己在动）
  const n1 = await run(`
    var before={};
    G.world.npcs.forEach(function(n){ before[n.id]=n.title+"|"+n.tier+"|"+n.status+"|"+(n.terms?n.terms.length:0); });
    var steps=stepMonths(36);
    var changed=0, total=0, deadOrRet=0;
    G.world.npcs.forEach(function(n){
      total++;
      var now=n.title+"|"+n.tier+"|"+n.status+"|"+(n.terms?n.terms.length:0);
      if(before[n.id]!==now) changed++;
      if(n.status!=="active"||n.alive===false) deadOrRet++;
    });
    return {total:total, changed:changed, changeShare:Math.round(changed/Math.max(1,total)*1000)/1000, deadOrRet:deadOrRet, steps:steps};
  `);
  add("N1", "世界自主性：36个月内大量NPC自主任免/升迁/退休/离世（非静态背景板，阳性对照）", n1.changeShare >= 0.05, n1);

  writeFileSync(EVID, JSON.stringify(results, null, 2), "utf8");
  let pass = 0;
  for (const r of results) {
    if (r.ok) pass++;
    else console.log(`FAIL ${r.id} ${r.name} :: ${JSON.stringify(r.data).slice(0, 700)}`);
  }
  console.log(`SUMMARY ${pass}/${results.length}`);
}
