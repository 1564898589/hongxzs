// probe-crvoice.mjs —— 31.7-2 危机中群体诉求（0.93.7）：实时压力排序/派系与诉求文案/阈值与上限/危机屏显示/公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); } };
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.crVoiceHtml");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 实时压力：取前三、都 ≥20、按数值降序 */
  const A = await page.eval(`(function(){
    var c=crBandCtx(), p=crPressure(c);
    var rs=crVoiceRows(p);
    var all=(p.rows||[]).filter(function(r){return r&&+r.v>=20;}).sort(function(a,b){return +b.v-+a.v;});
    var html=crVoiceHtml(p);
    return {n:rs.length, vals:rs.map(function(r){return +r.v;}), top3:all.slice(0,3).map(function(r){return r.k;}), got:rs.map(function(r){return r.k;}),
      sorted: rs.every(function(r,i){return i===0||+rs[i-1].v>=+r.v;}), htmlHas:/群体在喊什么/.test(html)};
  })()`);
  ok("A1 实时压力取最高的三格（≥20 才上榜、按数值降序）并渲染出「群体在喊什么」", A.n >= 1 && A.n <= 3 && A.sorted && A.htmlHas && A.vals.every(v => v >= 20) && JSON.stringify(A.top3) === JSON.stringify(A.got), A);

  /* B. 文案与排序：按压力高低排、带派系名与大白话、低于 20 不上榜、最多三条 */
  const B = await page.eval(`(function(){
    var fake={rows:[
      {k:"housingBurden",n:"住房负担",v:10,fac:["live"]},
      {k:"youthEmployment",n:"青年就业",v:25,fac:["live"]},
      {k:"inflation",n:"物价",v:90,fac:["stab"]},
      {k:"trustErosion",n:"信任流失",v:70,fac:["dev","stab"]}
    ]};
    var html=crVoiceHtml(fake);
    var iStab=html.indexOf("菜价别再涨了"), iTrust=html.indexOf("把信任挣回来"), iJob=html.indexOf("年轻人的饭碗先保住"), iHouse=html.indexOf("房价得压一压");
    return {iStab:iStab, iTrust:iTrust, iJob:iJob, iHouse:iHouse, order: iStab>=0&&iTrust>iStab&&iJob>iTrust,
      hasFac:/稳定派/.test(html)&&/发展派、稳定派/.test(html)&&/民生派/.test(html),
      hasNum:/物价 90/.test(html)&&/信任流失 70/.test(html)&&/青年就业 25/.test(html)};
  })()`);
  ok("B1 诉求按压力从高到低：稳定派「菜价别再涨了（物价 90）」→ 发展派、稳定派「把信任挣回来」→ 民生派「饭碗先保住」，10 分的住房负担不上榜",
    B.order && B.hasFac && B.hasNum && B.iHouse === -1, B);

  /* C. 三格都不高时不硬凑 */
  const C = await page.eval(`(function(){ var html=crVoiceHtml({rows:[{k:"inflation",n:"物价",v:12,fac:["stab"]}]}); return {empty:html===""}; })()`);
  ok("C1 压力都低于 20 时不出块、不硬凑", C.empty, C);

  /* D. 危机屏上可见 */
  const D = await page.eval(`(function(){
    var prev=G.screen;
    G.screen="crisis"; if(typeof render==="function")render();
    var t=(document.querySelector(".screen")||document.body).textContent||"";
    var has=/群体在喊什么/.test(t) && /在喊/.test(t);
    try{closeScreen();}catch(e){}
    return {has:has, prev:prev};
  })()`);
  ok("D1 危机屏左侧出现「群体在喊什么」清单", D.has, D);

  /* E. 版本与公告 */
  const E = await page.eval(`(function(){ var p=PATCHNOTES.filter(function(x){return x.v==="0.93.7";})[0]||{}; return {ver:GAME_VERSION, v:p.v, name:p.name, txt:JSON.stringify(p)}; })()`);
  ok("E1 版本 0.93.7，更新公告含 0.93.7「谁在喊」写明群体诉求", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.ver) && E.v === "0.93.7" && E.name === "谁在喊" && /群体在喊什么/.test(E.txt) && /诉求/.test(E.txt), { ver: E.ver, v: E.v, name: E.name });

  console.log("SUMMARY probe-crvoice " + pass + "/" + (pass + fail));
  return fail === 0;
}
