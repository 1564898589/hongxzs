// 0.93.9 门面：房与车总览行情/按揭试算 + 物件背包商城速览
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("(function(){if(G.queue)G.queue.length=0;return true;})()");

  /* A. 房与车 总览 */
  const a = await page.eval(`(function(){
    HX.estate.setTab('home');
    openScreen('estate');
    var b=document.querySelector('.screen-body');
    var txt=b?b.innerText.replace(/\\s+/g,' '):'';
    var E=HX.estate, G0=G;
    var u0=E.unitPrice(G0,0), u1=E.unitPrice(G0,1);
    var mm=null;
    try{var total=Math.round(u1*90*100)/100, loan=Math.round(total*0.7*100)/100; mm=HX.wealth.quote(HX.wealth.loanRate(G0,'mortgage'),loan,240);}catch(e){}
    return {chars:txt.length, hasMarket:txt.indexOf('这一城的行情')>=0, hasBase:txt.indexOf('基准')>=0,
      zones:['老城中心','滨河近郊','新城片区','城郊乡镇'].every(function(z){return txt.indexOf(z)>=0;}),
      hasComm:txt.indexOf('走路上班')>=0&&txt.indexOf('通勤一小时')>=0,
      has90:txt.indexOf('90 平')>=0, hasRent:txt.indexOf('月租 70 平')>=0,
      hasMort:txt.indexOf('三成首付')>=0&&txt.indexOf('月供约')>=0&&txt.indexOf('二十年')>=0,
      hasCars:txt.indexOf('车行行情')>=0&&txt.indexOf('两厢代步车')>=0&&txt.indexOf('紧凑三厢车')>=0,
      hasBtns:txt.indexOf('去买房')>=0&&txt.indexOf('去租房')>=0&&txt.indexOf('去车市')>=0&&txt.indexOf('去银行看按揭额度')>=0,
      u0:u0, hasU0:txt.indexOf('¥'+String(Math.round(u0)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,','))>=0,
      mm:mm, hasMm:!!mm&&txt.indexOf(String(Math.round(mm)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,','))>=0,
      scroll:Math.round(b.getBoundingClientRect().height)};
  })()`);
  ok("房与车总览：新增「这一城的行情」，四区位单价/90平总价/70平月租/通勤都上屏",
    a.hasMarket && a.hasBase && a.zones && a.hasComm && a.has90 && a.hasRent && a.hasU0, a);
  ok("按揭试算：滨河近郊 90 平的总价、三成首付、二十年月供与实际利率算出的数一致",
    a.hasMort && a.hasMm && a.mm > 0, { mm: a.mm, hasMm: a.hasMm });
  ok("车行行情三款车 + 去买房/去租房/去车市/去银行按揭四个入口都在",
    a.hasCars && a.hasBtns, { cars: a.hasCars, btns: a.hasBtns });
  ok("总览正文不再单薄（≥ 500 字）", a.chars >= 500, { chars: a.chars, h: a.scroll });

  /* B. 快捷按钮真的切页签 */
  const b = await page.eval(`(function(){
    var btn=[].slice.call(document.querySelectorAll('.screen-body button')).filter(function(x){return x.textContent.trim()==='去买房';})[0];
    if(!btn) return {none:true};
    btn.click();
    var t1=HX.bank._tab&&0;
    var tabTxt=document.querySelector('.es-tab.on');
    var body=document.querySelector('.screen-body').innerText;
    HX.estate.setTab('home');
    return {tab:tabTxt?tabTxt.textContent.trim():'', hasBuy:body.indexOf('各区位行情')>=0};
  })()`);
  ok("总览上的「去买房」直接切到买房页签", b.tab === "买房" && b.hasBuy, b);

  /* C. 物件背包空态：商城速览 */
  const c = await page.eval(`(function(){
    closeScreen&&closeScreen();
    HX.items.tab('bag');
    openScreen('items');
    var b=document.querySelector('.screen-body');
    var txt=b?b.innerText.replace(/\\s+/g,' '):'';
    return {bagEmpty:HX.items.bag(G).length===0, chars:txt.length,
      hasPeek:txt.indexOf('商城里有什么')>=0, hasSix:['酒水','茶烟礼','奢侈品','食品','日用','收藏'].every(function(k){return txt.indexOf(k)>=0;}),
      hasStart:txt.indexOf('起')>=0, hasPrice:txt.indexOf('¥')>=0, hasBtn:txt.indexOf('去商城转一圈')>=0,
      hasTip:txt.indexOf('寄卖换钱')>=0};
  })()`);
  ok("物件背包为空时：六类货各列一件入门货与本地起步价，附「去商城转一圈」",
    c.bagEmpty && c.hasPeek && c.hasSix && c.hasStart && c.hasPrice && c.hasBtn && c.hasTip && c.chars >= 180, c);

  /* D. 点「去商城转一圈」真的进商城 */
  const d = await page.eval(`(function(){
    var btn=[].slice.call(document.querySelectorAll('.screen-body button')).filter(function(x){return x.textContent.trim()==='去商城转一圈';})[0];
    if(!btn) return {none:true};
    btn.click();
    var body=document.querySelector('.screen-body').innerText;
    HX.items.tab('bag');
    return {shop:body.indexOf('老字号酒行')>=0, chips:document.querySelectorAll('.iy-chip.on').length};
  })()`);
  ok("「去商城转一圈」切到商城页签并列出店家", d.shop && d.chips === 1, d);

  /* E. 版本与公告 */
  const e = await page.eval(`(function(){var p=PATCHNOTES.filter(function(x){return x.v==="0.93.9";})[0]||{};return {ver:GAME_VERSION,pv:p.v,name:p.name,build:GAME_BUILD};})()`);
  ok("版本不低于 0.93.9，公告里「门面」在册", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(e.ver) && e.pv === "0.93.9" && e.name === "门面", e);

  const errs = page.errors.filter((x) => String(x).indexOf("favicon") < 0);
  ok("无控制台/运行时错误", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
  if (bad.length) process.exitCode = 1;
}
