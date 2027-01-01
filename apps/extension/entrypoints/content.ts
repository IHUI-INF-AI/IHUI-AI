// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Content Script — 沉浸式翻译 + 重点高亮 + 浮动工具栏。
 *
 * 设计:
 * 1. 监听 mouseup / keyup,在用户完成选区时显示浮动工具栏
 * 2. 工具栏(由 ContentToolbar 提供):翻译 / 高亮 / 查词 / 发送到 AI
 *    - hover 动效(fade + scale,subtle 颜色变化)
 *    - 位置记忆(viewport 边缘自动 flip,同选区防抖)
 * 3. 沉浸式翻译:点击翻译后,选区上方/下方插入翻译结果(用 ihui-tx 类)
 * 4. 重点高亮:点击高亮后,在当前页面内所有匹配文本用 <mark class="ihui-hl"> 包裹
 * 5. 右键即时翻译:监听 background 派发的 `vocab.result`,在选区旁弹 popup
 * 6. 通过 background 中转 API(避免 content script 直连受 CORS 限制)
 */
import type { ContentScriptContext } from 'wxt/utils/content-script-context'
import { RADIUS_CSS_PX } from '@ihui/design-tokens'

import {
  extractSelectionText,
  isValidSelection,
  highlightInElement,
  clearHighlights,
  detectLanguage,
} from '../src/content/content-utils'
import { sendMessage } from '../lib/message-router'
import { isTrustedTopLevelExtensionSender, type RuntimeSenderLike } from '../lib/message-trust'
import { ContentToolbar, ensureContentStyles } from './content/content-toolbar'
import { IHUI_CONTENT_FONT_STACK } from './content/content-fonts'
import { computePositionWithMemory, type RectLike } from '../src/content/position-memory'
import { executeDomAction } from '../lib/agent-control'
import {
  decideHighlightToggle,
  highlightedWordFromApplied,
  highlightWordToRestore,
} from '../lib/highlight-state'
import type { BrowserControlActionType } from '@ihui/types'
// 2026-09-12 W6:内容脚本无 React 上下文,复用 background.ts 的翻译表 + locale 读取模式
import { translate, mergeMessages, isLocale, type Locale, type Messages } from '@ihui/i18n'
import sharedZhCN from '@ihui/i18n/messages/shared/zh-CN.json'
import sharedEn from '@ihui/i18n/messages/shared/en.json'
import sharedJa from '@ihui/i18n/messages/shared/ja.json'
import sharedKo from '@ihui/i18n/messages/shared/ko.json'
import sharedZhTW from '@ihui/i18n/messages/shared/zh-TW.json'
import extZhCN from '@ihui/i18n/messages/extension/zh-CN.json'
import extEn from '@ihui/i18n/messages/extension/en.json'
import extJa from '@ihui/i18n/messages/extension/ja.json'
import extKo from '@ihui/i18n/messages/extension/ko.json'
import extZhTW from '@ihui/i18n/messages/extension/zh-TW.json'

const TX_CLASS = 'ihui-tx'
const CTX_POPUP_ID = 'ihui-ctx-popup'
const CTX_POPUP_TTL_MS = 6000

// ---- i18n(内容脚本) ----
const DEFAULT_LOCALE: Locale = 'zh-CN'
const contentMessages: Record<Locale, Messages> = {
  'zh-CN': mergeMessages(sharedZhCN, extZhCN),
  en: mergeMessages(sharedEn, extEn),
  ja: mergeMessages(sharedJa, extJa),
  ko: mergeMessages(sharedKo, extKo),
  'zh-TW': mergeMessages(sharedZhTW, extZhTW),
}
let activeLocale: Locale = DEFAULT_LOCALE

/** 异步预加载用户语言。2026-11-08 E 类第 2 条:storage.local 已收紧到 TRUSTED_CONTEXTS,
 *  内容脚本不能再直读 `ihui_locale`;改由 background 读 local 后经消息回包。
 *  background 不可用/超时 ⇒ 保持默认 zh-CN(不静默改写用户设置)。 */
