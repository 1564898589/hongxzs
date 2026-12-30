// probe-personadrift.mjs —— 31.9-4 长期受压改性子（0.93.2）：压力累积/阈值转性/记忆/画像/存读档/衰减/公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); } };
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.TRAIT_DRIFT");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 对照组：无压力的人一年后压力为 0、性子不变 */
  const A = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(p){return p.alive&&!p.close&&!p.biz&&p.trait&&TRAIT_DRIFT[p.trait]&&p.status==="active"&&p.age<58&&p.health>60&&!(p.mem&&p.mem.length);})[0];
    if(!n) return {err:"no-calm"};
    window.__calm=n.id;
    var t0=n.trait, s0=n.stress||0;
    npcStressYear(n); var s1=n.stress;
    return {id:n.id, t0:t0, same:n.trait===t0, s0:s0, s1:s1};
  })()`);
  ok("A1 无压力者一年后压力仍为 0、性格不变", !A.err && A.same && A.s1 === 0 && A.s0 === 0, A);

  /* B. 受压者：压力逐年上升，满 60 转性，写记忆、换 persona */
  const B = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(p){return p.alive&&!p.close&&!p.biz&&p.trait&&TRAIT_DRIFT[p.trait]&&p.status==="active"&&p.age<58&&p.health>60&&p.id!==window.__calm&&!(p.mem&&p.mem.length);})[0];
    if(!n) return {err:"no-victim"};
    window.__victim=n.id;
    var rel=getRel(n.id); rel.like=-40; rel.trust=10; rel.fear=60;
    remember(n,"被人当众驳了面子。","bad"); remember(n,"该他的位置给了别人。","grievance");
    n.health=30;
    var from=n.trait, to=TRAIT_DRIFT[from].to, s=[];
    npcStressYear(n); s.push(n.stress);
    npcStressYear(n); s.push(n.stress);
    npcStressYear(n); s.push(n.stress);
    var dr=n.drift||null, tp=traitProfile(n.trait), pp=n.persona||{};
    var shift=(n.mem||[]).filter(function(m){return m.cls==="shift";});
    return {from:from, to:to, s:s, trait:n.trait, dr:dr, personaOk: pp.amb===tp.amb&&pp.guile===tp.guile&&pp.warm===tp.warm&&pp.risk===tp.risk,
      shiftN:shift.length, shiftText:shift[0]&&shift[0].text, shiftK:shift[0]&&shift[0].k};
  })()`);
  ok("B1 受压者压力逐年递增并在第 3 年满 60 转性（trait=映射目标，drift 记原性与年份）",
    !B.err && B.s[0] > 0 && B.s[1] > B.s[0] && B.s[2] >= 60 && B.trait === B.to && B.trait !== B.from && B.dr && B.dr.from === B.from && B.dr.to === B.to && B.dr.year === 2000, B);
  ok("B2 转性后 persona 四轴与新性格一致，并写入一条「性情」记忆",
    B.personaOk && B.shiftN === 1 && /从「/.test(B.shiftText || "") && B.shiftK === "性情", B);

  /* C. 只变一次：继续受压不再改性格、不重复写记忆 */
  const C = await page.eval(`(function(){
    var n=findNpc(window.__victim), tr=n.trait, dr=JSON.stringify(n.drift);
    npcStressYear(n); npcStressYear(n); npcStressYear(n);
    var shift=(n.mem||[]).filter(function(m){return m.cls==="shift";}).length;
    return {sameTrait:n.trait===tr, sameDrift:JSON.stringify(n.drift)===dr, shift:shift, stress:n.stress};
  })()`);
  ok("C1 每人只变一次性子：继续受压 trait/drift 不变、性情记忆仍为 1 条", C.sameTrait && C.sameDrift && C.shift === 1, C);

  /* D. 档案画像：性格注明从前 + 心境行；对照组没有 */
  const D = await page.eval(`(function(){
    function grab(id){ openPerson(id); var el=document.querySelector('.person-modal'); var t=el?el.textContent:""; var ks=[].slice.call(document.querySelectorAll('.person-modal .dz-k')).map(function(x){return x.textContent;}); try{closePerson();}catch(e){} return {t:t, ks:ks}; }
    var v=findNpc(window.__victim), c=findNpc(window.__calm);
    var gv=grab(v.id), gc=grab(c.id);
    return {vFrom:v.drift&&v.drift.from, vTrait:v.trait, hasFrom:gv.t.indexOf("从前是「"+v.drift.from+"」")>=0, hasYear:gv.t.indexOf("2000 年起变了性子")>=0,
      hasMood:gv.ks.indexOf("心境")>=0, moodTxt:/心气低了不少|心里压着事/.test(gv.t), cNo:gc.t.indexOf("从前是")<0, cNoMood:gc.ks.indexOf("心境")<0, ks:gv.ks};
  })()`);
  ok("D1 档案画像「性格」注明从前与年份、多一行「心境」；未受压者不显示", D.hasFrom && D.hasYear && D.hasMood && D.moodTxt && D.cNo && D.cNoMood, D);

  /* E. 衰减：无压力一年压力回落 4 */
  const E = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(p){return p.alive&&!p.close&&!p.biz&&p.trait&&p.id!==window.__calm&&p.id!==window.__victim&&p.status==="active"&&p.age<58&&p.health>60&&!(p.mem&&p.mem.length);})[0];
    if(!n) return {err:"no-rec"};
    n.stress=50; npcStressYear(n); return {s:n.stress};
  })()`);
  ok("E1 无压力的一年压力回落 4（50→46）", !E.err && E.s === 46, E);

  /* F. 存读档往返：压力与转性结果保留 */
  const F0 = await page.eval(`(function(){ save(); var v=findNpc(window.__victim); return {id:v.id, trait:v.trait, stress:v.stress, drift:JSON.stringify(v.drift)}; })()`);
  await page.goto(base); await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){try{continueGame();}catch(e){} return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  const F1 = await page.eval(`(function(){ var v=findNpc(${JSON.stringify(F0.id)}); return v?{trait:v.trait, stress:v.stress, drift:JSON.stringify(v.drift), shift:(v.mem||[]).filter(function(m){return m.cls==="shift";}).length}:null; })()`);
  ok("F1 存档→刷新读回：trait/stress/drift/性情记忆全保留", !!F1 && F1.trait === F0.trait && F1.stress === F0.stress && F1.drift === F0.drift && F1.shift === 1, { a: F0, b: F1 });

  /* G. 版本与更新公告 */
  const Gv = await page.eval(`(function(){ var p=PATCHNOTES.filter(function(x){return x.v==="0.93.2";})[0]||{}; return {ver:GAME_VERSION, v:p.v, name:p.name, date:p.date, txt:JSON.stringify(p), top:PATCHNOTES[0]&&PATCHNOTES[0].v}; })()`);
  ok("G1 版本 ≥0.93.2，更新公告含 0.93.2「性情」并写明改性子与近期打磨", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(Gv.ver) && Gv.v === "0.93.2" && Gv.name === "性情" && /改性子/.test(Gv.txt) && /回顶|滚动/.test(Gv.txt), { ver: Gv.ver, v: Gv.v, name: Gv.name, top: Gv.top });

  console.log("SUMMARY probe-personadrift " + pass + "/" + (pass + fail));
  return fail === 0;
}
