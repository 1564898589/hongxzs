// probe-train.mjs —— 31.3-3 玩家主动培养（0.93.3）：培养块/进修/压担子/每年一回/提拔加成三年/档案行/存读档/公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); } };
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.TRAIN_ACTS");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();G.energy=60;return true;})()");

  /* A. 培养块出现在接触页，且只对够得着的在职干部显示 */
  const A = await page.eval(`(function(){
    var pick=G.world.npcs.filter(function(p){return p.alive&&p.status==="active"&&!p.close&&!p.biz&&reachOf(p)<=1;})[0];
    window.__t=pick.id;
    openPerson(pick.id);
    if(typeof dzTab==="function") dzTab("talk");
    var t=(document.querySelector(".person-modal")||{}).textContent||"";
    var has=/培养/.test(t)&&/送去进修/.test(t)&&/压担子/.test(t)&&/亲手推他一把/.test(t);
    try{closePerson();}catch(e){}
    var far=G.world.npcs.filter(function(p){return p.alive&&p.status==="active"&&!p.close&&!p.biz&&reachOf(p)>=2;})[0];
    var fam=G.world.npcs.filter(function(p){return p.alive&&p.close;})[0];
    return {id:pick.id,name:pick.name,has:has, far:far?trainBlock(far)==="":null, farName:far?far.name:null, fam:fam?trainBlock(fam)==="":null, reach0:reachOf(pick)};
  })()`);
  ok("A1 接触页出现「培养」块（送去进修/压担子）；够不着的人与家眷不显示", !A.err && A.has && A.far !== false && A.fam !== false, A);

  /* B. 送去进修：扣精力、加关系与心气、记提携、提拔加成 9% */
  const B = await page.eval(`(function(){
    var n=findNpc(window.__t), e0=G.energy, rel=getRel(n.id), tr0=rel.trust, lk0=rel.like, amb0=n.persona.amb;
    var up0=(n.mem||[]).filter(function(m){return m.cls==="up";}).length;
    trainNpc(n.id,"study");
    var mem=(n.mem||[]).filter(function(m){return m.cls==="up";});
    return {e0:e0,e1:G.energy, trust:rel.trust-tr0, like:rel.like-lk0, amb:(n.persona.amb-amb0).toFixed(2),
      train:n.train, boostY:n.boostY, boost:npcTrainBoost(n), upN:mem.length-up0, memTxt:mem[mem.length-1]&&mem[mem.length-1].text, y:G.year};
  })()`);
  ok("B1 进修：精力 -3、信任 +3 好感 +2、心气上升、记一条「提携」、当年培养加成 +9%",
    B.e0 - B.e1 === 3 && B.trust === 3 && B.like === 2 && B.amb === "0.04" && B.train && B.train.kind === "study" && B.train.y === B.y && B.boostY === B.y && Math.abs(B.boost - 0.09) < 1e-9 && B.upN === 1 && /进修名额/.test(B.memTxt || ""), B);

  /* C. 每人每年一回：同年再点不生效、精力与记忆不变，按钮文案写明 */
  const C = await page.eval(`(function(){
    var n=findNpc(window.__t), e0=G.energy, up0=(n.mem||[]).filter(function(m){return m.cls==="up";}).length;
    trainNpc(n.id,"load");
    var blk=trainBlock(n);
    return {eSame:G.energy===e0, upSame:(n.mem||[]).filter(function(m){return m.cls==="up";}).length===up0, kind:n.train.kind, dis:/今年已经带过他/.test(blk)};
  })()`);
  ok("C1 同年第二次培养被挡住：精力/记忆/培养类型不变，块内写明「今年已经带过他」", C.eSame && C.upSame && C.kind === "study" && C.dis, C);

  /* D. 提拔加成三年后失效；跨年后可再培养 */
  const D = await page.eval(`(function(){
    var n=findNpc(window.__t), y0=G.year, out={};
    G.year=y0+1; out.y1=npcTrainBoost(n);
    G.year=y0+2; out.y2=npcTrainBoost(n);
    G.year=y0+3; out.y3=npcTrainBoost(n);
    out.reblk=!/今年已经带过他/.test(trainBlock(n));
    G.year=y0;
    return out;
  })()`);
  ok("D1 进修加成第 1–2 年仍有效、第 3 年归零；跨年后培养块重新可用", Math.abs(D.y1 - 0.09) < 1e-9 && Math.abs(D.y2 - 0.09) < 1e-9 && D.y3 === 0 && D.reblk, D);

  /* E. 压担子：加成 7%、冒险劲上升、记「提携」 */
  const E = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(p){return p.alive&&p.status==="active"&&!p.close&&!p.biz&&reachOf(p)<=1&&p.id!==window.__t;})[0];
    if(!n) return {err:"no-u"};
    window.__u=n.id; var r0=n.persona.risk;
    trainNpc(n.id,"load");
    return {risk:(n.persona.risk-r0).toFixed(2), boost:npcTrainBoost(n), kind:n.train.kind, mem:(n.mem||[]).filter(function(m){return m.cls==="up";}).length};
  })()`);
  ok("E1 压担子：冒险劲 +0.03、培养加成 +7%、记一条「提携」", !E.err && E.risk === "0.03" && Math.abs(E.boost - 0.07) < 1e-9 && E.kind === "load" && E.mem === 1, E);

  /* F. 档案画像新增「培养」行 */
  const F = await page.eval(`(function(){
    var n=findNpc(window.__t); openPerson(n.id);
    var t=(document.querySelector(".person-modal")||{}).textContent||"";
    var ks=[].slice.call(document.querySelectorAll(".person-modal .dz-k")).map(function(x){return x.textContent;});
    try{closePerson();}catch(e){}
    return {hasK:ks.indexOf("培养")>=0, hasTxt:t.indexOf("2000 年被送去省校进修")>=0};
  })()`);
  ok("F1 档案画像显示「培养」行：2000 年被送去省校进修", F.hasK && F.hasTxt, F);

  /* G. 存读档往返 */
  const G0 = await page.eval(`(function(){ save(); var n=findNpc(window.__t); return {id:n.id, train:JSON.stringify(n.train), boostY:n.boostY, amb:n.persona.amb, boost:npcTrainBoost(n)}; })()`);
  await page.goto(base); await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){try{continueGame();}catch(e){} return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  const G1 = await page.eval(`(function(){ var n=findNpc(${JSON.stringify(G0.id)}); return n?{train:JSON.stringify(n.train), boostY:n.boostY, amb:n.persona.amb, boost:npcTrainBoost(n), up:(n.mem||[]).filter(function(m){return m.cls==="up";}).length}:null; })()`);
  ok("G1 存档→刷新读回：培养记录/加成/心气/提携记忆全保留", !!G1 && G1.train === G0.train && G1.boostY === G0.boostY && Math.abs(G1.amb - G0.amb) < 1e-9 && Math.abs(G1.boost - G0.boost) < 1e-9 && G1.up === 1, { a: G0, b: G1 });

  /* H. 版本与公告 */
  const H = await page.eval(`(function(){ var p=PATCHNOTES.filter(function(x){return x.v==="0.93.3";})[0]||{}; return {ver:GAME_VERSION, v:p.v, name:p.name, txt:JSON.stringify(p)}; })()`);
  ok("H1 版本 ≥0.93.3，更新公告含 0.93.3「压担子」写明培养动作", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(H.ver) && H.v === "0.93.3" && H.name === "压担子" && /培养/.test(H.txt) && /进修/.test(H.txt), { ver: H.ver, v: H.v, name: H.name });

  console.log("SUMMARY probe-train " + pass + "/" + (pass + fail));
  return fail === 0;
}