async function loadActiveLocale(): Promise<void> {
  try {
    const value = await sendMessage<string>(
      { type: 'locale.get', payload: undefined, requestId: `locale-${Date.now()}` },
      3000,
    )
    if (typeof value === 'string' && isLocale(value)) activeLocale = value
  } catch {
    // ignore and fall through(保持默认 zh-CN)
  }
}

/** 同步翻译:内容脚本无 React,直接按模块级 locale 查表。 */
function t(key: string): string {
  return translate(contentMessages[activeLocale], key, {
    fallback: contentMessages[DEFAULT_LOCALE],
  })
}

let hideTimer: ReturnType<typeof setTimeout> | null = null
// 2026-11-07 DBG-68: 右键弹层 TTL 定时器句柄 —— 新弹层创建时必须清掉旧定时器,
// 否则旧定时器到期会按 id 删掉"当前"弹层(查词失败 6s 内点重试即复现)。
let ctxPopupTimer: ReturnType<typeof setTimeout> | null = null
/** 当前高亮词。唯一状态;刷新后由 highlight.get 从 background 的 storage 词回填。 */
let highlightedWord: string | null = null
const translationCache = new Map<string, string>()
// 2026-11-07 DBG-67: 缓存键从 text.slice(0,32) 改为全文后,加上限防无界增长(FIFO 驱逐)。
const TRANSLATION_CACHE_MAX = 100
let toolbar: ContentToolbar | null = null
let lastSelectionRect: RectLike | null = null

function getToolbar(doc: Document): ContentToolbar {
  if (!toolbar) {
    toolbar = new ContentToolbar(doc)
    toolbar.setLabels({
      translate: t('content.translate'),
      highlight: t('content.highlight'),
      vocab: t('content.vocab'),
      send: t('content.sendAi'),
    })
    toolbar.bindHandlers({
      translate: () => void handleTranslate(),
      highlight: () => void handleHighlight(),
      vocab: () => void handleVocab(),
      send: () => void handleSendToAI(),
    })
  }
  return toolbar
}

function showToolbar(selection: Selection) {
  const doc = selection.anchorNode?.ownerDocument ?? document
  const tb = getToolbar(doc)
  const range = selection.getRangeAt(0)
  const rect = range.getBoundingClientRect()
  lastSelectionRect = toRect(rect)
  const viewport = { width: window.innerWidth, height: window.innerHeight }
  const placement = tb.show(lastSelectionRect, viewport)
  if (!placement.visible) {
    tb.hide()
  }
}

function toRect(r: DOMRect): RectLike {
  return {
    top: r.top,
    left: r.left,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  }
}

function hideToolbar() {
  toolbar?.hide()
}

function getActiveSelectionText(): string {
  const sel = window.getSelection()
  const text = extractSelectionText(sel)
  return isValidSelection(text) ? text : ''
}

async function handleTranslate() {
  const text = getActiveSelectionText()
  if (!text) return
  // 2026-11-07 DBG-67 收口: 原 key = text.slice(0,32) —— 两段前 32 字符相同的不同选区
  // 命中同一条缓存,而 insertTranslation 先 range.deleteContents() 删原文再插缓存译文,
  // ⇒ 第二段被替换成第一段的译文且原文不可撤销。改为全文作键(精确命中)。
  const key = text
  let translated = translationCache.get(key)
  if (translated) {
    insertTranslation(text, translated)
    return
  }
  try {
    const res = (await sendMessage({
      type: 'vocab.lookup',
      payload: { word: text, source: 'selection' },
      requestId: `tx-${Date.now()}`,
    })) as { translation?: string; definitions?: string[] }
    translated = res?.translation || ''
    if (translated) {
      translationCache.set(key, translated)
      // 2026-11-07 DBG-67: Map 迭代按插入序,超限驱逐最旧一条,防长会话无界增长。
      if (translationCache.size > TRANSLATION_CACHE_MAX) {
        const oldest = translationCache.keys().next().value
        if (oldest !== undefined) translationCache.delete(oldest)
      }
      insertTranslation(text, translated)
      return
    }
    // 取不到译文时"点了没反应"是最差的反馈：改为弹失败层，给出原因与重试入口。
    showContextResultPopup(
      {
        word: text,
        translation: '',
        definitions: res?.definitions ?? [t('content.lookupFailed')],
      },
      lastSelectionRect,
    )
  } catch (err) {
    console.warn('[IHUI AI] translate failed:', err)
    showContextResultPopup(
      { word: text, translation: '', definitions: [t('content.lookupFailed')] },
      lastSelectionRect,
    )
  }
}

