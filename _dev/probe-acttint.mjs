export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 650)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); window.scrollTo(0,0); return true;})()");
  await sleep(250);

  // A. 类别着色映射
  const A = await page.eval(`(function(){
    function c(k){return actIconColor({key:k});}
    return {emg:c('ta_emergency'), acc:c('ta_after_accident'), risk:c('ta_prov_risk'), nap:c('nap'), green:c('ta_field_green'),
      visit:c('ta_industry_visit'), follow:c('ta_follow'), draft:c('ta_draft'), econ:c('te_econ_conf'), visitState:c('te_state_visit'),
      raw:typeof actIconColor==='function'};
  })()`);
  ok("A1 类别着色映射正确：应急/事故/风险→砖红，歇一歇→金褐，环保→松绿，走访/跟随/国事访问→钢蓝，其余藏青",
    A.raw && A.emg === "#A8442F" && A.acc === "#A8442F" && A.risk === "#A8442F" && A.nap === "#9A7426" && A.green === "#2F6B52"
    && A.visit === "#2F5D7C" && A.follow === "#2F5D7C" && A.visitState === "#2F5D7C" && A.draft === "#27384B" && A.econ === "#27384B", A);

  // B. 首屏行动卡实际着色
  const B = await page.eval(`(function(){
    var cards=Array.from(document.querySelectorAll('.action-grid .act'));
    var list=cards.map(function(b){
      var svg=b.querySelector('.at svg');
      var r=svg?svg.getBoundingClientRect():{width:0,height:0};
      return {name:(b.querySelector('.at').textContent||'').trim(), stroke:svg?svg.getAttribute('stroke'):'', aria:svg?svg.getAttribute('aria-hidden'):'',
        body:svg?svg.innerHTML.trim().length:0, w:Math.round(r.width), h:Math.round(r.height)};
    });
    return {n:cards.length, list:list};
  })()`);
  const gold = B.list.filter(x => x.stroke === "#9A7426");
  const steel = B.list.filter(x => x.stroke === "#2F5D7C");
  const navy = B.list.filter(x => x.stroke === "#27384B");
  ok("B1 首屏行动卡图标按类着色（歇一歇金褐、私下走动钢蓝、其余藏青），全部非空可见且 aria-hidden",
    B.n >= 8 && gold.some(x => /歇一歇/.test(x.name)) && steel.some(x => /私下走动/.test(x.name)) && navy.length >= 3
    && B.list.every(x => x.stroke && x.aria === "true" && x.body > 10 && x.w >= 14 && x.h >= 14), B);

  // C. iconFor 颜色参数与无障碍属性
  const C = await page.eval(`(function(){
    var a=iconFor('shield','#A8442F'), b=iconFor('desk');
    return {custom:a.indexOf('stroke="#A8442F"')>0, aria:a.indexOf('aria-hidden="true"')>0, def:b.indexOf('stroke="#27384B"')>0, body:a.indexOf('<path')>0};
  })()`);
  ok("C1 iconFor 支持自定义描边色且默认藏青，输出带 aria-hidden 与非空路径", C.custom && C.aria && C.def && C.body, C);

  // D. 手机 390 不溢出且图标正常
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){window.scrollTo(0,0); render(); window.scrollTo(0,0); return true;})()");
  await sleep(300);
  const D = await page.eval(`(function(){
    var svgs=Array.from(document.querySelectorAll('.action-grid .act .at svg'));
    return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, n:svgs.length,
      colored:svgs.filter(function(s){return s.getAttribute('stroke')!=='#27384B';}).length,
      ok:svgs.every(function(s){var r=s.getBoundingClientRect();return r.width>=14 && r.height>=14;})};
  })()`);
  ok("D1 手机 390 行动卡图标保持可见与分色且无横向溢出", D.sw <= D.iw && D.n >= 8 && D.colored >= 2 && D.ok, D);

  const E = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.80';})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has080:!!p&&p.name==='分色', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("E1 公告含 0.93.80「分色」且头条为当前版本", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.v) && E.pnV === E.v && E.has080 && E.lead === "。", E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
