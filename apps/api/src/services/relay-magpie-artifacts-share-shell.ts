/**
 * 分享页访客外壳（对齐上游 site/shares.js 的共享页紧凑菜单）：
 * - 右上角 `⋯` 菜单：Remix、二维码、源码查看、下载 bundle、打印、复制链接、
 *   主题切换（Auto/Light/Dark）与视口宽度预览（Full/1280/700/400）；
 * - 二维码由服务端 qrcode 库生成纯 SVG 后随页面下发，不依赖外网图片；
 * - 所有交互内联单文件、无外部依赖，仍受分享页 CSP 约束。
 */
import QRCode from 'qrcode'
import { ELEVATION_CSS } from '@ihui/design-tokens'
import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { staticHtmlButtonsStyleTag } from '@ihui/shared/design/static-html-buttons'
import { IHUI_STATIC_FONT_STACK, ensureIhuiStaticFontsStyleTag } from '@ihui/shared/design/static-html-fonts'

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
  owner?: boolean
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
:root{--shadow-elevation-sm:${ELEVATION_CSS.sm};--shadow-elevation-md:${ELEVATION_CSS.md};--shadow-elevation-lg:${ELEVATION_CSS.lg};--shadow-elevation-xl:${ELEVATION_CSS.xl}}
#mss-bar{position:fixed;top:12px;right:12px;z-index:2147483000;font:13px/1.4 ${IHUI_STATIC_FONT_STACK};color:#111}
.mss-more{width:34px;height:34px;border-radius:999px;border:1px solid rgba(0,0,0,.14);background:#fff;color:#111;box-shadow:var(--shadow-elevation-md);font-size:18px;padding:0}
.mss-more:hover{background:#fff}
.mss-menu{display:none;position:absolute;top:42px;right:0;width:232px;padding:6px;border-radius:var(--radius-xl,12px);border:1px solid rgba(0,0,0,.12);background:#fff;box-shadow:var(--shadow-elevation-lg);color:#111}
.mss-menu[data-open="1"]{display:block}
.mss-item{justify-content:space-between;width:100%;border:0;background:transparent;color:inherit;text-align:left}
.mss-item:hover{background:rgba(0,0,0,.06)}
.mss-sep{height:1px;margin:5px 4px;background:#ebebeb}
.mss-lab{padding:5px 9px 2px;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:#777}
.mss-opts{display:flex;gap:4px;padding:0 6px 4px}
.mss-opt{flex:1;min-width:0;border:1px solid rgba(0,0,0,.12);background:#fff;color:#333}
.mss-opt[aria-pressed="true"]{background:#111;border-color:#111;color:#fff}
.mss-modal{display:none;position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.52);align-items:center;justify-content:center;padding:16px;box-sizing:border-box}
.mss-modal[data-open="1"]{display:flex}
.mss-card{width:min(560px,100%);max-height:86vh;overflow:auto;background:#fff;color:#111;border-radius:var(--radius-xl,12px);box-shadow:var(--shadow-elevation-xl);padding:18px;box-sizing:border-box}
.mss-card h2{margin:0 0 10px;font-size:16px;line-height:1.3}
.mss-card p{margin:0 0 10px;font-size:13px;color:#555}
.mss-row{display:flex;gap:8px;align-items:center;margin:8px 0}
.mss-row input{flex:1;min-width:0;padding:8px 10px;border:1px solid #ccc;border-radius:var(--radius-md,6px);font:12px/1.4 ${IHUI_STATIC_FONT_STACK};background:#fafafa;color:#111}
.mss-btn{border:1px solid #ccc;background:#fff;color:#111}
.mss-btn:hover{background:#f5f5f5}
.mss-btn-primary{background:#111;border-color:#111;color:#fff}
.mss-btn-primary:hover{background:#222}
.mss-close{float:right;width:28px;height:28px;border:0;border-radius:999px;background:#f0f0f0;color:#111;padding:0;font-size:16px}
.mss-qr{display:grid;place-items:center;padding:12px;background:#fff}
.mss-qr svg{width:100%;max-width:240px;height:auto;display:block}
.mss-qr-url{margin-top:8px;font:11px/1.4 ${IHUI_STATIC_FONT_STACK};word-break:break-all;color:#555;text-align:center}
.mss-note{font-size:12px;color:#666;margin-top:8px}
.mss-tabs{display:flex;gap:4px;flex-wrap:wrap;margin:0 0 10px}
.mss-tab{flex:0 0 auto;border:1px solid #ccc;background:#fff}
.mss-tab[aria-pressed="true"]{background:#111;border-color:#111;color:#fff}
.mss-pre{margin:0;padding:10px;border-radius:var(--radius-lg,8px);background:#111;color:#f5f5f5;font:12px/1.45 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word;max-height:52vh;overflow:auto}
.mss-status{font-size:12px;color:#555;min-height:18px;margin-top:6px}
.mss-card-wide{width:min(700px,100%)}
.mss-section{border:1px solid #e5e5e5;border-radius:var(--radius-lg,8px);padding:10px;margin:10px 0}
.mss-section h3{margin:0 0 8px;font-size:13px}
.mss-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.mss-field{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#555}
.mss-field select,.mss-field input{padding:6px 8px;border:1px solid #ccc;border-radius:var(--radius-md,6px);font:12px/1.4 ${IHUI_STATIC_FONT_STACK};color:#111;background:#fff}
.mss-check{display:flex;align-items:center;gap:6px;font-size:12px;margin-top:6px}
.mss-list-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 0;border-top:1px dashed #eee;font-size:12px}
.mss-list-row:first-child{border-top:0}
.mss-list-main{min-width:0;word-break:break-word}
.mss-list-sub{color:#777;font-size:11px}
.mss-mini{border:1px solid #ccc;background:#fff}
.mss-mini:hover{background:#f5f5f5}
.mss-empty{color:#888;font-size:12px;padding:4px 0}
.mss-signout{color:#b00020;border-color:#e5b3b3}
.mss-hidden{display:none !important}
`

function shellMarkup(cfg: ShareShellConfig, qrSvg: string): string {
  const shareUrl = cfg.shareUrl.replace(/\/+$/, '')
  const bundlePath = `/api/shares/${encodeURIComponent(cfg.shareId)}/bundle`
  return `<div id="mss-bar" data-magpie-share-shell>
<button type="button" class="ihui-btn ihui-btn-xs mss-more" id="mss-more" aria-label="页面菜单" aria-haspopup="true" aria-expanded="false">⋯</button>
<div class="mss-menu" id="mss-menu" role="menu">
<button type="button" class="ihui-btn ihui-btn-sm mss-item" data-mss-act="remix" role="menuitem">Remix 此页面</button>
<button type="button" class="ihui-btn ihui-btn-sm mss-item" data-mss-act="qr" role="menuitem">二维码</button>
<button type="button" class="ihui-btn ihui-btn-sm mss-item" data-mss-act="source" role="menuitem">查看源码</button>
<a class="ihui-btn ihui-btn-sm mss-item" id="mss-download" href="${bundlePath}" role="menuitem" download="artifact-bundle.json">下载 bundle</a>
<button type="button" class="ihui-btn ihui-btn-sm mss-item" id="mss-access-item" data-mss-act="access" role="menuitem">访问管理</button>
<button type="button" class="ihui-btn ihui-btn-sm mss-item" data-mss-act="print" role="menuitem">打印页面</button>
<button type="button" class="ihui-btn ihui-btn-sm mss-item" data-mss-act="copy-link" role="menuitem">复制链接</button>
<div class="mss-sep"></div>
<div class="mss-lab">主题</div>
<div class="mss-opts" role="group" aria-label="主题">
<button type="button" class="ihui-btn ihui-btn-xs mss-opt" data-mss-theme="auto" aria-pressed="true">Auto</button>
<button type="button" class="ihui-btn ihui-btn-xs mss-opt" data-mss-theme="light" aria-pressed="false">Light</button>
<button type="button" class="ihui-btn ihui-btn-xs mss-opt" data-mss-theme="dark" aria-pressed="false">Dark</button>
</div>
<div class="mss-lab">视口宽度</div>
<div class="mss-opts" role="group" aria-label="视口宽度">
<button type="button" class="ihui-btn ihui-btn-xs mss-opt" data-mss-width="full" aria-pressed="true">Full</button>
<button type="button" class="ihui-btn ihui-btn-xs mss-opt" data-mss-width="1280" aria-pressed="false">1280</button>
<button type="button" class="ihui-btn ihui-btn-xs mss-opt" data-mss-width="700" aria-pressed="false">700</button>
<button type="button" class="ihui-btn ihui-btn-xs mss-opt" data-mss-width="400" aria-pressed="false">400</button>
</div>
</div>
<div class="mss-modal" id="mss-remix-modal" role="dialog" aria-modal="true" aria-labelledby="mss-remix-title">
<div class="mss-card"><button type="button" class="ihui-btn ihui-btn-xs mss-close" data-mss-close aria-label="关闭">×</button>
<h2 id="mss-remix-title">Remix 此页面</h2>
<p>把它导入成你自己的本地制品；导入后的页面只保留安全能力，不携带原制品的文件、MCP 或桌面权限。</p>
<div class="mss-lab">应用深链</div>
<div class="mss-row"><input id="mss-deep-link" readonly><button type="button" class="ihui-btn ihui-btn-sm mss-btn" data-mss-copy="mss-deep-link">复制</button></div>
<div class="mss-lab">命令行导入</div>
<div class="mss-row"><input id="mss-cli" readonly><button type="button" class="ihui-btn ihui-btn-sm mss-btn" data-mss-copy="mss-cli">复制</button></div>
<div class="mss-row"><a class="ihui-btn ihui-btn-sm mss-btn mss-btn-primary" id="mss-remix-download" href="${bundlePath}" download="artifact-bundle.json">下载 bundle</a></div>
<div class="mss-status" id="mss-remix-status" role="status"></div>
</div></div>
<div class="mss-modal" id="mss-qr-modal" role="dialog" aria-modal="true" aria-labelledby="mss-qr-title">
<div class="mss-card"><button type="button" class="ihui-btn ihui-btn-xs mss-close" data-mss-close aria-label="关闭">×</button>
<h2 id="mss-qr-title">扫码打开分享页</h2>
<div class="mss-qr">${qrSvg}</div>
<div class="mss-qr-url">${shareUrl}/</div>
</div></div>
<div class="mss-modal" id="mss-source-modal" role="dialog" aria-modal="true" aria-labelledby="mss-source-title">
<div class="mss-card"><button type="button" class="ihui-btn ihui-btn-xs mss-close" data-mss-close aria-label="关闭">×</button>
<h2 id="mss-source-title">页面源码</h2>
<div class="mss-tabs" id="mss-source-tabs"></div>
<div class="mss-row"><span id="mss-source-name" class="mss-note" style="flex:1;margin:0"></span><button type="button" class="ihui-btn ihui-btn-sm mss-btn" id="mss-source-copy">复制</button></div>
<pre class="mss-pre" id="mss-source-body">选择上方文件查看源码</pre>
<div class="mss-status" id="mss-source-status" role="status"></div>
</div></div>
<div class="mss-modal" id="mss-access-modal" role="dialog" aria-modal="true" aria-labelledby="mss-access-title">
<div class="mss-card mss-card-wide"><button type="button" class="ihui-btn ihui-btn-xs mss-close" data-mss-close aria-label="关闭">×</button>
<h2 id="mss-access-title">访问管理</h2>
<div id="mss-access-body"><div class="mss-empty">正在加载访问设置…</div></div>
<div class="mss-row mss-hidden" id="mss-owner-key-row"><input id="mss-owner-key-input" type="password" autocomplete="off" placeholder="输入店主密钥（X-Owner-Key）"><button type="button" class="ihui-btn ihui-btn-sm mss-btn" id="mss-owner-key-unlock">解锁</button></div>
<div class="mss-status" id="mss-access-status" role="status"></div>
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
    owner: Boolean(cfg.owner),
  })
  const controlsStyle = staticHtmlControlsStyleTag() + staticHtmlButtonsStyleTag()
  let output = ensureIhuiStaticFontsStyleTag(html)
  if (/<head[^>]*>/i.test(output)) {
    output = output.replace(/<head[^>]*>/i, (m) => `${m}${controlsStyle}`)
  } else if (/<\/head>/i.test(output)) {
    output = output.replace(/<\/head>/i, `${controlsStyle}</head>`)
  } else {
    output = `${controlsStyle}${output}`
  }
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
function buildSourceTabs(){var tabs=$('mss-source-tabs');if(!tabs)return;tabs.textContent='';var files=Array.isArray(C.files)?C.files:[];if(!files.length){tabs.textContent='没有可查看的源文件';return}files.forEach(function(f,idx){var b=document.createElement('button');b.type='button';b.className='ihui-btn ihui-btn-xs mss-tab';b.setAttribute('data-path',f.path);b.setAttribute('aria-pressed','false');b.textContent=f.path;b.addEventListener('click',function(){showSource(f.path)});tabs.appendChild(b);if(idx===0)setTimeout(function(){showSource(f.path)},0)})}
var copySource=$('mss-source-copy');if(copySource){copySource.addEventListener('click',function(){copyText(currentSource?($('mss-source-body').textContent||''):'',$('mss-source-status'))})}
qsa('[data-mss-act]').forEach(function(btn){btn.addEventListener('click',function(){var act=btn.getAttribute('data-mss-act');if(act==='remix'){openModal('mss-remix-modal')}else if(act==='qr'){openModal('mss-qr-modal')}else if(act==='source'){buildSourceTabs();openModal('mss-source-modal')}else if(act==='access'){openModal('mss-access-modal');loadAccess()}else if(act==='print'){closeMenu();window.print()}else if(act==='copy-link'){copyText(location.href,null);closeMenu();btn.textContent='已复制链接';setTimeout(function(){btn.textContent='复制链接'},1200)}})});
var ownerKey='';
function api(path,method,body){var opt={method:method||'GET',credentials:'same-origin',headers:{}};if(ownerKey){opt.headers['X-Owner-Key']=ownerKey}if(body!==undefined){opt.headers['content-type']='application/json';opt.body=JSON.stringify(body)}return fetch(path,opt).then(function(r){return r.text().then(function(t){var j={};try{j=t?JSON.parse(t):{}}catch(e){j={error:{message:t}}}if(!r.ok){var err=new Error((j.error&&j.error.message)||('HTTP '+r.status));err.status=r.status;throw err}return j})})}
function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined&&text!==null)n.textContent=String(text);return n}
function setAccessStatus(text){var s=$('mss-access-status');if(s)s.textContent=text}
function accessError(err){setAccessStatus('操作失败：'+(err&&err.message||err));if(err&&err.status===401){var row=$('mss-owner-key-row');if(row)row.classList.remove('mss-hidden')}}
var ROLE_NAMES=[['view','只读'],['comment','评论'],['interact','互动'],['edit','编辑'],['admin','管理']];
function roleOptions(sel,value){sel.textContent='';ROLE_NAMES.forEach(function(p){var o=el('option',null,p[1]+' ('+p[0]+')');o.value=p[0];if(p[0]===value)o.selected=true;sel.appendChild(o)});return sel}
function accessApi(path,method,body){return api('/api/shares/'+encodeURIComponent(C.shareId)+path,method,body)}
function loadAccess(){var body=$('mss-access-body');if(!body)return;body.textContent='正在加载访问设置…';setAccessStatus('');accessApi('/access','GET').then(function(state){renderAccess(state)}).catch(accessError)}
function renderAccess(state){var body=$('mss-access-body');if(!body)return;body.textContent='';setAccessStatus('');
var sec=el('div','mss-section');sec.appendChild(el('h3',null,'访问设置'));var grid=el('div','mss-grid');
var f1=el('label','mss-field','访问模式');var accessSel=el('select');[['anyone','任何拿到链接的人'],['invited','仅被邀请的人']].forEach(function(p){var o=el('option',null,p[1]);o.value=p[0];if(p[0]===state.access)o.selected=true;accessSel.appendChild(o)});f1.appendChild(accessSel);grid.appendChild(f1);
var f2=el('label','mss-field','新访客默认角色');var defSel=roleOptions(el('select'),state.defaultRole||'view');f2.appendChild(defSel);grid.appendChild(f2);
sec.appendChild(grid);
var chk=el('label','mss-check');var chkInput=el('input');chkInput.type='checkbox';chkInput.checked=Boolean(state.comments);chk.appendChild(chkInput);chk.appendChild(el('span',null,'允许访客评论'));sec.appendChild(chk);
var saveBtn=el('button','ihui-btn ihui-btn-sm mss-btn mss-btn-primary','保存访问设置');saveBtn.type='button';saveBtn.addEventListener('click',function(){saveBtn.disabled=true;setAccessStatus('正在保存…');accessApi('/access','PATCH',{access:accessSel.value,defaultRole:defSel.value,comments:chkInput.checked}).then(function(next){renderAccess(next);setAccessStatus('访问设置已保存')}).catch(function(e){saveBtn.disabled=false;accessError(e)})});sec.appendChild(saveBtn);body.appendChild(sec);

var reqs=Array.isArray(state.requests)?state.requests.filter(function(r){return r.status==='pending'}):[];var rsec=el('div','mss-section');rsec.appendChild(el('h3',null,'待审批申请（'+reqs.length+'）'));
if(!reqs.length){rsec.appendChild(el('div','mss-empty','没有待审批的访问申请'))}else{reqs.forEach(function(req){var row=el('div','mss-list-row');var main=el('div','mss-list-main');main.appendChild(el('div',null,(req.name||'访客')+' · '+req.visitor));if(req.note)main.appendChild(el('div','mss-list-sub',req.note));row.appendChild(main);var btns=el('div','mss-row');btns.style.margin='0';var ok=el('button','ihui-btn ihui-btn-xs mss-mini','通过');ok.type='button';ok.addEventListener('click',function(){ok.disabled=true;accessApi('/access','PATCH',{decideRequestId:req.id,decision:'approve',inviteRole:state.defaultRole||'view'}).then(function(next){renderAccess(next);setAccessStatus('已通过申请')}).catch(function(e){ok.disabled=false;accessError(e)})});var no=el('button','ihui-btn ihui-btn-xs mss-mini mss-signout','拒绝');no.type='button';no.addEventListener('click',function(){no.disabled=true;accessApi('/access','PATCH',{decideRequestId:req.id,decision:'deny'}).then(function(next){renderAccess(next);setAccessStatus('已拒绝申请')}).catch(function(e){no.disabled=false;accessError(e)})});btns.appendChild(ok);btns.appendChild(no);row.appendChild(btns);rsec.appendChild(row)})}body.appendChild(rsec);

var acl=Array.isArray(state.acl)?state.acl:[];var asec=el('div','mss-section');asec.appendChild(el('h3',null,'ACL 名单（'+acl.length+'）'));
if(!acl.length){asec.appendChild(el('div','mss-empty','ACL 名单为空'))}else{acl.forEach(function(entry){var row=el('div','mss-list-row');var main=el('div','mss-list-main');main.appendChild(el('div',null,entry.subject));main.appendChild(el('div','mss-list-sub',(entry.label||entry.subject)+' · '+(entry.role||'view')));row.appendChild(main);var rm=el('button','ihui-btn ihui-btn-xs mss-mini','移除');rm.type='button';rm.addEventListener('click',function(){rm.disabled=true;accessApi('/access','PATCH',{remove:entry.subject}).then(function(next){renderAccess(next);setAccessStatus('已移除 ACL 条目')}).catch(function(e){rm.disabled=false;accessError(e)})});row.appendChild(rm);asec.appendChild(row)})}body.appendChild(asec);

var links=Array.isArray(state.links)?state.links:[];var lsec=el('div','mss-section');lsec.appendChild(el('h3',null,'邀请链接（'+links.length+'）'));var lgrid=el('div','mss-grid');var lrole=roleOptions(el('select'),'view');var fRole=el('label','mss-field','角色');fRole.appendChild(lrole);var fUses=el('label','mss-field','最多使用次数');var uses=el('input');uses.type='number';uses.min='1';uses.value='1';fUses.appendChild(uses);var fTtl=el('label','mss-field','有效小时（0 永久）');var ttl=el('input');ttl.type='number';ttl.min='0';ttl.value='24';fTtl.appendChild(ttl);lgrid.appendChild(fRole);lgrid.appendChild(fUses);lgrid.appendChild(fTtl);lsec.appendChild(lgrid);
var create=el('button','ihui-btn ihui-btn-sm mss-btn','创建邀请链接');create.type='button';create.addEventListener('click',function(){create.disabled=true;accessApi('/invite-links','POST',{role:lrole.value,maxUses:Number(uses.value)||1,ttlHours:Number(ttl.value)||0}).then(function(res){var link=res&&res.link||{};if(link.url){setAccessStatus('已创建邀请链接：'+link.url)}return accessApi('/access','GET')}).then(function(next){renderAccess(next)}).catch(function(e){create.disabled=false;accessError(e)})});lsec.appendChild(create);
if(!links.length){lsec.appendChild(el('div','mss-empty','还没有邀请链接'))}else{links.forEach(function(link){var row=el('div','mss-list-row');var main=el('div','mss-list-main');main.appendChild(el('div',null,(link.role||'view')+' · 已用 '+(link.uses||0)+'/'+(link.maxUses||1)+(link.exp?' · 到期 '+new Date(link.exp).toLocaleString():' · 永久')));if(link.url)main.appendChild(el('div','mss-list-sub',link.url));row.appendChild(main);var rev=el('button','ihui-btn ihui-btn-xs mss-mini mss-signout','撤销');rev.type='button';rev.addEventListener('click',function(){rev.disabled=true;accessApi('/invite-links/'+encodeURIComponent(link.id||link.token||''),'DELETE').then(function(){return accessApi('/access','GET')}).then(function(next){renderAccess(next);setAccessStatus('已撤销邀请链接')}).catch(function(e){rev.disabled=false;accessError(e)})});row.appendChild(rev);lsec.appendChild(row)})}body.appendChild(lsec);
}
var unlock=$('mss-owner-key-unlock');if(unlock){unlock.addEventListener('click',function(){var inp=$('mss-owner-key-input');var val=inp?inp.value.trim():'';if(!val){setAccessStatus('请先输入店主密钥');return}ownerKey=val;loadAccess()})}
})();</script>`
  const injected = `${style}${markup}${script}`
  if (/<\/body>/i.test(output)) return output.replace(/<\/body>/i, `${injected}</body>`)
  return `${output}${injected}`
}
