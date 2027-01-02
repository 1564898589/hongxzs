import fs from "node:fs";
export default async function (page) {
  const BASE = "http://127.0.0.1:8780/index.html";
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P07');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  const out = await page.eval(`(function(){try{
    var W=HX.worldClock.ensure(G); Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;}); W.pausedReason='';
    var C0=HX.culture.ensure(G); var t0=fin(C0.stat.techN,0), g0=fin(C0.stat.gdpWan,0);
    var I0=0; try{ I0=HX.intlSim.ensure(G).own.tech; }catch(e){}
    var row0=(G.juris.prov.list||[]).filter(function(x){return !x.isNation&&x.gdp>0;})[0];
    var ent0=0; try{ (G.juris.prov.list||[]).forEach(function(x){ (x.enterprises||[]).forEach(function(en){ ent0+=fin(en.revenue,0); }); }); }catch(e){}
    for(var i=0;i<34;i++){ HX.worldClock.fastForward(G,1,{allowEnded:true}); }
    var C1=HX.culture.ensure(G);
    var res={adv:34, techN0:t0, techN1:C1.stat.techN, techGdp:C1.stat.techGdpWan, techEnt:C1.stat.techEntWan, gdpWan:C1.stat.gdpWan, techIdx0:Math.round(I0*10)/10};
    try{ res.techIdx1=Math.round(HX.intlSim.ensure(G).own.tech*10)/10; }catch(e){}
    var ent1=0; try{ (G.juris.prov.list||[]).forEach(function(x){ (x.enterprises||[]).forEach(function(en){ ent1+=fin(en.revenue,0); }); }); }catch(e){}
    res.entSum0=Math.round(ent0); res.entSum1=Math.round(ent1);
    res.techSample=(C1.works.techs||[]).slice(-3).map(function(t){return {n:t.n,prov:t.prov,ind:t.indN,gdp:t.gdp,entGain:t.entGain,entN:t.entN,tech:t.tech};});
    res.cultureFlags=HX.culture.selfTest(G);
    var screens=[], errs=[];
    function scan(label){
      var app=document.getElementById('app');
      var html=app?app.innerHTML:'', txt=app?app.innerText:'';
      var hxv=(html.match(/class="hxv-/g)||[]).length;
      var hm=txt.match(/(?:^|[^\\d])(\\d{1,2}[:：]\\d{2})/g)||[];
      var bj=txt.indexOf('北京时间')>=0;
      screens.push({s:label,hxv:hxv,hm:hm.slice(0,4),bj:bj,len:txt.length});
    }
    function render(k, tab, tabFn){
      try{
        G.screen=k; G.screenDoc=null;
        if(tab&&tabFn) tabFn(tab);
        if(typeof renderInto==='function') renderInto(); else render();
        scan(k+(tab?':'+tab:''));
      }catch(e){ errs.push(k+(tab?':'+tab:'')+' '+String(e&&e.message||e).slice(0,120)); }
    }
    ['events','league','media','tech'].forEach(function(tb){ render('culture',tb,HX.culture.setTab); });
    ['feed','summary','fx'].forEach(function(tb){ render('dip',tb,HX.diplomacy.setTab); });
    ['overview','stats','ent','chain','bank'].forEach(function(tb){ render('econ',tb,HX.econ.setTab); });
    ['board'].forEach(function(tb){ render('opinion',tb,HX.opinion.setTab); });
    ['cal','people','school','hosp','gap'].forEach(function(tb){ render('soc',tb,HX.society.setTab); });
    ['meet','report','insp','goal'].forEach(function(tb){ render('gov',tb,HX.gov.setTab); });
    ['wx','inc','hist'].forEach(function(tb){ render('weather',tb,HX.weather.setTab); });
    ['natArc','wcenter','ycal','speech'].forEach(function(k){ render(k); });
    res.screens=screens; res.renderErrs=errs;
    res.vizScreens=screens.filter(function(x){return x.hxv>0;}).length;
    res.hourScreens=screens.filter(function(x){return x.hm.length>0||x.bj;}).map(function(x){return x.s+' '+(x.bj?'BJ ':'')+x.hm.join(',');});
    return res;
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,300)};}})()`);
  console.log("SMOKE", JSON.stringify(out).slice(0, 3600));
  const tabs = [["culture","tech"],["culture","league"],["culture","events"],["culture","media"],["dip","fx"],["dip","summary"],["econ","overview"],["econ","stats"],["econ","ent"],["opinion","board"],["soc","cal"],["soc","gap"],["weather","wx"],["weather","hist"],["gov","goal"]];
  try { fs.mkdirSync("_dev/_vizshots", { recursive: true }); } catch (e) { }
  for (const [k, tb] of tabs) {
    await page.eval(`(function(){ G.screen=${JSON.stringify(k)}; G.screenDoc=null; if(${JSON.stringify(k)}==='culture') HX.culture.setTab(${JSON.stringify(tb)}); else if(${JSON.stringify(k)}==='dip') HX.diplomacy.setTab(${JSON.stringify(tb)}); else if(${JSON.stringify(k)}==='econ') HX.econ.setTab(${JSON.stringify(tb)}); else if(${JSON.stringify(k)}==='opinion') HX.opinion.setTab(${JSON.stringify(tb)}); else if(${JSON.stringify(k)}==='soc') HX.society.setTab(${JSON.stringify(tb)}); else if(${JSON.stringify(k)}==='weather') HX.weather.setTab(${JSON.stringify(tb)}); else if(${JSON.stringify(k)}==='gov') HX.gov.setTab(${JSON.stringify(tb)}); if(typeof renderInto==='function') renderInto(); else render(); return true; })()`);
    await page.eval("new Promise(r=>setTimeout(r,150))");
    const p = "_dev/_vizshots/" + k + "_" + tb + ".png";
    await page.shot(p);
  }
  const errs = await page.eval("(window.__pageErrors||[]).slice(0,5)");
  console.log("ERRS", JSON.stringify(errs));
  console.log("SMOKE_DONE");
}
