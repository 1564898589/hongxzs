// probe-hhjob.mjs —— 31.5-2/31.5-1 家庭收入按户主职业与阶层（0.93.5）：职业表/收入系数/阶层/卡片/年度/存读档/公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); } };
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.hh");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const PAY = { "工厂工人": 0.92, "超市店员": 0.78, "个体摊主": 1.18, "出租车司机": 1.02, "小学教师": 1.08, "社区卫生站护士": 1.0, "快递员": 0.85, "建筑工人": 0.95, "办公室文员": 1.0, "农技员": 0.88, "退休职工": 0.62, "家政工": 0.72, "餐馆厨师": 0.94, "公交司机": 0.96, "打零工": 0.66, "摆地摊": 0.76, "跑腿代办": 0.70 };
  const TIER = { "个体摊主": "个体", "餐馆厨师": "个体", "小学教师": "事业", "社区卫生站护士": "事业", "农技员": "事业", "退休职工": "退休", "打零工": "灵活", "摆地摊": "灵活", "跑腿代办": "灵活" };
  const SLOTS = ["工薪", "个体", "事业", "退休", "灵活", "工薪"];
  const tierOf = (j) => TIER[j] || "工薪";

  /* A/B/C. 职业、阶层与收入系数 */
  const A = await page.eval(`(function(){
    var H=HX.hh.ensure(G), rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var econ={}; rows.forEach(function(r){ econ[r.name]=+(r.dims&&r.dims.economy)||50; });
    var out={n:0, badJob:0, badTier:0, badMem:0, badPay:0, tiers:{}, jobs:{}, samples:[]};
    rows.forEach(function(r){ (H.prov[r.name]&&H.prov[r.name].samples||[]).forEach(function(h){
      out.n++;
      var j=h.job, t=h.tier, m0=h.members&&h.members[0];
      if(!j) out.badJob++;
      if(!t) out.badTier++;
      if(!m0||m0.job!==j||m0.tier!==t) out.badMem++;
      out.tiers[t]=1; out.jobs[j]=1;
      out.samples.push({j:j, t:t, inc:h.income, econ:econ[r.name]});
    }); });
    return out;
  })()`);
  const payTbl = PAY;
  let badPay = 0, badTierMap = 0, ratioBad = [];
  A.samples.forEach(s => {
    if (tierOf(s.j) !== s.t) badTierMap++;
    const base0 = 2600 + s.econ * 32;
    const ratio = (s.inc - 400) / (base0 * payTbl[s.j]);
    if (!(ratio >= 0.82 - 1e-9 && ratio <= 1.18 + 1e-9)) { badPay++; if (ratioBad.length < 3) ratioBad.push({ j: s.j, inc: s.inc, ratio: +ratio.toFixed(3) }); }
  });
  ok("A1 每省 6 户共 192 户样本都有户主职业与阶层，且与户主成员一致", A.n === 192 && A.badJob === 0 && A.badTier === 0 && A.badMem === 0, { n: A.n, badJob: A.badJob, badTier: A.badTier, badMem: A.badMem });
  const A2 = await page.eval(`(function(){
    var H=HX.hh.ensure(G), rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var badN=0, badSlot=0, provs=rows.length;
    rows.forEach(function(r){
      var s=(H.prov[r.name]&&H.prov[r.name].samples)||[];
      if(s.length!==6) badN++;
      for(var i=0;i<s.length;i++){ if(s[i].tier!==${JSON.stringify(SLOTS)}[i]) badSlot++; }
    });
    return {provs:provs,badN:badN,badSlot:badSlot,v:H.v};
  })()`);
  ok("A2 每省正好 6 户，按阶层槽位分层：工薪 2、个体 1、事业 1、退休 1、灵活 1", A2.provs === 32 && A2.badN === 0 && A2.badSlot === 0 && A2.v === 2, A2);
  ok("B1 家庭月收入 = (2600+本省经济×32)×职业系数×(0.82~1.18)+400，逐户核对全部落在区间内", badPay === 0, { badPay, ratioBad });
  ok("C1 阶层按职业归类正确（个体/事业/退休/工薪/灵活），五类齐全且职业不少于 10 种", badTierMap === 0 && Object.keys(A.tiers).length === 5 && Object.keys(A.jobs).length >= 10, { tiers: Object.keys(A.tiers), jobs: Object.keys(A.jobs).length });

  /* D. 卡片显示「户主饭碗」一行（职业 · 阶层） */
  const D = await page.eval(`(function(){
    var H=HX.hh.ensure(G); openScreen("hh");
    var sel=H.sel, pack=H.prov[sel], h=pack.samples[0];
    var t=document.body.innerText||"";
    var out={sel:sel, job:h.job, tier:h.tier, has:/户主饭碗/.test(t), hasJob:t.indexOf(h.job)>=0, hasTier:t.indexOf("· "+h.tier)>=0};
    closeScreen(); return out;
  })()`);
  ok("D1 家庭卡片显示「户主饭碗」：户主职业 · 阶层", D.has && D.hasJob && D.hasTier, D);

  /* E. 年度推进不改职业阶层，收入随年份变动 */
  const E = await page.eval(`(function(){
    var H=HX.hh.ensure(G), sel=H.sel, pack=H.prov[sel], h=pack.samples[0];
    var j0=h.job, t0=h.tier, inc0=h.income, base=G.year;
    for(var i=1;i<=2;i++){ G.year=base+i; H.lastYear=base+i-1; HX.hh.yearTick(G,[]); }
    var h1=pack.samples[0];
    var out={jobSame:h1.job===j0, tierSame:h1.tier===t0, incChanged:h1.income!==inc0, inc0:inc0, inc1:h1.income};
    G.year=base; return out;
  })()`);
  ok("E1 年度推进后职业与阶层不变、收入随省情变动", E.jobSame && E.tierSame && E.incChanged, E);

  /* F. 存读档往返 */
  const F0 = await page.eval(`(function(){ save(); var H=HX.hh.ensure(G), h=H.prov[H.sel].samples[0]; return {sel:H.sel, job:h.job, tier:h.tier, inc:h.income}; })()`);
  await page.goto(base); await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){try{continueGame();}catch(e){} return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.hh");
  const F1 = await page.eval(`(function(){ var H=HX.hh.ensure(G), h=H.prov[${JSON.stringify(F0.sel)}].samples[0]; return {job:h.job, tier:h.tier, inc:h.income}; })()`);
  ok("F1 存档→刷新读回：户主职业/阶层/收入保留", F1.job === F0.job && F1.tier === F0.tier && F1.inc === F0.inc, { a: F0, b: F1 });

  /* G. 版本与公告 */
  const Gv = await page.eval(`(function(){ var p=PATCHNOTES.filter(function(x){return x.v==="0.93.5";})[0]||{}; return {ver:GAME_VERSION, v:p.v, name:p.name, txt:JSON.stringify(p)}; })()`);
  ok("版本不低于 0.93.5，更新公告含 0.93.5「饭碗」写明职业收入系数与户主饭碗", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(Gv.ver) && Gv.v === "0.93.5" && Gv.name === "饭碗" && /户主饭碗/.test(Gv.txt) && /系数/.test(Gv.txt), { ver: Gv.ver, v: Gv.v, name: Gv.name });

  console.log("SUMMARY probe-hhjob " + pass + "/" + (pass + fail));
  return fail === 0;
}
