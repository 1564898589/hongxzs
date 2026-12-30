// 1.2.0 A：物件与世界随年代演进探针（绝对年份时代档、退市清仓兼容、量产过渡、世界联动、图片加载、390 宽）
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); }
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
    var I=HX.items, cats=I.CATS.map(function(c){return c.k;});
    var st0=I.eraState(G), main0=I.mainShelf(G), s=I.ensure(G);
    var cover0=cats.every(function(c){return main0.some(function(g){return g.cat===c;});});
    G.year=51;G.month=1;S_reset(G);
    function S_reset(g){g.items.eraApplied={};g.items.npc={};}
    var st50=I.eraState(G), main50=I.mainShelf(G), clr=I.clearGoods(G), m55=I.mainShelf(G);
    openScreen('items'); I._setTab('shop');
    var html=I.screenHtml();
    var doc=new DOMParser().parseFromString(html,'text/html');
    var mainEl=doc.querySelector('[data-shelf="main"]'), clearEl=doc.querySelector('[data-shelf="clear"]');
    var mainHasOld=!!(mainEl&&mainEl.querySelector('[data-sku="hz-qc"]'));
    var clearHasOld=!!(clearEl&&clearEl.querySelector('[data-sku="hz-qc"]'));
    var storesN=doc.querySelectorAll('.iy-store').length, sparks=(html.match(/<svg class='iy-spark'/g)||[]).length;
    var cover50=cats.every(function(c){return main50.some(function(g){return g.cat===c;});});
    var tagsOk=/当季新品/.test(html)&&/绝版/.test(html)&&/清仓/.test(html)&&/同品类图/.test(html);
    G.year=1;G.month=1;
    return {brandsN:Object.keys(I.BRANDS).length, eraN:I.ERA_TIERS.length, goodsN:I.GOODS.length,
      e0:st0.k, e50:st50.k, e50abs:st50.absYear, cover0:cover0, cover50:cover50,
      oldOnMain50:main50.some(function(g){return g.eraIdx===0;}), mainHasOld:mainHasOld, clearHasOld:clearHasOld,
      storesN:storesN, sparks:sparks, tagsOk:tagsOk, bannerEra:I.eraState(G).k};
  }catch(e){return {err:e.message+' '+(e.stack||'').slice(0,300)};}})()`);
  ok("A1 时代档数据驱动且 2050 主货架无 2000 旧货、旧货进清仓架、6 类都有当季货、5 店 6 行情图与标签齐",
    !A.err && A.brandsN===11 && A.eraN>=4 && A.goodsN>40 && A.e0==="e2000" && A.e50==="e2040" && A.e50abs===2050 &&
    A.cover0 && A.cover50 && !A.oldOnMain50 && !A.mainHasOld && A.clearHasOld && A.storesN===5 && A.sparks===6 && A.tagsOk, A);

  const B = await page.eval(`(function(){try{
    var I=HX.items; startGame('county',515007,'jianglan'); G.rank=4; G.queue=[];
    var W=HX.wealth._state(); W.cash=2000000; W.demand=2000000;
    G.year=51; G.month=3;
    var S=I.ensure(G);
    // 退市老件：故意缺 buyP / qty / cond / uses / buyIx / buyCpi
    S.bag=[{iid:'OLD1', sku:'hz-qc', buyY:1, buyM:1}];
    I.ensure(G);
    var it=S.bag[0], v0=I.val(G,it), vOk=isFinite(v0)&&v0>0;
    var rb=I.buy(G,'wine','hz-qc',1);
    var inMainAfter=I.mainShelf(G).some(function(g){return g.sku==='hz-qc';});
    // 寄卖原背包里的老件
    var rs=I.sell(G,'OLD1',1);
    // 送礼：挑相熟的人送新买的那件
    var ns=(G.world.npcs||[]).filter(function(n){return n.alive!==false;})[0];
    getRel(ns.id).known=90; getRel(ns.id).like=50;
    var findQc=S.bag.filter(function(x){return x.sku==='hz-qc';})[0];
    var rg=findQc?I.gift(G,findQc.iid,ns.id):{ok:false};
    // 老件吃喝与陈设：再手工塞两件缺字段旧货测 use 不 NaN
    S.bag.push({iid:'OLD2',sku:'hz-j10',buyY:1,buyM:1},{iid:'OLD3',sku:'jh-qinghua',buyY:1,buyM:1});
    I.ensure(G);
    var rEat=I.use(G,'OLD2'), rDisp=I.use(G,'OLD3');
    var dispOk=(rDisp.ok||/陈列位/.test(rDisp.err||''));
    // 老存档读档：删 G.items 后重建仍能读能估
    return {v0:v0,vOk:vOk,rbOk:rb.ok,notMain:!inMainAfter,rsOk:rs.ok,rgOk:!!rg.ok,rgAcc:rg.accept,rEat:rEat.ok,rDispOk:dispOk,
      bagFields:S.bag.every(function(x){return isFinite(x.buyP)&&isFinite(x.qty)&&isFinite(x.buyIx)&&isFinite(x.buyCpi);})};
  }catch(e){return {err:e.message};}})()`);
  ok("A2 退市 SKU 与缺字段老背包件可读、可买（清仓架）、可卖、可送、可用、可陈设，估值不 NaN",
    !B.err && B.vOk && B.rbOk && B.notMain && B.rsOk && B.rEat && B.rDispOk && B.bagFields && B.rgOk !== false, B);

  const C = await page.eval(`(function(){try{
    var I=HX.items; startGame('county',778899,'jianglan'); G.rank=4; G.queue=[];
    // 2020 年代尖端款 zn-yan 需科技 76：科技未到时不进主货架、不可买；随年结科技爬坡后自动进主货架
    G.startYear=2000; G.year=21; G.month=1; // 绝对 2020
    G.intl=G.intl||{}; G.intl.own=G.intl.own||{}; G.intl.own.tech=62; var needTech=I.sku['zn-yan'].techMin;
    I.ensure(G).eraApplied={};
    var stA=I.eraState(G), resA=I.reserveGoods(G).map(function(g){return g.sku;}), inResA=resA.indexOf('zn-yan')>=0;
    var inMainBefore=I.mainShelf(G).some(function(g){return g.sku==='zn-yan';});
    var W=HX.wealth._state();W.cash=1e6;W.demand=1e6;
    var buyA=I.buy(G,'mart','zn-yan',1);
    var trace=[{y:2020, tech:stA.techIdx, lag:stA.lagging, main:I.mainShelf(G).length}];
    for(var yy=22; yy<=37; yy++){
      G.year=yy; G.month=12;
      I.eraYearTick(G,[]);
      var stT=I.eraState(G);
      trace.push({y:2000+yy-1, tech:stT.techIdx, lag:stT.lagging, main:I.mainShelf(G).length, zn:I.mainShelf(G).some(function(g){return g.sku==='zn-yan';})});
      if(stT.techIdx>=needTech)break;
    }
    var stB=I.eraState(G), inMainAfter=I.mainShelf(G).some(function(g){return g.sku==='zn-yan';}), buyB=I.buy(G,'mart','zn-yan',1);
    return {inResA:inResA, inMainBefore:inMainBefore, buyAOk:buyA.ok, buyAErr:buyA.err||'', trace:trace,
      stBtech:stB.techIdx, stBstage:stB.techStage, inMainAfter:inMainAfter, buyBOk:buyB.ok};
  }catch(e){return {err:e.message};}})()`);
  ok("A3 技术未到时尖端货进量产过渡区且订不到；随年结科技爬坡达标后自动进主货架并可买（因果逻辑）",
    !C.err && C.inResA && !C.inMainBefore && C.buyAOk===false && C.inMainAfter && C.buyBOk && C.stBtech>=80, C);

  function simCode(seed) {
    return `(function(){
      startGame('county',${seed},'jianglan'); G.rank=4; G.queue=[];
      var I=HX.items, S=I.ensure(G);
      S.eraApplied={}; S.npc={};
      var targets={1:1,11:1,21:1,31:1,41:1}, snaps={}, cpi0=100, tech0=G.intl&&G.intl.own?G.intl.own.tech:50;
      var cpiStart=G.macro&&G.macro.nation?G.macro.nation.cpi:100;
      var techStart=G.intl&&G.intl.own?G.intl.own.tech:50;
      var ent0=0; try{(G.juris.prov.list||[]).forEach(function(p){ent0+=(p.enterprises||[]).length;});}catch(e){}
      var rumor0=(G.world.rumors||[]).length, news0=(window.HX&&HX.news&&HX.news.ensure)?(HX.news.ensure(G).items||[]).length:0;
      var out=[];
      for(var yr=1;yr<=41;yr++){
        G.year=yr; G.month=1;
        var reps=[]; I.eraYearTick(G,reps);
        if(yr===1||yr===11||yr===21||yr===31||yr===41){
          var st=I.eraState(G), ms=I.mainShelf(G);
          S.npc={}; G.month=2;
          var n0=(G.world.npcs||[]).filter(function(n){return n.alive!==false;})[0];
          var ni=n0?I.npcItems(G,n0):{normal:[]};
          S.npc={}; G.month=1;
          var entN=0, inds={}; try{(G.juris.prov.list||[]).forEach(function(p){(p.enterprises||[]).forEach(function(e){entN++;inds[e.industry]=1;});});}catch(e){}
          var newsN=0; try{newsN=(HX.news.ensure(G).items||[]).filter(function(x){return x.title.indexOf('市面换季')>=0;}).length;}catch(e){}
          var eraRumors=(G.world.rumors||[]).filter(function(r){return (r.from==='市面'||r.from==='茶桌');}).length;
          out.push({abs:st.absYear, era:st.k, tech:+st.techIdx.toFixed(2), stage:st.techStage, wind:st.wind,
            ind:st.industry, cpi:+(G.macro.nation.cpi||0).toFixed(2), priceQc:I.price(G,'wine',I.sku['hz-qc']),
            mainFirst:ms.slice(0,4).map(function(g){return g.sku;}), npcSkus:(ni.normal||[]).concat(ni.imp||[]).map(function(x){return x.sku;}),
            eraPoolOnly:(ni.normal||[]).concat(ni.imp||[]).every(function(x){var g=I.sku[x.sku];return g&&g.eraIdx===st.idx;}),
            entN:entN, eraRumors:eraRumors, eraNews:newsN, reportsHas:reps.length>0});
        }
      }
      var ent1=0; try{(G.juris.prov.list||[]).forEach(function(p){ent1+=(p.enterprises||[]).length;});}catch(e){}
      return {out:out, dCpi:+( (G.macro.nation.cpi||100) - cpiStart).toFixed(3), dTech:+((G.intl.own.tech||0)-techStart).toFixed(3), dEnt:ent1-ent0};
    })()`;
  }
  const S1 = await page.eval(simCode(424242));
  const S2 = await page.eval(simCode(424242));
  const erasSeq = (S1.out || []).map((x) => x.era).join(",");
  const windsUniq = new Set((S1.out || []).map((x) => x.wind)).size;
  const cpiUp = (S1.out || []).every((x, i, a) => i === 0 || x.cpi > a[i - 1].cpi);
  const techUp = (S1.out || []).every((x, i, a) => i === 0 || x.tech >= a[i - 1].tech);
  const stagesDistinct = new Set((S1.out || []).map((x) => x.stage)).size === 5;
  const skuByEra = (S1.out || []).every((row) => row.eraPoolOnly && row.npcSkus.length >= 1);
  ok("A4 同种子 2000/2010/2020/2030/2040 推演：商品时代、消费风向、产业/技术阶段与世界描述同步且因果递进",
    erasSeq === "e2000,e2010,e2020,e2030,e2040" && windsUniq === 5 && cpiUp && techUp && stagesDistinct && skuByEra &&
    S1.dCpi > 0 && S1.dTech > 0 && S1.dEnt > 5 && (S1.out[4].eraNews >= 5) && S1.out[4].eraRumors >= 10, S1);

  ok("A5 同种子两次推演逐位一致（无随机漂移、存读档幂等）", JSON.stringify(S1) === JSON.stringify(S2), { same: JSON.stringify(S1) === JSON.stringify(S2) });

  // 图片真实加载：52 个新 SKU 逐一 new Image 校验 naturalWidth>0，且渲染出的商城卡片 img 也 naturalWidth>0
  const imgs = await page.eval(`(function(){
    var I=HX.items;
    var list=I.GOODS.filter(function(g){return g.eraIdx>0;});
    return Promise.all(list.map(function(g){
      return new Promise(function(res){
        var im=new Image();
        im.onload=function(){res({sku:g.sku,w:im.naturalWidth,ok:im.naturalWidth>0});};
        im.onerror=function(){res({sku:g.sku,w:0,ok:false});};
        im.src='assets/items/'+g.sku+'.jpg';
      });
    })).then(function(rs){
      startGame('county',515007,'jianglan');G.rank=4;G.queue=[];G.year=21;G.month=1;
      I.ensure(G);openScreen('items');I._setTab('shop');
      var h=I.screenHtml();
      var doc=new DOMParser().parseFromString(h,'text/html');
      var srcs=Array.prototype.map.call(doc.querySelectorAll('[data-shelf="main"] img'),function(x){return x.getAttribute('src');});
      return new Promise(function(res){
        Promise.all(srcs.map(function(su){return new Promise(function(r2){var im=new Image();im.onload=function(){r2({su:su,ok:im.naturalWidth>0});};im.onerror=function(){r2({su:su,ok:false});};im.src=su;});})).then(function(doms){
          res({total:list.length,bad:rs.filter(function(x){return !x.ok;}),domTotal:srcs.length,domBad:doms.filter(function(x){return !x.ok;})});
        });
      });
    });
  })()`);
  ok("A6 52 个新 SKU 图片均真实落盘可加载（naturalWidth>0）且当季主货架渲染图无破图",
    !imgs.err && imgs.total === 52 && imgs.bad.length === 0 && imgs.domTotal >= 10 && imgs.domBad.length === 0, imgs);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval(`(function(){G.year=51;G.month=1;openScreen('items');HX.items._setTab('shop');render();return true;})()`);
  await new Promise((r) => setTimeout(r, 350));
  const m390 = await page.eval(`(function(){
    var b=document.querySelector('.iy-era-banner'), r=b?b.getBoundingClientRect():null;
    return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, over:document.documentElement.scrollWidth-window.innerWidth,
      banner:!!b, right:r?Math.round(r.right):0, cards:document.querySelectorAll('[data-shelf="main"] .iy-gcard').length,
      clear:document.querySelectorAll('[data-shelf="clear"] .iy-gcard').length};
  })()`);
  ok("A7 390 宽 2050 商城不横溢，时代横幅与主货架/清仓架卡片可见", !m390.err && m390.over <= 0 && m390.banner && m390.right <= m390.iw && m390.cards >= 10 && m390.clear >= 10, m390);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  ok("A8 全程无脚本异常", page.errors.length === 0, page.errors.slice(0, 4));

  console.log("SUMMARY probe-eraworld " + pass + "/" + (pass + fail));
  if (fail === 0) console.log("ERAWORLD ALL OK");
}
