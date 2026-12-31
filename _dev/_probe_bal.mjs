// 全玩法数值与逻辑实测探针（金融/股市/房产/家族产业/在押一致性）——只打 FAIL 与 SUMMARY
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8791/index.html";
const EVID = process.env.EVID_OUT || "_dev/_ckpt/bal_evidence.json";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    var BGQ={urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"};
    startGame('county',515007,'P06',null,null,null,BGQ);
    return true;
  })()`);
  await page.waitFor("G && G.world && G.world.npcs.length");

  const results = [];
  const add = (id, name, ok, data) => results.push({ id, name, ok: !!ok, data });
  const run = async (fnBody) => {
    const src = `(function(){
      function stepM(n, cb){
        for(var i=0;i<n;i++){
          G.month++;
          if(G.month>12){G.month=1;G.year++;}
          cb(i);
        }
      }
      function pearson(xs, ys){
        var n=xs.length; if(!n) return 0;
        var mx=0,my=0; for(var i=0;i<n;i++){mx+=xs[i];my+=ys[i];}
        mx/=n;my/=n; var a=0,b=0,c=0;
        for(var j=0;j<n;j++){var dx=xs[j]-mx,dy=ys[j]-my;a+=dx*dy;b+=dx*dx;c+=dy*dy;}
        return (b>0&&c>0)?a/Math.sqrt(b*c):0;
      }
      function fundNavSeries(kind, id, months){
        var W=HX.wealth.ensure(G), nav0=HX.wealth.navOf(W.market,kind,id).nav, prev=nav0, arr=[];
        for(var m=0;m<months;m++){
          G.month++; if(G.month>12){G.month=1;G.year++;}
          HX.wealth.stepMarket(G, G.year*12+G.month-1);
          var nv=HX.wealth.navOf(W.market,kind,id).nav;
          arr.push(prev>0?nv/prev-1:0); prev=nv;
        }
        return arr;
      }
      function custSet(stage){
        G.flags=G.flags||{};
        G.flags.crimeCase={stage:stage||"investigate",y:absYear(),m:G.month,plan:{crimeList:"受贿罪",years:5,fine:10},nextAt:999999};
      }
      function loanRun(kind, amt, term, o){
        G.rank=8; // 确保月收入足够覆盖月供（隔离「收入六成上限」门禁，专测贷款计息合同本身）
        var W=HX.wealth.ensure(G);
        W.demand=2000000; W.cash=100000;
        var r=HX.wealth.applyLoan(G, kind, amt, term, o||{});
        if(!r.ok) return {ok:false, err:r.err};
        var L=W.loans[W.loans.length-1], paidSum=0, months=0;
        for(var i=0;i<term+24 && L.status==="active";i++){
          G.month++; if(G.month>12){G.month=1;G.year++;}
          if(W.demand<100000) W.demand+=500000;
          var l0=W.ledger.length;
          HX.wealth.monthTick(G);
          W.ledger.slice(l0).forEach(function(e){ if(e.ty==="loanpay") paidSum+=e.amt; });
          months++;
        }
        return {ok:true, principal:L.principal, monthly:L.monthly, rate:L.rate, paidSum:Math.round(paidSum*100)/100, months:months, status:L.status, remain:L.remain, arrears:L.arrears||0, paidMo:L.paidMo};
      }
      try{
        var __r = (function(){
          ${fnBody}
        })();
        return __r;
      }catch(e){ return {__err: String(e && (e.stack || e.message || e))}; }
    })()`;
    return page.eval(`simSandbox(function(){ return ${src}; })`);
  };

  /* A. 银行贷款与存款 */
  const a1 = await run(`return loanRun("consumer", 100000, 36, {});`);
  add("A1", "消费贷按合同期数计息还款（非0息提前结清）", a1.ok && a1.paidSum > 106000 && a1.paidMo === 36 && a1.status === "paid", a1);
  const a2 = await run(`return loanRun("mortgage", 500000, 120, {houseCost: 715000});`);
  add("A2", "住房按揭按20年/10年合同真实计息（非0息）", a2.ok && a2.paidSum > 580000 && a2.paidMo === 120, a2);
  const a5 = await run(`
    G.credit && (G.credit.score=800); HX.wealth.ensure(G).credit.score=800;
    var hi=loanRun("consumer", 80000, 36, {});
    HX.wealth.ensure(G).credit.score=640; // loanRate 公式按 score 浮动；但需 >=600
    // 直接重置后测低分利率差（清掉已放款贷款避免月供上限干扰）
    G.wealth.loans=[]; HX.wealth.ensure(G).credit.score=640;
    var lo=loanRun("consumer", 80000, 36, {});
    return {hi:hi.ok?{rate:hi.rate,paid:hi.paidSum}:hi, lo:lo.ok?{rate:lo.rate,paid:lo.paidSum}:lo};
  `);
  add("A5", "征信利率差真实体现到还款总额（高利率多还利息）", a5.hi && a5.lo && a5.lo.rate > a5.hi.rate && a5.lo.paid > a5.hi.paid + 1500, a5);

  const a3 = await run(`
    var W=HX.wealth.ensure(G); W.demand=500000; W.cash=0;
    var start=W.demand+W.cash;
    for(var i=0;i<200;i++){
      var d=HX.wealth.openDeposit(G, 50000, 12);
      if(!d.ok) return {err:"open fail "+i};
      HX.wealth.withdrawDeposit(G, d.d.id);
    }
    var end=HX.wealth.ensure(G).demand+HX.wealth.ensure(G).cash;
    return {start:start, end:end, gain:Math.round((end-start)*100)/100, m:G.month};
  `);
  add("A3", "定期同月随存随取零时间不得刷出正利息", a3.gain <= 0.01, a3);

  /* B. 理财与基金 */
  const b1 = await run(`
    var ids=[["plan","pl2a"],["plan","pl3a"],["plan","pl4a"],["fund","f300"],["fund","fcy"]], out={};
    ids.forEach(function(p){ var r=fundNavSeries(p[0],p[1],240); out[p[1]]={neg:r.filter(function(x){return x<0;}).length, min:Math.min.apply(null,r), max:Math.max.apply(null,r)}; });
    return out;
  `);
  add("B1", "R3/R4理财与股票基金存在真实负收益月（非月月稳赚）", b1.pl3a.neg > 0 && b1.pl4a.neg > 0 && b1.f300.neg > 0, b1);

  const b2 = await run(`
    delete G.stock; HX.stock.ensure(G);
    var W=HX.wealth.ensure(G), prevNav=HX.wealth.navOf(W.market,"fund","f300").nav, prevIdx=HX.stock.ensure(G).idx;
    var fr=[], ir=[];
    for(var m=0;m<120;m++){
      G.month++; if(G.month>12){G.month=1;G.year++;}
      HX.stock.tick(G);
      HX.wealth.stepMarket(G, G.year*12+G.month-1);
      var nv=HX.wealth.navOf(W.market,"fund","f300").nav, iv=HX.stock.ensure(G).idx;
      fr.push(nv/prevNav-1); ir.push(iv/prevIdx-1); prevNav=nv; prevIdx=iv;
    }
    return {corr:pearson(fr,ir)};
  `);
  add("B2", "股票型基金净值与国内股市大盘联动（非独立噪声）", b2.corr > 0.35, b2);

  const b3 = await run(`
    var W=HX.wealth.ensure(G); W.demand=200000;
    var nw0=HX.wealth.netWorth(G);
    for(var i=0;i<50;i++){
      HX.wealth.buyFund(G,"f300",1000);
      HX.wealth.sellFund(G,"f300",1000);
    }
    var nw1=HX.wealth.netWorth(G);
    return {nw0:nw0,nw1:nw1,diff:nw1-nw0};
  `);
  add("B3", "基金同月频繁申赎不得通过净值舍入刷钱", b3.diff <= 1, b3);

  /* C. 房产 */
  const c1 = await run(`
    G.macro=G.macro||{}; G.macro.nation=G.macro.nation||{}; G.macro.nation.inflation=2.5;
    var S=HX.estate.ensure(G), k=Object.keys(S.base)[0], idx0=S.idx[k], vals=[];
    for(var m=0;m<120;m++){
      G.month++; if(G.month>12){G.month=1;G.year++;}
      HX.estate.monthTick(G);
      if(m%12===11) vals.push(S.idx[k]);
    }
    return {k:k, idx0:idx0, idxEnd:S.idx[k], yearly:vals};
  `);
  add("C1", "房价指数随通胀逐年复利变化（不被r2舍入锁死）", c1.idxEnd > 1.12 && c1.idxEnd !== c1.idx0, c1);

  /* D. 在押与司法期间的一致性 */
  const d1 = await run(`
    custSet("investigate");
    var W=HX.wealth.ensure(G), s0=W.demand, l0=W.ledger.length, m0=G.month;
    G.month++; if(G.month>12){G.month=1;G.year++;}
    HX.wealth.monthTick(G);
    var sal=W.ledger.slice(l0).filter(function(e){return e.ty==="salary";}).reduce(function(a,e){return a+e.amt;},0);
    return {custody: playerCustody(), sal: sal};
  `);
  add("D1", "在押立案侦查至判决生效期间停发全额在职工资", d1.custody === true && d1.sal === 0, d1);

  const d2 = await run(`
    custSet("trial");
    W0=HX.wealth.ensure(G); W0.demand=2000000; W0.cash=2000000;
    delete G.stock; HX.stock.ensure(G);
    var sb=HX.stock.buy(G, "DZ01", 100);
    var ln=HX.wealth.applyLoan(G, "consumer", 50000, 24, {});
    var fh=HX.estate.buyHouse(G, {district:1, area:90, deco:0, mort:false});
    var fb=HX.familyBiz.foundFirm(G, "trade", 30000);
    var gl=HX.globe.buy(G, (HX.globe.firms(G).filter(function(f){return f.listed && f.country!=="own";})[0]||{}).id || "", 100);
    return {stockBuy:sb, loan:ln.ok, house:fh.ok, firm:fb.ok, globeBuy:gl};
  `);
  add("D2", "在押期间禁止新开股票仓位/新贷款/买房/创私企/境外买股", !d2.stockBuy.ok && !d2.loan && !d2.house && !d2.firm && !d2.globeBuy.ok, d2);

  const d3 = await run(`
    // 先自由状态买好持仓，再进在押：卖出还债必须仍放行
    W0=HX.wealth.ensure(G); W0.demand=200000; W0.cash=200000;
    delete G.stock; HX.stock.ensure(G);
    var b=HX.stock.buy(G, "DZ01", 100);
    HX.wealth.buyFund(G,"f300",5000);
    custSet("convicted");
    var s=HX.stock.sell(G, "DZ01", 100), sf=HX.wealth.sellFund(G,"f300",5000);
    return {bOk:b.ok, sellStock:s, sellFund:sf.ok, custody:playerCustody()};
  `);
  add("D3", "在押期间仍允许卖出已有持仓变现还债（不卡死）", d3.bOk && d3.sellStock.ok === true && d3.sellFund === true, d3);

  /* E. 国内股市 HX.stock */
  const e1e2 = await run(`
    delete G.stock; HX.stock.ensure(G);
    var S=HX.stock.ensure(G), startAbsY=absYear(), myProv=(G.place2&&G.place2.prov)||WORLD.province;
    for(var m=0;m<120;m++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.stock.tick(G); }
    var seq10=HX.stock.ensure(G).listedSeq||0;
    for(var m2=120;m2<360;m2++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.stock.tick(G); }
    var S2=HX.stock.ensure(G), seq30=S2.listedSeq||0;
    var allIpo=S2.listed.filter(function(c){return c.entId;}).map(function(c){return {prov:c.prov,listed:c.listed};});
    (S2.delistedArc||[]).forEach(function(d){ allIpo.push({prov:d.prov||"",listed:0,arc:true}); });
    // 重新直接从历史台账核对本省占比：在跑的时候记录每次新出现的 entId
    return {myProv:myProv, seq10:seq10, seq30:seq30, newAfterY10:seq30-seq10, listedCur:S2.listed.length, sample:S2.listed.slice(0,5).map(function(c){return {prov:c.prov,id:c.id};})};
  `);
  add("E1", "国内股市30年间新股持续进出（第10-30年不被上限永久锁死）", e1e2.newAfterY10 >= 15, e1e2);
  const e2b = await run(`
    delete G.stock; HX.stock.ensure(G);
    var myProv=(G.place2&&G.place2.prov)||WORLD.province, seen={};
    HX.stock.ensure(G).listed.forEach(function(c){seen[c.id]=1;});
    for(var m=0;m<180;m++){
      G.month++; if(G.month>12){G.month=1;G.year++;}
      HX.stock.tick(G);
      HX.stock.ensure(G).listed.forEach(function(c){ if(!seen[c.id]){ seen[c.id]=1; } });
    }
    // 直接从 S.listed + delistedArc 统计全部有 prov 的 IPO 标的地域
    var S=HX.stock.ensure(G), ipos=S.listed.filter(function(c){return c.entId && c.prov;}), localN=0;
    ipos.forEach(function(c){ if(c.prov===myProv) localN++; });
    var arcProv=0, arcLocal=0;
    (S.delistedArc||[]).forEach(function(a){ var orig=null; arcProv++; });
    return {curIpo:ipos.length, localN:localN, localShare:ipos.length?localN/ipos.length:0, sample:ipos.map(function(c){return c.prov;}).slice(0,15)};
  `);
  add("E2", "新股来源符合界面说明以本省企业为主（>=60%）", e2b.curIpo >= 5 && e2b.localShare >= 0.6, e2b);

  const e3 = await run(`
    delete G.stock; HX.stock.ensure(G);
    // 提高上市活跃度以便拿到 IPO 样本：跑30年
    var S=HX.stock.ensure(G);
    for(var m=0;m<360;m++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.stock.tick(G); }
    var S2=HX.stock.ensure(G), xs=[], ys=[];
    S2.listed.filter(function(c){return c.entId && S2.hist[c.id] && S2.hist[c.id].length>=13;}).forEach(function(c){
      var h=S2.hist[c.id], n=h.length;
      // hist 保留72个月；用相邻12个月收益粗测当期价格对利润变动的响应不够（EPS一年一变）
    });
    // 直接做受控对照实验：固定通胀，操纵两只 IPO 企业利润一涨一跌，比较 24 个月后价格相对基准的差异
    return {ipoN:S2.listed.filter(function(c){return c.entId;}).length};
  `);
  // 用受控配对实验测 E3：同一市场同一段时间，两家不同 IPO 公司一家利润×4、一家利润×0.25，比较 12 个月累计涨幅差
  const e3c = await run(`
    function onePair(seed){
      G.seed=seed; delete G.stock; var S=HX.stock.ensure(G);
      // 手工植入两只 entId 新股以便立即进入财务绑定，不靠抽签等年份
      var rows=(G.juris.prov.list||[]).filter(function(r){return !r.isNation && r.enterprises && r.enterprises.length>=2;});
      var r0=rows[0], e1=r0.enterprises[0], e2=r0.enterprises[1];
      e1.status="active"; e1.stage="mature"; e1.profit=20000; e1.revenue=80000;
      e2.status="active"; e2.stage="mature"; e2.profit=20000; e2.revenue=80000;
      function mk(id, en, code){ return {id:id, code:code, name:en.name, sector:"装备制造", px0:10, eps0:0.5, sh:1, pay:0.3, beta:1, listed:2020, entId:en.id, prov:r0.name}; }
      var c1=mk("IP901",e1,"东字 9901"), c2=mk("IP902",e2,"东字 9902");
      S.listed.push(c1,c2);
      S.px[c1.id]=10; S.px[c2.id]=10; S.eps[c1.id]=0.5; S.eps[c2.id]=0.5; S.rev[c1.id]=80000; S.rev[c2.id]=80000;
      S.hist[c1.id]=[10]; S.hist[c2.id]=[10]; S.ohlc[c1.id]=[]; S.ohlc[c2.id]=[];
      // 对齐到12月，下一步进1月触发年报EPS更新，再跑11个月让估值反应
      G.month=12;
      for(var m=0;m<24;m++){
        G.month++; if(G.month>12){G.month=1;G.year++;}
        if(m===12){ e1.profit=80000; e2.profit=5000; } // 第2年起利润一翻4倍、一跌75%
        HX.stock.tick(G);
      }
      return {r1:S.px[c1.id]/10-1, r2:S.px[c2.id]/10-1, eps1:S.eps[c1.id], eps2:S.eps[c2.id]};
    }
    var pairs=[];
    [11,23,37,51,69,83,101,127,149,173].forEach(function(sd){ pairs.push(onePair(sd)); });
    var avgDiff=pairs.reduce(function(a,p){return a+(p.r1-p.r2);},0)/pairs.length;
    return {avgDiff:avgDiff, sample:pairs.slice(0,3)};
  `);
  add("E3", "股价真实响应企业利润增减（高利润增长股显著跑赢利润崩塌股）", e3c.avgDiff > 0.2 && !isNaN(e3c.avgDiff), e3c);

  const e4 = await run(`
    // 除息套利超额：每年11月买入股息率最高的一只，1月派息后卖出，跟同期综指涨幅比
    delete G.stock; HX.stock.ensure(G);
    var W=HX.wealth.ensure(G), ex=[], yields=[];
    for(var yr=0; yr<25; yr++){
      for(var m=0;m<11;m++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.stock.tick(G); }
      // 现在位于某月，把月份调到11月末（确保下一 tick 是 abs%12===0 的1月步）
      // abs = ay*12 + m - 1；1月 abs = ay*12 => 前一步 abs = ay*12 - 1（即11月）——注意 curAbs 的 0 基：month=12 时 curAbs=ay*12+11！
      // 直接对齐到“下一次 stepOne 的 abs % 12 === 1（即非派息月）”对照，以及 abs%12===0（派息步）
      while(((G.year*12 + G.month - 1) + 1) % 12 !== 0){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.stock.tick(G); }
      var S=HX.stock.ensure(G);
      var best=null, bestY=-1;
      HX.stock.all(S).forEach(function(c){
        if(S.status[c.id]==="delisted" || (S.halt[c.id]||0) > (G.year*12+G.month-1)) return;
        var d=(S.div[c.id]||0)/S.px[c.id];
        if(d>bestY){bestY=d; best=c;}
      });
      if(best){
        W.demand+=500000;
        var cash0=W.demand, idx0=S.idx;
        var buy=HX.stock.buy(G, best.id, 10000);
        G.month++; if(G.month>12){G.month=1;G.year++;} HX.stock.tick(G);
        var sell=HX.stock.sell(G, best.id, 10000);
        var totRet=(W.demand-cash0)/buy.amt; // 净收益/买入总成本（卖出已回活期）
        var idxRet=S.idx/idx0-1;
        if(buy.ok && sell.ok){ ex.push(totRet-idxRet); yields.push(bestY); }
      }
    }
    var alpha=ex.reduce(function(a,b){return a+b;},0)/(ex.length||1);
    var ay=yields.reduce(function(a,b){return a+b;},0)/(yields.length||1);
    return {n:ex.length, alpha:alpha, avgYield:ay, ratio: ay>0? alpha/ay : 0};
  `);
  add("E4", "国内股市派息做除息、年底买1月卖无无风险超额股息", e4.n >= 20 && e4.avgYield > 0.005 && e4.alpha < 0.04, e4);

  /* F. 全球股市 HX.globe */
  const f1 = await run(`
    var st=HX.globe._state(G);
    var f=st.firms.filter(function(x){return x.listed && x.status==="active" && x.country!=="own" && st.macro[x.country];})[0];
    if(!f) return {noFirm:true};
    var W=HX.wealth.ensure(G); W.demand+=5000000;
    var m=st.macro[f.country], oSan=m.sanction, oCtl=m.control, oWar=m.war;
    m.sanction=true; m.control="严格管制";
    var rSanc=HX.globe.buy(G, f.id, 100);
    m.sanction=false; m.control="严格管制";
    var rCtl=HX.globe.buy(G, f.id, 100);
    m.sanction=oSan; m.control=oCtl;
    return {firm:f.name, sancOk:!!rSanc.ok, sancErr:rSanc.err||"", ctlOk:!!rCtl.ok, ctlErr:rCtl.err||"", origControl:oCtl};
  `);
  add("F1", "制裁国或严格资本管制下禁止随意新买其外国股票", !f1.sancOk && !f1.ctlOk, f1);

  const f2 = await run(`
    // globe 除息套利：每年12月末买股息率高的外国股，1月 annualStep 派息后卖出，对比同期本所股指涨幅
    var st=HX.globe._state(G), W=HX.wealth.ensure(G), ex=[], ys=[];
    // 先推进到12月末（下一个月 tick 是 month=1）
    for(var guard=0; guard<24 && (G.month!==12); guard++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.globe.tick(G); }
    for(var yr=0; yr<16; yr++){
      if(G.month!==12){ for(var k=0;k<11;k++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.globe.tick(G); } }
      var cands=st.firms.filter(function(f){ return f.listed && f.status==="active" && f.country!=="own" && f.eps>0 && f.dps>0 && !(f.halted>0); });
      cands.sort(function(a,b){return (b.dps/b.price)-(a.dps/a.price);});
      var f=cands[0];
      if(f){
        W.demand+=2000000;
        var cash0=W.demand, exId=f.ex, exObj=st.ex.filter(function(e){return e.id===exId;})[0], idx0=exObj?exObj.index:0;
        var b=HX.globe.buy(G, f.id, 10000);
        var l0=W.ledger.length;
        G.month++; if(G.month>12){G.month=1;G.year++;} HX.globe.tick(G);
        var divIn=W.ledger.slice(l0).filter(function(e){return e.ty==="glbdiv";}).reduce(function(a,e){return a+e.amt;},0);
        var s=HX.globe.sell(G, f.id, 10000);
        var exIdx=st.ex.filter(function(e){return e.id===exId;})[0];
        if(b.ok && s.ok){
          var netGain=(W.demand-cash0);
          var capOut=b.amt;
          var idxRet=exIdx && idx0? (exIdx.index/idx0-1) : 0;
          ex.push(netGain/capOut - idxRet);
          ys.push(divIn>0?divIn/capOut:0);
        }
      }
      // 推进到下一个12月
      for(var m2=0;m2<11;m2++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.globe.tick(G); }
    }
    var alpha=ex.reduce(function(a,b){return a+b;},0)/(ex.length||1);
    var avgY=ys.reduce(function(a,b){return a+b;},0)/(ys.length||1);
    return {n:ex.length, alpha:alpha, divInYield:avgY, ratio: avgY>0? alpha/avgY : -1};
  `);
  add("F2", "全球股市派息做除息调整（文案写除权股价与权益须调整）", f2.n >= 10 && f2.divInYield > 0.002 && f2.ratio < 0.4, f2);

  const f3 = await run(`
    // 买外国股后 netWorth 必须把境外持仓市值并进来（不能买10万净资产就蒸发10万）
    var st=HX.globe._state(G);
    var f=st.firms.filter(function(x){return x.listed && x.status==="active" && x.country!=="own" && x.price>1;})[0];
    var W=HX.wealth.ensure(G); W.demand=5000000;
    // 确保目标不在停牌、交易所能交易
    f.halted=0; var ex=st.ex.filter(function(e){return e.id===f.ex;})[0]; if(ex){ex.haltedAll=false; ex.status="open";}
    var nw0=HX.wealth.netWorth(G);
    var b=HX.globe.buy(G, f.id, 1000);
    var nw1=HX.wealth.netWorth(G);
    var afterBuyDrop=nw0-nw1; // 只应损失手续费等（几十元），不应损失全部本金
    HX.globe.sell(G, f.id, 1000);
    return {buyOk:!!b.ok, amt:b.amt||0, nwDrop:Math.round(afterBuyDrop*100)/100};
  `);
  add("F3", "境外股票买入后持仓市值并入个人净资产（不凭空蒸发本金）", f3.buyOk && f3.nwDrop < Math.max(50, f3.amt*0.01), f3);

  /* G. 家族产业 */
  const g1 = await run(`
    var FB=HX.familyBiz, B=FB.ensure(G), W=HX.wealth.ensure(G);
    W.demand+=200000;
    var fd=FB.fundDeposit(G, 50000);
    // 人为制造 lastM 落后 6 个月（公历月序号）
    B.lastM = absYear()*12 + G.month - 6;
    var n0=B.fund.retHist.length, mEndBefore=B.lastM;
    FB.monthTick(G);
    return {depOk:fd.ok, bal:B.fund.balance, added:B.fund.retHist.length-n0, monthsSettled:B.lastM-mEndBefore};
  `);
  add("G1", "家族产业月结跨月补算不漏月（补齐全部未结月份）", g1.added === 6 && g1.monthsSettled === 6, g1);

  const g2 = await run(`
    var FB=HX.familyBiz, W=HX.wealth.ensure(G);
    W.demand+=5000000;
    var rf=FB.foundFirm(G, "tech", 50000, "测科技甲");
    var f1=rf.firm; // 家人自营（不混入经理人薪资），跑60个月看高风险行业是否有亏损月
    var negMonths=0, minProfit=0;
    for(var m=0;m<60;m++){
      G.month++; if(G.month>12){G.month=1;G.year++;}
      FB.monthTick(G);
      var cur=(FB.ensure(G).firms.filter(function(x){return x.id===f1.id;})[0]);
      if(!cur){ break; }
      if(cur.lastProfit<0) negMonths++;
      if(cur.lastProfit<minProfit) minProfit=cur.lastProfit;
    }
    var still=FB.ensure(G).firms.filter(function(x){return x.id===f1.id;})[0];
    return {negMonths:negMonths, minProfit:Math.round(minProfit*100)/100, alive:!!still, lastProfit:still?still.lastProfit:null};
  `);
  add("G2", "高风险行业存在真实经营亏损波动（行业risk参数不是摆设）", g2.negMonths > 0, g2);

  const g3 = await run(`
    var FB=HX.familyBiz, W=HX.wealth.ensure(G);
    W.demand+=5000000;
    var r=FB.foundFirm(G, "catering", 20000, "测饭庄经理人");
    var f=r.firm;
    FB.toggleManager(G, f.id); // 聘职业经理人
    var p0=f.profit;
    for(var m=0;m<12;m++){ G.month++; if(G.month>12){G.month=1;G.year++;} FB.monthTick(G); }
    var cur=FB.ensure(G).firms.filter(function(x){return x.id===f.id;})[0];
    return {startCap:f.capital, alive:!!cur, totalProfit12:cur?cur.totalProfit:"bankrupt", cash12:cur?cur.cash:null};
  `);
  add("G3", "小本金企业聘职业经理人不会仅因薪资下限必亏破产", g3.alive && g3.totalProfit12 > -2000, g3);

  const g4 = await run(`
    var FB=HX.familyBiz, W=HX.wealth.ensure(G);
    G.ended=null; W.demand+=2000000;
    FB.fundDeposit(G, 600000); // 家族基金规模超 50 万
    G.hidden.discipline=10;
    for(var m=0;m<12;m++){ G.month++; if(G.month>12){G.month=1;G.year++;} FB.monthTick(G); }
    return {disc: G.hidden.discipline, val: FB.value(G), conflictLine: FB.CONFLICT_LINE};
  `);
  add("G4", "在职期间超规模家族产业利益冲突有实质纪律风险（非每年只+1）", g4.disc >= 14, g4);

  writeFileSync(EVID, JSON.stringify(results, null, 2), "utf8");
  let pass = 0;
  for (const r of results) {
    if (r.ok) pass++;
    else console.log(`FAIL ${r.id} ${r.name} :: ${JSON.stringify(r.data).slice(0, 600)}`);
  }
  console.log(`SUMMARY ${pass}/${results.length}`);
}
