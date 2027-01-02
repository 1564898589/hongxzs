// probe-fix-rank-fx.mjs —— 验证：① 职级门槛（一级科员不触发常委会等高层事件）② reputation 并入 popularity 且不再漏英文
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + (typeof d === "string" ? d : JSON.stringify(d)) : "")); };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("typeof startGame==='function' && !!document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',777001,'P06');G.queue=[];return true;})()");

  // 1) 职级门槛：单包确定性验证
  const gate = await page.eval(`(function(){
    var S=HX.story, out={};
    function tryFire(pid, rank){
      var orig=S.packs.slice(), pk=S.packById[pid];
      S.packs.length=0; S.packs.push(pk);
      var oldRank=G.rank, oldQ=G.queue;
      G.rank=rank; G.queue=[]; G.flow=false;
      var st=S.ensure();
      delete st.seen[pid]; delete st.cool[pid];
      st._tick=''; st.lastFire='';
      var fired=false;
      try{ fired=!!S.tick('probe'); }catch(e){ fired='ERR:'+e.message; }
      var got=(G.queue&&G.queue[0]&&G.queue[0].event&&G.queue[0].event._v9)?G.queue[0].event._v9.pid:'';
      S.packs.length=0; orig.forEach(function(x){S.packs.push(x);});
      G.rank=oldRank; G.queue=oldQ;
      return {fired:fired,pid:got};
    }
    out.pol01_r0=tryFire('v9-pol-01',0);
    out.pol01_r3=tryFire('v9-pol-01',3);
    out.pol01_r4=tryFire('v9-pol-01',4);
    out.eco02_r2=tryFire('v9-eco-02',2);
    out.eco02_r3=tryFire('v9-eco-02',3);
    out.career03_r0=tryFire('v9-career-03',0);
    out.career03_r1=tryFire('v9-career-03',1);
    out.gates={};
    S.packs.forEach(function(p){ if(p.minRank!=null) out.gates[p.id]=p.minRank; });
    return out;
  })()`);
  rec("R1 引擎职级门槛：一级科员(v9-pol-01)被拦截、县长及以上可触发；正科不触发县财政、副科可触发民主生活会",
    gate.pol01_r0.fired === false && gate.pol01_r4.fired === true && gate.pol01_r4.pid === 'v9-pol-01'
    && gate.eco02_r2.fired === false && gate.eco02_r3.fired === true && gate.career03_r0.fired === false && gate.career03_r1.fired === true,
    { pol01_r0: gate.pol01_r0, pol01_r3: gate.pol01_r3, pol01_r4: gate.pol01_r4, eco02_r2: gate.eco02_r2, eco02_r3: gate.eco02_r3, career03_r0: gate.career03_r0, career03_r1: gate.career03_r1 });
  rec("R2 23 个高层/分管决策类事件已声明 minRank，常委会为 4（县长/市长/省长及以上）",
    Object.keys(gate.gates).length === 23 && gate.gates['v9-pol-01'] === 4 && gate.gates['v9-eco-02'] === 3, { n: Object.keys(gate.gates).length, pol01: gate.gates['v9-pol-01'] });

  // 2) 新开局 rank 0 自然跑 60 个月：不出现在职级不符事件，且低职级仍有事件可玩
  const nat = await page.eval(`(function(){
    startGame('county',777001,'P06'); G.queue=[];
    var S=HX.story, fired={}, bad=[], n=0;
    for(var i=0;i<60;i++){
      S.ensure()._tick=''; S.ensure().lastFire='';
      if(G.queue && G.queue.length){ for(var j=G.queue.length-1;j>=0;j--){ var e=G.queue[j]&&G.queue[j].event; if(e&&e.v9) G.queue.splice(j,1); } }
      try{ S.tick('sim'); }catch(e){ return {err:String(e&&e.stack||e),at:i}; }
      var ev=(G.queue&&G.queue[0]&&G.queue[0].event)||null;
      if(ev&&ev.v9){
        var pid=ev._v9.pid; fired[pid]=(fired[pid]||0)+1; n++;
        var pk=S.packById[pid];
        if(pk && pk.minRank!=null && (G.rank||0) < pk.minRank) bad.push([pid,G.rank,pk.minRank]);
        G.queue.splice(0,1);
      }
      G.month=(G.month%12)+1; if(G.month===1) G.year++;
    }
    return {rank:G.rank, n:n, uniq:Object.keys(fired).length, bad:bad, hasPol01:!!fired['v9-pol-01'], fired:fired};
  })()`);
  rec("R3 新开局一级科员自然运行 60 个月：零越位事件（含绝不出现 v9-pol-01），且仍有 ≥3 种/≥5 次事件可玩",
    !nat.err && nat.rank === 0 && nat.bad.length === 0 && !nat.hasPol01 && nat.n >= 5 && nat.uniq >= 3,
    { rank: nat.rank, n: nat.n, uniq: nat.uniq, bad: nat.bad, hasPol01: nat.hasPol01, sample: Object.keys(nat.fired || {}).slice(0, 8) });

  // 3) reputation 结算与中文标签
  const fx = await page.eval(`(function(){
    var out={};
    var p0=G.stats.popularity;
    var g1=applyFx({reputation:2}, rndForTest());
    out.pop0=p0; out.pop1=G.stats.popularity; out.got1=g1;
    out.orphan=('reputation' in G.stats) ? G.stats.reputation : null;
    var p1=G.stats.popularity;
    var g2=applyFx({achievement:3, reputation:-1}, rndForTest());
    out.pop2=G.stats.popularity; out.got2=g2;
    out.statName=statName('reputation');
    out.whyName=FX_WHY_NAME['reputation'];
    out.why=paceFxWhy({achievement:3, reputation:-1}, [], 2);
    out.whyAscii=/[A-Za-z]/.test(out.why);
    out.top=fxTopNames({reputation:2, achievement:1}, 2);
    out.dept=deptFxText({reputation:2});
    return out;
    function rndForTest(){ return {range:function(a,b){return (a+b)/2;}}; }
  })()`);
  rec("F1 applyFx 把 reputation 真实并入 popularity：+2 真实加民望（按递增递减系数）、-1 降民望 1 点，不写孤儿键",
    fx.pop1 > fx.pop0 && (fx.pop1 - fx.pop0) > 0.5 && (fx.pop1 - fx.pop0) <= 2.01 && fx.pop2 < fx.pop1 && Math.abs((fx.pop1 - fx.pop2) - 1) < 0.01 && fx.orphan === null
    && fx.got1.length === 1 && fx.got1[0].k === 'popularity' && fx.got1[0].d > 0 && fx.got2.some(function(g){ return g.k === 'popularity' && g.d === -1; }),
    { pop0: fx.pop0, pop1: fx.pop1, pop2: fx.pop2, orphan: fx.orphan, got1: fx.got1, got2: fx.got2 });
  rec("F2 reputation 中文名齐备：statName/FX_WHY_NAME=民望，paceFxWhy/fxTopNames/deptFxText 全中文无英文",
    fx.statName === '民望' && fx.whyName === '民望' && fx.why.indexOf('民望−') >= 0 && fx.why.indexOf('政绩+') >= 0 && !fx.whyAscii
    && fx.top.every(function(x){ return !/[A-Za-z]/.test(x); }) && fx.dept.indexOf('口碑') >= 0 && !/[A-Za-z]/.test(fx.dept),
    { statName: fx.statName, why: fx.why, top: fx.top, dept: fx.dept });

  // 4) 全部故事包 fx 键经 paceFxWhy / statName / fxTopNames 不出现 ASCII 英文；并实测 v9-pol-01 卡片角标
  const scan = await page.eval(`(function(){
    var S=HX.story, bad=[], keys={}, n=0;
    function scanFx(owner, f){
      Object.keys(f).forEach(function(k){ keys[k]=1; });
      n++;
      var w=paceFxWhy(f, [], 2);
      if(/[A-Za-z]/.test(w)) bad.push([owner,w]);
      var top=fxTopNames(f, 3);
      top.forEach(function(x){ if(/[A-Za-z]/.test(x)) bad.push([owner,'top:'+x]); });
      Object.keys(f).forEach(function(k){
        var nm=statName(k);
        if(!nm || /[A-Za-z]/.test(nm)) bad.push([owner,'statName:'+k+'='+nm]);
      });
    }
    S.packs.forEach(function(p){ (p.choices||[]).forEach(function(c){ if(c&&c.fx) scanFx(p.id,c.fx); }); });
    (window.EVENTS||[]).forEach(function(e){ (e.choices||[]).forEach(function(c){ if(c&&c.fx) scanFx(e.id,c.fx); }); });
    return {n:n, keys:Object.keys(keys).sort(), bad:bad.slice(0,8), badN:bad.length};
  })()`);
  rec("F3 全量故事包 + 主事件库全部选项的 fx 键：statName/paceFxWhy/fxTopNames 零英文泄漏（含 reputation 及全部职权键）",
    scan.n >= 500 && scan.badN === 0, { choices: scan.n, keysN: scan.keys.length, keys: scan.keys, badN: scan.badN, bad: scan.bad });

  const ui = await page.eval(`(function(){
    var S=HX.story, p=S.packById['v9-pol-01'], c=S.ctx();
    G.rank=4; G.queue=[]; G.flow=false;
    var ev=S.fire(p,c,{},{});
    if(typeof render==='function') render();
    var el=document.querySelector('.choice-rec');
    var recTxt=el?el.textContent:'';
    var modal=document.querySelector('.v9-ev');
    var cps=modal?Array.prototype.map.call(modal.querySelectorAll('.cp'),function(x){return x.textContent;}):[];
    var full=modal?modal.textContent:'';
    return {recTxt:recTxt, cps:cps, recAscii:/[A-Za-z]/.test(recTxt), cpsAscii:cps.some(function(x){return /[A-Za-z]/.test(x);}), fullAscii:/reputation/.test(full), evOk:!!ev};
  })()`);
  rec("F4 实测 v9-pol-01 卡片：推荐角标为「建议 · 政绩+、民望−」等中文，卡面全文不再出现 reputation",
    ui.evOk && ui.recTxt.indexOf('建议') >= 0 && !ui.recAscii && !ui.cpsAscii && !ui.fullAscii && ui.recTxt.indexOf('民望') >= 0,
    { recTxt: ui.recTxt, cps: ui.cps, fullAscii: ui.fullAscii });

  rec("E 探针全程无未捕获 JS 异常", (page.errors || []).length === 0, (page.errors || []).slice(0, 3));
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