function insertTranslation(_original: string, translated: string) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return
  const range = sel.getRangeAt(0)
  const doc = range.commonAncestorContainer.ownerDocument || document
  // 译文节点挂在 shadow DOM 里,@font-face 必须先在所属文档注册才能命中项目字体。
  ensureContentStyles(doc)

  const host = doc.createElement('span')
  host.className = TX_CLASS
  host.setAttribute('data-ihui', 'translation')
  host.style.cssText = 'display:block;all:initial;'

  const shadow = host.attachShadow({ mode: 'open' })
  const style = doc.createElement('style')
  style.textContent = `
    :host { all: initial; }
    .tx {
      /* shadow DOM 隔离环境内保留品牌强调色;左侧分隔线取固定深色档案的 stroke-selected 角色 */
      --color-info: #14b8a6;
      --color-line-selected: #a3c4d6;
      --color-info-foreground: #0f766e;
      --color-info-muted: #ecf9f8;
      display: block;
      margin: 4px 0;
      padding: 6px 10px;
      background: var(--color-info-muted);
      color: var(--color-info-foreground);
      border-left: 2px solid var(--color-line-selected);
      border-radius: ${RADIUS_CSS_PX.md};
      font-size: var(--text-label, 12px);
      line-height: 1.5;
      font-family: ${IHUI_CONTENT_FONT_STACK};
      box-sizing: border-box;
    }
  `
  const inner = doc.createElement('span')
  inner.className = 'tx'
  // 向量化地球图标(lucide Globe 的 SVG path),替代 emoji 🌐
  const SVG_NS = 'http://www.w3.org/2000/svg'
  const globeSvg = doc.createElementNS(SVG_NS, 'svg')
  globeSvg.setAttribute('width', '12')
  globeSvg.setAttribute('height', '12')
  globeSvg.setAttribute('viewBox', '0 0 24 24')
  globeSvg.setAttribute('fill', 'none')
  globeSvg.setAttribute('stroke', 'currentColor')
  globeSvg.setAttribute('stroke-width', '2')
  globeSvg.setAttribute('stroke-linecap', 'round')
  globeSvg.setAttribute('stroke-linejoin', 'round')
  globeSvg.setAttribute('style', 'margin-right:4px;vertical-align:-2px')
  globeSvg.setAttribute('aria-hidden', 'true')
  const gCircle = doc.createElementNS(SVG_NS, 'circle')
  gCircle.setAttribute('cx', '12')
  gCircle.setAttribute('cy', '12')
  gCircle.setAttribute('r', '10')
  const gPath1 = doc.createElementNS(SVG_NS, 'path')
  gPath1.setAttribute('d', 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20')
  const gPath2 = doc.createElementNS(SVG_NS, 'path')
  gPath2.setAttribute('d', 'M2 12h20')
  globeSvg.append(gCircle, gPath1, gPath2)
  inner.appendChild(globeSvg)
  inner.appendChild(doc.createTextNode(translated))
  shadow.appendChild(style)
  shadow.appendChild(inner)

  // 先删除选中文本,再插入译文(否则译文插在原选区文本之后,原文残留)
  range.deleteContents()
  range.insertNode(host)
  sel.removeAllRanges()
  hideToolbar()
}

function paintHighlight(word: string | null): void {
  highlightedWord = word
  try {
    if (word) {
      clearHighlights(document.body)
      highlightInElement(document.body, word, document)
    } else {
      clearHighlights(document.body)
    }
  } catch (err) {
    console.warn('[IHUI AI] highlight failed:', err)
  }
}

async function handleHighlight() {
  const text = getActiveSelectionText()
  if (!text) return
  const decision = decideHighlightToggle(highlightedWord, text)
  paintHighlight(decision.word)
  try {
    await sendMessage({
      type: 'highlight.toggle',
      payload: { word: text, enabled: decision.enabled, scope: 'page' },
      requestId: `hl-${Date.now()}`,
    })
  } catch (err) {
    console.warn('[IHUI AI] highlight toggle failed:', err)
  }
  hideToolbar()
}

