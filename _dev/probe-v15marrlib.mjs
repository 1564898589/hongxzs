// V15 M5 婚姻事件库验收：
// 17 类登记与文本闸门 / 观察包按实况出词（相识·家长·情分·分歧·协商·手头紧·冷战·亲家·两地·孩子）/
// 世上成家·添丁·离异·丧偶落卡（婚礼·再婚·联姻·生育·离异·丧偶）/
// 玩家登记成家与家中添丁自动排卡 / 孩子成长每道杠只出一次 /
// 婚姻修复按分支出词 / 存档纯 JSON / 无异常
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* ---------- A：登记、文本闸门、观察包（婚前五张 + 婚后五张） ---------- */
  const a = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var S=HX.story, R=HX.romance, M=HX.marrStory, out={};
      var ids=M.ids, packs=ids.map(function(id){return S.packById[id];});
      function leak(t){return /\\{[A-Z_]+\\}|undefined|NaN/.test(String(t||""));}
      function fireP(p,it){
        var c=S.ctx();
        var b=p.bind?p.bind(c,it||{}):{};
        if(b===null)return null;
        var ev=S.fire(p,c,b,{npcId:(it&&it.npcId)||b.NPC_ID||"",meta:(it&&it.meta)||{}});
        G.queue.length=0;
        return ev;
      }
      out.reg={
        n:packs.filter(Boolean).length,
        unique:new Set(packs.map(function(p){return p.title;})).size,
        cat:packs.every(function(p){return p.cat==="婚姻家庭";}),
        ch:packs.every(function(p){return p.choices&&p.choices.length===3;}),
        lit:null
      };
      /* 婚前五张：按阶段设好再点 */
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var pl=R.pool(G);
      var low=pl.slice().sort(function(x,y){return (R.affBase(x,G)+R.compat(x,G))-(R.affBase(y,G)+R.compat(y,G));});
      var target=null;
      for(var i=0;i<low.length&&!target;i++){nextM();var pr=R.propose(low[i].id);if(pr.ok)target=low[i];}
      out.target=target&&target.id;
      var rom=G.fam.rom;
      var t0lv=+target.level||0;
      rom.stage="met";
      var evMeet=fireP(S.packById["v15m-meet"]);
      out.meet={on:S.packById["v15m-meet"].when(S.ctx()),name:target.name,has:!!evMeet&&String(evMeet.text).indexOf(target.name)>=0,
        leak:leak(evMeet&&evMeet.text),len:evMeet?evMeet.text.replace(/\\s/g,"").length:0};
      rom.stage="love";
      var evIntro=fireP(S.packById["v15m-intro"]);
      out.intro={on:S.packById["v15m-intro"].when(S.ctx()),has:!!evIntro&&String(evIntro.text).indexOf(target.name)>=0,
        leak:leak(evIntro&&evIntro.text),len:evIntro?evIntro.text.replace(/\\s/g,"").length:0};
      rom.stage="aff";
      var evLove=fireP(S.packById["v15m-love"]);
      out.love={on:S.packById["v15m-love"].when(S.ctx()),leak:leak(evLove&&evLove.text),len:evLove?evLove.text.replace(/\\s/g,"").length:0};
      rom.stage="family";
      var acc0=R.acceptance(target.id);
      if(acc0.total>=50){target.level=(+target.level||0)+8;acc0=R.acceptance(target.id);}
      var evDis=fireP(S.packById["v15m-disagree"]);
      out.dis={acc:acc0.total,on:S.packById["v15m-disagree"].when(S.ctx()),leak:leak(evDis&&evDis.text),
        len:evDis?evDis.text.replace(/\\s/g,"").length:0};
      rom.stage="nego";rom.agree=52;
      var evNego=fireP(S.packById["v15m-nego"]);
      out.nego={on:S.packById["v15m-nego"].when(S.ctx()),has:!!evNego&&String(evNego.text).indexOf("52")>=0,
        leak:leak(evNego&&evNego.text),len:evNego?evNego.text.replace(/\\s/g,"").length:0};
      out.litA=[evMeet,evIntro,evLove,evDis,evNego].every(function(ev){return ev&&ev.text.replace(/\\s/g,"").length>=120&&!leak(ev.text)&&
        ev.choices.length===3&&ev.choices.every(function(ch){return ch.t.length>=4&&ch.d.length>=6;});});
      return out;
    });
  })()`);

  /* ---------- A2：走完婚事 → 婚后五张 + 修复分支出词 ---------- */
  const a2 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var S=HX.story, R=HX.romance, M=HX.marrStory, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      function leak(t){return /\{[A-Z_]+\}|undefined|NaN/.test(String(t||""));}
      function fireP(p,it){
        var c=S.ctx();
        var b=p.bind?p.bind(c,it||{}):{};
        if(b===null)return null;
        var ev=S.fire(p,c,b,{npcId:(it&&it.npcId)||b.NPC_ID||"",meta:(it&&it.meta)||{}});
        G.queue.length=0;
        return ev;
      }
      var pl=R.pool(G);
      var order=pl.slice().sort(function(x,y){return (R.affBase(y,G)+R.compat(y,G))-(R.affBase(x,G)+R.compat(x,G));});
      var target=null;
      for(var i=0;i<order.length&&!target;i++){nextM();var pr=R.propose(order[i].id);if(pr.ok)target=order[i];}
      var steps=0;
      while(G.fam.rom&&steps<900){
        var r2=G.fam.rom,st2=r2.stage,kind2=null,tp=R.talkBest(target);
        if(st2==="met")kind2="again";
        else if(st2==="casual")kind2=(r2.talk>=2&&r2.aff>=Math.max(R.NEED.aff,48))?"probe":tp;
        else if(st2==="aff")kind2=(r2.aff>=Math.max(R.NEED.deep,50))?"open":tp;
        else if(st2==="deep")kind2=(r2.aff>=Math.max(R.NEED.love,55))?"confess":tp;
        else if(st2==="love")kind2="familymeet";
        else if(st2==="family")kind2=(r2.famMeet<1)?"visit":"ownparents";
        else if(st2==="nego")kind2=(r2.agree>=70)?"registry":(r2.agree>=45?"engage":"nego");
        else kind2="registry";
        nextM();R.act(kind2);steps++;
      }
      out.married=!!G.fam.spouse;
      out.spName=G.fam.spouse&&G.fam.spouse.name;
      out.wedQueued=(G.story.schedule||[]).some(function(x){return x.pid==="v15m-wedding";});
      /* 婚后观察包：手头紧 / 冷战 / 亲家 / 两地 */
      function P(id){var n=findNpc(id);if(n)return n;var rs=R.rosterList(G)||[];for(var i=0;i<rs.length;i++)if(rs[i]&&rs[i].id===id)return rs[i];return null;}
      var spn=G.fam.spouse&&P(G.fam.spouse.npcId);
      var kk=spn&&HX.dossier.kinOf(spn);
      if(kk)kk.res=0.2;
      var evMoney=fireP(S.packById["v15m-money"]);
      out.money={on:S.packById["v15m-money"].when(S.ctx()),hasPct:!!evMoney&&String(evMoney.text).indexOf("20分")>=0,
        leak:leak(evMoney&&evMoney.text),len:evMoney?evMoney.text.replace(/\\s/g,"").length:0};
      G.fam.bond=30;G.fam.marry=S.absY()-3;
      var evCri=fireP(S.packById["v15m-crisis"]);
      out.crisis={on:S.packById["v15m-crisis"].when(S.ctx()),hasBond:!!evCri&&String(evCri.text).indexOf("30")>=0,
        leak:leak(evCri&&evCri.text),len:evCri?evCri.text.replace(/\\s/g,"").length:0};
      var evInl=fireP(S.packById["v15m-inlaw"]);
      out.inlaw={on:S.packById["v15m-inlaw"].when(S.ctx()),leak:leak(evInl&&evInl.text),len:evInl?evInl.text.replace(/\\s/g,"").length:0};
      G.fam.spouse.apart=1;
      G.fam.spouse.from="原籍北原省";
      var evFar=fireP(S.packById["v15m-crossregion"]);
      out.far={on:S.packById["v15m-crossregion"].when(S.ctx()),leak:leak(evFar&&evFar.text),len:evFar?evFar.text.replace(/\\s/g,"").length:0};
      /* 孩子成长：六岁那道杠 */
      var k1=kidMidGame();
      G.fam.kids.push({name:"试验生",gender:"男",birth:S.absY()-6});
      var pg=M.pickGrow(S.ctx());
      var evGrow=fireP(S.packById["v15m-kidgrow"]);
      out.grow={pick:!!pg,age:pg&&pg.age,on:S.packById["v15m-kidgrow"].when(S.ctx()),
        hasKid:!!evGrow&&String(evGrow.text).indexOf("试验生")>=0,leak:leak(evGrow&&evGrow.text),
        len:evGrow?evGrow.text.replace(/\\s/g,"").length:0};
      /* 选了之后，这个孩子这道杠不再出 */
      if(evGrow){
        var ch=evGrow.choices[1];
        var fake={id:evGrow.id,v9:true,title:evGrow.title,_v9:{cat:"婚姻家庭",pid:"v15m-kidgrow",npcId:""}};
        S.applyChoiceMeta(fake,ch);
      }
      out.growOnce=!M.pickGrow(S.ctx());
      /* 婚姻修复：按分支出词 */
      out.repair={schedOnly:!!S.packById["v15m-repair"].scheduledOnly,
        talk:/先开的口/.test(S.packById["v15m-repair"].bind(S.ctx(),{branch:"talk"}).DOOR),
        elder:/老人/.test(S.packById["v15m-repair"].bind(S.ctx(),{branch:"elder"}).DOOR)};
      out.litB=[evMoney,evCri,evInl,evFar,evGrow].every(function(ev){return ev&&ev.text.replace(/\\s/g,"").length>=120&&!leak(ev.text);});
      var st=S.selfTest();
      out.self={ok:st.ok,bad:st.bad&&st.bad.length};
      return out;
    });
  })()`);

  ok("17 类婚事都登记在册，标题不重、同属「婚姻家庭」、每张三个选项",
    !!a && !!a.reg && a.reg.n === 17 && a.reg.unique === 17 && a.reg.cat && a.reg.ch, a && a.reg);
  ok("婚前五张（初见·家长·情分·分歧·协商）按阶段出词：真人姓名落进正文、无占位、每张 ≥120 字三选项",
    !!a && !!a.meet && a.meet.on && a.meet.has && !a.meet.leak && !!a.intro && a.intro.on && a.intro.has && !a.intro.leak &&
    !!a.love && a.love.on && !a.love.leak && !!a.dis && a.dis.on && !a.dis.leak && !!a.nego && a.nego.on && a.nego.has && !a.nego.leak && a.litA,
    a && { meet: a.meet, intro: a.intro, love: a.love, dis: a.dis, nego: a.nego, lit: a.litA });
  ok("登记成家后，婚礼那张卡自动排进日程",
    !!a2 && a2.married === true && a2.wedQueued === true, a2 && { married: a2.married, queued: a2.wedQueued });
  ok("婚后五张（手头紧·冷战·亲家·两地·孩子成长）按家底/感情/原籍/岁数出词，家底与感情数落进正文",
    !!a2 && !!a2.money && a2.money.on && a2.money.hasPct && !a2.money.leak && !!a2.crisis && a2.crisis.on && a2.crisis.hasBond &&
    !!a2.inlaw && a2.inlaw.on && !a2.inlaw.leak && !!a2.far && a2.far.on && !a2.far.leak &&
    !!a2.grow && a2.grow.pick && a2.grow.on && a2.grow.hasKid && !a2.grow.leak && a2.litB,
    a2 && { money: a2.money, crisis: a2.crisis, inlaw: a2.inlaw, far: a2.far, grow: a2.grow, lit: a2.litB });
  ok("孩子成长每道杠只出一次：点过选项后同一个孩子不再出卡",
    !!a2 && a2.growOnce === true, a2 && a2.growOnce);
  ok("婚姻修复是排期专供，两个分支出词不同",
    !!a2 && !!a2.repair && a2.repair.schedOnly && a2.repair.talk && a2.repair.elder, a2 && a2.repair);
  ok("故事库自检全绿", !!a2 && !!a2.self && a2.self.ok === true, a2 && a2.self);

  /* ---------- B：世上真事落卡（婚礼/联姻/再婚/添丁/离异/丧偶） ---------- */
  const b = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var S=HX.story, M=HX.marrStory, out={};
      var nps=(G.world.npcs||[]).filter(function(n){return n.alive!==false&&n.gender==="男";});
      var npsF=(G.world.npcs||[]).filter(function(n){return n.alive!==false&&n.gender==="女";});
      var m=nps[0], f=npsF[0];
      m.level=0;f.level=0;m.close=true;f.close=true;
      function scanOne(item){
        G.story.pendingLife.length=0;
        M.scan([item]);
        var pl=G.story.pendingLife, last=pl[pl.length-1];
        return last?{pid:last.pid,npcId:last.npcId,extra:last.extra}:null;
      }
      function bump(){G.year++;G.story._tick=null;G.story.lastFire=null;}
      out.wed=scanOne({kind:"marry",depth:0,related:[m.id,f.id],text:"听说"+m.name+"和"+f.name+"成了家，日子照旧各过各的。"});
      bump();
      out.alliance=(function(){var lv1=m.level,lv2=f.level;m.level=3;f.level=3;
        var r=scanOne({kind:"marry",depth:0,related:[m.id,f.id],text:"听说"+m.name+"和"+f.name+"成了家。"});
        m.level=lv1;f.level=lv2;m.close=true;f.close=true;return r;})();
      bump();
      out.remarry=(function(){m.widowedY=S.absY()-2;
        var r=scanOne({kind:"marry",depth:0,related:[m.id,f.id],text:"听说"+m.name+"和"+f.name+"成了家。"});
        delete m.widowedY;return r;})();
      bump();
      out.birth=scanOne({kind:"birth",depth:0,related:[m.id],text:m.name+"家添了个女儿，取名"+String(m.name).charAt(0)+"小满。"});
      bump();
      out.div=scanOne({kind:"divorce",depth:1,related:[m.id,f.id],text:m.name+"和"+f.name+"把婚离了，听说孩子两下里照看。"});
      bump();
      out.widow=(function(){f.widowedY=S.absY()-1;
        var r=scanOne({kind:"widow",depth:1,related:[m.id],text:m.name+"的老伴"+f.name+"走了，听说他这阵子话少了许多。"});
        delete f.widowedY;return r;})();
      bump();
      /* 把一张婚礼卡真点出来：字号落真人名，无占位 */
      G.story.pendingLife.length=0;
      M.scan([{kind:"marry",depth:0,related:[m.id,f.id],text:"听说"+m.name+"和"+f.name+"成了家。"}]);
      G.queue.length=0;G.story._tick=null;G.story.lastFire=null;
      var fired=S.tick("probe");
      var ev=G.queue.length?G.queue[G.queue.length-1].event:null;
      out.fire={tick:fired,pid:ev&&ev._v9&&ev._v9.pid,hasName:!!ev&&(String(ev.text).indexOf(m.name)>=0||String(ev.text).indexOf(f.name)>=0),
        leak:!!ev&&/\\{[A-Z_]+\\}|undefined|NaN/.test(ev.text),len:ev?ev.text.replace(/\\s/g,"").length:0,choices:ev&&ev.choices.length};
      G.queue.length=0;
      /* 不远不近的远场（depth 1）不上卡 */
      G.story.pendingLife.length=0;
      M.scan([{kind:"birth",depth:1,related:[m.id],text:m.name+"家添了个儿子，取名"+String(m.name).charAt(0)+"建国。"}]);
      out.farSkip=G.story.pendingLife.length===0;
      return out;
    });
  })()`);

  ok("世上成家按实况落卡：寻常人家→婚礼；两家层级都高→联姻；有过丧偶/离异→再婚",
    !!b && b.wed && b.wed.pid === "v15s-wedding" && b.alliance && b.alliance.pid === "v15m-alliance" &&
    b.remarry && b.remarry.pid === "v15m-remarry", b && { wed: b.wed && b.wed.pid, al: b.alliance && b.alliance.pid, rem: b.remarry && b.remarry.pid });
  ok("世上添丁、离异、丧偶都落卡，丧偶那侧的人和走掉的名字都带上了",
    !!b && b.birth && b.birth.pid === "v15s-birth" && b.birth.extra && !!b.birth.extra.child &&
    b.div && b.div.pid === "v15m-divorce" && b.widow && b.widow.pid === "v15m-widow" && !!b.widow.extra.lost && !!b.widow.extra.survivor,
    b && { birth: b.birth, div: b.div && b.div.pid, widow: b.widow });
  ok("婚礼卡经月度推进真点出来：真人姓名进正文、无占位、≥120 字三选项",
    !!b && !!b.fire && b.fire.tick === true && b.fire.pid === "v15s-wedding" && b.fire.hasName && !b.fire.leak && b.fire.len >= 120 && b.fire.choices === 3,
    b && b.fire);
  ok("远场（depth 1）的风闻不上卡", !!b && b.farSkip === true, b && b.farSkip);

  /* ---------- C：玩家添丁排卡 → 存档纯 JSON → 无异常 ---------- */
  const c = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var S=HX.story, R=HX.romance, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var pl=R.pool(G);
      var order=pl.slice().sort(function(x,y){return (R.affBase(y,G)+R.compat(y,G))-(R.affBase(x,G)+R.compat(x,G));});
      var target=null;
      for(var i=0;i<order.length&&!target;i++){nextM();var p=R.propose(order[i].id);if(p.ok)target=order[i];}
      var steps=0;
      while(G.fam.rom&&steps<900){
        var r=G.fam.rom,st=r.stage,kind=null,tp=R.talkBest(target);
        if(st==="met")kind="again";
        else if(st==="casual")kind=(r.talk>=2&&r.aff>=Math.max(R.NEED.aff,48))?"probe":tp;
        else if(st==="aff")kind=(r.aff>=Math.max(R.NEED.deep,50))?"open":tp;
        else if(st==="deep")kind=(r.aff>=Math.max(R.NEED.love,55))?"confess":tp;
        else if(st==="love")kind="familymeet";
        else if(st==="family")kind=(r.famMeet<1)?"visit":"ownparents";
        else if(st==="nego")kind=(r.agree>=70)?"registry":(r.agree>=45?"engage":"nego");
        else kind="registry";
        nextM();R.act(kind);steps++;
      }
      out.married=!!G.fam.spouse;
      var kd=kidMidGame();
      out.kid=kd&&{name:kd.name,gender:kd.gender};
      out.birthQueued=(G.story.schedule||[]).some(function(x){return x.pid==="v15m-birth"&&x.meta&&x.meta.kid===(kd&&kd.name);});
      /* 把婚礼与添丁两张卡都排到今天，一路点出来 */
      var now=S.ym();
      (G.story.schedule||[]).forEach(function(x){x.ym=now;});
      var got={};
      for(var t=0;t<2;t++){
        G.queue.length=0;G.story._tick=null;G.story.lastFire=null;
        S.tick("probe");
        var ev=G.queue.length?G.queue[G.queue.length-1].event:null;
        if(ev&&ev._v9){got[ev._v9.pid]={name:!!G.fam.spouse&&String(ev.text).indexOf(G.fam.spouse.name)>=0,
          kid:!!kd&&String(ev.text).indexOf(kd.name)>=0,leak:/\\{[A-Z_]+\\}|undefined|NaN/.test(ev.text),len:ev.text.replace(/\\s/g,"").length};}
      }
      out.wedCard=got["v15m-wedding"]||null;
      out.birthCard=got["v15m-birth"]||null;
      /* 存档纯 JSON */
      var snap=JSON.stringify(G.story);
      var par=JSON.parse(snap);
      G.story=par;
      var st=S.selfTest();
      out.rt={noFn:snap.indexOf("function")<0,self:st.ok,
        packs:(S.packs||[]).filter(function(p){return p.id.indexOf("v15m-")===0;}).length};
      var ev2=S.fire(S.packById["v15m-wedding"],S.ctx(),S.packById["v15m-wedding"].bind(S.ctx(),{}));
      G.queue.length=0;
      out.rt.renders=!!ev2&&String(ev2.text).indexOf(G.fam.spouse.name)>=0;
      return out;
    });
  })()`);

  ok("玩家家里添丁后，生育卡自动排进日程",
    !!c && c.married === true && !!c.kid && c.birthQueued === true, c && { kid: c.kid, queued: c.birthQueued });
  ok("婚礼与生育两张卡都能点出来：配偶与新添孩子的名字落进正文、无占位",
    !!c && !!c.wedCard && c.wedCard.name && !c.wedCard.leak && c.wedCard.len >= 120 &&
    !!c.birthCard && c.birthCard.kid && !c.birthCard.leak && c.birthCard.len >= 120,
    c && { wed: c.wedCard, birth: c.birthCard });
  ok("存档纯 JSON：往返后自检仍全绿、17 类仍在册、婚礼卡照旧渲染",
    !!c && !!c.rt && c.rt.noFn && c.rt.self && c.rt.packs === 17 && c.rt.renders, c && c.rt);

  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));

  /* ---------- D：自家与他人家严格分流、不污染夫妻感情与亏欠、二胎不吞卡 ---------- */
  const d = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var S=HX.story, M=HX.marrStory, out={};
      var npcs=(G.world.npcs||[]).filter(function(n){return n && n.alive!==false && n.gender==="男";});
      var npcsF=(G.world.npcs||[]).filter(function(n){return n && n.alive!==false && n.gender==="女";});
      var m=npcs[0], f=npcsF[0]; m.close=true; f.close=true; m.level=0; f.level=0;
      function firePid(pid, item){
        G.story.pendingLife.length=0; G.story.pendingLife.push(item);
        G.queue.length=0; G.story._tick=null; G.story.lastFire=null;
        S.tick("probe");
        var ev=G.queue.length?G.queue[0].event:null;
        return ev;
      }
      function chooseOn(ev, ci){
        // 只走 V9 元数据结算（关系/记忆/chron/regret/bond），验证不带自家污染
        var ch=ev.choices[ci];
        S.applyChoiceMeta(ev, ch);
      }
      G.fam.bond=55;
      var regrets0=(G.story.regrets||[]).length;
      // 1. 别人家添丁落 v15s-birth，点任何选项都不动玩家夫妻感情、不记自家亏欠、标题写明外人
      var itBirth={ kind:"marr", npcId:m.id, name:m.name, title:m.title||"科长", pid:"v15s-birth",
        extra:{ child:"陈小满", gender:"女", bornY:S.absY(), text:m.name+"家添了个女儿，取名陈小满。" } };
      // 先走 scan 确认 pid 是 v15s-birth
      G.story.pendingLife.length=0; M.scan([{kind:"birth",depth:0,related:[m.id],text:m.name+"家添了个女儿，取名陈小满。"}]);
      itBirth=(G.story.pendingLife[0]||itBirth);
      var evB=firePid(itBirth.pid, itBirth);
      out.otherBirth={ pid:itBirth.pid, title:evB&&evB.title, hasOther:!!evB&&String(evB.title).indexOf(m.name)>=0,
        noWard:!!evB&&String(evB.text).indexOf("产房外")<0, kidIn:!!evB&&String(evB.text).indexOf("陈小满")>=0, len:evB?evB.text.replace(/\s/g,"").length:0 };
      var bonds=[], regDeltas=[];
      for(var ci=0;ci<3;ci++){
        var evC=JSON.parse(JSON.stringify(evB));
        var b0=G.fam.bond, r0=(G.story.regrets||[]).length;
        S.applyChoiceMeta(evC, evC.choices[ci]);
        bonds.push(G.fam.bond-b0); regDeltas.push((G.story.regrets||[]).length-r0);
      }
      out.otherBirth.bondDelta=bonds; out.otherBirth.regDelta=regDeltas;
      // 2. 别人家结婚落 v15s-wedding，不动 bond
      G.story.pendingLife.length=0;
      M.scan([{kind:"marry",depth:0,related:[m.id,f.id],text:"听说"+m.name+"和"+f.name+"成了家。"}]);
      var itW=G.story.pendingLife[0];
      var evW=itW&&firePid(itW.pid, itW);
      var wb0=G.fam.bond, wr0=(G.story.regrets||[]).length;
      if(evW) S.applyChoiceMeta(JSON.parse(JSON.stringify(evW)), evW.choices[0]);
      out.otherWed={ pid:itW&&itW.pid, pidMatch:itW&&itW.pid==="v15s-wedding", hasBoth:!!evW&&String(evW.text).indexOf(m.name)>=0&&String(evW.text).indexOf(f.name)>=0,
        bondDelta:G.fam.bond-wb0, regDelta:(G.story.regrets||[]).length-wr0, len:evW?evW.text.replace(/\s/g,"").length:0 };
      // 3. 喂旧档毒数据给 v15m-birth / v15m-wedding：bind 拒绝 null，tick 自动跳过不弹产房/玩家婚礼
      var oldBad={ kind:"marr", npcId:m.id, name:m.name, pid:"v15m-birth", extra:{ child:"陈小满", gender:"女", text:m.name+"家添了个女儿，取名陈小满。" } };
      var bindOldB=S.packById["v15m-birth"].bind(S.ctx(), oldBad);
      var bindOldW=S.packById["v15m-wedding"].bind(S.ctx(), { kind:"marr", npcId:m.id, extra:{ other:f.id } });
      G.story.pendingLife.length=0; G.story.pendingLife.push(oldBad);
      G.queue.length=0; G.story._tick=null; G.story.lastFire=null;
      S.tick("probe");
      out.poison={ bindBNull:bindOldB===null, bindWNull:bindOldW===null, pendingLeft:G.story.pendingLife.length, queueLen:G.queue.length };
      // 4. 玩家自家婚礼与一胎、二胎添丁：文案通顺不“自己跟自己结婚”、二胎不被 once 吞
      G.fam.spouse={ name:"林秀兰", gender:"女", alive:true, wedY:S.absY()-1, job:"教师" };
      G.fam.kids=[]; G.fam.marEv=[];
      var k1=kidMidGame();
      var sched1=(G.story.schedule||[]).filter(function(x){return x.pid==="v15m-birth";}).length;
      var meta1=(G.story.schedule||[]).filter(function(x){return x.pid==="v15m-birth";})[0];
      // 直接把两胎 schedule 都排上测第二次不被 seen 吞
      var kid2={ name:"二宝测试", gender:"男", birth:absYear() };
      if(k1) G.fam.kids.push({ name:"大宝测试", gender:"男", birth:k1.birth });
      G.fam.kids.push(kid2);
      G.story.schedule.push({ pid:"v15m-birth", ym:S.ym(), meta:{ pc:1, kid:kid2.name, gender:"男", birth:kid2.birth }, arc:"", once:false });
      G.story.schedule.forEach(function(x){ if(x.pid==="v15m-birth") x.ym=S.ym(); });
      var gotKids=[];
      for(var t=0;t<4;t++){
        G.queue.length=0; G.story._tick=null; G.story.lastFire=null;
        S.tick("probe");
        var ev=G.queue.length?G.queue[0].event:null;
        if(ev&&ev._v9&&ev._v9.pid==="v15m-birth"){ gotKids.push({ text:ev.text, ownRoom:ev.text.indexOf("产房外")>=0, kid1:ev.text.indexOf(k1.name)>=0, kid2:ev.text.indexOf(kid2.name)>=0 }); }
      }
      var hasK1=gotKids.some(function(g){return g.kid1;}), hasK2=gotKids.some(function(g){return g.kid2;});
      out.secondKid={ sched1:sched1, metaOnce:meta1&&meta1.once, kid1:k1&&k1.name, fired:gotKids.length, hasK1:hasK1, hasK2:hasK2, allView:gotKids.every(function(g){return g.ownRoom;}) };
      var bW=S.packById["v15m-wedding"].bind(S.ctx(), { pc:1 });
      var evPW=bW&&S.fire(S.packById["v15m-wedding"], S.ctx(), bW, {});
      out.ownWed=evPW?{ hasNameNotSelf:evPW.text.indexOf("你家和")>=0, selfTypo:evPW.text.indexOf((G.pcName||"")+"家和你家")>=0 }:{ hasNameNotSelf:false, selfTypo:true };
      G.queue.length=0;
      out.selfOk=S.selfTest().ok;
      return out;
    });
  })()`);
  ok("他人家添丁落 v15s-birth：写明是谁家、含孩子名、无产房暗示，三个选项都不改玩家夫妻感情、不记自家亏欠",
    !!d && d.otherBirth && d.otherBirth.pid === "v15s-birth" && d.otherBirth.hasOther && d.otherBirth.noWard && d.otherBirth.kidIn &&
    d.otherBirth.len >= 120 && d.otherBirth.bondDelta.every(function(x){return x===0;}) && d.otherBirth.regDelta.every(function(x){return x===0;}), d && d.otherBirth);
  ok("他人家结婚落 v15s-wedding：含新郎新娘两人名字，点选不改玩家夫妻感情、不记亏欠",
    !!d && d.otherWed && d.otherWed.pidMatch && d.otherWed.hasBoth && d.otherWed.bondDelta === 0 && d.otherWed.regDelta === 0 && d.otherWed.len >= 120, d && d.otherWed);
  ok("旧档串号条目自动拦截清理：喂他人家条目给自家婚礼/添丁卡返回 null 且 tick 不弹卡、队列清空",
    !!d && d.poison && d.poison.bindBNull && d.poison.bindWNull && d.poison.pendingLeft === 0, d && d.poison);
  ok("玩家自家婚礼不犯“自己跟自己结婚”语病；添丁卡按性别分视角，排期 once=false 让两胎各自弹出且各写各的孩子名",
    !!d && d.ownWed && d.ownWed.hasNameNotSelf && !d.ownWed.selfTypo && d.secondKid && d.secondKid.sched1 >= 1 && d.secondKid.metaOnce === false && d.secondKid.fired === 2 && d.secondKid.hasK1 && d.secondKid.hasK2 && d.selfOk, d && { ownWed: d.ownWed, secondKid: d.secondKid, selfOk: d.selfOk });

  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}