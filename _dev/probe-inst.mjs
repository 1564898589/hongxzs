// 0.93.14 制度进推演（31.6-8）：制度修正规则、33 国逐年核账、年度推演落盘、详情面板一栏、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.intlModel && HX.intlModel.institutionEffects");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 规则表：拿模型逐国对照独立实现，33 国全对得上；合计都在封顶内，行名非空 */
  const A = await page.eval(`(function(){try{
    var I=HX.intlSim.ensure(G), C=HX.intlSim.C, M=HX.intlModel;
    function cl(v,a,b){return v<a?a:v>b?b:v;}
    function r2(v){return Math.round(v*100)/100;}
    function exp(m){
      var eco=m.eco, pol=m.pol, t=m.ide.tags, g=0,infl=0,tech=0,stab=0,def=0;
      if(eco.open>=75){g+=0.45;infl+=0.25;tech+=0.12;}
      else if(eco.open>=50){g+=0.15;tech+=0.05;}
      else if(eco.open<=30){g-=0.25;infl-=0.30;}
      if(eco.plan>=60){g-=0.35;infl-=0.80;stab+=1.5;}
      else if(eco.plan>=40){g-=0.10;infl-=0.30;stab+=0.5;}
      else if(eco.plan<=20){g+=0.15;infl+=0.10;tech+=0.04;}
      if(eco.welfare>=60){stab+=2.2;def+=0.5;}
      else if(eco.welfare>=35){stab+=0.8;}
      else if(eco.welfare<=25){g+=0.10;stab-=0.8;def-=0.2;}
      var st=eco.own.state;
      if(st>=50){g-=0.15;stab+=0.6;def+=0.35;}
      else if(st<=12){g+=0.20;tech+=0.08;}
      if(pol.power>=70){g-=0.15;tech-=0.08;stab+=2.0;}
      else if(pol.power<=38){g+=0.10;tech+=0.06;stab+=0.4;}
      if(pol.legP>=60){g+=0.05;stab+=1.0;}
      if(t.free>=75){g+=0.25;tech+=0.08;}
      if(t.eq>=70){stab+=1.0;def+=0.3;}
      if(t.order>=75){g-=0.05;tech-=0.10;stab+=1.2;}
      if(t.trad>=80){tech-=0.18;stab+=0.8;}
      return {g:r2(cl(g,-1.2,1.2)),infl:r2(cl(infl,-1.5,1.0)),tech:r2(cl(tech,-0.4,0.4)),stab:r2(cl(stab,-2,6)),def:r2(cl(def,-1,1.5))};
    }
    var bad=[], n=0, gPos=0, gNeg=0, rowsMin=99, techMinBase=99, det=true;
    C.forEach(function(co){
      var m=M.model(I,co.id), ie=M.institutionEffects(I,co.id), ex=exp(m);
      if(!ie){bad.push(co.id+" null");return;}
      n++;
      ["g","infl","tech","stab","def"].forEach(function(k){ if(Math.abs(ie[k]-ex[k])>1e-9) bad.push(co.id+"."+k+" "+ie[k]+"≠"+ex[k]); });
      if(!Array.isArray(ie.rows)||!ie.rows.length) bad.push(co.id+" rows");
      if(ie.rows) ie.rows.forEach(function(x){ if(!x.n) bad.push(co.id+" row no name"); });
      if(ie.rows) rowsMin=Math.min(rowsMin,ie.rows.length);
      if(ie.g>0)gPos++; if(ie.g<0)gNeg++;
      var dev=HX.intlSim.devOf(I.c[co.id]);
      var tb=0.35+(dev===2?0.55:0.15)+ie.tech; if(tb<techMinBase)techMinBase=tb;
      var j1=JSON.stringify(ie), j2=JSON.stringify(M.institutionEffects(I,co.id)); if(j1!==j2)det=false;
      if(ie.g<-1.2||ie.g>1.2||ie.infl<-1.5||ie.infl>1.0||ie.tech<-0.4||ie.tech>0.4||ie.stab<-2||ie.stab>6||ie.def<-1||ie.def>1.5)bad.push(co.id+" cap");
    });
    return {n:n, bad:bad.slice(0,6), gPos:gPos, gNeg:gNeg, rowsMin:rowsMin, techMinBase:Math.round(techMinBase*100)/100, det:det, total:C.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 33 国逐国核账：institutionEffects 与规则表（开放/计划/福利/所有制/政体/意识形态）完全一致，封顶内、可重复、每家至少一条",
    !A.err && A.total === 33 && A.n === 33 && A.bad.length === 0 && A.rowsMin >= 1 && A.det === true && A.gPos > 0 && A.gNeg > 0, A);
  ok("A2 科技修正不会把科技年增量打成负：33 国里最差的底值仍 ≥ 0.05",
    !A.err && A.techMinBase >= 0.05, { techMinBase: A.techMinBase });

  /* B. 制度详情面板多出「进推演」一栏：合计五个数 + 逐条制度加减 */
  const B = await page.eval(`(function(){try{
    var I=HX.intlSim.ensure(G), C=HX.intlSim.C, M=HX.intlModel;
    var pick=null, iep=null;
    for(var i=0;i<C.length;i++){ var m=M.model(I,C[i].id); if(m.eco.plan>=60 && m.pol.power>=70){pick=C[i].id;iep=M.institutionEffects(I,pick);break;} }
    if(!pick){ for(var j=0;j<C.length;j++){ var m2=M.model(I,C[j].id); if(m2.eco.plan>=60){pick=C[j].id;iep=M.institutionEffects(I,pick);break;} } }
    if(!pick)return {err:"no pick"};
    var h=M.panelHtml(G,I,pick)||"";
    var m3=M.model(I,pick);
    var rowsOk=iep.rows.every(function(x){return h.indexOf(x.n)>=0;});
    return {id:pick, hasHead:h.indexOf("进推演 · 年增长")>=0, hasPlan:h.indexOf("计划主导")>=0,
      hasInfl:iep.rows.some(function(x){return x.infl && h.indexOf(x.n)>=0;}),
      hasG:iep.g.toFixed(2), headOk:h.indexOf((iep.g>=0?"+":"")+iep.g.toFixed(2))>=0,
      hasHelp:h.indexOf("直接进各国年度推演")>=0, rowsOk:rowsOk, nrows:iep.rows.length, plan:m3.eco.plan};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 制度面板「进推演」一栏：写明年增长/物价/科技/稳定目标/赤字合计，并把该国的制度加减逐条列出",
    !B.err && B.hasHead && B.hasPlan && B.rowsOk && B.hasG && B.headOk && B.hasHelp, B);

  /* C. 年度推演落盘：跑一年，每国 c.inst 记下当年实际吃进的五项修正（与年初模型算出的修正一致），年份与 G.year 一致 */
  const C = await page.eval(`(function(){try{
    var I=HX.intlSim.ensure(G), C=HX.intlSim.C, M=HX.intlModel;
    var pre={};
    C.forEach(function(co){ pre[co.id]=JSON.parse(JSON.stringify(M.institutionEffects(I,co.id))); });
    var baseY=G.year; G.year=baseY+1;
    var rep=[]; HX.intl.yearTick(G, rep);
    var bad=[], n=0, anyG=false, anyStab=false;
    C.forEach(function(co){
      var c=I.c[co.id], ie=pre[co.id], ins=c.inst;
      if(!ins){bad.push(co.id+" no inst");return;}
      n++;
      if(ins.y!==baseY+1) bad.push(co.id+" y");
      ["g","infl","tech","stab","def"].forEach(function(k){ if(Math.abs(ins[k]-ie[k])>1e-9) bad.push(co.id+"."+k+" "+ins[k]+"≠"+ie[k]); });
      if(Math.abs(ins.g)>=0.5) anyG=true;
      if(Math.abs(ins.stab)>=1) anyStab=true;
      if(!isFinite(c.g)||!isFinite(c.gdp)||c.gdp<=0) bad.push(co.id+" gdp");
    });
    return {n:n, bad:bad.slice(0,6), anyG:anyG, anyStab:anyStab, y:baseY+1, rep:rep.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 年结走通：33 国 c.inst 记下当年五项修正并与年初制度修正一致，年份为结算年；有国家吃到 ≥0.5 点增长修正、≥1 点稳定修正",
    !C.err && C.n === 33 && C.bad.length === 0 && C.anyG && C.anyStab, C);

  /* D. 版本与公告 */
  const D = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.14";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("D1 版本 0.93.14，公告「制度」写明增长/物价/科技/稳定/赤字五项修正与面板一栏",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.ver) && D.v === "0.93.14" && D.name === "制度"
    && /开放度/.test(D.txt) && /计划度/.test(D.txt) && /稳定/.test(D.txt) && /进推演/.test(D.txt), { ver: D.ver, v: D.v, name: D.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-inst " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