async function restoreHighlightFromBackground(): Promise<void> {
  try {
    const stored = await sendMessage<string | null>(
      { type: 'highlight.get', payload: undefined, requestId: `hl-get-${Date.now()}` },
      3000,
    )
    const word = highlightWordToRestore(highlightedWord, stored)
    if (word) paintHighlight(word)
  } catch (err) {
    console.warn('[IHUI AI] restore highlight failed:', err)
  }
}

async function handleVocab() {
  const text = getActiveSelectionText()
  if (!text) return
  try {
    await chrome.storage.session?.set({ ihui_pending_vocab: text })
  } catch (err) {
    console.warn('[IHUI AI] save pending vocab failed:', err)
  }
  hideToolbar()
}

async function handleSendToAI() {
  const text = getActiveSelectionText()
  if (!text) return
  try {
    await chrome.storage.session?.set({ ihui_pending_prompt: text })
  } catch {
    // ignore
  }
  // 2026-11-07 DBG-62 收口: 原实现直接调 chrome.tabs.query / chrome.sidePanel.open ——
  // 二者不在内容脚本可用面内(运行时 undefined),TypeError 被本函数 try/catch 吞成一条
  // console.warn ⇒ 点「发送到 AI」侧栏不打开、无任何用户可见反馈。
  // background 已有 sidePanel.open 消息通道(background.ts:341 handleSidePanelOpen,
  // 由后台查询活动标签页并打开),内容脚本只需发消息走既有通道。
  try {
    await sendMessage({
      type: 'sidePanel.open',
      payload: {},
      requestId: `sp-${Date.now()}`,
    })
  } catch (err) {
    console.warn('[IHUI AI] open side panel failed:', err)
  }
  hideToolbar()
}

function onSelectionChange() {
  const text = getActiveSelectionText()
  if (!text) {
    scheduleHide()
    return
  }
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
  const sel = window.getSelection()
  if (sel) showToolbar(sel)
}

function scheduleHide() {
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = setTimeout(() => hideToolbar(), 200)
}

// ===== 右键即时翻译:在选区旁显示 popup =====

interface CtxVocabResult {
  word: string
  translation: string
  phonetic?: string
  definitions?: string[]
}

