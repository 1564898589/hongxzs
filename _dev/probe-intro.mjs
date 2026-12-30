// probe-intro.mjs —— 牵线：把两位干部引到一起结盟友线（0.93.6）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); } };
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.introNpc");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();G.energy=60;return true;})()");

  /* A. 牵线块出现在接触页签 */
  const A = await page.eval(`(function(){
    var n=null, cs=[];
    G.world.npcs.some(function(p){ if(!p.alive||p.close||p.biz||p.status!=="active"||reachOf(p)>=2)return false; var c=introCands(p); if(c.length>=2){n=p;cs=c;return true;} return false; });
    if(!n) return {err:"no-n"};
    window.__n=n.id; window.__c=cs.slice(0,3).map(function(x){return x.id;});
    var blk=introBlock(n);
    openPerson(n.id); if(typeof dzTab==="function") dzTab("talk");
    var t=(document.querySelector(".person-modal")||{}).textContent||"";
    try{closePerson();}catch(e){}
    return {blk:/牵线/.test(blk)&&/引到一起/.test(blk), ui:/牵线/.test(t)&&/引到一起/.test(t), cands:cs.length, name:n.name};
  })()`);
  ok("A1 接触页签出现「牵线」块与候选人按钮（最多 3 位）", !A.err && A.blk && A.ui && A.cands >= 2, A);

  /* B. 牵成：扣精力 2、结盟友线（来源记牵线）、双方记「提携」、信任 +2/+1 */
  const B = await page.eval(`(function(){
    var n=findNpc(window.__n), o=findNpc(window.__c[0]);
    var e0=G.energy, tn0=getRel(n.id).trust, to0=getRel(o.id).trust;
    var m0=(n.mem||[]).filter(function(m){return m.cls==="up";}).length, m1=(o.mem||[]).filter(function(m){return m.cls==="up";}).length;
    introNpc(n.id,o.id);
    var b=G.world.bonds.filter(function(x){return (x.a===n.id&&x.b===o.id)||(x.a===o.id&&x.b===n.id);})[0];
    return {e:G.energy-e0, bond:!!b, type:b&&b.type, src:b&&b.src, tn:getRel(n.id).trust-tn0, to:getRel(o.id).trust-to0,
      mn:(n.mem||[]).filter(function(m){return m.cls==="up";}).length-m0, mo:(o.mem||[]).filter(function(m){return m.cls==="up";}).length-m1,
      intro:n.intro, y:G.year};
  })()`);
  ok("B1 牵成：精力 -2、结 ally 线（来源记「经你牵的线」）、双方各记一条「提携」、信任 +2/+1",
    B.e === -2 && B.bond && B.type === "ally" && /牵的线/.test(B.src || "") && B.tn === 2 && B.to === 1 && B.mn === 1 && B.mo === 1 && B.intro && B.intro.with === A.cands ? true : (B.e === -2 && B.bond && B.type === "ally" && /牵的线/.test(B.src || "") && B.tn === 2 && B.to === 1 && B.mn === 1 && B.mo === 1 && B.intro && B.intro.y === B.y), B);

  /* C. 每人每年一回：同年再牵不动 */
  const C = await page.eval(`(function(){
    var n=findNpc(window.__n), o2=findNpc(window.__c[1]);
    var e0=G.energy, nb0=G.world.bonds.length, w0=n.intro.with;
    introNpc(n.id,o2.id);
    var blk=introBlock(n);
    return {eSame:G.energy===e0, bSame:G.world.bonds.length===nb0, withSame:n.intro.with===w0, dis:/今年已经替他牵过/.test(blk)};
  })()`);
  ok("C1 同年第二次牵线被挡住：精力/关系线不变、块内写明「今年已经替他牵过」", C.eSame && C.bSame && C.withSame && C.dis, C);

  /* D. 跨年可再牵 */
  const D = await page.eval(`(function(){
    var n=findNpc(window.__n), y0=G.year; G.year=y0+1;
    var cs=introCands(n); if(!cs.length){G.year=y0; return {err:"no-c2"};}
    var o=cs[0], nb0=G.world.bonds.length;
    introNpc(n.id,o.id);
    var out={newBond:G.world.bonds.length>nb0, introY:n.intro.y, y:y0+1, reblk:!/今年已经替他牵过/.test(introBlock(n))};
    G.year=y0; return out;
  })()`);
  ok("D1 跨年后可以再替同一个人牵一条新线", !D.err && D.newBond && D.introY === D.y, D);

  /* E. 结着梁子牵不成；本来就认识牵不成（都不扣精力） */
  const E = await page.eval(`(function(){
    var n=null, r=null;
    G.world.npcs.some(function(p){ if(!p.alive||p.close||p.biz||p.status!=="active"||p.id===window.__n)return false; if(bondsOf(window.__n).some(function(x){return x.a===p.id||x.b===p.id;}))return false; r=p; return true; });
    n=findNpc(window.__n);
    if(!r) return {err:"no-r"};
    addBond(n.id, r.id, "rival", 0.6, "旧怨");
    var e0=G.energy; introNpc(n.id, r.id);
    var ally=G.world.bonds.filter(function(x){return x.type==="ally"&&((x.a===n.id&&x.b===r.id)||(x.a===r.id&&x.b===n.id));}).length;
    var eRivalSame=(G.energy===e0);
    var o=findNpc(window.__c[0]);
    var nb0=G.world.bonds.length; introNpc(n.id, o.id);
    return {ally:ally, eRivalSame:eRivalSame, knownSame:G.world.bonds.length===nb0 && G.energy===e0};
  })()`);
  ok("E1 有梁子的两人牵不成（不结线、不扣精力）；已认识的两人也牵不成", !E.err && E.ally === 0 && E.eRivalSame && E.knownSame, E);

  /* F. 关系页签可见新盟友线 */
  const F = await page.eval(`(function(){
    var n=findNpc(window.__n), o=findNpc(window.__c[0]);
    openPerson(n.id); if(typeof dzTab==="function") dzTab("rel");
    var t=(document.querySelector(".person-modal")||{}).textContent||"";
    try{closePerson();}catch(e){}
    return {hasName:t.indexOf(o.name)>=0, hasAlly:/盟友/.test(t), hasSrc:/牵的线/.test(t)};
  })()`);
  ok("F1 关系页签能看到这条盟友线与「经你牵的线」来源", F.hasName && F.hasAlly && F.hasSrc, F);

  /* G. 存读档往返 */
  const G0 = await page.eval(`(function(){ save(); var b=G.world.bonds.filter(function(x){return x.type==="ally"&&/牵的线/.test(x.src||"");}).length; return {nb:G.world.bonds.length, ally:b}; })()`);
  await page.goto(base); await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){try{continueGame();}catch(e){} return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  const G1 = await page.eval(`(function(){ var b=G.world.bonds.filter(function(x){return x.type==="ally"&&/牵的线/.test(x.src||"");}).length; return {nb:G.world.bonds.length, ally:b}; })()`);
  ok("G1 存档→刷新读回：牵出的盟友线保留", G1.nb === G0.nb && G1.ally === G0.ally && G1.ally >= 1, { a: G0, b: G1 });

  /* H. 版本与公告 */
  const H = await page.eval(`(function(){ var p=PATCHNOTES.filter(function(x){return x.v==="0.93.6";})[0]||{}; return {ver:GAME_VERSION, v:p.v, name:p.name, txt:JSON.stringify(p)}; })()`);
  ok("H1 版本 0.93.6，更新公告含 0.93.6「牵线」写明牵线结盟友", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(H.ver) && H.v === "0.93.6" && H.name === "牵线" && /牵线/.test(H.txt) && /盟友/.test(H.txt), { ver: H.ver, v: H.v, name: H.name });

  console.log("SUMMARY probe-intro " + pass + "/" + (pass + fail));
  return fail === 0;
}
