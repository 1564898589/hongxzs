// 物件行情曲线：逐月模型/起始归一/30 年轨迹平滑与周期/CPI 联动/估值基准/老档兼容/商城行情 UI
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1600)); }
}
export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.rank=4;G.queue=[];return true;})()");
  await page.waitFor("G && window.HX && HX.items");
  const A = await page.eval(`(function(){try{
    var I=HX.items,S=I.ensure(G),out={start:{},hist:{},flat:{}};
    I.CATS.forEach(function(c){
      out.start[c.k]=+I.idx(G,c.k).toFixed(4);
      var h=I.idxHist(G,c.k);
      out.hist[c.k]=h.length;
      var uniq={};h.forEach(function(x){uniq[x.p]=1;});out.flat[c.k]=Object.keys(uniq).length;
    });
    var snap=JSON.stringify(S.idx);
    S.idx={}; S.idx=null; S.idx={};
    var again={};I.CATS.forEach(function(c){again[c.k]=+I.idx(G,c.k).toFixed(6);});
    out.same=JSON.stringify(S.idx)===snap;
    out.again=again;
    return out;
  }catch(e){return {err:e.message};}})()`);
  ok("A1 开局六类行情归一到 1.00，近十二个月历史各 12 点且不是平线", !A.err && Object.keys(A.start).length === 6 &&
    Object.keys(A.start).every(function (k) { return Math.abs(A.start[k] - 1) < 0.002 && A.hist[k] === 12 && A.flat[k] >= 5; }), A);
  ok("A2 同种子同月份重建行情逐位一致（可存读档复现）", !A.err && A.same, A);

  const B = await page.eval(`(function(){try{
    var I=HX.items,S=I.ensure(G),bk={y:G.year,m:G.month};
    S.idx={};
    var series={};
    I.CATS.forEach(function(c){series[c.k]=[];});
    var bad=null;
    for(var y=1;y<=31;y++){
      G.year=y;
      for(var m=1;m<=12;m++){
        G.month=m;
        I.CATS.forEach(function(c){
          var v=I.idx(G,c.k);
          if(!isFinite(v)||v<0.6||v>1.9)bad=c.k+':'+y+'.'+m+'='+v;
          series[c.k].push({y:y,m:m,v:+v.toFixed(4)});
        });
      }
    }
    var stat={};
    I.CATS.forEach(function(c){
      var arr=series[c.k],mn=1e9,mx=-1e9,sumD=0,maxD=0,uniq={},mon={};
      for(var i=0;i<arr.length;i++){
        var v=arr[i].v;mn=Math.min(mn,v);mx=Math.max(mx,v);uniq[v]=1;
        if(i){var d=Math.abs(v-arr[i-1].v);sumD+=d;if(d>maxD)maxD=d;}
        mon[arr[i].m]=(mon[arr[i].m]||0)+v;
      }
      stat[c.k]={min:+mn.toFixed(3),max:+mx.toFixed(3),avgD:+(sumD/(arr.length-1)).toFixed(4),maxD:+maxD.toFixed(3),uniq:Object.keys(uniq).length,
        jan:+(mon[1]/31).toFixed(3),mar:+(mon[3]/31).toFixed(3),jul:+(mon[7]/31).toFixed(3),sep:+(mon[9]/31).toFixed(3)};
    });
    G.year=bk.y;G.month=bk.m;
    return {bad:bad,stat:stat,series300:{wine:series.wine[300].v,lux:series.lux[300].v,collect:series.collect[300].v,daily:series.daily[300].v}};
  }catch(e){return {err:e.message};}})()`);
  ok("B1 30 年逐月推演：六类全程有限且在区间内，有真实波动、不锯齿（月均变幅合理）", !B.err && !B.bad &&
    Object.keys(B.stat).every(function (k) {
      var s = B.stat[k];
      return s.uniq >= 40 && s.avgD >= 0.0015 && s.avgD <= 0.06 && s.maxD <= 0.35 && (s.max - s.min) >= 0.08;
    }), B);
  ok("B2 品类走法分化且有季节性（食品冬高于夏、茶春高于秋）", !B.err && !B.bad &&
    Math.abs(B.series300.wine - B.series300.daily) + Math.abs(B.series300.lux - B.series300.collect) > 0.06 &&
    (B.stat.food.jan - B.stat.food.jul) > 0.015 && (B.stat.tea.mar - B.stat.tea.sep) > 0.015, B);

  const C = await page.eval(`(function(){try{
    var I=HX.items,S=I.ensure(G),bk={y:G.year,m:G.month,cpi:G.macro.nation&&G.macro.nation.cpi,bag:S.bag.slice()};
    if(!G.macro)G.macro={};
    if(!G.macro.nation)G.macro.nation={};
    G.year=1;G.month=1;S.idx={};
    G.macro.nation.cpi=100;
    var g=I.sku['hz-qc'],p100=I.price(G,'wine',g),idx1=I.idx(G,'wine');
    G.macro.nation.cpi=200;
    var p200=I.price(G,'wine',g);
    G.macro.nation.cpi=100;
    var W=HX.wealth._state();W.cash=1e7;W.demand=1e7;
    var r=I.buy(G,'wine','hz-qc',1);
    var it=r.ok?S.bag[0]:null;
    var buyFields=!!it&&typeof it.buyIx==='number'&&typeof it.buyCpi==='number'&&Math.abs(it.buyIx-idx1)<1e-9;
    var v0=it?I.val(G,it):0;
    G.macro.nation.cpi=200;
    var v1=it?I.val(G,it):0;
    G.year=10;G.month=6;
    var ixNow=I.idx(G,'wine'),cpiNow=200/100;
    var fresh=I.val(G,it);
    var ayNow=(G.year*12+G.month-(it.buyY*12+it.buyM))/12;
    var mWine=1+Math.min(ayNow,25)*0.06;
    var exp=Math.round(it.buyP*mWine*(ixNow/it.buyIx)*(cpiNow/it.buyCpi));
    var leg={iid:'LG1',sku:'hz-qc',qty:1,buyP:300,buyY:G.year,buyM:G.month,uses:0,cond:100};
    var vLeg=I.val(G,leg),idxNow=I.idx(G,'wine');
    var expLeg=Math.round(300*0.96*idxNow);
    G.year=bk.y;G.month=bk.m;if(bk.cpi!==undefined)G.macro.nation.cpi=bk.cpi;else delete G.macro.nation.cpi;
    S.bag=bk.bag;
    return {p100:p100,p200:p200,ratio:p200/p100,buyFields:buyFields,v0:v0,v1:v1,fresh:fresh,exp:exp,leg:vLeg,expLeg:expLeg,
      idx:idx1,legOk:Math.abs(vLeg-expLeg)<=1};
  }catch(e){return {err:e.message};}})()`);
  ok("C1 全国 CPI 翻倍，商城售价同比翻倍；买入记下当时行情与 CPI 基准", !C.err &&
    Math.abs(C.ratio - 2) < 0.02 && C.buyFields, C);
  ok("C2 估值按买入基准算相对行情与通胀：CPI 翻倍估值约翻倍；老物件缺基准按旧口径兼容", !C.err &&
    C.v0 > 0 && Math.abs(C.v1 / C.v0 - 2) < 0.02 && Math.abs(C.fresh - C.exp) <= 1 && C.legOk, C);

  const D = await page.eval(`(function(){try{
    var I=HX.items;
    openScreen('items');
    I._setTab('shop');
    var h=String(I.screenHtml());
    var spark=(h.match(/class='iy-spark'/g)||[]).length;
    var pct=(h.match(/[+-]\\d+\\.\\d%/g)||[]).length;
    var dash=(h.match(/stroke-dasharray='2 2'/g)||[]).length;
    return {spark:spark,pct:pct,dash:dash,label:/行情线/.test(h),axis:/基准 100/.test(h)};
  }catch(e){return {err:e.message};}})()`);
  ok("D1 商城行情区：六类小图、涨跌幅、基准虚线、说明文字都在", !D.err && D.spark === 6 && D.pct === 6 && D.dash >= 1 && D.label && D.axis, D);
  ok("D2 全程无脚本异常", page.errors.length === 0, page.errors.slice(0, 5));

  console.log("SUMMARY itemcurve " + pass + "/" + (pass + fail));
  if (fail === 0) console.log("ITEMCURVE ALL OK");
}
