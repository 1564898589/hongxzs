// 0.93.36 落格（31.8-1）：自建设施落到具体分区格布局
// 覆盖：纯预览 evalAt 无副作用、用地/邻避/半径重叠规则、水域与占用禁建、35% 追加额度扣账、
// 原生 hxFacTick 竣工后差额多退少补与月结幂等、intGroups 群体脉冲联动、邻域新厂房重估学校折扣、
// 竣工迁建补差与年度 2 处上限、真实地图屏渲染 + SVG/按钮 DOM 点击、桌面/390 截图、存读档与公告。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1400)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.__fgErrs=[];window.addEventListener('error',function(e){window.__fgErrs.push(String(e.message||e));});window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.facGrid && HX.intGroups");
  await page.eval(`(function(){
    while(G.queue&&G.queue.length)G.queue.shift();
    G.energy=100; G.conn=40;
    var u=hxFacMyUnit();
    G.hxFac.list=G.hxFac.list.filter(function(f){return !hxFacSame(f.u,u);});
    var row=selfJurisRow();
    if(row&&row.ledger){row.ledger.revenue=Math.max(row.ledger.revenue||0,500000);row.ledger.queueSpend=0;}
    return true;
  })()`);

  /* A. 纯预览、用地规则与禁建 */
  const A = await page.eval(`(function(){try{
    var u=hxFacMyUnit(), plan=hxCityPlan(u), FG=HX.facGrid;
    var s0=JSON.stringify(G);
    var evs=plan.cells.map(function(c){return FG.evalAt(u,'school',c.i,null);});
    var s1=JSON.stringify(G);
    var nonW=evs.filter(function(e){return e&&e.z!=='水';}).slice().sort(function(a,b){return a.mul-b.mul;});
    var best=nonW[nonW.length-1], worst=null;
    for(var i=0;i<nonW.length;i++){
      var q=nonW[i], d=Math.abs(q.x-best.x)+Math.abs(q.y-best.y);
      if(d>=4){worst=q;break;}
    }
    if(!worst)worst=nonW[0];
    var pInd=-1, pRes=-1;
    plan.cells.forEach(function(c){
      if(c.z==='水')return;
      var m=FG.evalAt(u,'plant',c.i,null).mul;
      if(c.z==='工'&&m>pInd)pInd=m;
      if(c.z==='居'&&m>pRes)pRes=m;
    });
    var wCell=plan.cells.filter(function(c){return c.z==='水';})[0];
    var waterWhy=wCell?FG.buildWhyAt(G,u,'school',wCell.i,'new',null):'no-water';
    return {pure:s0===s1, cols:plan.cols, rows:plan.rows, best:best, worst:worst, pInd:pInd, pRes:pRes,
      waterWhy:waterWhy, hasWater:!!wCell};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 落格预览纯函数不改状态，网格含六类用地语义且学校最好与差位置成效差显著",
    !A.err && A.pure && A.best && A.worst && A.best.z !== '水' && A.best.mul - A.worst.mul >= 0.25, A);
  ok("A2 厂房在工业格最优成效优于居住区格；水域格禁止建设",
    !A.err && (A.pInd < 0 || A.pRes < 0 || A.pInd > A.pRes) && (!A.hasWater || A.waterWhy.length > 0), A);

  /* B. 建设→原生竣工→差额多退少补与月结幂等 */
  const B = await page.eval(`(function(){try{
    var u=hxFacMyUnit(), FG=HX.facGrid, best=FG.evalAt(u,'school',0,null);
    var plan=hxCityPlan(u), bestI=-1, worstI=-1, bM=-1, wM=99;
    plan.cells.forEach(function(c){
      if(c.z==='水')return;
      var e=FG.evalAt(u,'school',c.i,null);
      if(e.mul>bM){bM=e.mul;bestI=c.i;}
    });
    var bc=plan.cells[bestI];
    plan.cells.forEach(function(c){
      if(c.z==='水')return;
      var d=Math.abs(c.x-bc.x)+Math.abs(c.y-bc.y); if(d<4)return;
      var e=FG.evalAt(u,'school',c.i,null);
      if(e.mul<wM){wM=e.mul;worstI=c.i;}
    });
    if(worstI<0)worstI=bestI===0?1:0;
    var row=selfJurisRow(); row.ledger.revenue=500000; row.ledger.queueSpend=0;
    var rGood=FG.buildAt('school',bestI), qAfterGood=row.ledger.queueSpend;
    var dupWhy=FG.buildWhyAt(G,u,'school',bestI,'new',null);
    G.local.livelihood=40;
    var fg1=G.hxFac.list.filter(function(f){return f.id===rGood.id;})[0];
    fg1.left=1; hxFacTick();
    var stAfterTick=fg1.st, preSettleMul=fg1.fgMul;
    var t1=FG.tickMonth(G,true);
    var livGood=Math.round((G.local.livelihood-40)*100)/100, mGood=fg1.fgMul;
    var livAfterFirst=G.local.livelihood;
    var t2=FG.tickMonth(G,true);
    var livAfterSecond=G.local.livelihood;

    var rBad=FG.buildAt('school',worstI);
    var fg2=G.hxFac.list.filter(function(f){return f.id===rBad.id;})[0];
    fg2.left=1; hxFacTick();
    G.local.livelihood=40;
    var t3=FG.tickMonth(G,true);
    var livBad=Math.round((G.local.livelihood-40)*100)/100, mBad=fg2.fgMul;
    return {rGood:rGood, rBad:rBad, qAfterGood:qAfterGood, dupWhy:dupWhy, stAfterTick:stAfterTick,
      preSettleMul:preSettleMul, t1:t1, t2:t2, t3:t3, livGood:livGood, livBad:livBad,
      mGood:mGood, mBad:mBad, livAfterFirst:livAfterFirst, livAfterSecond:livAfterSecond,
      idGood:rGood.id, idBad:rBad.id, bestI:bestI, worstI:worstI};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 落格开工扣本级 35% 额度 queueSpend，同一格重复落子被拒",
    !B.err && B.rGood.ok && B.qAfterGood === 9000 && B.dupWhy.length > 0, B);
  ok("B2 原生 hxFacTick 竣工先结基准账，facGrid 月结按落位补差且同月二次结算幂等",
    !B.err && B.stAfterTick === 'done' && B.preSettleMul === undefined && B.t1.settledN >= 1 && B.t2.settledN === 0 && B.livAfterFirst === B.livAfterSecond, B);
  ok("B3 好位置学校实际民生收益显著高于差位置学校，fgMul 与 evalAt 同源",
    !B.err && B.rBad.ok && B.mGood > B.mBad + 0.15 && B.livGood > B.livBad, B);

  /* C. 群体脉冲联动与 JSON 序列化安全 */
  const C = await page.eval(`(function(){try{
    var u=hxFacMyUnit(), fG=G.hxFac.list.filter(function(f){return f.id==='${B.idGood}';})[0], fB=G.hxFac.list.filter(function(f){return f.id==='${B.idBad}';})[0];
    HX.facGrid.tickMonth(G,true);
    var im=HX.intGroups.ensure(G).impulses.filter(function(x){return x.fgKey;});
    var gIds=im.filter(function(x){return x.fgKey.indexOf(fG.id+'|')===0;});
    var bIds=im.filter(function(x){return x.fgKey.indexOf(fB.id+'|')===0;});
    var cmp=null;
    gIds.forEach(function(a){bIds.forEach(function(b){if(a.gid===b.gid&&!cmp)cmp={gid:a.gid,a:a.amt,b:b.amt};});});
    var comp=HX.intGroups.compute(G);
    var ser=JSON.stringify(G).length>1000;
    return {impN:im.length, hasLeft:gIds.every(function(x){return x.left===2;}), cmp:cmp, compN:comp.length, ser:ser};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 在役设施按月写入 intGroups 群体脉冲（先清后写不堆积），好学校惠及群体反馈优于差学校，G 可正常序列化",
    !C.err && C.impN > 0 && C.hasLeft && C.ser && C.compN === 8 && (!C.cmp || C.cmp.a > C.cmp.b), C);

  /* D. 邻域变化重估（学校旁落厂房）与迁建闭环 */
  const D = await page.eval(`(function(){try{
    var u=hxFacMyUnit(), FG=HX.facGrid, row=selfJurisRow();
    row.ledger.revenue=800000; row.ledger.queueSpend=0; G.energy=95;
    var fG=G.hxFac.list.filter(function(x){return x.id==='${B.idGood}';})[0];
    var plan=hxCityPlan(u), sc=plan.cells[fG.cell];
    var adjI=-1, adjBestM=-1;
    plan.cells.forEach(function(c){
      var d=Math.abs(c.x-sc.x)+Math.abs(c.y-sc.y);
      if(d!==1||c.z==='水')return;
      var occ=G.hxFac.list.some(function(o){return hxFacSame(o.u,u)&&o.cell===c.i;});
      if(occ)return;
      var m=FG.evalAt(u,'plant',c.i,null).mul;
      if(m>adjBestM){adjBestM=m;adjI=c.i;}
    });
    var mBeforePlant=fG.fgMul, bP=null, adjRes=null, mAfterPlant=null, pMul=0;
    if(adjI>=0){
      bP=FG.buildAt('plant',adjI);
      if(bP.ok){
        var fp=G.hxFac.list.filter(function(x){return x.id===bP.id;})[0];
        fp.left=1; hxFacTick();
        adjRes=FG.tickMonth(G,true);
        mAfterPlant=fG.fgMul;
        pMul=fp.fgMul;
      }
    }
    /* 迁建到当前 evalAt 最优的空格 */
    var farI=-1, farM=-1;
    plan.cells.forEach(function(c){
      if(c.z==='水'||c.i===fG.cell)return;
      var occ=G.hxFac.list.some(function(o){return o.id!==fG.id&&hxFacSame(o.u,u)&&o.cell===c.i;});
      if(occ)return;
      var m=FG.evalAt(u,'school',c.i,fG.id).mul;
      if(m>farM){farM=m;farI=c.i;}
    });
    G.energy=95; row.ledger.queueSpend=0;
    var eBefore=G.energy, qBefore=row.ledger.queueSpend, rc=FG.reloCost(fG);
    var rRelo=FG.relocate(fG.id,farI);
    var qAfter=row.ledger.queueSpend, eAfter=G.energy, n1=(G.hxFac.fgRelo||{}).n, mulAfterRelo=fG.fgMul, cellAfterRelo=fG.cell;
    /* 第二次迁建到另一个空格，第三次触发年上限 */
    var far2=-1;
    plan.cells.forEach(function(c){
      if(far2>=0||c.z==='水'||c.i===fG.cell)return;
      var occ=G.hxFac.list.some(function(o){return o.id!==fG.id&&hxFacSame(o.u,u)&&o.cell===c.i;});
      if(!occ)far2=c.i;
    });
    var rRelo2=FG.relocate(fG.id,far2);
    var n2=(G.hxFac.fgRelo||{}).n;
    var w3=FG.reloWhy(fG.id, farI);
    return {adjI:adjI, bOk:bP&&bP.ok, adjRes:adjRes, mBeforePlant:mBeforePlant, mAfterPlant:mAfterPlant, pMul:pMul,
      farI:farI, farM:farM, rRelo:rRelo, dEnergy:eBefore-eAfter, dQ:qAfter-qBefore, rc:rc, n1:n1, mulAfterRelo:mulAfterRelo,
      rRelo2:rRelo2, n2:n2, w3:w3};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 学校紧邻格新建厂房竣工后触发邻域重估：学校成效倍率下降并与新 evalAt 一致",
    !D.err && D.adjI >= 0 && D.bOk && D.adjRes && D.adjRes.adjN >= 1 && D.mAfterPlant < D.mBeforePlant && D.pMul > 0, D);
  ok("D2 竣工迁建扣 35% 额度补偿金与精力 8、搬离厂房后成效回升，年度最多迁建 2 处",
    !D.err && D.rRelo.ok && D.dEnergy === 8 && D.dQ === D.rc && D.n1 === 1 && D.mulAfterRelo > D.mAfterPlant && D.rRelo2.ok && D.n2 === 2 && D.w3.length > 0, D);

  /* E. 真实地图屏 + 覆盖层 SVG 与按钮点击端到端 + 截图 */
  await page.eval(`(function(){
    var u=hxFacMyUnit();
    G.mapSel={k:u.k,d:2,city:u.city,county:u.county,town:null,village:null};
    G.screen='map';
    HX.facGrid.cancelRelo();
    HX.facGrid.pickType('market');
    render();
    var old=document.getElementById('fgHost'); if(old)old.parentNode.removeChild(old);
    var host=document.createElement('div'); host.id='fgHost';
    host.style.cssText='position:fixed;left:0;top:0;width:100%;max-width:920px;height:100%;z-index:99998;background:#FBF9F4;overflow-y:auto;padding:14px 18px;box-sizing:border-box';
    host.innerHTML='<div class="sec-t">地图 · 设施面板（落格选址实测）</div>'+facPanelHtml({k:u.k,city:u.city,county:u.county,town:u.town});
    document.body.appendChild(host);
    window.__fgInMapScreen=document.body.innerHTML.indexOf('设施落格布局')>=0;
  })()`);
  const E1 = await page.eval(`(function(){try{
    var u=hxFacMyUnit(), host=document.getElementById('fgHost');
    var gs=host.querySelectorAll('svg[aria-label="设施落格图"] g');
    var plan=hxCityPlan(u), clickCell=-1;
    for(var i=0;i<plan.cells.length;i++){
      var c=plan.cells[i]; if(c.z==='水')continue;
      var occ=G.hxFac.list.some(function(o){return hxFacSame(o.u,u)&&o.cell===i;});
      if(!occ){clickCell=i;break;}
    }
    var gi=-1; gs.forEach?0:0;
    for(var k=0;k<gs.length;k++){
      var g0=gs[k], m=(g0.getAttribute('onclick')||'').match(/pickCell\\((\\d+)\\)/);
      if(m&&parseInt(m[1],10)===clickCell){gi=k;gs[k].dispatchEvent(new MouseEvent('click',{bubbles:true}));break;}
    }
    var stAfterClick=(G.facGridUi||{}).cell;
    HX.facGrid.pickType('market'); HX.facGrid.pickCell(clickCell);
    var btns=Array.prototype.slice.call(document.querySelectorAll('#fgHost button'));
    var bBuild=btns.filter(function(b){return b.textContent.indexOf('就在这一格开工')===0&&!b.disabled;})[0];
    var nBefore=G.hxFac.list.length, builtOk=false;
    if(bBuild){bBuild.click(); var nf=G.hxFac.list.filter(function(f){return f.t==='market'&&f.cell===clickCell&&hxFacSame(f.u,u);})[0]; builtOk=!!nf;}
    var hasReloBtn=Array.prototype.slice.call(document.querySelectorAll('#fgHost button')).some(function(b){return b.textContent==='调整选址';});
    return {gCount:gs.length, clickCell:clickCell, stAfterClick:stAfterClick, bFound:!!bBuild, builtOk:builtOk,
      nGain:G.hxFac.list.length-nBefore, inMapScreen:!!window.__fgInMapScreen, hasReloBtn:hasReloBtn};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,300)};}})()`);
  ok("E1 真实地图屏渲染「设施落格布局」，点击 SVG 地块与开工按钮真实落子并进入迁址模式",
    !E1.err && E1.gCount >= 16 && E1.stAfterClick === E1.clickCell && E1.bFound && E1.builtOk && E1.nGain === 1 && E1.inMapScreen && E1.hasReloBtn, E1);
  await page.shot("_dev/shots/facgrid-desktop.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){
    var u=hxFacMyUnit(), host=document.getElementById('fgHost');
    host.style.maxWidth='100%'; host.style.padding='10px 8px';
    host.innerHTML='<div class="sec-t">设施落格布局</div>'+facPanelHtml({k:u.k,city:u.city,county:u.county,town:u.town});
  })()`);
  await new Promise((r) => setTimeout(r, 120));
  await page.shot("_dev/shots/facgrid-390.png");
  const E2 = await page.eval(`(function(){
    var docW=document.documentElement.scrollWidth, host=document.getElementById('fgHost');
    var svg=host.querySelector('svg'); var r=svg?svg.getBoundingClientRect():{width:0,right:0};
    var okBtns=Array.prototype.slice.call(host.querySelectorAll('button')).filter(function(b){return !b.closest('.rank-tbl');}).every(function(b){return b.getBoundingClientRect().right<=391;});
    return {docW:docW, svgRight:Math.round(r.right), okBtns:okBtns};
  })()`);
  ok("E2 390 窄屏落格面板无横向溢出，网格与按钮均在屏内", E2.docW <= 391 && E2.svgRight <= 391 && E2.okBtns, E2);

  /* F. 存读档与版本公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && HX.facGrid && G.hxFac && G.hxFac.list.length>=3");
  const F = await page.eval(`(function(){try{
    var fG=G.hxFac.list.filter(function(x){return x.id==='${B.idGood}';})[0];
    var mk=G.hxFac.list.filter(function(x){return x.t==='market'&&x.fgPlaced;})[0];
    var p=(PATCHNOTES||[]).filter(function(x){return x.v==='0.93.36';})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {hasCell:fG?typeof fG.cell==='number':false, mul:fG?fG.fgMul:null, hasMk:!!mk, ui:!!G.facGridUi,
      ver:GAME_VERSION, pName:p.name, pKind:(p.groups&&p.groups[0]&&p.groups[0].kind), bad:bad, errs:window.__fgErrs||[]};
  }catch(e){return {err:String(e)};}})()`);
  ok("F1 存读档保留落格位置、成效倍率与界面状态，0.93.36「落格」公告合规且无脚本异常",
    !F.err && F.hasCell && F.mul > 0 && F.hasMk && F.ui && /^\d+\.\d+\.\d+$/.test(F.ver) && F.pName === '落格' && F.pKind === 'new' && F.bad.length === 0 && F.errs.length === 0, F);

  console.log(`SUMMARY facGrid ${pass}/${pass + fail}`);
  return { pass, fail };
}
