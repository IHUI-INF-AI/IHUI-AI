// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 直连/代理自动决策启动脚本单一真相源：Web 根布局与边缘 HTML 注入共同引用本模块，禁止再抄第二份。

export const FAST_DIRECT_ORIGIN = 'https://fast.aizhs.top:8443'
export const PROXY_WEB_ORIGIN = 'https://www.aizhs.top'
/** 直连失败冷却 Cookie:值 = proxy,域 = aizhs.top(www/fast 共享) */
export const DIRECT_ROUTE_COOKIE = 'ihui_direct_route'
export const DIRECT_ROUTE_PROXY_TTL_SECONDS = 300
export const DIRECT_PROBE_PATH = '/api/health'
export const DIRECT_PROBE_TIMEOUT_MS = 2000
/** fast 页内周期探活超时：页面首屏加载/切回前台时浏览器会排队资源，2s 极易误判，放宽到 6s。 */
export const DIRECT_HEALTH_PROBE_TIMEOUT_MS = 6000
export const DIRECT_HEALTH_INTERVAL_MS = 30000
/** 连续 3 次确认失败才回退，避免一次瞬断或切前台抖动把整页踢回代理域。 */
export const DIRECT_HEALTH_FAIL_THRESHOLD = 3
/** 失败计数最小间隔：visibilitychange/focus 连发不会把 3 次失败在几秒内叠满。 */
export const DIRECT_HEALTH_MIN_RETRY_GAP_MS = 15000
/** 远控会话进行中由页面置 true，探活不得把正在用的 fast 页面踢回 www。 */
export const DIRECT_KEEP_ROUTE_FLAG = '__ihuiKeepDirectRoute'

/** 生成根布局 <head> 内的同步启动脚本(字符串形式,便于单测断言、SSR 内联与边缘注入) */
export function buildDirectRouteBootScript() {
  return `(function(){try{
var loc=window.location;
var FAST=${JSON.stringify(FAST_DIRECT_ORIGIN)};
var WWW=${JSON.stringify(PROXY_WEB_ORIGIN)};
var COOKIE=${JSON.stringify(DIRECT_ROUTE_COOKIE)};
var TIMEOUT=${DIRECT_PROBE_TIMEOUT_MS};
var HPROBE=${DIRECT_HEALTH_PROBE_TIMEOUT_MS};
var INTERVAL=${DIRECT_HEALTH_INTERVAL_MS};
var FAILS=${DIRECT_HEALTH_FAIL_THRESHOLD};
var MIN_GAP=${DIRECT_HEALTH_MIN_RETRY_GAP_MS};
var KEEP_FLAG=${JSON.stringify(DIRECT_KEEP_ROUTE_FLAG)};
if(window.top!==window)return;
var ua=String(navigator.userAgent||'');
if(/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|google-read-aloud|lighthouse|pagespeed/i.test(ua))return;
var host=String(loc.hostname||'').toLowerCase();
var tauriLabel='';
try{tauriLabel=String(window.__TAURI_INTERNALS__&&window.__TAURI_INTERNALS__.metadata&&window.__TAURI_INTERNALS__.metadata.currentWebview&&window.__TAURI_INTERNALS__.metadata.currentWebview.label||'');}catch(e){}
var tauriDockTab=/^(?:ihui-dock-tab-|browser-tab-|embedded-browser$)/.test(tauriLabel);
if(('__TAURI_INTERNALS__' in window)&&!tauriDockTab&&!/IHUI-DESKTOP-DIRECT/.test(ua)){
if(loc.protocol==='https:'&&host==='fast.aizhs.top'&&loc.port==='8443'){
var p=String(loc.pathname||'/');var q=String(loc.search||'');var h=String(loc.hash||'');
loc.replace(WWW+p+q+(q?'&':'?')+'_ihui_desktop=1'+h);
}
return;
}
function isFast(){return loc.protocol==='https:'&&host==='fast.aizhs.top'&&loc.port==='8443';}
function isProxy(){return loc.protocol==='https:'&&host==='www.aizhs.top'&&(loc.port===''||loc.port==='443');}
if(!isFast()&&!isProxy())return;
function domainSuffix(){return (host==='aizhs.top'||host.slice(-10)==='.aizhs.top')?'; Domain=aizhs.top':'';}
function hasProxyCookie(){try{var parts=String(document.cookie||'').split(';');for(var i=0;i<parts.length;i++){if(parts[i].trim().indexOf(COOKIE+'=proxy')===0)return true;}}catch(e){}return false;}
function markProxy(){try{document.cookie=COOKIE+'=proxy; Path=/'+domainSuffix()+'; Max-Age=300; Secure; SameSite=Lax';}catch(e){}}
function clearProxy(){try{document.cookie=COOKIE+'=; Path=/'+domainSuffix()+'; Max-Age=0; Secure; SameSite=Lax';}catch(e){}}
function switchUrl(base){return base+String(loc.pathname||'/')+String(loc.search||'')+String(loc.hash||'');}
function probe(url,sameOrigin,cb,waitMs){
  var settled=false;
  var ctrl=null;
  var wait=waitMs||TIMEOUT;
  function finish(ok){if(settled)return;settled=true;clearTimeout(timer);cb(ok);}
  var timer=setTimeout(function(){try{if(ctrl)ctrl.abort();}catch(e){}finish(false);},wait);
  if(typeof fetch!=='function'){finish(false);return;}
  try{ctrl=typeof AbortController==='function'?new AbortController():null;}catch(e){ctrl=null;}
  try{
    fetch(url,{method:'GET',mode:sameOrigin?'same-origin':'no-cors',credentials:'omit',cache:'no-store',signal:ctrl?ctrl.signal:undefined}).then(function(){finish(true);},function(){finish(false);});
  }catch(e){finish(false);}
}
if(isFast()){
  var failed=0;
  var checking=false;
  var lastCheck=0;
  function held(){try{return window[KEEP_FLAG]===true;}catch(e){return false;}}
  function checkFast(){
    if(checking||(document.visibilityState&&document.visibilityState==='hidden'))return;
    if(held()){failed=0;clearProxy();return;}
    var now=Date.now();
    if(lastCheck&&now-lastCheck<MIN_GAP)return;
    lastCheck=now;
    checking=true;
    probe('/api/health',true,function(ok){
      checking=false;
      if(ok){failed=0;clearProxy();return;}
      if(held()){failed=0;return;}
      failed+=1;
      if(failed>=FAILS){markProxy();loc.replace(switchUrl(WWW));}
    },HPROBE);
  }
  function startInitial(){
    if(document.readyState==='complete'){setTimeout(checkFast,1200);return;}
    setTimeout(startInitial,400);
  }
  setTimeout(startInitial,400);
  setInterval(checkFast,INTERVAL);
  if(document.addEventListener){document.addEventListener('visibilitychange',function(){if(!document.hidden)checkFast();});}
  return;
}
if(hasProxyCookie())return;
probe(FAST+'/api/health',false,function(ok){if(ok)loc.replace(switchUrl(FAST));});
}catch(e){}})();`
}
