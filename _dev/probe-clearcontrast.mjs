export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info === undefined ? {} : info).slice(0, 900)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world");

  await page.eval(`(function(){ window.__cr98=function(el){
    function parse(c){var m=(c||'').match(/rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+))?\\s*\\)/);if(!m)return {r:255,g:255,b:255,a:0};return {r:+m[1],g:+m[2],b:+m[3],a:m[4]===undefined?1:+m[4]};}
    function blend(f,b){var a=f.a+b.a*(1-f.a);return {r:(f.r*f.a+b.r*b.a*(1-f.a))/a,g:(f.g*f.a+b.g*b.a*(1-f.a))/a,b:(f.b*f.a+b.b*b.a*(1-f.a))/a,a:a};}
    function lum(c){function f(x){x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);}return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b);}
    var bg={r:255,g:255,b:255,a:1},ch=[],e=el;while(e&&e.nodeType===1){ch.push(e);e=e.parentElement;}
    for(var i=ch.length-1;i>=0;i--){var c=parse(getComputedStyle(ch[i]).backgroundColor);if(c.a>0)bg=blend(c,bg);}
    var s=getComputedStyle(el), fg=parse(s.color); fg.a*=parseFloat(s.opacity||'1');
    var f2=blend(fg,bg), l1=lum(f2), l2=lum(bg);
    return {cr:Math.round((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)*100)/100, op:s.opacity, fg:s.color};
  }; return true; })()`);

  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.98';})[0])||null;
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||''};
  })()`);
  ok("A1 版本与清读公告", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.98" && A.name === "清读" && A.lead.endsWith("。"), A);

  const B = await page.eval(`(function(){
    G.screen='budget'; render();
    var spans=Array.from(document.querySelectorAll('#app span')).filter(function(e){return /部门$/.test((e.textContent||'').trim()) && e.style.color && e.children.length===0;});
    var r1=spans.length?window.__cr98(spans[0]):null;
    var divs=Array.from(document.querySelectorAll('#app div')).filter(function(e){return (e.textContent||'').trim().indexOf('当前草案与执行中的比例完全一致')===0;});
    var r2=divs.length?window.__cr98(divs[0]):null;
    return {spanCount:spans.length, r1:r1, divCount:divs.length, r2:r2};
  })()`);
  ok("B1 预算两处说明对比度 >6 且标签不拆透明", B.spanCount > 0 && B.r1.cr > 6 && B.r1.op === "1" && B.divCount > 0 && B.r2.cr > 6 && B.r2.op === "1", B);

  const C = await page.eval(`(function(){
    G.screen='items'; render();
    var els=Array.from(document.querySelectorAll('#app div')).filter(function(e){var t=(e.textContent||'');return t.indexOf('五家店 · 六类货')===0 || t.indexOf('登门带什么、送谁收不收')===0;});
    var rs=els.map(function(e){return window.__cr98(e);});
    return {n:els.length, rs:rs};
  })()`);
  ok("C1 物件商城副标题与说明均不透明且对比度 >6", C.n >= 2 && C.rs.every(x => x.op === "1" && x.cr > 6), C);

  const D = await page.eval(`(function(){
    G.screen='slots'; render();
    var panel=document.querySelector('.hxa-panel');
    if(!panel) return {err:'no panel'};
    var head=panel.firstElementChild;
    var lbl=panel.querySelector('label span');
    var val=panel.querySelector('[data-hxav="master"]');
    var c1=window.__cr98(head), c2=window.__cr98(lbl), c3=window.__cr98(val);
    // 验证音量滑杆逻辑：改 input 值触发 input 事件，dB 文本跟随变化且 inline color/opacity 未被冲掉
    var inp=panel.querySelector('input[data-hxa="master"]');
    var before=val.textContent;
    inp.value='100'; inp.dispatchEvent(new Event('input',{bubbles:true}));
    var afterMax=val.textContent;
    inp.value='50'; inp.dispatchEvent(new Event('input',{bubbles:true}));
    var afterMid=val.textContent;
    return {c1:c1, c2:c2, c3:c3, before:before, afterMax:afterMax, afterMid:afterMid, opAfter:val.style.opacity||'none', colorAfter:val.style.color||''};
  })()`);
  ok("D1 卷宗音量面板三处标签对比度达标且滑杆改值功能不变", !D.err && D.c1.cr > 6 && D.c1.op === "1" && D.c2.cr > 6 && D.c2.op === "1" && D.c3.cr > 6 && D.c3.op === "1" && D.afterMax !== D.before && D.afterMid !== D.afterMax && D.afterMid.indexOf("dB") >= 0, D);

  await page.eval("(function(){closeScreen(); render(); return true;})()");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