function showContextResultPopup(payload: CtxVocabResult, rect: RectLike | null) {
  // 右键查词弹层可能早于浮动工具栏首次出现,样式表必须在这里也保证注入;
  // 弹层按钮与工具栏按钮共用 ensureContentStyles 里的同一组按钮规则。
  ensureContentStyles(document)
  // 移除旧 popup
  const old = document.getElementById(CTX_POPUP_ID)
  if (old) old.remove()

  const popup = document.createElement('div')
  popup.id = CTX_POPUP_ID
  popup.className = 'ihui-ctx-popup'
  popup.setAttribute('data-ihui', 'context-result')

  const head = document.createElement('div')
  const word = document.createElement('span')
  word.className = 'ihui-ctx-word'
  word.textContent = payload.word
  head.appendChild(word)
  if (payload.phonetic) {
    const ph = document.createElement('span')
    ph.className = 'ihui-ctx-phonetic'
    ph.textContent = `/${payload.phonetic}/`
    head.appendChild(ph)
  }
  popup.appendChild(head)

  // 失败态：background 取不到译文时回 translation=''，说明放在 definitions[0]。
  // 改前一律把 translation 当正文渲染 ⇒ 失败时弹层是一片空白（或压根不出弹层）。
  const failed = !payload.translation
  const tr = document.createElement('div')
  tr.className = 'ihui-ctx-translation'
  tr.textContent = failed
    ? (payload.definitions?.[0] ?? t('content.lookupFailed'))
    : payload.translation
  if (failed) tr.setAttribute('data-ihui-failed', '1')
  popup.appendChild(tr)

  // 失败时那句说明已经占用 definitions[0]，不再重复列一遍
  const defs = failed ? [] : (payload.definitions ?? [])
  if (defs.length > 0) {
    const ul = document.createElement('ul')
    ul.className = 'ihui-ctx-defs'
    for (const d of defs.slice(0, 5)) {
      const li = document.createElement('li')
      li.textContent = d
      ul.appendChild(li)
    }
    popup.appendChild(ul)
  }

  const actions = document.createElement('div')
  actions.className = 'ihui-ctx-actions'
  if (failed) {
    // 没有译文就没有可存的东西：把"保存到生词本"换成"重试"，
    // 让失败是一个可操作的终态，而不是要用户自己重新划一次词。
    const retryBtn = document.createElement('button')
    retryBtn.type = 'button'
    retryBtn.className = 'ihui-btn ihui-btn-xs ihui-ctx-btn'
    retryBtn.textContent = t('content.retry')
    retryBtn.addEventListener('click', async () => {
      retryBtn.disabled = true
      retryBtn.textContent = t('content.retrying')
      try {
        const res = (await sendMessage({
          type: 'vocab.lookup',
          payload: { word: payload.word, source: 'context-menu' },
          requestId: `vc-${Date.now()}`,
        })) as CtxVocabResult
        showContextResultPopup(
          {
            word: res?.word || payload.word,
            translation: res?.translation || '',
            phonetic: res?.phonetic,
            definitions: res?.definitions,
          },
          rect,
        )
        return
      } catch (err) {
        console.warn('[IHUI AI] vocab retry failed:', err)
      }
      retryBtn.disabled = false
      retryBtn.textContent = t('content.retry')
    })
    actions.appendChild(retryBtn)
  } else {
    const saveBtn = document.createElement('button')
    saveBtn.type = 'button'
    saveBtn.className = 'ihui-btn ihui-btn-xs ihui-ctx-btn'
    saveBtn.textContent = t('content.saveWord')
    saveBtn.addEventListener('click', async () => {
      try {
        const { addWord } = await import('../src/idb/vocab-db')
        await addWord({
          word: payload.word,
          translation: payload.translation,
          source: 'context-menu',
        })
        saveBtn.textContent = t('content.saved')
      } catch (err) {
        console.warn('[IHUI AI] save word failed:', err)
      }
    })
    actions.appendChild(saveBtn)
  }
  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.className = 'ihui-btn ihui-btn-xs ihui-ctx-btn'
  closeBtn.textContent = t('content.close')
  closeBtn.addEventListener('click', () => popup.remove())
  // 保存/重试按钮已按失败态各自 append 过，这里只补关闭
  actions.appendChild(closeBtn)
  popup.appendChild(actions)

  document.body.appendChild(popup)

  // 定位:有 rect 用 rect(选区),没有就 viewport 中央
  const viewport = { width: window.innerWidth, height: window.innerHeight }
  const w = popup.offsetWidth
  const h = popup.offsetHeight
  const targetRect: RectLike = rect ?? {
    top: viewport.height / 2 - h / 2,
    left: viewport.width / 2 - w / 2,
    right: viewport.width / 2 + w / 2,
    bottom: viewport.height / 2 + h / 2,
    width: w,
    height: h,
  }
  const placement = computePositionWithMemory(targetRect, w, h, viewport, { margin: 12, offset: 8 })
  popup.style.top = `${placement.top}px`
  popup.style.left = `${placement.left}px`

  // 自动消失(可被 close 按钮提前关掉)
  // 2026-11-07 DBG-68 收口: 原回调用 getElementById(CTX_POPUP_ID) 取"当前"节点 ——
  // 旧定时器到期删的是新弹层,且多次重试叠加多个未清理定时器。改为闭包捕获本弹层
  // 节点 + 新弹层创建时清掉旧定时器(模块级 ctxPopupTimer)。
  if (ctxPopupTimer) {
    clearTimeout(ctxPopupTimer)
    ctxPopupTimer = null
  }
  ctxPopupTimer = setTimeout(() => {
    ctxPopupTimer = null
    popup.remove()
  }, CTX_POPUP_TTL_MS)
}

