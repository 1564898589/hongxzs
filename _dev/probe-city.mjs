// 0.93.16 城市格局（31.4-2 功能区分 / 31.4-3 住商工布局 / 31.4-7 城市扩张）：分区确定性、建成区随家底扩张、企业落区、面板与年报、公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && window.HX && HX.live && HX.live.reliefCap");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 县级单元：6×6=36 格、每格 1.5 平方公里；两次算出的分区/建成区逐格一致；四格中心都是公共服务区；水域永不建成 */
  const A = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var cu={k:mu.k,city:WORLD.city,county:WORLD.county,town:null};
    var p1=hxCityPlan(cu), p2=hxCityPlan(cu);
    var same=JSON.stringify(p1)===JSON.stringify(p2);
    var zs={}, waterBuilt=0, centerOk=true;
    p1.cells.forEach(function(c){
      zs[c.z]=(zs[c.z]||0)+1;
      if(c.z==="水"&&c.built)waterBuilt++;
      if((c.x===2||c.x===3)&&(c.y===2||c.y===3)&&c.z!=="公")centerOk=false;
    });
    var sum=0; Object.keys(p1.zones).forEach(function(k){sum+=p1.zones[k];});
    var expArea=Math.round(p1.built*p1.cellKm*(1+p1.dev*0.5)*10)/10;
    return {same:same, cols:p1.cols, rows:p1.rows, total:p1.total, sum:sum, zsum:Object.keys(zs).length,
      waterBuilt:waterBuilt, centerOk:centerOk, built:p1.built, area:p1.area, expArea:expArea,
      dev:p1.dev, gdp:p1.gdp, cellKm:p1.cellKm, lvl:p1.lvl, ratio:p1.builtRatio, zoneDefs:HX_CITY_ZONE.length,
      hasGong:(p1.zones["公"]||0)>0, hasJu:(p1.zones["居"]||0)>0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 县级 6×6=36 格、每格 1.5 平方公里；两次分区/建成区逐格一致；四格中心全是公共服务区；水域永不建成；六类分区定义齐全",
    !A.err && A.same && A.cols === 6 && A.rows === 6 && A.total === 36 && A.sum === 36 && A.lvl === 3 && A.cellKm === 1.5
    && A.waterBuilt === 0 && A.centerOk && A.hasGong && A.hasJu && A.zoneDefs === 6, A);
  ok("A2 建成区格数与面积对得上公式：built∈[3,33]，面积=built×1.5×(1+0.5×开发强度)，建成率=built/36，开发强度=round(GDP/990,2)",
    !A.err && A.built >= 3 && A.built <= 33 && A.area === A.expArea && A.ratio === Math.round(A.built / 36 * 100)
    && Math.abs(A.dev - Math.min(1, Math.max(0, A.gdp / 990))) < 0.011, { built: A.built, area: A.area, expArea: A.expArea, dev: A.dev, gdp: A.gdp });

  /* B. 家底越厚建成区越大：同一县级格把 GDP 从 100 抬到 990，分区不变、建成格数 8→26、面积 12.6→58.5 */
  const B = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var cu={k:mu.k,city:WORLD.city,county:WORLD.county,town:null};
    var oldG=hxCityGdp;
    window.hxCityGdp=function(){return 100;};
    var lo=hxCityPlan(cu);
    window.hxCityGdp=function(){return 990;};
    var hi=hxCityPlan(cu);
    window.hxCityGdp=oldG;
    var zonesSame=JSON.stringify(lo.cells.map(function(c){return c.z;}))===JSON.stringify(hi.cells.map(function(c){return c.z;}));
    var loB=lo.cells.filter(function(c){return c.built;}).map(function(c){return c.i;});
    var hiB=hi.cells.filter(function(c){return c.built;}).map(function(c){return c.i;});
    var superset=loB.every(function(i){return hiB.indexOf(i)>=0;});
    var denOk=true; hi.cells.forEach(function(c){ if(c.built&&!(c.den>=1&&c.den<=3))denOk=false; if(!c.built&&c.den!==0)denOk=false; });
    return {loBuilt:lo.built, hiBuilt:hi.built, loArea:lo.area, hiArea:hi.area, loDev:lo.dev, hiDev:hi.dev,
      zonesSame:zonesSame, superset:superset, denOk:denOk, hiBuiltN:hiB.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 家底厚薄只改建成区：GDP 100→建成 8 格、面积 12.6、开发强度 0.1；GDP 990→建成 26 格、面积 58.5、开发强度 1；分区不变、低家底是高家底子集、楼层档 1~3",
    !B.err && B.zonesSame && B.superset && B.loDev === 0.1 && B.hiDev === 1
    && B.loBuilt === 8 && B.loArea === 12.6 && B.hiBuilt === 26 && B.hiArea === 58.5
    && B.denOk && B.hiBuiltN === 26, B);

  /* C. 扩张记账：你这一格（乡镇级，6×6、每格 0.5 平方公里）先低家底记一次、再高家底记一次 → 今年扩张 19 格、面积 3.6→19.5 */
  const C = await page.eval(`(function(){try{
    var mu=hxFacMyUnit(), oldG=hxCityGdp;
    G.hxCity={hist:{}};
    window.hxCityGdp=function(){return 4;};
    var r1=hxCityYearTick(G);
    window.hxCityGdp=function(){return 78;};
    var r2=hxCityYearTick(G);
    var hist=G.hxCity.hist[r2.key]||{};
    window.hxCityGdp=oldG;
    return {r1:r1, r2:r2, histBuilt:hist.built, histArea:hist.area, histY:hist.y, y:G.year};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 年度记账：首年无历史不报扩张（7 格、面积 3.6）；第二年家底抬高后 newN=26−7=19、面积 3.6→19.5，历史记到当年",
    !C.err && C.r1 && C.r1.newN === 0 && C.r1.built === 7 && C.r1.area1 === 3.6
    && C.r2 && C.r2.newN === 19 && C.r2.built === 26 && C.r2.area0 === 3.6 && C.r2.area1 === 19.5
    && C.histBuilt === 26 && C.histArea === 19.5 && C.histY === C.y, C);

  /* D. 企业落区：按行业映射片区（制造/能源/科技→工业区、服务→商业区、农业→农田与近郊），逐家稳定；家当卡企业行写出「落区 X」 */
  const D = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var prov=regionName(mu.k);
    var row=G.juris.prov.list.filter(function(x){return x.name===prov;})[0];
    var bak=JSON.stringify(row.enterprises||[]);
    var fake=[
      {id:"czt1",name:"测试制造厂",industry:"manufacture",industryName:"制造",status:"active",stage:"mature",employees:80,revenue:2000,city:mu.city,county:mu.county,town:mu.town},
      {id:"czt2",name:"测试服务社",industry:"service",industryName:"服务",status:"active",stage:"grow",employees:30,revenue:600,city:mu.city,county:mu.county,town:mu.town},
      {id:"czt3",name:"测试农场",industry:"agri",industryName:"农业",status:"active",stage:"grow",employees:20,revenue:300,city:mu.city,county:mu.county,town:mu.town},
      {id:"czt4",name:"测试电厂",industry:"energy",industryName:"能源",status:"active",stage:"mature",employees:60,revenue:1500,city:mu.city,county:mu.county,town:mu.town},
      {id:"czt5",name:"测试科技",industry:"tech",industryName:"科技",status:"active",stage:"grow",employees:40,revenue:900,city:mu.city,county:mu.county,town:mu.town}
    ];
    row.enterprises=fake;
    var out={};
    fake.forEach(function(en){
      var p1=hxCityPlotOf(mu,en), p2=hxCityPlotOf(mu,en);
      out[en.id]={z:p1.zone, det:p1.zone===p2.zone&&p1.cell===p2.cell};
    });
    var s={k:mu.k,city:mu.city,county:mu.county,town:mu.town,d:3};
    var entHtml=facEntHtml(s,mu,4)||"";
    var hasManu=entHtml.indexOf("落区 工业区")>=0, hasSvc=entHtml.indexOf("落区 商业区")>=0, hasAgri=entHtml.indexOf("落区 农田与近郊")>=0;
    var h=hxCityPanelHtml(s)||"";
    var entCount=h.indexOf("工业区 3 家")>=0&&h.indexOf("商业区 1 家")>=0&&h.indexOf("农田与近郊 1 家")>=0;
    row.enterprises=JSON.parse(bak);
    return {out:out, hasManu:hasManu, hasSvc:hasSvc, hasAgri:hasAgri, entCount:entCount};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 企业落区：制造/能源/科技→工业区、服务→商业区、农业→农田与近郊，逐家稳定；家当卡企业行写「落区 工业区/商业区/农田与近郊」，城市格局统计「工业区 3 家 · 商业区 1 家 · 农田与近郊 1 家」",
    !D.err && D.out && D.out.czt1 && D.out.czt1.z === "工业区" && D.out.czt2.z === "商业区" && D.out.czt3.z === "农田与近郊"
    && D.out.czt4.z === "工业区" && D.out.czt5.z === "工业区"
    && D.out.czt1.det && D.out.czt2.det && D.out.czt3.det && D.out.czt4.det && D.out.czt5.det
    && D.hasManu && D.hasSvc && D.hasAgri && D.entCount, D);

  /* E. 面板：城市格局块含分区图 SVG、六片区图例、建成区/面积/开发强度、企业落区与「今年扩张」签 */
  const E = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var s={k:mu.k,city:mu.city,county:mu.county,town:mu.town,d:3};
    var p=hxCityPlan(mu);
    G.hxCity={hist:{}};
    G.hxCity.hist[p.key]={y:G.year,built:Math.max(0,p.built-5),area:Math.max(0,p.area-8),gdp:p.gdp};
    var h=hxCityPanelHtml(s)||"";
    var need=["城市格局","cz-map","居住区","商业区","工业区","公共服务区","农田与近郊","水域与绿地","平方公里","开发强度","今年扩张 +5 格","企业落区"];
    var miss=need.filter(function(x){return h.indexOf(x)<0;});
    return {len:h.length, miss:miss, rects:(h.match(/<rect /g)||[]).length};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 辖区面板「城市格局」块：36 个分区格 + 六片区图例 + 面积/开发强度 + 今年扩张 +5 格 + 企业落区",
    !E.err && E.miss.length === 0 && E.rects === 36, E);

  /* F. 年报一行：年结时若建成区比上年大，reports 里多一行「城市格局」 */
  const F = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var p=hxCityPlan(mu);
    G.hxCity={hist:{}};
    G.hxCity.hist[p.key]={y:G.year-1,built:0,area:0,gdp:0};
    var rep=[]; economyYearTick(rep);
    var line=rep.filter(function(l){return /城市格局/.test(String(l));})[0]||"";
    var hist=G.hxCity.hist[p.key]||{};
    return {line:line, built:hist.built, area:hist.area};
  }catch(e){return {err:String(e)};}})()`);
  ok("F1 年结走通：年报多一行「城市格局：…建成区今年扩张 N 格，面积 0 → A 平方公里」，历史记到当年",
    !F.err && /城市格局/.test(F.line) && /建成区今年扩张 \d+ 格/.test(F.line) && /平方公里/.test(F.line) && F.built > 0 && F.area > 0, F);

  /* G. 版本与公告 */
  const Gx = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.16";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("G1 版本 0.93.16，公告「城图」写明六类分区、企业落区与建成区扩张",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(Gx.ver) && Gx.v === "0.93.16" && Gx.name === "城图"
    && /居住区/.test(Gx.txt) && /工业区/.test(Gx.txt) && /落区/.test(Gx.txt) && /建成区/.test(Gx.txt), { ver: Gx.ver, v: Gx.v, name: Gx.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-city " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
