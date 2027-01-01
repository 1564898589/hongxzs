// 0.34.0 人物说话：口风按「层级 × 分管口」分层 / 认知范围 / 反重复 / 接触渠道按职级
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(200);

  const base = await page.eval(`(function(){
    var npcs=G.world.npcs.filter(function(n){return n&&n.alive!==false;});
    var out={n:npcs.length,noFocus:0,tier:{},empty:0,leak:[],alien:[]};
    var allFocus={},allTier={};
    Object.keys(SCOPE_INTEL).forEach(function(k){SCOPE_INTEL[k].forEach(function(x){allFocus[x.s]=x.lo;});});
    TIER_INTEL.forEach(function(arr,i){arr.forEach(function(s){allTier[s]=i;});});
    npcs.forEach(function(n){
      var sc=npcScopeOf(n),pool=probeIntelPool(n);
      out.tier[sc.tier]=(out.tier[sc.tier]||0)+1;
      if(!sc.focus)out.noFocus++;
      if(!pool.length)out.empty++;
      pool.forEach(function(s){
        if(allFocus[s]!==undefined&&allFocus[s]>sc.tier)out.leak.push(n.id+':'+allFocus[s]+'>'+sc.tier);
        if(allFocus[s]===undefined&&allTier[s]===undefined)out.alien.push(n.id+':'+s.slice(0,8));
      });
    });
    /* 乡镇一级的人，口风里不该出现省与部委才说得出的那几句（抽样断言） */
    var t0=null;
    npcs.forEach(function(n){if(!t0&&npcScopeOf(n).tier===0)t0=n;});
    var t0pool=t0?probeIntelPool(t0):[];
    out.t0=t0?{id:t0.id,focus:npcScopeOf(t0).focus,size:t0pool.length,
      provSentinel:t0pool.filter(function(s){return s.indexOf("全省的项目盘子")>=0||s.indexOf("省里化债的方案")>=0||s.indexOf("部里的专项盘子")>=0;}).length}:null;
    var t3=null;
    npcs.forEach(function(n){var sc=npcScopeOf(n);if(!t3&&sc.tier===3&&sc.focus==="finance")t3=n;});
    if(!t3)npcs.forEach(function(n){var sc=npcScopeOf(n);if(!t3&&sc.tier>=3&&sc.focus)t3=n;});
    out.t3=t3?{id:t3.id,tier:npcScopeOf(t3).tier,focus:npcScopeOf(t3).focus,size:probeIntelPool(t3).length}:null;
    return out;
  })()`);
  chk("VOICE 口风按层级与分管口分层：全部人物都答得出一摊事（无空池、无越层、无表外条目）",
    base.n > 20 && base.empty === 0 && base.leak.length === 0 && base.alien.length === 0,
    { n: base.n, empty: base.empty, leak: base.leak.slice(0, 4), alien: base.alien.slice(0, 4), tier: base.tier });
  chk("VOICE 乡镇一级说不出省与部委的口风（抽样三句省部级口风均不出现）",
    base.t0 && base.t0.provSentinel === 0 && base.t0.size >= 6, base.t0);
  chk("VOICE 省级分管口的人说得出本层与以下的口风（池子随层级变宽）",
    base.t3 && base.t3.size >= 8 && (!base.t0 || base.t3.size > base.t0.size), { t0: base.t0, t3: base.t3 });

  const rep = await page.eval(`(function(){
    var npcs=G.world.npcs.filter(function(n){return n&&n.alive!==false&&npcScopeOf(n).tier>=2&&npcScopeOf(n).focus;});
    var n=npcs[0];
    var rel={like:0,trust:30,heard:{}};
    var seen=[],prev="",imm=0;
    for(var i=0;i<14;i++){
      var s=probeIntelPick(n,rel,new RNG(900+i*37));
      if(s===prev)imm++;
      prev=s;seen.push(s);
    }
    var uniq={};seen.forEach(function(s){uniq[s]=1;});
    var visit=INTERACT.filter(function(a){return a.key==="visit";})[0];
    var rel2={like:0,trust:30,heard:{}};
    var ss=[],p2="",imm2=0;
    for(var j=0;j<9;j++){
      var s2=pickFreshSay(rel2,visit.sayOk,new RNG(70+j*11));
      if(s2===p2)imm2++;
      p2=s2;ss.push(s2);
    }
    var u2={};ss.forEach(function(s){u2[s]=1;});
    return {id:n.id,name:n.name,pool:probeIntelPool(n).length,distinct:Object.keys(uniq).length,imm:imm,
      sayDistinct:Object.keys(u2).length,sayImm:imm2,sayPool:visit.sayOk.length,
      heardKeys:Object.keys(rel.heard).length,plain:JSON.stringify(rel).indexOf("function")<0};
  })()`);
  chk("VOICE 反重复：同一人不把同一句口风连说两遍（十四次试探，去重与池子同量级）",
    rep.distinct >= Math.min(rep.pool, 8) && rep.imm === 0 && rep.heardKeys >= Math.min(rep.pool, 12),
    { pool: rep.pool, distinct: rep.distinct, imm: rep.imm, heard: rep.heardKeys });
  chk("VOICE 客套话同样记账：同一个人九次走动，五句客套先各说一遍再回头，无相邻重复",
    rep.sayDistinct === Math.min(rep.sayPool, 5) && rep.sayImm === 0 && rep.plain,
    { distinct: rep.sayDistinct, pool: rep.sayPool, imm: rep.sayImm });

  const reach = await page.eval(`(function(){
    var npcs=G.world.npcs.filter(function(n){return n&&n.alive!==false;});
    var hi=null,lo=null;
    npcs.forEach(function(n){
      if(!hi&&n.level>=5)hi=n;
      if(!lo&&n.level===1&&reachOf(n)===0)lo=n;
    });
    var out={rank:G.rank,myTier:myTierLevel(),hi:hi?{id:hi.id,name:hi.name,level:hi.level,reach:reachOf(hi),why:reachWhy(hi)}:null,
      lo:lo?{id:lo.id,name:lo.name,level:lo.level,reach:reachOf(lo)}:null};
    return out;
  })()`);
  chk("REACH 科员到最高一层没有渠道（reach=2，写明连院子都进不去或没有走得通的路子）",
    reach.hi && reach.hi.reach === 2 && /渠道：没有/.test(reach.hi.why)
      && (/连他的院子都进不去/.test(reach.hi.why) || /没有一条走得通的路子/.test(reach.hi.why)),
    reach.hi);
  chk("REACH 同层的人当面说得上话（reach=0）", reach.lo && reach.lo.reach === 0, reach.lo);

  // 人物卡：高层只给「接触」说明，不出手；卡上写明认知范围
  await page.eval(`(function(){G.personView=null;G.screen=null;openPerson(${JSON.stringify(reach.hi.id)});return true;})()`);
  await page.waitFor("document.querySelector('.person-modal')");
  await sleep(250);
  const modal = await page.eval(`(function(){
    var m=document.querySelector('.person-modal');
    var t=m?m.textContent:'';
    var sc=document.querySelector('.ph-scope')||document.querySelector('.dz-scope');
    return {has:!!m,acts:document.querySelectorAll('.person-modal .pact:not([disabled])').length,actsAll:document.querySelectorAll('.person-modal .pact').length,
      contact:t.indexOf('接触')>=0,why:t.indexOf('渠道：没有')>=0,
      scope:sc?sc.textContent:'',sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("CARD 高层人物卡：只出「接触」说明、没有可点的动作，且写明认知范围",
    modal.has && modal.acts === 0 && modal.contact && modal.why
      && modal.scope.indexOf("说得清的是") >= 0
      && (modal.scope.indexOf("只是听说") >= 0 || modal.scope.indexOf("全国的盘子") >= 0),
    { acts: modal.acts, contact: modal.contact, why: modal.why, scope: modal.scope });
  chk("CARD 桌面宽无横向溢出", modal.sw <= modal.iw + 1, { sw: modal.sw, iw: modal.iw });
  await page.shot("_dev/shots/npcvoice-hi.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.person-modal'),sc=document.querySelector('.ph-scope')||document.querySelector('.dz-scope');
    return {has:!!m,scope:!!sc,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("CARD 390 窄屏人物卡仍完整、认知范围在位、无横向溢出",
    m390.has && m390.scope && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/npcvoice-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  // 同层的人：动作照常可点
  await page.eval(`(function(){G.personView=null;closePerson&&closePerson();openPerson(${JSON.stringify(reach.lo.id)});return true;})()`);
  await page.waitFor("document.querySelector('.person-modal')");
  await sleep(200);
  const lowCard = await page.eval(`(function(){
    var m=document.querySelector('.person-modal');
    var sc=document.querySelector('.ph-scope')||document.querySelector('.dz-scope');
    return {acts:document.querySelectorAll('.person-modal .pact').length,scope:sc?sc.textContent:''};
  })()`);
  chk("CARD 同层人物：动作可点，认知范围与动作并存", lowCard.acts > 0 && lowCard.scope.indexOf("说得清的是") >= 0, lowCard);
  await page.shot("_dev/shots/npcvoice-low.png");

  // 人物详档：认知范围一行
  const dos = await page.eval(`(function(){
    var n=findNpc(${JSON.stringify(reach.hi.id)});
    var h=(HX.dossier&&HX.dossier.dossierHtml)?HX.dossier.dossierHtml(n):'';
    return {has:h.indexOf('认知范围')>=0,listen:(h.indexOf('只能听说')>=0||h.indexOf('全国的盘子')>=0),txt:h.replace(/<[^>]+>/g,'').slice(0,80)};
  })()`);
  chk("DOSSIER 人物详档含「认知范围」，边界写法随层级（上层只能听说 / 中枢看得见全国的盘子）", dos.has && dos.listen, { has: dos.has, listen: dos.listen });

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("NPCVOICE FAILED " + bad) : "NPCVOICE ALL OK");
  return true;
}