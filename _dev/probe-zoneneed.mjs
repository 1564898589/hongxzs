// 0.93.22 分区级环境与居民需求（31.4-9）：六片区四项需求分与最短板、退工还绿与疏堵微循环的权限/额度/
// 本级财政列支、到任基准的月度反馈（零漂移、方向、步长、诉求提示节流）、家庭住进片区、辖区面板与 390、
// 存读档往返与旧档缺栏、版本公告与架空红线
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1100)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.zoneNeed && HX.hh && HX.transport && HX.transport.congestionOf && typeof hxFacMyUnit==='function' && typeof manualSave==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 模型：六片区顺序、四项分区间、权重归一、最短板取最小项、综合分=加权、逐格数对上用地计划、纯函数不改档 */
  const A = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), r=ZN.compute(mu); if(!r) return {err:"compute 返回空"};
    ZN.ensure(G); var snap=JSON.stringify(G.hxCity)+"|"+JSON.stringify(G.hxZone);
    var r2=ZN.compute(mu), r3=ZN.compute(mu), pure=snap===JSON.stringify(G.hxCity)+"|"+JSON.stringify(G.hxZone);
    var GN={air:"环境健康",commute:"通勤通达",service:"公共服务",house:"居住就业"}, K=["air","commute","service","house"];
    var inR=true,wOk=true,gapOk=true,satOk=true,nSum=0,ws=0;
    r.zones.forEach(function(z){ nSum+=z.n; ws+=z.wgt; var tw=0; for(var k in z.w) tw+=z.w[k]; if(Math.abs(tw-1)>1e-9) wOk=false;
      K.forEach(function(k){ if(!(z[k]>=5&&z[k]<=98)) inR=false; });
      if(!z.active) return;
      var mn=Math.min(z.air,z.commute,z.service,z.house), gk=K.filter(function(k){return z[k]===mn;})[0];
      if(z.gapVal!==mn||z.gapName!==GN[gk]) gapOk=false;
      var sat=z.air*z.w.air+z.commute*z.w.commute+z.service*z.w.service+z.house*z.w.house;
      if(Math.abs(Math.round(sat*100)/100-z.sat)>0.011) satOk=false; });
    return {det:JSON.stringify(r)===JSON.stringify(r2)&&JSON.stringify(r2)===JSON.stringify(r3), pure:pure, inR:inR, wOk:wOk, gapOk:gapOk, satOk:satOk,
      order:r.zones.map(function(z){return z.z;}).join(""), nSum:nSum, total:r.totalCells, built:r.builtCells, planBuilt:hxCityPlan(mu).built, ws:ws, lvl:r.lvl, tier:ROLES[G.rank].tier,
      active:r.zones.filter(function(z){return z.active;}).map(function(z){return z.z+"("+z.n+"/"+z.builtN+")";}),
      sat:r.totalSat, air:r.airAvg, livMix:r.livMix, livCalc:r.svcAvg*0.45+r.houseAvg*0.30+r.commuteAvg*0.25, base:ZN.SAT_BASE,
      cm:r.commuteAvg, sv:r.svcAvg, ho:r.houseAvg, cong:r.ctx.congIdx, load:r.loadN, worst:r.worstZone+"/"+r.worstGapName+"("+r.minBuiltSat+")",
      zs:r.zones.map(function(z){return z.z+":"+z.air+"/"+z.commute+"/"+z.service+"/"+z.house+"="+z.sat;})};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 六片区按 居/商/工/公/农/水 顺序，逐格数合计 = 用地计划格数、建成数 = 计划建成数，片区权重归一，结果确定且不改档",
    !A.err && A.det && A.pure && A.order === "居商工公农水" && A.nSum === A.total && A.built === A.planBuilt && Math.abs(A.ws - 1) < 0.01 && A.active.length >= 4, A);
  ok("A2 四项需求分都在 5~98，片区权重各行合计为 1，最短板取四项最小项，综合分 = 四项加权",
    !A.err && A.inR && A.wOk && A.gapOk && A.satOk, A);
  ok("A3 结果带民生混合分（服务×0.45+居住×0.30+通勤×0.25）与常态综合分常量 60（家庭迁移吸引力用）",
    !A.err && Math.abs(A.livMix - A.livCalc) < 0.011 && A.base === 60, A);

  /* B. 退工还绿：乡镇属地开局无建成工业格（门控）→ 换到省级属地测成功路径：用地覆盖生效、本级财政列支、工业阵痛、年额 2 格、35% 上限 */
  const B = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), row0=selfJurisRow(), q00=row0.ledger?row0.ledger.queueSpend:0;
    var out={tier:ROLES[G.rank].tier, mu:mu.town||mu.county||"", e1:ZN.greenWhy(G,mu,"居"),
      e2:ZN.greenWhy(G,{k:MAP_REGIONS.filter(function(p){return p.k!==mu.k;})[0].k,city:null,county:null,town:null},"工")};
    var rT=ZN.compute(mu), zT=rT.zones.filter(function(z){return z.z==="工";})[0];
    out.townIb=zT?zT.builtN:null; out.e3=ZN.greenWhy(G,mu,"工"); var gT=ZN.greenWith(G,mu,"工"); out.townOk=gT.ok; out.townErr=gT.err;
    out.noSpend=((selfJurisRow().ledger||{}).queueSpend||0)===q00;
    var rank0=G.rank, origMy=window.hxFacMyUnit;
    try{
      /* 玩家开局这个镇没有建成工业格：在本省找一个有的镇，临时让「取玩家属地」返回它来测成功路径，测完还原。
         （不改 WORLD：游戏对自己所在的镇和别的镇取经济数据的来源不同，换了属地计划就变了） */
      var hit=null, ibOf=function(u){ var r=ZN.compute(u), z=r.zones.filter(function(x){return x.z==="工";})[0]; return z?z.builtN:0; };
      function scan(k,minN){ (citiesOfProvince(k)||[]).forEach(function(c){ if(hit)return; var cu={k:k,city:c.n,county:null,town:null}; if(ibOf(cu)>=minN){hit={u:cu,kind:"city"};return;}
        (countiesOfCity(k,c.n)||[]).forEach(function(ct){ if(hit)return; var ku={k:k,city:c.n,county:ct.n,town:null}; if(ibOf(ku)>=minN){hit={u:ku,kind:"county"};return;}
          (townsOfCounty(k,c.n,ct.n)||[]).forEach(function(t){ if(hit)return; var tu={k:k,city:c.n,county:ct.n,town:t.n}; if(ibOf(tu)>=minN) hit={u:tu,kind:"town"}; }); }); }); }
      function find(minN){ hit=null; scan(mu.k,minN); if(!hit) MAP_REGIONS.forEach(function(p){ if(!hit&&p.k!==mu.k) scan(p.k,minN); }); }
      find(3); if(!hit) find(2); if(!hit) find(1);
      out.hit=hit?JSON.stringify(hit.u):null; out.hitKind=hit?hit.kind+"×"+ibOf(hit.u):null; out.rankTier=ROLES[G.rank].tier;
      if(hit) window.hxFacMyUnit=function(){ return hit.u; };
      var pu=hxFacMyUnit(), p0=hxCityPlan(pu), r0=ZN.compute(pu), z0=r0.zones.filter(function(z){return z.z==="工";})[0];
      out.ib0=z0.builtN;
      var row=selfJurisRow(); if(!row.ledger) row.ledger={};
      var rev0=row.ledger.revenue; row.ledger.revenue=Math.max(rev0||0, 80000);
      var q0=row.ledger.queueSpend||0, eco0=G.local.economy;
      /* 35% 上限要在还有格子、还有年额时测：把追加支出占满年收入再问一次 */
      out.cap=ZN.greenWhy(G,pu,"工"); var qs0=row.ledger.queueSpend; row.ledger.queueSpend=Math.max(qs0, Math.round(row.ledger.revenue)); out.capFull=ZN.greenWhy(G,pu,"工"); row.ledger.queueSpend=qs0;
      if(!row.ledger) row.ledger={};
      var q0=row.ledger.queueSpend||0, eco0=G.local.economy;
      var g1=ZN.greenWith(G,pu,"工");
      var p1=hxCityPlan(pu), r1=ZN.compute(pu), z1=r1.zones.filter(function(z){return z.z==="工";})[0], C=hxCityEnsure(), key=p0.key, yk=key+"|"+absYear();
      var nong=function(r){ return r.zones.filter(function(z){return z.z==="农";})[0].n; };
      out.g={ok1:g1.ok, err1:g1.err, cost:g1.cost, left:g1.left, built0:p0.built, built1:p1.built, ib1:z1.builtN, air0:z0.air, air1:z1.air, ind0:z0.indNear, ind1:z1.indNear,
        nong0:nong(r0), nong1:nong(r1), cell:g1.cell, cz:p1.cells[g1.cell]?p1.cells[g1.cell].z:null, cb:p1.cells[g1.cell]?p1.cells[g1.cell].built:null,
        land:C.land[key]?C.land[key][g1.cell]:null, log:(C.landLog[key]||[]).length, y:(C.landY[yk]||0), q0:q0, q1:row.ledger.queueSpend, eco0:eco0, eco1:G.local.economy,
        logs:G.log[0]?((G.log[0].cls||"")+":"+G.log[0].text.slice(0,24)):"", ratio0:p0.builtRatio, ratio1:p1.builtRatio, area0:p0.area, area1:p1.area, rev:row.ledger.revenue};
      if(g1.ok){
        var g2=ZN.greenWith(G,pu,"工"), g3=ZN.greenWith(G,pu,"工");
        out.g.ok2=g2.ok; out.g.left2=g2.left; out.g.ok3=g3.ok; out.g.err3=g3.err; out.g.y3=C.landY[yk]||0; out.g.built2=hxCityPlan(pu).built;
        G.year++; out.g.leftNewYear=ZN.greenLeft(G,p1); G.year--;
      }
      row.ledger.revenue=rev0;
    } finally { G.rank=rank0; window.hxFacMyUnit=origMy; }
    out.back=hxFacMyUnit().town||""; out.homeOk=out.back===mu.town;
    return out;
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 退工还绿门控：非工业片区不批、别人辖区的片区不批、乡镇属地没有建成工业格时明说「无格可退」且不花一分钱",
    !B.err && /工业片区/.test(B.e1) && /任职辖区/.test(B.e2) && (B.townIb === 0 ? (/没有已建成/.test(B.e3) && !B.townOk && B.noSpend) : B.townOk === true), B);
  ok("B2 有建成工业格的镇里退工还绿 1 格：用地计划里该格变生态农地且不再建成、建成数减 1、建成率与面积随之降；本级账本列支概算；工业受 0.5 阵痛；工业片区邻近度下降、环境健康上升；记日志",
    !B.err && B.g && B.ib0 > 0 && B.g.ok1 && B.g.built1 === B.g.built0 - 1 && B.g.ib1 === B.ib0 - 1 && B.g.nong1 === B.g.nong0 + 1 && B.g.cz === "农" && B.g.cb === false && B.g.land === "农"
    && B.g.log === 1 && B.g.y === 1 && B.g.q1 >= B.g.q0 + B.g.cost && Math.abs((B.g.eco0 - B.g.eco1) - 0.5) <= 0.011 && B.g.air1 > B.g.air0 && B.g.ind1 < B.g.ind0 && B.g.left === 1
    && B.g.ratio1 < B.g.ratio0 && B.g.area1 < B.g.area0 && /good:退工还绿/.test(B.g.logs), B);
  ok("B3 退工还绿额度：有格子有钱时批；追加支出占满年收入后拒（35% 上限）；同年第 3 格拒（已达 2 格上限，须真有第 3 格可退才算测到）；跨年额度恢复",
    !B.err && B.hitKind && parseInt(B.hitKind.split("×")[1], 10) >= 3 && B.cap === "" && /35%/.test(B.capFull) && B.g && B.g.ok1 && B.g.ok2 && B.g.left2 === 0 && !B.g.ok3 && /上限/.test(B.g.err3) && B.g.y3 === 2 && B.g.built2 === B.g.built0 - 2 && B.g.leftNewYear === 2 && B.homeOk, B);

  /* C. 疏堵微循环（乡镇属地）：门控、并发上限、列支、同月不重复结、5 个月完工、通勤抬升、到任基准下首次漂移为零、完工后正向反馈 */
  const C = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), r0=ZN.compute(mu), key=hxCityPlan(mu).key, row=selfJurisRow(), q0=row.ledger.queueSpend||0, l0={e:G.local.environment,l:G.local.livelihood,p:G.local.petition};
    var zw=function(r,z){ return r.zones.filter(function(x){return x.z===z;})[0]; };
    function tick(){ G.month=(G.month%12)+1; if(G.month===1)G.year++; return ZN.tickMonth(G); }
    var out0=ZN.ensure(G); var noAnchor=out0.anchor[key]===undefined;
    var bad=ZN.roadWhy(G,mu,"X");
    var a=ZN.roadWith(G,mu,"居"), dup=ZN.roadWith(G,mu,"居"), b=ZN.roadWith(G,mu,"商"), c=ZN.roadWith(G,mu,"公");
    var Cc=hxCityEnsure();
    var out={noAnchor:noAnchor, bad:bad, okA:a.ok, errA:a.err, okB:b.ok, errB:b.err, dupOk:dup.ok, dupErr:dup.err, cOk:c.ok, cErr:c.err, ca:a.cost, cb:b.cost,
      q:row.ledger.queueSpend-q0, ing:Cc.works.filter(function(w){return w.st==="ing";}).length, leftA:a.item?a.item.left:null, mo:a.item?a.item.mo:null, ca:a.item?a.item.cost:null, cb:b.item?b.item.cost:null};
    var t1=tick(); out.d1=t1.drift; out.again=!!ZN.tickMonth(G).skipped; out.leftAfterSame=Cc.works.filter(function(w){return w.st==="ing";}).map(function(w){return w.left;}).join(",");
    var A=ZN.ensure(G).anchor[key]; out.anchor=A?{env:A.env,liv:A.liv,sat:A.sat,lEnv:A.lEnv,lLiv:A.lLiv,lPet:A.lPet,ym:A.ym}:null; out.lAtAnchor={e:l0.e,l:l0.l,p:l0.p}; out.sat0=r0.totalSat;
    var t; for(var i=0;i<3;i++) t=tick(); out.dMid=t.drift; out.leftAfter4=Cc.works.filter(function(w){return w.st==="ing";}).map(function(w){return w.left;}).join(",");
    t=tick(); out.done5=t?t.doneWorks:null; out.d5=t?t.drift:null;
    var r5=ZN.compute(mu);
    out.d={}; r5.zones.forEach(function(z){ var b=zw(r0,z.z); out.d[z.z]=z.active?Math.round((z.commute-b.commute)*100)/100:(b.commute===z.commute?0:"inactive-changed"); });
    out.act=r5.zones.filter(function(z){return z.active;}).map(function(z){return z.z;}).join("");
    out.rf=JSON.stringify(Cc.roadFix[key]||null); out.l1={e:G.local.environment,l:G.local.livelihood,p:G.local.petition}; out.l0=l0; out.sat5=r5.totalSat; out.ingLeft=Cc.works.filter(function(w){return w.st==="ing";}).length;
    out.warn=G.log.filter(function(x){return /民生诉求/.test(x.text);}).length;
    return out;
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 疏堵微循环门控与列支：未知片区拒、同片区重复开工拒、同时在建最多 2 处、概算进本级账本",
    !C.err && /未知片区/.test(C.bad) && C.okA && !C.dupOk && /施工/.test(C.dupErr) && C.okB && !C.cOk && /最多/.test(C.cErr) && C.q >= C.ca + C.cb && C.ing === 2 && C.leftA === 5 && C.mo === 5, C);
  ok("C2 施工 5 个月完工：同月重复调用不再结（不重复扣工期）、第 4 个月仍在建、第 5 个月竣工记完工数；本片区通勤 +4.3、同为完工片区的 +4.3、其余片区 +1.6",
    !C.err && C.again && C.leftAfterSame === "4,4" && C.leftAfter4 === "1,1" && C.done5 === 2 && C.ingLeft === 0 && C.rf === '{"居":1,"商":1}'
    && C.act.indexOf("居") >= 0 && C.act.indexOf("商") >= 0 && Math.abs(C.d["居"] - 4.3) <= 0.03 && Math.abs(C.d["商"] - 4.3) <= 0.03
    && ["居", "商", "工", "公", "农", "水"].every(function (z) { return C.act.indexOf(z) < 0 ? C.d[z] === 0 : (z === "居" || z === "商") || Math.abs(C.d[z] - 1.6) <= 0.03; }), C);
  ok("C3 到任基准：第一次月结记下当时片区得分与本级维度，片区没变时三项漂移全为 0",
    !C.err && C.noAnchor && C.anchor && C.anchor.ym > 0 && Math.abs(C.anchor.lEnv - C.lAtAnchor.e) < 1e-9 && Math.abs(C.anchor.lLiv - C.lAtAnchor.l) < 1e-9 && Math.abs(C.anchor.lPet - C.lAtAnchor.p) < 1e-9
    && C.d1 && C.d1.environment === 0 && C.d1.livelihood === 0 && C.d1.petition === 0 && C.dMid && C.dMid.environment === 0 && C.dMid.petition === 0, C);
  ok("C4 完工后反馈：片区综合比基准高 → 信访往下落、民生福祉沾通勤的光小幅上走、环境不受影响（修路不改环境），单月步长不超过 0.5",
    !C.err && C.sat5 > C.anchor.sat && C.d5 && C.d5.environment === 0 && C.d5.livelihood > 0 && C.d5.petition < 0 && Math.abs(C.d5.livelihood) <= 0.5 && Math.abs(C.d5.petition) <= 0.5
    && Math.abs(C.l1.e - C.l0.e) <= 0.5 + 0.011 && Math.abs(C.l1.p - C.l0.p) <= 0.5 + 0.011, C);

  /* D. 环境与民生被压垮：最薄弱建成片区跌破 40 → 出一次 warn 民生诉求，之后不刷屏；片区比基准差 → 环境目标下调、信访上调；恢复后往回走 */
  const D = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), prow=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===regionName(mu.k);})[0];
    var oE=prow.dims.environment, oL=prow.dims.livelihood;
    function tick(){ G.month=(G.month%12)+1; if(G.month===1)G.year++; return ZN.tickMonth(G); }
    var cnt=function(){ return G.log.filter(function(x){return /民生诉求/.test(x.text);}).length; };
    var Z=ZN.ensure(G); Z.warnYm=-99;
    var n0=cnt(); prow.dims.environment=4; prow.dims.livelihood=20;
    var r=ZN.compute(mu), minSat=r.minBuiltSat;
    var t1=tick(), n1=cnt(), w=G.log.filter(function(x){return /民生诉求/.test(x.text);})[0];
    var lA={e:G.local.environment,p:G.local.petition};
    for(var i=0;i<3;i++) tick(); var n4=cnt();
    prow.dims.environment=oE; prow.dims.livelihood=oL;
    var t5=tick();
    return {minSat:minSat, n0:n0, n1:n1, n4:n4, txt:w?w.text.slice(0,60):"", cls:w?w.cls:"", d1:t1.drift, last:Z.last&&Z.last.worstZone+"/"+Z.last.worstGapName, hist:(Z.hist[r.key]||[]).length,
      restored:HX.zoneNeed.compute(mu).minBuiltSat, back:t5.drift, jumped:Math.abs(G.local.petition-lA.p)};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D1 环境与民生压垮：最薄弱建成片区跌破 40，出一条 warn 级民生诉求并点出片区与短板，之后 3 个月不再重复",
    !D.err && D.minSat < 40 && D.n1 === D.n0 + 1 && D.n4 === D.n1 && D.cls === "warn" && /民生诉求/.test(D.txt) && D.last.indexOf("null") < 0 && D.hist >= 1, D);
  ok("D2 方向：片区比基准差时生态环境被往下压（步长不超 0.5）、信访被往上抬；环境民生恢复后片区短板分回去，漂移掉头",
    !D.err && D.d1 && D.d1.environment < 0 && D.d1.petition > 0 && D.d1.environment >= -0.5 && D.d1.petition <= 0.5 && D.restored > D.minSat && D.back && D.back.environment > 0 && D.back.petition < 0, D);

  /* E. 家庭住进片区：按阶层落片区、开局即有片区分、年度结算按两成并入满意度、卡片两栏 */
  const E = await page.eval(`(function(){try{
    var map={"工薪":"居","个体":"商","事业":"公","退休":"居","灵活":"工"}, H=HX.hh.ensure(G), bad=0, noSat=0, total=0, zones={};
    Object.keys(H.prov).forEach(function(n){ H.prov[n].samples.forEach(function(h){ total++; if(map[h.tier]!==h.zone) bad++; if(h.zoneSat===undefined) noSat++; zones[h.zone]=(zones[h.zone]||0)+1; }); });
    H.lastYear=0;
    var s0=H.prov[Object.keys(H.prov)[0]].samples, satOk=true, noZoneSat=0, blended=0;
    HX.hh.yearTick(G,[]);
    s0.forEach(function(h){ if(h.zoneSat===null||h.zoneSat===undefined){ noZoneSat++; if(h.sat!==h.baseSat) satOk=false; }
      else { var exp=Math.round(Math.min(98,Math.max(5,h.baseSat*0.8+h.zoneSat*0.2))); if(Math.abs(h.sat-exp)>0.51||h.zoneGap===undefined) satOk=false; blended++; } });
    var sh=HX.hh.screenHtml()||"";
    return {bad:bad, noSat:noSat, total:total, zones:zones, satOk:satOk, blended:blended,
      card:(sh.indexOf("居住片区")>=0&&sh.indexOf("片区最短板")>=0), sats:s0.map(function(h){return h.tier+"/"+h.zone+":"+h.baseSat+"→"+h.sat;}).join(" ")};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("E1 每省 6 户按阶层住进 居/商/公/工 片区，开局就有片区分与最短板，家庭屏卡片出「居住片区 / 片区最短板」两栏",
    !E.err && E.bad === 0 && E.noSat === 0 && E.total >= 192 && E.card && E.blended >= 4, E);
  ok("E2 年度结算：片区满意度按两成并入家庭满意度（这一省至少 4 户住在本省有的片区里）",
    !E.err && E.satOk && Object.keys(E.zones).every(function(z){return ["居","商","公","工"].indexOf(z)>=0;}) && E.blended >= 4, E);

  /* F. 面板：六行齐全、治理钥匙单独一行、别人辖区只看不动、地图屏按玩家属地实渲染、取消不花钱、点按钮开工并重渲染 */
  const F = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), s={k:mu.k,city:mu.city,county:mu.county,town:mu.town,d:4};
    var r=ZN.compute(mu), active=r.zones.filter(function(z){return z.active;}).length, hasInd=r.zones.some(function(z){return z.z==="工"&&z.builtN>0;});
    var h=ZN.panelHtml(s)||"";
    var need=["分区环境与居民需求","居住区","商业区","工业区","公共服务区","农田与近郊","水域与绿地","疏堵微循环","到任基准","本月片区修正","信访压力","治理："];
    var miss=need.filter(function(x){return h.indexOf(x)<0;}), rows=(h.match(/class="zn-row"/g)||[]).length, green=(h.match(/data-act="green"/g)||[]).length, road=(h.match(/data-act="road"/g)||[]).length;
    var ok0=MAP_REGIONS.filter(function(p){return p.k!==mu.k;})[0].k, ho=ZN.panelHtml({k:ok0,city:null,county:null,town:null,d:1})||"";
    var other={noBtn:ho.indexOf("zn-act")<0, hint:ho.indexOf("非你任职辖区")>=0};
    var cnty=ZN.panelHtml({k:mu.k,city:mu.city,county:mu.county,town:null,d:3})||"";
    var up={noBtn:cnty.indexOf("zn-act")<0, hint:cnty.indexOf("非你任职辖区")>=0};
    G.mapSel={k:mu.k,d:3,city:mu.city,county:mu.county,town:mu.town,village:null}; G.screen='map'; render();
    var live=document.body.innerText.indexOf("分区环境与居民需求")>=0, n0=document.querySelectorAll('.zn-act').length;
    var row=selfJurisRow(), q0=row.ledger.queueSpend, w0=hxCityEnsure().works.length;
    var c2=window.confirm2; window.confirm2=function(){return false;};
    var btn=document.querySelector('.zn-act[data-act="road"]');
    var rc=btn?HX.zoneNeed.roadDom(btn):null;
    var g0=HX.zoneNeed.greenDom({getAttribute:function(){return "工";}});
    window.confirm2=c2;
    var cancelOk=!!(rc&&rc.cancel)&&!!(g0&&!g0.ok)&&row.ledger.queueSpend===q0&&hxCityEnsure().works.length===w0;
    var btn2=document.querySelector('.zn-act[data-act="road"]');
    var rr=btn2?HX.zoneNeed.roadDom(btn2):null;
    var ingTxt=document.body.innerText.indexOf("在建微循环（1/2）")>=0;
    return {miss:miss, rows:rows, green:green, road:road, active:active, hasInd:hasInd, other:other, up:up, live:live, n0:n0, cancelOk:cancelOk, ok:!!(rr&&rr.ok), err:rr&&rr.err, ingTxt:ingTxt, q:row.ledger.queueSpend-q0, cost:rr&&rr.item?rr.item.cost:null, gerr:g0&&g0.err};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("F1 辖区面板「分区环境与居民需求」：六片区一行不少、四项分与最短板、到任基准与本月修正、治理钥匙单独一行（没有建成工业格时不出退工还绿）；地图屏按玩家属地实渲染",
    !F.err && F.miss.length === 0 && F.rows === 6 && F.road === F.active && F.green === (F.hasInd ? 1 : 0) && F.live && F.n0 === F.active + (F.hasInd ? 1 : 0), F);
  ok("F2 别人辖区、上一级辖区都只看不动；确认框点取消不花一分钱；点确认才开工、扣概算并重渲染面板",
    !F.err && F.other.noBtn && F.other.hint && F.up.noBtn && F.up.hint && F.cancelOk && F.ok && F.ingTxt && F.q === F.cost, F);

  await page.eval("(function(){var el=document.querySelector('.zn-act'); if(el)el.parentNode.scrollIntoView({block:'center'}); return true;})()");
  await page.shot("_dev/shots/zoneneed.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){render();var el=document.querySelector('.zn-act'); if(el)el.parentNode.scrollIntoView({block:'center'}); return true;})()");
  const M = await page.eval(`(function(){try{ var b=document.querySelector('.zn-act'), rc=b?b.getBoundingClientRect():null; return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, has:document.body.innerText.indexOf("分区环境与居民需求")>=0, bRight:rc?Math.round(rc.right):null, bLeft:rc?Math.round(rc.left):null, n:document.querySelectorAll('.zn-act').length}; }catch(e){return {err:String(e)};}})()`);
  ok("F3 390 窄屏：面板在、页面不横向溢出、治理按钮落在屏幕内不用横向滚表就能点",
    !M.err && M.has && M.sw <= M.iw + 1 && M.n >= 4 && M.bRight !== null && M.bRight <= M.iw + 1 && M.bLeft >= 0, M);
  await page.shot("_dev/shots/zoneneed-390.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  /* G. 存读档：用地覆盖/年额/流水/在建与完工数/月度快照/到任基准往返一致；旧档缺栏当场立账并能继续结；家庭账重建即带片区 */
  const Gs = await page.eval(`(function(){try{
    var mu=hxFacMyUnit(), key=hxCityPlan(mu).key, C=hxCityEnsure();
    var s0={land:JSON.stringify(C.land),works:JSON.stringify(C.works),rf:JSON.stringify(C.roadFix),y:JSON.stringify(C.landY),built:hxCityPlan(mu).built,last:G.hxZone.last&&G.hxZone.last.totalSat,hn:(G.hxZone.hist[key]||[]).length,an:JSON.stringify(G.hxZone.anchor[key]||null)};
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var C1=hxCityEnsure(), mu1=hxFacMyUnit();
    var same=JSON.stringify(C1.land)===s0.land&&JSON.stringify(C1.works)===s0.works&&JSON.stringify(C1.roadFix)===s0.rf&&JSON.stringify(C1.landY)===s0.y&&JSON.stringify(G.hxZone.anchor[key]||null)===s0.an;
    var built1=hxCityPlan(mu1).built, last1=G.hxZone.last&&G.hxZone.last.totalSat, hn1=(G.hxZone.hist[key]||[]).length;
    var defs=!!(SAVE_DEFAULTS&&SAVE_DEFAULTS.hxZone);
    delete G.hxZone; delete G.hxCity.land; delete G.hxCity.landY; delete G.hxCity.landLog; delete G.hxCity.works; delete G.hxCity.roadFix; delete G.hxCity.seq;
    var C2=hxCityEnsure(), Z2=HX.zoneNeed.ensure(G);
    var oldOk=!!C2.land&&Array.isArray(C2.works)&&typeof C2.seq==="number"&&!!Z2&&!!Z2.hist&&!!Z2.anchor&&Z2.lastYm===0;
    G.month=(G.month%12)+1; var t=HX.zoneNeed.tickMonth(G);
    var hh0=G.hh; delete G.hh; var H3=HX.hh.ensure(G), hz=0; Object.keys(H3.prov).forEach(function(n){H3.prov[n].samples.forEach(function(h){ if(h.zoneSat!==undefined) hz++; });});
    return {same:same, built0:s0.built, built1:built1, last0:s0.last, last1:last1, hn0:s0.hn, hn1:hn1, defs:defs, oldOk:oldOk, ticked:!!(t&&!t.skipped), reAnchor:!!(t&&t.anchor), hhOk:hz>=192, n:hz};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("G1 存读档往返：用地覆盖、年度格数、微循环在建与完工数、月度快照、到任基准全部保留，读回后用地计划仍按覆盖重算；SAVE_DEFAULTS 登记",
    !Gs.err && Gs.same && Gs.built1 === Gs.built0 && Math.abs(Gs.last1 - Gs.last0) < 1e-9 && Gs.hn1 === Gs.hn0 && Gs.defs, Gs);
  ok("G2 旧档缺栏：删掉这几本账后当场立空账、月结照常并重新记到任基准；家庭账重建时每户自带片区与片区分",
    !Gs.err && Gs.oldOk && Gs.ticked && Gs.reAnchor && Gs.hhOk, Gs);

  /* H. 版本公告与架空红线；J. 全省年度结算的性能 */
  const H = await page.eval(`(function(){try{
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.22";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    var t0=performance.now(), n=0; MAP_REGIONS.forEach(function(p2){ if(HX.zoneNeed.computeForProvName(p2.n)) n++; }); var ms=Math.round((performance.now()-t0)*10)/10;
    var full=/退工还绿/.test(txt)&&/疏堵微循环/.test(txt)&&/35%/.test(txt)&&/到任基准/.test(txt)&&/两成/.test(txt);
    return {ver:GAME_VERSION, v:p.v, name:p.name, kinds:(p.groups||[]).map(function(g){return g.kind;}), bad:bad, full:full, n:n, ms:ms};
  }catch(e){return {err:String(e)};}})()`);
  ok("H1 版本 0.93.22，公告「宜居」含 new/tune，写明退工还绿、疏堵微循环、35% 上限、到任基准的月度反馈与家庭两成并入；无现实专名",
    !H.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(H.ver) && H.v === "0.93.22" && H.name === "宜居" && H.kinds.indexOf("new") >= 0 && H.kinds.indexOf("tune") >= 0
    && H.full && H.bad.length === 0, H);
  ok("J1 全省省级片区各算一遍合计 < 200ms（年度家庭结算走这条路）",
    !H.err && H.n >= 30 && H.ms < 200, H);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-zoneneed " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
