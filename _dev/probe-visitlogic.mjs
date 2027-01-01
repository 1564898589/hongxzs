// 0.93.10 拜访与出行的逻辑：驻地分层判定、同城远近分档、异地一城/一省一行、从拜访页直接出发、本省地市目的地、中枢常驻地
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  let bad = 0;
  const ok = (n, c, x) => { if (!c) bad++; const line = (c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""); out.push(line); };
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();G.energy=90;return true;})()");

  /* A. 驻地判定：按地名层级认到区县/乡镇，不再一律算同城 */
  const A = await page.eval(`(function(){
    var L=HX.visit.roster(G), byId={};
    L.forEach(function(x){ byId[x.id]=x; });
    var all=G.world.npcs;
    function pick(fn){ return all.filter(fn)[0]; }
    var closeN=pick(function(n){return n.close&&n.alive!==false&&!n.hist;});
    var townN=pick(function(n){return n.title==='镇党委书记'&&!n.hist&&n.alive!==false;});
    var ctyN=pick(function(n){return n.tier==='county'&&n.alive!==false&&!n.hist&&/区委书记/.test(n.title);});
    var cityN=pick(function(n){return n.tier==='city'&&n.alive!==false&&!n.hist&&/市委书记/.test(n.title)&&n.jur==='临澜市';});
    var otherCity=pick(function(n){return n.tier==='city'&&n.alive!==false&&!n.hist&&n.jur==='永州市';});
    var farN=pick(function(n){return n.provK==='P07'&&n.alive!==false;});
    var natN=pick(function(n){return n.tier==='nation'&&n.alive!==false&&!n.hist;});
    var histN=pick(function(n){return n.hist;});
    function info(n){ if(!n) return null; var w=HX.visit.whereOf(n), r=byId[n.id]; return {name:n.name,tier:n.tier,place:n.place,jur:n.jur,loc:HX.visit.locTxt(w),k:w.k,city:w.city,county:w.county,town:w.town,unknown:!!w.unknown,hist:!!w.hist,same:HX.visit.sameCity(G,n),prox:r?r.prox:null,label:r?HX.visit.proxLabel(r.prox,HX.visit.anchorOf(G),r.w):null,inRoster:!!r}; }
    var unk=L.filter(function(x){return !x.w||x.w.unknown||!x.w.k||!x.w.city;}).length;
    var histIn=L.filter(function(x){return x.n.hist;}).length;
    return {total:L.length, npcAll:all.length, unk:unk, histIn:histIn,
      close:info(closeN), town:info(townN), cty:info(ctyN), city:info(cityN), otherCity:info(otherCity), far:info(farN), nat:info(natN), hist:info(histN),
      same:L.filter(function(x){return x.same;}).length, anchor:HX.visit.anchorOf(G)};
  })()`);
  const a = A;
  ok("A1 身边人认到区县（岭山区 · 临澜市），同城可登门，且排在同单位一档",
    a.close && a.close.k === "P06" && a.close.city === "临澜市" && a.close.county === "岭山区" && a.close.same && a.close.prox === 0 && a.close.label === "同单位", a.close);
  ok("A2 镇党委书记落在中浦镇 · 岭山区 · 临澜市：同城但不同单位，归同区县一档",
    a.town && a.town.town === "中浦镇" && a.town.county === "岭山区" && a.town.city === "临澜市" && a.town.same && a.town.prox === 1 && a.town.label === "同区县", a.town);
  ok("A3 区里干部同区县、市里干部同城（另一档），三层分得开",
    a.cty && a.cty.prox === 1 && a.city && a.city.prox === 2 && a.city.label === "同城" && a.city.same, { cty: a.cty && a.cty.prox, city: a.city && a.city.prox });
  ok("A4 同省其他市的干部（永州市）算同省他市、不算同城；外省领导落在省城（安岭市 · 岭西省）",
    a.otherCity && a.otherCity.k === "P06" && a.otherCity.city === "永州市" && !a.otherCity.same && a.otherCity.prox === 3 && a.otherCity.label === "同省他市"
    && a.far && a.far.k === "P07" && a.far.city === "安岭市" && !a.far.same && a.far.prox === 4, { oc: a.otherCity, far: a.far });
  ok("A5 中枢部委落在云津市；史料人物标 hist/不详且不进拜访名单；非史料 NPC 全部认得驻地",
    a.nat && a.nat.k === "P01" && a.nat.city === "云津市" && !a.nat.same
    && a.hist && a.hist.hist && a.hist.unknown && !a.hist.inRoster
    && a.histIn === 0 && a.unk === 0, { nat: a.nat, hist: a.hist, unk: a.unk, histIn: a.histIn });
  ok("A6 同城只是其中一部分（不再把整本名册都算同城）：同城 87 人左右，远少于在册总数",
    a.same > 20 && a.same < a.total * 0.5 && a.total > 200, { same: a.same, total: a.total });

  /* B. 名单排序：同城在前，同城内按远近（同单位→同区县→同城）排 */
  const B = await page.eval(`(function(){
    var L=HX.visit.roster(G), same=L.filter(function(x){return x.same;});
    var firstAway=L.findIndex(function(x){return !x.same;});
    var mono=true;
    for(var i=1;i<same.length;i++){ if(same[i].prox<same[i-1].prox) mono=false; }
    var proxSet={}; L.forEach(function(x){ proxSet[x.prox]=1; });
    var allSameBefore=firstAway<0||L.slice(0,firstAway).every(function(x){return x.same;});
    return {same:same.length,firstAway:firstAway,mono:mono,prox:Object.keys(proxSet).sort(),allSameBefore:allSameBefore};
  })()`);
  ok("B1 名单同城在前、同城内按同单位→同区县→同城有序，五种远近档都有人",
    B.same > 0 && B.allSameBefore && B.mono && B.prox.join(",") === "0,1,2,3,4", B);

  /* C. 屏面：分档标题与行数、展开/收起、异地一城一行/一省一行 */
  const C = await page.eval(`(function(){
    G.screen='visit';
    var h=HX.visit.screenHtml();
    function seg(txt,a,b){ var i=txt.indexOf(a); if(i<0)return ''; var j=txt.indexOf(b,i+a.length); return j<0?txt.slice(i):txt.slice(i,j); }
    var sameSeg=seg(h,'同城 · 抬脚就到','异地 · 得先出行');
    var awaySeg=seg(h,'异地 · 得先出行','</div></div></div></div>');
    var rows0=(sameSeg.match(/class='vs-row'/g)||[]).length;
    var has=[ '岗位在','同单位','同区县','同城','同省其他市','外省','去永州市' ].map(function(k){return {k:k,ok:h.indexOf(k)>=0};});
    var moreBtn=/展开其余 \\d+ 人/.test(sameSeg);
    var awayRows=(awaySeg.match(/class='vs-row'/g)||[]).length;
    var awayMore=/展开其余 \\d+ 省/.test(awaySeg);
    HX.visit.toggleMore('same');
    var h2=HX.visit.screenHtml();
    var sameSeg2=seg(h2,'同城 · 抬脚就到','异地 · 得先出行');
    var rows1=(sameSeg2.match(/class='vs-row'/g)||[]).length;
    var collapse=/收起，只看前 12 位/.test(sameSeg2);
    HX.visit.toggleMore('same');
    var h3=HX.visit.screenHtml();
    var rows2=(seg(h3,'同城 · 抬脚就到','异地 · 得先出行').match(/class='vs-row'/g)||[]).length;
    HX.visit.toggleMore('away');
    var h4=HX.visit.screenHtml();
    var awayRows1=(seg(h4,'异地 · 得先出行','</div></div></div></div>').match(/class='vs-row'/g)||[]).length;
    var allProv=/去安岭市/.test(h4)&&/去临港市/.test(h4);
    HX.visit.toggleMore('away');
    G.screen=null;
    return {rows0:rows0,rows1:rows1,rows2:rows2,moreBtn:moreBtn,collapse:collapse,awayRows:awayRows,awayRows1:awayRows1,awayMore:awayMore,allProv:allProv,has:has};
  })()`);
  ok("C1 拜访屏：顶栏写岗位；同城按 12 位一屏可展开/收起；异地分「同省其他市」「外省」并给「去某市」入口",
    C.rows0 === 12 && C.moreBtn && C.rows1 > 12 && C.collapse && C.rows2 === 12 && C.awayRows > 0 && C.awayMore && C.awayRows1 > C.awayRows && C.allProv
    && C.has.every((x) => x.ok), C);

  /* C2. 390 窄屏不横溢 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 250));
  const C2 = await page.eval(`(function(){
    try{ G.screen='visit'; document.getElementById('app').innerHTML=HX.visit.screenHtml(); G.screen=null;
      return {over:document.documentElement.scrollWidth-window.innerWidth}; }catch(e){return {err:String(e)};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  ok("C2 390 窄屏拜访屏不横溢", !C2.err && C2.over <= 0, C2);

  /* D. 从拜访页直接上路：放行 visit 屏、到站扣 6 精力/记一段/时段前进、仍落回拜访页、名单按新驻地重排 */
  const D = await page.eval(`(function(){
    G.energy=90; G.queue=[];
    var T=HX.travel.ensure(G);
    G.screen='visit';
    var e0=G.energy, n0=T.trips.length, cur0=G.sched.cur, mo0=G.month;
    var ok0=T.loc.k==='P06'&&T.loc.city==='临澜市';
    HX.visit.go('P06','永州市');
    var sc=document.querySelector('.screen');
    var L=HX.visit.roster(G);
    var pu=L.filter(function(x){return x.w && x.w.city==='永州市' && x.n.jur==='永州市';})[0] || L.filter(function(x){return x.same;})[0];
    var closeNow=L.filter(function(x){return x.n.close;})[0];
    var r={fromHome:ok0, loc:T.loc, trips:T.trips.length-n0, en:e0-G.energy, adv:(G.sched.cur>cur0||G.month>mo0),
      screen:G.screen, visitDom:!!sc&&/拜访/.test(sc.innerText.slice(0,40)),
      puSame:pu?pu.same:null, puProx:pu?pu.prox:null, closeSame:closeNow?closeNow.same:null, closeProx:closeNow?closeNow.prox:null};
    return r;
  })()`);
  ok("D1 拜访页点「去永州市」：人到了永州市、扣 6 精力、记一段行程、时段前进、屏面落回拜访页",
    D.fromHome && D.loc.k === "P06" && D.loc.city === "永州市" && D.trips === 1 && D.en === 6 && D.adv && D.screen === "visit" && D.visitDom, D);
  ok("D2 到站后名单按新驻地重排：永州市的蒲洲之变同城，原单位同事变成同省他市（要回去得先出行）",
    D.puSame === true && D.puProx === 2 && D.closeSame === false && D.closeProx === 3, { puSame: D.puSame, puProx: D.puProx, closeSame: D.closeSame, closeProx: D.closeProx });

  /* D3. 别的屏面仍不放行（先在别的页面） */
  const D3 = await page.eval(`(function(){
    G.screen='hh';
    var r=HX.travel.depart(G,'P01','云津市','hsr');
    G.screen=null;
    return {ok:r.ok,err:r.err||''};
  })()`);
  ok("D3 在别的屏面上仍然不能直接出发（先在别的页面）", D3.ok === false && /别的页面/.test(D3.err), D3);

  /* E. 出行：本省其他地市 + 外省省城；名片/那边认得的人/捎话按市对号；中枢常驻地 */
  const E = await page.eval(`(function(){
    var T=HX.travel.ensure(G);
    T.loc={k:'P06',city:'临澜市'};
    G.screen='travel';
    var h=HX.travel.screenHtml();
    var nearSeg=h.slice(h.indexOf('本省其他地市'), h.indexOf('去哪儿'));
    var nearN=(nearSeg.match(/class='tr-chip/g)||[]).length;
    var fi=h.indexOf('去哪儿'), gi=h.indexOf("<div class='tr-grid'>", fi);
    var farSeg=h.slice(fi, gi<0?h.length:gi);
    var farN=(farSeg.match(/class='tr-chip/g)||[]).length;
    var hasYz=/永州市/.test(nearSeg)&&!/临澜市<em>/.test(nearSeg);
    var nearLabel=/本省其他地市/.test(h)&&/一趟车就到/.test(h);
    HX.travel.setDest('P06|永州市');
    var h2=HX.travel.screenHtml();
    var di=HX.travel.destInfo(G,{k:'P06',city:'永州市',kind:'city',n:'东澜省',title:'永州市'});
    var diCap=HX.travel.destInfo(G,{k:'P07',city:'安岭市',kind:'cap',n:'岭西省'});
    var S=HX.visit.ensure(G), ym=G.year*12+G.month, ns=(G.world.npcs||[]).filter(function(x){return x.alive!==false&&!x.hist;});
    S.errands=[{id:'E9',from:ns[0].id,to:ns[1].id,k:'P06',city:'永州市',ym:ym,text:'就说老地方那件事',y:G.year,m:G.month}];
    var diYz=HX.travel.destInfo(G,{k:'P06',city:'永州市',kind:'city',n:'东澜省',title:'永州市'});
    var diLin=HX.travel.destInfo(G,{k:'P06',city:'临澜市',kind:'cap',n:'东澜省'});
    S.errands=[];
    /* 中枢常驻地修正：旧任职链还在，人进了中枢就该在云津 */
    var rk=G.rank, p2=JSON.parse(JSON.stringify(jurisNow()));
    var nat=-1; ROLES.forEach(function(rl,i){ if((rl.tier==='nation'||rl.tier==='state')&&nat<0) nat=i; });
    G.place2=p2; G.rank=nat;
    var hNat=HX.travel.homeLoc(G);
    G.rank=rk; G.place2=p2;
    var hBack=HX.travel.homeLoc(G);
    G.screen=null;
    var nav=HX.travel.navHint(G);
    return {nearN:nearN, farN:farN, hasYz:hasYz, nearLabel:nearLabel,
      h2City:/永州市/.test(h2)&&/本省地市/.test(h2)&&/经济总量/.test(h2)&&/那边的人/.test(h2),
      diCity:{cityMode:di.cityMode, ppl:di.ppl.length, gdp:di.gdpTxt, pop:di.popTxt},
      diCap:{cityMode:diCap.cityMode, ppl:diCap.ppl.length, rank:diCap.rank},
      erYz:diYz.erHere.length, erLin:diLin.erHere.length,
      hNat:hNat, hBack:hBack, nav:nav};
  })()`);
  ok("E1 出行目的地：本省其他地市 8 个单列一组、外省省城 31 个，本省组不含当前城且写明「一趟车就到」",
    E.nearN === 8 && E.farN === 31 && E.hasYz && E.nearLabel, { nearN: E.nearN, farN: E.farN, hasYz: E.hasYz, nearLabel: E.nearLabel });
  ok("E2 本省地市名片按这一市算家底（永州市），那边的人只数这一市的；外省省城仍按全省数",
    E.h2City && E.diCity.cityMode && E.diCity.ppl === 1 && E.diCity.gdp && E.diCity.pop && !E.diCap.cityMode && E.diCap.ppl === 4 && E.diCap.rank > 0, { diCity: E.diCity, diCap: E.diCap });
  ok("E3 顺路捎话按「省 + 市」对号：捎往永州市的话只在去永州市时挂出，去临澜市不挂",
    E.erYz === 1 && E.erLin === 0, { erYz: E.erYz, erLin: E.erLin });
  ok("E4 常驻地修正：旧任职链还在时进了中枢，常驻地算云津市；回到地方照旧是任职链那一省",
    E.hNat.k === "P01" && E.hNat.city === "云津市" && E.hBack.k === "P06" && E.hBack.city === "临澜市", { hNat: E.hNat, hBack: E.hBack });
  ok("E5 出行导航口径：身在何地、本省几市可去、多少省会可达", /身在/.test(E.nav) && /本省 8 市可去/.test(E.nav) && /省会可达/.test(E.nav), E.nav);

  /* F. 版本与公告 */
  const F = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.10";})[0]||{};
    return {ver:GAME_VERSION, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("F1 历史公告 0.93.10「上路」写明驻地判定重做与出行扩到本省地市，当前版本为合法 semver",
    /^\d+\.\d+\.\d+$/.test(F.ver) && F.v === "0.93.10" && F.name === "上路" && /驻地/.test(F.txt) && /本省其他地市/.test(F.txt), { ver: F.ver, v: F.v, name: F.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));

  console.log(out.join("\n"));
  console.log(bad ? "SUMMARY FAIL " + bad + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
  if (bad) process.exitCode = 1;
}
