// probe-annc.mjs —— 1.0.0 官方公告系统验收探针
// 用法：node _dev/cdp.mjs _dev/probe-annc.mjs
let bad = 0, pass = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
  else { bad++; console.log("FAIL " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
}
const SUMMARY = () => console.log("SUMMARY " + pass + "/" + (pass + bad));

export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start') && window.HX && HX.announce");
  await page.waitFor("typeof HX_ANNOUNCEMENTS !== 'undefined'");

  // AN-1 版本体系与公告数据结构
  const A1 = await page.eval(`(function(){try{
    var data=HX_ANNOUNCEMENTS, pub=data.filter(function(x){return x&&x.published===true;});
    var a=pub[0]||{};
    var need=['id','version','title','category','date','body','pinned','published','isNew'];
    var miss=need.filter(function(k){return a[k]===undefined;});
    return {ver:GAME_VERSION,rel:GAME_RELEASE,pv:playerVersion(),n:data.length,pubN:pub.length,miss:miss,
      a:{id:a.id,version:a.version,title:a.title,category:a.category,date:a.date,pinned:a.pinned,published:a.published,isNew:a.isNew,important:a.important,bodyLen:(a.body||[]).length},
      first0:(function(){for(var i=0;i<pub.length;i++)if(pub[i].version==="1.0.0")return {published:pub[i].published,pinned:pub[i].pinned,important:pub[i].important,bodyLen:(pub[i].body||[]).length};return null;})(),
      pn0:(typeof PATCHNOTES!=='undefined'&&PATCHNOTES[0])?PATCHNOTES[0].v:null,
      pnHist:(typeof PATCHNOTES!=='undefined')?PATCHNOTES.filter(function(x){return x&&/^0\\.93\\./.test(x.v);}).length:0,
      pnLen:(typeof PATCHNOTES!=='undefined')?PATCHNOTES.length:-1,oldIds:pub.filter(function(x){return !/^\\d+\\.\\d+\\.\\d+$/.test(String(x.version));}).length,
      saveVer:(typeof SAVE_DATA_VERSION!=='undefined')?SAVE_DATA_VERSION:null,
      pNotes:(typeof playerNotes==='function')?playerNotes()[0].v:null};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-1 当前版本号统一、最新公告数据结构齐备、首发公告保留置顶、旧开发记录与旧版本公告已清出游戏文件",
    !A1.err && /^1\.\d+\.\d+$/.test(A1.ver) && A1.rel === A1.ver && A1.pv === A1.ver && A1.pn0 === A1.ver
      && A1.pubN >= 1 && A1.oldIds === 0 && A1.miss.length === 0 && A1.a.version === A1.ver && A1.a.published === true
      && A1.a.isNew === true && A1.a.category === 'release' && A1.a.bodyLen >= 1
      && A1.first0 && A1.first0.published === true && A1.first0.pinned === true && A1.first0.important === true && A1.first0.bodyLen >= 8
      && A1.pnHist === 0 && A1.pnLen >= 1 && A1.saveVer === 3 && A1.pNotes === A1.ver, A1);

  // AN-2 数据文件同步（published.json 与运行时数据一致）
  const A2 = await page.eval(`(async function(){try{
    var r=await fetch('_dev/announcements/published.json',{cache:'no-store'});
    var j=await r.json();
    return {same:JSON.stringify(j)===JSON.stringify(HX_ANNOUNCEMENTS), n:j.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-2 运行时公告数据与源文件 _dev/announcements/published.json 完全一致",
    !A2.err && A2.same === true && A2.n >= 1, A2);

  // AN-3 入局页：新公告条、无旧公告框、无旧版本号/开发期提示
  const A3 = await page.eval(`(function(){try{
    var strip=document.querySelector('.annc-strip');
    var txt=document.body.innerText||'';
    return {strip:!!strip, stripTxt:strip?strip.innerText.replace(/\\s+/g,' ').slice(0,120):'',
      oldPn:!!document.querySelector('.pn'), heroVer:(document.querySelector('.hero-ver')||{}).textContent||'',
      hasOldVer:/0\\.93\\./.test(txt), hasDevHint:/开发期|测试版|内测|逐版记录|开发日志/.test(txt),
      hasOfficial:/官方公告/.test(strip?strip.innerText:'')};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-3 入局页展示当前官方公告条，旧公告框与旧版本号/开发提示不再出现",
    !A3.err && A3.strip && A3.hasOfficial && new RegExp('^v' + A1.ver.replace(/\./g,'\\.') + '$').test(A3.heroVer) && !A3.oldPn
      && !A3.hasOldVer && !A3.hasDevHint, A3);

  // AN-4 新公告标识与已读记录
  const A4a = await page.eval(`(function(){try{
    var A=HX.announce, pill=document.querySelector('.annc-strip [data-annc-newpill]');
    var before={un:A.unreadCount(), pillDisp:pill?getComputedStyle(pill).display:'', read:A.isRead(A.latest().id)};
    A.open('latest');
    var ov=document.getElementById('hxAncOv'), vis=ov&&getComputedStyle(ov).display!=='none';
    var after={un:A.unreadCount(), read:A.isRead(A.latest().id), stored:JSON.parse(localStorage.getItem('hx-annc-read-v1')||'[]'),
      tabs:Array.prototype.map.call(document.querySelectorAll('.annc-tab'),function(b){return b.textContent.trim();}),
      detail:(document.querySelector('.annc-detail')||{}).innerText||'',
      compat:(document.querySelector('.annc-compat')||{}).innerText||'',
      compatCls:(document.querySelector('.annc-compat')||{}).className||'',
      compatBorder:(document.querySelector('.annc-compat')?getComputedStyle(document.querySelector('.annc-compat')).borderLeftWidth:''),
      title:(document.querySelector('.annc-d-title')||{}).textContent||'',
      meta:(document.querySelector('.annc-d-meta')||{}).innerText||'',
      heads:document.querySelectorAll('.annc-article .annc-h').length,
      lists:document.querySelectorAll('.annc-article .annc-ul').length,
      strongs:document.querySelectorAll('.annc-article strong').length,
      paras:document.querySelectorAll('.annc-article .annc-p').length};
    return {before:before, vis:vis, after:after};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-4 公告中心打开：最新公告默认展示、新标识已读后消失并落盘、正文含标题/段落/分节/列表/重点",
    !A4a.err && A4a.before.un >= 1 && A4a.before.pillDisp !== "none" && A4a.before.read === false
      && A4a.vis === true && A4a.after.un === A4a.before.un - 1 && A4a.after.read === true
      && A4a.after.stored.indexOf(A1.a.id) >= 0
      && A4a.after.tabs.join("|") === "最新公告|版本更新|历史公告"
      && A4a.after.title.indexOf(A1.ver) >= 0 && A4a.after.meta.indexOf("v" + A1.ver) >= 0
      && A4a.after.heads >= 3 && A4a.after.lists >= 3 && A4a.after.paras >= 1, {before:A4a.before, title:A4a.after.title, meta:A4a.after.meta, stored:A4a.after.stored, heads:A4a.after.heads,lists:A4a.after.lists,strongs:A4a.after.strongs,paras:A4a.after.paras});

  // AN-5 存档兼容性突出展示
  ok("AN-5 存档兼容性单独成块突出提示（左侧色条 + 独立标题）",
    !A4a.err && /存档兼容性说明/.test(A4a.after.compat) && /1\.0\.0/.test(A4a.after.compat)
      && /st-/.test(A4a.after.compatCls) && parseFloat(A4a.after.compatBorder) >= 2, {cls:A4a.after.compatCls, bw:A4a.after.compatBorder, txt:A4a.after.compat.slice(0,60)});

  // AN-6 分类视图、筛选与详情切换
  const A6 = await page.eval(`(function(){try{
    var A=HX.announce, out={};
    A.setTab('updates'); out.updN=document.querySelectorAll('.annc-item').length;
    out.updCat=Array.prototype.map.call(document.querySelectorAll('.annc-item .annc-cat'),function(x){return x.textContent;});
    A.setTab('history'); out.hisN=document.querySelectorAll('.annc-item').length;
    A.setFilter('ver','1.0.0'); out.verN=document.querySelectorAll('.annc-item').length;
    A.setFilter('ver',''); A.setFilter('year','2026'); out.yearN=document.querySelectorAll('.annc-item').length;
    A.setFilter('year','1999'); out.emptyTxt=(document.querySelector('.annc-list .annc-empty')||{}).textContent||'';
    A.setFilter('year','');
    A.setTab('latest');
    var item=document.querySelector('.annc-item');
    if(item)item.click();
    out.detailId=(document.querySelector('.annc-detail')||{}).getAttribute?document.querySelector('.annc-detail').getAttribute('data-annc-detail'):'';
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-6 最新公告/版本更新/历史公告视图与按版本、按时间筛选可用，详情可切换",
    !A6.err && A6.updN >= 1 && A6.hisN >= 1 && A6.verN === 1 && A6.yearN >= 1
      && /没有公告/.test(A6.emptyTxt) && /^RL-/.test(A6.detailId), A6);

  // AN-7 未发布草稿不进入玩家界面
  const A7 = await page.eval(`(function(){try{
    var A=HX.announce, draft={id:'RL-draft-test',version:'1.0.1',title:'未发布草稿',category:'update',date:'2026-12-29',summary:'草稿',pinned:false,published:false,isNew:true,body:[{p:'草稿正文'}]};
    HX_ANNOUNCEMENTS.push(draft);
    var inList=A.published().some(function(x){return x.id==='RL-draft-test';});
    A.open('RL-draft-test');
    var shown=(document.querySelector('.annc-d-title')||{}).textContent||'';
    var ok1=A.open('latest'); var latestTitle=(document.querySelector('.annc-d-title')||{}).textContent||'';
    HX_ANNOUNCEMENTS.pop();
    return {inList:inList, shown:shown, latestTitle:latestTitle};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-7 published=false 的草稿不会出现在列表、也不会被直接打开",
    !A7.err && A7.inList === false && A7.shown.indexOf("未发布草稿") < 0 && A7.latestTitle.indexOf(A1.ver) >= 0, A7);

  // AN-8 关闭浮层与移动端适配
  const A8a = await page.eval(`(function(){try{
    HX.announce.close();
    var ov=document.getElementById('hxAncOv');
    return {hidden:!ov||getComputedStyle(ov).display==='none'};
  }catch(e){return {err:String(e)};}})()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("window.dispatchEvent(new Event('resize'))");
  const A8b = await page.eval(`(function(){try{
    var A=HX.announce; A.open('history');
    var side=document.querySelector('.annc-side'), read=document.querySelector('.annc-read');
    var listVis=getComputedStyle(side).display!=='none', readVis=getComputedStyle(read).display!=='none';
    var it=document.querySelector('.annc-item'); if(it)it.click();
    var readVis2=getComputedStyle(document.querySelector('.annc-read')).display!=='none';
    var sideVis2=getComputedStyle(document.querySelector('.annc-side')).display!=='none';
    var back=document.querySelector('.annc-back'), backVis=back?getComputedStyle(back).display!=='none':false;
    var shellW=document.querySelector('.annc-shell').getBoundingClientRect().width;
    if(back)back.click();
    var listBack=getComputedStyle(document.querySelector('.annc-side')).display!=='none';
    var vw=window.innerWidth;
    A.close();
    return {listVis:listVis, readVis:readVis, readVis2:readVis2, sideVis2:sideVis2, backVis:backVis, shellW:shellW, listBack:listBack, vw:vw};
  }catch(e){return {err:String(e)};}})()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  await page.eval("window.dispatchEvent(new Event('resize'))");
  ok("AN-8 关闭浮层正常；手机端列表/详情单列切换、返回按钮可用、面板满宽",
    !A8a.err && A8a.hidden && !A8b.err && A8b.listVis && !A8b.readVis && A8b.readVis2 && !A8b.sideVis2
      && A8b.backVis && A8b.listBack && A8b.shellW >= A8b.vw - 8, A8b);

  // AN-9 重要更新一次性提醒：只提醒一次；已读不再提醒；自动化环境不弹
  const A9 = await page.eval(`(function(){try{
    var A=HX.announce; localStorage.clear();
    var autoNoShow=(function(){A.maybeRemind();return !document.getElementById('hxAncRem');})();
    A.state.forceRemind=true;
    A.maybeRemind();
    var first=!!document.getElementById('hxAncRem');
    var rem=JSON.parse(localStorage.getItem('hx-annc-reminded-v1')||'[]');
    A.closeReminder();
    A.maybeRemind();
    var second=!!document.getElementById('hxAncRem');
    localStorage.clear(); A.published().forEach(function(x){if(x.important)A.markRead(x.id);}); A.maybeRemind();
    var readNo=!!document.getElementById('hxAncRem');
    A.state.forceRemind=false;
    return {autoNoShow:autoNoShow, first:first, rem:rem, second:second, readNo:readNo};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-9 重要更新仅首次启动提醒一次、已读/已提醒不再重复，自动化环境不强制弹窗",
    !A9.err && A9.autoNoShow === true && A9.first === true && A9.rem.length >= 1
      && A9.second === false && A9.readNo === false, A9);

  // AN-10 1.0.0 首发公告内容完整、不夸大、不泄露内部编号
  const A10 = await page.eval(`(function(){try{
    var a=HX.announce.published().filter(function(x){return x.version==='1.0.0';})[0]||{};
    var txt=(a.title||'')+'\\n'+(a.summary||'')+'\\n'+(a.body||[]).map(function(b){return b.h||b.p||b.quote||(b.list||[]).join('')||b.sig||'';}).join('\\n');
    var must=['正式版','关于这款游戏','你可以体验什么','电脑与手机','存档与体验说明','开发目标','后续维护','感谢','出身','存档','1.0.0'];
    var miss=must.filter(function(k){return txt.indexOf(k)<0;});
    return {miss:miss, len:txt.length, hasOld:/0\\.93\\./.test(txt), hasInternal:/PATCHNOTES|HX\\.|GAME_VERSION|内部开发/.test(txt)};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-10 1.0.0 首发公告章节与要点齐全、不出现内部编号或内部实现名",
    !A10.err && A10.miss.length === 0 && A10.len > 1200 && !A10.hasOld && !A10.hasInternal, A10);

  // AN-11 进入游戏：顶栏/主界面入口、手册这一版、游戏内无旧版本号
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen !== undefined && document.querySelector('.topbar')");
  const A11 = await page.eval(`(function(){try{
    var tb=document.querySelector('.tb-annc-btn');
    /* V21-4：低频入口（含官方公告）默认收进导航「更多」，先点开再核对其在导航内可达 */
    var nb=document.getElementById('navbar');
    if(nb&&nb.classList.contains('nav-folded')&&!nb.classList.contains('nav-unfold')){
      var mb=nb.querySelector('.nav-more'); if(mb)mb.click();
    }
    var navTxt=(document.getElementById('navbar')||{}).innerText||'';
    var bodyTxt=document.body.innerText||'';
    if(tb)tb.click();
    var opened=!!(document.getElementById('hxAncOv')&&getComputedStyle(document.getElementById('hxAncOv')).display!=='none');
    var latestTitle=(document.querySelector('.annc-d-title')||{}).textContent||'';
    HX.announce.close();
    openScreen('handbook');
    var hb=(document.querySelector('.hb')||{}).innerText||'';
    var hbHtml=(typeof hbVerBody==='function')?hbVerBody():'';
    var hbVer=hbHtml.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
    return {tb:!!tb, navHas:/官方公告/.test(navTxt), opened:opened, latestTitle:latestTitle,
      hasOldInGame:/0\\.93\\./.test(bodyTxt), hbVer:hbVer, hbHasOld:/0\\.93\\./.test(hb+' '+hbHtml)};
  }catch(e){return {err:String(e)};}})()`);
  ok("AN-11 游戏内顶栏「公告」与主界面「官方公告」入口可用，手册「这一版」读当前版本公告，游戏内无旧版本号",
    !A11.err && A11.tb && A11.navHas && A11.opened && A11.latestTitle.indexOf(A1.ver) >= 0
      && !A11.hasOldInGame && A11.hbVer.indexOf(A1.ver) >= 0 && !A11.hbHasOld, A11);

  // AN-12 运行期无脚本错误
  ok("AN-12 全流程 page.errors 为空", page.errors.length === 0, page.errors.slice(0, 3));
  SUMMARY();
}
