// V16-2 接触与关系统一：档案闸门 / 六档接触 / 建边公开性 / 家眷同源 / 合并记忆 / 关系网遮蔽
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);
  await page.eval(`(function(){ if(G.queue){for(var i=0;i<200&&G.queue.length;i++){try{ if(G.queue[0].event)choose(0); else G.queue.shift(); }catch(e){G.queue.shift();}}} render(); return true; })()`);

  /* A. 未接触的高层：开档不算见面、不出首句、卡上写明没有渠道 */
  const a = await page.eval(`(function(){
    var my=myTierLevel();
    var hi=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz&&n.level>=Math.max(4,my+3);})[0];
    if(!hi)return {err:"no hi"};
    delete (G.rel&&G.rel[hi.id]);
    openPerson(hi.id);
    var rel=G.rel[hi.id]||{};
    var m=document.querySelector('.person-modal');
    return {my:my,id:hi.id,name:hi.name,level:hi.level,
      met:(rel.metAt===undefined?null:rel.metAt),
      first:(function(){try{return personFirstSay(findNpc(hi.id));}catch(e){return "err";}})(),
      tier:reachTier(hi),reach:reachOf(hi),why:reachWhy(hi),
      modal:!!m,say:!!document.querySelector('.person-modal .ph-say'),
      txt:m?m.textContent.slice(0,500):""};
  })()`);
  ok("未接触的高层：点开档案不算见过（metAt 不写）、不出“初次见面”的首句",
    !a.err && a.met === null && a.first === null && a.say === false, a);
  ok("未接触的高层：卡上写清没有渠道、只留接触说明",
    !a.err && a.modal === true && a.tier >= 4 && a.reach === 2 && /渠道：没有/.test(a.why)
      && (/连他的院子都进不去/.test(a.why) || /没有一条走得通的路子/.test(a.why)), { tier: a.tier, reach: a.reach, why: a.why });

  /* B. 同层陌生人：推开卡片就是头一回见面 */
  const b = await page.eval(`(function(){
    var my=myTierLevel();
    var lo=G.world.npcs.filter(function(n){
      return n&&n.alive&&!n.biz&&!n.close&&n.id!==PC_ID&&Math.abs((n.level||0)-my)<=1;
    })[0];
    if(!lo)return {err:"no lo"};
    G.rel[lo.id]={like:0,trust:30,fear:0,favor:0,known:0};
    lo.mem=[];
    if(G.story&&G.story.mem)delete G.story.mem[lo.id];
    closePerson&&closePerson();
    openPerson(lo.id);
    var rel=G.rel[lo.id]||{};
    var first=null;try{first=personFirstSay(findNpc(lo.id));}catch(e){first="err";}
    return {id:lo.id,name:lo.name,level:lo.level,met:rel.metAt,idx:(typeof pcMonthIdx==="function"?pcMonthIdx():-1),
      first:(first?String(first.s||"").slice(0,20):null),say:!!document.querySelector('.person-modal .ph-say')};
  })()`);
  /* 1.1.4 起口径改为：够得着的人推开卡片就是头一回见面，报到那天当面开过口的同僚，
     点开档案不该反而一句话没有（见 personVoiceOk 的注释）；这里按现行口径验。 */
  ok("同层陌生人：推开卡片即算照面（metAt 落在本月），并听到一句开场",
    !b.err && b.met === b.idx && b.first !== null && b.say === true, b);

  /* C. 六档接触：当面 / 汇报 / 引荐 / 逐级 / 安排 / 不可 */
  const c = await page.eval(`(function(){
    var my=myTierLevel();
    var o={};
    o.t0=reachTier({id:"ghost0",level:my,alive:true});
    G.rel.ghost1={like:0,trust:30,known:8};
    o.t1=reachTier({id:"ghost1",level:my+2,alive:true});
    addBond(PC_ID,"ghost2","ally",0.8,"probe");
    o.t2=reachTier({id:"ghost2",level:my+2,alive:true});
    o.t3=reachTier({id:"ghost3",level:my+2,alive:true});
    o.t4=reachTier({id:"ghost4",level:my+3,alive:true});
    o.t5=reachTier({id:"ghost5",level:my+4,alive:true});
    o.r1=reachOf({id:"ghost1",level:my+2,alive:true});
    o.r3=reachOf({id:"ghost3",level:my+2,alive:true});
    o.w1=reachWhy({id:"ghost1",level:my+2,alive:true});
    o.w3=reachWhy({id:"ghost3",level:my+2,alive:true});
    o.w4=reachWhy({id:"ghost4",level:my+3,alive:true});
    return o;
  })()`);
  ok("六档接触按层级与关系落位：0 当面 / 1 汇报 / 2 引荐 / 3 逐级 / 4 安排 / 5 不可",
    c.t0 === 0 && c.t1 === 1 && c.t2 === 2 && c.t3 === 3 && (c.t4 === 4 || c.t4 === 5) && (c.t5 === 4 || c.t5 === 5) && c.t5 >= c.t4, c);
  ok("动作闸与文案同源：同线两层算够得着（1），无线两层仍够不着（2），每档都写明渠道",
    c.r1 === 1 && c.r3 === 2 && /渠道：会议室/.test(c.w1) && /逐级汇报/.test(c.w3) && /渠道：没有|渠道：会议室/.test(c.w4), { r1: c.r1, r3: c.r3, w1: c.w1, w3: c.w3, w4: c.w4 });

  /* D. 建边带公开性与事件来源；旧边迁移补默认值 */
  const d = await page.eval(`(function(){
    addBond("qa1","qb1","ally",0.5,"probe");
    var e1=G.world.bonds[G.world.bonds.length-1];
    addBond("qa2","qb2","kin",0.8,"probe");
    var e2=G.world.bonds[G.world.bonds.length-1];
    addBond("qa3","qb3","ally",0.5,"probe",0.4,1);
    var e3=G.world.bonds[G.world.bonds.length-1];
    var o={pub1:e1.pub,evt1:e1.evt,pub2:e2.pub,evt2:e2.evt,pub3:e3.pub,evt3:e3.evt};
    delete e1.pub; delete e1.evt;
    try{migrateSaveData();}catch(e){o.migErr=String(e&&e.message||e);}
    o.mig1=e1.pub; o.mig1e=e1.evt;
    return o;
  })()`);
  ok("addBond 记公开性 pub 与事件来源 evt：班底 0.7/0，亲族 1/0，事件边 evt=1",
    d.pub1 === 0.7 && d.evt1 === 0 && d.pub2 === 1 && d.evt2 === 0 && d.pub3 === 0.4 && d.evt3 === 1, d);
  ok("旧存档迁移补默认值：缺 pub/evt 的边按类型补齐",
    !d.migErr && d.mig1 === 0.7 && d.mig1e === 0, d);

  /* E. 家眷与关系网同源：配偶/子女各带成员 id、边上带名字 */
  const e = await page.eval(`(function(){
    var p=null,k=null;
    for(var i=0;i<G.world.npcs.length;i++){
      var n=G.world.npcs[i];
      if(!n||!n.alive||n.biz)continue;
      var kk=HX.dossier.kinOf(n,G);
      if(kk&&((kk.spouse)||(kk.children&&kk.children.length))){p=n;k=kk;break;}
    }
    if(!p)return {err:"no kin"};
    var fb=G.world.bonds.filter(function(x){return (x.a===p.id||x.b===p.id)&&(x.type==="kin"||x.type==="inlaw");});
    /* 一个人可能同时有「两家结亲」的姻亲边与配偶边，按配偶成员 id 认那一条 */
    var spSid=k.spouse?k.spouse.sid:null;
    var spB=fb.filter(function(x){return x.type==="inlaw"&&spSid&&(x.a===spSid||x.b===spSid);})[0];
    var kidNames=(k.children||[]).map(function(c){return c.nid;});
    var kidB=fb.filter(function(x){return x.type==="kin";});
    return {pid:p.id,hasSpouse:!!k.spouse,spSid:k.spouse?k.spouse.sid:null,
      spNm:spB?spB.nm:null,spName:k.spouse?k.spouse.name:null,kids:kidNames.length,kidB:kidB.length,
      kidMatch:kidB.every(function(x){return kidNames.indexOf(x.a===p.id?x.b:x.a)>=0;}),
      bonded:k.bonded};
  })()`);
  ok("家眷写进关系网：配偶有稳定成员 id，亲属边带 nm 名字，子女一一对应",
    !e.err && e.bonded === 1 && (!e.hasSpouse || (!!e.spSid && e.spNm === e.spName))
      && e.kidB === e.kids && e.kidMatch === true, e);

  /* F. 评语合并两本记忆；素不相识给“素不相识” */
  const f = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz;})[0];
    if(!n)return {err:"no npc"};
    var m0=HX.dossier.assess(n,G).memLen;
    try{remember(n,"探针当年帮你顶了一桩事","probe");}catch(e){return {err:String(e&&e.message||e)};}
    var as=HX.dossier.assess(n,G);
    var s=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz&&!x.close&&x.id!==n.id;}).filter(function(x){
      delete G.rel[x.id]; if(x.mem)x.mem=[]; if(G.story&&G.story.mem)delete G.story.mem[x.id]; return true;
    })[0];
    var t=s?HX.dossier.assess(s,G).text:"";
    return {m0:m0,m1:as.memLen,has:/探针当年帮你顶了一桩事/.test(as.text),stranger:t};
  })()`);
  ok("评语合并 n.mem 与 story.mem：日常往来被数进“他记得你几件事”",
    !f.err && f.m1 === f.m0 + 1 && f.has === true, f);
  ok("素不相识的人不再写成“点头之交”", /素不相识/.test(f.stranger || ""), { text: (f.stranger || "").slice(0, 40) });

  /* G. 详档闸门：未打交道时七栏仍在、私密栏遮蔽；打交道后放开 */
  const g = await page.eval(`(function(){
    var hi=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz&&x.level>=4;})[0];
    if(!hi)return {err:"no hi"};
    G.rel[hi.id]={like:0,trust:30,fear:0,favor:0,known:0};
    var h1=HX.dossier.dossierHtml(hi,G);
    var labels=["家庭","性格","派系","能力与操守","目标","认知范围","健康","他对你的真实评价"];
    var n1=labels.filter(function(x){return h1.indexOf(x)>=0;}).length;
    var masked=(h1.match(/需先打过交道/g)||[]).length;
    var hasSpouse1=/配偶|子女|膝下无子女|身边没有配偶/.test(h1);
    G.rel[hi.id].known=30;
    var h2=HX.dossier.dossierHtml(hi,G);
    var n2=labels.filter(function(x){return h2.indexOf(x)>=0;}).length;
    var open2=/配偶|子女|膝下无子女|身边没有配偶/.test(h2);
    return {n1:n1,masked:masked,hasSpouse1:hasSpouse1,n2:n2,open2:open2};
  })()`);
  ok("详档：没打过交道只给公开栏——七栏标签齐全，家眷/性情/操守/目标一律遮蔽",
    !g.err && g.n1 === 8 && g.masked >= 4 && g.hasSpouse1 === false, g);
  ok("详档：打交道够深（情报二级）后家眷与评价放开",
    !g.err && g.n2 === 8 && g.open2 === true, g);

  /* H. 关系网按情报级遮名遮强度 */
  const h = await page.eval(`(function(){
    var hi=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz&&x.level>=4;})[0];
    var o=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz&&x.id!==hi.id;})[0];
    if(!hi||!o)return {err:"no pair"};
    G.rel[hi.id]={like:0,trust:30,fear:0,favor:0,known:0};
    addBond(hi.id,o.id,"ally",0.9,"探针旧交");
    var h1=npcBondsHtml(hi);
    G.rel[hi.id].known=30;
    var h2=npcBondsHtml(hi);
    var rec=HX.worldArc&&HX.worldArc.record?HX.worldArc.record(hi.id):null;
    var r0=rec&&rec.relations&&rec.relations.filter(function(x){return x.id===o.id;})[0];
    return {hi:hi.name,o:o.name,noMask:h1.indexOf("（未结识）")<0,
      leak:h1.indexOf(o.name)>=0,shown:h2.indexOf(esc(o.name))>=0&&h2.indexOf("90%")>=0,
      arcName:!!r0,arcType:r0&&r0.type};
  })()`);
  ok("关系网与世界档案同一口径：不遮（未结识），人物卡与世界档案都能看到关系人",
    !h.err && h.noMask === true && h.leak === true && h.arcName === true && h.arcType === "盟友", h);
  ok("关系网：情报够了照旧显示名字与关系强度", !h.err && h.shown === true, h);

  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}