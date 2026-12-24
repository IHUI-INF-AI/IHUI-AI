/**
 * 分享页访客外壳（对齐上游 site/shares.js 的共享页紧凑菜单）：
 * - 右上角 `⋯` 菜单：Remix、二维码、源码查看、下载 bundle、打印、复制链接、
 *   主题切换（Auto/Light/Dark）与视口宽度预览（Full/1280/700/400）；
 * - 二维码由服务端 qrcode 库生成纯 SVG 后随页面下发，不依赖外网图片；
 * - 所有交互内联单文件、无外部依赖，仍受分享页 CSP 约束。
 */
import QRCode from 'qrcode'

export interface ShareShellFile {
  path: string
  size: number
}

export interface ShareShellConfig {
  shareId: string
  shareUrl: string
  title: string
  access: 'anyone' | 'invited'
  files: ShareShellFile[]
  invite?: string
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export async function shareQrSvg(text: string, size = 220): Promise<string> {
  return QRCode.toString(text, {
    type: 'svg',
    margin: 1,
    width: size,
    errorCorrectionLevel: 'M',
  })
}

const SHARE_SHELL_CSS = `
#mss-bar{position:fixed;top:12px;right:12px;z-index:2147483000;font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#111}
#mss-bar button,#mss-bar a.mss-btn{font:inherit}
.mss-more{width:34px;height:34px;border-radius:999px;border:1px solid rgba(0,0,0,.14);background:rgba(255,255,255,.94);color:#111;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.16);display:grid;place-items:center;font-size:18px;line-height:1;padding:0}
.mss-more:hover{background:#fff}
.mss-menu{display:none;position:absolute;top:42px;right:0;width:232px;padding:6px;border-radius:12px;border:1px solid rgba(0,0,0,.12);background:#fff;box-shadow:0 12px 34px rgba(0,0,0,.2);color:#111}
.mss-menu[data-open="1"]{display:block}
.mss-item{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;box-sizing:border-box;padding:7px 9px;border:0;border-radius:8px;background:transparent;color:inherit;text-align:left;cursor:pointer;text-decoration:none}
.mss-item:hover{background:rgba(0,0,0,.06)}
.mss-sep{height:1px;margin:5px 4px;background:rgba(0,0,0,.08)}
.mss-lab{padding:5px 9px 2px;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:#777}
.mss-opts{display:flex;gap:4px;padding:0 6px 4px}
.mss-opt{flex:1;padding:4px 0;border:1px solid rgba(0,0,0,.12);border-radius:7px;background:#fff;color:#333;cursor:pointer;font-size:11px}
.mss-opt[aria-pressed="true"]{background:#111;border-color:#111;color:#fff}
.mss-modal{display:none;position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.52);align-items:center;justify-content:center;padding:16px;box-sizing:border-box}
.mss-modal[data-open="1"]{display:flex}
.mss-card{width:min(560px,100%);max-height:86vh;overflow:auto;background:#fff;color:#111;border-radius:14px;box-shadow:0 24px 70px rgba(0,0,0,.35);padding:18px;box-sizing:border-box}
.mss-card h2{margin:0 0 10px;font-size:16px;line-height:1.3}
.mss-card p{margin:0 0 10px;font-size:13px;color:#555}
.mss-row{display:flex;gap:8px;align-items:center;margin:8px 0}
.mss-row input{flex:1;min-width:0;padding:8px 10px;border:1px solid #ccc;border-radius:8px;font:12px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:#fafafa;color:#111}
.mss-btn{padding:8px 12px;border:1px solid #ccc;border-radius:8px;background:#fff;color:#111;cursor:pointer;white-space:nowrap;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.mss-btn:hover{background:#f5f5f5}
.mss-btn-primary{background:#111;border-color:#111;color:#fff}
.mss-btn-primary:hover{background:#222}
.mss-close{float:right;width:28px;height:28px;border:0;border-radius:999px;background:rgba(0,0,0,.06);cursor:pointer;font-size:16px;line-height:1}
.mss-qr{display:grid;place-items:center;padding:12px;background:#fff}
.mss-qr svg{width:100%;max-width:240px;height:auto;display:block}
.mss-qr-url{margin-top:8px;font:11px/1.4 ui-monospace,monospace;word-break:break-all;color:#555;text-align:center}
.mss-note{font-size:12px;color:#666;margin-top:8px}
.mss-tabs{display:flex;gap:4px;flex-wrap:wrap;margin:0 0 10px}
.mss-tab{padding:4px 8px;border:1px solid #ccc;border-radius:999px;background:#fff;cursor:pointer;font-size:11px}
.mss-tab[aria-pressed="true"]{background:#111;border-color:#111;color:#fff}
.mss-pre{margin:0;padding:10px;border-radius:8px;background:#111;color:#f5f5f5;font:12px/1.45 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word;max-height:52vh;overflow:auto}
.mss-status{font-size:12px;color:#555;min-height:18px;margin-top:6px}
.mss-hidden{display:none !important}
`

function shellMarkup(cfg: ShareShellConfig, qrSvg: string): string {
  const shareUrl = cfg.shareUrl.replace(/\/+$/, '')
  const bundlePath = `/api/shares/${encodeURIComponent(cfg.shareId)}/bundle`
  return `<div id="mss-bar" data-magpie-share-shell>
<button type="button" class="mss-more" id="mss-more" aria-label="页面菜单" aria-haspopup="true" aria-expanded="false">⋯</button>
<div class="mss-menu" id="mss-menu" role="menu">
<button type="button" class="mss-item" data-mss-act="remix" role="menuitem">Remix 此页面</button>
<button type="button" class="mss-item" data-mss-act="qr" role="menuitem">二维码</button>
<button type="button" class="mss-item" data-mss-act="source" role="menuitem">查看源码</button>
<a class="mss-item" id="mss-download" href="${bundlePath}" role="menuitem" download="artifact-bundle.json">下载 bundle</a>
<button type="button" class="mss-item" data-mss-act="print" role="menuitem">打印页面</button>
<button type="button" class="mss-item" data-mss-act="copy-link" role="menuitem">复制链接</button>
<div class="mss-sep"></div>
<div class="mss-lab">主题</div>
<div class="mss-opts" role="group" aria-label="主题">
<button type="button" class="mss-opt" data-mss-theme="auto" aria-pressed="true">Auto</button>
<button type="button" class="mss-opt" data-mss-theme="light" aria-pressed="false">Light</button>
<button type="button" class="mss-opt" data-mss-theme="dark" aria-pressed="false">Dark</button>
</div>
<div class="mss-lab">视口宽度</div>
<div class="mss-opts" role="group" aria-label="视口宽度">
<button type="button" class="mss-opt" data-mss-width="full" aria-pressed="true">Full</button>
<button type="button" class="mss-opt" data-mss-width="1280" aria-pressed="false">1280</button>
<button type="button" class="mss-opt" data-mss-width="700" aria-pressed="false">700</button>
<button type="button" class="mss-opt" data-mss-width="400" aria-pressed="false">400</button>
</div>
</div>
<div class="mss-modal" id="mss-remix-modal" role="dialog" aria-modal="true" aria-labelledby="mss-remix-title">
<div class="mss-card"><button type="button" class="mss-close" data-mss-close aria-label="关闭">×</button>
<h2 id="mss-remix-title">Remix 此页面</h2>
<p>把它导入成你自己的本地制品；导入后的页面只保留安全能力，不携带原制品的文件、MCP 或桌面权限。</p>
<div class="mss-lab">应用深链</div>
<div class="mss-row"><input id="mss-deep-link" readonly><button type="button" class="mss-btn" data-mss-copy="mss-deep-link">复制</button></div>
<div class="mss-lab">命令行导入</div>
<div class="mss-row"><input id="mss-cli" readonly><button type="button" class="mss-btn" data-mss-copy="mss-cli">复制</button></div>
<div class="mss-row"><a class="mss-btn mss-btn-primary" id="mss-remix-download" href="${bundlePath}" download="artifact-bundle.json">下载 bundle</a></div>
<div class="mss-status" id="mss-remix-status" role="status"></div>
</div></div>
<div class="mss-modal" id="mss-qr-modal" role="dialog" aria-modal="true" aria-labelledby="mss-qr-title">
<div class="mss-card"><button type="button" class="mss-close" data-mss-close aria-label="关闭">×</button>
<h2 id="mss-qr-title">扫码打开分享页</h2>
<div class="mss-qr">${qrSvg}</div>
<div class="mss-qr-url">${shareUrl}/</div>
</div></div>
<div class="mss-modal" id="mss-source-modal" role="dialog" aria-modal="true" aria-labelledby="mss-source-title">
<div class="mss-card"><button type="button" class="mss-close" data-mss-close aria-label="关闭">×</button>
<h2 id="mss-source-title">页面源码</h2>
<div class="mss-tabs" id="mss-source-tabs"></div>
<div class="mss-row"><span id="mss-source-name" class="mss-note" style="flex:1;margin:0"></span><button type="button" class="mss-btn" id="mss-source-copy">复制</button></div>
<pre class="mss-pre" id="mss-source-body">选择上方文件查看源码</pre>
<div class="mss-status" id="mss-source-status" role="status"></div>
</div></div>
<div id="mss-clipboard" class="mss-hidden" aria-hidden="true"></div>`
}

export async function injectShareShell(html: string, cfg: ShareShellConfig): Promise<string> {
  const shareUrl = cfg.shareUrl.replace(/\/+$/, '')
  const invite = (cfg.invite || '').trim()
  const remixTarget = invite ? `${shareUrl}/#invite=${encodeURIComponent(invite)}` : `${shareUrl}/`
  const deepLink = `magpie://artifacts/import?url=${encodeURIComponent(remixTarget)}`
  const cli = `magpie artifacts import ${remixTarget}`
  const qrTarget = invite ? `${shareUrl}/?invite=${encodeURIComponent(invite)}` : `${shareUrl}/`
  const qrSvg = await shareQrSvg(qrTarget)
  const cfgJson = jsonForScript({
    shareId: cfg.shareId,
    shareUrl: shareUrl,
    invite: invite,
    files: cfg.files.map((f) => ({ path: f.path, size: f.size })),
    deepLink: deepLink,
    cli: cli,
  })
  const style = `<style data-magpie-share-shell>${SHARE_SHELL_CSS}</style>`
  const markup = shellMarkup(cfg, qrSvg)
  const script = `<script data-magpie-share-shell>(function(){
var C=${cfgJson};
function $(id){return document.getElementById(id)}
function qsa(sel){return Array.prototype.slice.call(document.querySelectorAll(sel))}
var more=$('mss-more'),menu=$('mss-menu');
function closeMenu(){if(menu){menu.setAttribute('data-open','0')}if(more){more.setAttribute('aria-expanded','false')}}
if(more&&menu){more.addEventListener('click',function(e){e.stopPropagation();var open=menu.getAttribute('data-open')==='1';menu.setAttribute('data-open',open?'0':'1');more.setAttribute('aria-expanded',open?'false':'true')});document.addEventListener('click',function(e){if(!menu.contains(e.target)&&e.target!==more){closeMenu()}})}
var deep=$('mss-deep-link'),cli=$('mss-cli');
if(deep){deep.value=C.deepLink}if(cli){cli.value=C.cli}
var dl=$('mss-download'),rdl=$('mss-remix-download');
function bundleHref(){var h='/api/shares/'+encodeURIComponent(C.shareId)+'/bundle';if(C.invite){h+='?invite='+encodeURIComponent(C.invite)}return h}
if(dl){dl.href=bundleHref()}if(rdl){rdl.href=bundleHref()}
function copyText(text,statusEl){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){if(statusEl)statusEl.textContent='已复制到剪贴板'},function(){fallbackCopy(text,statusEl)})}else{fallbackCopy(text,statusEl)}}catch(e){fallbackCopy(text,statusEl)}}
function fallbackCopy(text,statusEl){try{var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();var ok=document.execCommand&&document.execCommand('copy');document.body.removeChild(ta);if(statusEl)statusEl.textContent=ok?'已复制到剪贴板':'复制失败，请手动选择文本复制'}catch(e){if(statusEl)statusEl.textContent='复制失败，请手动选择文本复制'}}
qsa('[data-mss-copy]').forEach(function(btn){btn.addEventListener('click',function(){var el=$(btn.getAttribute('data-mss-copy'));if(!el)return;copyText(el.value||el.textContent||'',$('mss-remix-status'))})});
var themes=qsa('[data-mss-theme]');var widths=qsa('[data-mss-width]');
function applyTheme(mode){var root=document.documentElement;if(mode==='auto'){root.removeAttribute('data-theme');root.style.colorScheme=''}else{root.setAttribute('data-theme',mode);root.style.colorScheme=mode}themes.forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-mss-theme')===mode?'true':'false')});try{localStorage.setItem('magpie-share-theme',mode)}catch(e){}try{root.dispatchEvent(new CustomEvent('magpie-theme',{detail:{theme:mode}}))}catch(e){}}
function applyWidth(mode){var root=document.documentElement;if(mode==='full'){root.style.maxWidth='';root.style.margin=''}else{root.style.maxWidth=mode+'px';root.style.margin='0 auto'}widths.forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-mss-width')===mode?'true':'false')});try{localStorage.setItem('magpie-share-width',mode)}catch(e){}}
themes.forEach(function(b){b.addEventListener('click',function(){applyTheme(b.getAttribute('data-mss-theme'));closeMenu()})});
widths.forEach(function(b){b.addEventListener('click',function(){applyWidth(b.getAttribute('data-mss-width'));closeMenu()})});
var savedTheme='auto',savedWidth='full';try{savedTheme=localStorage.getItem('magpie-share-theme')||'auto';savedWidth=localStorage.getItem('magpie-share-width')||'full'}catch(e){}
if(savedTheme!=='auto')applyTheme(savedTheme);if(savedWidth!=='full')applyWidth(savedWidth);
function openModal(id){var m=$(id);if(m){closeMenu();m.setAttribute('data-open','1')}}
function closeModals(){qsa('.mss-modal').forEach(function(m){m.setAttribute('data-open','0')})}
qsa('[data-mss-close]').forEach(function(b){b.addEventListener('click',closeModals)});
qsa('.mss-modal').forEach(function(m){m.addEventListener('click',function(e){if(e.target===m)closeModals()})});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeModals();closeMenu()}});
var currentSource='',sources={};
function showSource(path){var body=$('mss-source-body'),name=$('mss-source-name'),status=$('mss-source-status');if(!body)return;currentSource=path;if(name)name.textContent=path;if(status)status.textContent='';qsa('.mss-tab').forEach(function(t){t.setAttribute('aria-pressed',t.getAttribute('data-path')===path?'true':'false')});if(sources[path]!=null){body.textContent=sources[path];return}body.textContent='加载中…';var url='/s/'+encodeURIComponent(C.shareId)+'/'+path.split('/').map(encodeURIComponent).join('/')+'?raw=1';fetch(url,{credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.text()}).then(function(text){sources[path]=text;if(currentSource===path){body.textContent=text}}).catch(function(err){if(currentSource===path)body.textContent='读取源码失败：'+(err&&err.message||err)})}
function buildSourceTabs(){var tabs=$('mss-source-tabs');if(!tabs)return;tabs.textContent='';var files=Array.isArray(C.files)?C.files:[];if(!files.length){tabs.textContent='没有可查看的源文件';return}files.forEach(function(f,idx){var b=document.createElement('button');b.type='button';b.className='mss-tab';b.setAttribute('data-path',f.path);b.setAttribute('aria-pressed','false');b.textContent=f.path;b.addEventListener('click',function(){showSource(f.path)});tabs.appendChild(b);if(idx===0)setTimeout(function(){showSource(f.path)},0)})}
var copySource=$('mss-source-copy');if(copySource){copySource.addEventListener('click',function(){copyText(currentSource?($('mss-source-body').textContent||''):'',$('mss-source-status'))})}
qsa('[data-mss-act]').forEach(function(btn){btn.addEventListener('click',function(){var act=btn.getAttribute('data-mss-act');if(act==='remix'){openModal('mss-remix-modal')}else if(act==='qr'){openModal('mss-qr-modal')}else if(act==='source'){buildSourceTabs();openModal('mss-source-modal')}else if(act==='print'){closeMenu();window.print()}else if(act==='copy-link'){copyText(location.href,null);closeMenu();btn.textContent='已复制链接';setTimeout(function(){btn.textContent='复制链接'},1200)}})});
})();</script>`
  const injected = `${style}${markup}${script}`
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${injected}</body>`)
  return `${html}${injected}`
}
