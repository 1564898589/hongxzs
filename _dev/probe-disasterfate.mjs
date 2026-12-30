// probe-disasterfate.mjs —— 31.9-7 灾害落到人头（0.93.4）：抢险/老家受灾节点、压力、去重、按处置分档、履历时间线、公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); } };
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.npcDisasterFate");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 全力抢险：一名干部记「抢险」（守三天三夜），另一人「老家受灾」并 +6 压力，两人不同 */
  const A = await page.eval(`(function(){
    var regs=MAP_REGIONS||[], reg=null;
    for(var i=0;i<regs.length;i++){ var g=regs[i]; var pool=G.world.npcs.filter(function(p){return p.alive&&!p.close&&!p.biz&&kinProvKey(p)===g.k;}); if(pool.length>=2){reg=g;break;} }
    if(!reg) return {err:"no-reg"};
    window.__reg=reg;
    var ev={id:"dis:probe1", place:reg.n, disaster:{kind:"洪水"}, title:"洪水"}; window.__ev=ev;
    var pool=G.world.npcs.filter(function(p){return p.alive&&!p.close&&!p.biz&&kinProvKey(p)===reg.k;});
    var st0={}; pool.forEach(function(p){st0[p.id]=p.stress||0;});
    npcDisasterFate(G, ev, "full", {prov:reg.n});
    var duty=pool.filter(function(p){return (p.lifeEv||[]).some(function(e){return e.k==="disaster:dis:probe1";});});
    var home=pool.filter(function(p){return (p.lifeEv||[]).some(function(e){return e.k==="disasterhome:dis:probe1";});});
    var dE=duty[0]?duty[0].lifeEv.filter(function(e){return e.k==="disaster:dis:probe1";})[0]:null;
    var hE=home[0]?home[0].lifeEv.filter(function(e){return e.k==="disasterhome:dis:probe1";})[0]:null;
    window.__duty=duty[0]?duty[0].id:null; window.__home=home[0]?home[0].id:null;
    return {reg:reg.n, nDuty:duty.length, nHome:home.length, diff: duty[0]&&home[0]&&duty[0].id!==home[0].id,
      dTxt:dE&&dE.t, dLab:dE&&dE.lab, hTxt:hE&&hE.t, hLab:hE&&hE.lab, stressD:(home[0]?home[0].stress||0:0)-(home[0]?st0[home[0].id]:0)};
  })()`);
  ok("A1 全力抢险：一人记「抢险」（守了三天三夜），另一人记「老家受灾」并 +6 压力，两人不同",
    !A.err && A.nDuty === 1 && A.nHome === 1 && A.diff && /守了三天三夜/.test(A.dTxt || "") && A.dLab === "抢险" && /房子进了水/.test(A.hTxt || "") && A.hLab === "老家受灾" && A.stressD === 6, A);

  /* B. 同一场灾害不重复记、压力不再加 */
  const B = await page.eval(`(function(){
    var ev=window.__ev, pool=G.world.npcs.filter(function(p){return p.alive&&!p.close&&!p.biz&&kinProvKey(p)===window.__reg.k;});
    var n0=0, st0=0; pool.forEach(function(p){ n0+=(p.lifeEv||[]).filter(function(e){return e.k==="disaster:dis:probe1"||e.k==="disasterhome:dis:probe1";}).length; });
    var h=findNpc(window.__home); st0=h?h.stress:0;
    npcDisasterFate(G, ev, "full", {prov:window.__reg.n}); npcDisasterFate(G, ev, "full", {prov:window.__reg.n});
    var n1=0; pool.forEach(function(p){ n1+=(p.lifeEv||[]).filter(function(e){return e.k==="disaster:dis:probe1"||e.k==="disasterhome:dis:probe1";}).length; });
    return {n0:n0, n1:n1, stSame: h ? h.stress===st0 : true};
  })()`);
  ok("B1 同一场灾害重复结算不重复记节点、压力不再涨", B.n0 === 2 && B.n1 === 2 && B.stSame, B);

  /* C. 按处置分档：量力而行→安置点；没顾上→维持秩序 */
  const C = await page.eval(`(function(){
    var reg=window.__reg;
    var ev2={id:"dis:probe2", place:reg.n, disaster:{kind:"暴雨"}};
    npcDisasterFate(G, ev2, "lite", {prov:reg.n});
    var ev3={id:"dis:probe3", place:reg.n, disaster:{kind:"大雪"}};
    npcDisasterFate(G, ev3, "none", {prov:reg.n});
    var pool=G.world.npcs.filter(function(p){return p.alive&&!p.close&&!p.biz&&kinProvKey(p)===reg.k;});
    var t2="",t3="";
    pool.forEach(function(p){(p.lifeEv||[]).forEach(function(e){ if(e.k==="disaster:dis:probe2")t2=e.t; if(e.k==="disaster:dis:probe3")t3=e.t; });});
    return {t2:t2,t3:t3};
  })()`);
  ok("C1 处置分档措辞不同：量力而行写安置点跑前跑后、没顾上写维持秩序", /安置点跑前跑后/.test(C.t2 || "") && /维持秩序/.test(C.t3 || ""), C);

  /* D. 履历时间线可见：打开抢险者的档案「履历」页签能看到这一笔 */
  const D = await page.eval(`(function(){
    var n=findNpc(window.__duty); if(!n) return {err:"no-duty"};
    openPerson(n.id);
    if(typeof dzTab==="function") dzTab("life");
    var t=(document.querySelector(".person-modal")||{}).textContent||"";
    try{closePerson();}catch(e){}
    return {has:/生平/.test(t), hasTxt:/守了三天三夜/.test(t)};
  })()`);
  ok("D1 抢险者档案「履历」时间线（生平）里能看到这一笔", !D.err && D.has && D.hasTxt, D);

  /* E. 处置链路已接上：live 模块 applyDisasterImpact 末尾调用 npcDisasterFate */
  const E = await page.eval(`(function(){
    var txt=[].slice.call(document.querySelectorAll("script")).map(function(s){return s.textContent;}).join("\\n");
    return {wired:/root\\.npcDisasterFate\\(G, ev, key, result\\)/.test(txt)};
  })()`);
  ok("E1 灾害处置结算链路已接上 npcDisasterFate", E.wired, E);

  /* F. 版本与公告 */
  const F = await page.eval(`(function(){ var p=PATCHNOTES.filter(function(x){return x.v==="0.93.4";})[0]||{}; return {ver:GAME_VERSION, v:p.v, name:p.name, txt:JSON.stringify(p)}; })()`);
  ok("F1 版本 0.93.4，更新公告含 0.93.4「人祸天灾」写明抢险与老家受灾", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.ver) && F.v === "0.93.4" && F.name === "人祸天灾" && /抢险/.test(F.txt) && /老家/.test(F.txt), { ver: F.ver, v: F.v, name: F.name });

  console.log("SUMMARY probe-disasterfate " + pass + "/" + (pass + fail));
  return fail === 0;
}
