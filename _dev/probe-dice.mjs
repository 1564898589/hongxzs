// 骰子判定演出层（HX.dice）：真实鼠标事件全链路——准备→掷骰动画→揭晓→继续；d20 / 2d20 优势劣势 / d6 多骰；真值一致；防重复
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

async function clickAt(page, x, y) {
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
async function center(page, js) {
  return await page.eval(`(function(){var e=${js};if(!e)return null;try{e.scrollIntoView({block:'center'});}catch(x){}var r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
}

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");

  /* A. 从人物卡真实点击「暗中查访」：先出准备面板（DC/修正/骰型/成功率 + 掷骰），不出结果 */
  const a0 = await page.eval(`(function(){
    G.queue.length=0;G.screen=null;G.personView=null;
    G.sched.cur=1; /* 第一周·昼 */
    G.energy=90;
    if(!G.dicePrefs)G.dicePrefs={speed:1,sound:true,anim:true};
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    openPerson(n.id);render();
    /* 人物卡改成页签之后，动作都在「接触」那一栏里，先切过去再找按钮 */
    try{if(typeof window.dzTab==="function")window.dzTab("talk");}catch(e){}
    var bs=Array.prototype.slice.call(document.querySelectorAll('button.pact'));
    var t=bs.filter(function(b){return (b.querySelector('.pact-name')||{}).textContent==='暗中查访';})[0];
    if(!t)return {found:false};
    t.scrollIntoView({block:'center'});
    var r=t.getBoundingClientRect();
    return {found:true,dis:t.disabled,x:r.left+r.width/2,y:r.top+r.height/2,id:n.id};
  })()`);
  if (a0.found) await clickAt(page, a0.x, a0.y);
  await sleep(350);
  const a = await page.eval(`(function(){
    var pr=G.queue[0]&&G.queue[0].personResult;
    var ch=document.querySelector('.hxd-chips');
    var rb=Array.prototype.slice.call(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='掷骰';})[0];
    return {q:G.queue.length,rev:pr&&pr.revealed,chips:ch?ch.querySelectorAll('.hxd-chip').length:0,
      prob:!!document.querySelector('.hxd-prob'),rollBtn:!!rb,card:document.querySelectorAll('.d20-card').length,
      chk:pr&&pr.check?{d1:pr.check.d1,d2:pr.check.d2,die:pr.check.die,dc:pr.check.dc,ok:pr.check.ok,adv:pr.check.adv,dis:pr.check.dis}:null};
  })()`);
  ok("暗中查访先出准备面板（筹码/概率/掷骰钮），结果未提前泄出",
    a0.found && a.rev === false && a.chips >= 3 && a.prob && a.rollBtn && a.card === 0 && !!a.chk, a);

  /* B. 真实点击「掷骰」：出骰子演出层，d20 在滚（tumble），点数在滚 */
  const rb = await center(page, "Array.prototype.slice.call(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='掷骰';})[0]");
  if (rb) await clickAt(page, rb.x, rb.y);
  await sleep(320);
  const b1 = await page.eval(`(function(){
    var ov=document.querySelector('.hxd-ov');
    var die=document.querySelector('.hxd-ov .hxd-die.hxd-d20');
    var nu=document.querySelector('.hxd-ov .hxd-num');
    return {ov:!!ov,die:!!die,tumble:!!(die&&die.className.indexOf('tumble')>=0),num:nu?nu.textContent:null,
      res:!!document.querySelector('.hxd-ov .hxd-res')};
  })()`);
  ok("点击掷骰后演出层出现：d20 在翻滚、数字在变、结果尚未揭晓",
    b1.ov && b1.die && b1.tumble && /^\d+$/.test(b1.num || "") && !b1.res, b1);

  /* C. 动画结束：落点=引擎真值，成败与 check.ok 一致 */
  await sleep(1900);
  const c = await page.eval(`(function(){
    var pr=G.queue[0]&&G.queue[0].personResult, ck=pr&&pr.check;
    var nu=document.querySelector('.hxd-ov .hxd-num');
    var vd=document.querySelector('.hxd-ov .hxd-verdict');
    var res=document.querySelector('.hxd-ov .hxd-res');
    return {num:nu?nu.textContent:null,dc:ck.die,d1:ck.d1,d2:ck.d2,two:!!(ck.adv||ck.dis),vd:vd?vd.textContent:null,ok:ck.ok,
      cls:res?res.className:null,txt:res?res.textContent.slice(0,60):null,
      settle:!!document.querySelector('.hxd-ov .hxd-die.settle')};
  })()`);
  const numOk = c.two ? (c.num === String(c.d1) || c.num === String(c.d2)) : c.num === String(c.dc);
  ok("落地后骰面=引擎真值（不偷换），揭晓成败与引擎一致",
    numOk && c.vd && (c.ok ? (/成/.test(c.vd) && !/未成/.test(c.vd)) : /未成|大失败/.test(c.vd)) && / hxd-res (ok|no)/.test(" " + c.cls), c);

  /* D. 真实点击演出层「继续」：层关闭 → result 卡揭晓带 D20 卡与「继续」；再点继续时段走一格、只走一格 */
  const ob = await center(page, "document.querySelector('.hxd-ov [data-act=ok]')");
  if (ob) await clickAt(page, ob.x, ob.y);
  await sleep(500);
  const d1 = await page.eval(`(function(){
    return {ov:!!document.querySelector('.hxd-ov'),rev:G.queue[0]&&G.queue[0].personResult?G.queue[0].personResult.revealed:null,
      card:document.querySelectorAll('.d20-card').length,
      cont:Array.prototype.slice.call(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='继续';}).length};
  })()`);
  ok("点演出层继续后：层关、result 卡揭晓（含 D20 明细与继续）", !d1.ov && d1.rev === true && d1.card === 1 && d1.cont >= 1, d1);
  const cur0 = await page.eval("G.sched.cur");
  /* 弹窗入场带缩放/滑入动画：等按钮落稳、且中心点确实命中它本身，再发真实点击 */
  let cb = null;
  for (let i = 0; i < 20; i++) {
    await sleep(150);
    cb = await page.eval(`(function(){var b=Array.prototype.slice.call(document.querySelectorAll('button')).filter(function(x){var r=x.getBoundingClientRect();return x.textContent.trim()==='继续'&&r.width>0&&r.height>0;})[0];if(!b)return null;try{b.scrollIntoView({block:'center'});}catch(e){}var r=b.getBoundingClientRect();var x=r.left+r.width/2,y=r.top+r.height/2;var el=document.elementFromPoint(x,y);return {x:x,y:y,hit:!!(el===b||(el&&b.contains(el)))};})()`);
    if (cb && cb.hit) break;
  }
  if (cb && cb.hit) await clickAt(page, cb.x, cb.y);
  await sleep(500);
  const d2 = await page.eval(`(function(){return {cur:G.sched.cur,q:G.queue.length,ov:document.querySelectorAll('.overlay').length,card:document.querySelectorAll('.d20-card').length};})()`);
  ok("点 result 卡「继续」：弹窗关闭、时段恰好走一格、不重复结算", d2.q === 0 && d2.card === 0 && (d2.cur === cur0 + 1 || (cur0 === 11 && d2.cur === 0)), { cur0: cur0, d2: d2 });

  /* E. 2d20 优势：两颗同时滚、取高、被采用的那颗高亮 */
  await page.eval("(function(){G.dicePrefs.speed=2;return true;})()");
  await page.eval(`(function(){window.__r=null;HX.dice.play({adv:true,dis:false,d1:7,d2:17,die:17,mod:1,dc:12,total:18,ok:true,margin:6,prob:91.0,baseDc:12,ability:'人望',abilityMod:1,skillMod:0,act:'试探',who:'示例'},{title:'试探',auto:true}).then(function(v){window.__r=v;});return true;})()`);
  await sleep(260);
  const e1 = await page.eval(`(function(){
    var ds=document.querySelectorAll('.hxd-ov .hxd-die');
    return {dice:ds.length,tumble:Array.prototype.filter.call(ds,function(d){return d.className.indexOf('tumble')>=0;}).length,
      nums:Array.prototype.map.call(document.querySelectorAll('.hxd-ov .hxd-num'),function(n){return n.textContent;})};
  })()`);
  await sleep(1250);
  const e2 = await page.eval(`(function(){
    var ds=document.querySelectorAll('.hxd-ov .hxd-die');
    var keep=document.querySelector('.hxd-ov .hxd-die.keep'), drop=document.querySelector('.hxd-ov .hxd-die.drop');
    var vd=document.querySelector('.hxd-ov .hxd-verdict');
    var txt=document.querySelector('.hxd-ov .hxd-res')?document.querySelector('.hxd-ov .hxd-res').textContent:'';
    return {dice:ds.length,keep:keep?keep.getAttribute('data-id'):null,drop:!!drop,
      keepNum:keep?(keep.querySelector('.hxd-num')||{}).textContent:null,vd:vd?vd.textContent:null,txt:txt.slice(0,80)};
  })()`);
  ok("2d20 优势：两颗同滚，停在高点 17 的那颗并高亮，另一颗压暗，文字写明取高",
    e1.dice === 2 && e1.tumble === 2 && e2.keep === "1" && e2.drop && e2.keepNum === "17" && /取高/.test(e2.txt) && e2.vd === "成", { e1: e1, e2: e2 });
  const e3 = await center(page, "document.querySelector('.hxd-ov [data-act=ok]')");
  if (e3) await clickAt(page, e3.x, e3.y);
  await sleep(350);
  const e4 = await page.eval("(function(){return {ov:!!document.querySelector('.hxd-ov'),r:window.__r&&window.__r.die};})()");
  ok("2d20 演出层关闭并回传引擎真值（die=17）", !e4.ov && e4.r === 17, e4);

  /* F. 2d20 劣势：取低、高亮低的那颗 */
  await page.eval(`(function(){window.__r=null;HX.dice.play({adv:false,dis:true,d1:14,d2:5,die:5,mod:0,dc:10,total:5,ok:false,margin:-5,prob:12.5,baseDc:10,ability:'眼力',abilityMod:0,skillMod:0,act:'口风',who:'示例'},{title:'口风',auto:true}).then(function(v){window.__r=v;});return true;})()`);
  await sleep(1400);
  const f1 = await page.eval(`(function(){
    var keep=document.querySelector('.hxd-ov .hxd-die.keep');
    var vd=document.querySelector('.hxd-ov .hxd-verdict');
    var txt=document.querySelector('.hxd-ov .hxd-res')?document.querySelector('.hxd-ov .hxd-res').textContent:'';
    return {keep:keep?keep.getAttribute('data-id'):null,keepNum:keep?(keep.querySelector('.hxd-num')||{}).textContent:null,
      txt:txt.slice(0,80),vd:vd?vd.textContent:null,okcls:(document.querySelector('.hxd-ov .hxd-res')||{}).className};
  })()`);
  ok("2d20 劣势：取低的那颗（5）高亮并写明取低，判未成",
    f1.keep === "1" && f1.keepNum === "5" && /取低/.test(f1.txt) && f1.vd === "未成" && / no/.test(" " + f1.okcls), f1);
  const f2 = await center(page, "document.querySelector('.hxd-ov [data-act=ok]')");
  if (f2) await clickAt(page, f2.x, f2.y);
  await sleep(300);

  /* G. 多颗 D6 同滚：三个立方各自落到对应面 */
  await page.eval(`(function(){window.__r=null;HX.dice.playMany([{sides:6,val:2},{sides:6,val:5},{sides:6,val:6}],{title:'3d6',label:'3d6',auto:true}).then(function(v){window.__r=v;});return true;})()`);
  await sleep(240);
  const g1 = await page.eval(`(function(){var ds=document.querySelectorAll('.hxd-ov .hxd-die.hxd-d6');return {n:ds.length,tumble:Array.prototype.filter.call(ds,function(d){return d.className.indexOf('tumble')>=0;}).length};})()`);
  await sleep(1200);
  const g2 = await page.eval(`(function(){
    var cubes=document.querySelectorAll('.hxd-ov .hxd-d6 .hxd-cube');
    return {n:cubes.length,tr:Array.prototype.map.call(cubes,function(c){return c.style.transform;}),vals:window.__r&&window.__r.length?window.__r:null};
  })()`);
  ok("3 颗 D6 同滚落定：各立方朝向对应点数（2/5/6）",
    g1.n === 3 && g1.tumble === 3 && g2.n === 3 && /rotateX\(450deg\)/.test(g2.tr[0]) && /rotateX\(270deg\)/.test(g2.tr[1]) && /rotateY\(540deg\)/.test(g2.tr[2]), { g1: g1, tr: g2.tr });
  const g3 = await center(page, "document.querySelector('.hxd-ov [data-act=ok]')");
  if (g3) await clickAt(page, g3.x, g3.y);
  await sleep(300);

  /* H. 速度/音效偏好可切换并落进存档；重复点开第二层被挡 */
  const h1 = await page.eval(`(function(){
    var p=G.dicePrefs;
    var s=JSON.stringify(p);
    G.dicePrefs.speed=1;HX.dice.setPref(G,'sound',false);
    var s2=JSON.stringify(G.dicePrefs);
    HX.dice.setPref(G,'sound',true);
    return {s:s,s2:s2};
  })()`);
  ok("骰子偏好（速度/音效）写进存档数据", /"speed":2/.test(h1.s) && /"sound":false/.test(h1.s2), h1);

  /* I. 引擎自洽：die=取高/取低/单骰，total=die+mod，ok=total>=dc，点数 1..20 */
  const i1 = await page.eval(`(function(){
    var bad=0;
    for(var i=0;i<80;i++){
      var ck=HX.d20.check(G,{dc:11,mod:2,key:'probe'+i,salt:i,adv:i%3===0,dis:i%5===0});
      var want=ck.adv?Math.max(ck.d1,ck.d2):ck.dis?Math.min(ck.d1,ck.d2):ck.d1;
      if(ck.die!==want||ck.total!==ck.die+ck.mod||ck.ok!==(ck.total>=ck.dc))bad++;
      if(ck.d1<1||ck.d1>20||ck.d2<1||ck.d2>20)bad++;
      if(ck.adv&&ck.dis)bad++;
    }
    return {bad:bad};
  })()`);
  ok("判定引擎自洽（adv/dis 互斥、取高取低、点数 1..20）", i1.bad === 0, i1);

  /* J. 同一枚「掷骰」连点两下只演一层；揭晓后「继续」同一节点连点两遍只推一格（0.92.24 qOnce 口径） */
  const j1 = await page.eval(`(function(){
    G.queue=[];G.screen=null;G.personView=null;G._personBack=null;G.ended=null;
    G.dicePrefs={speed:0,sound:false,anim:false};
    var ck=HX.d20.check(G,{dc:12,mod:0,key:'dice-dbl',salt:3});
    G.queue.push({personResult:{name:'甲',act:'连点试',ok:!!ck.ok,msg:'只演一次',revealed:false,check:ck}});
    render();
    var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='掷骰';})[0];
    if(!b)return {no:'roll'};
    b.click();b.click();
    return {layers:document.querySelectorAll('.hxd-ov').length,q:G.queue.length};
  })()`);
  await sleep(500);
  const j2 = await page.eval(`(function(){
    var ov=document.querySelector('.hxd-ov');
    var okb=ov&&ov.querySelector('[data-act=ok]');
    if(okb)okb.click();
    return {layers:document.querySelectorAll('.hxd-ov').length,hadOk:!!okb};
  })()`);
  await sleep(500);
  const j3 = await page.eval(`(function(){
    var pr=G.queue[0]&&G.queue[0].personResult;
    var cur0=G.sched.cur;
    var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='继续';})[0];
    if(!b)return {no:'cont',rev:pr?pr.revealed:null};
    b.click();b.click();
    return {ov:document.querySelectorAll('.hxd-ov').length,rev:pr?pr.revealed:null,cur0:cur0,cur1:G.sched.cur};
  })()`);
  ok("「掷骰」同 tick 连点两下只出一层演出；揭晓后「继续」连点两遍时段只走一格",
    !!j1 && !j1.no && j1.layers === 1 && j2.layers === 1 && j3.rev === true && j3.ov === 0
    && (j3.cur1 === j3.cur0 + 1 || (j3.cur0 === 11 && j3.cur1 === 0)), { j1: j1, j2: j2, j3: j3 });

  const errs = page.errors.filter((e2) => String(e2).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 4));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}
