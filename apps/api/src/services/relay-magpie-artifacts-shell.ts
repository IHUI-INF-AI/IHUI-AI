/**
 * Magpie Artifacts 查看器外壳（2026-12-23 第 311 批）。
 *
 * 对标上游 internal/artifact/shell.go 与 shell.js，但为本仓独立实现：
 * - 浏览器标签直接打开 /a/<id>/（Sec-Fetch-Dest: document）时返回本外壳，而不是页面本身；
 * - 外壳在 magpie 自己的源下运行，使用独立 nonce CSP（frame-ancestors 'none'、no-store、无 ACAO），
 *   内嵌 iframe 以 iframe 方式请求同一地址（查询参数保留、脚本补 fragment），由页面路由照常沙箱化返回页面；
 * - 外壳持有外壳令牌，负责评论列表、发评论、回复、解决/重开、删除与版本切换；
 * - 页面运行时通过 postMessage 请求外壳代写评论（页面令牌只能 can，不能直接写）；
 * - 外壳只接受 e.source === iframe.contentWindow 的消息，不监听页面内嵌的其他 frame。
 */
import { ELEVATION_CSS } from '@ihui/design-tokens'
import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { staticHtmlButtonsStyleTag } from '@ihui/shared/design/static-html-buttons'
import { ensureIhuiStaticFontsStyleTag, IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import { staticHtmlTooltipScript } from '@ihui/shared/design/static-html-tooltip'

interface ArtifactShellConfig {
  id: string
  version: number
  pinned: boolean
  api: string
  base: string
  home: string
  token: string
  title: string
  app?: string
  comments?: boolean
  composerOnly?: boolean
  customAnchors?: boolean
  files?: string
  mcp?: {
    servers: {
      server: string
      kind?: string
      artifact?: string
      tools: string[]
      resources?: boolean
      prompts?: boolean
    }[]
    artifactServers?: {
      server: string
      kind?: string
      artifact?: string
      tools: string[]
      resources?: boolean
      prompts?: boolean
    }[]
  }
  dictation?: boolean
  tts?: boolean
  paste?: boolean
  room?: boolean
  call?: boolean
  desktop?: boolean
  trace?: boolean
  devices?: string[]
  theme?: string
}

export function artifactShellCsp(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    `style-src 'nonce-${nonce}'`,
    "font-src 'self'",
    "frame-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "img-src 'self' data: blob:",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ')
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
}

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  )
}

function legacyArtifactShellHtml(cfg: ArtifactShellConfig, nonce: string): string {
  const config = jsonForScript({ ...cfg, cspNonce: nonce })
  const appHead =
    !cfg.pinned && cfg.app
      ? `<link rel="manifest" href="${escapeHtml(cfg.app)}/app.webmanifest"><link rel="icon" type="image/png" sizes="192x192" href="${escapeHtml(cfg.app)}/app-icon-192.png">`
      : ''
  return `<!doctype html><html lang="zh-CN"><head>${staticHtmlControlsStyleTag(nonce)}<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(cfg.title || cfg.id)}</title>${appHead}<style nonce="${nonce}">:root{--ihui-static-tip-bg:var(--card);--ihui-static-tip-fg:var(--text);--ihui-static-tip-border:var(--line);--shadow-elevation-sm:${ELEVATION_CSS.sm};--shadow-elevation-md:${ELEVATION_CSS.md};--shadow-elevation-lg:${ELEVATION_CSS.lg};--shadow-elevation-xl:${ELEVATION_CSS.xl};color-scheme:light dark;--bg:#f7f7f5;--card:#fff;--line:rgba(0,0,0,.12);--text:#1a1a1a;--muted:#666;--accent:#2563eb}@media(prefers-color-scheme:dark){:root{--bg:#161616;--card:#202020;--line:rgba(255,255,255,.14);--text:#eee;--muted:#aaa;--accent:#7aa2ff}}:root[data-theme="light"]{color-scheme:light;--bg:#f7f7f5;--card:#fff;--line:rgba(0,0,0,.12);--text:#1a1a1a;--muted:#666;--accent:#2563eb}:root[data-theme="dark"]{color-scheme:dark;--bg:#161616;--card:#202020;--line:rgba(255,255,255,.14);--text:#eee;--muted:#aaa;--accent:#7aa2ff}*{box-sizing:border-box}html,body{height:100%;margin:0;background:var(--bg);color:var(--text);font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden}#shell{display:flex;flex-direction:column;height:100%}#bar{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--card);flex:none}#title{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}#bar button{font:inherit;padding:4px 10px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}#bar button[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:transparent}#bar select{font:inherit;padding:4px 6px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit}#bar input[type="search"]{font:inherit;font-size:12px;padding:4px 6px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;width:140px}#findCount{font-size:12px;color:var(--muted);white-space:nowrap}#main{display:flex;flex:1;min-height:0}#stage{position:relative;flex:1;min-width:0;display:flex}#pinhover{position:absolute;z-index:5;pointer-events:none;max-width:240px;background:var(--card);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:8px 10px;box-shadow:var(--shadow-elevation-lg);font-size:12px}#pinhover[hidden]{display:none}#followBar{position:absolute;left:12px;bottom:12px;z-index:6;display:flex;gap:6px;flex-wrap:wrap;align-items:center;max-width:70%;padding:6px 8px;border-radius:8px;background:var(--card);border:1px solid var(--line);box-shadow:var(--shadow-elevation-md)}#followBar[hidden]{display:none}#followBar button{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:12px;padding:3px 8px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}#followBar button.on{background:var(--accent);color:#fff;border-color:transparent}.fdot{width:8px;height:8px;border-radius:6px;background:var(--muted);flex:none}.phlabel{font-weight:600;margin-bottom:2px}.phbody{white-space:pre-wrap;word-break:break-word;max-height:80px;overflow:hidden}.phmeta{color:var(--muted);margin-top:4px}button.soundbtn{position:fixed;z-index:30;display:grid;place-items:center;padding:0;border-radius:8px;background:var(--card);color:var(--text);border:1px solid var(--line);box-shadow:var(--shadow-elevation-sm);cursor:pointer}.soundbtn.light{background:#ffffff;color:#1d1d1f;border-color:rgba(0,0,0,.12)}.soundbtn.dark{background:#222224;color:#f5f5f7;border-color:rgba(255,255,255,.16)}.soundbtn svg{width:16px;height:16px;display:block}#callBar{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:8;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;background:var(--card);border:1px solid var(--line);box-shadow:var(--shadow-elevation-lg);font-size:13px}#callBar[hidden]{display:none}#callBar .cdot{width:8px;height:8px;border-radius:6px;background:#16a34a;flex:none}#callBar.muted .cdot{background:var(--muted)}#callBar button{font:inherit;padding:4px 10px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}#callBar button.primary{background:var(--accent);color:#fff;border-color:transparent}#pins{position:absolute;inset:0;pointer-events:none;overflow:hidden}#pins .pinarea{position:absolute;border:2px solid var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent);border-radius:6px;box-sizing:border-box;pointer-events:none}#pins button{position:absolute;pointer-events:auto;width:22px;height:22px;padding:0;border-radius:6px;border:2px solid #fff;background:var(--accent);color:#fff;font:700 11px/18px system-ui,sans-serif;cursor:grab;touch-action:none;transform:translate(-50%,-50%);box-shadow:var(--shadow-elevation-sm)}iframe{flex:1;border:0;background:var(--bg);min-width:0;width:100%;height:100%}#frame.preview{flex:0 1 auto;margin:0 auto;border-left:1px solid var(--line);border-right:1px solid var(--line)}#panel{width:360px;max-width:45vw;border-left:1px solid var(--line);background:var(--card);display:flex;flex-direction:column;min-height:0}#panel[hidden]{display:none}#panelHead{padding:10px 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:6px;flex-wrap:wrap}#panelHead strong{flex:1}#panelHead select{font:inherit}#panelHead input{font:inherit;font-size:12px;padding:3px 6px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;min-width:96px;flex:1}#threads{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:12px}.thread{border:1px solid var(--line);border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px}.thread.resolved{opacity:.72}.thread.flash{box-shadow:0 0 0 2px var(--accent)}button.others{display:flex;align-items:center;width:100%;height:auto;font:inherit;font-size:12px;line-height:inherit;padding:6px 10px;border:1px dashed var(--line);border-radius:8px;background:transparent;color:var(--muted);cursor:pointer;text-align:left}.others:hover,.othread:hover{border-color:var(--accent);color:var(--text)}.otherlist{display:flex;flex-direction:column;gap:6px}.otherlist[hidden]{display:none}button.othread{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:2px;height:auto;line-height:inherit;text-align:left;font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit;cursor:pointer}.ometa{font-size:11px;color:var(--muted)}.otext{font-size:13px}.tlabel{font-weight:600}.tmeta{font-size:12px;color:var(--muted)}.tquote{border-left:2px solid var(--line);padding-left:8px;color:var(--muted);font-size:13px;white-space:pre-wrap}.comment{position:relative;border-top:1px solid var(--line);padding-top:6px}button.cdel{position:absolute;right:4px;top:4px;height:auto;line-height:1.2;border:0;background:none;color:var(--muted);cursor:pointer;font:14px system-ui,sans-serif;padding:0 4px}.cdel:hover{color:#dc2626}.cedit{margin-left:6px;border:0;background:none;color:var(--muted);cursor:pointer;font:11px system-ui,sans-serif;padding:0}.cedit:hover{color:var(--accent)}.cimgs{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.cimgs[hidden]{display:none}.cimg{position:relative;display:inline-block}.cimg img{max-width:96px;max-height:96px;border-radius:6px;border:1px solid var(--line);display:block}.cimg button{position:absolute;right:-6px;top:-6px;width:18px;height:18px;padding:0;border-radius:6px;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer;font:12px/14px system-ui,sans-serif;line-height:14px}.comment .who{font-size:12px;color:var(--muted)}.comment .body{white-space:pre-wrap;word-break:break-word}.trow{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.trow button,.trow select{font:inherit;font-size:12px;padding:3px 8px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}textarea{width:100%;min-height:60px;resize:vertical;font:inherit;padding:6px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit}#composer{padding:10px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:6px}#composer[hidden]{display:none}.row{display:flex;gap:6px;align-items:center}.row button{font:inherit;padding:5px 12px;border-radius:6px;border:1px solid var(--line);background:var(--accent);color:#fff;cursor:pointer}.row button.plain{background:transparent;color:inherit}#composer .row button[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:transparent}.row select{font:inherit;font-size:12px;max-width:160px}#status{font-size:12px;color:var(--muted);padding:4px 12px;border-top:1px solid var(--line);min-height:24px}#vmenu,#moreMenu,#inviteMenu{position:absolute;top:44px;right:12px;background:var(--card);border:1px solid var(--line);border-radius:8px;box-shadow:var(--shadow-elevation-xl);padding:6px;z-index:10;min-width:220px;max-height:60vh;overflow:auto}#vmenu[hidden],#moreMenu[hidden],#inviteMenu[hidden]{display:none}#vmenu button,#moreMenu button,#inviteMenu button{display:block;width:100%;text-align:left;border:0;background:transparent;color:inherit;padding:6px 8px;border-radius:6px;cursor:pointer;font:inherit}#vmenu button:hover,#moreMenu button:hover,#inviteMenu button:hover{background:rgba(127,127,127,.15)}#inviteMenu button.primary{background:var(--accent);color:#fff;margin-top:6px}#inviteMenu .inviteAsk{padding:6px 8px;display:flex;flex-direction:column;gap:6px;min-width:250px;white-space:normal}#inviteMenu .inviteSep{height:1px;margin:4px 0;background:var(--line)}#bar button.live::before{content:"";display:inline-block;width:6px;height:6px;border-radius:6px;background:#16a34a;margin-right:5px;vertical-align:middle}#dlg,#fg,#fdlg,#mg,#dg,#pg,#perm,#dtier,#storage,#installDlg,#actionDlg{position:fixed;inset:0;background:rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center;z-index:50}#dlg[hidden],#fg[hidden],#fdlg[hidden],#mg[hidden],#dg[hidden],#pg[hidden],#perm[hidden],#dtier[hidden],#storage[hidden],#installDlg[hidden],#actionDlg[hidden],#dictbar[hidden],#ttsbar[hidden]{display:none}.dlgCard p[hidden],.dlgCard input[hidden]{display:none}.dlgCard input{display:block;width:100%;margin:0 0 12px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text);font:inherit}.dlgCard button.danger{border-color:#dc2626;background:#dc2626;color:#fff}.dlgCard{background:var(--card);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:16px;max-width:420px;width:90%;box-shadow:var(--shadow-elevation-xl)}.dlgCard p{margin:8px 0 14px;color:var(--muted);word-break:break-word}.dlgCard .row{justify-content:flex-end}.dlgCard button:disabled{opacity:.5;cursor:default}.permRow{display:flex;align-items:center;gap:6px;padding:6px 0;border-top:1px solid var(--line)}.permRow .pl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.permRow .ps{font-size:12px;color:var(--muted);min-width:66px}.permRow button{font:inherit;font-size:12px;padding:3px 8px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}.permRow button.on{background:var(--accent);color:#fff;border-color:transparent}</style><style nonce="${nonce}">#drawer{position:fixed;top:0;right:0;bottom:0;width:540px;max-width:92vw;background:var(--card);color:var(--text);border-left:1px solid var(--line);box-shadow:var(--shadow-elevation-xl);z-index:70;display:flex;flex-direction:column}#drawer[hidden]{display:none}#drawerTop{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line);flex:none}#drawerTitle{flex:1;font-weight:600}#drawerTop button,#drawer button{font:inherit;font-size:12px;padding:4px 9px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}#drawer button.primary{background:var(--accent);color:#fff;border-color:transparent}#drawer button:disabled{opacity:.5;cursor:default}#drawerBody{flex:1;min-height:0;display:flex;flex-direction:column;padding:10px 12px;gap:8px;overflow:auto}.diff-pick{display:flex;gap:6px;align-items:center}.diff-pick select{font:inherit;font-size:12px;padding:3px 6px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit}.diff-list{flex:1;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:8px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap;word-break:break-word}.dfile{font-weight:600;margin:8px 0 4px;color:var(--muted)}.dl{display:flex;gap:6px}.dl.add{background:rgba(22,163,74,.14)}.dl.del{background:rgba(220,38,38,.14)}.dk{width:12px;flex:none;color:var(--muted)}.dt{white-space:pre-wrap;word-break:break-word}.dskip{color:var(--muted);font-style:italic;margin:2px 0}.db-top{display:flex;gap:6px;align-items:center}.db-top input{flex:1;font:inherit;font-size:12px;padding:5px 8px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit}.db-split{flex:1;min-height:0;display:flex;gap:8px}.db-list{width:180px;flex:none;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:4px;display:flex;flex-direction:column;gap:2px}button.db-item{text-align:left;border:0!important;background:transparent;word-break:break-all;height:auto;min-height:28px;justify-content:flex-start}.db-item.on{background:rgba(127,127,127,.18)}.db-ed{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}.db-ed input,.db-ed textarea{font:12px ui-monospace,SFMono-Regular,Menlo,monospace;padding:6px 8px;border-radius:6px;border:1px solid var(--line);background:transparent;color:inherit}.db-ed textarea{flex:1;min-height:180px;resize:vertical}.db-err{font-size:12px;color:#dc2626;min-height:16px}.db-acts{display:flex;gap:6px;justify-content:flex-end}#bar button.on{border-color:var(--accent)}#vmenu .ver-item{display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:6px 8px;border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font:inherit}#vmenu .ver-item:hover{background:rgba(127,127,127,.15)}#vmenu .ver-tick{width:14px;flex:none;text-align:center;color:var(--accent);font-weight:700}#vmenu .ver-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}#vmenu .ver-title{display:flex;align-items:center;gap:6px;white-space:normal}#vmenu .ver-name{overflow:hidden;text-overflow:ellipsis}#vmenu .ver-tag{font-size:10px;line-height:1.4;padding:0 5px;border-radius:999px;border:1px solid var(--line);color:var(--muted);flex:none}#vmenu .ver-note{font-size:11px;color:var(--muted);font-weight:400}#vmenu .ver-diff-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;width:auto;flex:none;height:auto;line-height:1.2;font-size:11px;padding:2px 7px;border:1px solid var(--line);border-radius:999px;color:var(--muted);cursor:pointer;background:transparent}#vmenu .ver-diff-btn:hover,#vmenu .ver-diff-btn:focus{background:transparent}#vmenu .ver-diff-btn:hover,#vmenu .ver-diff-btn:focus{color:var(--text);border-color:currentColor;outline:none}#vmenu .ver-item[aria-checked="true"]{background:rgba(127,127,127,.1)}</style></head><body><div id="shell"><div id="bar"><span id="title"></span><select id="themeSel" aria-label="Theme"><option value="system">Theme: System</option><option value="light">Theme: Light</option><option value="dark">Theme: Dark</option></select><select id="viewportSel" aria-label="Viewport width"><option value="full">Width: Full</option><option value="1280">Width: 1280px</option><option value="700">Width: 700px</option><option value="400">Width: 400px</option></select><input id="findInput" type="search" placeholder="Find in page" aria-label="Find in page" hidden><span id="findCount" class="tmeta" hidden></span><button id="findPrev" type="button" data-tooltip="Previous match" aria-label="Previous match" hidden>Prev</button><button id="findNext" type="button" data-tooltip="Next match" aria-label="Next match" hidden>Next</button><button id="add" type="button" aria-pressed="false">Add comments</button><button id="toggle" type="button" aria-pressed="true">Comments</button><button id="traceBtn" type="button" aria-pressed="false" hidden>Inspect data trace</button><button id="moreBtn" type="button" data-tooltip="More" aria-label="More" aria-expanded="false">⋯</button><button id="vbtn" type="button" data-tooltip="Versions" aria-label="Versions" aria-haspopup="menu" aria-expanded="false" hidden></button></div><div id="vmenu" hidden role="menu" aria-label="Versions"></div><div id="moreMenu" hidden></div><div id="inviteMenu" hidden role="dialog" aria-label="Invite comments"></div><div id="main"><div id="stage"><iframe id="frame" aria-label="Artifact page" allow="autoplay"></iframe><div id="pins" aria-hidden="true"></div><div id="pinhover" hidden></div><div id="followBar" hidden role="region" aria-label="People"></div><div id="callBar" hidden role="status" aria-live="polite"><span class="cdot"></span><span id="callWhat">Voice call</span><button id="callMute" type="button">Mute</button><button id="callEnd" type="button" class="primary">Hang up</button></div></div><aside id="panel" aria-label="Comments"><div id="panelHead"><strong>Comments</strong><select id="filter" aria-label="Comment filter"><option value="open">Open</option><option value="resolved">Resolved</option><option value="all">All</option></select><select id="authorFilter" aria-label="Comment author filter"><option value="all">All</option><option value="you">You</option><option value="agents">Agents</option><option value="visitors">Visitors</option></select><input id="searchFilter" type="search" placeholder="Filter comments" aria-label="Filter comments"></div><div id="threads"></div><div id="composer" hidden><div id="composerLabel" class="tmeta"></div><textarea id="composerText" placeholder="Write a comment…" aria-label="Comment text"></textarea><div id="composerImgs" class="cimgs" hidden></div><div class="row"><button id="attachImages" type="button" class="plain">Attach image</button><input id="composerImageInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden><button id="composerVoice" type="button" class="plain" data-tooltip="Voice dictation" aria-label="Voice dictation" aria-pressed="false" hidden>Voice</button><select id="composerAgent" aria-label="Agent to send to" hidden></select><button id="postComment" type="button">Post</button><button id="sendAgent" type="button" hidden>Send to agent</button><button id="cancelComposer" type="button" class="plain">Cancel</button></div></div></aside></div><div id="status" role="status"></div></div><div id="dlg" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="dlgTitle"><strong id="dlgTitle">Save file?</strong><p id="dlgMeta"></p><div class="row"><button id="dlgCancel" type="button" class="plain">Cancel</button><button id="dlgSave" type="button">Save</button></div></div></div><div id="fg" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="fgTitle"><strong id="fgTitle">Let this page read files?</strong><p id="fgPath"></p><div class="row"><button id="fgDeny" type="button" class="plain">Don't allow</button><button id="fgAllow" type="button">Allow</button></div></div></div><div id="fdlg" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="fdlgTitle"><strong id="fdlgTitle">Save file?</strong><p id="fdlgMeta"></p><div class="row"><button id="fdlgCancel" type="button" class="plain">Cancel</button><button id="fdlgSave" type="button">Save</button></div></div></div><div id="mg" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="mgTitle"><strong id="mgTitle">Let this page use an MCP server?</strong><p id="mgMeta"></p><div class="row"><button id="mgDeny" type="button" class="plain">Don't allow</button><button id="mgOnce" type="button" class="plain" hidden>Allow once</button><button id="mgAlways" type="button" class="plain" hidden>Always allow tool</button><button id="mgAllow" type="button">Allow</button></div></div></div><div id="dg" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="dgTitle"><strong id="dgTitle">Let this page take dictation?</strong><p id="dgMeta"></p><div class="row"><button id="dgDeny" type="button" class="plain">Don't allow</button><button id="dgAllow" type="button">Allow</button></div></div></div><div id="pg" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="pgTitle"><strong id="pgTitle">Let this page read your clipboard?</strong><p id="pgMeta"></p><div class="row"><button id="pgDeny" type="button" class="plain">Don't allow</button><button id="pgAllow" type="button">Allow</button></div></div></div><div id="perm" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="permTitle"><strong id="permTitle">Permissions</strong><p>Choose what this page may do in this viewer.</p><div id="permList"></div><div class="row"><button id="permClose" type="button">Done</button></div></div></div><div id="dtier" hidden><div class="dlgCard" role="alertdialog" aria-modal="true" aria-labelledby="dtierTitle"><strong id="dtierTitle">Desktop access</strong><p id="dtierMsg"></p><div id="dtierWarn" class="tmeta" hidden></div><div class="row"><button id="dtierNo" type="button" class="plain">Don't allow</button><button id="dtierYes" type="button">Allow</button></div></div></div><div id="dictbar" hidden style="position:fixed;right:12px;bottom:12px;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 12px;display:flex;gap:8px;align-items:center;z-index:40"><span>Listening</span><button id="dictStop" type="button">Stop</button></div><div id="ttsbar" hidden style="position:fixed;right:12px;bottom:12px;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 12px;display:flex;gap:8px;align-items:center;z-index:41"><span id="ttsLabel">Reading aloud</span><button id="ttsStop" type="button">Stop</button></div><div id="storage" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="storageTitle"><strong id="storageTitle">Permissions &amp; storage</strong><div id="storageStats" class="tmeta"></div><div id="storagePerm" class="tmeta"></div><div class="row"><button id="clearDb" type="button" class="plain">Clear data</button><button id="clearAssets" type="button" class="plain">Clear assets</button><button id="storageClose" type="button">Close</button></div></div></div><div id="actionDlg" hidden><div class="dlgCard" role="dialog" aria-modal="true" aria-labelledby="actionTitle"><strong id="actionTitle"></strong><p id="actionMsg"></p><input id="actionInput" type="text" autocomplete="off" hidden><div class="row"><button id="actionCancel" type="button" class="plain">Cancel</button><button id="actionOk" type="button">Save</button></div></div></div><div id="installDlg" hidden><div class="dlgCard" role="alertdialog" aria-modal="true" aria-labelledby="installTitle"><strong id="installTitle"></strong><p id="installMsg"></p><div class="row"><button id="installCancel" type="button" class="plain">Cancel</button><button id="installOk" type="button">Install</button></div></div></div><aside id="drawer" hidden aria-label="Viewer tools"><div id="drawerTop"><strong id="drawerTitle"></strong><button id="drawerClose" type="button">Close</button></div><div id="drawerBody"></div></aside><script nonce="${nonce}">window.__MAGPIE_SHELL__=${config};</script><script nonce="${nonce}">${staticHtmlTooltipScript()}</script><script nonce="${nonce}">${ARTIFACT_SHELL_JS}</script></body></html>`
}

const ARTIFACT_SHELL_SOLID_BACKDROP_CSS = `
.dl.add{background:color-mix(in srgb,rgb(22,163,74) 14%,var(--card))}.dl.del{background:color-mix(in srgb,rgb(220,38,38) 14%,var(--card))}
.db-item.on{background:color-mix(in srgb,rgb(127,127,127) 18%,var(--card))}
#vmenu .ver-item[aria-checked="true"]{background:color-mix(in srgb,rgb(127,127,127) 10%,var(--card))}
`.trim()

/** 产物壳静态半透明底按 var(--card) 预混为不透明色;追加在 </head> 前覆盖旧规则。 */
const ARTIFACT_SHELL_ROW_BUTTON_IDS = [
  'attachImages',
  'composerVoice',
  'postComment',
  'sendAgent',
  'cancelComposer',
  'dlgCancel',
  'dlgSave',
  'fgDeny',
  'fgAllow',
  'fdlgCancel',
  'fdlgSave',
  'mgDeny',
  'mgOnce',
  'mgAlways',
  'mgAllow',
  'dgDeny',
  'dgAllow',
  'pgDeny',
  'pgAllow',
  'permClose',
  'dtierNo',
  'dtierYes',
  'clearDb',
  'clearAssets',
  'storageClose',
  'actionCancel',
  'actionOk',
  'installCancel',
  'installOk',
] as const

const ARTIFACT_SHELL_CHROME_BUTTON_IDS = [
  'findPrev',
  'findNext',
  'add',
  'toggle',
  'traceBtn',
  'moreBtn',
  'vbtn',
  'callMute',
  'callEnd',
  'dictStop',
  'ttsStop',
  'drawerClose',
] as const

/** 给查看器 .row 动作行与工具/抽屉文本按钮补共享静态按钮档；样式放进产物尾部，保持原巨型模板行不动。 */
function upgradeArtifactShellRowButtons(html: string, nonce: string): string {
  const rowButtonStyle = `<style nonce="${nonce}" data-magpie-artifact-shell-buttons>.row button.ihui-btn{font-size:12px;line-height:1;padding:0 12px}#bar button.ihui-btn,#callBar button.ihui-btn,#drawerTop button.ihui-btn,#vmenu button.ihui-btn,#moreMenu button.ihui-btn,#inviteMenu button.ihui-btn,#followBar button.ihui-btn,.trow button.ihui-btn,.permRow button.ihui-btn{font-size:12px;line-height:1;padding:0 12px}.cedit.ihui-btn{font-size:11px;line-height:1;padding:0 10px}#followBar button.fpeer.ihui-btn{height:auto;padding:3px 8px;gap:5px;line-height:inherit}#vmenu button.ver-diff-btn.ihui-btn{height:auto;padding:2px 7px;font-size:11px;line-height:1.2}</style>`
  let out = html.replace(
    '</head>',
    `${staticHtmlButtonsStyleTag(nonce)}${rowButtonStyle}</head>`,
  )
  for (const id of [...ARTIFACT_SHELL_ROW_BUTTON_IDS, ...ARTIFACT_SHELL_CHROME_BUTTON_IDS]) {
    const sizeClass = (ARTIFACT_SHELL_CHROME_BUTTON_IDS as readonly string[]).includes(id)
      ? 'ihui-btn-xs'
      : 'ihui-btn-sm'
    const re = new RegExp(`(<button\\b[^>]*\\bid="${id}"[^>]*)(>)`)
    out = out.replace(re, (_m: string, head: string, close: string) => {
      if (head.includes(' class="')) {
        return `${head.replace(' class="', ` class="ihui-btn ${sizeClass} `)}${close}`
      }
      return `${head} class="ihui-btn ${sizeClass}"${close}`
    })
  }
  return out
}

