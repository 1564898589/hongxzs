// probe-v17mem.mjs —— V17 记忆地点 · 同一事实多视角 · 十轴评价（0.93.1 并行小批）
// 运行：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v17mem.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fails = 0;
function ok(name, cond, info) {
  if (cond) pass++; else fails++;
  console.log((cond ? "OK   " : "FAIL ") + name + (info !== undefined ? " · " + JSON.stringify(info).slice(0, 380) : ""));
}
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await page.eval("(function(){ while(G.queue&&G.queue.length) G.queue.shift(); return true; })()");

  const r1 = await page.eval(`(function(){
    var ns=(G.world.npcs||[]).filter(function(n){return n&&!n.hist&&n.status==='active'&&n.alive!==false;}).slice(0,5);
    window.__ns=ns;
    var n0=ns[0], n1=ns[1], n2=ns[2], n3=ns[3], n4=ns[4];
    var before=JSON.parse(JSON.stringify(npcEval(n0)));
    var b1=JSON.parse(JSON.stringify(npcEval(n1)));
    remember(n0,"头一回在县里开会时，他替你说了句话。","good");
    remember(n0,"你当着众人敲打了他一句。","warn",{place:"云津市·议事厅",persp:"当成你把话说在了前头"});
    remember(n1,"你驳回了他的方案。","bad");
    var m0=n0.mem[n0.mem.length-2], m1=n0.mem[n0.mem.length-1], mb=n1.mem[n1.mem.length-1];
    var after=JSON.parse(JSON.stringify(npcEval(n0)));
    var a1=JSON.parse(JSON.stringify(npcEval(n1)));
    // 多视角事实
    var fact={text:"干部调整中你支持了他出任副处长。",cls:"up",place:"云津市·组织部",result:"他当上了副处长",
      actors:[{id:n0.id,role:"beneficiary"},{id:n1.id,role:"rival"},{id:n2.id,role:"bystander"},{id:n3.id,role:"superior"}]};
    var cnt=memFact(fact);
    function lastOf(n){ var L=n.mem.filter(function(x){return x.text===fact.text;}); return L[0]||null; }
    var f0=lastOf(n0),f1=lastOf(n1),f2=lastOf(n2),f3=lastOf(n3);
    // 老条目补格
    n4.mem=n4.mem||[]; n4.mem.push({text:"旧档里只有文本的一条。",year:1,month:1,cls:"good"});
    var ev4=npcEval(n4);
    var axes={}; EVAL_AXES.forEach(function(a){axes[a[0]]=npcEval(n2)[a[0]];});
    var e2=npcEval(n2), e3=npcEval(n3);
    var diffAxes=EVAL_AXES.filter(function(a){return e2[a[0]]!==e3[a[0]];}).length;
    return {before:before, after:after, b1:b1, a1:a1,
      loc0:m0.loc, k0:m0.k, loc1:m1.loc, persp1:m1.persp, locB:mb.loc, locDefault:memPlaceNow(n0),
      cnt:cnt, f0:f0&&{p:f0.persp,r:f0.role,loc:f0.loc,k:f0.k}, f1:f1&&{p:f1.persp,r:f1.role}, f2:f2&&{p:f2.persp,r:f2.role}, f3:f3&&{p:f3.persp,r:f3.role},
      f3loc:f3&&f3.loc, ev4ok:!!ev4&&typeof ev4.grudge==="number", axesN:Object.keys(axes).length, diffAxes:diffAxes,
      allInRange:EVAL_AXES.every(function(a){return e2[a[0]]>=0&&e2[a[0]]<=100&&e3[a[0]]>=0&&e3[a[0]]<=100;})};
  })()`);

  ok("M1 记忆发生地点：默认取当时任职地，显式 place 覆盖并落档；老条目 memNorm 补格", !!r1.loc0 && r1.loc0 === r1.locDefault && r1.loc1 === "云津市·议事厅" && r1.locB && r1.k0 === "恩情" && r1.ev4ok, { loc0: r1.loc0, locDefault: r1.locDefault, loc1: r1.loc1, locB: r1.locB });
  ok("M2 同一事实多视角：一份事实记到受助者/竞争者/旁观者/上级四人账上，persp 各不相同、地点与结果同源", r1.cnt === 4 && r1.f0 && r1.f1 && r1.f2 && r1.f3 && r1.f0.r === "beneficiary" && r1.f1.r === "rival" && r1.f2.r === "bystander" && r1.f3.r === "superior" && r1.f0.p !== r1.f1.p && r1.f1.p !== r1.f2.p && r1.f2.p !== r1.f3.p && r1.f3loc === "云津市·组织部", { cnt: r1.cnt, f0: r1.f0, f1: r1.f1, f2: r1.f2, f3: r1.f3 });
  ok("M3 十轴评价由记忆/关系/实绩现算：十条齐全、0–100、不同人不同；恩情抬欣赏/信任/合作，冲突抬戒备/恩怨", r1.axesN === 10 && r1.allInRange && r1.diffAxes >= 3 && r1.after.admire > r1.before.admire && r1.after.coop > r1.before.coop && r1.a1.grudge > r1.b1.grudge && r1.a1.guard > r1.b1.guard, { axesN: r1.axesN, diffAxes: r1.diffAxes, admire: [r1.before.admire, r1.after.admire], coop: [r1.before.coop, r1.after.coop], grudge: [r1.b1.grudge, r1.a1.grudge], guard: [r1.b1.guard, r1.a1.guard] });

  const r2 = await page.eval(`(function(){
    var n0=window.__ns[0];
    openPerson(n0.id);
    var el=document.querySelector('.person-modal')||document.querySelector('.overlay');
    var t=el?el.innerText:'';
    var memRows=el?el.querySelectorAll('.mem-row').length:0;
    var res={open:!!el, hasEval:/他对你的评价 · 十个方面/.test(t), axes:EVAL_AXES.filter(function(a){return t.indexOf(a[1])>=0;}).length, hasLoc:/在/.test(t), memRows:memRows, hasBasis:/依据：/.test(t)};
    closePerson();
    return res;
  })()`);
  ok("M4 人物弹窗实渲染：出现「他对你的评价 · 十轴」十项、记忆行显示地点与视角", r2.open && r2.hasEval && r2.axes === 10 && r2.memRows >= 2 && r2.hasBasis && r2.hasLoc, r2);

  await page.eval("(function(){openPerson(window.__ns[0].id);return true;})()");
  await new Promise(function(r){setTimeout(r,900);});
  await page.eval("(function(){var els=document.querySelectorAll('.person-modal .pgrp-t');for(var i=0;i<els.length;i++){if(els[i].textContent.indexOf('十个方面')>=0){els[i].scrollIntoView({block:'start'});break;}}return true;})()");
  await new Promise(function(r){setTimeout(r,400);});
  await page.shot("_dev/shot-v17mem-person.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.shot("_dev/shot-v17mem-person-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await page.eval("(function(){closePerson();return true;})()");

  const r3 = await page.eval(`(function(){
    var n0=window.__ns[0];
    var before=JSON.stringify({mem:n0.mem.map(function(m){return {t:m.text,loc:m.loc,p:m.persp};}), ev:npcEval(n0)});
    save(); G=null; continueGame();
    var n0b=(G.world.npcs||[]).filter(function(x){return x.id===n0.id;})[0];
    var after=JSON.stringify({mem:n0b.mem.map(function(m){return {t:m.text,loc:m.loc,p:m.persp};}), ev:npcEval(n0b)});
    var wm=n0b.mem.filter(function(m){return m.text.indexOf("敲打")>=0;})[0]||{};
    return {same:before===after, loc:wm.loc, persp:wm.persp, fail:SAVE_FAIL};
  })()`);
  ok("M5 存读档：记忆地点/视角与十轴评价往返一致", r3.same && r3.loc === "云津市·议事厅" && r3.persp && r3.fail === "", r3);

  const errs = page.errors.filter(function (e) { return !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(e); });
  ok("M6 全程无未捕获脚本错误", errs.length === 0, errs.slice(0, 5));
  console.log("\nSUMMARY: " + pass + "/" + (pass + fails) + " passed");
  if (fails > 0) process.exitCode = 1;
}
