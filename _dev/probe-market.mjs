// 0.93.17 单品市场（31.5-4 供需出清 + 31.5-6 贸易改行业构成）：五类单品账本、价格与指数规则、
// 通胀传导、行业构成与贸易推移、宏观屏「单品市场」一栏、存档往返、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.juris && window.HX && HX.macro && HX.macro.goodsHtml && HX.macro.GOODS");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 跑两年：逐省逐单品核账（供给/需求/价格区间、价格回归规则、价格指数、单品物价、
        行业构成规则与贸易推移），provView 可读 */
  const A = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var y0=G.year||0;
    G.year=y0+1; HX.macro.yearTick(G);
    var prev={};
    rows.forEach(function(r){
      var l=r.ledger||{};
      prev[r.name]={goods:l.goods?JSON.parse(JSON.stringify(l.goods)):null,
        indMix:l.indMix?JSON.parse(JSON.stringify(l.indMix)):null,
        ents:(r.enterprises||[]).map(function(en){return {id:en.id,status:en.status,industry:en.industry,revenue:en.revenue,exportShare:en.exportShare};})};
    });
    rows.forEach(function(r){ try{ if(r.dims) r.dims.economy=100; }catch(e){} });
    G.year=y0+2; HX.macro.yearTick(G);
    var G0=HX.macro.GOODS, IND=["manufacture","service","agri","energy","tech"], IND_N=HX.macro.IND_N;
    function fin(v,d){return (v===undefined||v===null||isNaN(v))?d:v;}
    function cl(v,a,b){return v<a?a:v>b?b:v;}
    function r1(v){return Math.round(v*10)/10;}
    function r2(v){return Math.round(v*100)/100;}
    var bad=[], n=0, mixOk=0, shiftN=0, shiftBad=[], openHi=0, openLo=0, shiftHi=0;
    var wsum0=0; G0.forEach(function(g){wsum0+=g.w;});
    rows.forEach(function(r){
      var l=r.ledger||{}, pv=HX.macro.provView(G,r.name), pg=prev[r.name];
      var gd=l.goods; if(!gd){bad.push(r.name+" no goods");return;}
      n++;
      var psum=0, shift=0, pOk=true;
      G0.forEach(function(g){
        var x=gd[g.k]; if(!x){bad.push(r.name+"."+g.k+" missing");pOk=false;return;}
        if(!(x.s>=8&&x.s<=100)) bad.push(r.name+"."+g.k+" s="+x.s);
        if(!(x.d>=8&&x.d<=120)) bad.push(r.name+"."+g.k+" d="+x.d);
        if(!(x.p>=55&&x.p<=190)) bad.push(r.name+"."+g.k+" p="+x.p);
        if(x.n!==g.n) bad.push(r.name+"."+g.k+" name="+x.n);
        var p0=(pg&&pg.goods&&pg.goods[g.k])?fin(pg.goods[g.k].p,100):100;
        var gap=(x.d-x.s)/Math.max(20,x.s);
        var ep=r1(cl(p0*(1+0.4*gap),55,190));
        if(Math.abs(ep-x.p)>2.5) bad.push(r.name+"."+g.k+" p "+x.p+"≠"+ep);
        psum+=g.w*x.p; shift+=g.w*(x.p/p0-1);
      });
      var eIdx=r1(psum/wsum0), eInf=r2(cl(shift*100,-8,12));
      if(l.goodsIndex!==eIdx) bad.push(r.name+" idx "+l.goodsIndex+"≠"+eIdx);
      if(l.goodsInfl!==eInf) bad.push(r.name+" infl "+l.goodsInfl+"≠"+eInf);
      if(!(l.goodsIndex>=55&&l.goodsIndex<=190)) bad.push(r.name+" idx range "+l.goodsIndex);
      if(!(l.goodsInfl>=-8&&l.goodsInfl<=12)) bad.push(r.name+" infl range "+l.goodsInfl);
      if(!(pv&&pv.goods&&pv.goodsIndex===l.goodsIndex&&pv.goodsIndex===l.goodsIndex&&pv.indMix)) bad.push(r.name+" provView");
      /* 行业构成：按规则独立重算 */
      var mix=l.indMix; if(!mix){bad.push(r.name+" no mix");return;}
      var sum=0; IND.forEach(function(k){sum+=fin(mix[k],0);});
      if(Math.abs(sum-1)>0.004) bad.push(r.name+" mix sum "+sum);
      var indRev={},indExp={},totRev=0,totExp=0;
      var postShr={}; (r.enterprises||[]).forEach(function(en){ postShr[en.id]=en.exportShare; });
      (pg&&pg.ents||[]).forEach(function(en){
        if(en.status!=="active")return;
        var ind=en.industry||"service";
        var rv=Math.max(0,fin(en.revenue,0));
        var shr=typeof en.exportShare==="number"?en.exportShare:(typeof postShr[en.id]==="number"?postShr[en.id]:0);
        indRev[ind]=(indRev[ind]||0)+rv; totRev+=rv;
        var ex=rv*shr; indExp[ind]=(indExp[ind]||0)+ex; totExp+=ex;
      });
      var hasBase=!!(pg&&pg.indMix&&typeof pg.indMix.manufacture==="number");
      var base={}, nm={}, nsum=0;
      IND.forEach(function(k){
        base[k]=hasBase?cl(fin(pg.indMix[k],0.2),0.02,0.75):(totRev>0?(indRev[k]||0)/totRev:0.2);
      });
      var open=cl(fin(pv&&pv.tradeOpen,1)-1,-0.2,0.35), tilt=0.16*open;
      IND.forEach(function(k){
        var exSh=totExp>0?(indExp[k]||0)/totExp:0.2;
        var v=base[k]+tilt*(exSh-base[k])+(base[k]-0.2)*0.02;
        nm[k]=cl(v,0.02,0.75); nsum+=nm[k];
      });
      var evs={}, best=IND[0], bestGain=-9;
      IND.forEach(function(k){
        var ev=Math.round(nm[k]/Math.max(0.01,nsum)*1000)/1000;
        evs[k]=ev;
        if(Math.abs(ev-fin(mix[k],0))>0.0016) bad.push(r.name+"."+k+" mix "+fin(mix[k],0)+"≠"+ev);
      });
      IND.forEach(function(k){ var gain=fin(mix[k],0)-base[k]; if(gain>bestGain){bestGain=gain;best=k;} });
      var eShift=bestGain>0.0005?(IND_N[best]||best):"";
      if(l.indShift!==eShift) shiftBad.push(r.name+" shift "+l.indShift+"≠"+eShift);
      if(eShift){
        shiftN++;
        if(Math.abs(fin(l.indShiftPct,0)-r2((fin(mix[best],0)-base[best])*100))>0.02) bad.push(r.name+" shiftPct "+l.indShiftPct);
        if(!(fin(mix[best],0)>base[best])) bad.push(r.name+" shift dir");
      }
      if(fin(pv&&pv.tradeOpen,1)>1){openHi++; if(eShift)shiftHi++;} else openLo++;
      if(pOk)mixOk++;
    });
    return {n:n,total:rows.length,bad:bad.slice(0,8),mixOk:mixOk,shiftN:shiftN,shiftBad:shiftBad.slice(0,5),
      openHi:openHi,openLo:openLo,shiftHi:shiftHi,wsum0:wsum0,
      self:HX.macro.selfTest?HX.macro.selfTest(G):null, rows:rows.length};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 五类单品账本：每省都有粮食/能源/建材/日用消费品/装备与电子，供需在区间内，价格按缺口回归且封顶 55~190",
    !A.err && A.n === A.total && A.total >= 32 && A.bad.length === 0 && A.self && A.self.length === 0, A);
  ok("A2 价格指数与单品物价按权重可复算：指数为五类加权价（r1）、物价为加权环比涨幅（r2，封顶 −8~+12），provView 可读",
    !A.err && Math.abs((A.wsum0 || 0) - 1) < 1e-9 && A.mixOk === A.total, A);
  ok("A3 行业构成按规则独立重算一致（五类占比合计 1、贸易开放度>1 往出口占比高的行业推移、当年受益行业与百分点可复算）",
    !A.err && A.shiftBad.length === 0 && A.shiftN >= 1 && A.openHi >= 1 && A.shiftHi >= 1, A);

  /* B. 通胀传导：同一省同一年、其余状态完全一致，只改上年单品价格（55 全低 vs 190 全高）各结一次，
        通胀差应等于 0.5 × 单品物价修正差（35% 系数、封顶 −1.2~+1.5） */
  const B = await page.eval(`(function(){try{
    var bak=JSON.stringify(G);
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var pick=rows[0].name;
    function cl(v,a,b){return v<a?a:v>b?b:v;}
    function trial(pv){
      G=JSON.parse(bak);
      var row=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===pick;})[0];
      var M=HX.macro.ensure(G);
      var led=row.ledger||(row.ledger={});
      led.goods=led.goods||{};
      HX.macro.GOODS.forEach(function(g){
        var cur=led.goods[g.k]||{n:g.n,s:50,d:50,p:100};
        cur.p=pv; led.goods[g.k]=cur;
      });
      var m=M.prov[pick]; if(m){m.inflation=2.0;m.cpi=100;}
      HX.macro.yearTick(G);
      var v=HX.macro.provView(G,pick);
      return {inf:v.inflation, gInfl:row.ledger.goodsInfl, cpi:v.cpi};
    }
    var lo=trial(55), hi=trial(190);
    var eLo=0.5*cl(lo.gInfl*0.35,-1.2,1.5), eHi=0.5*cl(hi.gInfl*0.35,-1.2,1.5);
    return {pick:pick, loInf:lo.inf, hiInf:hi.inf, loG:lo.gInfl, hiG:hi.gInfl,
      diff:Math.round((lo.inf-hi.inf)*1000)/1000, expDiff:Math.round((eLo-eHi)*1000)/1000,
      loCpi:lo.cpi, hiCpi:hi.cpi};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 单品物价按 35% 计入通胀目标（封顶 −1.2~+1.5 个点）：低价年通胀高于高价年，差值等于预期传导量",
    !B.err && B.loG >= 0 && B.hiG <= 0 && B.diff > 0.03 && Math.abs(B.diff - B.expDiff) <= 0.015, B);

  /* C. 宏观屏「单品市场」一栏：五类商品供需条与价格指数、行业构成、贸易推移标签 */
  await page.eval("(function(){try{G.ecoUi=G.ecoUi||{};G.ecoUi.tab='over';}catch(e){} G.screen='economy';render();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('单品市场')>=0");
  const C = await page.eval(`(function(){
    var t=document.body.innerText;
    var rows=document.querySelectorAll('.gd-row'), mix=document.querySelectorAll('.gd-mix');
    var h=HX.macro.goodsHtml({food:{n:'粮食',s:50,d:60,p:110},energy:{n:'能源',s:40,d:40,p:100}},{manufacture:0.3,service:0.3,agri:0.2,energy:0.1,tech:0.1});
    return {title:t.indexOf('单品市场')>=0, food:t.indexOf('粮食')>=0, energy:t.indexOf('能源')>=0,
      build:t.indexOf('建材')>=0, light:t.indexOf('日用消费品')>=0, equip:t.indexOf('装备与电子')>=0,
      supply:t.indexOf('供给')>=0, demand:t.indexOf('需求')>=0, pidx:t.indexOf('价格指数')>=0,
      mix:t.indexOf('行业构成')>=0, mixKeys:t.indexOf('制造')>=0&&t.indexOf('科技')>=0,
      rows:rows.length, mixN:mix.length, hRows:(h.match(/gd-row/g)||[]).length, hMix:h.indexOf('gd-mix')>=0,
      hTight:h.indexOf('偏紧')>=0, hPct:h.indexOf('50%')>=0};
  })()`);
  ok("C1 经济屏「单品市场」渲染五类商品的供给/需求/价格指数与行业构成，贸易推移有标签位",
    C.title && C.food && C.energy && C.build && C.light && C.equip && C.supply && C.demand && C.pidx && C.mix && C.mixKeys
    && C.rows === 5 && C.mixN === 1, C);
  ok("C2 goodsHtml 纯函数：两行商品 + 行业构成 + 供需比例，需求大于供给标「偏紧」",
    C.hRows === 2 && C.hMix && C.hTight && C.hPct, C);

  /* D. 存档往返：单品市场账本（G.macro 省级与省 ledger）保留 */
  const D = await page.eval(`(function(){try{
    var pv0=HX.macro.provView(G,WORLD.province);
    var row0=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];
    var snap=JSON.stringify({g:pv0.goods, idx:pv0.goodsIndex, inf:pv0.goodsInfl, mix:pv0.indMix, shift:pv0.indShift, led:row0.ledger.goods, li:row0.ledger.goodsIndex});
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var pv1=HX.macro.provView(G,WORLD.province);
    var row1=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];
    var snap2=JSON.stringify({g:pv1.goods, idx:pv1.goodsIndex, inf:pv1.goodsInfl, mix:pv1.indMix, shift:pv1.indShift, led:row1.ledger.goods, li:row1.ledger.goodsIndex});
    return {same:snap===snap2, has:!!(pv1&&pv1.goods&&pv1.goods.food&&pv1.indMix&&row1.ledger.goods)};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D1 存档往返后省级单品市场（五类价格/指数/行业构成/推移）完整保留",
    !D.err && D.same && D.has, D);

  /* E. 版本与公告 */
  const E = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.17";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("E1 版本 0.93.17，公告「市场」写明五类单品供需出清、价格指数、通胀传导、贸易改行业构成与面板一栏",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.ver) && E.v === "0.93.17" && E.name === "市场"
    && /粮食/.test(E.txt) && /供需/.test(E.txt) && /价格指数/.test(E.txt) && /行业构成/.test(E.txt)
    && /通胀/.test(E.txt) && /单品市场/.test(E.txt), { ver: E.ver, v: E.v, name: E.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-market " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
