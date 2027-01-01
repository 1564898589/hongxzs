// 对话系统专项验收（0.92.31）：闲话不掷骰、身份有别、关系生变、交涉背后照算、摊牌才摊骰面、
// 判果与世界联动、不重样、界面自适应、无异常、存档兼容
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("G.energy=95");

  /* 计数：挡在 dice.play 门口，看普通交流是不是一个骰面都不弹 */
  await page.eval(`(function(){
    window.__diceCalls=0;
    if(window.HX&&HX.dice&&!HX.dice.__wrapped){
      var op=HX.dice.play;
      HX.dice.play=function(){window.__diceCalls++;return op.apply(this,arguments);};
      HX.dice.__wrapped=1;
    }
    return true;
  })()`);

  /* 1. 连续 20 次普通交流，一个骰子都不弹 */
  const s1 = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    var rel=getRel(n.id);rel.like=30;rel.trust=45;rel.known=25;
    G.screen='visit';G.energy=95;
    HX.talk.start(G,n.id,{via:'visit'});
    var topics=['greet','chat','life','family','work','past','thanks','daily'];
    var lines=[],checks=0,moods=0;
    for(var i=0;i<20;i++){
      var k=topics[i%topics.length];
      var r=HX.talk.say(k,i%3===0?'soft':(i%3===1?'blunt':'probe'));
      if(!r.ok){lines.push('ERR:'+(r.err||''));continue;}
      if(r.check)checks++;
      lines.push(r.line);
      if(/（他看了看表）/.test(r.line))moods++;
    }
    return {dice:window.__diceCalls,checks:checks,n:lines.length,uniq:new Set(lines).size,
      same2:lines.some(function(x,i){return i>0&&x===lines[i-1];}),
      rejects:lines.filter(function(x){return /^ERR:/.test(x);}).length,
      ov:!!document.querySelector('.hxd-ov'),log:G.talk.log.length,round:G.talk.round};
  })()`);
  ok("连续 20 次闲话：零骰面、零判定卡", s1.dice === 0 && s1.checks === 0 && s1.rejects === 0 && !s1.ov && s1.round === 20, s1);
  ok("20 句里不重样（至少 12 种说法，且无相邻重复）", s1.uniq >= 12 && !s1.same2, { uniq: s1.uniq, same2: s1.same2 });

  /* 2. 身份有别：领导/机关/基层/生意/老交情各说各的（补几位不同来路的人） */
  const s2 = await page.eval(`(function(){
    var made=[
      {id:'t2lead',name:'何书记',age:55,gender:'男',level:6,title:'市委书记',probity:.6},
      {id:'t2buro',name:'钱科长',age:44,gender:'女',level:1,title:'市局科长',probity:.55},
      {id:'t2grass',name:'孙会计',age:46,gender:'男',level:0,title:'村会计',probity:.5},
      {id:'t2biz',name:'李老板',age:48,gender:'男',biz:true,level:0,title:'',probity:.4},
      {id:'t2kin',name:'束堂哥',age:38,gender:'男',kin:true,level:0,title:'',probity:.5}
    ];
    var added=[],rank0=G.rank;G.rank=3;
    made.forEach(function(x){x.alive=true;G.world.npcs.push(x);added.push(x.id);});
    var seen={},texts=[];
    made.forEach(function(n){
      var rel=getRel(n.id);rel.like=30;rel.trust=45;rel.known=40;
      G.energy=95;G.screen='visit';
      HX.talk.start(G,n.id,{via:'visit'});
      var r=HX.talk.say('work','soft');
      if(r.ok){seen[HX.talk._bandOf(n)]=1;texts.push(r.line);}
      try{HX.talk.end();}catch(e){}
    });
    G.world.npcs=G.world.npcs.filter(function(x){return added.indexOf(x.id)<0;});G.rank=rank0;
    return {bands:Object.keys(seen),n:texts.length,uniq:new Set(texts).size};
  })()`);
  ok("不同身份的人对同一话题说不同的话（五路语域都不同）", s2.bands.length === 5 && s2.uniq === s2.n, s2);

  /* 3. 关系生变：交恶的人先把话顶回来，交好的人带暖句 */
  const s3 = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    var rel=getRel(n.id);
    var saved={like:rel.like,trust:rel.trust,known:rel.known};
    G.energy=95;G.screen='visit';
    rel.like=-40;rel.trust=10;rel.known=30;
    HX.talk.start(G,n.id,{via:'visit'});
    var cold=HX.talk.say('chat','soft');
    try{HX.talk.end();}catch(e){}
    G.energy=95;rel.like=70;rel.trust=80;rel.known=60;
    HX.talk.start(G,n.id,{via:'visit'});
    var warm=HX.talk.say('chat','soft');
    try{HX.talk.end();}catch(e){}
    rel.like=saved.like;rel.trust=saved.trust;rel.known=saved.known;
    return {cold:cold.line,warm:warm.line,diff:cold.line!==warm.line,
      coldCold:/(有事说事|话说完就走|还有什么说|别绕了|还有脸来)/.test(cold.line||'')};
  })()`);
  ok("同一个人，交恶时话是冷的、交好时话是暖的", s3.diff && s3.coldCold, s3);

  /* 4. 交涉背后真算：属性高时成色明显更好（按月抽样十二次） */
  const s4 = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    var rel=getRel(n.id),saved={like:rel.like,trust:rel.trust,known:rel.known,fear:rel.fear};
    var st=G.stats,savedSt={popularity:st.popularity,peers:st.peers,competence:st.competence,integrity:st.integrity,trust:st.trust};
    var mo0=G.month,sc0=G.sched.cur;
    function trial(){
      var n0=0,sum=0;
      for(var m=1;m<=12;m++){
        G.month=m;G.sched.cur=0;G.energy=95;G.screen='visit';
        rel.like=30;rel.trust=40;rel.known=20;rel.fear=0;
        HX.talk.start(G,n.id,{via:'visit'});
        var r=HX.talk.say('support','soft');
        if(r.ok){n0++;sum+=r.tier==='win'?3:r.tier==='ok'?2:r.tier==='half'?1:0;}
        try{HX.talk.end();}catch(e){}
      }
      return n0?sum/n0:0;
    }
    st.popularity=5;st.peers=5;st.competence=5;st.integrity=5;st.trust=5;
    var low=trial();
    st.popularity=95;st.peers=95;st.competence=95;st.integrity=95;st.trust=95;
    var high=trial();
    G.month=mo0;G.sched.cur=sc0;
    rel.like=saved.like;rel.trust=saved.trust;rel.known=saved.known;rel.fear=saved.fear;
    Object.keys(savedSt).forEach(function(k){st[k]=savedSt[k];});
    return {low:Math.round(low*100)/100,high:Math.round(high*100)/100};
  })()`);
  ok("交涉成色由属性与交情实算（高属性明显好于低属性）", s4.high > s4.low, s4);

  /* 5. 高风险摊牌才弹骰面：界面出现骰子，判果与骰面同一份 */
  const s5a = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    var rel=getRel(n.id);rel.like=20;rel.trust=40;rel.known=50;rel.fear=30;   /* 摊牌前提：对方位子高于你时需有几分畏惧（受职位约束） */
    G.energy=95;G.screen='visit';
    HX.talk.start(G,n.id,{via:'visit'});
    window.__pre={f:rel.fear,l:rel.like,t:rel.trust,m:(n.mem||[]).length};
    var before=window.__diceCalls;
    HX.talk.go('press','hard');
    var r=G.talk&&G.talk.last;
    return {calls:window.__diceCalls-before,ov:!!document.querySelector('.hxd-ov'),last:r&&r.k};
  })()`);
  await new Promise((r) => setTimeout(r, 1400));
  const s5b = await page.eval(`(function(){
    var ov=document.querySelector('.hxd-ov');
    var txt=ov?ov.textContent:'';
    return {ov:!!ov,txt:txt.slice(0,160),hasDie:/D20|骰|→/.test(txt)};
  })()`);
  await page.eval(`(function(){var b=document.querySelector('.hxd-ov [data-act="ok"]');if(b)b.click();return true;})()`);
  await new Promise((r) => setTimeout(r, 400));
  await page.eval(`(function(){var b=document.querySelector('.hxd-ov [data-act="ok"]');if(b)b.click();return true;})()`);
  await new Promise((r) => setTimeout(r, 300));
  const s5d = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id),pre=window.__pre||{};
    var last=G.talk&&G.talk.last;
    var line=(G.talk&&G.talk.log||[]).filter(function(x){return x.w==='s';}).slice(-1)[0];
    return {last:last&&last.kind,ov:!!document.querySelector('.hxd-ov'),s:line&&line.t,
      df:rel.fear-pre.f,dl:Math.round(rel.like-pre.l),dt:rel.trust-pre.t,dm:(n.mem||[]).length-pre.m};
  })()`);
  ok("摊牌触发骰面（普通闲话与交涉不触发）", s5a.calls === 1 && s5b.ov && s5b.hasDie, { a: s5a, b: s5b });
  ok("骰面演完回到对话，结果是同一份账", s5d.last === "risky" && !s5d.ov && /认|记|松口|顶/.test(s5d.s || ""), s5d);

  /* 6. 判果与世界联动：关系账真动了，并留了一笔记忆 */
  ok("摊牌判果落到关系账上，并留下一笔记忆",
    (s5d.df !== 0 || s5d.dl !== 0 || s5d.dt !== 0) && s5d.dm > 0, s5d);

  /* 7. 交涉成功也落关系与世界：记忆/人情/关系网至少动一样 */
  const s7 = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id);
    rel.like=40;rel.trust=50;rel.known=30;G.energy=95;
    G.screen='visit';HX.talk.start(G,n.id,{via:'visit'});
    var k0=rel.known,l0=rel.like,bl=(G.world.bondLog||[]).length,mem0=(n.mem||[]).length;
    var got=null;
    for(var m=1;m<=12&&!got;m++){
      var mo0=G.month;G.month=m;G.energy=95;
      G.screen='visit';HX.talk.start(G,n.id,{via:'visit'});
      var r=HX.talk.say('bond','soft');
      if(r.ok&&r.tier==='win')got={m:m,line:r.line,tags:r.tags};
      try{HX.talk.end();}catch(e){}
    }
    return {got:got,k:rel.known-k0,bl:(G.world.bondLog||[]).length-bl,mem:(n.mem||[]).length-mem0};
  })()`);
  ok("交涉成功会加深了解或写下关系网留痕", !!s7.got && (s7.k > 0 || s7.bl > 0 || s7.mem > 0), s7);

  /* 8. 界面：人物卡、时间线、话题分组、提示都在；窄屏不破版 */
  await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    var rel=getRel(n.id);rel.like=30;rel.known=40;G.energy=95;
    G.screen='visit';HX.talk.start(G,n.id,{via:'visit'});
    HX.talk.say('chat','soft');HX.talk.say('life','soft');
    var bs=document.querySelectorAll('button');
    for(var i=0;i<bs.length;i++){if(/知道了|开始|继续/.test(bs[i].textContent||'')){try{bs[i].click();}catch(e){}}}
    document.querySelectorAll('div').forEach(function(d){try{if(getComputedStyle(d).position==='fixed'&&(d.innerText||'').indexOf('开年第一天')>=0)d.style.display='none';}catch(e){}});
    return true;
  })()`);
  await new Promise((r) => setTimeout(r, 600));
  const u1 = await page.eval(`(function(){
    var h=document.querySelector('.tl2-head'),log=document.querySelector('.tl2-log'),
      chips=document.querySelectorAll('.tl2-t'),hint=document.querySelector('.tl2-hint'),
      bars=document.querySelectorAll('.tl2-bar');
    return {head:!!h,bars:bars.length,log:!!log,bubbles:document.querySelectorAll('.tl2-b').length,
      chips:chips.length,hint:hint&&hint.textContent.slice(0,40),rows:document.body.scrollWidth<=document.documentElement.clientWidth+2};
  })()`);
  ok("谈话界面：人物卡（含三条关系条）、时间线、话题分组、提示齐全", u1.head && u1.bars === 3 && u1.log && u1.bubbles >= 4 && u1.chips >= 8 && /不掷骰子/.test(u1.hint || ""), u1);
  await page.shot("_dev/shots/talk2-desktop.png").catch(() => { });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 400));
  const u2 = await page.eval(`(function(){
    var over=document.documentElement.scrollWidth>document.documentElement.clientWidth+2;
    var head=document.querySelector('.tl2-head');
    return {over:over,w:document.documentElement.clientWidth,headW:head?head.getBoundingClientRect().width:0};
  })()`);
  await page.shot("_dev/shots/talk2-mobile.png").catch(() => { });
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  ok("390 窄屏不横向溢出、人物卡收得下", !u2.over && u2.headW > 0 && u2.headW <= 390, u2);

  /* 9. 存档：谈话是纯 JSON，关系与世界落盘 */
  const s9 = await page.eval(`(function(){
    save();
    var raw=localStorage.getItem(slotKey(curSlot()))||'';
    var o=null;try{o=JSON.parse(raw);}catch(e){}
    var memOf=(o&&o.rel)||null;
    return {len:raw.length,hasTalk:!!(o&&o.talk),talkV:o&&o.talk&&o.talk.v,
      json:JSON.stringify(G.talk||{}).indexOf('function')<0,hasRel:!!(o&&o.rel)};
  })()`);
  ok("存档：谈话是纯 JSON、关系账在档里", s9.len > 0 && s9.json && s9.hasRel, s9);

  /* 10. 无页面异常 */
  await page.eval(`(function(){try{HX.talk.end();}catch(e){}G.screen=null;G.queue=[];G.personView=null;render();return true;})()`);
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 4));

  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
  if (bad.length) process.exitCode = 1;
}