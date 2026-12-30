// 0.93.10 每省 6 户分层抽样：新局户数/阶层槽位/收入区间、走势标注、旧档 3→6 户补齐、屏面与 390
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 800)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.hh");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const PAY = { "工厂工人": 0.92, "超市店员": 0.78, "个体摊主": 1.18, "出租车司机": 1.02, "小学教师": 1.08, "社区卫生站护士": 1.0, "快递员": 0.85, "建筑工人": 0.95, "办公室文员": 1.0, "农技员": 0.88, "退休职工": 0.62, "家政工": 0.72, "餐馆厨师": 0.94, "公交司机": 0.96, "打零工": 0.66, "摆地摊": 0.76, "跑腿代办": 0.70 };
  const TIER = { "个体摊主": "个体", "餐馆厨师": "个体", "小学教师": "事业", "社区卫生站护士": "事业", "农技员": "事业", "退休职工": "退休", "打零工": "灵活", "摆地摊": "灵活", "跑腿代办": "灵活" };
  const SLOTS = ["工薪", "个体", "事业", "退休", "灵活", "工薪"];

  /* A. 新局：32 省 × 6 户 = 192 户；槽位分层；收入公式；户号连续 */
  const A = await page.eval(`(function(){
    var H=HX.hh.ensure(G), rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var econ={}; rows.forEach(function(r){ econ[r.name]=+(r.dims&&r.dims.economy)||50; });
    var out={v:H.v, provs:rows.length, total:0, badN:0, badSlot:0, badId:0, badMem:0, samples:[]};
    rows.forEach(function(r){
      var s=(H.prov[r.name]&&H.prov[r.name].samples)||[];
      if(s.length!==6) out.badN++;
      s.forEach(function(h,i){
        out.total++;
        if(h.id!==('hh:'+r.name+':'+i)) out.badId++;
        var m0=h.members&&h.members[0];
        if(!m0||m0.job!==h.job||m0.tier!==h.tier) out.badMem++;
        out.samples.push({j:h.job,t:h.tier,i:i,inc:h.income,econ:econ[r.name]});
      });
    });
    return out;
  })()`);
  ok("A1 新局每省正好 6 户，共 192 户，户号 hh:省:0..5 连续，户主职业/阶层与成员一致",
    A.v === 2 && A.provs === 32 && A.total === 192 && A.badN === 0 && A.badId === 0 && A.badMem === 0, { v: A.v, total: A.total, badN: A.badN, badId: A.badId, badMem: A.badMem });
  const badSlot = A.samples.filter((s) => SLOTS[s.i] !== s.t).length;
  ok("A2 分层抽样：每省按槽位出人（工薪 2、个体 1、事业 1、退休 1、灵活 1）",
    badSlot === 0, { badSlot, tiers: Array.from(new Set(A.samples.map((s) => s.t))) });
  const badTier = A.samples.filter((s) => (TIER[s.j] || "工薪") !== s.t).length;
  let badPay = 0, ratioBad = [];
  A.samples.forEach((s) => {
    const base0 = 2600 + s.econ * 32;
    const ratio = (s.inc - 400) / (base0 * PAY[s.j]);
    if (!(ratio >= 0.82 - 1e-9 && ratio <= 1.18 + 1e-9)) { badPay++; if (ratioBad.length < 3) ratioBad.push({ j: s.j, inc: s.inc, r: +ratio.toFixed(3) }); }
  });
  ok("A3 职业阶层归类正确、收入仍按 (2600+经济×32)×职业系数×(0.82~1.18)+400 落在区间",
    badTier === 0 && badPay === 0 && new Set(A.samples.map((s) => s.j)).size >= 10, { badTier, badPay, ratioBad });

  /* B. 屏面：6 张卡、文案写明 6 户与分层、走势标题写 6 户均值 */
  const B = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var H=HX.hh.ensure(G), sel=H.sel, pack=H.prov[sel];
    var avgInc=Math.round(pack.samples.reduce(function(a,h){return a+h.income;},0)/pack.samples.length);
    var last=pack.hist[pack.hist.length-1]||{};
    closeScreen(); openScreen('hh'); await wait(160);
    var cards=document.querySelectorAll('.hh-card');
    var head=document.querySelector('.hh-trend-h')?document.querySelector('.hh-trend-h').textContent:'';
    var txt=document.querySelector('.hh-wrap')?document.querySelector('.hh-wrap').innerText:'';
    var cols=getComputedStyle(document.querySelector('.hh-cards')).gridTemplateColumns.split(' ').length;
    return {cards:cards.length, head:head, has6:/每省 6 户/.test(txt), hasTier:/灵活就业 1 户/.test(txt),
      lastInc:last.inc, avgInc:avgInc, cols:cols, histLen:pack.hist.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 居民家庭屏：6 张卡铺成 3 列两行，文案写明「每省 6 户」与分层口径，首年走势均值=6 户均值",
    !B.err && B.cards === 6 && B.cols === 3 && B.has6 && B.hasTier && B.lastInc === B.avgInc && B.histLen === 1, B);

  /* B2. 年度推进后走势标题写「6 户均值」 */
  const B2 = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var H=HX.hh.ensure(G), base=G.year, sel=H.sel, pack=H.prov[sel];
    G.year=base+1; H.lastYear=base; HX.hh.yearTick(G,[]);
    closeScreen(); openScreen('hh'); await wait(160);
    var head=document.querySelector('.hh-trend-h')?document.querySelector('.hh-trend-h').textContent:'';
    var avg=Math.round(pack.samples.reduce(function(a,h){return a+h.income;},0)/pack.samples.length);
    var last=pack.hist[pack.hist.length-1]||{};
    G.year=base; H.lastYear=base; HX.hh.yearTick(G,[]);
    return {head:head, avg:avg, last:last, histLen:pack.hist.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 跨年后走势标题标注「· 6 户均值」，均值按 6 户重算",
    !B2.err && /6 户均值/.test(B2.head) && B2.last.inc === B2.avg, B2);

  /* C. 旧档 3 户 → 6 户补齐：前 3 户原样保留，补 3/4/5 号（退休/灵活/工薪），均值重算，再调不重复补 */
  const C = await page.eval(`(function(){
    try{
      var H=HX.hh.ensure(G), sel=H.sel, pack=H.prov[sel], base=G.year;
      var keep=pack.samples.slice(0,3).map(function(h){return JSON.stringify(h);});
      var kept3=pack.samples.slice(0,3);
      pack.samples=kept3.slice();
      H.v=1;
      var three=Math.round(kept3.reduce(function(a,h){return a+h.income;},0)/3);
      pack.hist[pack.hist.length-1]={y:base,inc:three,sat:pack.hist[pack.hist.length-1].sat};
      HX.hh.ensure(G);
      var s=pack.samples;
      var same3=s.slice(0,3).every(function(h,i){return JSON.stringify(h)===keep[i];});
      var ids=s.map(function(h){return h.id.split(':')[2];}).join(',');
      var tiers=s.map(function(h){return h.tier;}).join(',');
      var six=Math.round(s.reduce(function(a,h){return a+h.income;},0)/s.length);
      var sat=Math.round(s.reduce(function(a,h){return a+h.sat;},0)/s.length);
      var last=pack.hist[pack.hist.length-1];
      HX.hh.ensure(G);
      var n2=pack.samples.length;
      return {v:H.v,n:s.length,same3:same3,ids:ids,tiers:tiers,inc:last.inc,six:six,sat:last.sat,sat6:sat,n2:n2,three:three};
    }catch(e){return {err:String(e)};}
  })()`);
  ok("C1 旧档（3 户）读入后原三户一字不动，补齐 3–5 号（退休/灵活/工薪），v 升到 2，当年均值按 6 户重算且再调不重复补",
    !C.err && C.v === 2 && C.n === 6 && C.same3 && C.ids === "0,1,2,3,4,5" && C.tiers === "工薪,个体,事业,退休,灵活,工薪"
    && C.inc === C.six && C.sat === C.sat6 && C.n2 === 6, C);

  /* D. 390 窄屏：卡片单列、无横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  const D = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    closeScreen(); openScreen('hh'); await wait(180);
    var cards=document.querySelectorAll('.hh-card');
    var grid=document.querySelector('.hh-cards');
    var cs=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    var wrap=document.querySelector('.hh-wrap');
    return {cards:cards.length, cols:cs, over:document.documentElement.scrollWidth-window.innerWidth, wrapOver:wrap.scrollWidth-wrap.clientWidth};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 390 窄屏：6 张卡改为单列、页面与容器都不横溢",
    !D.err && D.cards === 6 && D.cols === 1 && D.over <= 0 && D.wrapOver <= 1, D);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){closeScreen();return true;})()");

  /* E. 版本与公告 */
  const E = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.10";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("E1 版本 0.93.10，公告「上路」写明每省 6 户与分层抽样",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.ver) && E.v === "0.93.10" && E.name === "上路" && /6 户/.test(E.txt) && /灵活就业/.test(E.txt), { ver: E.ver, v: E.v, name: E.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-hh6 " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