export function artifactShellHtml(cfg: ArtifactShellConfig, nonce: string): string {
  const html = legacyArtifactShellHtml(cfg, nonce)
    .replaceAll('system-ui,-apple-system,"Segoe UI",sans-serif', IHUI_STATIC_FONT_STACK)
    .replaceAll('system-ui,sans-serif', IHUI_STATIC_FONT_STACK)
  const styled = ensureIhuiStaticFontsStyleTag(html, nonce).replace(
    '</head>',
    `<style nonce="${nonce}">${ARTIFACT_SHELL_SOLID_BACKDROP_CSS}</style></head>`,
  )
  return upgradeArtifactShellRowButtons(styled, nonce)
}

export const ARTIFACT_SHELL_JS = String.raw`(function(){
"use strict";
var S=window.__MAGPIE_SHELL__||{};
var frame=document.getElementById("frame"),panel=document.getElementById("panel"),toggle=document.getElementById("toggle"),addBtn=document.getElementById("add"),threadsEl=document.getElementById("threads"),filterEl=document.getElementById("filter"),themeSel=document.getElementById("themeSel"),composer=document.getElementById("composer"),composerText=document.getElementById("composerText"),composerLabel=document.getElementById("composerLabel"),composerAgent=document.getElementById("composerAgent"),sendAgent=document.getElementById("sendAgent"),statusEl=document.getElementById("status"),vbtn=document.getElementById("vbtn"),vmenu=document.getElementById("vmenu"),traceBtn=document.getElementById("traceBtn"),pinsEl=document.getElementById("pins"),hoverEl=document.getElementById("pinhover"),followBar=document.getElementById("followBar"),composerImgs=document.getElementById("composerImgs"),attachImages=document.getElementById("attachImages"),composerImageInput=document.getElementById("composerImageInput"),composerVoice=document.getElementById("composerVoice"),drawer=document.getElementById("drawer"),drawerTitle=document.getElementById("drawerTitle"),drawerBody=document.getElementById("drawerBody"),drawerClose=document.getElementById("drawerClose");
if(!S.id||!frame)return;
var DEV_CAPS=["camera","microphone","geolocation","midi","motion","screenshare","speech"];
var DEV_NAMES={camera:"Camera",microphone:"Microphone",geolocation:"Location",midi:"MIDI devices",motion:"Motion sensors",screenshare:"Screen sharing",speech:"Speech recognition"};
var DEV_ALLOW={camera:["camera"],microphone:["microphone"],geolocation:["geolocation"],midi:["midi"],motion:["accelerometer","gyroscope","magnetometer"],screenshare:["display-capture"],speech:["microphone"]};
var installEvt=null,installAsk=false,installBtn=null,installDlg=document.getElementById("installDlg"),installTitle=document.getElementById("installTitle"),installMsg=document.getElementById("installMsg"),installCancel=document.getElementById("installCancel"),installOk=document.getElementById("installOk");
var wantInstall=location.hash==="#install";
if(wantInstall){try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}}
var standalone=false;
try{standalone=!!(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true}catch(e){}
function closeInstallAsk(){if(!installAsk)return;installAsk=false;if(installDlg)installDlg.hidden=true}
function showInstallAsk(){
  if(installAsk||!installDlg)return;
  installAsk=true;
  if(installEvt){
    installTitle.textContent='Install "'+(S.title||"this page")+'"?';
    installMsg.textContent="It opens in its own window and always loads the newest version.";
    if(installCancel)installCancel.hidden=false;
    if(installOk)installOk.textContent="Install";
  }else{
    var ua=String(navigator.userAgent||"");
    var safari=/Safari\//.test(ua)&&!/Chrom|Edg\/|Firefox|FxiOS|CriOS/.test(ua);
    installTitle.textContent="Install as app";
    installMsg.textContent=safari?"In Safari, choose File \u203a Add to Dock.":(window.chrome?"Use the install icon in the address bar to install this app.":"This browser can't install apps. Open this page in Chrome, Edge or Safari.");
    if(installCancel)installCancel.hidden=true;
    if(installOk)installOk.textContent="OK";
  }
  installDlg.hidden=false;
}
function installApp(){
  var e=installEvt;if(!e)return;
  installEvt=null;
  if(installBtn){installBtn.remove();installBtn=null}
  closeInstallAsk();
  try{e.prompt()}catch(_){}
}
if(installOk)installOk.addEventListener("click",function(){if(installEvt)installApp();else closeInstallAsk()});
if(installCancel)installCancel.addEventListener("click",closeInstallAsk);
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&installAsk)closeInstallAsk()});
if(!S.pinned&&S.app){
  try{if(navigator.serviceWorker)navigator.serviceWorker.register(S.app+"/app-sw.js",{scope:S.app.replace(/_api$/,"")}).catch(function(){})}catch(_){}
  window.addEventListener("beforeinstallprompt",function(e){
    try{e.preventDefault()}catch(_){}
    installEvt=e;
    if(!installBtn&&!standalone){
      var bar=document.getElementById("bar"),moreBtn=document.getElementById("moreBtn");
      if(bar){
        installBtn=document.createElement("button");
        installBtn.id="installBtn";installBtn.type="button";installBtn.className="ihui-btn ihui-btn-xs";installBtn.setAttribute("data-tooltip","Install as app");installBtn.textContent="Install app";
        installBtn.addEventListener("click",installApp);
        if(moreBtn&&moreBtn.parentNode===bar)bar.insertBefore(installBtn,moreBtn);else bar.appendChild(installBtn);
      }
    }
    if(wantInstall){wantInstall=false;showInstallAsk()}
  });
  window.addEventListener("appinstalled",function(){
    installEvt=null;
    if(installBtn){installBtn.remove();installBtn=null}
    closeInstallAsk();
  });
  if(wantInstall&&!standalone)setTimeout(function(){if(wantInstall){wantInstall=false;showInstallAsk()}},2000);
}
function devKV(cap){return "magpie.artifact."+(S.id||"")+".dev:"+cap}
function devGet(cap){try{var v=localStorage.getItem(devKV(cap));return v==="allow"||v==="deny"?v:"prompt"}catch(e){return "prompt"}}
function devSet(cap,v){try{if(v==="allow"||v==="deny")localStorage.setItem(devKV(cap),v);else localStorage.removeItem(devKV(cap))}catch(e){}}
function syncFrameAllow(){var base=["autoplay","clipboard-write","fullscreen"],seen={autoplay:1,"clipboard-write":1,fullscreen:1};(S.devices||[]).forEach(function(c){if(DEV_CAPS.indexOf(c)>=0&&devGet(c)==="allow")(DEV_ALLOW[c]||[]).forEach(function(t){if(!seen[t]){seen[t]=1;base.push(t)}})});if(frame)frame.setAttribute("allow",base.join("; "))}
var devReloadTimer=null;
function scheduleFrameReload(){if(devReloadTimer)return;devReloadTimer=setTimeout(function(){devReloadTimer=null;hotReload(shown,false,shown)},60)}
function reloadFrame(){pageThere=false;if(!frame||!frame.parentNode)return;var up=frame.parentNode,next=frame.nextSibling;frame.removeAttribute("src");up.removeChild(frame);up.insertBefore(frame,next);syncFrame()}
function devGrantChange(cap,v){var was=devGet(cap);devSet(cap,v);if(was!==v&&(was==="allow"||v==="allow")){syncFrameAllow();scheduleFrameReload()}}
function askDeviceConsent(cap){
  var c=devGet(cap);if(c==="allow")return Promise.resolve(true);if(c==="deny")return Promise.reject({code:"not_granted",message:"the viewer didn't allow this page to use "+cap});
  return askAction({title:"Let \u201c"+(S.title||S.id||"This page")+"\u201d use "+(DEV_NAMES[cap]||cap)+"?",ok:"Allow",cancel:"Don't allow",onOk:function(){return true}}).then(function(ok){
    devGrantChange(cap,ok?"allow":"deny");
    return ok?Promise.resolve(true):Promise.reject({code:"not_granted",message:"the viewer didn't allow this page to use "+cap});
  });
}
var threads=[],versions=[],latest=S.version||0,shown=S.version||0,pageThere=false,pageFollows=false,hotGen=0,hotPending=null,hotWait=null,mode=false,composing=null,consentKey="magpie.artifact."+S.id+".comments";
var themeKey="magpie.artifact."+S.id+".theme",defaultTheme=S.theme==="light"||S.theme==="dark"?S.theme:"system";
var curTheme=(function(){try{var s=localStorage.getItem(themeKey);if(s==="light"||s==="dark"||s==="system")return s}catch(e){}return defaultTheme})();
if(curTheme==="system")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=curTheme;
function themePost(){if(frame.contentWindow)frame.contentWindow.postMessage({magpie:"artifact-shell",t:"theme",theme:curTheme},"*")}
var traceOn=false;
function tracePost(){if(frame.contentWindow)frame.contentWindow.postMessage({magpie:"artifact-shell",t:"trace-inspect",on:traceOn},"*")}
function renderTraceBtn(){if(!traceBtn)return;traceBtn.textContent=traceOn?"Stop inspecting trace":"Inspect data trace";traceBtn.setAttribute("aria-pressed",traceOn?"true":"false")}
if(traceBtn){
  if(S.trace)traceBtn.hidden=false;
  traceBtn.addEventListener("click",function(){traceOn=!traceOn;renderTraceBtn();tracePost()});
}
function applyShellTheme(th){
  curTheme=th==="light"||th==="dark"?th:"system";
  if(curTheme==="system")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=curTheme;
  try{if(curTheme===defaultTheme)localStorage.removeItem(themeKey);else localStorage.setItem(themeKey,curTheme)}catch(e){}
  if(themeSel)themeSel.value=curTheme;
  themePost();
}
if(themeSel){themeSel.value=curTheme;themeSel.addEventListener("change",function(){applyShellTheme(themeSel.value)})}
var viewportSel=document.getElementById("viewportSel"),viewportKey="magpie.artifact."+S.id+".viewport",viewportWidths={full:"","1280":"1280px","700":"700px","400":"400px"};
function applyViewport(v){
  if(!Object.prototype.hasOwnProperty.call(viewportWidths,v))v="full";
  var w=viewportWidths[v];
  if(w){frame.classList.add("preview");frame.style.width=w;frame.style.maxWidth="100%"}
  else{frame.classList.remove("preview");frame.style.width="";frame.style.maxWidth=""}
  frame.style.margin="0 auto";
  if(viewportSel)viewportSel.value=v;
  try{if(v==="full")localStorage.removeItem(viewportKey);else localStorage.setItem(viewportKey,v)}catch(e){}
  if(frame.contentWindow)frame.contentWindow.postMessage({magpie:"artifact-shell",t:"viewport",width:w||"full"},"*");
}
(function(){var saved="full";try{var s=localStorage.getItem(viewportKey);if(s&&Object.prototype.hasOwnProperty.call(viewportWidths,s))saved=s}catch(e){}applyViewport(saved)})();
if(viewportSel)viewportSel.addEventListener("change",function(){applyViewport(viewportSel.value)});
var findInput=document.getElementById("findInput"),findCount=document.getElementById("findCount"),findPrev=document.getElementById("findPrev"),findNext=document.getElementById("findNext"),findReq=0,findState={count:0,index:0,query:""};
function ensureFindBar(){if(findInput)findInput.hidden=false;if(findCount)findCount.hidden=false;if(findPrev)findPrev.hidden=false;if(findNext)findNext.hidden=false}
function findSend(query,index){toPage({t:"find",req:++findReq,query:query||"",index:Math.max(0,index||0)})}
function runFind(step){
  ensureFindBar();if(!findInput)return;
  var q=findInput.value||"";
  if(!q){findState.count=0;findState.index=0;findState.query="";if(findCount)findCount.textContent="";findSend("",0);return}
  if(findState.query!==q){findState.query=q;findState.index=0}
  if(typeof step==="number"&&findState.count)findState.index=(findState.index+step+findState.count)%findState.count;
  findSend(q,findState.index);
}
if(findInput){
  findInput.addEventListener("input",function(){runFind()});
  findInput.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();runFind(e.shiftKey?-1:1)}else if(e.key==="Escape"){findInput.value="";runFind()}});
  findPrev.addEventListener("click",function(){runFind(-1)});
  findNext.addEventListener("click",function(){runFind(1)});
  document.addEventListener("keydown",function(e){if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&(e.key==="f"||e.key==="F")){e.preventDefault();ensureFindBar();findInput.focus();findInput.select()}},true);
}
var agents=[],pickedAgent="",sendSeq=0,sendAsks={},placed={},threadEls={},composerPending=[],caReg=null,caPlaced={},caMoveSeq=0,caMoveWait={},roomSends={},roomSendStates={},loading=Promise.resolve(),uiHello=false;
var dlg=document.getElementById("dlg"),dlgTitle=document.getElementById("dlgTitle"),dlgMeta=document.getElementById("dlgMeta"),dlgSave=document.getElementById("dlgSave"),dlgCancel=document.getElementById("dlgCancel");
var dlgPending=null,dlgShown=0,dlgTimer=null;
function fmtBytes(n){if(n<1024)return n+" B";if(n<1048576)return (n/1024).toFixed(1)+" KB";return (n/1048576).toFixed(1)+" MB"}
function replySave(d,status,error){
  if(!frame.contentWindow)return;
  var m={magpie:"artifact-shell",t:"save-response",req:d.req,status:status};if(error)m.error=error;
  frame.contentWindow.postMessage(m,"*");
}
function closeDlg(result){
  if(!dlgPending)return;
  var p=dlgPending;dlgPending=null;
  if(dlgTimer){clearTimeout(dlgTimer);dlgTimer=null}
  document.removeEventListener("keydown",dlgKey,true);
  dlg.hidden=true;dlgSave.disabled=false;dlgCancel.disabled=false;
  var d=p.req;
  if(result==="saved"){
    try{
      var blob=new Blob([p.blob],{type:"application/octet-stream"});
      var url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download=p.filename;document.body.appendChild(a);a.click();a.remove();
      setTimeout(function(){URL.revokeObjectURL(url)},10000);
    }catch(e){result="declined"}
  }
  replySave(d,result==="saved"?"saved":"declined",result==="saved"?undefined:result);
}
function dlgKey(e){if(e.key==="Escape"){e.preventDefault();if(dlgPending&&Date.now()-dlgShown>=400){e.stopPropagation();closeDlg("declined")}}}
function askSave(d){
  if(dlgPending){replySave(d,"error","rate_limited");return}
  if(!d||typeof d.filename!=="string"||!d.filename||d.filename.length>240||!d.blob||!(d.blob instanceof Blob)||d.blob.size<1||d.blob.size>64<<20){replySave(d,"error","bad_request");return}
  dlgPending={req:d.req,filename:d.filename,blob:d.blob};
  dlgTitle.textContent="Save “"+d.filename+"”?";
  dlgMeta.textContent=fmtBytes(d.blob.size)+" · "+d.filename;
  dlg.hidden=false;dlgShown=Date.now();dlgSave.disabled=true;dlgCancel.disabled=true;
  setTimeout(function(){if(dlgPending){dlgSave.disabled=false;dlgCancel.disabled=false}},400);
  document.addEventListener("keydown",dlgKey,true);
  dlgTimer=setTimeout(function(){closeDlg("declined")},60000);
}
dlgSave.addEventListener("click",function(){if(dlgPending&&!dlgSave.disabled)closeDlg("saved")});
dlgCancel.addEventListener("click",function(){if(dlgPending&&!dlgCancel.disabled)closeDlg("declined")});
var fg=document.getElementById("fg"),fgPath=document.getElementById("fgPath"),fgAllow=document.getElementById("fgAllow"),fgDeny=document.getElementById("fgDeny");
var fdlg=document.getElementById("fdlg"),fdlgTitle=document.getElementById("fdlgTitle"),fdlgMeta=document.getElementById("fdlgMeta"),fdlgSave=document.getElementById("fdlgSave"),fdlgCancel=document.getElementById("fdlgCancel");
var fconsentKey="magpie.artifact."+S.id+".files",fgWait=null,fgCooldown=0,fgTimer=null,fdlgPending=null,fdlgTimer=null;
function fconsent(){try{var v=localStorage.getItem(fconsentKey);return v==="allow"?"allow":v==="deny"?"deny":"prompt"}catch(e){return "prompt"}}
function fconsentSet(v){try{localStorage.setItem(fconsentKey,v)}catch(e){}permPush()}
function finishFg(result){
  if(!fgWait)return;var w=fgWait;fgWait=null;
  if(fgTimer){clearTimeout(fgTimer);fgTimer=null}
  document.removeEventListener("keydown",fgKey,true);fg.hidden=true;
  if(result==="allow"){fconsentSet("allow");w.res(true)}
  else if(result==="deny"){fconsentSet("deny");w.rej({code:"not_granted",message:"the viewer didn't allow reading files"})}
  else{fgCooldown=Date.now()+3000;w.rej({code:"rate_limited",message:"the file question was closed; try again shortly",retryAfterMs:3000})}
}
function fgKey(e){if(e.key==="Escape"&&fgWait){e.preventDefault();e.stopPropagation();finishFg("closed")}}
function ensureFilesConsent(){
  var c=fconsent();
  if(c==="allow")return Promise.resolve(true);
  if(c==="deny")return Promise.reject({code:"not_granted",message:"the viewer didn't allow reading files"});
  var now=Date.now();
  if(now<fgCooldown)return Promise.reject({code:"rate_limited",message:"the file question was just closed; try again shortly",retryAfterMs:fgCooldown-now});
  if(fgWait)return Promise.reject({code:"rate_limited",message:"another file question is open"});
  return new Promise(function(res,rej){
    fgWait={res:res,rej:rej};
    fgPath.textContent=S.files||"";
    fg.hidden=false;fgAllow.disabled=true;fgDeny.disabled=true;
    setTimeout(function(){if(fgWait){fgAllow.disabled=false;fgDeny.disabled=false}},400);
    document.addEventListener("keydown",fgKey,true);
    fgTimer=setTimeout(function(){finishFg("closed")},60000);
  });
}
function finishFdlg(ok){
  if(!fdlgPending)return;var p=fdlgPending;fdlgPending=null;
  if(fdlgTimer){clearTimeout(fdlgTimer);fdlgTimer=null}
  document.removeEventListener("keydown",fdlgKey,true);fdlg.hidden=true;fdlgSave.disabled=false;fdlgCancel.disabled=false;
  if(ok)p.res(true);else p.rej({code:"declined",message:"the viewer didn't save it"});
}
function fdlgKey(e){if(e.key==="Escape"&&fdlgPending&&!fdlgSave.disabled){e.preventDefault();e.stopPropagation();finishFdlg(false)}}
function confirmFileSave(name,size){
  if(dlgPending||fdlgPending)return Promise.reject({code:"rate_limited",message:"another file is waiting for the viewer"});
  return new Promise(function(res,rej){
    fdlgPending={res:res,rej:rej};
    fdlgTitle.textContent="Save “"+name+"”?";
    fdlgMeta.textContent=fmtBytes(size)+" · "+name;
    fdlg.hidden=false;fdlgSave.disabled=true;fdlgCancel.disabled=true;
    setTimeout(function(){if(fdlgPending){fdlgSave.disabled=false;fdlgCancel.disabled=false}},400);
    document.addEventListener("keydown",fdlgKey,true);
    fdlgTimer=setTimeout(function(){finishFdlg(false)},60000);
  });
}
fdlgSave.addEventListener("click",function(){if(fdlgPending&&!fdlgSave.disabled)finishFdlg(true)});
fdlgCancel.addEventListener("click",function(){if(fdlgPending&&!fdlgCancel.disabled)finishFdlg(false)});
function filesPost(body){
  return fetch(S.api+"/_api/files",{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify(Object.assign({t:S.token},body))});
}
function filesJson(body){
  return filesPost(body).then(function(r){return r.text().then(function(t){
    var j={};try{j=JSON.parse(t||"{}")}catch(e){}
    if(!r.ok){var e=j&&j.error?j.error:{code:"unavailable",message:"files call failed"};throw {code:e.code||"unavailable",message:e.message||"files call failed"}}
    return j;
  })});
}
function replyFilesMsg(d,result,error){
  if(!frame.contentWindow)return;
  var m={magpie:"artifact-shell",t:"files-response",req:d.req};
  if(error){m.error={code:error.code||"unavailable",message:error.message||"files failed"};if(typeof error.retryAfterMs==="number")m.error.retryAfterMs=error.retryAfterMs}
  else m.result=result||{};
  frame.contentWindow.postMessage(m,"*");
}
function handleFilesMsg(d){
  if(!S.files){replyFilesMsg(d,null,{code:"capability_disabled",message:"this version has no files folder"});return}
  ensureFilesConsent().then(function(){
    var op=String(d.op||"");
    if(op==="list"){
      var lb={op:"list",path:d.path};if(d.recursive)lb.recursive=true;if(d.cursor!==undefined)lb.cursor=d.cursor;
      return filesJson(lb).then(function(j){var out={entries:Array.isArray(j.entries)?j.entries:[]};if(j.cursor)out.cursor=j.cursor;return out});
    }
    if(op==="read"){
      var rb={op:"read",path:d.path};if(d.offset!==undefined)rb.offset=d.offset;if(d.length!==undefined)rb.length=d.length;
      return filesJson(rb).then(function(j){
        var bin=atob(String(j.bytes||"")),u=new Uint8Array(bin.length);
        for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
        return {bytes:u.buffer,size:Number(j.size)||0,revision:String(j.revision||"")};
      });
    }
    if(op==="download"){
      return filesJson({op:"download",path:d.path}).then(function(info){
        return confirmFileSave(String(info.name||"file"),Number(info.size)||0).then(function(){
          return filesPost({op:"save",path:d.path,revision:info.revision}).then(function(r){
            if(!r.ok)return r.text().then(function(t){
              var j={};try{j=JSON.parse(t||"{}")}catch(e){}
              var e=j&&j.error?j.error:{code:"changed",message:"the file changed"};
              throw {code:e.code||"changed",message:e.message||"the file changed"};
            });
            return r.arrayBuffer();
          }).then(function(buf){
            var blob=new Blob([buf],{type:"application/octet-stream"});
            var url=URL.createObjectURL(blob),a=document.createElement("a");
            a.href=url;a.download=String(info.name||"file");document.body.appendChild(a);a.click();a.remove();
            setTimeout(function(){URL.revokeObjectURL(url)},10000);
            return {status:"saved"};
          });
        });
      });
    }
    throw {code:"bad_request",message:"unknown files op"};
  }).then(function(result){replyFilesMsg(d,result)}).catch(function(e){replyFilesMsg(d,null,e)});
}
function mgEl(id){return document.getElementById(id)}
var mg=mgEl("mg"),mgTitle=mgEl("mgTitle"),mgMeta=mgEl("mgMeta"),mgAllow=mgEl("mgAllow"),mgDeny=mgEl("mgDeny"),mgOnce=mgEl("mgOnce"),mgAlways=mgEl("mgAlways"),mgWait=null,mgTimer=null;
var mcpAborts={},mcpConsentBase="magpie.artifact."+S.id+".mcp:",mMan={};
function mcpAll(){var out=[];if(S.mcp&&Array.isArray(S.mcp.servers))out=out.concat(S.mcp.servers);if(S.mcp&&Array.isArray(S.mcp.artifactServers))out=out.concat(S.mcp.artifactServers);return out}
function mcpEntry(server){var all=mcpAll();for(var i=0;i<all.length;i++)if(all[i].server===server)return all[i];return null}
function mScope(m){return {kind:m.kind==="artifact"?"artifact":"connector",artifact:String(m.artifact||""),tools:Array.isArray(m.tools)?m.tools.slice():[],resources:!!m.resources,prompts:!!m.prompts}}
function mcpWordList(r){var of=Array.isArray(r.tools)?r.tools.slice():[];if(r.resources)of.push("resources");if(r.prompts)of.push("prompts");return of}
function mRecGet(server){
  try{
    var v=localStorage.getItem(mcpConsentBase+server);
    if(v==="deny"||v==="denied")return {g:"denied"};
    if(v==="allow"||v==="granted")return {g:"granted",old:true};
    if(!v)return null;
    var r=JSON.parse(v);if(!r||typeof r!=="object")return null;
    if(r.g!=="granted"&&r.g!=="some"&&r.g!=="denied")return null;
    if(r.g==="denied")return {g:"denied"};
    var s=mScope(r);
    return {g:r.g,kind:s.kind,artifact:s.artifact,tools:s.tools,resources:s.resources,prompts:s.prompts,old:r.old===true};
  }catch(e){return null}
}
function mRecSet(server,r){try{if(!r)localStorage.removeItem(mcpConsentBase+server);else localStorage.setItem(mcpConsentBase+server,JSON.stringify(r))}catch(e){}}
function mSame(r,m){if(!r||r.g==="denied")return false;var s=mScope(m);return r.old?s.kind!=="artifact":r.kind===s.kind&&r.artifact===s.artifact}
function mCovers(r,m){if(!mSame(r,m))return false;var s=mScope(m);if(s.resources&&!r.resources)return false;if(s.prompts&&!r.prompts)return false;return !!r.old||s.tools.every(function(n){return r.tools.indexOf(n)>=0})}
function mStateOf(m){var r=mRecGet(m.server);return !r?"prompt":r.g==="denied"?"denied":mCovers(r,m)?"granted":"prompt"}
function setMGrant(m,g){
  if(g==="prompt"){mRecSet(m.server,null);return}
  if(g==="denied"){mRecSet(m.server,{g:"denied"});return}
  var s=mScope(m);mRecSet(m.server,{g:"granted",kind:s.kind,artifact:s.artifact,tools:s.tools,resources:s.resources,prompts:s.prompts});
}
function setMTool(m,tool){
  var r=mRecGet(m.server),s=mScope(m);
  var n=(r&&r.g!=="denied"&&mSame(r,m))?{kind:s.kind,artifact:s.artifact,tools:r.old?s.tools.slice():r.tools.slice(),resources:!!r.resources,prompts:!!r.prompts}:{kind:s.kind,artifact:s.artifact,tools:[],resources:false,prompts:false};
  if(n.tools.indexOf(tool)<0)n.tools.push(tool);
  n.g=mCovers(Object.assign({g:"some"},n),m)?"granted":"some";
  mRecSet(m.server,n);
}
function mcpGrantState(server){
  var m=mMan[server]||mcpEntry(server),r=mRecGet(server);
  if(!r)return "prompt";if(r.g==="denied")return "denied";
  return m?mCovers(r,m)?"granted":"prompt":r.g==="granted"?"granted":"prompt";
}
function mcpSetGrantByServer(server,g){var e=mMan[server]||mcpEntry(server);if(e)setMGrant(e,g);else mRecSet(server,g==="denied"?{g:"denied"}:null);permPush()}
function mcpErr(code,message,more){var e={code:code,message:message||code};if(more)["server","retryable","retryAfterMs","result"].forEach(function(k){if(more[k]!==undefined)e[k]=more[k]});return e}
function finishMg(result){
  if(!mgWait)return;var w=mgWait;mgWait=null;
  if(mgTimer){clearTimeout(mgTimer);mgTimer=null}
  document.removeEventListener("keydown",mgKey,true);
  mg.hidden=true;mgAllow.disabled=false;mgDeny.disabled=false;mgOnce.disabled=false;mgAlways.disabled=false;
  if(result==="granted"){setMGrant(w.entry,"granted");permPush()}
  else if(result==="tool"){setMTool(w.entry,w.tool);permPush()}
  else if(result==="denied"){setMGrant(w.entry,"denied");permPush()}
  w.res(result==="closed"?"dismissed":result);
}
function mgKey(e){if(e.key==="Escape"&&mgWait){e.preventDefault();e.stopPropagation();finishMg("closed")}}
function askMcp(entry,opts){
  opts=opts||{};
  var tool=opts.tool||"",prim=opts.prim||"",once=opts.once===true;
  if(mgWait)return Promise.resolve("dismissed");
  return new Promise(function(res){
    mgWait={res:res,entry:entry,tool:tool,opts:opts};
    mgTitle.textContent="Let "+(S.title||"this page")+" use "+entry.server+"?";
    var names=entry.tools.slice(0,6),more=entry.tools.length>names.length?" and "+(entry.tools.length-names.length)+" more":"";
    var lines=[];
    if(prim==="resources")lines.push("It can read all resources of "+entry.server+".");
    if(prim==="prompts")lines.push("It can get all prompts of "+entry.server+".");
    if(tool)lines.push("It can run "+tool+" as you.");
    if(names.length)lines.push(names.join(", ")+more);
    if(entry.resources&&prim!=="resources")lines.push("It can read all resources of "+entry.server+".");
    if(entry.prompts&&prim!=="prompts")lines.push("It can get all prompts of "+entry.server+".");
    mgMeta.textContent=lines.join(" ");
    mgOnce.hidden=!once;mgAlways.hidden=!(once&&tool);
    if(once&&tool)mgAlways.textContent="Always allow "+tool;
    mg.hidden=false;
    [mgAllow,mgDeny,mgOnce,mgAlways].forEach(function(b){b.disabled=true});
    setTimeout(function(){if(mgWait){mgAllow.disabled=false;mgDeny.disabled=false;mgOnce.disabled=mgOnce.hidden;mgAlways.disabled=mgAlways.hidden}},400);
    document.addEventListener("keydown",mgKey,true);
    mgTimer=setTimeout(function(){finishMg("closed")},60000);
  });
}
mgAllow.addEventListener("click",function(){if(mgWait&&!mgAllow.disabled)finishMg("granted")});
mgDeny.addEventListener("click",function(){if(mgWait&&!mgDeny.disabled)finishMg("denied")});
mgOnce.addEventListener("click",function(){if(mgWait&&!mgOnce.disabled)finishMg("once")});
mgAlways.addEventListener("click",function(){if(mgWait&&!mgAlways.disabled)finishMg("tool")});
function ensureMcpConsent(server){
  var entry=mcpEntry(server);
  if(!entry)return Promise.reject(mcpErr("not_in_manifest",server+" isn't in the page's manifest",{server:server}));
  var r=mRecGet(server);
  if(r&&r.g==="denied")return Promise.reject(mcpErr("not_in_manifest","the viewer didn't allow "+server,{server:server}));
  if(mCovers(r,entry))return Promise.resolve(true);
  return askMcp(entry,{once:false}).then(function(a){
    if(a==="granted")return true;
    if(a==="denied")throw mcpErr("not_in_manifest","the viewer didn't allow "+server,{server:server});
    throw mcpErr("upstream_error","the MCP question was closed before it was answered",{server:server,retryable:true,retryAfterMs:1000});
  });
}
function mcpHttpError(j,r){
  var e=(j&&j.error&&typeof j.error==="object")?j.error:{code:"upstream_error",message:"MCP call failed ("+r.status+")"};
  return mcpErr(e.code||"upstream_error",e.message||"MCP call failed",e);
}
function mcpPost(body,signal){
  var payload=Object.assign({t:S.token,version:shown},body);
  return fetch(S.api+"/_api/mcp",{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify(payload),cache:"no-store",signal:signal}).then(function(r){
    return r.text().then(function(t){
      var j={};try{j=JSON.parse(t||"{}")}catch(e){}
      if(!r.ok||(j&&j.error))throw mcpHttpError(j,r);
      return j;
    });
  },function(e){
    if(e&&e.name==="AbortError")throw mcpErr("cancelled","the call was cancelled",{server:body.server});
    throw mcpErr("upstream_error","magpie's viewer couldn't reach the MCP route",{server:body.server,retryable:true});
  });
}
function replyMcpMsg(d,result,error){
  if(!frame.contentWindow)return;
  var m={magpie:"artifact-shell",t:"mcp-response",req:d.req};
  if(error){var e={code:error.code||"upstream_error",message:error.message||"MCP call failed"};["server","retryable","retryAfterMs","result"].forEach(function(k){if(error[k]!==undefined)e[k]=error[k]});m.error=e}
  else m.result=result||{};
  frame.contentWindow.postMessage(m,"*");
}
function mcpGrantsNow(){var m={};mcpAll().forEach(function(s){m[s.server]=mcpGrantState(s.server)});return m}
function mcpList(only){
  return mcpPost({op:"list"}).then(function(j){
    var on={},out=[],told=JSON.stringify(mcpGrantsNow());
    mMan={};
    (j.manifest||[]).forEach(function(m){
      mMan[m.server]=m;
      var r=mRecGet(m.server);
      if(r&&r.old&&mCovers(r,m))setMGrant(m,"granted");
    });
    if(JSON.stringify(mcpGrantsNow())!==told)permPush();
    (j.servers||[]).forEach(function(x){on[x.server]=x});
    (j.manifest||[]).forEach(function(m){
      if(only!=null&&m.server!==only)return;
      var g=mStateOf(m);
      if(g==="granted"&&on[m.server])out.push(on[m.server]);
      else if(g==="prompt")out.push({server:m.server,kind:mScope(m).kind,authStatus:"unknown",tools:(m.tools||[]).map(function(n){return {name:n,description:""}})});
    });
    return {servers:out,manifest:j.manifest||[],connected:on,off:j.off,fileArgs:!!j.fileArgs};
  });
}
function mcpOp(d){
  var op=String(d.op||"");
  if(op==="list")return mcpList(d.server).then(function(j){return j.fileArgs?{servers:j.servers,fileArgs:true}:{servers:j.servers}});
  var prim={list_resources:"resources",read_resource:"resources",list_prompts:"prompts",get_prompt:"prompts"}[op]||"";
  if(op!=="call"&&op!=="describe"&&!prim)return Promise.reject(mcpErr("bad_request","unknown mcp op"));
  var server=String(d.server||"");
  if(!server)return Promise.reject(mcpErr("bad_request","server is a required string"));
  if((op==="call"||op==="describe")&&(typeof d.tool!=="string"||!d.tool))return Promise.reject(mcpErr("bad_request","server and tool are strings"));
  if(op==="read_resource"&&(typeof d.uri!=="string"||!d.uri))return Promise.reject(mcpErr("bad_request","server and uri are strings"));
  if(op==="get_prompt"&&(typeof d.prompt!=="string"||!d.prompt))return Promise.reject(mcpErr("bad_request","server and prompt name are strings"));
  var rec=mRecGet(server),asked=false;
  function refused(why){return mcpErr("not_in_manifest",why,{server:server})}
  function no(){return refused("the viewer hasn't allowed "+server+" for this page")}
  if((rec&&rec.g==="denied")||(op==="describe"&&!rec))return Promise.reject(no());
  var ac=new AbortController();mcpAborts[d.req]=ac;
  function ask(){
    asked=true;
    if(op==="describe")return Promise.reject(no());
    if(!d.ask)return Promise.reject(mcpErr("approval_required","a watch never asks: call the tool once, or ask with permissions.request(\"mcp:"+server+"\")",{server:server}));
    return mcpList().then(function(j){
      var m=mMan[server];if(!m)throw refused(server+" isn't in the page's manifest");
      var s=mScope(m);
      if(prim?!s[prim]:s.tools.indexOf(d.tool)<0)throw refused(prim?"the page's manifest doesn't say it uses "+server+"'s "+prim+": declare "+prim+": true beside its tools":"the page's manifest doesn't include "+server+"'s "+d.tool);
      if(!j.connected[server])throw mcpErr("server_not_connected",j.off||"no MCP server named "+server+" is in magpie's Library on this computer",{server:server});
      var r=mRecGet(server);if(r&&r.g==="denied")throw no();
      if(r&&!r.old&&mSame(r,m)&&(prim?r[prim]:r.tools.indexOf(d.tool)>=0))return {allowed:s};
      return askMcp(m,{once:true,tool:prim?"":d.tool,prim:prim}).then(function(a){
        if(a==="granted"||a==="once"||a==="tool")return {allowed:s};
        if(a==="denied")throw refused("the viewer didn't allow "+server+" for this page");
        throw mcpErr("upstream_error","the viewer didn't answer",{server:server,retryable:true,retryAfterMs:3000});
      });
    });
  }
  var ready;
  if(!rec)ready=ask();
  else if(!rec.old)ready=Promise.resolve({allowed:mScope(rec)});
  else ready=mcpList().then(function(){var r=mRecGet(server);return r&&!r.old&&r.g!=="denied"?{allowed:mScope(r)}:ask()});
  function send(a){
    var body={op:op,server:server,allowed:a.allowed};
    if(op==="call"||op==="describe")body.tool=d.tool;
    if(op==="call"){body.input=d.input===undefined?undefined:d.input;body.watch=!!d.watch;body.files=fconsent()==="allow"}
    else if(prim){if(d.uri!==undefined)body.uri=String(d.uri);if(d.prompt!==undefined)body.prompt=String(d.prompt);if(d.input!==undefined)body.input=d.input}
    return mcpPost(body,ac.signal).catch(function(e){
      if(e&&e.code==="approval_required"&&!asked)return ask().then(send);
      if(op!=="call"||body.files||!e||e.code!=="files_consent_required")throw e;
      if(!d.ask)throw mcpErr("approval_required","a watch never asks: read a project file, or call the tool once, to be allowed the folder",{server:server});
      if(!S.files)throw mcpErr("capability_disabled","this page cannot read project files",{server:server});
      return ensureFilesConsent().then(function(){
        if(ac.signal.aborted)throw mcpErr("cancelled","the call was cancelled",{server:server});
        body.files=true;return mcpPost(body,ac.signal);
      },function(fe){
        throw mcpErr(fe&&fe.code?fe.code:"not_granted",fe&&fe.message?fe.message:"the viewer didn't allow reading project files",{server:server});
      });
    });
  }
  return ready.then(function(a){
    if(ac.signal.aborted){delete mcpAborts[d.req];throw mcpErr("cancelled","the call was cancelled",{server:server})}
    return send(a).then(function(j){delete mcpAborts[d.req];return j},function(e){delete mcpAborts[d.req];throw e});
  },function(e){delete mcpAborts[d.req];throw e});
}
function handleMcpMsg(d){
  if(!S.mcp){replyMcpMsg(d,null,mcpErr("capability_disabled","this version doesn't declare mcp"));return}
  mcpOp(d).then(function(j){replyMcpMsg(d,j)},function(e){replyMcpMsg(d,null,e)});
}
function cancelMcp(req){var ctl=mcpAborts[req];if(ctl){try{ctl.abort()}catch(e){}delete mcpAborts[req]}}
function setStatus(t){statusEl.textContent=t||""}
function api(op,payload){
  var body={t:S.token,op:op};if(payload)for(var k in payload)if(Object.prototype.hasOwnProperty.call(payload,k))body[k]=payload[k];
  return fetch(S.api+"/_api/comments",{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(body),cache:"no-store"}).then(function(r){return r.json().then(function(j){if(j&&j.error){var e=new Error(j.error.message||j.error.code);e.code=j.error.code;throw e}return j})});
}
function fmtTime(t){try{return new Date(t).toLocaleString()}catch(e){return String(t||"")}}
function fmtRel(t){var ts=Date.parse(t);if(!ts&&ts!==0)return fmtTime(t);var d=Date.now()-ts;if(isNaN(d))return fmtTime(t);if(d<0)d=0;if(d<45000)return "just now";if(d<3600000)return Math.round(d/60000)+"m ago";if(d<86400000)return Math.round(d/3600000)+"h ago";if(d<7*86400000)return Math.round(d/86400000)+"d ago";try{return new Date(ts).toLocaleDateString()}catch(e){return fmtTime(t)}}
function el(tag,cls,text){var n=document.createElement(tag);if(tag==="button"&&(cls===""||cls==="primary"||cls==="cedit")&&text!=="×"){cls="ihui-btn ihui-btn-xs"+(cls?" "+cls:"")}if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function svgIcon(name){var ns="http://www.w3.org/2000/svg",s=document.createElementNS(ns,"svg");s.setAttribute("viewBox","0 0 16 16");s.setAttribute("width","14");s.setAttribute("height","14");s.setAttribute("aria-hidden","true");var p=document.createElementNS(ns,"path");p.setAttribute("fill","none");p.setAttribute("stroke","currentColor");p.setAttribute("stroke-width","1.8");p.setAttribute("stroke-linecap","round");p.setAttribute("stroke-linejoin","round");p.setAttribute("d",name==="diff"?"M3 5h10M3 11h10M6 3v4M10 9v4":"M3 8.5l3 3 7-8");s.appendChild(p);return s}
function toPage(m){if(!frame.contentWindow)return;m.magpie="artifact-shell";try{frame.contentWindow.postMessage(m,"*")}catch(e){}}
function hotReload(newVer,hard,prevVer){
  if(hard||!pageThere){hotPending=null;reloadFrame();return}
  if(!prevVer)prevVer=shown;
  var gen=++hotGen,finished=false;
  var go=function(snap){
    if(finished)return;finished=true;
    if(hotWait&&hotWait.gen===gen)hotWait=null;
    if(snap)hotPending={gen:gen,from:{ver:String(prevVer),handoff:snap.handoff||"empty"},data:snap.data||{},scroll:snap.scroll||null,focus:snap.focus||null};
    reloadFrame();
  };
  var timer=setTimeout(function(){go({handoff:"snapshot_timeout",data:{}})},900);
  hotWait={gen:gen,done:function(d){clearTimeout(timer);go(d)}};
  toPage({t:"hot-snapshot",gen:gen,fromVer:String(prevVer),toVer:String(newVer),timeoutMs:800});
}
function drawFollowBar(peers,following){
  if(!followBar)return;
  peers=(Array.isArray(peers)?peers:[]).filter(function(p){return p&&typeof p==="object"&&typeof p.peer==="string"}).slice(0,12);
  if(!peers.length){followBar.hidden=true;followBar.textContent="";return}
  followBar.hidden=false;followBar.textContent="";
  peers.forEach(function(p){
    var on=following===p.peer,b=el("button","ihui-btn ihui-btn-xs fpeer"+(on?" on":"")),dot=el("span","fdot");
    if(typeof p.color==="string"&&/^#[0-9a-f]{3,8}$/i.test(p.color))dot.style.backgroundColor=p.color;
    var name=String(p.name==null?"":p.name).replace(/[\s\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069]+/g," ").trim();
    name=Array.from(name).slice(0,40).join("")||p.peer.slice(0,6);
    b.type="button";b.appendChild(dot);b.appendChild(el("span",null,on?"Following "+name:"Follow "+name));
    b.addEventListener("click",function(){toPage({t:on?"room-follow-stop":"room-follow",peer:p.peer})});
    followBar.appendChild(b);
  });
  if(following){var st=el("button","","Stop");st.type="button";st.addEventListener("click",function(){toPage({t:"room-follow-stop"})});followBar.appendChild(st)}
}
function commentImageUrl(id){return S.api+"/comment-image/"+encodeURIComponent(id)+"?t="+encodeURIComponent(S.token)}
function renderImageStrip(wrap,ids){
  if(!wrap)return;wrap.textContent="";wrap.hidden=!ids.length;
  ids.forEach(function(id,idx){
    var box=el("div","cimg"),im=document.createElement("img");im.src=commentImageUrl(id);im.alt="Comment image";
    var rm=el("button","ihui-btn ihui-btn-xs","×");rm.type="button";rm.setAttribute("aria-label","Remove image");
    rm.addEventListener("click",function(){ids.splice(idx,1);renderImageStrip(wrap,ids)});
    box.appendChild(im);box.appendChild(rm);wrap.appendChild(box);
  });
}
function uploadCommentImage(file,ids,wrap){
  if(!file||ids.length>=4)return;
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)){setStatus("Comment images are JPEG, PNG, WebP or GIF");return}
  fetch(S.api+"/comment-image",{method:"POST",headers:{"Content-Type":file.type,"X-Magpie-Token":S.token},body:file,cache:"no-store"})
    .then(function(r){return r.json()})
    .then(function(j){if(j&&j.id&&ids.length<4){ids.push(j.id);renderImageStrip(wrap,ids)}else if(j&&j.error){setStatus(j.error.message||j.error.code)}},function(){setStatus("Image upload failed")});
}
function renderCommentImages(ids){var wrap=el("div","cimgs view");ids.forEach(function(id){var box=el("div","cimg"),im=document.createElement("img");im.src=commentImageUrl(id);im.alt="Comment image";im.loading="lazy";box.appendChild(im);wrap.appendChild(box)});return wrap}
function load(){
  return api("list").then(function(j){
    threads=(Array.isArray(j.threads)?j.threads:[]).concat(Array.isArray(j.linkThreads)?j.linkThreads:[]);versions=Array.isArray(j.versions)?j.versions:[];
    var top=Math.max(latest,j.version||0,versions.length?(versions[0].n||0):0);if(top>latest){var prev=shown;latest=top;if(!S.pinned&&shown<top){shown=top;if(!pageFollows)hotReload(top,false,prev)}}
    agents=j.agent&&Array.isArray(j.agent.agents)?j.agent.agents:[];
    visitorAgent=j.visitorAgent||null;
    var stored="";try{stored=localStorage.getItem("magpie.artifact."+S.id+".agent")||""}catch(e){}
    var def=j.agent&&j.agent.id;
    function has(id){return !!id&&agents.some(function(a){return a.id===id})}
    if(has(stored))pickedAgent=stored;
    else if(!has(pickedAgent))pickedAgent=has(def)?def:((agents[0]&&agents[0].id)||"");
    renderAgents();
    if(versions.length)latest=versions[0].n;renderVersions();renderThreads();openHashThread();caSendThreads();caSendUI();syncRoomSends();setStatus("");
  }).catch(function(e){setStatus(e.message||String(e))});
}
function syncRoomSends(){
  Object.keys(roomSends).forEach(function(tid){
    var th=null;for(var i=0;i<threads.length;i++)if(threads[i].id===tid){th=threads[i];break}
    if(!th||!th.run)return;
    var st=th.run.state==="waiting"?"queued":th.run.state;
    if(roomSendStates[tid]!==st){
      roomSendStates[tid]=st;
      toPage({t:"room-send-status",id:roomSends[tid],state:st,reason:th.run.error||undefined});
      if(st==="done"||st==="failed"||st==="cancelled")delete roomSends[tid];
    }
  });
}
function rejectComposingRoom(code,message){
  if(!composing||!composing.room)return;
  var r=composing.room;composing.room=null;r.answer({error:{code:code,message:message}});
}
function agentName(id){if(visitorAgent&&visitorAgent.id===id&&visitorAgent.name)return visitorAgent.name;for(var i=0;i<agents.length;i++)if(agents[i].id===id)return agents[i].name;return id||"agent"}
function renderAgents(){
  if(!composerAgent||!sendAgent)return;
  composerAgent.textContent="";
  agents.forEach(function(a){var o=document.createElement("option");o.value=a.id;o.textContent=a.name;composerAgent.appendChild(o)});
  if(pickedAgent)composerAgent.value=pickedAgent;
  composerAgent.hidden=agents.length<2;
  sendAgent.hidden=!agents.length;
  sendAgent.textContent=agents.length?"Send to "+agentName(pickedAgent):"";
}
function closeComposer(){voiceStop();composing=null;composer.hidden=true;composerText.value="";composerPending.length=0;renderImageStrip(composerImgs,composerPending);if(caReg)caPost({t:"ca-composing",on:false});caSendUI()}
function rejectPendingPage(code,message){
  if(!composing||!composing.sendPageId)return;
  var pid=composing.sendPageId;composing.sendPageId=null;
  respond(pid,false,{code:code,message:message});
}
function cancelComposer(){
  if(composing&&composing.sendPageId)rejectPendingPage("consent_required","the viewer didn't send it");
  rejectComposingRoom("consent_required","the viewer didn't send it");
  closeComposer();
}
function resetPendingReply(){if(composing&&composing.pendingReply)composing.pendingReply.value=""}
function renderVersions(){
  var wasOpen=!!(vmenu&&!vmenu.hidden);
  var showVer=versions.length>1||S.pinned;
  if(showVer){
    vbtn.hidden=false;
    vbtn.textContent="v"+(S.pinned?(S.version||latest):(shown||latest));
    vbtn.setAttribute("data-tooltip","Versions");vbtn.setAttribute("aria-label","Versions");vbtn.setAttribute("aria-haspopup","menu");
    if(!wasOpen)vbtn.setAttribute("aria-expanded","false");
  }else{
    vbtn.hidden=true;
    closeVersionMenu();
  }
  var focused=null;
  if(wasOpen&&document.activeElement&&vmenu.contains(document.activeElement))focused=document.activeElement.dataset.version||null;
  vmenu.textContent="";
  var current=shown||latest;
  versions.forEach(function(v){
    var cur=v.n===current;
    var b=el("div","ver-item");b.tabIndex=-1;b.addEventListener("keydown",function(ev){if(ev.target!==b)return;if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();ev.stopPropagation();b.click()}});
    b.setAttribute("role","menuitemradio");b.setAttribute("aria-checked",String(cur));b.dataset.version=String(v.n);
    var tick=el("span","ver-tick");if(cur){if(typeof svgIcon==="function")tick.appendChild(svgIcon("check"));else tick.textContent="✓"}tick.setAttribute("aria-hidden","true");b.appendChild(tick);
    var body=el("span","ver-body");
    var title=el("span","ver-title");
    title.appendChild(el("span","ver-name","v"+v.n+(v.label?" · "+v.label:"")));
    if(v.n===latest)title.appendChild(el("span","ver-tag","Latest"));
    body.appendChild(title);
    var who=v.agent==="page"?((v.agentName||"")||"Saved from the page"):(v.agentName||v.agent||"");
    var meta=[who,v.at?fmtRel(v.at):""].filter(Boolean).join(" · ");
    if(meta)body.appendChild(el("span","ver-note",meta));
    b.appendChild(body);
    if(!cur){
      var diff=el("button","ihui-btn ihui-btn-xs ver-diff-btn");diff.type="button";if(typeof svgIcon==="function"){diff.appendChild(svgIcon("diff"));diff.appendChild(document.createTextNode("Diff"))}else diff.textContent="Diff";
      diff.addEventListener("click",function(ev){ev.stopPropagation();closeVersionMenu();openDiffDrawer(v.n,current)});
      diff.addEventListener("keydown",function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();ev.stopPropagation();diff.click()}});
      b.appendChild(diff);
    }
    b.addEventListener("click",function(){switchVersion(v.n)});
    vmenu.appendChild(b);
  });
  if(versions.length>1){
    var cmp=el("button","","Compare versions");cmp.type="button";cmp.setAttribute("role","menuitem");
    cmp.addEventListener("click",function(){closeVersionMenu();var prev=null;for(var i=0;i<versions.length;i++){if(versions[i].n<current){prev=versions[i];break}}openDiffDrawer(prev?prev.n:versions[versions.length-1].n,current)});
    vmenu.appendChild(cmp);
  }
  var dbBtn=el("button","","Browse data");dbBtn.type="button";dbBtn.setAttribute("role","menuitem");
  dbBtn.addEventListener("click",function(){closeVersionMenu();openDBBrowser()});
  vmenu.appendChild(dbBtn);
  var srcBtn=el("button","","View source");srcBtn.type="button";srcBtn.setAttribute("role","menuitem");
  srcBtn.addEventListener("click",function(){closeVersionMenu();openSourceDrawer()});
  vmenu.appendChild(srcBtn);
  var expHtml=el("button","","Export HTML");expHtml.type="button";expHtml.setAttribute("role","menuitem");
  expHtml.addEventListener("click",function(){closeVersionMenu();downloadExport("html")});
  vmenu.appendChild(expHtml);
  var expZip=el("button","","Export ZIP");expZip.type="button";expZip.setAttribute("role","menuitem");
  expZip.addEventListener("click",function(){closeVersionMenu();downloadExport("zip")});
  vmenu.appendChild(expZip);
  if(wasOpen)openVersionMenu(focused);
}
function versionOutside(e){if(vmenu&&!vmenu.hidden&&!vmenu.contains(e.target)&&(!vbtn||!vbtn.contains(e.target)))closeVersionMenu()}
function versionLost(){closeVersionMenu()}
function closeVersionMenu(focus){
  if(!vmenu)return;
  vmenu.hidden=true;
  document.removeEventListener("pointerdown",versionOutside,true);
  window.removeEventListener("resize",placeVersionMenu);
  window.removeEventListener("blur",versionLost);
  if(vbtn){vbtn.classList.remove("on");vbtn.setAttribute("aria-expanded","false");if(focus)vbtn.focus()}
}
function switchVersion(n){
  closeVersionMenu();
  var current=shown||latest;
  if(!S.base||!S.id)return;
  if(n===current&&(n!==latest||!S.pinned))return;
  var base=(S.base||"/a/")+S.id+(n===latest?"":"@"+n)+"/";
  location.assign(base);
}
function placeVersionMenu(){
  if(!vmenu||vmenu.hidden||!vbtn||!vbtn.getBoundingClientRect)return;
  var r=vbtn.getBoundingClientRect(),vh=window.innerHeight||0,vw=window.innerWidth||0,mh=vmenu.offsetHeight||0;
  var top=Math.round(r.bottom+6),right=Math.max(8,Math.round(vw-r.right));
  if(vh&&top+mh>vh-8&&r.top-mh-6>=8)top=Math.round(r.top-mh-6);
  vmenu.style.top=top+"px";vmenu.style.right=right+"px";
}
function openVersionMenu(focusVersion){
  if(!vbtn||vbtn.hidden||!versions.length)return;
  closeVersionMenu();
  if(moreMenu){moreMenu.hidden=true;if(moreBtn)moreBtn.setAttribute("aria-expanded","false")}
  if(inviteMenu&&!inviteMenu.hidden)closeInviteMenu();
  vmenu.hidden=false;
  vbtn.classList.add("on");vbtn.setAttribute("aria-expanded","true");
  placeVersionMenu();
  if(typeof requestAnimationFrame==="function")requestAnimationFrame(placeVersionMenu);
  window.addEventListener("resize",placeVersionMenu);
  document.addEventListener("pointerdown",versionOutside,true);
  window.addEventListener("blur",versionLost);
  var target=null;
  if(focusVersion)target=vmenu.querySelector('[data-version="'+focusVersion+'"]');
  if(!target){
    var cur=String(S.pinned?(S.version||latest):(shown||latest));
    target=vmenu.querySelector('[data-version="'+cur+'"]');
  }
  if(!target)target=vmenu.querySelector(".ver-item");
  (target||vbtn).focus();
}
vmenu.onkeydown=function(e){
  var items=Array.prototype.slice.call(vmenu.querySelectorAll(".ver-item"));
  var i=items.indexOf(document.activeElement),n=items.length;
  if(!n)return;
  if(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key==="Home"||e.key==="End"){
    e.preventDefault();
    i=e.key==="Home"?0:e.key==="End"?n-1:(i+(e.key==="ArrowDown"?1:n-1))%n;
    items[i].focus();
  }else if(e.key==="Escape"){e.preventDefault();closeVersionMenu(true)}
  else if(e.key==="Tab"){closeVersionMenu()}
};
var inviteState=null,inviteBtn=null,inviteMenu=document.getElementById("inviteMenu"),visitorAgent=null;
function titledShareUrl(url){
  var name=String(S.title||"").replace(/\s+/g," ").trim();
  return name&&name!=="Untitled"?name+" "+url:url;
}
function fallbackCopyText(text){
  try{
    var ta=document.createElement("textarea");ta.value=text;ta.style.cssText="position:fixed;opacity:0";
    document.body.appendChild(ta);ta.select();var ok=false;try{ok=document.execCommand("copy")}catch(_){}
    ta.remove();return ok;
  }catch(_){return false}
}
function copyText(text){
  var cb=navigator.clipboard,w;
  if(typeof text==="string"){
    if(!cb||!cb.writeText)return Promise.resolve(fallbackCopyText(text));
    try{w=cb.writeText(text)}catch(_){return Promise.resolve(fallbackCopyText(text))}
  }else{
    var plain=function(){return text.then(function(s){return cb&&cb.writeText?cb.writeText(s):(fallbackCopyText(s)?Promise.resolve():Promise.reject())})};
    try{
      if(cb&&cb.write&&typeof ClipboardItem!=="undefined"){
        w=cb.write([new ClipboardItem({"text/plain":text.then(function(s){return new Blob([s],{type:"text/plain"})})})]).catch(plain);
      }else{
        w=plain();
      }
    }catch(_){w=plain()}
  }
  return Promise.resolve(w).then(function(){return true},function(){return false});
}
function setInvite(r){inviteState=r&&r.can?r:null;drawInvite()}
function loadInvite(){api("invite",{}).then(setInvite,function(){})}
function closeInviteMenu(focus){
  if(!inviteMenu||inviteMenu.hidden)return;
  inviteMenu.hidden=true;inviteMenu.textContent="";
  document.removeEventListener("pointerdown",inviteOutside,true);
  window.removeEventListener("blur",inviteLost);
  if(inviteBtn){inviteBtn.classList.remove("on");inviteBtn.setAttribute("aria-expanded","false");if(focus)inviteBtn.focus()}
}
function inviteOutside(e){
  if(inviteMenu&&!inviteMenu.hidden&&inviteBtn&&!inviteMenu.contains(e.target)&&!inviteBtn.contains(e.target))closeInviteMenu();
}
function inviteLost(){closeInviteMenu()}
function inviteCopy(yes){
  yes.disabled=true;
  var on=api("invite-on",{}).then(function(r){setInvite(r);return titledShareUrl(r.url||"")});
  var copied=copyText(on);
  on.then(function(){return load()}).then(function(){return copied}).then(function(ok){
    if(ok){closeInviteMenu();setStatus("Link copied")}
    else{openInviteMenu();setStatus(inviteState&&inviteState.url?inviteState.url:"Copy the link")}
  },function(e){yes.disabled=false;setStatus(e.message||String(e))});
}
function drawInvite(){
  if(!inviteState){
    closeInviteMenu();
    if(inviteBtn){inviteBtn.remove();inviteBtn=null}
    return;
  }
  if(!inviteBtn){
    var bar=document.getElementById("bar"),moreBtn=document.getElementById("moreBtn"),installBtn=document.getElementById("installBtn");
    if(!bar||!moreBtn)return;
    inviteBtn=el("button","","Invite comments");
    inviteBtn.id="inviteBtn";inviteBtn.type="button";inviteBtn.setAttribute("data-tooltip","Invite comments");
    inviteBtn.setAttribute("aria-label","Invite comments");inviteBtn.setAttribute("aria-haspopup","dialog");inviteBtn.setAttribute("aria-expanded","false");
    inviteBtn.addEventListener("click",function(){inviteMenu&&!inviteMenu.hidden?closeInviteMenu(true):openInviteMenu()});
    bar.insertBefore(inviteBtn,installBtn||moreBtn);
  }
  if(inviteState.on)inviteBtn.classList.add("live");else inviteBtn.classList.remove("live");
}
function openInviteMenu(){
  if(!inviteState||!inviteMenu)return;
  closeInviteMenu();
  if(moreMenu)moreMenu.hidden=true;
  closeVersionMenu();
  inviteMenu.textContent="";
  if(!inviteState.on){
    var ask=el("div","inviteAsk");
    ask.appendChild(el("div","tmeta","Anyone with the link can open this page on "+(inviteState.host||location.host)+", comment, and see each other's comments."));
    var yes=el("button","primary","Invite and copy link");yes.type="button";
    yes.addEventListener("click",function(){inviteCopy(yes)});
    ask.appendChild(yes);inviteMenu.appendChild(ask);
  }
  if(inviteState.url){
    if(!inviteState.on)inviteMenu.appendChild(el("div","inviteSep"));
    var copy=el("button","","Copy link");copy.type="button";
    copy.addEventListener("click",function(){copyText(titledShareUrl(inviteState.url)).then(function(ok){setStatus(ok?"Link copied":inviteState.url)})});
    inviteMenu.appendChild(copy);
    if(inviteState.on){
      var off=el("button","","Stop comments");off.type="button";
      off.addEventListener("click",function(){
        off.disabled=true;
        api("invite-off",{}).then(function(r){setInvite(r);return load()}).then(function(){closeInviteMenu();setStatus("Comments stopped")},function(e){off.disabled=false;setStatus(e.message||String(e))});
      });
      inviteMenu.appendChild(off);
    }
    var stop=el("button","","Stop sharing");stop.type="button";
    stop.addEventListener("click",function(){
      askConfirm("Stop sharing?","The link stops working. The page stays on this computer.","Stop sharing",function(){
        return api("unshare",{}).then(function(r){setInvite(r);if(storageDlg&&!storageDlg.hidden)renderStoragePerm(r,[],[],[]);return load()}).then(function(){setStatus("Sharing stopped")});
      },true);
    });
    inviteMenu.appendChild(stop);
  }
  inviteMenu.hidden=false;
  if(inviteBtn){inviteBtn.classList.add("on");inviteBtn.setAttribute("aria-expanded","true")}
  document.addEventListener("pointerdown",inviteOutside,true);
  window.addEventListener("blur",inviteLost);
}
function closeDrawer(){if(!drawer)return;drawer.hidden=true;drawerTitle.textContent="";drawerBody.textContent=""}
if(drawerClose)drawerClose.addEventListener("click",closeDrawer);
function openDrawer(title){if(!drawer)return null;drawerTitle.textContent=title;drawerBody.textContent="";drawer.hidden=false;return drawerBody}
function appendDiffRows(list,rows){
  (rows||[]).forEach(function(r){
    if(r.k==="…"){list.appendChild(el("div","dskip","Unchanged lines: "+(r.n||0)));return}
    var d=el("div","dl"+(r.k==="+"?" add":r.k==="-"?" del":""));
    d.appendChild(el("span","dk",r.k==="="?" ":r.k));
    var txt=(r.before?"…"+r.before+"… ":"")+(r.t||"")+(r.after?" …"+r.after+"…":"");
    d.appendChild(el("span","dt",txt));
    list.appendChild(d);
  });
}
function openDiffDrawer(fromVer,toVer){
  var body=openDrawer("Compare versions");if(!body)return;
  var fromSel=el("select","diff-sel"),toSel=el("select","diff-sel");
  versions.forEach(function(v){
    var o1=el("option",null,"Version "+v.n);o1.value=String(v.n);if(v.n===fromVer)o1.selected=true;fromSel.appendChild(o1);
    var o2=el("option",null,"Version "+v.n);o2.value=String(v.n);if(v.n===toVer)o2.selected=true;toSel.appendChild(o2);
  });
  var bar=el("div","diff-pick");bar.appendChild(fromSel);bar.appendChild(el("span",null,"→"));bar.appendChild(toSel);
  var list=el("div","diff-list","…");
  body.appendChild(bar);body.appendChild(list);
  function loadDiff(){
    var a=parseInt(fromSel.value,10)||fromVer,b=parseInt(toSel.value,10)||toVer;
    list.textContent="…";
    api("diff",{version:b,compareVersion:a}).then(function(j){
      if(drawer.hidden)return;
      list.textContent="";
      var files=Array.isArray(j&&j.files)?j.files:[];
      if(!files.length){list.appendChild(el("div","dskip","No changes between these versions"));return}
      files.forEach(function(f){
        var badge=f.status==="added"?" (+)":f.status==="removed"?" (−)":"";
        list.appendChild(el("div","dfile",f.name+badge));
        if(f.much)list.appendChild(el("div","dskip","Too much changed to show here."));
        else appendDiffRows(list,f.rows);
      });
    },function(e){if(!drawer.hidden)list.textContent=e.message||String(e)});
  }
  fromSel.addEventListener("change",loadDiff);toSel.addEventListener("change",loadDiff);loadDiff();
}
var VISITOR_WHYNOT={old:"{agent} can change the page from version {version} on",key:"{agent} can change the page only with Magpie's key",model:"Pick a model for {agent} in Magpie to have it change the page",subscription:"Visitors' comments aren't given to a Claude subscription",system:"{agent} can't change the page on Windows yet"};
function visitorWhy(why,names){var msg=VISITOR_WHYNOT[why];if(!msg)return "";return msg.replace("{agent}",names.agent||"").replace("{version}",names.version||"")}
function giveVisitors(th,b){
  b.disabled=true;
  api("send",{thread:th.id,link:true,comments:(th.comments||[]).map(function(c){return c.id})}).then(load,function(e){b.disabled=false;setStatus(e.message||String(e))});
}
function heldRow(){
  var n=latest,row=el("div","trow");
  row.appendChild(el("span","tmeta","Version "+n+" isn't on the link yet"));
  var b=el("button","","Update link");b.type="button";
  b.addEventListener("click",function(){
    b.disabled=true;
    api("link-update",{version:n}).then(function(r){setInvite(r);setStatus("Link updated");return load()},function(e){b.disabled=false;setStatus(e.message||String(e));return load()});
  });
  row.appendChild(b);return row;
}
function visitorRows(th){
  var rows=[],d=th.draft,r=th.run,failed=r&&r.state==="failed";
  if(d){
    var row=el("div","trow");
    row.appendChild(el("span","tmeta",agentName((r&&r.agent)||d.agent)+(d.changes?" is done":" changed nothing")));
    if(d.changes){var see=el("button","","See the change");see.type="button";see.addEventListener("click",function(){openChanges(th.id)});row.appendChild(see)}
    if(d.said)rows.push(el("div","tmeta",d.said));
    rows.push(row);
  }else if(inviteState&&inviteState.version&&latest>inviteState.version&&r&&r.version){
    rows.push(heldRow());
  }
  if(th.resolved||!visitorAgent||(d&&d.changes))return rows;
  var names={agent:visitorAgent.name,version:visitorAgent.needs||""};
  if(!visitorAgent.can){
    var why=visitorWhy(visitorAgent.why,names);
    if(why){var wr=el("div","trow whynot");wr.appendChild(el("span","tmeta",why));rows.push(wr)}
  }else if(!failed){
    var give=el("button","","Have "+names.agent+" change the page");give.type="button";
    give.addEventListener("click",function(){giveVisitors(th,give)});
    var gw=el("div","trow");gw.appendChild(give);rows.push(gw);
  }
  return rows;
}
function openChanges(id){
  var body=openDrawer("Changes");if(!body)return;
  var list=el("div","diff-list","…");list.tabIndex=0;
  var acts=el("div","diff-pick");
  var drop=el("button","","Discard");drop.type="button";
  var use=el("button","primary","Use it");use.type="button";
  acts.appendChild(drop);acts.appendChild(use);
  body.appendChild(list);body.appendChild(acts);
  var sum="";
  function show(){
    use.disabled=true;drop.disabled=false;list.textContent="…";
    return api("changes",{thread:id}).then(function(j){
      if(drawer.hidden||drawerTitle.textContent!=="Changes")return;
      var files=Array.isArray(j&&j.files)?j.files:[];
      var much=files.some(function(f){return f.much});
      list.textContent="";
      if(!files.length)list.appendChild(el("div","dskip","No changes to this page"));
      files.forEach(function(f){
        list.appendChild(el("div","dfile",f.name));
        if(f.much)list.appendChild(el("div","dskip","Too much changed to show here."));
        else appendDiffRows(list,f.rows);
      });
      sum=(j&&j.sum)||"";use.disabled=much;
    },function(e){
      if(drawer.hidden||drawerTitle.textContent!=="Changes")return;
      list.textContent=e.code==="changed"?"The page has changed since, and this no longer fits it.":(e.message||String(e));
      drop.disabled=false;use.disabled=true;
    });
  }
  function act(op){
    drop.disabled=true;use.disabled=true;
    api(op,{thread:id,sum:sum}).then(function(){
      closeDrawer();return load();
    },function(e){
      setStatus(e.code==="changed"?"The page has changed. Look again.":(e.message||String(e)));
      show();
    });
  }
  drop.addEventListener("click",function(){act("discard")});
  use.addEventListener("click",function(){act("use")});
  list.focus();show();
}
function openSourceDrawer(){
  var body=openDrawer("Source");if(!body)return;
  var bar=el("div","diff-pick"),sel=el("select","diff-sel"),copy=el("button","","Copy file"),pre=el("div","diff-list","…");
  copy.type="button";bar.appendChild(sel);bar.appendChild(copy);body.appendChild(bar);body.appendChild(pre);
  var files=[];
  function show(){var f=files[sel.selectedIndex];if(!f){pre.textContent="No files";return}if(typeof f.content==="string")pre.textContent=f.content;else if(f.binary)pre.textContent="Binary file ("+fmtBytes(f.size)+")";else if(f.truncated)pre.textContent="Too large to show ("+fmtBytes(f.size)+")";else pre.textContent=""}
  sel.addEventListener("change",show);
  copy.addEventListener("click",function(){
    var f=files[sel.selectedIndex];if(!f||typeof f.content!=="string")return;
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(f.content).then(function(){setStatus("Source copied")}).catch(function(){setStatus("Copy failed")});
    else setStatus("Clipboard unavailable");
  });
  api("source",{version:shown||latest}).then(function(j){
    if(drawer.hidden)return;
    files=Array.isArray(j.files)?j.files:[];
    files.forEach(function(f){var o=el("option",null,f.path+" · "+fmtBytes(f.size));sel.appendChild(o)});
    show();
  },function(e){pre.textContent=e.message||String(e)});
}
function downloadExport(format){
  fetch(S.api+"/_api/comments",{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({t:S.token,op:"export",format:format,version:shown||latest}),cache:"no-store"}).then(function(r){
    if(!r.ok)return r.json().catch(function(){return null}).then(function(j){throw new Error(j&&j.error&&j.error.message||("Export failed ("+r.status+")"))});
    var name=r.headers.get("X-Magpie-Filename")||("artifact."+format);
    return r.blob().then(function(blob){
      var url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(function(){URL.revokeObjectURL(url)},2000);setStatus("Exported "+name);
    });
  }).catch(function(e){setStatus(e.message||String(e))});
}
var moreBtn=document.getElementById("moreBtn"),moreMenu=document.getElementById("moreMenu"),storageDlg=document.getElementById("storage"),storageStats=document.getElementById("storageStats"),storagePerm=document.getElementById("storagePerm"),shareInviteLinks=[],shareAccessRequests=[],shareAcl=[];
var actionDlg=document.getElementById("actionDlg"),actionTitle=document.getElementById("actionTitle"),actionMsg=document.getElementById("actionMsg"),actionInput=document.getElementById("actionInput"),actionCancel=document.getElementById("actionCancel"),actionOk=document.getElementById("actionOk"),actionState=null;
function closeAction(result){
  if(!actionState)return;
  var st=actionState;actionState=null;
  actionDlg.hidden=true;actionOk.disabled=false;actionCancel.disabled=false;actionOk.className="";actionCancel.hidden=false;
  if(st.resolve)st.resolve(!!result);
}
function submitAction(){
  if(!actionState||actionState.busy)return;
  var st=actionState,opts=st.opts;
  var value=opts.input?actionInput.value.trim():(opts.value||"");
  if(opts.input&&!value){actionMsg.hidden=false;actionMsg.textContent=opts.emptyMessage||"This field cannot be empty";try{actionInput.focus()}catch(_){}return}
  st.busy=true;actionOk.disabled=true;actionCancel.disabled=true;
  Promise.resolve().then(function(){return opts.onOk?opts.onOk(value):true}).then(function(){
    if(actionState===st)closeAction(true);
  },function(e){
    if(actionState!==st)return;
    st.busy=false;actionOk.disabled=false;actionCancel.disabled=false;
    actionMsg.hidden=false;actionMsg.textContent=(e&&e.message)||String(e)||"Failed";
  });
}
function askAction(opts){
  if(!actionDlg)return Promise.resolve(false);
  if(actionState)closeAction(false);
  return new Promise(function(resolve){
    actionState={opts:opts,resolve:resolve,busy:false};
    actionTitle.textContent=opts.title||"";
    actionMsg.textContent=opts.message||"";actionMsg.hidden=!opts.message;
    var withInput=!!opts.input;
    actionInput.hidden=!withInput;
    actionInput.value=withInput?(opts.input.value||""):"";
    actionInput.placeholder=withInput?(opts.input.placeholder||""):"";
    actionOk.textContent=opts.ok||"OK";actionCancel.textContent=opts.cancel||"Cancel";actionOk.className=opts.danger?"danger":"";
    actionOk.disabled=false;actionCancel.disabled=false;actionCancel.hidden=!!opts.hideCancel;
    actionDlg.hidden=false;
    setTimeout(function(){
      if(!actionState||actionState.opts!==opts)return;
      try{if(withInput){actionInput.focus();actionInput.select()}else actionOk.focus()}catch(_){}
    },0);
  });
}
function askConfirm(title,message,ok,onOk,danger){return askAction({title:title,message:message,ok:ok,onOk:onOk,danger:!!danger})}
if(actionOk)actionOk.addEventListener("click",submitAction);
if(actionCancel)actionCancel.addEventListener("click",function(){if(actionState&&!actionState.busy)closeAction(false)});
if(actionInput)actionInput.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();submitAction()}else if(e.key==="Escape"){e.preventDefault();if(actionState&&!actionState.busy)closeAction(false)}});
if(actionDlg)actionDlg.addEventListener("click",function(e){if(e.target===actionDlg&&actionState&&!actionState.busy)closeAction(false)});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&actionState){e.preventDefault();e.stopPropagation();if(!actionState.busy)closeAction(false)}},true);

function renameArtifact(){
  askAction({title:"Rename artifact",input:{value:S.title||"",placeholder:"Title"},ok:"Save",emptyMessage:"Title cannot be empty",onOk:function(next){
    return api("meta",{title:next}).then(function(j){
      S.title=j.title||next;document.title=S.title;
      var t=document.getElementById("title");if(t)t.textContent=S.title;
      try{if(S.title)frame.setAttribute("aria-label",S.title)}catch(_){}
      setStatus("Renamed");
    });
  }});
}
function duplicateArtifact(){
  api("duplicate",{}).then(function(j){
    var url=j&&j.url?j.url:(S.base||"/a/")+((j&&j.id)||"")+"/";
    setStatus("Duplicated");location.assign(url);
  }).catch(function(e){setStatus(e.message||String(e))});
}
function renderStorageStats(st){
  var s=(st&&st.stats)||{};
  storageStats.textContent="Versions: "+(st.versions||0)+" · Files: "+(s.files||0)+" ("+fmtBytes(s.file_bytes||0)+") · DB documents: "+(s.db_docs||0)+" ("+fmtBytes(s.db_bytes||0)+") · Assets: "+(s.assets||0)+" ("+fmtBytes(s.asset_bytes||0)+")";
}
function renderStoragePerm(st,links,requests,acl){
  if(!storagePerm)return;storagePerm.textContent="";
  if(st&&typeof st.can==="boolean")setInvite(st);
  if(Array.isArray(links))shareInviteLinks=links;
  if(Array.isArray(requests))shareAccessRequests=requests;
  if(Array.isArray(acl))shareAcl=acl;
  if(!st||!st.shared){
    shareInviteLinks=[];shareAccessRequests=[];shareAcl=[];
    storagePerm.appendChild(el("div","tmeta","Not shared."));
    var shareBtn=el("button","","Create share link");shareBtn.type="button";
    shareBtn.addEventListener("click",function(){
      shareBtn.disabled=true;
      api("share",{}).then(function(j){renderStoragePerm(j,[],[],[]);setStatus("Share link created")}).catch(function(e){shareBtn.disabled=false;setStatus(e.message||String(e))});
    });
    var createRow=el("div","trow");createRow.appendChild(shareBtn);storagePerm.appendChild(createRow);
    return;
  }
  var cb=document.createElement("input");cb.type="checkbox";cb.id="storageComments";cb.checked=!!st.comments;
  cb.addEventListener("change",function(){
    var op=cb.checked?"invite-on":"invite-off";
    api(op,{}).then(function(j){renderStoragePerm(j);setStatus(cb.checked?"Comments enabled on share":"Comments disabled on share")}).catch(function(e){cb.checked=!cb.checked;setStatus(e.message||String(e))});
  });
  var lab=el("label");lab.appendChild(cb);lab.appendChild(document.createTextNode(" Allow comments on share"));
  storagePerm.appendChild(lab);
  var accessSel=document.createElement("select");accessSel.setAttribute("aria-label","Share access");
  ["anyone","invited"].forEach(function(v){var o=document.createElement("option");o.value=v;o.textContent=v==="anyone"?"Anyone with link":"Invited people only";accessSel.appendChild(o)});
  accessSel.value=st.access||"anyone";
  accessSel.addEventListener("change",function(){
    var prev=st.access||"anyone";
    api("access",{access:accessSel.value}).then(function(j){renderStoragePerm(j);setStatus("Share access updated")}).catch(function(e){accessSel.value=prev;setStatus(e.message||String(e))});
  });
  var accessLab=el("label");accessLab.appendChild(document.createTextNode("Access "));accessLab.appendChild(accessSel);
  var roleSel=document.createElement("select");roleSel.setAttribute("aria-label","Default role");
  ["view","comment","interact","edit","admin"].forEach(function(v){var o=document.createElement("option");o.value=v;o.textContent=v;roleSel.appendChild(o)});
  roleSel.value=st.defaultRole||"view";
  roleSel.addEventListener("change",function(){
    var prev=st.defaultRole||"view";
    api("access",{defaultRole:roleSel.value}).then(function(j){renderStoragePerm(j);setStatus("Default role updated")}).catch(function(e){roleSel.value=prev;setStatus(e.message||String(e))});
  });
  var roleLab=el("label");roleLab.appendChild(document.createTextNode("Role "));roleLab.appendChild(roleSel);
  var modeRow=el("div","trow");modeRow.appendChild(accessLab);modeRow.appendChild(roleLab);storagePerm.appendChild(modeRow);
  storagePerm.appendChild(el("div","tmeta",st.url||""));
  if(st.version)storagePerm.appendChild(el("div","tmeta","v"+st.version));
  var acts=el("div","trow");
  var copyBtn=el("button","","Copy link");copyBtn.type="button";
  copyBtn.addEventListener("click",function(){
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(st.url||"").then(function(){setStatus("Share link copied")}).catch(function(e){setStatus(e.message||String(e))});
    }else{setStatus(st.url||"")}
  });
  var updBtn=el("button","","Update to latest");updBtn.type="button";
  updBtn.addEventListener("click",function(){
    updBtn.disabled=true;
    api("link-update",{}).then(function(j){renderStoragePerm(j);setStatus("Share updated to latest")}).catch(function(e){updBtn.disabled=false;setStatus(e.message||String(e))});
  });
  var stopBtn=el("button","","Stop sharing");stopBtn.type="button";
  stopBtn.addEventListener("click",function(){
    askConfirm("Stop sharing this artifact?","The link stops working. The page stays on this computer.","Stop sharing",function(){
      return api("unshare",{}).then(function(j){renderStoragePerm(j,[],[],[]);setStatus("Sharing stopped")});
    },true);
  });
  acts.appendChild(copyBtn);acts.appendChild(updBtn);acts.appendChild(stopBtn);storagePerm.appendChild(acts);
  storagePerm.appendChild(el("div","tmeta","Invite links"));
  var invRow=el("div","trow");
  var invRole=document.createElement("select");invRole.setAttribute("aria-label","Invite link role");
  ["view","comment","interact","edit","admin"].forEach(function(v){var o=document.createElement("option");o.value=v;o.textContent=v;invRole.appendChild(o)});
  invRole.value="interact";
  var invMax=document.createElement("input");invMax.type="number";invMax.min="1";invMax.value="1";invMax.setAttribute("aria-label","Max uses");invMax.style.width="58px";
  var invTtl=document.createElement("input");invTtl.type="number";invTtl.min="0";invTtl.value="0";invTtl.setAttribute("aria-label","Expires in hours");invTtl.style.width="58px";
  var invBtn=el("button","","Create invite link");invBtn.type="button";
  invBtn.addEventListener("click",function(){
    invBtn.disabled=true;
    api("link-create",{role:invRole.value,maxUses:Number(invMax.value),ttlHours:Number(invTtl.value)}).then(function(j){renderStoragePerm(st,j.links||[]);setStatus("Invite link created")}).catch(function(e){invBtn.disabled=false;setStatus(e.message||String(e))});
  });
  invRow.appendChild(invRole);invRow.appendChild(invMax);invRow.appendChild(el("span","tmeta","max"));invRow.appendChild(invTtl);invRow.appendChild(el("span","tmeta","hours"));invRow.appendChild(invBtn);
  storagePerm.appendChild(invRow);
  if(!shareInviteLinks.length){
    storagePerm.appendChild(el("div","tmeta","No invite links yet."));
  }else{
    shareInviteLinks.forEach(function(l){
      var row=el("div","trow");
      var linkUrl=el("span","tmeta",l.url||"");linkUrl.style.flex="1";linkUrl.style.minWidth="0";linkUrl.style.wordBreak="break-all";
      var cp=el("button","","Copy");cp.type="button";
      cp.addEventListener("click",function(){
        copyText(l.url||"").then(function(ok){setStatus(ok?"Invite link copied":(l.url||""))});
      });
      var rv=el("button","","Revoke");rv.type="button";
      rv.addEventListener("click",function(){
        askConfirm("Revoke this invite link?","Anyone using this link will lose access.","Revoke",function(){
          return api("link-revoke",{linkId:l.id}).then(function(j){renderStoragePerm(st,j.links||[]);setStatus("Invite link revoked")});
        },true);
      });
      row.appendChild(linkUrl);row.appendChild(cp);row.appendChild(rv);storagePerm.appendChild(row);
      var meta=(l.role||"")+" · "+(l.uses||0)+"/"+(l.maxUses||0)+" uses · "+(l.exp?("expires "+new Date(l.exp).toLocaleString()):"never expires");
      storagePerm.appendChild(el("div","tmeta",meta));
    });
  }
  storagePerm.appendChild(el("div","tmeta","Access requests"));
  var pendingRequests=shareAccessRequests.filter(function(r){return r&&r.status==="pending"});
  if(!pendingRequests.length){
    storagePerm.appendChild(el("div","tmeta","No pending requests."));
  }else{
    pendingRequests.forEach(function(req){
      var row=el("div","trow");
      var who=el("span","","");who.textContent=req.name||"Guest";who.style.flex="1";who.style.minWidth="0";who.style.wordBreak="break-word";
      var reqRole=document.createElement("select");reqRole.setAttribute("aria-label","Role for access request");
      ["view","comment","interact","edit","admin"].forEach(function(v){var o=document.createElement("option");o.value=v;o.textContent=v;reqRole.appendChild(o)});
      reqRole.value="view";
      var decide=function(decision){
        api("request-decide",{requestId:req.id,decision:decision,role:reqRole.value}).then(function(j){renderStoragePerm(st,shareInviteLinks,j.requests||[]);setStatus(decision==="approve"?"Access approved":"Access denied")}).catch(function(e){setStatus(e.message||String(e))});
      };
      var yes=el("button","","Approve");yes.type="button";yes.addEventListener("click",function(){decide("approve")});
      var no=el("button","","Deny");no.type="button";no.addEventListener("click",function(){decide("deny")});
      row.appendChild(who);row.appendChild(reqRole);row.appendChild(yes);row.appendChild(no);storagePerm.appendChild(row);
      if(req.note)storagePerm.appendChild(el("div","tmeta",req.note));
    });
  }
  storagePerm.appendChild(el("div","tmeta","People with access"));
  if(!shareAcl.length){
    storagePerm.appendChild(el("div","tmeta","No one has direct access yet."));
  }else{
    shareAcl.forEach(function(entry){
      var row=el("div","trow");
      var who=el("span","",entry.label||entry.subject||"");who.style.flex="1";who.style.minWidth="0";who.style.wordBreak="break-word";
      var aclRole=document.createElement("select");aclRole.setAttribute("aria-label","Role for "+(entry.label||entry.subject||"person"));
      ["view","comment","interact","edit","admin"].forEach(function(v){var o=document.createElement("option");o.value=v;o.textContent=v;aclRole.appendChild(o)});
      aclRole.value=entry.role||"view";
      aclRole.addEventListener("change",function(){
        var prev=entry.role||"view";
        api("acl-update",{subject:entry.subject,role:aclRole.value}).then(function(j){renderStoragePerm(st,shareInviteLinks,shareAccessRequests,j.acl||[]);setStatus("Access role updated")}).catch(function(e){aclRole.value=prev;setStatus(e.message||String(e))});
      });
      var rm=el("button","","Remove");rm.type="button";
      rm.addEventListener("click",function(){
        askConfirm("Remove access for this person?","They will lose direct access to this artifact.","Remove",function(){
          return api("acl-update",{subject:entry.subject,remove:true}).then(function(j){renderStoragePerm(st,shareInviteLinks,shareAccessRequests,j.acl||[]);setStatus("Access removed")});
        },true);
      });
      row.appendChild(who);row.appendChild(aclRole);row.appendChild(rm);storagePerm.appendChild(row);
    });
  }
}
function openStorageDialog(){
  if(!storageDlg)return;storageDlg.hidden=false;storageStats.textContent="Loading…";if(storagePerm)storagePerm.textContent="Loading…";
  api("stats",{}).then(function(st){if(!storageDlg.hidden)renderStorageStats(st)}).catch(function(e){if(!storageDlg.hidden)storageStats.textContent=e.message||String(e)});
  Promise.all([api("invite",{}),api("links",{}),api("requests",{}),api("acl",{})]).then(function(r){if(storageDlg&&!storageDlg.hidden)renderStoragePerm(r[0],(r[1]&&r[1].links)||[],(r[2]&&r[2].requests)||[],(r[3]&&r[3].acl)||[])}).catch(function(e){if(storageDlg&&!storageDlg.hidden)storagePerm.textContent=e.message||String(e)});
}
function clearStorage(what){
  askConfirm("Clear "+what+"?","This cannot be undone.","Clear",function(){
    return api("clear",{what:what}).then(function(){setStatus("Cleared "+what);return api("stats",{})}).then(function(st){if(storageDlg&&!storageDlg.hidden)renderStorageStats(st)});
  },true);
}
function deleteArtifactUi(){
  askAction({title:"Delete this artifact?",message:"This cannot be undone.",ok:"Delete",danger:true,onOk:function(){
    return api("delete",{}).then(function(){setStatus("Artifact deleted");location.assign(S.base||"/a/")});
  }});
}
function printArtifact(){
  try{
    if(frame&&frame.contentWindow){frame.contentWindow.focus();frame.contentWindow.print();return}
  }catch(e){}
  try{window.print()}catch(e2){setStatus("Print unavailable")}
}
if(moreBtn&&moreMenu){
  var addMore=function(label,fn){var b=el("button","",label);b.type="button";b.addEventListener("click",function(){moreMenu.hidden=true;moreBtn.setAttribute("aria-expanded","false");fn()});moreMenu.appendChild(b)};
  addMore("Rename",renameArtifact);
  addMore("Duplicate",duplicateArtifact);
  addMore("Permissions & storage",openStorageDialog);
  addMore("Print",printArtifact);
  addMore("Delete",deleteArtifactUi);
  moreBtn.addEventListener("click",function(e){
    e.stopPropagation();var show=moreMenu.hidden;closeVersionMenu();moreMenu.hidden=!show;moreBtn.setAttribute("aria-expanded",String(show));
  });
  document.addEventListener("click",function(e){
    if(!moreMenu.hidden&&e.target!==moreBtn&&!moreMenu.contains(e.target)){moreMenu.hidden=true;moreBtn.setAttribute("aria-expanded","false")}
  });
}
if(storageDlg){
  document.getElementById("clearDb").addEventListener("click",function(){clearStorage("db")});
  document.getElementById("clearAssets").addEventListener("click",function(){clearStorage("assets")});
  document.getElementById("storageClose").addEventListener("click",function(){storageDlg.hidden=true});
}
function openDBBrowser(){
  var body=openDrawer("Browse data");if(!body)return;
  var qInp=el("input","db-search");qInp.type="search";qInp.placeholder="Filter by path";
  var newBtn=el("button","","New document");newBtn.type="button";
  var topBar=el("div","db-top");topBar.appendChild(qInp);topBar.appendChild(newBtn);
  var split=el("div","db-split"),listEl=el("div","db-list"),edWrap=el("div","db-ed");
  var pathInp=el("input","db-path");pathInp.placeholder="Document path (e.g. items/a)";
  var jsonTa=el("textarea","db-json");jsonTa.spellcheck=false;
  var errEl=el("div","db-err");
  var saveBtn=el("button","primary","Save document");saveBtn.type="button";
  var delBtn=el("button","","Delete");delBtn.type="button";
  var acts=el("div","db-acts");acts.appendChild(delBtn);acts.appendChild(saveBtn);
  edWrap.appendChild(pathInp);edWrap.appendChild(jsonTa);edWrap.appendChild(errEl);edWrap.appendChild(acts);
  split.appendChild(listEl);split.appendChild(edWrap);
  body.appendChild(topBar);body.appendChild(split);
  var curDocs=[],curPath="";
  function selected(doc){
    errEl.textContent="";
    if(!doc){curPath="";pathInp.value="";jsonTa.value="{\n  \n}";delBtn.disabled=true}
    else{curPath=doc.path;pathInp.value=doc.path;jsonTa.value=JSON.stringify(doc.data||{},null,2);delBtn.disabled=false}
    renderList();
  }
  function renderList(){
    listEl.textContent="";
    if(!curDocs.length){listEl.appendChild(el("div","dskip","No documents yet"));return}
    curDocs.forEach(function(doc){
      var it=el("button","ihui-btn ihui-btn-xs db-item"+(doc.path===curPath?" on":""),doc.path);it.type="button";
      it.addEventListener("click",function(){selected(doc)});listEl.appendChild(it);
    });
  }
  function refresh(){
    api("db_browse",{q:qInp.value}).then(function(j){
      if(drawer.hidden||drawerTitle.textContent!=="Browse data")return;
      curDocs=Array.isArray(j&&j.docs)?j.docs:[];renderList();
      if(!curPath&&curDocs.length)selected(curDocs[0]);
    },function(e){if(!drawer.hidden)errEl.textContent=e.message||String(e)});
  }
  newBtn.addEventListener("click",function(){selected(null);pathInp.focus()});
  qInp.addEventListener("input",refresh);
  saveBtn.addEventListener("click",function(){
    errEl.textContent="";
    var p=pathInp.value.trim(),parsed;
    try{parsed=JSON.parse(jsonTa.value)}catch(e){errEl.textContent="Invalid JSON object";return}
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)){errEl.textContent="Invalid JSON object";return}
    saveBtn.disabled=true;
    api("db_put",{path:p,data:parsed}).then(function(){
      saveBtn.disabled=false;curPath=p;setStatus("Saved");refresh();
      if(drawer.hidden||drawerTitle.textContent!=="Browse data")return;
      var found=null;for(var i=0;i<curDocs.length;i++)if(curDocs[i].path===p){found=curDocs[i];break}
      if(found)found.data=parsed;else curDocs.push({path:p,data:parsed});renderList();
    },function(e){saveBtn.disabled=false;errEl.textContent=e.message||String(e)});
  });
  delBtn.addEventListener("click",function(){
    var p=pathInp.value.trim();if(!p)return;
    delBtn.disabled=true;
    api("db_delete",{path:p}).then(function(){
      curPath="";setStatus("Deleted");selected(null);refresh();
    },function(e){delBtn.disabled=false;errEl.textContent=e.message||String(e)});
  });
  refresh();
}
vbtn.addEventListener("click",function(){vmenu.hidden?openVersionMenu():closeVersionMenu(true)});
function consentState(){try{var v=localStorage.getItem(consentKey);if(v==="denied")return "deny";if(v==="granted")return "allow";return "prompt"}catch(e){return "allow"}}
function consentSet(allow){try{localStorage.setItem(consentKey,allow?"granted":"denied")}catch(e){}permPush()}
function consent(){
  var s=consentState();
  if(s==="deny")return Promise.resolve(false);
  if(s==="allow")return Promise.resolve(true);
  return askAction({title:"Let “"+(S.title||S.id)+"” comment as you?",ok:"Allow",cancel:"Don't allow",onOk:function(){return true}}).then(function(ok){consentSet(ok);return ok});
}
function openComposer(data){
  voiceStop();
  if(composing&&composing.room){var prev=composing.room;composing.room=null;prev.answer({error:{code:"unavailable",message:"composer busy"}})}
  composing={anchor:data&&data.anchor,label:data&&data.label,detail:data&&data.detail,quote:data&&data.quote,threadId:data&&data.threadId,sendPageId:data&&data.sendPageId,pendingReply:data&&data.pendingReply,room:(data&&data.room)||null};
  panel.hidden=false;toggle.setAttribute("aria-pressed","true");
  composer.hidden=false;composerLabel.textContent=composing.threadId?"Reply to comment":(composing.label||composing.quote||"Comment on the page");
  composerText.value=data&&typeof data.text==="string"?data.text:"";
  composerPending.length=0;renderImageStrip(composerImgs,composerPending);
  renderAgents();composerText.focus();if(caReg)caPost({t:"ca-composing",on:true});caSendUI();
}
function askPageSend(p){
  if(!frame.contentWindow)return Promise.resolve({handled:false});
  var id="s"+(++sendSeq);
  return new Promise(function(res){
    var timer=setTimeout(function(){delete sendAsks[id];res({handled:false})},15000);
    sendAsks[id]={resolve:function(v){clearTimeout(timer);res(v)},timer:timer};
    try{
      frame.contentWindow.postMessage({magpie:"artifact-shell",t:"send-ask",id:id,text:p.text,anchor:p.anchor&&p.anchor.path?p.anchor.path:null,label:p.label||undefined,threadId:p.threadId||undefined},"*");
    }catch(e){clearTimeout(timer);delete sendAsks[id];res({handled:false})}
  });
}
function pageIds(j,ctx){
  var tid=(j&&j.threadId)||ctx.threadId||(j&&j.thread&&j.thread.id)||"";
  var cid=(j&&j.commentId)||(j&&j.comment&&j.comment.id)||(j&&j.thread&&j.thread.comments&&j.thread.comments[0]&&j.thread.comments[0].id)||"";
  return {threadId:tid,commentId:cid};
}
function postPlainComment(text,ctx,ok,err){
  var imgs=ctx&&ctx.images&&ctx.images.length?ctx.images:null;
  if(ctx&&ctx.threadId){var rp={tid:ctx.threadId,text:text};if(imgs)rp.images=imgs;api("reply",rp).then(ok,err);return}
  var payload={text:text,version:shown||latest};
  if(imgs)payload.images=imgs;
  if(ctx&&ctx.anchor)payload.anchor=ctx.anchor;if(ctx&&ctx.label)payload.label=ctx.label;if(ctx&&ctx.detail)payload.detail=ctx.detail;if(ctx&&ctx.quote)payload.quote=ctx.quote;
  api("create",payload).then(ok,err);
}
function sendComment(kind,text,ctx,agentId,onDone,onSent){
  ctx=ctx||{};
  function afterPlain(j){
    if(ctx.pageId)respond(ctx.pageId,false,{code:"consent_required",message:ctx.forcePlainReason||"the viewer posted it as a plain comment"});
    rejectComposingRoom("consent_required","the viewer posted it as a plain comment");
    onDone&&onDone();closeComposer();load();
  }
  function failed(err){
    if(ctx.pageId){var pid=ctx.pageId;ctx.pageId=null;if(composing&&composing.sendPageId===pid)composing.sendPageId=null;respond(pid,false,{code:(err&&err.code)||"unavailable",message:(err&&err.message)||String(err)})}
    if(onSent)onSent(err||{code:"unavailable",message:"send failed"});
    setStatus((err&&err.message)||String(err));
  }
  if(kind!=="send"){postPlainComment(text,ctx,afterPlain,failed);return}
  if(!agents.length||!agentId){
    var ne={code:"claude_unavailable",message:"no agent can take it on this computer; nothing was posted"};
    if(ctx.pageId){var npid=ctx.pageId;ctx.pageId=null;if(composing&&composing.sendPageId===npid)composing.sendPageId=null;respond(npid,false,ne)}
    if(onSent)onSent(ne);
    setStatus(ne.message);return;
  }
  askPageSend({text:text,anchor:ctx.anchor,label:ctx.label,threadId:ctx.threadId}).then(function(a){
    if(a&&a.handled){
      postPlainComment(text,ctx,function(j){
        if(ctx.pageId)respond(ctx.pageId,true,pageIds(j,ctx));
        if(onSent)onSent(null,j);
        setStatus(a.reply?String(a.reply):"Handled by the page");
        onDone&&onDone();closeComposer();load();
      },failed);
      return;
    }
    if(ctx.threadId){
      var rsp={tid:ctx.threadId,text:text,send:true,agent:agentId};if(ctx.images&&ctx.images.length)rsp.images=ctx.images;
      api("reply",rsp).then(function(j){
        if(ctx.pageId)respond(ctx.pageId,true,pageIds(j,ctx));
        if(onSent)onSent(null,j);
        onDone&&onDone();closeComposer();load();
      },failed);
      return;
    }
    var payload={text:text,send:true,agent:agentId,version:shown||latest};
    if(ctx.images&&ctx.images.length)payload.images=ctx.images;
    if(ctx.anchor)payload.anchor=ctx.anchor;if(ctx.label)payload.label=ctx.label;if(ctx.detail)payload.detail=ctx.detail;if(ctx.quote)payload.quote=ctx.quote;
    api("create",payload).then(function(j){
      if(ctx.pageId)respond(ctx.pageId,true,pageIds(j,ctx));
      if(onSent)onSent(null,j);
      onDone&&onDone();closeComposer();load();
    },failed);
  });
}
function caPost(m){
  if(!frame.contentWindow)return;
  m.magpie="artifact-shell";
  try{frame.contentWindow.postMessage(m,"*")}catch(e){}
}
function caThreadAnchor(t){return t.anchor?(t.anchor.name||t.anchor.path||""):""}
function caSendThreads(){
  if(!caReg||!S.customAnchors)return;
  var list=threads.map(function(t){return {id:t.id,anchor:caThreadAnchor(t),resolved:!!t.resolved,active:false}});
  caPost({t:"ca-threads",threads:list});
  if(caReg.claude)threads.forEach(function(t){
    if(!t.run)return;
    caPost({t:"ca-claude",info:{id:t.id,state:t.run.state==="waiting"?"queued":t.run.state,canOpen:true,canStop:t.run.state==="working"||t.run.state==="waiting"}});
  });
}
function caBuildUI(){
  var cm={};
  threads.forEach(function(t){
    var anc=caThreadAnchor(t);
    cm[t.id]={anchor:anc,resolved:!!t.resolved,display:{type:"pin"},hovered:false,messageCount:t.comments?t.comments.length:1};
    if(t.run&&(t.run.state==="working"||t.run.state==="waiting"))cm[t.id].claude={state:t.run.state==="waiting"?"queued":"working"};
  });
  var comp=composing?{anchor:composing.anchor&&composing.anchor.name||"",sendToClaude:agents.length>0}:null;
  return {comments:cm,composer:comp};
}
function caSendUI(){sendUIState();if(!caReg||!caReg.ui)return;caPost({t:"ca-ui",state:caBuildUI()})}
function uiBuildState(){
  var open=!panel.hidden;
  var openCount=threads.filter(function(t){return !t.resolved}).length;
  return {
    share:{action:"copy",access:"private",label:"Share",open:false},
    comment:{label:"Comments",open:mode||open,mode:mode,list:open,covers:open,count:openCount,badge:openCount>0?String(openCount):undefined,menu:{label:"Comments",open:open}},
    people:{label:"People",open:false,total:1,faces:[{initials:"Y",color:"#0a84ff"}]}
  };
}
function sendUIState(){
  if(!uiHello)return;
  var s=uiBuildState();
  toPage({t:"ui-state",share:s.share,comment:s.comment,people:s.people});
}
var uiAvoidRect=null;
function handleUIAction(d){
  if(d.kind==="comment"){
    if(d.popupAt!==undefined){
      if(d.popupAt&&typeof d.popupAt==="object"){
        var fr=frame.getBoundingClientRect();
        var ax=fr.left+(Number(d.popupAt.x)||0),ay=fr.top+(Number(d.popupAt.y)||0);
        uiAvoidRect={left:ax,top:ay,right:ax+Math.max(0,Number(d.popupAt.width)||0),bottom:ay+Math.max(0,Number(d.popupAt.height)||0)};
      }else uiAvoidRect=null;
    }
    if(d.menu!==undefined||d.list!==undefined){
      var show=d.menu!==undefined?!!d.menu:!!d.list;
      panel.hidden=!show;toggle.setAttribute("aria-pressed",String(show));
    }else if(d.open!==undefined)setMode(!!d.open);
    sendUIState();return;
  }
  if(d.kind==="share"){
    var u=location.href;
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).catch(function(){});
    setStatus("Link copied");sendUIState();
  }
}
function caHandleUISet(d){
  var p=d.patch||{},landed=false;
  if(p.comments&&typeof p.comments==="object"){
    Object.keys(p.comments).forEach(function(id){
      var disp=p.comments[id]&&p.comments[id].display;
      if(disp&&disp.type==="card")focusThread(id);
      else if((disp===null||(disp&&disp.type==="pin"))&&composing&&composing.threadId===id)closeComposer();
    });
  }
  if(p.composer===null){if(composing)closeComposer()}
  else if(p.composer&&typeof p.composer==="object"){openComposer({anchor:p.composer.anchor,label:p.composer.label,detail:p.composer.detail})}
  if(p.focus&&typeof p.focus==="object"){
    var card=threadEls[p.focus.id];
    if(card){
      if(p.focus.on==="reply"){var ta=card.querySelector("textarea");if(ta){ta.focus();landed=true}}
      else{try{card.setAttribute("tabindex","-1");card.focus()}catch(e){}landed=true}
    }
  }
  caPost({t:"ca-ui-done",req:d.req,state:caBuildUI(),landed:landed});
}
function caMoveAnchor(tid,x,y,t,rect,vw,vh){
  var n=++caMoveSeq;
  return new Promise(function(res){
    var timer=setTimeout(function(){delete caMoveWait[n];res({refused:true})},15000);
    caMoveWait[n]={resolve:function(d){clearTimeout(timer);res(d)},timer:timer};
    caPost({t:"ca-move",n:n,id:tid,x:x,y:y});
  }).then(function(r){
    if(!r||r.refused||typeof r.anchor!=="string"){drawPins();return}
    var anchor={path:t.anchor&&t.anchor.path?t.anchor.path:"",name:r.anchor,x:0.5,y:0.5};
    if(typeof r.label==="string")anchor.label=r.label;
    if(typeof r.detail==="string")anchor.detail=r.detail;
    t.anchor=Object.assign({},t.anchor,anchor);
    return api("anchor",{tid:t.id,anchor:anchor}).then(load).catch(function(err){setStatus(err.message||String(err))});
  });
}
function pushPins(){
  if(!frame.contentWindow)return;
  var list=threads.filter(function(t){return !t.resolved&&t.anchor&&t.anchor.path}).slice(0,500).map(function(t){var p={id:t.id,path:t.anchor.path,x:t.anchor.x,y:t.anchor.y};if(typeof t.anchor.w==="number"&&typeof t.anchor.h==="number"){p.w=t.anchor.w;p.h=t.anchor.h}return p});
  try{frame.contentWindow.postMessage({magpie:"artifact-shell",t:"pins",list:list},"*")}catch(e){}
}
function focusThread(tid,revealPath){
  var card=threadEls[tid];
  if(panel.hidden){panel.hidden=false;toggle.setAttribute("aria-pressed","true")}
  if(card){
    if(card.scrollIntoView)try{card.scrollIntoView({block:"center",behavior:"smooth"})}catch(e){}
    card.classList.add("flash");
    setTimeout(function(){card.classList.remove("flash")},1600);
  }
  if(caReg)caPost({t:"ca-reveal",id:tid});
  else if(revealPath&&frame.contentWindow){try{frame.contentWindow.postMessage({magpie:"artifact-shell",t:"reveal",path:revealPath},"*")}catch(e){}}
}
function hidePinHover(){if(hoverEl)hoverEl.hidden=true}
function applyUIAvoid(left,top,hw,hh,vw,vh){
  if(!uiAvoidRect)return {left:left,top:top};
  var fr=frame.getBoundingClientRect();
  var a={left:uiAvoidRect.left-fr.left,top:uiAvoidRect.top-fr.top,right:uiAvoidRect.right-fr.left,bottom:uiAvoidRect.bottom-fr.top},gap=8;
  var hits=left<a.right+gap&&left+hw>a.left-gap&&top<a.bottom+gap&&top+hh>a.top-gap;
  if(hits){
    if(a.bottom+gap+hh<=vh-8)top=a.bottom+gap;
    else if(a.top-gap-hh>=8)top=a.top-gap-hh;
    else if(a.right+gap+hw<=vw-8)left=a.right+gap;
    else if(a.left-gap-hw>=8)left=a.left-gap-hw;
  }
  return {left:left,top:top};
}
function showPinHover(t,i,x,y,vw,vh){
  if(!hoverEl)return;
  var first=(t.comments&&t.comments[0])||{};
  hoverEl.textContent="";
  hoverEl.appendChild(el("div","phlabel",t.label||("Comment "+(i+1))));
  hoverEl.appendChild(el("div","phbody",first.text||""));
  hoverEl.appendChild(el("div","phmeta",(first.agent||first.author||"owner")+" · "+fmtRel(first.at||t.created)+((t.comments&&t.comments.length>1)?" · "+t.comments.length+" comments":"")));
  hoverEl.hidden=false;
  var hw=hoverEl.offsetWidth||220,hh=hoverEl.offsetHeight||60,left=x+14,top=y+14;
  if(left+hw>vw-8)left=Math.max(8,x-hw-14);
  if(top+hh>vh-8)top=Math.max(8,y-hh-14);
  var adj=applyUIAvoid(left,top,hw,hh,vw,vh);left=adj.left;top=adj.top;
  hoverEl.style.left=left+"px";hoverEl.style.top=top+"px";
}
function drawPins(){
  if(!pinsEl)return;
  hidePinHover();
  pinsEl.textContent="";
  var open=threads.filter(function(t){return !t.resolved&&t.anchor&&(t.anchor.path||t.anchor.name)});
  var vw=frame.clientWidth||0,vh=frame.clientHeight||0;
  open.forEach(function(t,i){
    if(caReg&&!mode&&!caReg.pinsOutsideMode)return;
    var p=(caReg&&caPlaced[t.id])||placed[t.id];if(!p||typeof p.x!=="number"||typeof p.y!=="number"||isNaN(p.x)||isNaN(p.y))return;
    var area=typeof p.w==="number"&&typeof p.h==="number"&&p.w>0&&p.h>0;
    var aw=area?p.w:0,ah=area?p.h:0;
    var left=area?Math.min(Math.max(0,p.x),Math.max(0,vw-aw)):p.x;
    var top=area?Math.min(Math.max(0,p.y),Math.max(0,vh-ah)):p.y;
    if(area){
      var box=document.createElement("div");box.className="pinarea";
      box.style.left=left+"px";box.style.top=top+"px";box.style.width=Math.min(aw,Math.max(4,vw))+"px";box.style.height=Math.min(ah,Math.max(4,vh))+"px";
      pinsEl.appendChild(box);
    }
    var x=Math.min(Math.max(12,area?left+aw/2:p.x),Math.max(12,vw-12));
    var y=Math.min(Math.max(12,area?top+ah/2:p.y),Math.max(12,vh-12));
    var b=document.createElement("button");b.type="button";b.className="ihui-btn ihui-btn-xs";b.textContent=String(i+1);
    b.style.left=x+"px";b.style.top=y+"px";
    b.setAttribute("aria-label",t.label||(t.comments&&t.comments[0]&&t.comments[0].text)||"Comment "+(i+1));
    var drag={moved:false};
    b.addEventListener("click",function(){if(drag.moved){drag.moved=false;return}focusThread(t.id,t.anchor.path)});
    b.addEventListener("pointerdown",function(e){
      if(e.button!==undefined&&e.button!==0)return;
      var rect=pinsEl.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,ow=area?aw:0,oh=area?ah:0;
      var ox=area?left:x,oy=area?top:y;
      drag.moved=false;hidePinHover();
      try{b.setPointerCapture(e.pointerId)}catch(_){}
      function mv(ev){
        var dx=ev.clientX-sx,dy=ev.clientY-sy;
        if(Math.abs(dx)+Math.abs(dy)>3)drag.moved=true;
        if(area){
          var bl=Math.min(Math.max(0,ox+dx),Math.max(0,vw-ow)),bt=Math.min(Math.max(0,oy+dy),Math.max(0,vh-oh));
          if(box){box.style.left=bl+"px";box.style.top=bt+"px"}
          b.style.left=Math.min(Math.max(12,bl+ow/2),Math.max(12,vw-12))+"px";
          b.style.top=Math.min(Math.max(12,bt+oh/2),Math.max(12,vh-12))+"px";
        }else{
          b.style.left=Math.min(Math.max(0,ox+dx),Math.max(0,vw))+"px";
          b.style.top=Math.min(Math.max(0,oy+dy),Math.max(0,vh))+"px";
        }
      }
      function done(ev,save){
        b.removeEventListener("pointermove",mv);b.removeEventListener("pointerup",up);b.removeEventListener("pointercancel",cancel);
        try{b.releasePointerCapture(ev.pointerId)}catch(_){}
        if(!save||!drag.moved)return;
        if(caReg&&caReg.move){caMoveAnchor(t.id,Math.min(Math.max(0,ev.clientX-rect.left),Math.max(0,vw)),Math.min(Math.max(0,ev.clientY-rect.top),Math.max(0,vh)),t);return}
        var px=Math.min(Math.max(0,ev.clientX-rect.left),Math.max(0,vw)),py=Math.min(Math.max(0,ev.clientY-rect.top),Math.max(0,vh));
        var nx,ny;
        if(area){
          var nl=Math.min(Math.max(0,px-ow/2),Math.max(0,vw-ow)),nt=Math.min(Math.max(0,py-oh/2),Math.max(0,vh-oh));
          nx=nl/Math.max(1,vw);ny=nt/Math.max(1,vh);
          t.anchor.x=nx;t.anchor.y=ny;placed[t.id]={x:nl,y:nt,w:ow,h:oh};
          api("anchor",{tid:t.id,anchor:{path:t.anchor.path||"",name:t.anchor.name||"",x:nx,y:ny,w:t.anchor.w,h:t.anchor.h}}).then(load).catch(function(err){drag.moved=false;setStatus(err.message||String(err))});
          return;
        }
        nx=px/Math.max(1,vw);ny=py/Math.max(1,vh);
        t.anchor.x=nx;t.anchor.y=ny;placed[t.id]={x:nx*vw,y:ny*vh};
        api("anchor",{tid:t.id,anchor:{path:t.anchor.path||"",name:t.anchor.name||"",x:nx,y:ny}}).then(load).catch(function(err){drag.moved=false;setStatus(err.message||String(err))});
      }
      function up(ev){done(ev,true)}
      function cancel(ev){done(ev,false)}
      b.addEventListener("pointermove",mv);b.addEventListener("pointerup",up);b.addEventListener("pointercancel",cancel);
    });
    b.addEventListener("mouseenter",function(){showPinHover(t,i,x,y,vw,vh)});
    b.addEventListener("mouseleave",hidePinHover);
    b.addEventListener("focus",function(){showPinHover(t,i,x,y,vw,vh)});
    b.addEventListener("blur",hidePinHover);
    pinsEl.appendChild(b);
  });
}
var othersOpen=false;
var authorFilter=document.getElementById("authorFilter"),searchFilter=document.getElementById("searchFilter");
function threadMatchesFilter(t){
  var f=filterEl.value;
  if(f==="open"&&t.resolved)return false;
  if(f==="resolved"&&!t.resolved)return false;
  var af=authorFilter?authorFilter.value:"all",comments=t.comments||[];
  if(af==="you"&&!comments.some(function(c){return !c.agent&&!c.guest}))return false;
  if(af==="agents"&&!comments.some(function(c){return !!c.agent}))return false;
  if(af==="visitors"&&!comments.some(function(c){return !!c.guest}))return false;
  var q=(searchFilter&&searchFilter.value||"").trim().toLowerCase();
  if(q){var blob=((t.label||"")+"\n"+(t.quote||"")+"\n"+comments.map(function(c){return c.text||""}).join("\n")).toLowerCase();if(blob.indexOf(q)<0)return false}
  return true;
}
function threadIsHere(t){return (t.version||1)===(shown||latest||1)}
function versionURLFor(n){return (S.base||"/a/")+S.id+(n===latest?"":"@"+n)+"/"}
function openThreadVersion(t){
  if(!S.base||!S.id)return;
  location.assign(versionURLFor(t.version||1)+"#comment="+encodeURIComponent(t.id));
}
function commentDeepLink(tid,link){if(link&&inviteState&&inviteState.url)return String(inviteState.url).replace(/\/+$/,"")+"/#comment="+encodeURIComponent(tid);return location.origin+location.pathname+location.search+"#comment="+encodeURIComponent(tid)}
function copyCommentLink(tid,link){
  var linkUrl=commentDeepLink(tid,link);
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(linkUrl).then(function(){setStatus("Comment link copied")}).catch(function(){setStatus(linkUrl)})}
  else setStatus(linkUrl);
}
function openHashThread(){
  var m=/^#comment=(.+)$/.exec(location.hash||"");if(!m)return;
  var tid;try{tid=decodeURIComponent(m[1])}catch(e){return}
  var th=null;
  for(var i=0;i<threads.length;i++)if(threads[i].id===tid){th=threads[i];break}
  if(!th)return;
  if(!threadIsHere(th)&&S.base&&S.id){location.replace(versionURLFor(th.version||1)+"#comment="+encodeURIComponent(th.id));return}
  panel.hidden=false;toggle.setAttribute("aria-pressed","true");
  filterEl.value="all";if(authorFilter)authorFilter.value="all";if(searchFilter)searchFilter.value="";
  renderThreads();
  var card=threadEls[tid];
  if(card){if(card.scrollIntoView)try{card.scrollIntoView({block:"center"})}catch(e){}card.classList.add("flash");setTimeout(function(){card.classList.remove("flash")},1600)}
}
addEventListener("hashchange",openHashThread);
function renderOtherThreads(others){
  if(!others.length)return;
  var fold=el("button","ihui-btn ihui-btn-xs others","Other versions ("+others.length+")");
  fold.type="button";fold.setAttribute("aria-expanded",String(othersOpen));
  var rest=el("div","otherlist");rest.hidden=!othersOpen;
  others.forEach(function(t){
    var item=el("button","ihui-btn ihui-btn-xs othread");item.type="button";
    item.setAttribute("data-tooltip","Open this comment on version "+(t.version||1));
    item.appendChild(el("span","ometa","v"+(t.version||1)+(t.resolved?" · Resolved":"")));
    var raw=(t.label||(t.comments&&t.comments[0]&&t.comments[0].text)||"Version "+(t.version||1)).replace(/\s+/g," ").trim();
    if(raw.length>80)raw=raw.slice(0,80)+"…";
    item.appendChild(el("span","otext",raw));
    item.addEventListener("click",function(){openThreadVersion(t)});
    rest.appendChild(item);
  });
  fold.addEventListener("click",function(){othersOpen=!othersOpen;rest.hidden=!othersOpen;fold.setAttribute("aria-expanded",String(othersOpen))});
  threadsEl.appendChild(fold);threadsEl.appendChild(rest);
}
function renderThreads(){
  threadsEl.textContent="";threadEls={};
  var list=threads.filter(threadMatchesFilter);
  var here=list.filter(threadIsHere),others=list.filter(function(t){return !threadIsHere(t)});
  if(!list.length){threadsEl.appendChild(el("div","tmeta",threads.length?"No matching comments":"No comments yet. Open Comments, add one, or ask the page to open its composer."));drawPins();pushPins();return}
  here.forEach(function(t){
    var card=el("div","thread"+(t.resolved?" resolved":""));
    threadEls[t.id]=card;
    if(t.label)card.appendChild(el("div","tlabel",t.label));
    var meta=el("div","tmeta","v"+(t.version||1)+" · "+fmtRel(t.created)+(t.resolved?" · Resolved":"")+(t.link?" · Shared link":""));
    card.appendChild(meta);
    if(t.quote)card.appendChild(el("div","tquote",t.quote));
    (t.comments||[]).forEach(function(c){
      var box=el("div","comment");
      var whoName=c.agent?c.agent:(c.guest?"Visitor · "+(c.author||"Visitor"):(c.author||"owner"));
      var who=el("div","who",whoName+" · "+fmtRel(c.at)+(c.edited?" · edited":""));
      var bodyEl=el("div","body",c.text||"");
      if(!c.agent&&!t.link){
        var cedit=el("button","cedit","Edit");cedit.type="button";cedit.setAttribute("data-tooltip","Edit this comment");cedit.setAttribute("aria-label","Edit this comment");
        cedit.addEventListener("click",function(){
          bodyEl.style.display="none";cedit.style.display="none";
          var ta=document.createElement("textarea");ta.value=c.text||"";ta.rows=2;ta.setAttribute("aria-label","Edit comment");
          var save=el("button","cedit","Save");save.type="button";
          var cancel=el("button","cedit","Cancel");cancel.type="button";
          save.addEventListener("click",function(){if(!ta.value.trim())return;api("edit",{tid:t.id,cid:c.id,text:ta.value}).then(load).catch(function(e){setStatus(e.message||String(e))})});
          cancel.addEventListener("click",function(){ta.remove();save.remove();cancel.remove();bodyEl.style.display="";cedit.style.display=""});
          box.appendChild(ta);box.appendChild(save);box.appendChild(cancel);
        });
        who.appendChild(cedit);
      }
      box.appendChild(who);box.appendChild(bodyEl);
      if(c.images&&c.images.length)box.appendChild(renderCommentImages(c.images));
      if(!t.link){
        var cdel=el("button","ihui-btn ihui-btn-xs cdel","×");cdel.type="button";cdel.setAttribute("data-tooltip","Delete this comment");cdel.setAttribute("aria-label","Delete this comment");
        cdel.addEventListener("click",function(){
          askConfirm("Delete this comment?","This cannot be undone.","Delete",function(){return api("delete",{tid:t.id,cid:c.id}).then(load)},true);
        });
        box.appendChild(cdel);
      }
      card.appendChild(box);
    });
    if(t.draft&&!t.link){
      var draftRow=el("div","trow");
      var draftAgent=(t.draft.agent||(t.run&&t.run.agent)||"");
      draftRow.appendChild(el("span","tmeta",agentName(draftAgent)+(t.draft.changes?" is done":" changed nothing")));
      if(t.draft.changes){
        var seeChanges=el("button","","See the change");seeChanges.type="button";
        seeChanges.addEventListener("click",function(){openChanges(t.id)});
        draftRow.appendChild(seeChanges);
      }
      card.appendChild(draftRow);
    }
    if(t.link){
      if(t.run&&!t.draft){
        var lrun=el("div","tmeta","Agent "+agentName(t.run.agent)+" · "+t.run.state+(t.run.version&&t.run.state==="done"?" · v"+t.run.version:"")+(t.run.error?" · "+t.run.error:""));
        card.appendChild(lrun);
      }
      if(!(t.run&&(t.run.state==="waiting"||t.run.state==="working")))visitorRows(t).forEach(function(n){card.appendChild(n)});
    }else if(t.run&&!t.draft){
      var run=el("div","tmeta","Agent "+agentName(t.run.agent)+" · "+t.run.state+(t.run.version&&t.run.state==="done"?" · v"+t.run.version:"")+(t.run.error?" · "+t.run.error:""));
      card.appendChild(run);
    }
    var reply=document.createElement("textarea");reply.placeholder="Reply…";reply.rows=2;reply.setAttribute("aria-label","Reply");
    card.appendChild(reply);
    var replyImages=[],replyImgs=el("div","cimgs");
    replyImgs.hidden=true;card.appendChild(replyImgs);
    var replyFile=document.createElement("input");replyFile.type="file";replyFile.accept="image/jpeg,image/png,image/webp,image/gif";replyFile.multiple=true;replyFile.hidden=true;
    var replyAttach=el("button","","Attach image");replyAttach.type="button";
    replyAttach.addEventListener("click",function(){replyFile.click()});
    replyFile.addEventListener("change",function(){Array.prototype.slice.call(replyFile.files||[]).forEach(function(f){uploadCommentImage(f,replyImages,replyImgs)});replyFile.value=""});
    var row=el("div","trow");
    var cardAgent=(t.run&&t.run.agent&&agents.some(function(a){return a.id===t.run.agent}))?t.run.agent:pickedAgent;
    var replyAgent=null;
    if(agents.length>1&&!t.link){
      replyAgent=document.createElement("select");replyAgent.setAttribute("aria-label","Agent to send to");
      agents.forEach(function(a){var o=document.createElement("option");o.value=a.id;o.textContent=a.name;replyAgent.appendChild(o)});
      replyAgent.value=cardAgent;
      replyAgent.addEventListener("change",function(){cardAgent=replyAgent.value;if(sendA)sendA.textContent="Send to "+agentName(cardAgent)});
    }
    var send=el("button","","Reply");send.type="button";
    send.addEventListener("click",function(){
      var text=reply.value;if(!text.trim())return;
      consent().then(function(ok){
        if(!ok){setStatus("Commenting as you was declined");return}
        var rp={tid:t.id,text:text};if(t.link)rp.link=true;else if(replyImages.length)rp.images=replyImages.slice();
        api("reply",rp).then(function(){replyImages.length=0;renderImageStrip(replyImgs,replyImages);return load()}).catch(function(e){setStatus(e.message||String(e))});
      });
    });
    row.appendChild(send);
    if(!t.link){row.appendChild(replyAttach);row.appendChild(replyFile);}
    var sendA=null;
    if(agents.length&&!t.link){
      sendA=el("button","","Send to "+agentName(cardAgent));sendA.type="button";
      sendA.addEventListener("click",function(){
        var text=reply.value;if(!text.trim())return;
        sendComment("send",text,{threadId:t.id,anchor:t.anchor,label:t.label,images:replyImages.slice()},cardAgent,function(){reply.value="";replyImages.length=0;renderImageStrip(replyImgs,replyImages)});
      });
      row.appendChild(sendA);
    }
    var res=el("button","",t.resolved?"Reopen":"Resolve");res.type="button";
    reply.addEventListener("keydown",function(e){if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();if(e.shiftKey&&sendA)sendA.click();else send.click()}});
    res.addEventListener("click",function(){var rq={tid:t.id,resolved:!t.resolved};if(t.link)rq.link=true;api("resolve",rq).then(load).catch(function(e){setStatus(e.message||String(e))})});
    row.appendChild(res);
    var copyLink=el("button","","Copy link");copyLink.type="button";copyLink.setAttribute("data-tooltip",t.link?"Copy link to this visitor comment":"Copy link to this comment");
    copyLink.addEventListener("click",function(){copyCommentLink(t.id,t.link)});
    row.appendChild(copyLink);
    var del=el("button","","Delete");del.type="button";
    del.addEventListener("click",function(){
      askConfirm("Delete this comment thread?","This cannot be undone.","Delete",function(){var dq={tid:t.id};if(t.link)dq.link=true;return api("delete",dq).then(load)},true);
    });
    row.appendChild(del);
    if(!t.link&&t.run&&(t.run.state==="waiting"||t.run.state==="working")){
      var stop=el("button","","Stop");stop.type="button";
      stop.addEventListener("click",function(){api("stop",{tid:t.id}).then(load).catch(function(e){setStatus(e.message||String(e))})});
      row.appendChild(stop);
    }else if(!t.link&&t.run&&t.run.state==="failed"){
      var again=el("button","","Try again");again.type="button";
      again.addEventListener("click",function(){api("send",{tid:t.id,agent:cardAgent}).then(load).catch(function(e){setStatus(e.message||String(e))})});
      row.appendChild(again);
    }
    if(replyAgent)row.insertBefore(replyAgent,row.firstChild);
    card.appendChild(row);
    threadsEl.appendChild(card);
  });
  renderOtherThreads(others);
  drawPins();pushPins();
}
filterEl.addEventListener("change",renderThreads);
if(authorFilter)authorFilter.addEventListener("change",renderThreads);
if(searchFilter)searchFilter.addEventListener("input",renderThreads);
toggle.addEventListener("click",function(){
  panel.hidden=!panel.hidden;toggle.setAttribute("aria-pressed",String(!panel.hidden));sendUIState();
});
function composerCtx(){
  var c=composing||{};
  return {threadId:c.threadId,anchor:c.anchor,label:c.label,detail:c.detail,quote:c.quote,pageId:c.sendPageId||undefined,images:composerPending.slice()};
}
document.getElementById("postComment").addEventListener("click",function(){
  if(!composing){return}
  var text=composerText.value;if(!text.trim())return;
  var ctx=composerCtx();
  if(ctx.pageId){sendComment("post",text,ctx,null);return}
  consent().then(function(ok){
    if(!ok){setStatus("Commenting as you was declined");return}
    sendComment("post",text,ctx,null);
  });
});
sendAgent.addEventListener("click",function(){
  if(!composing){return}
  var text=composerText.value;if(!text.trim())return;
  var ag=(!composerAgent.hidden&&composerAgent.value)?composerAgent.value:pickedAgent;
  var ctx=composerCtx(),rs=composing.room;if(rs)composing.room=null;
  sendComment("send",text,ctx,ag,null,function(err,j){
    if(!rs)return;
    if(err){rs.answer({error:{code:err.code||"unavailable",message:err.message||String(err)}});return}
    var ids=pageIds(j,{threadId:ctx.threadId}),tid=ids.threadId;
    if(tid){roomSends[tid]=rs.id;roomSendStates[tid]="working"}
    rs.answer({to:tid?"session":"new"});
    toPage({t:"room-send-status",id:rs.id,state:"working"});
  });
});
composerAgent.addEventListener("change",function(){
  pickedAgent=composerAgent.value;
  try{localStorage.setItem("magpie.artifact."+S.id+".agent",pickedAgent)}catch(e){}
  renderAgents();renderThreads();
});
composerText.addEventListener("keydown",function(e){
  if(e.key!=="Enter"||!(e.metaKey||e.ctrlKey))return;
  e.preventDefault();
  if(e.shiftKey)sendAgent.click();else document.getElementById("postComment").click();
});
attachImages.addEventListener("click",function(){composerImageInput.click()});
composerImageInput.addEventListener("change",function(){Array.prototype.slice.call(composerImageInput.files||[]).forEach(function(f){uploadCommentImage(f,composerPending,composerImgs)});composerImageInput.value=""});
var SR=window.SpeechRecognition||window.webkitSpeechRecognition||null;
var voice={on:false,rec:null,timer:null,committed:""};
function voiceJoin(a,b){
  if(!a)return b||"";
  if(!b)return a;
  var x=a.slice(-1),y=b.charAt(0);
  if(/\s/.test(x)||/\s/.test(y))return a+b;
  if(/[A-Za-z0-9]/.test(x)&&/[A-Za-z0-9]/.test(y))return a+" "+b;
  return a+b;
}
function voiceSync(){
  if(!composerVoice)return;
  composerVoice.hidden=!SR;
  composerVoice.setAttribute("aria-pressed",String(voice.on));
  composerVoice.textContent=voice.on?"Stop voice":"Voice";
}
function voiceStop(){
  if(!voice)return;
  voice.on=false;
  if(voice.timer){clearTimeout(voice.timer);voice.timer=null}
  var r=voice.rec;voice.rec=null;
  if(r){r.onresult=null;r.onerror=null;r.onend=null;try{r.stop()}catch(_){}}
  voiceSync();
}
function voiceAppend(finalAdd,interim){
  if(finalAdd)voice.committed=voiceJoin(voice.committed,finalAdd);
  composerText.value=voice.committed+(interim||"");
  try{composerText.selectionStart=composerText.selectionEnd=composerText.value.length}catch(_){}
}
function voiceStartRec(){
  if(!SR||!voice.on)return;
  var r;
  try{r=new SR()}catch(e){voice.on=false;voiceSync();setStatus("Voice dictation unavailable");return}
  voice.rec=r;
  r.continuous=true;r.interimResults=true;
  try{r.lang=(document.documentElement&&document.documentElement.lang)||navigator.language||"en-US"}catch(_){}
  r.onresult=function(e){
    if(!voice.on||voice.rec!==r)return;
    var finalAdd="",interim="";
    try{
      for(var i=e.resultIndex||0;i<e.results.length;i++){
        var item=e.results[i],txt=item&&item[0]&&item[0].transcript?String(item[0].transcript):"";
        if(item&&item.isFinal)finalAdd+=txt;else interim+=txt;
      }
    }catch(_){}
    voiceAppend(finalAdd,interim);
  };
  r.onerror=function(e){
    if(!voice.on||voice.rec!==r)return;
    var code=e&&e.error?String(e.error):"error";
    if(code==="not-allowed"||code==="service-not-allowed"||code==="audio-capture"||code==="language-not-supported"){
      voice.on=false;setStatus("Voice dictation unavailable: "+code);voiceSync();
    }
  };
  r.onend=function(){
    if(voice.rec!==r)return;
    voice.rec=null;
    if(!voice.on)return;
    if(voice.timer)clearTimeout(voice.timer);
    voice.timer=setTimeout(function(){voice.timer=null;if(voice.on&&!voice.rec)voiceStartRec()},200);
  };
  try{r.start();setStatus("Listening for voice dictation…")}catch(e){voice.rec=null;voice.on=false;voiceSync();setStatus("Voice dictation unavailable")}
}
function voiceToggle(){
  if(voice.on){voiceStop();return}
  if(!SR)return;
  voice.on=true;voice.committed=composerText.value;voiceSync();voiceStartRec();
}
if(composerVoice){
  voiceSync();
  composerVoice.addEventListener("click",voiceToggle);
}
document.getElementById("cancelComposer").addEventListener("click",cancelComposer);
function setMode(on){
  mode=!!on;addBtn.setAttribute("aria-pressed",String(mode));addBtn.textContent=mode?"Cancel adding":"Add comments";
  if(frame.contentWindow)frame.contentWindow.postMessage({magpie:"artifact-shell",t:"comment-mode",on:mode},"*");
  sendUIState();
}
addBtn.addEventListener("click",function(){setMode(!mode)});
function respond(id,ok,value){
  if(!frame.contentWindow)return;
  var m={magpie:"artifact-shell",t:"comments-response",id:id,ok:ok};if(ok)m.result=value;else m.error=value;
  frame.contentWindow.postMessage(m,"*");
}
var dict={active:false,pending:null,startSeq:0,stream:null,rec:null,timer:null,gen:0,flushGen:-1,lang:"",send:Promise.resolve(),dwait:null,req:0,guessTimer:null,vadTimer:null,voiced:false,startedAt:0,silenceAt:0,mime:"",analyser:null,abuf:null,actx:null,msrc:null};
function dictKV(){return "magpie.artifact."+(S.id||"")+".dictation"}
function dconsent(){try{return localStorage.getItem(dictKV())||"prompt"}catch(_){return "prompt"}}
function dconsentSet(v){try{localStorage.setItem(dictKV(),v)}catch(_){}permPush()}
function dictPost(m){if(!frame.contentWindow)return;m.magpie="artifact-shell";m.t="dictation";frame.contentWindow.postMessage(m,"*")}
function askDictConsent(){
  var c=dconsent();if(c==="allow")return Promise.resolve(true);if(c==="deny")return Promise.reject({code:"not_granted",message:"the viewer didn't allow this page to take dictation"});
  if(dict.dwait)return dict.dwait.p;
  var w={};w.p=new Promise(function(res,rej){w.res=res;w.rej=rej});dict.dwait=w;
  document.getElementById("dgMeta").textContent="\u201c"+(S.title||S.id||"This page")+"\u201d would record from your microphone and send each phrase to this computer's speech-to-text service.";
  document.getElementById("dg").hidden=false;return w.p;
}
function finishDictConsent(v){
  if(!dict.dwait)return;var w=dict.dwait;dict.dwait=null;document.getElementById("dg").hidden=true;
  dconsentSet(v?"allow":"deny");
  if(v)w.res(true);else w.rej({code:"not_granted",message:"the viewer didn't allow this page to take dictation"});
}
document.getElementById("dgAllow").onclick=function(){finishDictConsent(true)};
document.getElementById("dgDeny").onclick=function(){finishDictConsent(false)};
var pasteState={wait:null,cooldown:0};
function pasteKV(){return "magpie.artifact."+(S.id||"")+".paste"}
function pconsent(){try{return localStorage.getItem(pasteKV())||"prompt"}catch(_){return "prompt"}}
function pconsentSet(v){try{localStorage.setItem(pasteKV(),v)}catch(_){}permPush()}
function askPasteConsent(){
  var c=pconsent();if(c==="allow")return Promise.resolve(true);if(c==="deny")return Promise.reject({code:"not_granted",message:"the viewer didn't allow this page to read the clipboard"});
  if(Date.now()<pasteState.cooldown)return Promise.reject({code:"not_granted",message:"the viewer didn't answer"});
  if(pasteState.wait)return pasteState.wait.p;
  var w={};w.p=new Promise(function(res,rej){w.res=res;w.rej=rej});pasteState.wait=w;
  document.getElementById("pgMeta").textContent="\u201c"+(S.title||S.id||"This page")+"\u201d would read text and images from your clipboard when you click.";
  document.getElementById("pg").hidden=false;return w.p;
}
function finishPasteConsent(v){
  if(!pasteState.wait)return;var w=pasteState.wait;pasteState.wait=null;document.getElementById("pg").hidden=true;
  pconsentSet(v?"allow":"deny");
  if(v)w.res(true);else{pasteState.cooldown=Date.now()+3000;w.rej({code:"not_granted",message:"the viewer didn't allow this page to read the clipboard"})}
}
document.getElementById("pgAllow").onclick=function(){finishPasteConsent(true)};
document.getElementById("pgDeny").onclick=function(){finishPasteConsent(false)};
function pasteOp(d){
  var done=function(m){m.magpie="artifact-shell";m.t="paste-done";m.req=d.req;if(frame.contentWindow)frame.contentWindow.postMessage(m,"*")};
  if(!S.paste){done({error:{code:"not_granted",message:"this version of the page doesn't declare paste"}});return}
  askPasteConsent().then(function(){
    var ua=typeof navigator!=="undefined"?navigator.userActivation:null;
    if(ua&&!ua.isActive){done({error:{code:"not_granted",message:"the clipboard is read when the viewer clicks: call paste.read() from the click"}});return}
    var cb=typeof navigator!=="undefined"?navigator.clipboard:null;
    if(!cb){done({error:{code:"unavailable",message:"clipboard API unavailable"}});return}
    var readAll=(typeof cb.read==="function"&&typeof Blob==="function")?cb.read().then(function(items){
      var out={},work=[];
      (items||[]).forEach(function(it){
        var types=it&&it.types?it.types:[];
        if(out.text===undefined&&types.indexOf("text/plain")>=0){
          work.push(it.getType("text/plain").then(function(b){return b.text()}).then(function(s){if(s)out.text=s},function(){}));
        }
        var imgType=null;for(var i=0;i<types.length;i++){if(types[i].indexOf("image/")===0){imgType=types[i];break}}
        if(!out.image&&imgType){
          work.push(it.getType(imgType).then(function(b){
            if(!b||typeof b.arrayBuffer!=="function")return;
            return b.arrayBuffer().then(function(buf){out.image={bytes:buf,type:b.type||imgType}},function(){});
          },function(){}));
        }
      });
      return Promise.all(work).then(function(){return out});
    }):Promise.reject(new Error("no read"));
    readAll.catch(function(){
      if(typeof cb.readText!=="function")throw {code:"unavailable",message:"clipboard read unavailable"};
      return cb.readText().then(function(s){return s?{text:s}:{}});
    }).then(function(res){
      if(!res||(res.text===undefined&&!res.image)){done({error:{code:"empty",message:"nothing to paste"}});return}
      done({result:res});
    },function(e){
      var code=e&&e.code?e.code:(e&&e.name==="NotAllowedError"?"not_granted":"unavailable");
      done({error:{code:code,message:(e&&e.message)||"could not read clipboard"}});
    });
  },function(e){done({error:{code:(e&&e.code)||"not_granted",message:(e&&e.message)||"the viewer didn't allow this page to read the clipboard"}})});
}
document.getElementById("dictStop").onclick=function(){dictStop("viewer_stopped","")};
function dictPickType(){var c=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"];for(var i=0;i<c.length;i++){if(window.MediaRecorder&&MediaRecorder.isTypeSupported(c[i]))return c[i]}return ""}
function dictFetchPiece(blob,lang){
  return fetch(S.api+"/_api/dictation",{method:"POST",headers:{"Content-Type":blob.type||"audio/webm","X-Magpie-Token":S.token||"","X-Magpie-Version":String(shown||""),"X-Magpie-Language":lang||""},body:blob,cache:"no-store"}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok)throw (j.error||{code:"unavailable",message:"dictation failed"});return j||{}})});
}
function dictSendPiece(blob,lang,gen){
  return dictFetchPiece(blob,lang).then(function(j){if((gen===dict.gen||gen===dict.flushGen)&&j.text)dictPost({req:dict.req,event:"final",text:j.text});return j});
}
function dictSendGuess(blob,lang,gen){
  return dictFetchPiece(blob,lang).then(function(j){if(dict.active&&gen===dict.gen&&j.text)dictPost({req:dict.req,event:"partial",text:j.text});return j});
}
function dictDropAudio(){
  if(dict.msrc){try{dict.msrc.disconnect()}catch(_){}dict.msrc=null}
  dict.analyser=null;dict.abuf=null;
}
function dictStartRec(gen){
  if(!dict.active||gen!==dict.gen)return;
  var mt=dictPickType(),rec;try{rec=mt?new MediaRecorder(dict.stream,{mimeType:mt}):new MediaRecorder(dict.stream)}catch(e){dictStop("unavailable","this browser cannot record audio");return}
  dict.rec=rec;var chunks=[];dict.voiced=false;dict.startedAt=Date.now();dict.silenceAt=0;dict.mime=(rec.mimeType||mt||"audio/webm").split(";")[0];
  var guessing=false;
  rec.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data)};
  rec.onstop=function(){
    if(dict.rec===rec)dict.rec=null;
    if(dict.guessTimer){clearInterval(dict.guessTimer);dict.guessTimer=null}
    if(dict.vadTimer){clearInterval(dict.vadTimer);dict.vadTimer=null}
    if(dict.timer){clearTimeout(dict.timer);dict.timer=null}
    dictDropAudio();
    var voiced=dict.voiced;
    if(voiced&&chunks.length){var blob=new Blob(chunks,{type:dict.mime});dict.send=dict.send.then(function(){return dictSendPiece(blob,dict.lang,gen)}).catch(function(){})}
    if(dict.active&&gen===dict.gen)dictStartRec(gen);
  };
  rec.start(500);
  dict.guessTimer=setInterval(function(){
    if(!dict.active||gen!==dict.gen||dict.rec!==rec||guessing||!chunks.length)return;
    guessing=true;var blob=new Blob(chunks.slice(),{type:dict.mime});
    dictSendGuess(blob,dict.lang,gen).then(function(){guessing=false},function(){guessing=false});
  },1200);
  var analyser=null,buf=null;
  try{var AC=window.AudioContext||window.webkitAudioContext;if(AC&&dict.stream){dict.actx=dict.actx||new AC();dict.msrc=dict.actx.createMediaStreamSource(dict.stream);analyser=dict.actx.createAnalyser();analyser.fftSize=1024;dict.msrc.connect(analyser);buf=new Uint8Array(analyser.fftSize);dict.analyser=analyser;dict.abuf=buf}}catch(_){analyser=null;dictDropAudio()}
  if(analyser&&buf){
    dict.vadTimer=setInterval(function(){
      if(!dict.active||gen!==dict.gen||dict.rec!==rec||!dict.abuf||!dict.analyser)return;
      dict.analyser.getByteTimeDomainData(dict.abuf);
      var sum=0;for(var i=0;i<dict.abuf.length;i++){var v=(dict.abuf[i]-128)/128;sum+=v*v}
      var rms=Math.sqrt(sum/dict.abuf.length),now=Date.now();
      if(rms>0.025){dict.voiced=true;dict.silenceAt=0}else if(dict.voiced&&!dict.silenceAt){dict.silenceAt=now}
      var tooLong=now-dict.startedAt>=6000,silent=dict.silenceAt&&now-dict.silenceAt>=900,idle=!dict.voiced&&now-dict.startedAt>=8000;
      if(((tooLong&&dict.voiced)||silent||idle)&&rec.state==="recording")rec.stop();
    },250);
  }else{
    dict.timer=setTimeout(function(){if(dict.rec===rec&&rec.state==="recording")rec.stop()},2500);
  }
}
function dictStop(reason,msg){
  if(!dict.active)return;dict.flushGen=dict.gen;dict.active=false;dict.gen++;
  if(dict.timer){clearTimeout(dict.timer);dict.timer=null}
  if(dict.guessTimer){clearInterval(dict.guessTimer);dict.guessTimer=null}
  if(dict.vadTimer){clearInterval(dict.vadTimer);dict.vadTimer=null}
  var rec=dict.rec;dict.rec=null;
  var finish=function(){
    dictDropAudio();
    if(dict.actx){try{dict.actx.close()}catch(_){}dict.actx=null}
    if(dict.stream){try{dict.stream.getTracks().forEach(function(t){t.stop()})}catch(_){}dict.stream=null}
    document.getElementById("dictbar").hidden=true;
    var done=function(){dictPost({req:dict.req,event:"idle",reason:reason||"viewer_stopped",message:msg||""})};
    dict.send.then(done,done);
  };
  if(rec&&rec.state!=="inactive"){
    var orig=rec.onstop,once=false;
    rec.onstop=function(){if(once)return;once=true;try{orig&&orig()}catch(_){}finish()};
    try{rec.stop()}catch(_){if(!once){once=true;try{orig&&orig()}catch(__){}finish()}}
  }else finish();
}
function handleDictation(d){
  if(!S.dictation){dictPost({req:d.req,event:"idle",reason:"not_granted",message:"this version of the page doesn't declare dictation"});return}
  if(d.op==="stop"){
    var reason=d.viewer?"viewer_stopped":"stopped";
    if(dict.active){dictStop(reason,"");return}
    if(dict.pending){
      var p=dict.pending;dict.pending=null;
      if(dict.dwait){var w=dict.dwait;dict.dwait=null;document.getElementById("dg").hidden=true;w.rej({code:"stopped",message:""})}
      dictPost({req:p.req,event:"idle",reason:reason,message:""});
    }
    return;
  }
  if(d.op!=="start"){dictPost({req:d.req,event:"idle",reason:"invalid_argument",message:"unknown dictation op"});return}
  if(dict.active){dictPost({req:dict.req||d.req,event:"state",state:"listening"});return}
  if(dict.pending){dictPost({req:dict.pending.req,event:"state",state:"starting"});return}
  var lang=typeof d.language==="string"?d.language:"";
  var pending={req:d.req,seq:++dict.startSeq};dict.pending=pending;
  askDictConsent().then(function(){
    if(dict.pending!==pending)return;
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){dict.pending=null;dictPost({req:d.req,event:"idle",reason:"unavailable",message:"this browser cannot record audio"});return}
    return navigator.mediaDevices.getUserMedia({audio:true}).then(function(st){
      if(dict.pending!==pending){try{st.getTracks().forEach(function(t){t.stop()})}catch(_){};return}
      dict.pending=null;
      dict.active=true;dict.gen++;dict.flushGen=-1;dict.req=d.req;dict.lang=lang;dict.stream=st;dict.send=Promise.resolve();
      document.getElementById("dictbar").hidden=false;dictPost({req:d.req,event:"state",state:"listening"});dictStartRec(dict.gen);
    },function(e){if(dict.pending!==pending)return;dict.pending=null;dictPost({req:d.req,event:"idle",reason:"not_granted",message:"microphone access was refused: "+(e&&e.message||e)})});
  },function(e){if(dict.pending!==pending)return;dict.pending=null;dictPost({req:d.req,event:"idle",reason:(e&&e.code)||"not_granted",message:(e&&e.message)||"the viewer didn't allow dictation"})});
}
var tts={state:"idle",soundBtn:null,soundOn:true};
var TTS_SOUND_ON='<path d="M4.5 9.5h3.5l4.5-3.8v12.6L8 14.5H4.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>';
var TTS_SOUND_OFF='<path d="M4.5 9.5h3.5l4.5-3.8v12.6L8 14.5H4.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m16 9.5 4.5 5M20.5 9.5 16 14.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>';
function ttsPost(m){if(!frame.contentWindow)return;m.magpie="artifact-shell";m.t="tts";frame.contentWindow.postMessage(m,"*")}
function ttsSyncSound(){
  if(!tts.soundBtn)return;
  var lbl=tts.soundOn?"Mute":"Unmute";
  tts.soundBtn.setAttribute("aria-pressed",String(!tts.soundOn));
  tts.soundBtn.setAttribute("data-tooltip",lbl);tts.soundBtn.setAttribute("aria-label",lbl);
  var s=tts.soundBtn.querySelector("svg");if(s)s.innerHTML=tts.soundOn?TTS_SOUND_ON:TTS_SOUND_OFF;
}
function ttsSoundPost(drawn){ttsPost({event:"sound",drawn:!!drawn,on:tts.soundOn})}
function ttsMakeSoundBtn(){
  var b=document.createElement("button");b.type="button";b.className="ihui-btn ihui-btn-xs soundbtn";
  var s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");b.appendChild(s);
  b.addEventListener("click",function(){
    tts.soundOn=!tts.soundOn;
    if(!tts.soundOn)ttsStop();
    ttsSyncSound();ttsSoundPost(true);
  });
  document.body.appendChild(b);
  return b;
}
function ttsSetSoundBtn(d){
  var r=d.rect;
  if(!r||!(r.w>0&&r.h>0)){
    if(tts.soundBtn){tts.soundBtn.remove();tts.soundBtn=null}
    if(d.req)ttsPost({event:"soundDone",req:d.req,drawn:false});
    ttsSoundPost(false);
    return;
  }
  if(!tts.soundBtn)tts.soundBtn=ttsMakeSoundBtn();
  var f=frame.getBoundingClientRect();
  var x0=Math.min(Math.max(+r.x||0,0),f.width),y0=Math.min(Math.max(+r.y||0,0),f.height);
  var x1=Math.min(Math.max((+r.x||0)+(+r.w),x0),f.width),y1=Math.min(Math.max((+r.y||0)+(+r.h),y0),f.height);
  tts.soundBtn.style.left=f.left+x0+"px";tts.soundBtn.style.top=f.top+y0+"px";
  tts.soundBtn.style.width=x1-x0+"px";tts.soundBtn.style.height=y1-y0+"px";
  tts.soundBtn.style.display=x1>x0&&y1>y0?"":"none";
  tts.soundBtn.classList.toggle("light",r.tone==="light");
  tts.soundBtn.classList.toggle("dark",r.tone==="dark");
  ttsSyncSound();
  if(d.req)ttsPost({event:"soundDone",req:d.req,drawn:true});
  ttsSoundPost(true);
}
function ttsShow(st){
  var bar=document.getElementById("ttsbar"),label=document.getElementById("ttsLabel");
  bar.hidden=st==="idle";
  if(st==="paused")label.textContent="Paused";else if(st==="starting")label.textContent="Starting\u2026";else label.textContent="Reading aloud";
}
function ttsStop(){
  if(tts.state==="idle")return;
  tts.state="idle";ttsShow("idle");ttsPost({event:"stop"});
}
function ttsLine(d){
  if(!S.tts){ttsPost({req:d.req,event:"error",error:"not_granted",message:"this version of the page doesn't declare tts"});return}
  fetch(S.api+"/_api/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({t:S.token||"",text:String(d.text||""),voice:String(d.voice||""),language:String(d.language||""),version:Number(shown)||0}),cache:"no-store"}).then(function(r){
    if(!r.ok){
      return r.json().catch(function(){return {}}).then(function(j){
        var e=j.error||{},ra=Number(r.headers.get("Retry-After"));
        ttsPost({req:d.req,event:"error",error:e.code||"unavailable",message:e.message||"the line couldn't be read aloud",retryAfterMs:ra>0?ra*1000:0});
      });
    }
    return r.arrayBuffer().then(function(buf){
      if(!frame.contentWindow)return;
      var mime=(r.headers.get("Content-Type")||"audio/mpeg").split(";")[0];
      frame.contentWindow.postMessage({magpie:"artifact-shell",t:"tts",event:"audio",req:d.req,mime:mime,data:buf},"*",[buf]);
    });
  }).catch(function(e){ttsPost({req:d.req,event:"error",error:"unavailable",message:(e&&e.message)||"reading aloud failed"})});
}
function handleTts(d){
  if(d.op==="state"){
    tts.state=String(d.state||"idle");
    if(tts.state==="starting"||tts.state==="speaking"){tts.soundOn=true;ttsSyncSound()}
    ttsShow(tts.state);return;
  }
  if(d.op==="line"){ttsLine(d);return}
  if(d.op==="soundButton"||d.op==="soundRect"){ttsSetSoundBtn(d);return}
  if(d.op==="mute"){tts.soundOn=false;ttsSyncSound();return}
}
document.getElementById("ttsStop").onclick=ttsStop;
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape")return;
  if(tts.state!=="idle")ttsStop();
  if(dict.active)dictStop("viewer_stopped","");
});
document.addEventListener("visibilitychange",function(){
  if(document.visibilityState!=="hidden")return;
  if(tts.state!=="idle")ttsStop();
  if(dict.active)dictStop("hidden","");
});
var permDialog=document.getElementById("perm"),permList=document.getElementById("permList"),permClose=document.getElementById("permClose"),permReqs=[];
function permMap(v){return v==="allow"?"granted":v==="deny"?"denied":"prompt"}
function permSnap(){
  var g={};
  if(S.dictation)g.dictation=permMap(dconsent());
  if(S.paste)g.paste=permMap(pconsent());
  if(S.files)g.files=permMap(fconsent());
  if(S.comments&&!S.composerOnly)g.comments=permMap(consentState());
  if(S.mcp){var m={};mcpAll().forEach(function(s){m[s.server]=mcpGrantState(s.server)});g.mcp=m}
  if(S.devices&&S.devices.length){var dv={};S.devices.forEach(function(c){dv[c]=permMap(devGet(c))});g.devices=dv}
  return g;
}
function permPush(){if(frame.contentWindow){try{frame.contentWindow.postMessage({magpie:"artifact-shell",t:"grants",grants:permSnap()},"*")}catch(e){}}}
function permReply(req,type,grants){if(frame.contentWindow){try{frame.contentWindow.postMessage({magpie:"artifact-shell",t:type,req:req,grants:grants},"*")}catch(e){}}}
function permWanted(names,key,server){
  if(!Array.isArray(names))return true;
  if(names.indexOf(key)>=0)return true;
  return key==="mcp"&&!!server&&names.indexOf("mcp:"+server)>=0;
}
function permAskAll(names){
  var chain=Promise.resolve();
  function step(fn){chain=chain.then(function(){try{var p=fn();if(p&&p.catch)return p.catch(function(){})}catch(e){}})}
  if(S.dictation&&permWanted(names,"dictation")&&dconsent()==="prompt")step(function(){return askDictConsent()});
  if(S.paste&&permWanted(names,"paste")&&pconsent()==="prompt")step(function(){return askPasteConsent()});
  if(S.devices)S.devices.forEach(function(c){
    if(DEV_CAPS.indexOf(c)>=0&&permWanted(names,c)&&devGet(c)==="prompt")step(function(){return askDeviceConsent(c)});
  });
  if(S.files&&permWanted(names,"files")&&fconsent()==="prompt")step(function(){return ensureFilesConsent()});
  if(S.comments&&!S.composerOnly&&permWanted(names,"comments")&&consentState()==="prompt")step(function(){return consent()});
  if(S.mcp)mcpAll().forEach(function(s){
    if(permWanted(names,"mcp",s.server)&&mcpGrantState(s.server)==="prompt")step(function(){return ensureMcpConsent(s.server)});
  });
  return chain.then(function(){permPush();return permSnap()});
}
function permItems(){
  var it=[];
  if(S.dictation)it.push({kind:"dictation",label:"Take dictation"});
  if(S.paste)it.push({kind:"paste",label:"Read your clipboard"});
  if(S.devices)S.devices.forEach(function(c){if(DEV_CAPS.indexOf(c)>=0)it.push({kind:"device",cap:c,label:"Use "+(DEV_NAMES[c]||c)})});
  if(S.files)it.push({kind:"files",label:"Read project files"});
  if(S.comments&&!S.composerOnly)it.push({kind:"comments",label:"Comment as you"});
  if(S.mcp)mcpAll().forEach(function(s){
    it.push({kind:"mcp",server:s.server,label:"MCP server: "+s.server});
    var mm=mcpEntry(s.server),rr=mRecGet(s.server);
    if(mm&&rr&&!rr.old&&rr.g!=="denied"&&!mCovers(rr,mm)){var of=mcpWordList(rr);it.push({kind:"mcpPart",server:s.server,label:"Always allow "+(of.length?of.join(", "):s.server)})}
  });
  if(S.desktop)it.push({kind:"desktop",label:"Desktop access"});
  return it;
}
function permStateOfItem(it){var g=permSnap();if(it.kind==="mcp")return (g.mcp&&g.mcp[it.server])||"prompt";if(it.kind==="device")return (g.devices&&g.devices[it.cap])||"prompt";return g[it.kind]||"prompt"}
function permSetItem(it,allow){
  if(it.kind==="dictation")dconsentSet(allow?"allow":"deny");
  else if(it.kind==="paste")pconsentSet(allow?"allow":"deny");
  else if(it.kind==="device"){devGrantChange(it.cap,allow?"allow":"deny");permPush()}
  else if(it.kind==="files")fconsentSet(allow?"allow":"deny");
  else if(it.kind==="comments")consentSet(allow);
  else if(it.kind==="mcp")mcpSetGrantByServer(it.server,allow?"granted":"denied");
}
function permShow(){
  permList.textContent="";
  var items=permItems();
  if(!items.length)permList.appendChild(el("p","tmeta","Nothing on this page needs the viewer's permission."));
  items.forEach(function(it){
    if(it.kind==="desktop"){
      var drow=el("div","permRow");
      drow.appendChild(el("span","pl",it.label));
      [["default","Default"],["app","App"],["full","Full"]].forEach(function(pair){
        var b=el("button","",pair[1]);b.type="button";if(deskTier===pair[0])b.classList.add("on");b.setAttribute("aria-pressed",deskTier===pair[0]?"true":"false");
        b.onclick=function(){
          var go=function(){return setDesktopTier(pair[0]).then(function(j){if(j&&j.ok&&j.value&&j.value.tier){deskTier=j.value.tier;permShow()}})};
          if(pair[0]==="full")return askAction({title:"Grant Full Computer Access?",message:"Full Computer Access lets this page read/write any file and run commands on this computer.",ok:"Allow",cancel:"Don't allow",onOk:go});
          go();
        };
        drow.appendChild(b);
      });
      permList.appendChild(drow);return;
    }
    if(it.kind==="mcpPart"){
      var prow=el("div","permRow");prow.appendChild(el("span","pl",it.label));prow.appendChild(el("span","ps","Allowed"));
      var pall=el("button","","Allow all");pall.type="button";pall.onclick=function(){mcpSetGrantByServer(it.server,"granted");permShow()};
      var pclr=el("button","","Clear");pclr.type="button";pclr.onclick=function(){mRecSet(it.server,null);permPush();permShow()};
      prow.appendChild(pall);prow.appendChild(pclr);permList.appendChild(prow);return;
    }
    var row=el("div","permRow"),st=permStateOfItem(it);
    row.appendChild(el("span","pl",it.label));
    row.appendChild(el("span","ps",st==="granted"?"Allowed":st==="denied"?"Denied":"Ask"));
    var a=el("button","","Allow");a.type="button";if(st==="granted")a.classList.add("on");a.onclick=function(){permSetItem(it,true);permShow()};
    var dn=el("button","","Deny");dn.type="button";if(st==="denied")dn.classList.add("on");dn.onclick=function(){permSetItem(it,false);permShow()};
    row.appendChild(a);row.appendChild(dn);permList.appendChild(row);
  });
}
function permOpen(req){
  if(req!==undefined)permReqs.push(req);
  if(S.desktop)desktopAPI("permissions","state").then(function(j){if(j&&j.ok&&j.value&&j.value.tier){deskTier=j.value.tier;if(!permDialog.hidden)permShow()}});
  permDialog.hidden=false;permShow();
}
function permCloseAll(){
  if(permDialog.hidden)return;
  permDialog.hidden=true;
  var g=permSnap(),rs=permReqs.splice(0);
  rs.forEach(function(req){permReply(req,"perm-response",g)});
}
permClose.addEventListener("click",permCloseAll);
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!permDialog.hidden){e.preventDefault();permCloseAll()}},true);
var deskTier="default",desktopES=null,desktopAsk=null,desktopArm=null;
var dtierNoBtn=document.getElementById("dtierNo"),dtierYesBtn=document.getElementById("dtierYes");
function desktopPost(body){
  var payload=Object.assign({},body,{t:S.token,version:shown});
  return fetch(S.api+"/_api/desktop",{method:"POST",body:JSON.stringify(payload),headers:{"Content-Type":"text/plain"},cache:"no-store"}).then(function(r){
    return r.json().catch(function(){return {ok:false,error:{code:"EIO",message:"desktop RPC answered "+r.status}}});
  },function(e){return {ok:false,error:{code:"EIO",message:(e&&e.message)||String(e)}}});
}
function desktopAPI(module,method,args){return desktopPost({module:module,method:method,args:args||[]})}
function setDesktopTier(tier){return desktopPost({tier:tier})}
function ensureDesktopEvents(){
  if(desktopES||!window.EventSource||!S.desktop)return;
  try{
    desktopES=new EventSource(S.api+"/_api/desktop/events?t="+encodeURIComponent(S.token));
    desktopES.onmessage=function(ev){try{toPage({t:"desktop-ev",ev:JSON.parse(ev.data||"{}")})}catch(e){}};
  }catch(e){desktopES=null}
}
function askDesktop(kind,o){
  if(desktopAsk){return Promise.resolve({ok:false,error:{code:"EBUSY",message:"the viewer is being asked something else"}})}
  var dlg=document.getElementById("dtier"),ttl=document.getElementById("dtierTitle"),msg=document.getElementById("dtierMsg"),warn=document.getElementById("dtierWarn"),no=dtierNoBtn,yes=dtierYesBtn;
  ttl.textContent=o.title||"Desktop access";msg.textContent=o.q||"";warn.textContent=o.more||"";warn.hidden=!o.more;no.textContent=o.no||"Don't allow";yes.textContent=o.yes||"Allow";
  dlg.hidden=false;no.disabled=true;yes.disabled=true;
  var mine={kind:kind};
  if(desktopArm)clearTimeout(desktopArm);
  desktopArm=setTimeout(function(){if(desktopAsk===mine){no.disabled=false;yes.disabled=false}},400);
  mine.p=new Promise(function(res){
    mine.done=function(ok){
      if(desktopAsk!==mine)return;
      desktopAsk=null;if(desktopArm){clearTimeout(desktopArm);desktopArm=null}
      dlg.hidden=true;
      if(!ok){res({ok:false,error:{code:"EPERM",message:o.declined||"viewer declined"}});return}
      if(!o.then){res({ok:true,value:true});return}
      Promise.resolve().then(o.then).then(res,function(e){res({ok:false,error:{code:"EIO",message:(e&&e.message)||String(e)}})});
    };
  });
  desktopAsk=mine;return mine.p;
}
dtierNoBtn&&dtierNoBtn.addEventListener("click",function(){if(desktopAsk&&!dtierNoBtn.disabled)desktopAsk.done(false)});
dtierYesBtn&&dtierYesBtn.addEventListener("click",function(){if(desktopAsk&&!dtierYesBtn.disabled)desktopAsk.done(true)});
function askDesktopTier(tier){
  var label=tier==="full"?"Full Computer Access":tier==="app"?"App Access":"Default Access";
  return askDesktop("tier",{q:"Grant \u201c"+(S.title||"this page")+"\u201d "+label+"?",more:tier==="full"?"Full Computer Access lets this artifact read and write any file and run commands on this computer.":"App Access adds the project folder, opening files and global shortcuts.",no:"Don't allow",yes:"Allow",declined:"viewer declined the desktop permission change",then:function(){return setDesktopTier(tier)}});
}
function askDesktopInstall(args){
  return desktopAPI("install","state").then(function(j){
    var go=function(){return desktopAPI("install","request",args||[])};
    if(j&&j.ok&&j.value==="installed")return go();
    return askDesktop("install",{q:"Install \u201c"+(S.title||"this page")+"\u201d?",more:"It opens in its own window and stays at its newest version.",no:"Cancel",yes:"Install",declined:"viewer declined to install",then:go});
  });
}
function handleDesktopRPC(d){
  ensureDesktopEvents();
  function done(j){if(j&&j.ok)toPage({t:"desktop-done",req:d.req,value:j.value});else toPage({t:"desktop-done",req:d.req,error:(j&&j.error)||{code:"EIO",message:"desktop call failed"}})}
  if(typeof d.module!=="string"||typeof d.method!=="string"){done({ok:false,error:{code:"EINVAL",message:"module and method must be strings"}});return}
  var args=Array.isArray(d.args)?d.args:[];
  if(d.module==="permissions"&&d.method!=="state"){
    if(d.method!=="request"){done({ok:false,error:{code:"EPERM",message:"only the viewer sets the desktop tier"}});return}
    var want=args[0]||"app";
    if(want!=="app"&&want!=="full"){done({ok:false,error:{code:"EINVAL",message:"tier must be app or full"}});return}
    askDesktopTier(want).then(done);return;
  }
  var p=d.module==="install"&&d.method==="request"?askDesktopInstall(args):desktopAPI(d.module,d.method,args);
  p.then(done,function(e){done({ok:false,error:{code:"EIO",message:(e&&e.message)||String(e)}})});
}
var PAGE_OPS={create:true,reply:true,resolve:true,delete:true};
function roomSendFromPage(d){
  var req=d.req;
  function fail(err){toPage({t:"room-sent",req:req,error:err})}
  loading.then(function(){
    if(!agents.length){fail({code:"claude_unavailable",message:"no agent can take it on this computer; nothing was sent"});return}
    var text=d.data;
    if(d.attachPresence!==false&&d.presence&&typeof d.presence==="object"&&Object.keys(d.presence).length){
      text=JSON.stringify({data:d.data,presence:d.presence},null,2);
    }
    var label=S.title||"The whole page";
    if(d.deliver!=="send"){openComposer({text:text,label:label});toPage({t:"room-sent",req:req,to:"pane"});return}
    openComposer({text:text,label:label,room:{id:d.id,answer:function(m){m.t="room-sent";m.req=req;toPage(m)}}});
  }).catch(function(e){fail({code:"unavailable",message:(e&&e.message)||String(e)})});
}
var callSess=null,callBarEl=document.getElementById("callBar"),callWhatEl=document.getElementById("callWhat"),callMuteEl=document.getElementById("callMute"),callEndEl=document.getElementById("callEnd"),callAudio=null;
var callWs=null,callWsReady=false,callWsMic=null,callWsTimer=null;
var CALL_OPTS=["prompt","opening","voice","language","speed","model","replies","tools","noTools","history","timeZone","redial"];
function callAPI(body){
  return fetch(S.api+"/_api/call",{
    method:"POST",
    body:JSON.stringify(Object.assign({},body,{t:S.token,version:shown||0})),
    headers:{"Content-Type":"text/plain"},
    cache:"no-store"
  }).then(function(r){
    return r.json().catch(function(){return {error:{code:"unavailable",message:"status "+r.status}}});
  });
}
var callMic={stream:null,rec:null,chunks:[],voiced:false,startedAt:0,silenceAt:0,gen:0,vadTimer:null,timer:null,guessTimer:null,analyser:null,abuf:null,msrc:null,actx:null,opening:false,sending:Promise.resolve()};
function callMicReleaseAudio(){
  if(callMic.msrc){try{callMic.msrc.disconnect()}catch(_){}callMic.msrc=null}
  callMic.analyser=null;callMic.abuf=null;
}
function callMicStopRec(){
  callMic.gen++;
  if(callMic.vadTimer){clearInterval(callMic.vadTimer);callMic.vadTimer=null}
  if(callMic.timer){clearTimeout(callMic.timer);callMic.timer=null}
  if(callMic.guessTimer){clearInterval(callMic.guessTimer);callMic.guessTimer=null}
  var rec=callMic.rec;callMic.rec=null;
  if(rec&&rec.state!=="inactive"){rec.onstop=null;try{rec.stop()}catch(_){}}
  callMicReleaseAudio();
}
function callMicStopAll(){
  callMic.opening=false;
  callMicStopRec();
  if(typeof callWsStopMic==="function")callWsStopMic();
  if(callMic.stream){try{callMic.stream.getTracks().forEach(function(t){t.stop()})}catch(_){}callMic.stream=null}
  if(callMic.actx){try{callMic.actx.close()}catch(_){}callMic.actx=null}
}
function callWsStopMic(){
  var m=callWsMic;if(!m)return;
  callWsMic=null;
  if(m.proc){m.proc.onaudioprocess=null;try{m.proc.disconnect()}catch(_){}}
  if(m.src){try{m.src.disconnect()}catch(_){}}
  if(m.actx){try{m.actx.close()}catch(_){}}
  if(m.stream){try{m.stream.getTracks().forEach(function(t){t.stop()})}catch(_){}}
}
function callWsSend(obj){
  if(callWs&&callWs.readyState===1){try{callWs.send(JSON.stringify(obj));return true}catch(_){}}
  return false;
}
function callWsClose(){
  if(callWsTimer){clearTimeout(callWsTimer);callWsTimer=null}
  var w=callWs;callWs=null;callWsReady=false;
  callWsStopMic();
  if(callSess)callSess.ws=false;
  if(w){w.onopen=w.onmessage=w.onerror=w.onclose=null;try{w.close()}catch(_){}}
}
function callWsMicStart(){
  if(callWsMic||!callWsReady||!callMicWanted())return;
  var md=typeof navigator!=="undefined"?navigator.mediaDevices:null;
  var AC=window.AudioContext||window.webkitAudioContext;
  if(!md||!md.getUserMedia||!AC)return;
  var pending={stream:null};
  callWsMic=pending;
  md.getUserMedia({audio:true}).then(function(st){
    if(callWsMic!==pending){try{st.getTracks().forEach(function(t){t.stop()})}catch(_){};return}
    pending.stream=st;
    try{st.getAudioTracks().forEach(function(tr){
      if(!tr||typeof tr.addEventListener!=="function")return;
      tr.addEventListener("ended",function(){if(callWsMic===pending)callMicFail("the microphone went away","unavailable")},{once:true});
    })}catch(_){}
    var ac,src,proc;
    try{
      ac=new AC();src=ac.createMediaStreamSource(st);
      proc=typeof ac.createScriptProcessor==="function"?ac.createScriptProcessor(4096,1,1):null;
      if(!proc)throw new Error("no audio processor");
    }catch(e){
      try{if(ac)ac.close()}catch(_){}
      if(callWsMic===pending){callWsMic=null;try{st.getTracks().forEach(function(t){t.stop()})}catch(_){}}
      callMicFail("microphone audio is unavailable","unavailable");
      return;
    }
    pending.actx=ac;pending.src=src;pending.proc=proc;
    var sr=ac.sampleRate||48000;
    proc.onaudioprocess=function(ev){
      if(callWsMic!==pending||!callWs||callWs.readyState!==1||!callSess||!callMicWanted())return;
      var inp=ev.inputBuffer.getChannelData(0),ratio=sr/24000,n=Math.max(1,Math.round(inp.length/ratio)),out=new Int16Array(n);
      for(var i=0;i<n;i++){
        var pos=i*ratio,idx=Math.floor(pos),frac=pos-idx,s=inp[idx]||0;
        if(idx+1<inp.length)s=s+(inp[idx+1]-s)*frac;
        s=Math.max(-1,Math.min(1,s));
        out[i]=s<0?s*32768:s*32767;
      }
      try{callWs.send(out.buffer)}catch(_){}
    };
    try{
      src.connect(proc);
      var sink=typeof ac.createGain==="function"?ac.createGain():null;
      if(sink){sink.gain.value=0;proc.connect(sink);sink.connect(ac.destination)}
    }catch(e){
      if(callWsMic===pending){callWsMic=null;try{ac.close()}catch(_){};try{st.getTracks().forEach(function(t){t.stop()})}catch(_){}}
      callMicFail("microphone audio is unavailable","unavailable");
    }
  },function(e){
    if(callWsMic===pending)callWsMic=null;
    callMicFail("microphone access was refused"+(e&&e.message?": "+e.message:""),"not_granted");
  });
}
function callWsHandle(ev){
  if(!ev||!callSess)return;
  var t=ev.type;
  if(t==="attached"||t==="started"){
    if(callWsTimer){clearTimeout(callWsTimer);callWsTimer=null}
    callSess.wsPending=false;callSess.ws=true;callSess.wsMode=ev.mode||"pipeline";callWsReady=true;
    try{callMicStopAll();callMicSync()}catch(_){}
    return;
  }
  if(t==="state"){if(ev.state)setCallState(ev.state,ev.reason||"");return}
  if(t==="closing"){
    emitCallEv({type:"closing",reason:ev.reason||"time_limit",remainingMs:typeof ev.remainingMs==="number"?ev.remainingMs:0});
    return;
  }
  if(t==="user"){emitCallEv({type:"user",text:ev.text||""});return}
  if(t==="tool"){emitCallEv({type:"tool",id:ev.id,name:ev.name,input:ev.input});return}
  if(t==="replyText"){
    emitCallEv({type:"replyText",text:ev.text||""});
    emitCallEv({type:"reply",text:ev.text||""});
    return;
  }
  if(t==="audio"){
    if(ev.audioBase64&&typeof Audio==="function"){
      stopCallAudio();setCallState("speaking");
      var au=new Audio("data:"+(ev.audioMime||"audio/mpeg")+";base64,"+ev.audioBase64);
      au.playbackRate=callSess&&callSess.speed||1;callAudio=au;
      au.onended=au.onerror=function(){
        if(callAudio===au)callAudio=null;
        if(callSess)setCallState("listening");
      };
      try{au.play().catch(function(){if(callSess)setCallState("listening")})}catch(e){if(callSess)setCallState("listening")}
    }
    return;
  }
  if(t==="error"){
    emitCallEv({type:"error",code:ev.code||"unavailable",message:ev.message||"voice call error"});
    if((ev.code==="ended"||!callWsReady)&&callWs){try{callWs.close()}catch(_){}}
    return;
  }
  if(t==="ended"){endCallSess("ended");return}
}
function callWsOpen(){
  if(!callSess||!callSess.id)return;
  if(typeof WebSocket==="undefined"){callSess.wsPending=false;callSess.wsFailed=true;return}
  var proto=location.protocol==="https:"?"wss:":"ws:";
  var url=proto+"//"+location.host+S.api+"/_api/call/ws?t="+encodeURIComponent(S.token)+"&version="+(shown||0);
  var ws;try{ws=new WebSocket(url)}catch(_){callSess.wsPending=false;callSess.wsFailed=true;return}
  callWs=ws;callWsReady=false;callSess.wsPending=true;callSess.wsFailed=false;
  try{ws.binaryType="arraybuffer"}catch(_){}
  if(callWsTimer){clearTimeout(callWsTimer);callWsTimer=null}
  callWsTimer=setTimeout(function(){
    if(callWs===ws&&callSess&&callSess.wsPending){try{ws.close()}catch(_){}}
  },2500);
  ws.onopen=function(){
    if(callWs!==ws)return;
    callWsSend({type:"attach",callId:callSess&&callSess.id||""});
  };
  ws.onmessage=function(e){
    if(callWs!==ws||!callSess)return;
    var ev;try{ev=JSON.parse(String(e.data))}catch(_){return}
    callWsHandle(ev);
  };
  ws.onerror=function(){};
  ws.onclose=function(){
    if(callWs!==ws)return;
    if(callWsTimer){clearTimeout(callWsTimer);callWsTimer=null}
    callWs=null;callWsReady=false;callWsStopMic();
    if(callSess){
      callSess.ws=false;
      if(callSess.wsPending){callSess.wsPending=false;callSess.wsFailed=true}
      emitCallEv({type:"switch",mode:"pipeline",reason:"ws_closed"});
      if(callMicWanted())try{callMicSync()}catch(_){}
    }
  };
}
function callMicWanted(){
  return !!(S.call&&callSess&&callSess.id&&!callSess.muted&&!callSess.held&&callSess.state==="listening");
}
function callMicFail(message,code){
  callMicStopAll();
  if(callSess){callSess.micFailed=true;drawCallBar()}
  if(callSess)emitCallEv({type:"error",code:code||"not_granted",message:message});
}
function sendCallTurn(text,note){
  if(!callSess||!callSess.id)return Promise.resolve({error:{code:"ended",message:"no active call"}});
  var pf=callSess.pendingFrame;callSess.pendingFrame=null;
  setCallState("thinking");
  if(callWsReady&&callWsSend({type:note?"note":"type",text:String(text||""),frameBase64:pf&&pf.data||"",frameMime:pf&&pf.mime||""}))return Promise.resolve({});
  return callAPI({op:"turn",callId:callSess.id,text:String(text||""),note:!!note,frameBase64:pf&&pf.data||"",frameMime:pf&&pf.mime||""}).then(function(j){
    if(j&&j.error){if(callSess)setCallState("listening");return j}
    if(!note&&callSess)deliverCallReply(j);
    return j;
  },function(e){
    if(callSess)setCallState("listening");
    return {error:{code:"upstream_error",message:(e&&e.message)||String(e)}};
  });
}
function callMicDeliver(text){
  if(!callSess||!callMicWanted())return;
  callMic.sending=callMic.sending.then(function(){
    if(!callSess||!callMicWanted())return;
    return sendCallTurn(text,false);
  }).catch(function(){});
}
function callMicStartRec(){
  if(!callMicWanted()||callMic.rec)return;
  var stream=callMic.stream;
  if(!stream)return;
  var mt=dictPickType(),rec;try{rec=mt?new MediaRecorder(stream,{mimeType:mt}):new MediaRecorder(stream)}catch(e){callMicFail("this browser cannot record audio","unavailable");return}
  var gen=++callMic.gen;
  callMic.rec=rec;callMic.chunks=[];callMic.voiced=false;callMic.startedAt=Date.now();callMic.silenceAt=0;
  var mime=(rec.mimeType||mt||"audio/webm").split(";")[0];
  rec.ondataavailable=function(e){if(e.data&&e.data.size)callMic.chunks.push(e.data)};
  rec.onstop=function(){
    if(callMic.rec===rec)callMic.rec=null;
    if(callMic.vadTimer){clearInterval(callMic.vadTimer);callMic.vadTimer=null}
    if(callMic.timer){clearTimeout(callMic.timer);callMic.timer=null}
    if(callMic.guessTimer){clearInterval(callMic.guessTimer);callMic.guessTimer=null}
    callMicReleaseAudio();
    var voiced=callMic.voiced,chunks=callMic.chunks;
    callMic.chunks=[];
    if(gen===callMic.gen&&voiced&&chunks.length&&callSess&&callSess.id){
      var blob=new Blob(chunks,{type:mime}),lang=callSess.lang||"";
      callMic.sending=callMic.sending.then(function(){
        return dictFetchPiece(blob,lang).then(function(j){
          if(j&&j.text)callMicDeliver(j.text);
        },function(e){
          if(callSess&&callSess.id&&!callSess.muted&&callSess.state==="listening"){
            emitCallEv({type:"error",code:(e&&e.code)||"unavailable",message:(e&&e.message)||"dictation failed"});
          }
        });
      }).catch(function(){});
    }
    if(gen===callMic.gen&&callMicWanted())callMicStartRec();
  };
  rec.start(500);
  var analyser=null,buf=null;
  try{
    var AC=window.AudioContext||window.webkitAudioContext;
    if(AC&&stream){
      callMic.actx=callMic.actx||new AC();
      callMic.msrc=callMic.actx.createMediaStreamSource(stream);
      analyser=callMic.actx.createAnalyser();analyser.fftSize=1024;
      callMic.msrc.connect(analyser);buf=new Uint8Array(analyser.fftSize);
      callMic.analyser=analyser;callMic.abuf=buf;
    }
  }catch(_){analyser=null;callMicReleaseAudio()}
  if(analyser&&buf){
    callMic.vadTimer=setInterval(function(){
      if(callMic.rec!==rec||gen!==callMic.gen||!callMic.abuf||!callMic.analyser)return;
      callMic.analyser.getByteTimeDomainData(callMic.abuf);
      var sum=0;for(var i=0;i<callMic.abuf.length;i++){var v=(callMic.abuf[i]-128)/128;sum+=v*v}
      var rms=Math.sqrt(sum/callMic.abuf.length),now=Date.now();
      if(rms>0.025){callMic.voiced=true;callMic.silenceAt=0}else if(callMic.voiced&&!callMic.silenceAt){callMic.silenceAt=now}
      var tooLong=now-callMic.startedAt>=6000,silent=callMic.silenceAt&&now-callMic.silenceAt>=900,idle=!callMic.voiced&&now-callMic.startedAt>=8000;
      if(((tooLong&&callMic.voiced)||silent||idle)&&rec.state==="recording")rec.stop();
    },250);
  }else{
    callMic.timer=setTimeout(function(){if(callMic.rec===rec&&rec.state==="recording")rec.stop()},2500);
  }
}
function callMicSync(){
  if(!callMicWanted()){
    callMicStopRec();
    callWsStopMic();
    if(!callSess||callSess.muted||callSess.held)callMicStopAll();
    return;
  }
  if(callSess&&callSess.wsPending)return;
  if(callWsReady){callMicStopRec();callWsMicStart();return}
  callWsStopMic();
  if(callMic.rec||callMic.opening)return;
  if(callMic.stream){callMicStartRec();return}
  var md=typeof navigator!=="undefined"?navigator.mediaDevices:null;
  if(!md||!md.getUserMedia||!window.MediaRecorder)return;
  callMic.opening=true;
  md.getUserMedia({audio:true}).then(function(st){
    callMic.opening=false;
    if(!callMicWanted()){try{st.getTracks().forEach(function(t){t.stop()})}catch(_){};return}
    callMic.stream=st;
    try{st.getAudioTracks().forEach(function(tr){
      if(!tr||typeof tr.addEventListener!=="function")return;
      tr.addEventListener("ended",function(){if(callMic.stream===st)callMicFail("the microphone went away","unavailable")},{once:true});
    })}catch(_){}
    callMicStartRec();
  },function(e){
    callMic.opening=false;
    callMicFail("microphone access was refused"+(e&&e.message?": "+e.message:""),"not_granted");
  });
}
function emitCallEv(ev){toPage({t:"call-ev",ev:ev})}
function stopCallAudio(){if(callAudio){try{callAudio.pause()}catch(e){}callAudio=null}}
function drawCallBar(){
  if(!callBarEl)return;
  if(!callSess){callBarEl.hidden=true;return}
  callBarEl.hidden=false;
  var st=callSess.state;
  callBarEl.classList.toggle("muted",!!callSess.muted);
  if(callWhatEl)callWhatEl.textContent=st==="speaking"?"Speaking":st==="thinking"?"Thinking":(callSess.micFailed?"Voice call (mic off)":"Voice call");
  if(callMuteEl)callMuteEl.textContent=callSess.muted?"Unmute":"Mute";
}
function setCallState(st,reason){
  if(callSess)callSess.state=st;
  emitCallEv(reason?{type:"state",state:st,reason:reason}:{type:"state",state:st});
  drawCallBar();
  try{callMicSync()}catch(_){}
}
function deliverCallReply(j){
  if(!callSess||!j)return;
  if(j.userText)emitCallEv({type:"user",text:j.userText});
  if(Array.isArray(j.toolCalls)&&j.toolCalls.length){
    j.toolCalls.forEach(function(tc){emitCallEv({type:"tool",id:tc.id,name:tc.name,input:tc.input})});
  }
  if(j.replyText){
    emitCallEv({type:"replyText",text:j.replyText});
    emitCallEv({type:"reply",text:j.replyText});
    if(j.audioBase64&&typeof Audio==="function"){
      stopCallAudio();
      setCallState("speaking");
      var au=new Audio("data:"+(j.audioMime||"audio/mpeg")+";base64,"+j.audioBase64);
      au.playbackRate=callSess.speed||1;
      callAudio=au;
      au.onended=au.onerror=function(){
        if(callAudio===au)callAudio=null;
        if(callSess)setCallState("listening");
      };
      try{au.play().catch(function(){if(callSess)setCallState("listening")})}catch(e){if(callSess)setCallState("listening")}
      return;
    }
  }
  if(callSess&&!(Array.isArray(j.toolCalls)&&j.toolCalls.length))setCallState("listening");
}
function endCallSess(reason){
  callWsClose();
  callMicStopAll();
  stopCallAudio();
  var prev=callSess;
  callSess=null;
  drawCallBar();
  emitCallEv({type:"state",state:"idle",reason:reason||"ended"});
  if(prev&&prev.id)return callAPI({op:"end",callId:prev.id}).catch(function(){});
  return Promise.resolve();
}
function handleCallRPC(d){
  var done=function(res,err){
    toPage(err?{t:"call-done",req:d.req,error:err}:{t:"call-done",req:d.req,result:res});
  };
  var args=Array.isArray(d.args)?d.args:[];
  switch(d.method){
    case "start":
      if(callSess)endCallSess("replaced");
      var opts=args[0]||{};
      callSess={id:"",state:"starting",muted:false,held:false,micFailed:false,lang:typeof opts.language==="string"?opts.language:"",speed:Number(opts.speed)||1,shared:null,pendingFrame:null};
      setCallState("starting");
      var start={op:"start"};
      CALL_OPTS.forEach(function(k){if(opts[k]!==undefined)start[k]=opts[k]});
      callAPI(start).then(function(j){
        if(j&&j.error){endCallSess(j.error.code);return done(null,j.error)}
        if(!callSess)return done(null,{code:"ended",message:"call ended"});
        callSess.id=j.callId;
        callSess.canShare=!!j.canShare;
        callSess.wsPending=true;
        setCallState("listening");
        deliverCallReply(j);
        callWsOpen();
        done({callId:j.callId});
      },function(e){endCallSess("unavailable");done(null,{code:"unavailable",message:(e&&e.message)||String(e)})});
      break;
    case "end":
      endCallSess("ended").then(function(){done(undefined)},function(){done(undefined)});
      break;
    case "interrupt":
      if(callWsReady)callWsSend({type:"interrupt"});
      stopCallAudio();
      if(callSess)setCallState("listening");
      done(undefined);
      break;
    case "mute":
      if(callSess){callSess.muted=args.length?!!args[0]:!callSess.muted;if(callSess.muted)callMicStopAll();else callMicSync();drawCallBar()}
      done(!!(callSess&&callSess.muted));
      break;
    case "holdTurn":
      if(callWsReady)callWsSend({type:"holdTurn"});
      if(callSess){callSess.held=true;callMicStopAll();drawCallBar()}
      done(undefined);
      break;
    case "endTurn":
      if(callWsReady)callWsSend({type:"endTurn"});
      if(callSess){callSess.held=false;callMicSync();drawCallBar()}
      done(undefined);
      break;
    case "canShare":
      done(!!(callSess&&callSess.canShare));
      break;
    case "share":
      if(callSess)callSess.shared=args[0]||null;
      done(true);
      break;
    case "frame":
      if(callSess)callSess.pendingFrame=args[0]||null;
      if(callWsReady&&args[0])callWsSend({type:"frame",frameBase64:args[0].data||args[0].frameBase64||"",frameMime:args[0].mime||args[0].frameMime||"image/jpeg"});
      done(undefined);
      break;
    case "type":
    case "note":
      if(!callSess||!callSess.id)return done(null,{code:"ended",message:"no active call"});
      sendCallTurn(args[0],d.method==="note").then(function(j){
        if(j&&j.error)return done(null,j.error);
        done(undefined);
      },function(e){done(null,{code:"upstream_error",message:(e&&e.message)||String(e)})});
      break;
    case "toolResult":
      if(!callSess||!callSess.id)return done(undefined);
      setCallState("thinking");
      if(callWsReady&&callWsSend({type:"toolResult",results:[args[0]]})){done(undefined);break}
      callAPI({op:"toolResult",callId:callSess.id,results:[args[0]]}).then(function(j){
        if(j&&!j.error)deliverCallReply(j);
        else if(callSess)setCallState("listening");
        done(undefined);
      },function(){if(callSess)setCallState("listening");done(undefined)});
      break;
    case "setLanguage":
    case "setVoice":
    case "setSpeed":
      if(!callSess||!callSess.id)return done(undefined);
      var patch={op:"config",callId:callSess.id};
      if(d.method==="setLanguage"){patch.language=String(args[0]||"");callSess.lang=patch.language}
      if(d.method==="setVoice")patch.voice=String(args[0]||"");
      if(d.method==="setSpeed"){patch.speed=Number(args[0])||1;callSess.speed=patch.speed}
      callAPI(patch).then(function(){done(undefined)},function(){done(undefined)});
      break;
    default:
      done(undefined);
  }
}
if(callMuteEl)callMuteEl.addEventListener("click",function(){if(callSess){callSess.muted=!callSess.muted;if(callSess.muted)callMicStopAll();else callMicSync();drawCallBar()}});
if(callEndEl)callEndEl.addEventListener("click",function(){endCallSess("viewer_ended")});
window.addEventListener("message",function(e){
  if(!frame.contentWindow||e.source!==frame.contentWindow)return;
  var d=e.data;if(!d||typeof d!=="object"||d.source!=="magpie-page")return;
  if(d.t==="hello"){pageThere=true;pageFollows=!!d.follows;if(hotPending){var hp=hotPending;hotPending=null;toPage({t:"hot-restore",gen:hp.gen,from:hp.from,data:hp.data,scroll:hp.scroll,focus:hp.focus})}return}
  if(d.t==="hot-snapshotted"){if(hotWait&&hotWait.gen===d.gen)hotWait.done(d);return}
  if(d.t==="find-result"){
    if(d.req!==findReq)return;
    findState.count=Number(d.count)||0;findState.index=Number(d.index)||0;
    if(findCount)findCount.textContent=findState.count?(findState.index+1)+" / "+findState.count:"0 matches";
    return;
  }
  if(d.t==="hot-restart"){hotReload(latest,d.required==="hard-reload");return}
  if(d.t==="ui-hello"){uiHello=true;sendUIState();return}
  if(d.t==="ui-action"){handleUIAction(d);return}
  if(d.t==="call-rpc"){handleCallRPC(d);return}
  if(d.t==="desktop-rpc"){handleDesktopRPC(d);return}
  if(d.t==="placed"){placed=(d.map&&typeof d.map==="object")?d.map:{};drawPins();return}
  if(d.t==="room-peers"){drawFollowBar(d.peers,d.following||null);return}
  if(d.t==="room-can-send"){var creq=d.req;loading.then(function(){toPage({t:"room-can-sent",req:creq,can:agents.length?"available":"no_session"})});return}
  if(d.t==="room-send"){roomSendFromPage(d);return}
  if(d.t==="mcp-cancel"){cancelMcp(d.req);return}
  if(d.t==="mcp"){handleMcpMsg(d);return}
  if(d.t==="files"){handleFilesMsg(d);return}
  if(d.t==="dictation"){handleDictation(d);return}
  if(d.t==="tts"){handleTts(d);return}
  if(d.t==="paste-read"){pasteOp(d);return}
  if(d.t==="perm-state"){permReply(d.req,"perm-state",permSnap());return}
  if(d.t==="perm-request"){permAskAll(d.names).then(function(g){permReply(d.req,"perm-response",g)});return}
  if(d.t==="perm-manage"){permOpen(d.req);return}
  if(d.t==="ca-reg"){
    if(!S.customAnchors){caReg=null;caPlaced={};drawPins();return}
    if(d.on){caReg={claude:!!d.claude,drafts:!!d.drafts,posted:!!d.posted,move:!!d.move,hotkey:!!d.hotkey,pinsOutsideMode:!!d.pinsOutsideMode,ui:!!d.ui};caSendThreads();caSendUI()}
    else{caReg=null;caPlaced={}}
    drawPins();return;
  }
  if(d.t==="ca-placed"){caPlaced=(d.map&&typeof d.map==="object")?d.map:{};drawPins();return}
  if(d.t==="ca-compose"){openComposer({anchor:d.anchor,label:d.label,detail:d.detail});if(d.req)caPost({t:"composed",req:d.req,opened:true});return}
  if(d.t==="ca-open"){focusThread(d.id);return}
  if(d.t==="ca-enter"){setMode(true);return}
  if(d.t==="ca-exit"){setMode(false);return}
  if(d.t==="ca-claude-open"){focusThread(d.id);return}
  if(d.t==="ca-claude-stop"){api("stop",{tid:d.id,page:true}).then(load).catch(function(){});return}
  if(d.t==="ca-ui-set"){caHandleUISet(d);return}
  if(d.t==="ca-moved"){var mw=caMoveWait[d.n];if(!mw)return;delete caMoveWait[d.n];clearTimeout(mw.timer);mw.resolve(d);return}
  if(d.t==="save"){askSave(d);return}
  if(d.t==="pick"){
    openComposer({anchor:d.anchor,label:d.label,detail:d.detail,quote:d.quote});setMode(false);return;
  }
  if(d.t==="send-answer"){
    var sw=sendAsks[d.id];if(!sw)return;delete sendAsks[d.id];
    sw.resolve({handled:!!d.handled,reply:typeof d.reply==="string"?d.reply:""});return;
  }
  if(d.t!=="comments-request")return;
  var id=d.id,op=d.op,payload=d.payload||{};
  if(op==="openComposer"){openComposer(payload);respond(id,true,{ok:true});return}
  if(op==="sendComposer"){
    if(composing&&composing.sendPageId){rejectPendingPage("consent_required","the composer was reopened by another request")}
    if(payload.threadId&&!threads.some(function(t){return t.id===payload.threadId})){respond(id,false,{code:"not_found",message:"that comment thread no longer exists"});return}
    openComposer({anchor:payload.anchor,label:payload.label,quote:payload.quote,threadId:payload.threadId,sendPageId:id,text:payload.text});
    return;
  }
  if(S.composerOnly){respond(id,false,{code:"not_granted",message:"this page only opens the composer; the shell writes comments"});return}
  if(!PAGE_OPS[op]){respond(id,false,{code:"consent_required",message:"the shell only writes comments; this op is "+op});return}
  consent().then(function(ok){
    if(!ok){respond(id,false,{code:"not_granted",message:"commenting as you was declined"});return}
    return api(op,payload).then(function(j){respond(id,true,j);return load()}).catch(function(err){respond(id,false,{code:err.code||"unavailable",message:err.message||String(err)})});
  });
});
function frameSrc(){
  var u=location.pathname+location.search;
  return u+"#magpie-page";
}
function syncFrame(){
  if(frame.getAttribute("src")!==frameSrc())frame.setAttribute("src",frameSrc());
}
frame.addEventListener("load",function(){
  try{pageThere=!!(frame.contentWindow&&frame.contentWindow.claude&&frame.contentWindow.claude.use)}catch(e){pageThere=false}
  uiAvoidRect=null;
  toPage({t:"hi"});
  caReg=null;caPlaced={};
  if(followBar){followBar.hidden=true;followBar.textContent=""}
  permPush();
  if(mode&&frame.contentWindow)frame.contentWindow.postMessage({magpie:"artifact-shell",t:"comment-mode",on:true},"*");
  pushPins();
  themePost();
  if(traceOn)tracePost();
});
syncFrameAllow();
syncFrame();
if(!S.pinned)loadInvite();
if(S.comments||S.room){
  loading=load();
  try{
    var es=new EventSource(S.api+"/_api/shell?t="+encodeURIComponent(S.token));
    es.onmessage=function(ev){
      var m;try{m=JSON.parse(ev.data)}catch(_){return}
      if(m.link&&!S.pinned)loadInvite();
      if(m.comments)load();
      if(m.version){if(!S.pinned&&m.version>latest){var prev=shown;latest=m.version;shown=m.version;if(!pageFollows)hotReload(m.version,false,prev)}load()}
    };
  }catch(e){}
  if(!S.comments){panel.hidden=true;toggle.hidden=true;addBtn.hidden=true}
}else{
  panel.hidden=true;toggle.hidden=true;addBtn.hidden=true;
}
})();`
