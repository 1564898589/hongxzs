// 生成人物喜好/爱好/外号闭环 + 固定具名男性 + 相对年份收口
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) { if (ok) { passed++; return; } failed++; console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 800)); }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await page.eval("G.energy=90");

  /* A. 固定具名者全部男性；夏钦阳旧档女脸缓存也会被纠正 */
  const A = await page.eval(`(function(){try{
    var fixed=(window.FIXED_NAMES||[]).concat([window.VILLAIN_NAME||"周均谕"]);
    var hit=G.world.npcs.filter(function(n){return fixed.indexOf(n.name)>=0;});
    var badGen=hit.filter(function(n){return n.gender!=="男";}).map(function(n){return n.name;});
    var n=hit.filter(function(x){return x.name==="夏钦阳";})[0]||hit.filter(function(x){return ["汤龙","刘鑫季","沈恒","蔡文杰","刘家俊"].indexOf(x.name)>=0;})[0];
    if(!n) return {err:"no-fixed", names:hit.map(function(x){return x.name;})};
    n.gender="女"; n.female=true;
    G.hxPortraitProfiles[n.id]={por:"f01",root:"f01",age0:30};
    var pid=HX.portraits.profileOfNpc(n);
    var ent=HX.portraits.LIB.filter(function(x){return x.id===pid;})[0];
    var p=window.HX_PORTRAITS;
    G.hxPortraitProfiles[n.id]={seed:1,female:true,fi:0,hi:0,hli:0,bi:0,ei:0,ni:0,mi:0,exi:0,gi:0,pi:0,ski:0,hci:0};
    var pf=p.profileOf(n);
    return {fixedCount:hit.length, badGen:badGen, name:n.name, gender:n.gender, pid:pid, porG:ent&&ent.g, pfFemale:pf&&pf.female};
  }catch(e){return {err:String(e)};}})()`);
  chk(!A.err && A.fixedCount >= 10 && A.badGen.length === 0 && A.gender === "男" && A.porG === "男" && A.pfFemale === false,
    "固定具名者一律男性且旧档女脸缓存被纠正", A);

  /* B. 相对年份显示收口：档案履历/在册年份/政治日志/年终按钮 */
  const B = await page.eval(`(function(){try{
    var out={};
    G.year=1;G.month=1;
    var oldH=G.history;
    G.history=[{year:1,title:"某职",place:"某地"}];
    var hc=historyCardHtml();
    G.history=oldH;
    out.histAbs=/2000年/.test(hc)&&!/第1年/.test(hc);
    openScreen('dossier');
    var dk=document.querySelector('.dosx-k');
    var body=document.querySelector('.screen')?document.querySelector('.screen').textContent:"";
    out.dosK=dk?dk.textContent:"";
    if(!out.dosK)out.dosK=((document.querySelector(".screen")||document.body).textContent.match(/2000年/g)||[]).join(",");
    out.dosNoRel=!/在册第/.test(body)&&!/第几年度/.test(body);
    var A0=hxAxisEnsure(); var l0=A0.politicalAxisLog.length, h0=A0.politicalProfileHistory.length;
    hxAxisShift({economic:3},"测试");
    A0.politicalProfileHistory.push({y:1,axis:JSON.parse(JSON.stringify(A0.politicalAxis)),drift:0,label:"平衡"});
    var pc=hxProfileCardHtml();
    var endh=hxEndPoliticalHtml?hxEndPoliticalHtml():"";
    out.polAbs=/2000年1月/.test(pc)&&!/第1年1月/.test(pc);
    A0.politicalAxisLog.length=l0; A0.politicalProfileHistory.length=h0;
    closeScreen();
    out.pcSnip=pc.slice(0,180);
    return out;
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,200)};}})()`);
  chk(!B.err && B.histAbs && /2000/.test(B.dosK || "") && B.dosNoRel && B.polAbs, "档案履历/在册年份/政治日志均显示公历年份", B);

  /* C. 生成人物人人有喜好+爱好，外号有有无；确定性；固定设定不被覆盖 */
  const C = await page.eval(`(function(){try{
    var fixed=(window.FIXED_NAMES||[]).concat([window.VILLAIN_NAME||"周均谕"]);
    var gen=[],withNick=0,noNick=0,bad=[],det=true,traitBad=0,oddCount=0,oddBad=0;
    var npcs=G.world.npcs||[];
    for(var i=0;i<npcs.length;i++){
      var n=npcs[i]; if(!HX.npcFlavor) return {err:"no api"};
      var isFixed=fixed.indexOf(n.name)>=0;
      var f=HX.npcFlavor(n);
      if(!f){ if(isFixed) continue; return {err:"null flavor", name:n.name}; }
      if(!isFixed){
        gen.push(n.name);
        if(!f.like||!f.hobby) bad.push(n.name+":空");
        if(f.trait!==n.trait) traitBad++;
        if(f.nick) withNick++; else noNick++;
        if(f.odd){ oddCount++; var pool=(window.NPC_ODD_POOLS||{})[f.trait]; if(!pool||pool.indexOf(f.odd)<0) oddBad++; }
        var f2=HX.npcFlavor(n);
        if(f2.like!==f.like||f2.hobby!==f.hobby||f2.nick!==f.nick||f2.odd!==f.odd) det=false;
      }
    }
    var zy=(G.world.npcs||[]).filter(function(x){return x.name==="张正宇";})[0];
    var fz=zy&&HX.npcFlavor(zy);
    var zj=(G.world.npcs||[]).filter(function(x){return x.name==="周均谕";})[0];
    var fzj=zj&&HX.npcFlavor(zj);
    var csb=(G.world.npcs||[]).filter(function(x){return x.name==="陈世斌";})[0];
    var fcsb=csb&&HX.npcFlavor(csb);
    return {gen:gen.length,withNick:withNick,noNick:noNick,bad:bad.slice(0,3),det:det,traitBad:traitBad,
      oddCount:oddCount,oddBad:oddBad,
      zy:fz&&{nick:fz.nick,hobby:fz.hobby}, zj:fzj&&{nick:fzj.nick,hobby:fzj.hobby}, csbFixed:!!fcsb&&fcsb.fixed};
  }catch(e){return {err:String(e)};}})()`);
  chk(!C.err && C.gen >= 10 && C.bad.length === 0 && C.det && C.traitBad === 0
    && C.withNick > 0 && C.noNick > 0 && C.oddCount > 0 && C.oddBad === 0
    && C.zy && C.zy.nick === "懂车帝" && /吉他/.test(C.zy.hobby || "")
    && C.zj && C.zj.nick === "股神" && /炒股/.test(C.zj.hobby || ""),
    "生成人物人人有喜好/爱好、部分有外号、部分有异于常人、按性格且稳定，固定设定优先", C);

  /* D. 档案页展示：生成人物有喜好/爱好/(外号)，固定人物只显示自己的设定 */
  const D = await page.eval(`(async function(){try{
    var npcs=G.world.npcs||[];
    var fixed=(window.FIXED_NAMES||[]).concat([window.VILLAIN_NAME||"周均谕"]);
    var withNick=null,noNick=null,withOdd=null;
    for(var i=0;i<npcs.length;i++){
      var n=npcs[i]; if(fixed.indexOf(n.name)>=0) continue;
      var f=HX.npcFlavor(n);
      if(f.nick&&!withNick) withNick=n; if(!f.nick&&!noNick) noNick=n;
      if(f.odd&&!withOdd) withOdd=n;
      if(withNick&&noNick&&withOdd) break;
    }
    function grab(n){ openPerson(n.id); var el=document.querySelector('.person-modal'); var t=el?el.textContent:''; var ks=[].slice.call(document.querySelectorAll('.person-modal .dz-k')).map(function(x){return x.textContent;}); try{closePerson();}catch(e){} return {t:t,ks:ks}; }
    var w=grab(withNick), nn=grab(noNick), oo=withOdd?grab(withOdd):null;
    var rj=npcs.filter(function(x){return x.name==="刘芮州";})[0];
    var r=grab(rj);
    var fw=HX.npcFlavor(withNick), fn=HX.npcFlavor(noNick), fo=withOdd?HX.npcFlavor(withOdd):null;
    return {
      wOk:/喜好/.test(w.t)&&/爱好/.test(w.t)&&w.t.indexOf(fw.like)>=0&&w.t.indexOf(fw.hobby)>=0&&w.t.indexOf(fw.nick)>=0,
      nOk:/喜好/.test(nn.t)&&/爱好/.test(nn.t)&&nn.t.indexOf(fn.like)>=0&&nn.t.indexOf(fn.hobby)>=0&&nn.ks.indexOf("外号")<0,
      oddOk:!!oo&&oo.ks.indexOf("异于常人")>=0&&oo.t.indexOf(fo.odd)>=0,
      fixedOk:r.ks.indexOf("喜好")<0&&/异于常人/.test(r.t)&&!/体检记录/.test(r.t)
    };
  }catch(e){return {err:String(e)};}})()`);
  chk(!D.err && D.wOk && D.nOk && D.oddOk && D.fixedOk, "档案页：生成人物展示喜好/爱好/外号/异于常人，固定人物保留原设定且刘芮州无体检记录字样", D);

  /* E. 谈话闭环：头卡显示喜好，聊喜好给出对应回话并小幅涨了解/好感（一趟一次），无喜好者被挡 */
  const E = await page.eval(`(async function(){try{
    var npcs=G.world.npcs||[];
    var fixed=(window.FIXED_NAMES||[]).concat([window.VILLAIN_NAME||"周均谕"]);
    var n=null;
    for(var i=0;i<npcs.length;i++){ if(fixed.indexOf(npcs[i].name)<0 && npcs[i].alive!==false){n=npcs[i];break;} }
    var f=HX.npcFlavor(n);
    G.screen='visit'; G.energy=90;
    HX.talk.start(G,n.id,{via:'visit'});
    var html=HX.talk.screenHtml();
    var rel=getRel(n.id); rel.like=10; rel.trust=30; rel.known=10;
    var k0=rel.known,l0=rel.like;
    var r1=HX.talk.say('hobby','soft');
    var tag1=G.talk.log.slice(-3).map(function(x){return x.t;}).join('|');
    var r2=HX.talk.say('hobby','blunt');
    var tag2=G.talk.log.slice(-2).map(function(x){return x.t;}).join('|');
    var out={ok1:r1.ok,ok2:r2.ok,line1:r1.line,has1:r1.line&&(r1.line.indexOf(f.hobby)>=0||r1.line.indexOf(f.hobbyShort)>=0||r1.line.indexOf(f.like)>=0),
      head:/聊喜好/.test(html)&&/喜好/.test(html)&&/爱好/.test(html),
      used:G.talk.used.hobby===1, kn:rel.known-k0, lk:rel.like-l0,
      bonus1:/聊到心头好/.test(tag1||''), bonus2:/聊到心头好/.test(tag2||''),
      hasTopic:html.indexOf('聊喜好')>=0};
    try{HX.talk.end();}catch(e){}
    var csb=npcs.filter(function(x){return x.name==="陈世斌";})[0];
    if(csb){
      G.screen='visit';G.energy=90;HX.talk.start(G,csb.id,{via:'visit'});
      var r3=HX.talk.say('hobby','soft');
      out.csbBlocked=!r3.ok&&/摸清|喜好/.test(r3.err||'');
      try{HX.talk.end();}catch(e){}
    } else out.csbBlocked=true;
    return out;
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,200)};}})()`);
  chk(!E.err && E.ok1 && E.ok2 && E.has1 && E.head && E.hasTopic && E.used && E.kn >= 1 && E.lk >= 1
    && E.bonus1 && !E.bonus2 && E.csbBlocked, "谈话闭环：头卡展示喜好、聊喜好按人回话并涨了解/好感（一趟一次）", E);

  /* F. 风闻闭环：机关/席间风闻会按人物喜好或外号说人，不用额外骰子也能稳定出现 */
  const F = await page.eval(`(function(){try{
    var npcs=G.world.npcs||[];
    var shortMap={}, nickMap={};
    npcs.forEach(function(n){var f=HX.npcFlavor(n);if(f){if(f.hobbyShort)shortMap[f.hobbyShort]=1;if(f.nick)nickMap[f.nick]=1;}});
    var ry=G.year, rm=G.month, re=G.energy;
    var seen=[], n0=(G.world.rumors||[]).length;
    for(var i=0;i<80;i++){ G.year=1+Math.floor(i/12); G.month=1+(i%12); G.energy=(i*13)%100; try{maybeInsiderRumor(i%2?'banquet':'work');}catch(e){} }
    var added=(G.world.rumors||[]).slice(0,(G.world.rumors||[]).length-n0);
    added.forEach(function(r){ if(!r.related||!r.related.length)return; var txt=r.text||""; var hb=false,nk=false;
      Object.keys(shortMap).forEach(function(k){if(k&&txt.indexOf(k)>=0&&/得空|就/.test(txt))hb=true;});
      Object.keys(nickMap).forEach(function(k){if(k&&txt.indexOf("「"+k+"」")>=0)nk=true;});
      if(hb||nk) seen.push(txt);
    });
    G.year=ry;G.month=rm;G.energy=re;
    return {added:added.length,hits:seen.length,sample:seen.slice(0,2)};
  }catch(e){return {err:String(e)};}})()`);
  chk(!F.err && F.hits >= 1, "风闻会按人物喜好/外号说人（与谈话、档案同一份设定）", F);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY npcflavor " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
