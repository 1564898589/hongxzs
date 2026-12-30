// V17 人物记忆 MEM v2 验收（§十二 十项）：
// 结构与上限 / 不遗忘 / 不误引 / 不乱知 / 评价有据 / 重遇识别 / 死亡不互动 / 旧档补齐 / 体积
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* ① 结构：第六年时每条记忆都带着事由、分量、态度、头一次年份与当时单位 */
  const s6 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515001,"P06");
      simDrainUi();
      simRunYears(6,{persona:"balanced"});
      var total=0,bad=[],over=0,maxLen=0,major=0;
      G.world.npcs.forEach(function(n){
        if(!n.mem||!n.mem.length)return;
        maxLen=Math.max(maxLen,n.mem.length);
        if(n.mem.length>MEM_KEEP)over++;
        n.mem.forEach(function(m0){
          var m=memNorm(m0);total++;
          if(typeof m.text!=="string"||!m.text)bad.push("text");
          if(typeof m.k!=="string"||!m.k)bad.push("k");
          if(typeof m.w!=="number"||m.w<0||m.w>100)bad.push("w");
          if(typeof m.y!=="number"||typeof m.y0!=="number")bad.push("y");
          if(typeof m.att!=="string")bad.push("att");
          if(m.who!==PC_ID)bad.push("who");
          if(m.y0>G.year||m.y>G.year)bad.push("future");
          if(m.w>=MEM_MAJOR)major++;
        });
      });
      return {total:total,bad:bad.slice(0,6),over:over,maxLen:maxLen,major:major,
        saveKB:Math.round(JSON.stringify(G).length/1024),year:G.year};
    });
  })()`);
  ok("第六年：记忆条目字段齐（事由/分量/态度/头一次年份/单位），无未来事", s6.total > 0 && s6.bad.length === 0, s6);
  ok("第六年：一人账上不超过 16 条", s6.maxLen <= 16 && s6.over === 0, { maxLen: s6.maxLen, over: s6.over });

  /* ② 不遗忘：第六年最重的一笔，到第十八年仍在，分量不减；体积受控 */
  const s18 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515001,"P06");
      simDrainUi();
      simRunYears(6,{persona:"balanced"});
      var pick=null;
      G.world.npcs.forEach(function(n){
        if(pick||!n.mem||n.alive===false)return;
        var m=memTop(n,1,MEM_MAJOR)[0];
        if(m)pick={id:n.id,text:m.text,k:m.k,w:m.w,y:m.y};
      });
      var len6=0;
      if(pick){var n0=findNpc(pick.id);len6=n0.mem.length;}
      simRunYears(12,{persona:"balanced"});
      var kept=false,wNow=0,curLen=0;
      if(pick){
        var n1=findNpc(pick.id);
        if(n1&&n1.mem){
          curLen=n1.mem.length;
          n1.mem.forEach(function(m){m=memNorm(m);if(m.text===pick.text){kept=true;wNow=m.w;}});
        }
      }
      var rawKB=Math.round(JSON.stringify(G).length/1024), kb=rawKB;
      try{kb=Math.round(compactSaveText(JSON.stringify(G)).length/1024);}catch(e){}
      return {pick:pick,kept:kept,wNow:wNow,len6:len6,curLen:curLen,year:G.year,
        saveKB:kb,rawKB:rawKB};
    });
  })()`);
  ok("十二年后重的旧账还在账上，分量一分不减", !!s18.pick && s18.kept && s18.wNow >= 70, s18);
  /* 看的是真落盘的那份文本（compactSaveText 之后写进 localStorage 的），不是内存里的整份 JSON */
  ok("二十年前后存档体积仍受控（实际落盘文本）", s18.saveKB < 2600, { saveKB: s18.saveKB, rawKB: s18.rawKB, year: s18.year });

  /* ③ 不误引 / 不乱知 */
  const s2 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("township",771003,"P06");
      simDrainUi();
      simRunYears(3,{persona:"balanced"});
      var target=null;
      /* 重的旧账不一定在第三年就攒出来：再往后走两年，有人身上总会有一笔重事 */
      for(var round2=0;round2<3&&!target;round2++){
        G.world.npcs.forEach(function(n){
          if(target||!n.mem||n.alive===false)return;
          if(typeof personVoiceKey==="function"&&personVoiceKey(n))return;
          var m=memTop(n,1,MEM_MAJOR)[0];
          if(m)target={id:n.id,text:m.text};
        });
        if(!target)simRunYears(2,{persona:"balanced"});
      }
      var citedOK=null,cite="";
      if(target){
        /* 场面闸（在演的事、今年走了人、有人在查、群众受损）开着时只说平话，
           旧事重提本来就会被按住 —— 这里验的是闸开着时的引旧事，先把模拟台推高的
           信访/纪律按回正常，免得拿"闸关了"当"不会引旧事"。 */
        if(typeof pvGrave==="function"&&pvGrave()){
          if(G.local)G.local.petition=50;
          if(G.hidden)G.hidden.discipline=30;
          if(G.expose)G.expose.heat=0;
          if(G.local){G.local.safety=60;G.local.livelihood=55;}
        }
        var n2=findNpc(target.id),rel2=getRel(n2.id);
        var rk=memRecallLine(n2,"apart",rel2,{next:function(){return 0.5;}},false);
        cite=rk?rk.g:"";
        citedOK=!!cite&&cite.indexOf(target.text)>=0&&
          (n2.mem||[]).some(function(m){return (m.text||"").indexOf(target.text)>=0;});
      }
      var stranger=null;
      G.world.npcs.forEach(function(n){
        if(stranger||n.close||n.alive===false)return;
        if(G.rel&&G.rel[n.id])return;
        if(n.mem&&n.mem.length)return;
        if(personMetOk(n))return;      /* 打过照面（有 bond、有人情账）的不算陌生人 */
        stranger=n;
      });
      var unk=null;
      if(stranger){
        var ass=HX.dossier.assess(stranger).text;
        unk={met:personMetOk(stranger),sayLen:personFirstSayHtml(stranger).length,fresh:/素不相识/.test(ass)};
      }
      return {target:target?{text:target.text}:null,citedOK:citedOK,unk:unk};
    });
  })()`);
  ok("他说起旧事，引的是账上真有的那一句", s2.citedOK === true, s2);
  ok("没见过的人不凭空开口、评语也不替他编印象",
    !!s2.unk && s2.unk.met === false && s2.unk.sayLen === 0 && s2.unk.fresh, s2.unk);

  /* ④ 评价有据 / 卡片显示 / 重遇年数 */
  const s3 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515002,"P06");
      simDrainUi();
      simRunYears(2,{persona:"balanced"});
      var boss=G.npc.boss?findNpc(G.npc.boss.wid):null;
      if(!boss)return {err:"no boss"};
      remember(boss,"你在关键时候替他担了一次。","good");
      remember(boss,"你当众驳过他的面子。","bad");
      var ass=HX.dossier.assess(boss);
      var memLen=(boss.mem||[]).length;
      var card=npcMemHtml(boss);
      var rel=getRel(boss.id);
      rel.lastAt=pcMonthIdx();
      rel.prevAt=rel.lastAt-48;
      var card2=npcMemHtml(boss);
      var re=memReunionNote(boss);
      var cited=0;
      (ass.text.match(/「([^」]+)」/g)||[]).forEach(function(q){
        q=q.slice(1,-1).replace(/…$/,"");
        if((boss.mem||[]).some(function(m){
          var t=(m.text||"");
          return t.indexOf(q)>=0||q.indexOf(t)>=0;
        }))cited++;
      });
      return {memLen:memLen,memLenOut:ass.memLen,cited:cited,
        hasKind:card.indexOf("他记着你的事")>=0,hasPl:card.indexOf("时在")>=0,
        hasReunion:re.length>0&&card2.indexOf("隔了")>=0,re:re};
    });
  })()`);
  ok("评语数出的件数与账上一致，引的那几句都真在账上",
    !!s3 && s3.memLenOut >= s3.memLen && s3.memLen > 0 && s3.cited > 0, s3);
  ok("人物卡列出他记着的事，隔了四年重见先说年数",
    !!s3 && s3.hasKind && s3.hasPl && s3.hasReunion, s3);

  /* ⑤ 死亡不互动 / 上限腾格子 / 旧档补齐 */
  const s4 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515003,"P06");
      simDrainUi();
      var n=findNpc(G.npc.boss.wid);
      var act=null;
      INTERACT.forEach(function(a){if(!act&&a.time===curTimeType())act=a;});
      if(!act||!n)return {err:"no act"};
      function tryOne(alive){
        n.alive=alive;G.energy=80;
        G.queue=[];G.screen=null;G.pendingBudget=null;
        var rel=getRel(n.id),lb=rel.like,before=G.energy;
        var need=act.need?act.need(n,rel):null;
        try{interact(n.id,act.key);}catch(e){}
        return {spent:before-G.energy,like:rel.like-lb,need:need};
      }
      var dead=tryOne(false);
      var live=tryOne(true);
      n.alive=true;
      /* 腾格子：二十条轻的加一条重的，重的必须在，条数回到上限 */
      var m2=findNpc(G.npc.disc.wid);
      m2.mem=[];m2.memFaded=0;
      for(var i=0;i<20;i++)remember(m2,"一件日常往来 "+i+"。","");
      remember(m2,"你许过他一个位置。","up");
      var hasMajor=memTop(m2,20,MEM_MAJOR).length>=1;
      var len=m2.mem.length;
      /* 旧档：只有老四格的条目，读档时补齐 */
      var m3=findNpc(G.npc.rival.wid);
      m3.mem=[{text:"被你当面敲打过。",year:1,month:3,cls:"bad"}];
      m3.memFaded=0;
      memRepair();
      var old=m3.mem[0];
      return {dead:dead,live:live,hasMajor:hasMajor,len:len,faded:m2.memFaded,
        old:{k:old.k,w:old.w,att:old.att,y0:old.y0,ok:old.k==="冲突"&&old.w===84&&old.y0===1}};
    });
  })()`);
  ok("已故的人没有私下动作可做（活着的人仍照常扣精力）",
    !!s4 && s4.dead.spent === 0 && s4.live.spent > 0, s4);
  ok("账满了先腾轻的：重的那一笔留得住，条数守在上限",
    !!s4 && s4.hasMajor && s4.len <= 16 && s4.faded > 0, s4 && { hasMajor: s4.hasMajor, len: s4.len, faded: s4.faded });
  ok("旧档四格老条目读档时补齐事由、分量、态度与头一次年份", !!s4 && s4.old.ok, s4 && s4.old);

  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}