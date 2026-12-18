// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全端直连/代理自动决策 — Web / 桌面端(同源薄壳加载同一份 Web 页面)。
 *
 * 背景:国内家宽只有 IPv6 直连入口 `https://fast.aizhs.top:8443` 可达,原域名
 * `https://www.aizhs.top` 走 Cloudflare 隧道(海外回源慢)。此前只有 RN 原生端实现了
 * "直连优先 + 失败回退",Web 与桌面端没有接入,用户浏览器仍固定走 Cloudflare。
 *
 * 本模块把 Web/桌面端的自动切换收口为同一份判据:
 *  - 在 www 页面:异步探测直连入口 `/api/health`(2s 超时),可达即整页 replace 到
 *    `https://fast.aizhs.top:8443` 同路径(保留 query/hash,首次加载后全部同源直连);
 *  - 在 fast 页面:页面加载成功后清掉冷却标记;每 30s 探活一次,连续 2 次失败则写
 *    `.aizhs.top` 共享冷却 Cookie(`ihui_direct_route=proxy`,300s)并整页回退 www;
 *  - 冷却期内 www 不再探测 fast,避免无 IPv6 网络每次刷新都白等 2s;
 *  - 搜索引擎爬虫跳过,保持公网 SEO 抓取走 www 权威域;
 *  - 本地开发(localhost / IP)、iframe 内嵌一律不生效,行为零变更;
 *  - 旧版桌面薄壳(未带 `IHUI-DESKTOP-DIRECT` UA 标记)跳过自动跳转,若误落 fast 自动回 www:
 *    旧客户端远程权限白名单不含 fast 域,直接跳转会丢远程 IPC;新版壳带标记且已放行 fast 才直连。
 *
 * 登录态跨域:www 与 fast 是两个子域,需 API 侧配置 `COOKIE_DOMAIN=.aizhs.top`
 * 把 refresh/access Cookie 落到 `aizhs.top`,切换后登录态不丢。WS 源在同页面上
 * 由 `resolveWsApiBaseUrl()` / `detectWsOrigin()` 统一回到 fast 同源(见 api-base-url.ts)。
 */

export const FAST_DIRECT_ORIGIN = 'https://fast.aizhs.top:8443'
export const FAST_DIRECT_HOST = 'fast.aizhs.top'
export const FAST_DIRECT_PORT = '8443'
export const PROXY_WEB_ORIGIN = 'https://www.aizhs.top'
export const PROXY_WEB_HOST = 'www.aizhs.top'

/** 直连失败冷却 Cookie:值 = proxy,域 = aizhs.top(www/fast 共享) */
export const DIRECT_ROUTE_COOKIE = 'ihui_direct_route'
export const DIRECT_ROUTE_PROXY_TTL_SECONDS = 300
export const DIRECT_PROBE_PATH = '/api/health'
export const DIRECT_PROBE_TIMEOUT_MS = 2000
export const DIRECT_HEALTH_INTERVAL_MS = 30000
export const DIRECT_HEALTH_FAIL_THRESHOLD = 2

export interface DirectRouteLocationLike {
  protocol: string
  hostname: string
  port: string
  pathname: string
  search?: string
  hash?: string
}

/** 是否处于 IPv6 直连入口(https://fast.aizhs.top:8443) */
export function isFastDirectLocation(
  loc: Pick<DirectRouteLocationLike, 'protocol' | 'hostname' | 'port'>,
): boolean {
  return (
    loc.protocol === 'https:' &&
    loc.hostname.toLowerCase() === FAST_DIRECT_HOST &&
    loc.port === FAST_DIRECT_PORT
  )
}

/** 是否处于公网代理入口(https://www.aizhs.top) */
export function isProxyWebLocation(
  loc: Pick<DirectRouteLocationLike, 'protocol' | 'hostname' | 'port'>,
): boolean {
  const host = loc.hostname.toLowerCase()
  return (
    loc.protocol === 'https:' &&
    host === PROXY_WEB_HOST &&
    (loc.port === '' || loc.port === '443')
  )
}

/** 当前浏览器窗口是否属于直连/代理自动路由的两个合法入口之一 */
export function isDirectRouteEligibleLocation(
  loc: Pick<DirectRouteLocationLike, 'protocol' | 'hostname' | 'port'>,
): boolean {
  return isFastDirectLocation(loc) || isProxyWebLocation(loc)
}