export default defineContentScript({
  // 2026-11-06 安全根治(BUG-40):改最小必要 host 白名单。<all_urls> + 34 条
  // 黑名单是"默认全量注入、列举者除外",任何未列举的新站点(内网 OA / 企业邮箱 /
  // 新银行域)默认全收,黑名单永远追不上。与 wxt.config.ts 的 host_permissions /
  // web_accessible_resources.matches 同一份域清单:只在这些 host 上需要选区工具栏
  // 与 agent.action.dom,其余站点一律不注入。
  matches: ['http://localhost:8802/*', 'http://localhost:8803/*', 'https://*.aizhs.top/*'],
  runAt: 'document_idle',
  main(ctx: ContentScriptContext) {
    // W6:预加载语言(异步),使工具栏/弹窗文案跟随侧边栏语言设置
    void loadActiveLocale()
    void restoreHighlightFromBackground()
    document.addEventListener('mouseup', () => {
      setTimeout(onSelectionChange, 10)
    })
    document.addEventListener('keyup', () => {
      setTimeout(onSelectionChange, 10)
    })
    document.addEventListener('mousedown', (e) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest(`#${'ihui-content-toolbar'}`)) return
      if (target.closest(`#${CTX_POPUP_ID}`)) return
      scheduleHide()
    })

    // 接收 background 主动消息
    chrome.runtime.onMessage.addListener(
      (msg, sender: RuntimeSenderLike | undefined, sendResponse) => {
        if (!msg || typeof msg !== 'object') return false
        // 2026-11-08 同型根因 D 类:内容脚本是唯一能直接改宿主 DOM 的执行端,消息只应由
        // background 下发。sender.id === runtime.id 不够 —— 内容脚本自身也满足该条件,
        // 因此要求 tab === undefined(排除内容脚本,只留顶层扩展上下文)。
        if (!isTrustedTopLevelExtensionSender(sender, chrome.runtime.id)) {
          console.warn(
            '[IHUI AI] content: 丢弃非白名单来源的消息',
            sender?.id ?? '(none)',
            sender?.url ?? '(no-url)',
          )
          return false
        }
        const m = msg as {
          type?: string
          payload?: {
            word?: string
            matches?: number
            text?: string
            rect?: RectLike
          } & CtxVocabResult
        }
        // Agent DOM action forwarded from background (AI browser control)
        if (m.type === 'agent.action.dom') {
          const req = m.payload as unknown as {
            action: string
            params: Record<string, unknown>
            timeout?: number
          }
          void executeDomAction(
            req.action as BrowserControlActionType,
            req.params,
            req.timeout ?? 30000,
          )
            .then((result) => sendResponse(result))
            .catch((err) => {
              // 2026-11-07 DBG-64 收口: 原实现无 .catch —— AI 下发非法 selector 时
              // document.querySelector 抛 SyntaxError ⇒ promise reject 无人接, sendResponse
              // 永不调用, background 只能等满 30s 报 TIMEOUT。此处回执错误, 让 background 立即收尾。
              console.warn('[IHUI AI] content: dom action 执行失败:', err)
              sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) })
            })
          return true
        }
        if (m.type === 'highlight.applied' && m.payload?.word) {
          paintHighlight(
            highlightedWordFromApplied({
              word: m.payload.word,
              matches: m.payload.matches,
            }),
          )
          sendResponse({ ok: true })
          return true
        }
        // 右键菜单触发的查询结果 → 弹 popup
        // 只要带回词就出弹层：失败时 background 回的是 translation='' + 说明（离线/不可达）。
        // 原条件要求 translation 非空 ⇒ 失败整条静默，用户以为右键没生效、反复重试。
        if (m.type === 'vocab.result' && m.payload?.word) {
          showContextResultPopup(
            {
              word: m.payload.word,
              translation: m.payload.translation,
              phonetic: m.payload.phonetic,
              definitions: m.payload.definitions,
            },
            m.payload.rect ?? lastSelectionRect,
          )
          sendResponse({ ok: true })
          return true
        }
        return false
      },
    )

    if (typeof window !== 'undefined' && detectLanguage('hello world') === 'en') {
      console.info('[IHUI AI] content script loaded')
    }

    ctx.onInvalidated(() => {
      hideToolbar()
    })
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
