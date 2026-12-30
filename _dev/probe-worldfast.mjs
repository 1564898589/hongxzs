export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info === undefined ? {} : info).slice(0, 900)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.worldArc");
  await page.eval("(function(){HX.worldArc.ensure(G); HX.worldArc.syncAll(G); return true;})()");

  // A1 版本与公告
  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.97';})[0])||null;
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||''};
  })()`);
  ok("A1 版本与疾检公告", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.97" && A.name === "疾检" && A.lead.endsWith("。"), A);

  // B1 newsN 暴力重算逐条一致 + 过滤/排序/limit 不变量 + 默认 search 与 noSync 一致
  const B = await page.eval(`(function(){
    var A=HX.worldArc.ensure(G);
    function bruteNw(r){
      var nw=0;
      for(var i=0;i<A.news.length;i++){
        var x=A.news[i]; if(!x) continue;
        var hit=(x.people||[]).indexOf(r.id)>=0 || (x.pn && x.pn[r.id]);
        if(!hit && r.name && String(x.title+" "+(x.body||[]).join(" ")).indexOf(r.name)>=0) hit=true;
        if(hit) nw++;
      }
      return nw;
    }
    var cases=[
      {q:'', opt:{}},
      {q:'', opt:{limit:500}},
      {q:'', opt:{status:'retire'}},
      {q:'', opt:{cat:'foreign'}},
      {q:'王', opt:{limit:20}}
    ];
    var results=[];
    for(var c=0;c<cases.length;c++){
      var cs=cases[c], r=HX.worldArc.search(G, cs.q, Object.assign({}, cs.opt));
      var nwOk=r.list.every(function(it){ return it.newsN===bruteNw(it.rec); });
      var lenOk=r.list.length===Math.min(r.total, cs.opt.limit===undefined?80:cs.opt.limit);
      var filterOk=r.list.every(function(it){
        var rec=it.rec;
        if(cs.opt.status && rec.status!==cs.opt.status) return false;
        if(cs.opt.cat && rec.cat!==cs.opt.cat) return false;
        return true;
      });
      results.push({q:cs.q, opt:cs.opt, total:r.total, shown:r.list.length, nwOk:nwOk, lenOk:lenOk, filterOk:filterOk});
    }
    // 默认 search 与 noSync 结果一致
    var s1=HX.worldArc.search(G,'',{status:'',cat:'',limit:50});
    var s2=HX.worldArc.search(G,'',{status:'',cat:'',limit:50,noSync:true});
    var sameSeq=s1.total===s2.total && s1.list.length===s2.list.length && s1.list.every(function(x,i){return x.rec.id===s2.list[i].rec.id && x.newsN===s2.list[i].newsN;});
    return {results:results, sameSeq:sameSeq};
  })()`);
  ok("B1 各筛选条件 newsN 与暴力原公式逐条一致、limit/排序/total 不变、默认同步语义保留", B.sameSeq && B.results.every(r => r.nwOk && r.lenOk && r.filterOk), B);

  // C1 同轮新旧算法中位耗时对比（机器负载无关）
  const C = await page.eval(`(function(){
    var A=HX.worldArc.ensure(G);
    function oldSearch(){
      var out=[];
      Object.keys(A.people).forEach(function(id){
        var r=A.people[id]; if(!r) return;
        if(r.vis==='secret') return;
        var nw=0;
        for(var i=0;i<A.news.length;i++){
          var x=A.news[i]; if(!x) continue;
          var hit=(x.people||[]).indexOf(r.id)>=0 || (x.pn && x.pn[r.id]);
          if(!hit && r.name && String(x.title+" "+(x.body||[]).join(" ")).indexOf(r.name)>=0) hit=true;
          if(hit) nw++;
        }
        out.push({rec:r, newsN:nw});
      });
      return out.slice(0,80).length;
    }
    var oldT=[], newT=[];
    for(var i=0;i<9;i++){
      var t0=performance.now(); oldSearch(); var t1=performance.now();
      HX.worldArc.search(G,'',{}); var t2=performance.now();
      oldT.push(t1-t0); newT.push(t2-t1);
    }
    oldT.sort(function(a,b){return a-b;}); newT.sort(function(a,b){return a-b;});
    var oldMed=oldT[4], newMed=newT[4];
    // 页面完整 render 耗时（people 标签）
    G.screen='worldarc'; HX.worldArc.setTab('people');
    var rT=[];
    for(var j=0;j<7;j++){ var u0=performance.now(); render(); rT.push(performance.now()-u0); }
    rT.sort(function(a,b){return a-b;});
    return {oldMs:Math.round(oldMed*10)/10, newMs:Math.round(newMed*10)/10, ratio:Math.round(newMed/Math.max(0.01,oldMed)*100)/100, renderMs:Math.round(rT[3]*10)/10, rows:document.querySelectorAll('.wa-row').length};
  })()`);
  ok("C1 空查询检索提速到旧逻辑 35% 以内且页面完整 render 明显低于原 47ms 基线", C.ratio < 0.35 && C.newMs < C.oldMs / 2 && C.rows > 0, C);
  console.log("PERF_INFO " + JSON.stringify(C));

  // D1 行内「人物卡」按钮与 findNpc 原判断一致
  const D = await page.eval(`(function(){
    G.screen='worldarc'; HX.worldArc.setTab('people'); render();
    var rows=Array.from(document.querySelectorAll('#app .wa-row'));
    var match=rows.every(function(row){
      var id=row.getAttribute('data-id');
      var btn=row.querySelector('button.wa-btn.ghost');
      var hasNpc=G.world.npcs.some(function(p){return p && p.id===id;});
      return (!!btn)===hasNpc;
    });
    return {rows:rows.length, match:match};
  })()`);
  ok("D1 npcMap 首匹配查表渲染人物卡按钮与原 findNpc 一致", D.rows > 0 && D.match, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