/** 当前窗口是否已位于直连入口(给 WS 源解析等复用) */
export function isFastDirectWindow(): boolean {
  return typeof window !== 'undefined' && isFastDirectLocation(window.location)
}

const BOT_UA_RE =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|google-read-aloud|lighthouse|pagespeed/i

/** 爬虫/预览抓取跳过切换,保持 www 权威域可抓取(避免全站被带到 IPv6 直连域) */
export function shouldSkipDirectRouteForUserAgent(userAgent: string): boolean {
  return BOT_UA_RE.test(userAgent)
}

/** 新版桌面薄壳 UA 必须携带的直连标记(与 tauri.conf.json userAgent 保持一致) */
export const DESKTOP_DIRECT_UA_MARKER = 'IHUI-DESKTOP-DIRECT'

/** 旧版桌面薄壳(缺直连能力白名单)跳过自动直连,避免整页跳到 fast 后远程 IPC 被拒 */
export function isLegacyDesktopShell(userAgent: string, isTauriRuntime: boolean): boolean {
  return isTauriRuntime && !userAgent.includes(DESKTOP_DIRECT_UA_MARKER)
}

/** 拼出切换后的完整 URL(保留 pathname/search/hash) */
export function buildRouteSwitchUrl(
  targetOrigin: string,
  loc: Pick<DirectRouteLocationLike, 'pathname' | 'search' | 'hash'>,
): string {
  const pathname = loc.pathname && loc.pathname.startsWith('/') ? loc.pathname : `/${loc.pathname || ''}`
  return `${targetOrigin.replace(/\/+$/, '')}${pathname}${loc.search ?? ''}${loc.hash ?? ''}`
}

/** 生成根布局 <head> 内的同步启动脚本(字符串形式,便于单测断言与 SSR 内联) */
export function buildDirectRouteBootScript(): string {
  return `(function(){try{
var loc=window.location;
var FAST=${JSON.stringify(FAST_DIRECT_ORIGIN)};
var WWW=${JSON.stringify(PROXY_WEB_ORIGIN)};
var COOKIE=${JSON.stringify(DIRECT_ROUTE_COOKIE)};
var TIMEOUT=${DIRECT_PROBE_TIMEOUT_MS};
var INTERVAL=${DIRECT_HEALTH_INTERVAL_MS};
var FAILS=${DIRECT_HEALTH_FAIL_THRESHOLD};
if(window.top!==window)return;
var ua=String(navigator.userAgent||'');
if(/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|google-read-aloud|lighthouse|pagespeed/i.test(ua))return;
var host=String(loc.hostname||'').toLowerCase();
if(('__TAURI_INTERNALS__' in window)&&!/IHUI-DESKTOP-DIRECT/.test(ua)){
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
function probe(url,sameOrigin,cb){
  var settled=false;
  var ctrl=null;
  function finish(ok){if(settled)return;settled=true;clearTimeout(timer);cb(ok);}
  var timer=setTimeout(function(){try{if(ctrl)ctrl.abort();}catch(e){}finish(false);},TIMEOUT);
  if(typeof fetch!=='function'){finish(false);return;}
  try{ctrl=typeof AbortController==='function'?new AbortController():null;}catch(e){ctrl=null;}
  try{
    fetch(url,{method:'GET',mode:sameOrigin?'same-origin':'no-cors',credentials:'omit',cache:'no-store',signal:ctrl?ctrl.signal:undefined}).then(function(){finish(true);},function(){finish(false);});
  }catch(e){finish(false);}
}
if(isFast()){
  var failed=0;
  var checking=false;
  function checkFast(){
    if(checking||(document.visibilityState&&document.visibilityState==='hidden'))return;
    checking=true;
    probe('/api/health',true,function(ok){
      checking=false;
      if(ok){failed=0;clearProxy();return;}
      failed+=1;
      if(failed>=FAILS){markProxy();loc.replace(switchUrl(WWW));}
    });
  }
  setTimeout(checkFast,400);
  setInterval(checkFast,INTERVAL);
  if(document.addEventListener){document.addEventListener('visibilitychange',function(){if(!document.hidden)checkFast();});}
  return;
}
if(hasProxyCookie())return;
probe(FAST+'/api/health',false,function(ok){if(ok)loc.replace(switchUrl(FAST));});
}catch(e){}})();`
}

/** 与 buildDirectRouteBootScript() 等值的常量,供 layout.tsx 直接内联 */
export const DIRECT_ROUTE_BOOT_SCRIPT = buildDirectRouteBootScript()
