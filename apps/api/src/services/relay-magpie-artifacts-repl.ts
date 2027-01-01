// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts REPL（2026-12-25 第 527 批，对标上游非始终加载的 MCP 工具 artifact_repl）。
 *
 * 上游用有界 CDP 浏览器池；本部署按机主铁律禁止 API 进程自起 Chromium/Playwright，
 * 因此这里用自带 DOM 解析器（cheerio，项目直接依赖）加 node:vm 搭一个只读 DOM 沙箱：
 * - 最多 4 个会话（含正在启动的占位），5 分钟闲置自动关闭，版本升级或 reset:true 失效；
 * - 脚本在隔离上下文里执行，页面表达式只能读写制品自己的文档，不能触达本机网络；
 * - 支持 eval / query / click / type / state / close 六个操作；
 * - live read-only DB 与相对路径文件通过只读适配器提供给页面。
 * 这是一个无浏览器内核的轻量 DOM 运行时：没有真实布局、Canvas 像素和 WebGL，模块 import/export 脚本不执行并记入 errors。
 */
import vm from 'node:vm'
import { randomBytes } from 'node:crypto'
import { posix } from 'node:path'
import { Buffer } from 'node:buffer'
import * as cheerio from 'cheerio'
import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import { openArtifactCdpBrowser, type CdpReplBrowser } from './relay-magpie-artifacts-repl-cdp.js'
import {
  ArtifactError,
  artifactContentType,
  artifactData,
  parseArtifactRef,
  readArtifact,
  readArtifactMeta,
} from './relay-magpie-artifacts.js'

const REPL_MAX_SESSIONS = 4
const REPL_IDLE_MS = 5 * 60 * 1000
const REPL_EVAL_TIMEOUT_MS = 3000
const REPL_OUTPUT_TEXT_MAX = 4000
const REPL_RESULT_TEXT_MAX = 20000

type RawNode = {
  type?: string
  name?: string
  data?: string
  attribs?: Record<string, string>
  children?: RawNode[]
  parent?: RawNode | null
}

type Listener = { fn: unknown; once?: boolean }

type ReplSession = {
  id: string
  artifactId: string
  version: number
  title: string
  html: string
  url: string
  origin: string
  path: string
  capabilities: Record<string, unknown>
  $: cheerio.CheerioAPI
  rawRoot: RawNode
  bodyRaw: RawNode
  headRaw: RawNode
  context: vm.Context
  sandbox: Record<string, unknown>
  globalHost: Record<string, unknown>
  document: ReplDocument
  windowTarget: object
  docTarget: object
  elCache: WeakMap<RawNode, ReplElement>
  listeners: WeakMap<object, Map<string, Set<Listener>>>
  handlerProps: WeakMap<RawNode, Map<string, unknown>>
  values: WeakMap<RawNode, { value?: string; checked?: boolean; selected?: boolean }>
  styleCache: WeakMap<RawNode, unknown>
  classCache: WeakMap<RawNode, unknown>
  datasetCache: WeakMap<RawNode, unknown>
  logs: string[]
  errors: string[]
  timers: Set<ReturnType<typeof setTimeout>>
  intervals: Set<ReturnType<typeof setInterval>>
  readyState: string
  activeElement: ReplElement | null
  cookie: string
  localStorageMap: Map<string, string>
  sessionStorageMap: Map<string, string>
  lastAt: number
  idleTimer: ReturnType<typeof setTimeout> | null
  building: boolean
  browser: CdpReplBrowser | null
  ready?: Promise<void>
}

type RawLookup = {
  raw: RawNode
}

const sessions = new Map<string, ReplSession>()
const byArtifact = new Map<string, ReplSession>()

function now(): number {
  return Date.now()
}

export function asRaw(v: unknown): RawNode {
  return (v ?? {}) as RawNode
}

function isElementRaw(raw: RawNode | null | undefined): boolean {
  return !!raw && (raw.type === 'tag' || raw.type === 'script' || raw.type === 'style')
}

function rawChildren(raw: RawNode): RawNode[] {
  return (raw.children ?? []) as RawNode[]
}

function setRawChildren(raw: RawNode, kids: RawNode[]): void {
  raw.children = kids
}

function rawAttribs(raw: RawNode): Record<string, string> {
  if (!raw.attribs) raw.attribs = {}
  return raw.attribs
}

function rawName(raw: RawNode): string {
  return String(raw.name ?? '').toLowerCase()
}

function rawText(raw: RawNode | null | undefined): string {
  if (!raw) return ''
  if (raw.type === 'text') return String(raw.data ?? '')
  if (raw.type === 'comment') return ''
  let out = ''
  for (const c of rawChildren(raw)) out += rawText(c)
  return out
}

function visibleText(raw: RawNode | null | undefined): string {
  if (!raw) return ''
  if (raw.type === 'text') return String(raw.data ?? '')
  if (raw.type === 'comment') return ''
  const tag = rawName(raw)
  if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'template') return ''
  let out = ''
  for (const c of rawChildren(raw)) out += visibleText(c)
  return out
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, '&#39;')
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

function serializeNode(raw: RawNode): string {
  if (!raw) return ''
  if (raw.type === 'text') return escapeHtml(String(raw.data ?? ''))
  if (raw.type === 'comment') return `<!--${String(raw.data ?? '')}-->`
  if (!isElementRaw(raw)) {
    return rawChildren(raw)
      .map((c) => serializeNode(c))
      .join('')
  }
  const tag = rawName(raw)
  const attrs = rawAttribs(raw)
  let head = tag
  for (const [k, v] of Object.entries(attrs)) {
    head += v === '' ? ` ${k}` : ` ${k}="${escapeAttr(String(v))}"`
  }
  if (VOID_TAGS.has(tag)) return `<${head}>`
  if (tag === 'script' || tag === 'style') {
    return `<${head}>${rawText(raw)}</${tag}>`
  }
  return `<${head}>${rawChildren(raw)
    .map((c) => serializeNode(c))
    .join('')}</${tag}>`
}

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
}

function camel(name: string): string {
  return name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) + '…' : s
}

function normalizeText(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

function parseFragment($: cheerio.CheerioAPI, html: string): RawNode[] {
  void $
  const frag$ = cheerio.load(`<div id="__magpie_repl_frag">${String(html ?? '')}</div>`)
  const holder = frag$('#__magpie_repl_frag')[0] as unknown as RawNode | undefined
  const kids = holder ? [...rawChildren(holder)] : []
  for (const k of kids) {
    detachAll(k)
    k.parent = null
  }
  return kids
}

function detachAll(raw: RawNode): void {
  for (const c of rawChildren(raw)) {
    c.parent = raw
    detachAll(c)
  }
}

function detachRaw(raw: RawNode): void {
  const p = raw.parent
  if (!p) return
  const kids = rawChildren(p)
  const idx = kids.indexOf(raw)
  if (idx >= 0) kids.splice(idx, 1)
  raw.parent = null
}

function moveInto(parent: RawNode, child: RawNode): RawNode {
  detachRaw(child)
  child.parent = parent
  setRawChildren(parent, [...rawChildren(parent), child])
  return child
}

function resolveArtifactPath(fromPath: string, href: string): string | null {
  let s = String(href || '').trim()
  const hashAt = s.indexOf('#')
  if (hashAt >= 0) s = s.slice(0, hashAt)
  const queryAt = s.indexOf('?')
  if (queryAt >= 0) s = s.slice(0, queryAt)
  if (!s) return null
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) || s.startsWith('//')) return null
  if (s.startsWith('/')) {
    const m = /^\/a\/[^/]+\/(?:@\d+\/)?(.*)$/.exec(s)
    if (!m) return null
    s = m[1] || 'index.html'
    if (s.startsWith('_api/') || s.startsWith('_blob/')) return null
    const clean = posix.normalize(s)
    return clean.startsWith('..') ? null : clean
  }
  const clean = posix.normalize(posix.join(posix.dirname(fromPath), s))
  return clean.startsWith('..') || clean.startsWith('/') ? null : clean
}

function contentTypeFor(path: string, fallback?: string): string {
  try {
    const t = artifactContentType(path)
    if (t) return t
  } catch {
    // ignore
  }
  return fallback || 'application/octet-stream'
}

function makeStorage(map: Map<string, string>): Record<string, unknown> {
  const api = {
    getItem(key: unknown): string | null {
      const k = String(key)
      return map.has(k) ? map.get(k)! : null
    },
    setItem(key: unknown, value: unknown): void {
      map.set(String(key), String(value))
    },
    removeItem(key: unknown): void {
      map.delete(String(key))
    },
    clear(): void {
      map.clear()
    },
    key(index: unknown): string | null {
      const i = Number(index)
      return Number.isInteger(i) && i >= 0 ? ([...map.keys()][i] ?? null) : null
    },
  }
  return new Proxy(api as Record<string, unknown>, {
    get(target, prop, receiver) {
      if (prop === 'length') return map.size
      if (prop in target) return Reflect.get(target, prop, receiver)
      if (typeof prop === 'string') return map.has(prop) ? map.get(prop) : undefined
      return undefined
    },
    set(target, prop, value) {
      if (typeof prop === 'string' && !(prop in target)) {
        map.set(prop, String(value))
        return true
      }
      return Reflect.set(target, prop, value)
    },
    deleteProperty(target, prop) {
      if (typeof prop === 'string') map.delete(prop)
      return Reflect.deleteProperty(target, prop)
    },
    has(target, prop) {
      return prop === 'length' || prop in target || (typeof prop === 'string' && map.has(prop))
    },
    ownKeys() {
      return [...map.keys()]
    },
    getOwnPropertyDescriptor(target, prop) {
      if (typeof prop === 'string' && map.has(prop)) {
        return { configurable: true, enumerable: true, value: map.get(prop) }
      }
      return Reflect.getOwnPropertyDescriptor(target, prop)
    },
  })
}

function makeCanvasStub(): Record<string, unknown> {
  const gradient = { addColorStop() {} }
  const base: Record<string, unknown> = {
    canvas: null,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: `10px ${IHUI_STATIC_FONT_STACK}`,
    textAlign: 'start',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    measureText(text: unknown) {
      return { width: String(text ?? '').length * 7 }
    },
    createLinearGradient() {
      return gradient
    },
    createRadialGradient() {
      return gradient
    },
    createPattern() {
      return null
    },
    getImageData(_x: unknown, _y: unknown, w: unknown, h: unknown) {
      const width = Math.max(1, Number(w) || 1)
      const height = Math.max(1, Number(h) || 1)
      return { width, height, data: new Uint8ClampedArray(width * height * 4) }
    },
    putImageData() {},
  }
  return new Proxy(base, {
    get(target, prop, receiver) {
      if (prop in target) return Reflect.get(target, prop, receiver)
      if (typeof prop === 'string') {
        return () => undefined
      }
      return undefined
    },
  })
}

function safeJsonValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value === undefined) return null
  if (value === null) return null
  const t = typeof value
  if (t === 'string') return truncate(value as string, REPL_RESULT_TEXT_MAX)
  if (t === 'number') return Number.isFinite(value as number) ? value : String(value)
  if (t === 'boolean') return value
  if (t === 'bigint') return String(value)
  if (t === 'symbol') return String(value)
  if (t === 'function') return '[function]'
  if (value instanceof Error) return { error: value.message, name: value.name }
  if (depth > 6) return '[depth]'
  if (t === 'object') {
    const obj = value as object
    if (seen.has(obj)) return '[circular]'
    seen.add(obj)
    if (obj instanceof ReplElement) {
      return summaryOf(obj)
    }
    if (Array.isArray(value)) {
      return value.slice(0, 200).map((v) => safeJsonValue(v, depth + 1, seen))
    }
    const out: Record<string, unknown> = {}
    let n = 0
    for (const key of Object.keys(obj)) {
      if (n++ >= 120) {
        out['…'] = 'truncated'
        break
      }
      try {
        out[key] = safeJsonValue((obj as Record<string, unknown>)[key], depth + 1, seen)
      } catch {
        out[key] = '[unreadable]'
      }
    }
    return out
  }
  return String(value)
}

function summaryOf(el: ReplElement): Record<string, unknown> {
  const s = el._s
  const raw = el._raw
  const tag = rawName(raw)
  const attrs = rawAttribs(raw)
  const cls = String(attrs.class ?? '')
    .split(/\s+/)
    .filter(Boolean)
  const out: Record<string, unknown> = {
    tag,
    id: attrs.id ?? '',
    classes: cls,
    text: truncate(normalizeText(visibleText(raw)), 300),
  }
  if (tag === 'input' || tag === 'textarea' || tag === 'select') {
    out.value = elValueGet(s, raw)
    out.type = attrs.type ?? (tag === 'input' ? 'text' : tag)
    if ('checked' in attrs || tag === 'input') {
      const v = s.values.get(raw)
      out.checked = v?.checked !== undefined ? v.checked : 'checked' in attrs
    }
  }
  if ('href' in attrs) out.href = attrs.href
  if ('src' in attrs) out.src = attrs.src
  if ('name' in attrs) out.name = attrs.name
  if ('placeholder' in attrs) out.placeholder = attrs.placeholder
  if ('disabled' in attrs) out.disabled = true
  if ('hidden' in attrs) out.hidden = true
  return out
}

function elValueGet(s: ReplSession, raw: RawNode): string {
  const v = s.values.get(raw)
  if (v?.value !== undefined) return v.value
  const tag = rawName(raw)
  if (tag === 'textarea') return rawText(raw)
  if (tag === 'select') {
    const options = findElementsByTag(s, raw, 'option')
    const chosen =
      options.find((o) => 'selected' in rawAttribs(o)) ?? options[0] ?? ({ attribs: {} } as RawNode)
    const a = rawAttribs(chosen)
    return a.value !== undefined ? String(a.value) : rawText(chosen)
  }
  const a = rawAttribs(raw)
  return a.value !== undefined ? String(a.value) : ''
}

function elValueSet(s: ReplSession, raw: RawNode, value: string): void {
  const cur = s.values.get(raw) ?? {}
  cur.value = value
  s.values.set(raw, cur)
  const tag = rawName(raw)
  if (tag === 'input' || tag === 'checkbox' || tag === 'radio') {
    // DOM 的 value 属性与特性分离，这里只保存属性供脚本查询
  }
}

function findElementsByTag(_s: ReplSession, root: RawNode, tag: string): RawNode[] {
  const t = tag.toLowerCase()
  const out: RawNode[] = []
  const walk = (n: RawNode): void => {
    if (isElementRaw(n) && rawName(n) === t) out.push(n)
    for (const c of rawChildren(n)) walk(c)
  }
  walk(root)
  return out
}

function selectorAll(s: ReplSession, root: RawNode | null, selector: string): RawNode[] {
  const sel = String(selector || '').trim()
  if (!sel) return []
  try {
    const res = root && root.type !== 'root' ? s.$(root as never).find(sel) : s.$(sel)
    return res.toArray() as unknown as RawNode[]
  } catch {
    return []
  }
}

function selectorFirst(s: ReplSession, root: RawNode | null, selector: string): RawNode | null {
  const all = selectorAll(s, root, selector)
  return all[0] ?? null
}

function rawMatches(s: ReplSession, raw: RawNode, selector: string): boolean {
  try {
    return s.$(raw as never).is(String(selector || ''))
  } catch {
    return false
  }
}

function getListeners(s: ReplSession, target: object): Map<string, Set<Listener>> {
  let m = s.listeners.get(target)
  if (!m) {
    m = new Map()
    s.listeners.set(target, m)
  }
  return m
}

function addListener(
  s: ReplSession,
  target: object,
  type: string,
  fn: unknown,
  opts?: unknown,
): void {
  if (!fn || (typeof fn !== 'function' && typeof fn !== 'object')) return
  const m = getListeners(s, target)
  const set = m.get(type) ?? new Set<Listener>()
  const once = !!(opts && typeof opts === 'object' && (opts as { once?: boolean }).once)
  for (const item of set) if (item.fn === fn) return
  set.add({ fn, once })
  m.set(type, set)
}

function removeListener(s: ReplSession, target: object, type: string, fn: unknown): void {
  const m = s.listeners.get(target)
  const set = m?.get(type)
  if (!set) return
  for (const item of [...set]) if (item.fn === fn) set.delete(item)
}

function makeEvent(
  _s: ReplSession,
  type: string,
  init?: Record<string, unknown>,
): Record<string, unknown> {
  const ev: Record<string, unknown> = {
    type,
    bubbles: init?.bubbles !== undefined ? !!init.bubbles : true,
    cancelable: init?.cancelable !== undefined ? !!init.cancelable : true,
    defaultPrevented: false,
    target: null,
    currentTarget: null,
    detail: init?.detail,
    key: init?.key ?? '',
    code: init?.code ?? '',
    data: init?.data,
    inputType: init?.inputType,
    relatedTarget: init?.relatedTarget ?? null,
    _stopped: false,
    preventDefault() {
      if (ev.cancelable) ev.defaultPrevented = true
    },
    stopPropagation() {
      ev._stopped = true
    },
    stopImmediatePropagation() {
      ev._stopped = true
    },
    composedPath() {
      return []
    },
  }
  return ev
}

function callHandler(
  s: ReplSession,
  raw: RawNode,
  wrapper: unknown,
  type: string,
  event: Record<string, unknown>,
): boolean {
  let handled = false
  const props = s.handlerProps.get(raw)
  const fn = props?.get(type)
  if (typeof fn === 'function') {
    handled = true
    try {
      ;(fn as (...a: unknown[]) => unknown).call(wrapper, event)
    } catch (e) {
      s.errors.push(`event ${type}: ${e instanceof Error ? e.message : String(e)}`)
    }
  } else if (
    fn &&
    typeof fn === 'object' &&
    typeof (fn as { handleEvent?: unknown }).handleEvent === 'function'
  ) {
    handled = true
    try {
      ;(fn as { handleEvent: (...a: unknown[]) => unknown }).handleEvent.call(fn, event)
    } catch (e) {
      s.errors.push(`event ${type}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  const attrFn = rawAttribs(raw)['on' + type]
  if (typeof attrFn === 'string' && attrFn.trim()) {
    handled = true
    try {
      const compiled = new vm.Script(`(function(event){${attrFn}\n})`, {
        filename: 'inline-handler.js',
      }).runInContext(s.context, { timeout: REPL_EVAL_TIMEOUT_MS })
      if (typeof compiled === 'function') compiled.call(wrapper, event)
    } catch (e) {
      s.errors.push(`inline on${type}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return handled
}

function invokePath(
  s: ReplSession,
  targetRaw: RawNode | null,
  targetObj: object,
  wrapper: unknown,
  type: string,
  event: Record<string, unknown>,
): boolean {
  const chain: Array<{ raw: RawNode | null; obj: object; wrap: unknown }> = []
  if (targetRaw) {
    let cur: RawNode | null = targetRaw
    while (cur) {
      chain.push({ raw: cur, obj: cur, wrap: wrapRaw(s, cur) })
      cur = cur.parent ?? null
    }
  } else {
    chain.push({ raw: null, obj: targetObj, wrap: wrapper })
  }
  chain.push({ raw: null, obj: s.docTarget, wrap: s.document })
  chain.push({ raw: null, obj: s.windowTarget, wrap: s.globalHost })
  let lastHandled = false
  for (const node of chain) {
    if (event._stopped) break
    event.currentTarget = node.wrap
    const set = getListeners(s, node.obj).get(type)
    if (set) {
      for (const item of [...set]) {
        try {
          if (typeof item.fn === 'function') {
            ;(item.fn as (...a: unknown[]) => unknown).call(node.wrap, event)
          } else if (
            item.fn &&
            typeof item.fn === 'object' &&
            typeof (item.fn as { handleEvent?: unknown }).handleEvent === 'function'
          ) {
            ;(item.fn as { handleEvent: (...a: unknown[]) => unknown }).handleEvent.call(
              item.fn,
              event,
            )
          }
          lastHandled = true
        } catch (e) {
          s.errors.push(`listener ${type}: ${e instanceof Error ? e.message : String(e)}`)
        }
        if (item.once) set.delete(item)
      }
    }
    if (node.raw && callHandler(s, node.raw, node.wrap, type, event)) lastHandled = true
    if (!targetRaw && node.obj === s.windowTarget) {
      const onload = s.globalHost['on' + type]
      if (typeof onload === 'function') {
        lastHandled = true
        try {
          ;(onload as (...a: unknown[]) => unknown).call(s.globalHost, event)
        } catch (e) {
          s.errors.push(`window on${type}: ${e instanceof Error ? e.message : String(e)}`)
        }
      }
    }
    if (event.bubbles === false) break
  }
  return lastHandled
}

function dispatchElementEvent(
  s: ReplSession,
  raw: RawNode,
  type: string,
  init?: Record<string, unknown>,
): Record<string, unknown> {
  const event = makeEvent(s, type, init)
  const wrapper = wrapRaw(s, raw)
  event.target = wrapper
  const prevEvent = s.sandbox.event
  s.sandbox.event = event
  try {
    invokePath(s, raw, raw, wrapper, type, event)
  } finally {
    s.sandbox.event = prevEvent
  }
  return event
}

function dispatchDocEvent(
  s: ReplSession,
  type: string,
  init?: Record<string, unknown>,
): Record<string, unknown> {
  const event = makeEvent(s, type, init)
  event.target = s.document
  const prevEvent = s.sandbox.event
  s.sandbox.event = event
  try {
    invokePath(s, null, s.docTarget, s.document, type, event)
  } finally {
    s.sandbox.event = prevEvent
  }
  return event
}

function dispatchWindowEvent(
  s: ReplSession,
  type: string,
  init?: Record<string, unknown>,
): Record<string, unknown> {
  const event = makeEvent(s, type, init)
  event.target = s.globalHost
  event.currentTarget = s.globalHost
  const prevEvent = s.sandbox.event
  s.sandbox.event = event
  try {
    const set = getListeners(s, s.windowTarget).get(type)
    if (set) {
      for (const item of [...set]) {
        try {
          if (typeof item.fn === 'function') {
            ;(item.fn as (...a: unknown[]) => unknown).call(s.globalHost, event)
          } else if (
            item.fn &&
            typeof item.fn === 'object' &&
            typeof (item.fn as { handleEvent?: unknown }).handleEvent === 'function'
          ) {
            ;(item.fn as { handleEvent: (...a: unknown[]) => unknown }).handleEvent.call(
              item.fn,
              event,
            )
          }
        } catch (e) {
          s.errors.push(`window ${type}: ${e instanceof Error ? e.message : String(e)}`)
        }
        if (item.once) set.delete(item)
      }
    }
    const on = s.globalHost['on' + type]
    if (typeof on === 'function') {
      try {
        ;(on as (...a: unknown[]) => unknown).call(s.globalHost, event)
      } catch (e) {
        s.errors.push(`window on${type}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
  } finally {
    s.sandbox.event = prevEvent
  }
  return event
}

function makeClassList(_s: ReplSession, raw: RawNode): unknown {
  const list = (): string[] =>
    String(rawAttribs(raw).class ?? '')
      .split(/\s+/)
      .filter(Boolean)
  const write = (items: string[]): void => {
    rawAttribs(raw).class = items.join(' ')
  }
  const api: Record<string, unknown> = {
    add(...names: unknown[]) {
      const items = list()
      for (const n of names) {
        const name = String(n).trim()
        if (name && !items.includes(name)) items.push(name)
      }
      write(items)
    },
    remove(...names: unknown[]) {
      const drop = new Set(names.map((n) => String(n)))
      write(list().filter((x) => !drop.has(x)))
    },
    contains(name: unknown) {
      return list().includes(String(name))
    },
    toggle(name: unknown, force?: unknown) {
      const n = String(name)
      const has = list().includes(n)
      const want = force === undefined ? !has : !!force
      if (want && !has) (api.add as (name: string) => void)(n)
      else if (!want && has) (api.remove as (name: string) => void)(n)
      return want
    },
    replace(oldName: unknown, newName: unknown) {
      const items = list()
      const i = items.indexOf(String(oldName))
      if (i < 0) return false
      items[i] = String(newName)
      write(items)
      return true
    },
    item(i: unknown) {
      return list()[Number(i)] ?? null
    },
    toString() {
      return rawAttribs(raw).class ?? ''
    },
    get length() {
      return list().length
    },
    get value() {
      return rawAttribs(raw).class ?? ''
    },
    set value(v: unknown) {
      write(
        String(v ?? '')
          .split(/\s+/)
          .filter(Boolean),
      )
    },
  }
  return new Proxy(api, {
    get(target, prop, receiver) {
      if (prop in target) return Reflect.get(target, prop, receiver)
      if (typeof prop === 'string' && /^\d+$/.test(prop)) return list()[Number(prop)]
      return undefined
    },
  })
}

function makeStyle(_s: ReplSession, raw: RawNode): unknown {
  const parse = (): Map<string, string> => {
    const out = new Map<string, string>()
    for (const part of String(rawAttribs(raw).style ?? '').split(';')) {
      const i = part.indexOf(':')
      if (i < 0) continue
      const k = part.slice(0, i).trim().toLowerCase()
      const v = part.slice(i + 1).trim()
      if (k) out.set(k, v)
    }
    return out
  }
  const write = (map: Map<string, string>): void => {
    rawAttribs(raw).style = [...map.entries()].map(([k, v]) => `${k}: ${v}`).join('; ')
  }
  const api: Record<string, unknown> = {
    setProperty(name: unknown, value: unknown) {
      const map = parse()
      map.set(kebab(String(name)), String(value))
      write(map)
    },
    getPropertyValue(name: unknown) {
      return parse().get(kebab(String(name))) ?? ''
    },
    removeProperty(name: unknown) {
      const map = parse()
      const k = kebab(String(name))
      const prev = map.get(k) ?? ''
      map.delete(k)
      write(map)
      return prev
    },
    get cssText() {
      return rawAttribs(raw).style ?? ''
    },
    set cssText(v: unknown) {
      rawAttribs(raw).style = String(v ?? '')
    },
  }
  return new Proxy(api, {
    get(target, prop, receiver) {
      if (prop in target) return Reflect.get(target, prop, receiver)
      if (typeof prop === 'string') return parse().get(kebab(prop)) ?? ''
      return undefined
    },
    set(target, prop, value) {
      if (typeof prop === 'string' && !(prop in target)) {
        const map = parse()
        const k = kebab(prop)
        if (value === null || value === undefined || value === '') map.delete(k)
        else map.set(k, String(value))
        write(map)
        return true
      }
      return Reflect.set(target, prop, value)
    },
  })
}

function makeDataset(s: ReplSession, raw: RawNode): unknown {
  void s
  const api = {} as Record<string, unknown>
  return new Proxy(api, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined
      return rawAttribs(raw)['data-' + kebab(prop)]
    },
    set(_target, prop, value) {
      if (typeof prop !== 'string') return false
      const k = 'data-' + kebab(prop)
      if (value === undefined || value === null) delete rawAttribs(raw)[k]
      else rawAttribs(raw)[k] = String(value)
      return true
    },
    deleteProperty(_target, prop) {
      if (typeof prop === 'string') delete rawAttribs(raw)['data-' + kebab(prop)]
      return true
    },
    has(_target, prop) {
      return typeof prop === 'string' && 'data-' + kebab(prop) in rawAttribs(raw)
    },
    ownKeys() {
      return Object.keys(rawAttribs(raw))
        .filter((k) => k.startsWith('data-'))
        .map((k) => camel(k.slice(5)))
    },
    getOwnPropertyDescriptor(_target, prop) {
      if (typeof prop === 'string') {
        const v = rawAttribs(raw)['data-' + kebab(prop)]
        if (v !== undefined) return { configurable: true, enumerable: true, value: v }
      }
      return undefined
    },
  })
}

class ReplElement {
  _s: ReplSession
  _raw: RawNode

  constructor(s: ReplSession, raw: RawNode) {
    this._s = s
    this._raw = raw
  }

  get nodeType(): number {
    if (this._raw.type === 'text') return 3
    if (this._raw.type === 'comment') return 8
    if (this._raw.type === 'root') return 9
    return 1
  }

  get nodeName(): string {
    if (this._raw.type === 'text') return '#text'
    if (this._raw.type === 'comment') return '#comment'
    return rawName(this._raw).toUpperCase() || '#document'
  }

  get tagName(): string {
    return rawName(this._raw).toUpperCase()
  }

  get localName(): string {
    return rawName(this._raw)
  }

  get id(): string {
    return rawAttribs(this._raw).id ?? ''
  }

  set id(v: unknown) {
    rawAttribs(this._raw).id = String(v ?? '')
  }

  get className(): string {
    return rawAttribs(this._raw).class ?? ''
  }

  set className(v: unknown) {
    rawAttribs(this._raw).class = String(v ?? '')
  }

  get title(): string {
    return rawAttribs(this._raw).title ?? ''
  }

  set title(v: unknown) {
    rawAttribs(this._raw).title = String(v ?? '')
  }

  get textContent(): string {
    return rawText(this._raw)
  }

  set textContent(v: unknown) {
    setRawChildren(this._raw, [{ type: 'text', data: String(v ?? ''), parent: this._raw }])
  }

  get innerText(): string {
    return this.textContent
  }

  set innerText(v: unknown) {
    this.textContent = v as string
  }

  get innerHTML(): string {
    return rawChildren(this._raw)
      .map((c) => serializeNode(c))
      .join('')
  }

  set innerHTML(v: unknown) {
    const kids = parseFragment(this._s.$, String(v ?? ''))
    for (const k of kids) k.parent = this._raw
    setRawChildren(this._raw, kids)
  }

  get outerHTML(): string {
    return serializeNode(this._raw)
  }

  set outerHTML(v: unknown) {
    const parent = this._raw.parent
    if (!parent) return
    const kids = parseFragment(this._s.$, String(v ?? ''))
    const list = rawChildren(parent)
    const idx = list.indexOf(this._raw)
    if (idx < 0) return
    for (const k of kids) k.parent = parent
    list.splice(idx, 1, ...kids)
    this._raw.parent = null
  }

  get value(): string {
    return elValueGet(this._s, this._raw)
  }

  set value(v: unknown) {
    elValueSet(this._s, this._raw, String(v ?? ''))
  }

  get checked(): boolean {
    const v = this._s.values.get(this._raw)
    if (v?.checked !== undefined) return v.checked
    return 'checked' in rawAttribs(this._raw)
  }

  set checked(v: unknown) {
    const cur = this._s.values.get(this._raw) ?? {}
    cur.checked = !!v
    this._s.values.set(this._raw, cur)
    if (cur.checked) rawAttribs(this._raw).checked = ''
    else delete rawAttribs(this._raw).checked
  }

  get disabled(): boolean {
    return 'disabled' in rawAttribs(this._raw)
  }

  set disabled(v: unknown) {
    if (v) rawAttribs(this._raw).disabled = ''
    else delete rawAttribs(this._raw).disabled
  }

  get hidden(): boolean {
    return 'hidden' in rawAttribs(this._raw)
  }

  set hidden(v: unknown) {
    if (v) rawAttribs(this._raw).hidden = ''
    else delete rawAttribs(this._raw).hidden
  }

  get type(): string {
    return rawAttribs(this._raw).type ?? (rawName(this._raw) === 'input' ? 'text' : '')
  }

  set type(v: unknown) {
    rawAttribs(this._raw).type = String(v ?? '')
  }

  get name(): string {
    return rawAttribs(this._raw).name ?? ''
  }

  set name(v: unknown) {
    rawAttribs(this._raw).name = String(v ?? '')
  }

  get href(): string {
    return rawAttribs(this._raw).href ?? ''
  }

  set href(v: unknown) {
    rawAttribs(this._raw).href = String(v ?? '')
  }

  get src(): string {
    return rawAttribs(this._raw).src ?? ''
  }

  set src(v: unknown) {
    rawAttribs(this._raw).src = String(v ?? '')
  }

  get placeholder(): string {
    return rawAttribs(this._raw).placeholder ?? ''
  }

  set placeholder(v: unknown) {
    rawAttribs(this._raw).placeholder = String(v ?? '')
  }

  get style(): unknown {
    const s = this._s
    let st = s.styleCache.get(this._raw)
    if (!st) {
      st = makeStyle(s, this._raw)
      s.styleCache.set(this._raw, st)
    }
    return st
  }

  set style(v: unknown) {
    rawAttribs(this._raw).style = typeof v === 'string' ? v : String(v ?? '')
  }

  get dataset(): unknown {
    const s = this._s
    let ds = s.datasetCache.get(this._raw)
    if (!ds) {
      ds = makeDataset(s, this._raw)
      s.datasetCache.set(this._raw, ds)
    }
    return ds
  }

  get classList(): unknown {
    const s = this._s
    let cl = s.classCache.get(this._raw)
    if (!cl) {
      cl = makeClassList(s, this._raw)
      s.classCache.set(this._raw, cl)
    }
    return cl
  }

  get parentNode(): ReplElement | null {
    return this._raw.parent ? wrapRaw(this._s, this._raw.parent) : null
  }

  get parentElement(): ReplElement | null {
    const p = this._raw.parent
    return p && isElementRaw(p) ? wrapRaw(this._s, p) : null
  }

  get childNodes(): ReplElement[] {
    return rawChildren(this._raw).map((c) => wrapRaw(this._s, c))
  }

  get children(): ReplElement[] {
    return rawChildren(this._raw)
      .filter((c) => isElementRaw(c))
      .map((c) => wrapRaw(this._s, c))
  }

  get firstChild(): ReplElement | null {
    const c = rawChildren(this._raw)[0]
    return c ? wrapRaw(this._s, c) : null
  }

  get lastChild(): ReplElement | null {
    const list = rawChildren(this._raw)
    const c = list[list.length - 1]
    return c ? wrapRaw(this._s, c) : null
  }

  get firstElementChild(): ReplElement | null {
    return this.children[0] ?? null
  }

  get lastElementChild(): ReplElement | null {
    const list = this.children
    return list[list.length - 1] ?? null
  }

  get nextSibling(): ReplElement | null {
    const p = this._raw.parent
    if (!p) return null
    const list = rawChildren(p)
    const i = list.indexOf(this._raw)
    return i >= 0 && list[i + 1] ? wrapRaw(this._s, list[i + 1]!) : null
  }

  get previousSibling(): ReplElement | null {
    const p = this._raw.parent
    if (!p) return null
    const list = rawChildren(p)
    const i = list.indexOf(this._raw)
    return i > 0 && list[i - 1] ? wrapRaw(this._s, list[i - 1]!) : null
  }

  get nextElementSibling(): ReplElement | null {
    let cur = this.nextSibling
    while (cur && cur.nodeType !== 1) cur = cur.nextSibling
    return cur
  }

  get previousElementSibling(): ReplElement | null {
    let cur = this.previousSibling
    while (cur && cur.nodeType !== 1) cur = cur.previousSibling
    return cur
  }

  get text(): string {
    return this.textContent
  }

  set text(v: unknown) {
    this.textContent = v as string
  }

  get contentEditable(): string {
    return rawAttribs(this._raw).contenteditable ?? 'inherit'
  }

  set contentEditable(v: unknown) {
    rawAttribs(this._raw).contenteditable = String(v ?? '')
  }

  get isContentEditable(): boolean {
    const ce = this.contentEditable
    return ce === '' || ce === 'true' || ce === 'plaintext-only'
  }

  get attributes(): Array<{ name: string; value: string }> {
    return Object.entries(rawAttribs(this._raw)).map(([name, value]) => ({
      name,
      value: String(value),
    }))
  }

  get offsetWidth(): number {
    return parseFloat(rawAttribs(this._raw).style?.match(/width\s*:\s*([\d.]+)px/)?.[1] ?? '') || 0
  }

  get offsetHeight(): number {
    return parseFloat(rawAttribs(this._raw).style?.match(/height\s*:\s*([\d.]+)px/)?.[1] ?? '') || 0
  }

  get clientWidth(): number {
    return this.offsetWidth
  }

  get clientHeight(): number {
    return this.offsetHeight
  }

  get scrollTop(): number {
    return 0
  }

  set scrollTop(_v: unknown) {}

  get scrollLeft(): number {
    return 0
  }

  set scrollLeft(_v: unknown) {}

  get scrollHeight(): number {
    return this.offsetHeight
  }

  get scrollWidth(): number {
    return this.offsetWidth
  }

  getAttribute(name: string): string | null {
    const key = String(name)
    const a = rawAttribs(this._raw)
    return Object.prototype.hasOwnProperty.call(a, key) ? String(a[key]) : null
  }

  setAttribute(name: string, value: unknown): void {
    rawAttribs(this._raw)[String(name)] = String(value)
  }

  removeAttribute(name: string): void {
    delete rawAttribs(this._raw)[String(name)]
  }

  hasAttribute(name: string): boolean {
    return Object.prototype.hasOwnProperty.call(rawAttribs(this._raw), String(name))
  }

  toggleAttribute(name: string, force?: boolean): boolean {
    const has = this.hasAttribute(name)
    const want = force === undefined ? !has : !!force
    if (want) this.setAttribute(name, '')
    else this.removeAttribute(name)
    return want
  }

  getAttributeNames(): string[] {
    return Object.keys(rawAttribs(this._raw))
  }

  addEventListener(type: string, fn: unknown, opts?: unknown): void {
    addListener(this._s, this._raw, String(type), fn, opts)
  }

  removeEventListener(type: string, fn: unknown): void {
    removeListener(this._s, this._raw, String(type), fn)
  }

  dispatchEvent(event: Record<string, unknown>): boolean {
    const ev = event && typeof event === 'object' ? event : makeEvent(this._s, 'event')
    const type = String((ev as { type?: unknown }).type ?? '')
    ;(ev as Record<string, unknown>).target = this
    invokePath(this._s, this._raw, this._raw, this, type, ev as Record<string, unknown>)
    return !(ev as { defaultPrevented?: boolean }).defaultPrevented
  }

  click(): void {
    const s = this._s
    const tag = rawName(this._raw)
    const type = String(rawAttribs(this._raw).type ?? '').toLowerCase()
    if (tag === 'input' && type === 'checkbox') {
      this.checked = !this.checked
    } else if (tag === 'input' && type === 'radio') {
      this.checked = true
      if (this.name) {
        for (const other of selectorAll(
          s,
          null,
          `input[type="radio"][name="${this.name.replace(/"/g, '\\"')}"]`,
        )) {
          if (other !== this._raw) {
            const cur = s.values.get(other) ?? {}
            cur.checked = false
            s.values.set(other, cur)
            delete rawAttribs(other).checked
          }
        }
      }
    }
    const ev = dispatchElementEvent(s, this._raw, 'click', { bubbles: true, cancelable: true })
    if (tag === 'button' || (tag === 'input' && (type === 'submit' || type === 'button'))) {
      const form = this.closest('form')
      if (form && !ev.defaultPrevented) {
        dispatchElementEvent(s, form._raw, 'submit', { bubbles: true, cancelable: true })
      }
    }
    if (tag === 'a' && !ev.defaultPrevented) {
      const href = this.getAttribute('href')
      if (href && href.startsWith('#')) {
        const el = s.document.getElementById(href.slice(1))
        if (el) el.focus()
      }
    }
  }

  focus(): void {
    this._s.activeElement = this
    dispatchElementEvent(this._s, this._raw, 'focus', { bubbles: false })
    dispatchElementEvent(this._s, this._raw, 'focusin', { bubbles: true })
  }

  blur(): void {
    if (this._s.activeElement === this) this._s.activeElement = null
    dispatchElementEvent(this._s, this._raw, 'blur', { bubbles: false })
    dispatchElementEvent(this._s, this._raw, 'focusout', { bubbles: true })
  }

  select(): void {}
  scrollIntoView(): void {}

  querySelector(selector: string): ReplElement | null {
    const raw = selectorFirst(this._s, this._raw, String(selector))
    return raw ? wrapRaw(this._s, raw) : null
  }

  querySelectorAll(selector: string): ReplElement[] {
    return selectorAll(this._s, this._raw, String(selector)).map((r) => wrapRaw(this._s, r))
  }

  getElementsByTagName(tag: string): ReplElement[] {
    return findElementsByTag(this._s, this._raw, String(tag)).map((r) => wrapRaw(this._s, r))
  }

  getElementsByClassName(name: string): ReplElement[] {
    const cls = String(name || '').trim()
    if (!cls) return []
    return selectorAll(this._s, this._raw, '.' + cls.split(/\s+/).join('.')).map((r) =>
      wrapRaw(this._s, r),
    )
  }

  matches(selector: string): boolean {
    return rawMatches(this._s, this._raw, String(selector))
  }

  closest(selector: string): ReplElement | null {
    let cur: RawNode | null = this._raw
    while (cur) {
      if (isElementRaw(cur) && rawMatches(this._s, cur, String(selector))) {
        return wrapRaw(this._s, cur)
      }
      cur = cur.parent ?? null
    }
    return null
  }

  appendChild(child: unknown): ReplElement {
    const c = unwrapNode(child)
    if (!c) return this as unknown as ReplElement
    if (c.type === 'root') {
      for (const k of [...rawChildren(c)]) moveInto(this._raw, k)
      return this as unknown as ReplElement
    }
    moveInto(this._raw, c)
    return wrapRaw(this._s, c)
  }

  insertBefore(child: unknown, before: unknown): ReplElement {
    const c = unwrapNode(child)
    const b = unwrapNode(before)
    if (!c) return wrapRaw(this._s, before as RawNode)
    if (!b) return this.appendChild(child)
    detachRaw(c)
    const list = rawChildren(this._raw)
    const idx = list.indexOf(b)
    if (idx < 0) return this.appendChild(child)
    c.parent = this._raw
    list.splice(idx, 0, c)
    return wrapRaw(this._s, c)
  }

  removeChild(child: unknown): ReplElement {
    const c = unwrapNode(child)
    if (c) detachRaw(c)
    return wrapRaw(this._s, c ?? {})
  }

  replaceChild(next: unknown, prev: unknown): ReplElement {
    const n = unwrapNode(next)
    const p = unwrapNode(prev)
    if (!n || !p || !p.parent) return this
    const list = rawChildren(p.parent)
    const idx = list.indexOf(p)
    if (idx < 0) return this
    detachRaw(n)
    n.parent = p.parent
    list.splice(idx, 1, n)
    p.parent = null
    return this
  }

  append(...nodes: unknown[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.appendChild(wrapRaw(this._s, { type: 'text', data: n }))
      } else this.appendChild(n)
    }
  }

  prepend(...nodes: unknown[]): void {
    const first = rawChildren(this._raw)[0] ?? null
    for (const n of nodes) {
      const c = typeof n === 'string' ? { type: 'text', data: n } : unwrapNode(n)
      if (!c) continue
      if (first) this.insertBefore(wrapRaw(this._s, c), wrapRaw(this._s, first))
      else moveInto(this._raw, c)
    }
  }

  replaceChildren(...nodes: unknown[]): void {
    for (const c of [...rawChildren(this._raw)]) c.parent = null
    setRawChildren(this._raw, [])
    this.append(...nodes)
  }

  remove(): void {
    detachRaw(this._raw)
  }

  insertAdjacentHTML(position: string, html: string): void {
    const kids = parseFragment(this._s.$, String(html ?? ''))
    const pos = String(position).toLowerCase()
    if (pos === 'beforeend') {
      for (const k of kids) moveInto(this._raw, k)
    } else if (pos === 'afterbegin') {
      for (let i = kids.length - 1; i >= 0; i--) {
        const k = kids[i]!
        k.parent = this._raw
        rawChildren(this._raw).unshift(k)
      }
    } else if (pos === 'beforebegin' || pos === 'afterend') {
      const parent = this._raw.parent
      if (!parent) return
      const list = rawChildren(parent)
      const idx = list.indexOf(this._raw)
      if (idx < 0) return
      const at = pos === 'beforebegin' ? idx : idx + 1
      for (const k of kids) k.parent = parent
      list.splice(at, 0, ...kids)
    }
  }

  cloneNode(deep = false): ReplElement {
    const clone = (raw: RawNode): RawNode => {
      const out: RawNode = { ...raw, attribs: { ...rawAttribs(raw) }, parent: null }
      if (deep) {
        out.children = rawChildren(raw).map((c) => {
          const cc = clone(c)
          cc.parent = out
          return cc
        })
      } else out.children = []
      return out
    }
    return wrapRaw(this._s, clone(this._raw))
  }

  getBoundingClientRect(): Record<string, number> {
    const width = this.offsetWidth
    const height = this.offsetHeight
    return { x: 0, y: 0, width, height, top: 0, left: 0, right: width, bottom: height }
  }

  getClientRects(): Array<Record<string, number>> {
    return [this.getBoundingClientRect()]
  }

  getContext(kind: string): unknown {
    if (rawName(this._raw) !== 'canvas') return null
    if (String(kind).startsWith('2d')) return makeCanvasStub()
    return null
  }

  toDataURL(): string {
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
  }

  toBlob(cb: unknown): void {
    if (typeof cb === 'function') {
      const data = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'base64',
      )
      ;(cb as (b: Blob) => void)(new Blob([data], { type: 'image/png' }))
    }
  }

  get offsetLeft(): number {
    return 0
  }

  get offsetTop(): number {
    return 0
  }

  get ownershipDocument(): unknown {
    return this._s.document
  }

  get ownerDocument(): unknown {
    return this._s.document
  }
}

function unwrapNode(v: unknown): RawNode | null {
  if (!v) return null
  if (v instanceof ReplElement) return v._raw
  if (typeof v === 'object' && 'raw' in (v as RawLookup)) {
    const raw = (v as RawLookup).raw
    return raw && typeof raw === 'object' ? raw : null
  }
  if (typeof v === 'object' && typeof (v as { _raw?: unknown })._raw === 'object') {
    return (v as { _raw: RawNode })._raw
  }
  return null
}

const elementProxyHandler: ProxyHandler<ReplElement> = {
  get(target, prop, receiver) {
    if (prop in target) return Reflect.get(target, prop, receiver)
    if (typeof prop === 'string') {
      if (prop.startsWith('on') && prop.length > 2) {
        const type = prop.slice(2).toLowerCase()
        const custom = target._s.handlerProps.get(target._raw)?.get(type)
        if (custom !== undefined) return custom
        return rawAttribs(target._raw)[prop] ?? null
      }
      const attr = kebab(prop)
      const a = rawAttribs(target._raw)
      if (Object.prototype.hasOwnProperty.call(a, attr)) return a[attr]
      const lower = prop.toLowerCase()
      if (Object.prototype.hasOwnProperty.call(a, lower)) return a[lower]
    }
    return undefined
  },
  set(target, prop, value, receiver) {
    if (prop in target) return Reflect.set(target, prop, value, receiver)
    if (typeof prop === 'string') {
      if (prop.startsWith('on') && prop.length > 2) {
        const type = prop.slice(2).toLowerCase()
        let m = target._s.handlerProps.get(target._raw)
        if (!m) {
          m = new Map()
          target._s.handlerProps.set(target._raw, m)
        }
        if (value === null || value === undefined) m.delete(type)
        else m.set(type, value)
        return true
      }
      const attr = kebab(prop)
      if (value === null || value === undefined || value === false)
        delete rawAttribs(target._raw)[attr]
      else if (value === true) rawAttribs(target._raw)[attr] = ''
      else rawAttribs(target._raw)[attr] = String(value)
      return true
    }
    return true
  },
  has(target, prop) {
    if (prop in target) return true
    if (typeof prop === 'string') return kebab(prop) in rawAttribs(target._raw)
    return false
  },
}

function wrapRaw(s: ReplSession, raw: RawNode): ReplElement {
  let w = s.elCache.get(raw)
  if (!w) {
    const target = new ReplElement(s, raw)
    w = new Proxy(target, elementProxyHandler)
    s.elCache.set(raw, w)
  }
  return w
}

function wrapMany(s: ReplSession, raws: RawNode[]): ReplElement[] {
  const arr = raws.map((r) => wrapRaw(s, r)) as ReplElement[] & {
    item?: (i: number) => ReplElement | null
  }
  arr.item = (i: number) => arr[i] ?? null
  return arr
}

class ReplDocument {
  _s: ReplSession

  constructor(s: ReplSession) {
    this._s = s
  }

  get nodeType(): number {
    return 9
  }

  get nodeName(): string {
    return '#document'
  }

  get documentElement(): ReplElement {
    const html = findElementsByTag(this._s, this._s.rawRoot, 'html')[0]
    return wrapRaw(this._s, html ?? this._s.rawRoot)
  }

  get head(): ReplElement | null {
    return this._s.headRaw ? wrapRaw(this._s, this._s.headRaw) : null
  }

  get body(): ReplElement | null {
    return this._s.bodyRaw ? wrapRaw(this._s, this._s.bodyRaw) : null
  }

  get title(): string {
    const t = findElementsByTag(this._s, this._s.headRaw, 'title')[0]
    return t ? normalizeText(rawText(t)) : ''
  }

  set title(v: unknown) {
    let t = findElementsByTag(this._s, this._s.headRaw, 'title')[0]
    if (!t) {
      t = { type: 'tag', name: 'title', attribs: {}, children: [], parent: this._s.headRaw }
      moveInto(this._s.headRaw, t)
    }
    setRawChildren(t, [{ type: 'text', data: String(v ?? ''), parent: t }])
  }

  get readyState(): string {
    return this._s.readyState
  }

  get URL(): string {
    return this._s.url
  }

  get documentURI(): string {
    return this._s.url
  }

  get baseURI(): string {
    return this._s.url
  }

  get location(): unknown {
    return this._s.sandbox.location
  }

  get defaultView(): unknown {
    return this._s.globalHost
  }

  get currentScript(): null {
    return null
  }

  get cookie(): string {
    return this._s.cookie
  }

  set cookie(v: unknown) {
    const part = String(v ?? '').split(';')[0] ?? ''
    if (!part) return
    const eq = part.indexOf('=')
    const key = eq >= 0 ? part.slice(0, eq).trim() : part.trim()
    const value = eq >= 0 ? part.slice(eq + 1).trim() : ''
    const pairs = this._s.cookie
      ? this._s.cookie
          .split(';')
          .map((x) => x.trim())
          .filter(Boolean)
      : []
    const next = pairs.filter((p) => (p.split('=')[0] ?? '') !== key)
    if (value) next.push(`${key}=${value}`)
    this._s.cookie = next.join('; ')
  }

  get visibilityState(): string {
    return 'visible'
  }

  get hidden(): boolean {
    return false
  }

  get activeElement(): ReplElement | null {
    return this._s.activeElement ?? this.body
  }

  get forms(): ReplElement[] {
    return wrapMany(this._s, findElementsByTag(this._s, this._s.rawRoot, 'form'))
  }

  get images(): ReplElement[] {
    return wrapMany(this._s, findElementsByTag(this._s, this._s.rawRoot, 'img'))
  }

  get links(): ReplElement[] {
    return wrapMany(this._s, findElementsByTag(this._s, this._s.rawRoot, 'a'))
  }

  get scripts(): ReplElement[] {
    return wrapMany(this._s, findElementsByTag(this._s, this._s.rawRoot, 'script'))
  }

  getElementById(id: string): ReplElement | null {
    const want = String(id)
    if (!want) return null
    const walk = (n: RawNode): RawNode | null => {
      if (isElementRaw(n) && rawAttribs(n).id === want) return n
      for (const c of rawChildren(n)) {
        const hit = walk(c)
        if (hit) return hit
      }
      return null
    }
    const raw = walk(this._s.rawRoot)
    return raw ? wrapRaw(this._s, raw) : null
  }

  querySelector(selector: string): ReplElement | null {
    const raw = selectorFirst(this._s, null, String(selector))
    return raw ? wrapRaw(this._s, raw) : null
  }

  querySelectorAll(selector: string): ReplElement[] {
    return wrapMany(this._s, selectorAll(this._s, null, String(selector)))
  }

  getElementsByTagName(tag: string): ReplElement[] {
    const t = String(tag).toLowerCase()
    if (t === '*') {
      const out: RawNode[] = []
      const walk = (n: RawNode): void => {
        if (isElementRaw(n) && n !== this._s.rawRoot) out.push(n)
        for (const c of rawChildren(n)) walk(c)
      }
      walk(this._s.rawRoot)
      return wrapMany(this._s, out)
    }
    return wrapMany(this._s, findElementsByTag(this._s, this._s.rawRoot, t))
  }

  getElementsByClassName(name: string): ReplElement[] {
    const cls = String(name || '').trim()
    if (!cls) return []
    return this.querySelectorAll('.' + cls.split(/\s+/).join('.'))
  }

  getElementsByName(name: string): ReplElement[] {
    const want = String(name)
    const out: RawNode[] = []
    const walk = (n: RawNode): void => {
      if (isElementRaw(n) && rawAttribs(n).name === want) out.push(n)
      for (const c of rawChildren(n)) walk(c)
    }
    walk(this._s.rawRoot)
    return wrapMany(this._s, out)
  }

  createElement(tag: string): ReplElement {
    const t = String(tag || 'div').toLowerCase()
    return wrapRaw(this._s, { type: 'tag', name: t, attribs: {}, children: [], parent: null })
  }

  createElementNS(_ns: string, tag: string): ReplElement {
    return this.createElement(tag)
  }

  createTextNode(text: string): ReplElement {
    return wrapRaw(this._s, { type: 'text', data: String(text ?? ''), parent: null })
  }

  createComment(text: string): ReplElement {
    return wrapRaw(this._s, { type: 'comment', data: String(text ?? ''), parent: null })
  }

  createDocumentFragment(): ReplElement {
    return wrapRaw(this._s, { type: 'root', children: [], parent: null })
  }

  addEventListener(type: string, fn: unknown, opts?: unknown): void {
    addListener(this._s, this._s.docTarget, String(type), fn, opts)
  }

  removeEventListener(type: string, fn: unknown): void {
    removeListener(this._s, this._s.docTarget, String(type), fn)
  }

  dispatchEvent(event: Record<string, unknown>): boolean {
    const ev = event && typeof event === 'object' ? event : makeEvent(this._s, 'event')
    ;(ev as Record<string, unknown>).target = this
    invokePath(
      this._s,
      null,
      this._s.docTarget,
      this,
      String((ev as { type?: unknown }).type ?? ''),
      ev as Record<string, unknown>,
    )
    return !(ev as { defaultPrevented?: boolean }).defaultPrevented
  }

  write(html: string): void {
    this.body?.insertAdjacentHTML('beforeend', String(html ?? ''))
  }

  writeln(html: string): void {
    this.write(String(html ?? '') + '\n')
  }

  open(): void {}
  close(): void {}

  execCommand(): boolean {
    return false
  }

  elementFromPoint(): null {
    return null
  }

  getSelection(): null {
    return null
  }

  createEvent(type: string): Record<string, unknown> {
    return makeEvent(this._s, type)
  }
}

function makeDocumentProxy(s: ReplSession): ReplDocument {
  return new Proxy(new ReplDocument(s), {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver)
      if (typeof v === 'function') return v.bind(target)
      return v
    },
  })
}

function makeConsole(s: ReplSession): Record<string, unknown> {
  const push = (level: string, args: unknown[]): void => {
    if (s.logs.length >= 100) s.logs.shift()
    try {
      const text = args
        .map((a) => {
          if (typeof a === 'string') return a
          try {
            return JSON.stringify(safeJsonValue(a))
          } catch {
            return String(a)
          }
        })
        .join(' ')
      s.logs.push(truncate(`[${level}] ${text}`, 1000))
    } catch {
      s.logs.push(`[${level}] [unprintable]`)
    }
  }
  return {
    log: (...a: unknown[]) => push('log', a),
    info: (...a: unknown[]) => push('info', a),
    warn: (...a: unknown[]) => push('warn', a),
    error: (...a: unknown[]) => push('error', a),
    debug: (...a: unknown[]) => push('debug', a),
    trace: (...a: unknown[]) => push('trace', a),
    dir: (...a: unknown[]) => push('dir', a),
    table: (...a: unknown[]) => push('table', a),
    group: (...a: unknown[]) => push('group', a),
    groupEnd: () => {},
    time: () => {},
    timeEnd: () => {},
    assert: (cond: unknown, ...a: unknown[]) => {
      if (!cond) push('assert', a)
    },
    clear: () => {
      s.logs = []
    },
  }
}

function makeDbReadOnly(s: ReplSession): Record<string, unknown> {
  const snapFromDoc = (path: string, doc: Record<string, unknown>) => {
    const id = String(doc.id ?? path.split('/').pop() ?? '')
    const data = { ...doc }
    delete data.id
    return {
      id,
      path,
      exists: true,
      data: () => JSON.parse(JSON.stringify(data)),
      metadata: { path, id },
    }
  }
  const docApi = (path: string) => ({
    path,
    async get() {
      try {
        const doc = (await artifactData(s.artifactId, 'get', { path }, process.env)) as Record<
          string,
          unknown
        >
        return snapFromDoc(path, doc)
      } catch (e) {
        if (e instanceof ArtifactError && e.code === 'not_found') {
          return {
            id: path.split('/').pop() ?? '',
            path,
            exists: false,
            data: () => null,
            metadata: { path },
          }
        }
        throw e
      }
    },
    onSnapshot(cb: (snap: unknown) => void) {
      let stopped = false
      const timer = setTimeout(() => {
        if (stopped) return
        void docApi(path)
          .get()
          .then((snap) => {
            if (!stopped && typeof cb === 'function') cb(snap)
          })
          .catch(() => {})
      }, 0)
      return () => {
        stopped = true
        clearTimeout(timer)
      }
    },
  })
  const collectionApi = (path: string, filter?: { limit?: number }) => ({
    path,
    doc(id: string) {
      return docApi(`${path}/${id}`)
    },
    async get() {
      try {
        const res = (await artifactData(s.artifactId, 'list', { path }, process.env)) as {
          documents?: Array<Record<string, unknown>>
        }
        const rows = Array.isArray(res.documents) ? res.documents : []
        const docs = rows
          .slice(0, filter?.limit && filter.limit > 0 ? filter.limit : 1000)
          .map((r) => snapFromDoc(`${path}/${String(r.id ?? '')}`, r))
        return { docs, size: docs.length, empty: docs.length === 0 }
      } catch (e) {
        if (e instanceof ArtifactError && e.code === 'no_db') {
          return { docs: [], size: 0, empty: true }
        }
        throw e
      }
    },
    limit(n: number) {
      return collectionApi(path, { limit: Number(n) || 1000 })
    },
    orderBy() {
      return collectionApi(path, filter)
    },
    where() {
      return collectionApi(path, filter)
    },
    onSnapshot(cb: (snap: unknown) => void) {
      let stopped = false
      const timer = setTimeout(() => {
        if (stopped) return
        void collectionApi(path, filter)
          .get()
          .then((snap) => {
            if (!stopped && typeof cb === 'function') cb(snap)
          })
          .catch(() => {})
      }, 0)
      return () => {
        stopped = true
        clearTimeout(timer)
      }
    },
  })
  return {
    doc: (path: string) => docApi(String(path)),
    collection: (path: string) => collectionApi(String(path)),
  }
}

function makeClaudeApi(s: ReplSession): Record<string, unknown> {
  const owner = {
    id: 'agent',
    name: 'agent',
    owner: true,
    guest: false,
    isOwner: true,
    canEdit: true,
  }
  return {
    use(name: unknown) {
      const n = String(name || '')
      if (n === 'db' || n === 'self' || n === 'artifact') {
        if (n === 'db') return s.capabilities.db ? makeDbReadOnly(s) : null
        return {
          publish: async () => {
            throw new Error('artifact_repl is read-only')
          },
          edit: async () => {
            throw new Error('artifact_repl is read-only')
          },
          metadata: async () => ({ title: s.title, id: s.artifactId, version: s.version }),
        }
      }
      if (n === 'user') {
        return {
          me: async () => owner,
          profiles: async () => ({ [owner.id]: owner }),
          search: async () => [],
        }
      }
      if (n === 'network') return { origins: async () => [] }
      if (n === 'permissions') {
        return {
          state: async () => 'granted',
          request: async () => 'granted',
          manage: async () => false,
        }
      }
      if (n === 'trace') {
        const node = {
          field: () => node,
          valueOf: () => null,
          toJSON: () => null,
          on: () => node,
          with: () => node,
        }
        return {
          show: () => node,
          from: () => node,
          writes: () => node,
          with: () => node,
          on: () => node,
          canvas: () => node,
          inspecting: () => false,
          onInspect: () => () => {},
        }
      }
      return null
    },
    hot: {
      snapshot: () => null,
      ready: () => {},
      accept: () => true,
      restart: () => {},
    },
  }
}

function makeWindowListenerApi(s: ReplSession): Record<string, unknown> {
  return {
    addEventListener(type: string, fn: unknown, opts?: unknown) {
      addListener(s, s.windowTarget, String(type), fn, opts)
    },
    removeEventListener(type: string, fn: unknown) {
      removeListener(s, s.windowTarget, String(type), fn)
    },
    dispatchEvent(event: Record<string, unknown>) {
      const ev = event && typeof event === 'object' ? event : makeEvent(s, 'event')
      ;(ev as Record<string, unknown>).target = s.globalHost
      return !dispatchWindowEvent(s, String((ev as { type?: unknown }).type ?? ''), ev)
        .defaultPrevented
    },
  }
}

function buildSandbox(s: ReplSession): Record<string, unknown> {
  const listeners = makeWindowListenerApi(s)
  const storageLocal = makeStorage(s.localStorageMap)
  const storageSession = makeStorage(s.sessionStorageMap)
  const id = s.artifactId
  const version = s.version
  const elementCtor = function Element() {} as unknown as new () => ReplElement
  const nodeCtor = function Node() {} as unknown as new () => ReplElement
  const htmlCtor = function HTMLElement() {} as unknown as new () => ReplElement
  const eventCtor = function Event(type: string, init?: Record<string, unknown>) {
    return makeEvent(s, String(type), init)
  } as unknown as new (type: string, init?: Record<string, unknown>) => Record<string, unknown>
  const customEventCtor = function CustomEvent(type: string, init?: Record<string, unknown>) {
    return makeEvent(s, String(type), init)
  } as unknown as new (type: string, init?: Record<string, unknown>) => Record<string, unknown>
  const doc = s.document
  const location = {
    href: s.url,
    origin: s.origin,
    protocol: 'http:',
    host: s.origin.replace(/^https?:\/\//, ''),
    hostname: s.origin.replace(/^https?:\/\//, '').split(':')[0],
    port: '',
    pathname: s.path,
    search: '',
    hash: '',
    reload() {},
    assign() {},
    replace() {},
    toString() {
      return s.url
    },
  }
  s.sandbox.location = location
  const localFetch = async (input: unknown, init?: Record<string, unknown>): Promise<Response> => {
    const method = String(init?.method ?? 'GET').toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') {
      return new Response(
        JSON.stringify({ error: { code: 'forbidden', message: 'artifact_repl is read-only' } }),
        {
          status: 403,
          headers: { 'content-type': 'application/json' },
        },
      )
    }
    let rawUrl = ''
    if (typeof input === 'string') rawUrl = input
    else if (input instanceof URL) rawUrl = input.href
    else if (input && typeof input === 'object' && 'url' in (input as { url?: unknown })) {
      rawUrl = String((input as { url?: unknown }).url ?? '')
    }
    let u: URL
    try {
      u = new URL(rawUrl, s.url)
    } catch {
      throw new TypeError('invalid URL')
    }
    const pageOrigin = new URL(s.origin)
    if (u.origin !== pageOrigin.origin) {
      throw new TypeError('network is off in artifact_repl')
    }
    if (
      u.pathname.startsWith(`/a/${id}/_api/`) ||
      u.pathname.startsWith(`/a/${id}@${version}/_api/`)
    ) {
      return new Response(
        JSON.stringify({
          error: { code: 'forbidden', message: 'use window.claude.use("db") for read-only data' },
        }),
        {
          status: 403,
          headers: { 'content-type': 'application/json' },
        },
      )
    }
    const rel = resolveArtifactPath('index.html', u.pathname + u.search)
    if (!rel) return new Response('not found', { status: 404 })
    try {
      const file = await readArtifact(id, { path: rel, version })
      const buf = Buffer.from(file.fileBase64 ?? '', 'base64')
      const ct = contentTypeFor(rel)
      const textish = /^(text\/|application\/(json|javascript|xml|svg\+xml))/.test(ct)
      return new Response(textish ? buf.toString('utf8') : buf, {
        status: 200,
        headers: { 'content-type': ct },
      })
    } catch {
      return new Response('not found', { status: 404 })
    }
  }
  const fakeConsole = makeConsole(s)
  const sandbox: Record<string, unknown> = {
    document: doc,
    console: fakeConsole,
    location,
    navigator: {
      userAgent: 'Mozilla/5.0 (compatible; MagpieArtifactRepl/1.0; DOM sandbox)',
      language: 'en-US',
      languages: ['en-US'],
      platform: 'MagpieRepl',
      onLine: false,
      cookieEnabled: true,
      hardwareConcurrency: 4,
      maxTouchPoints: 0,
    },
    screen: { width: 1280, height: 800, availWidth: 1280, availHeight: 800, colorDepth: 24 },
    innerWidth: 1280,
    innerHeight: 800,
    outerWidth: 1280,
    outerHeight: 800,
    devicePixelRatio: 1,
    scrollX: 0,
    scrollY: 0,
    pageXOffset: 0,
    pageYOffset: 0,
    localStorage: storageLocal,
    sessionStorage: storageSession,
    history: {
      length: 1,
      state: null,
      pushState() {},
      replaceState() {},
      back() {},
      forward() {},
      go() {},
    },
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    Blob,
    File: typeof File !== 'undefined' ? File : Blob,
    FormData,
    Headers,
    Request,
    Response,
    AbortController,
    AbortSignal,
    structuredClone,
    atob: (v: string) => Buffer.from(String(v), 'base64').toString('binary'),
    btoa: (v: string) => Buffer.from(String(v), 'binary').toString('base64'),
    queueMicrotask,
    performance: { now: () => Date.now() },
    crypto: globalThis.crypto,
    fetch: localFetch,
    XMLHttpRequest: function XMLHttpRequest() {
      throw new Error('XMLHttpRequest is not available in artifact_repl')
    },
    setTimeout: (fn: unknown, ms?: number, ...args: unknown[]) => {
      const cb = typeof fn === 'function' ? fn : () => undefined
      const id = setTimeout(
        () => {
          s.timers.delete(id)
          try {
            ;(cb as (...a: unknown[]) => unknown)(...args)
          } catch (e) {
            s.errors.push(`timer: ${e instanceof Error ? e.message : String(e)}`)
          }
        },
        Math.max(0, Number(ms) || 0),
      )
      s.timers.add(id)
      return id
    },
    clearTimeout: (id: unknown) => {
      clearTimeout(id as ReturnType<typeof setTimeout>)
      s.timers.delete(id as ReturnType<typeof setTimeout>)
    },
    setInterval: (fn: unknown, ms?: number, ...args: unknown[]) => {
      const cb = typeof fn === 'function' ? fn : () => undefined
      const id = setInterval(
        () => {
          try {
            ;(cb as (...a: unknown[]) => unknown)(...args)
          } catch (e) {
            s.errors.push(`interval: ${e instanceof Error ? e.message : String(e)}`)
          }
        },
        Math.max(1, Number(ms) || 0),
      )
      s.intervals.add(id)
      return id
    },
    clearInterval: (id: unknown) => {
      clearInterval(id as ReturnType<typeof setInterval>)
      s.intervals.delete(id as ReturnType<typeof setInterval>)
    },
    requestAnimationFrame: (fn: unknown) => {
      const id = setTimeout(() => {
        s.timers.delete(id)
        if (typeof fn === 'function') {
          try {
            ;(fn as (t: number) => unknown)(Date.now())
          } catch (e) {
            s.errors.push(`raf: ${e instanceof Error ? e.message : String(e)}`)
          }
        }
      }, 16)
      s.timers.add(id)
      return id
    },
    cancelAnimationFrame: (id: unknown) => {
      clearTimeout(id as ReturnType<typeof setTimeout>)
      s.timers.delete(id as ReturnType<typeof setTimeout>)
    },
    getComputedStyle(el: unknown) {
      const raw = unwrapNode(el)
      if (!raw) return makeStyle(s, {})
      return s.styleCache.get(raw) ?? makeStyle(s, raw)
    },
    matchMedia(query: unknown) {
      return {
        matches: false,
        media: String(query ?? ''),
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      }
    },
    alert: (...a: unknown[]) => (fakeConsole.log as (...args: unknown[]) => void)('[alert]', ...a),
    confirm: () => false,
    prompt: () => null,
    scrollTo() {},
    scrollBy() {},
    open: () => null,
    close() {},
    focus() {},
    blur() {},
    print() {},
    Element: elementCtor,
    Node: nodeCtor,
    HTMLElement: htmlCtor,
    SVGElement: htmlCtor,
    Document: function Document() {},
    DocumentFragment: htmlCtor,
    Text: htmlCtor,
    Event: eventCtor,
    CustomEvent: customEventCtor,
    MouseEvent: eventCtor,
    KeyboardEvent: eventCtor,
    InputEvent: eventCtor,
    FocusEvent: eventCtor,
    MutationObserver: class {
      observe() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
    IntersectionObserver: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
    getSelection: () => null,
    __MAGPIE_ARTIFACT__: {
      api: `/a/${id}`,
      token: '',
      caps: s.capabilities,
      version,
      pinned: false,
      home: `/a/${id}@${version}/`,
      viewer: { id: 'agent', name: 'agent', owner: true, guest: false },
      env: 'artifact_repl',
    },
  }
  Object.assign(sandbox, listeners)
  return sandbox
}

function scriptRaw(r: RawNode): { isModule: boolean; src: string; isJs: boolean; inline: string } {
  const attrs = rawAttribs(r)
  const type = String(attrs.type ?? '')
    .trim()
    .toLowerCase()
  const isModule = type === 'module'
  const isJs =
    !type ||
    type === 'module' ||
    type === 'text/javascript' ||
    type === 'application/javascript' ||
    type === 'text/ecmascript' ||
    type === 'application/ecmascript'
  return {
    isJs,
    isModule,
    src: String(attrs.src ?? '').trim(),
    inline: rawText(r),
  }
}

async function loadScripts(s: ReplSession): Promise<void> {
  const scripts = findElementsByTag(s, s.rawRoot, 'script')
  let index = 0
  for (const script of scripts) {
    index++
    const meta = scriptRaw(script)
    if (!meta.isJs) continue
    let code = ''
    let filename = `index.html#script-${index}`
    if (meta.src) {
      const rel = resolveArtifactPath('index.html', meta.src)
      if (!rel) {
        s.errors.push(`script ${meta.src}: only artifact-local scripts are loaded`)
        continue
      }
      try {
        const file = await readArtifact(s.artifactId, { path: rel, version: s.version })
        code = Buffer.from(file.fileBase64 ?? '', 'base64').toString('utf8')
        filename = rel
      } catch {
        s.errors.push(`script ${meta.src}: file not found`)
        continue
      }
    } else {
      code = meta.inline
    }
    if (!code.trim()) continue
    if (meta.isModule && /^\s*(import|export)\b/m.test(code)) {
      s.errors.push(
        `${filename}: ES module import/export is not executed in the DOM sandbox (inline scripts and plain files still run)`,
      )
      continue
    }
    if (meta.isModule) {
      code = code.replace(/^\s*export\s+default\s+/m, 'void (')
    }
    try {
      const compiled = new vm.Script(code, { filename })
      compiled.runInContext(s.context, { timeout: REPL_EVAL_TIMEOUT_MS, displayErrors: false })
    } catch (e) {
      s.errors.push(`${filename}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
}

async function buildSession(s: ReplSession): Promise<void> {
  const page = await readArtifact(s.artifactId, { version: s.version })
  s.html = page.html ?? ''
  s.title = page.artifact.title || ''
  s.capabilities = page.version.capabilities ?? {}
  const $ = cheerio.load(s.html)
  s.$ = $
  const rawRoot = $.root()[0] as unknown as RawNode
  s.rawRoot = rawRoot
  const htmlEl = findElementsByTag(s, rawRoot, 'html')[0]
  let head = findElementsByTag(s, rawRoot, 'head')[0]
  let body = findElementsByTag(s, rawRoot, 'body')[0]
  if (!htmlEl) throw new ArtifactError('bad_data', 'artifact html has no <html> element')
  if (!head) {
    head = { type: 'tag', name: 'head', attribs: {}, children: [], parent: htmlEl }
    rawChildren(htmlEl).unshift(head)
  }
  if (!body) {
    body = { type: 'tag', name: 'body', attribs: {}, children: [], parent: htmlEl }
    moveInto(htmlEl, body)
  }
  s.headRaw = head
  s.bodyRaw = body
  s.document = makeDocumentProxy(s)
  const sandbox = buildSandbox(s)
  s.sandbox = sandbox
  s.context = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } })
  vm.runInContext(
    'globalThis.window = globalThis; globalThis.self = globalThis; globalThis.top = globalThis; globalThis.parent = globalThis; globalThis.frames = globalThis;',
    s.context,
  )
  s.globalHost = vm.runInContext('globalThis', s.context) as Record<string, unknown>
  Object.defineProperty(s.globalHost, 'claude', {
    value: makeClaudeApi(s),
    writable: true,
    configurable: true,
    enumerable: false,
  })
  s.readyState = 'loading'
  await loadScripts(s)
  s.readyState = 'interactive'
  dispatchDocEvent(s, 'DOMContentLoaded', { bubbles: true })
  s.readyState = 'complete'
  dispatchWindowEvent(s, 'load', { bubbles: false })
}

function disposeSession(s: ReplSession): void {
  if (s.idleTimer) clearTimeout(s.idleTimer)
  s.idleTimer = null
  if (s.browser) {
    const browser = s.browser
    s.browser = null
    try {
      browser.close()
    } catch {
      // ignore
    }
  }
  for (const t of s.timers) clearTimeout(t)
  for (const t of s.intervals) clearInterval(t)
  s.timers.clear()
  s.intervals.clear()
}

function closeSession(s: ReplSession): void {
  disposeSession(s)
  sessions.delete(s.id)
  if (byArtifact.get(s.artifactId) === s) byArtifact.delete(s.artifactId)
}

function touchSession(s: ReplSession): void {
  s.lastAt = now()
  if (s.idleTimer) clearTimeout(s.idleTimer)
  s.idleTimer = setTimeout(() => closeSession(s), REPL_IDLE_MS)
  s.idleTimer.unref?.()
}

function closeArtifactSessions(artifactId: string): void {
  for (const s of [...sessions.values()]) {
    if (s.artifactId === artifactId) closeSession(s)
  }
}

/** 网关关闭时清空所有 REPL 会话（供插件 onClose 调用）。 */
export function closeAllArtifactReplSessions(): void {
  for (const s of [...sessions.values()]) closeSession(s)
}

/** 测试辅助：清空会话而不触及进程内其他状态。 */
export function resetArtifactReplState(): void {
  closeAllArtifactReplSessions()
}

function ensureCapacity(): void {
  while (sessions.size >= REPL_MAX_SESSIONS) {
    let oldest: ReplSession | null = null
    for (const s of sessions.values()) {
      if (!oldest || s.lastAt < oldest.lastAt) oldest = s
    }
    if (!oldest) break
    closeSession(oldest)
  }
}

async function getSession(args: Record<string, unknown>): Promise<ReplSession> {
  const idArg = String(args.id ?? args.url ?? '').trim()
  if (!idArg) throw new ArtifactError('bad_ref', 'id is required')
  const ref = parseArtifactRef(idArg)
  if (!ref)
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idArg)} isn't an id or address`)
  const meta = await readArtifactMeta(ref.id)
  let version: number
  if (args.version !== undefined && args.version !== null && args.version !== '') {
    const n = Number(args.version)
    if (!Number.isInteger(n) || n < 1) {
      throw new ArtifactError('bad_request', 'version must be a positive integer')
    }
    version = n
    if (!meta.versions.some((v) => v.n === n)) {
      throw new ArtifactError('not_found', `artifact ${ref.id} has no version ${n}`)
    }
  } else if (ref.version) version = ref.version
  else version = meta.versions[meta.versions.length - 1]?.n ?? 0
  if (!version) throw new ArtifactError('not_found', `artifact ${ref.id} has no versions`)

  const reset = args.reset === true || args.reset === 'true'
  if (reset) closeArtifactSessions(ref.id)

  const sessionArg = typeof args.session === 'string' ? args.session.trim() : ''
  if (sessionArg) {
    const explicit = sessions.get(sessionArg)
    if (explicit && explicit.artifactId === ref.id && explicit.version === version) {
      await explicit.ready
      touchSession(explicit)
      return explicit
    }
  }

  let current = byArtifact.get(ref.id) ?? null
  if (current && current.version !== version) {
    for (const s of [...sessions.values()]) {
      if (s.artifactId === ref.id) closeSession(s)
    }
    current = null
  }
  if (current) {
    await current.ready
    touchSession(current)
    return current
  }

  ensureCapacity()
  const sessionId = 'repl_' + randomBytes(8).toString('hex')
  const origin = 'http://magpie.local'
  const path = `/a/${ref.id}@${version}/`
  const draft: ReplSession = {
    id: sessionId,
    artifactId: ref.id,
    version,
    title: meta.title || '',
    html: '',
    url: origin + path,
    origin,
    path,
    capabilities: {},
    $: cheerio.load('<!doctype html><html><head></head><body></body></html>'),
    rawRoot: {},
    bodyRaw: {},
    headRaw: {},
    context: {},
    sandbox: {},
    globalHost: {},
    document: null as unknown as ReplDocument,
    windowTarget: {},
    docTarget: {},
    elCache: new WeakMap(),
    listeners: new WeakMap(),
    handlerProps: new WeakMap(),
    values: new WeakMap(),
    styleCache: new WeakMap(),
    classCache: new WeakMap(),
    datasetCache: new WeakMap(),
    logs: [],
    errors: [],
    timers: new Set(),
    intervals: new Set(),
    readyState: 'loading',
    activeElement: null,
    cookie: '',
    localStorageMap: new Map(),
    sessionStorageMap: new Map(),
    lastAt: now(),
    idleTimer: null,
    building: true,
    browser: null,
  }
  sessions.set(sessionId, draft)
  byArtifact.set(ref.id, draft)
  draft.ready = buildSession(draft).then(
    () => {
      draft.building = false
      touchSession(draft)
    },
    (e) => {
      closeSession(draft)
      throw e
    },
  )
  await draft.ready
  if (String(process.env.MAGPIE_REPL_CDP ?? '') !== 'off') {
    try {
      const browser = await openArtifactCdpBrowser(ref.id, version)
      if (browser) {
        if (!draft.browser) draft.browser = browser
        else browser.close()
      }
    } catch {
      // 没有可用真实浏览器目标时保持 dom-lite 沙箱
    }
  }
  return draft
}

function findTargetForClick(s: ReplSession, args: Record<string, unknown>): ReplElement {
  const selector = typeof args.selector === 'string' ? args.selector.trim() : ''
  if (selector) {
    const all = s.$.root().find(selector).toArray() as unknown as RawNode[]
    let idx = 0
    if (args.index !== undefined && args.index !== null && args.index !== '') {
      const n = Number(args.index)
      if (Number.isInteger(n) && n >= 0) idx = n
    }
    const raw = all[idx] ?? null
    if (!raw) throw new ArtifactError('not_found', `no element matches ${JSON.stringify(selector)}`)
    return wrapRaw(s, raw)
  }
  const text = typeof args.text === 'string' ? args.text.trim() : ''
  if (!text) throw new ArtifactError('bad_request', 'click needs selector or text')
  const candidates = s.document.querySelectorAll(
    'button, a, input[type="button"], input[type="submit"], [role="button"], summary, [onclick], label, li, div, span',
  )
  const hit = candidates.find((el) => normalizeText(visibleText(el._raw)).includes(text))
  if (!hit)
    throw new ArtifactError('not_found', `no clickable element contains ${JSON.stringify(text)}`)
  return hit
}

async function settle(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 15))
}

async function runEval(s: ReplSession, args: Record<string, unknown>): Promise<unknown> {
  const exprRaw = args.expression !== undefined ? args.expression : args.code
  const expression = typeof exprRaw === 'string' ? exprRaw.trim() : ''
  if (!expression) throw new ArtifactError('bad_request', 'eval needs expression')
  let ms = REPL_EVAL_TIMEOUT_MS
  if (args.timeout_ms !== undefined && args.timeout_ms !== null && args.timeout_ms !== '') {
    const n = Number(args.timeout_ms)
    if (Number.isFinite(n) && n > 0) ms = Math.min(10_000, Math.max(100, Math.round(n)))
  }
  let script: vm.Script
  try {
    script = new vm.Script(`(${expression}\n)`, { filename: 'repl-eval.js' })
  } catch {
    try {
      script = new vm.Script(expression, { filename: 'repl-eval.js' })
    } catch (e) {
      throw new ArtifactError(
        'bad_request',
        `eval syntax error: ${e instanceof Error ? e.message : String(e)}`,
      )
    }
  }
  let result: unknown
  try {
    result = script.runInContext(s.context, { timeout: ms, displayErrors: false })
  } catch (e) {
    throw new ArtifactError(
      'bad_request',
      `eval failed: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  if (result && typeof (result as { then?: unknown }).then === 'function') {
    let timer: ReturnType<typeof setTimeout> | null = null
    try {
      result = await Promise.race([
        Promise.resolve(result as Promise<unknown>),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error(`eval promise did not settle within ${ms} ms`)),
            ms,
          )
        }),
      ])
    } catch (e) {
      throw new ArtifactError('bad_request', e instanceof Error ? e.message : String(e))
    } finally {
      if (timer) clearTimeout(timer)
    }
  }
  return result
}

function stateOf(s: ReplSession): Record<string, unknown> {
  return {
    session: s.id,
    id: s.artifactId,
    version: s.version,
    url: `/a/${s.artifactId}@${s.version}/`,
    title: s.document.title || s.title,
    readyState: s.readyState,
    text: truncate(normalizeText(visibleText(s.bodyRaw)), REPL_OUTPUT_TEXT_MAX),
    counts: {
      elements: s.document.querySelectorAll('*').length,
      buttons: s.document.querySelectorAll('button, input[type="button"], input[type="submit"]')
        .length,
      inputs: s.document.querySelectorAll('input, textarea, select').length,
      links: s.document.querySelectorAll('a[href]').length,
    },
    errors: s.errors.slice(-20),
    logs: s.logs.slice(-20),
    mode: s.browser ? 'cdp' : 'dom-lite',
  }
}

async function runOp(args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const op = String(args.op ?? '').trim()
  const allowed = ['eval', 'query', 'click', 'type', 'state', 'close']
  if (!allowed.includes(op)) {
    throw new ArtifactError('bad_request', `op must be one of ${allowed.join(', ')}`)
  }
  if (op === 'close') {
    const idArg = String(args.id ?? args.url ?? '').trim()
    const ref = idArg ? parseArtifactRef(idArg) : null
    const sessionArg = typeof args.session === 'string' ? args.session.trim() : ''
    let target: ReplSession | null = sessionArg ? (sessions.get(sessionArg) ?? null) : null
    if (!target && !sessionArg && ref) target = byArtifact.get(ref.id) ?? null
    if (!target) return { closed: false }
    const sid = target.id
    closeSession(target)
    return { closed: true, session: sid }
  }
  let session: ReplSession
  try {
    session = await getSession(args)
  } catch (e) {
    if (e instanceof ArtifactError) throw e
    throw new ArtifactError('unavailable', e instanceof Error ? e.message : String(e))
  }
  const browser = session.browser
  const dropBrowser = (): void => {
    if (!session.browser) return
    const current = session.browser
    session.browser = null
    try {
      current.close()
    } catch {
      // ignore
    }
  }
  if (browser) {
    try {
      const browserState = async (): Promise<Record<string, unknown>> => ({
        session: session.id,
        id: session.artifactId,
        version: session.version,
        ...(await browser.state()),
        url: `/a/${session.artifactId}@${session.version}/`,
      })
      if (op === 'state') return await browserState()
      if (op === 'query') {
        const selector = typeof args.selector === 'string' ? args.selector.trim() : ''
        const textNeedle = typeof args.text === 'string' ? args.text.trim() : ''
        if (!selector && !textNeedle) {
          throw new ArtifactError('bad_request', 'query needs selector or text')
        }
        let limit = 50
        if (args.limit !== undefined && args.limit !== null && args.limit !== '') {
          const n = Number(args.limit)
          if (Number.isFinite(n) && n > 0) limit = Math.min(200, Math.max(1, Math.round(n)))
        }
        const result = await browser.query({ selector, text: textNeedle, limit })
        return { session: session.id, count: result.count, items: result.items }
      }
      if (op === 'click') {
        const selector = typeof args.selector === 'string' ? args.selector.trim() : ''
        const text =
          typeof args.text === 'string'
            ? args.text.trim()
            : typeof args.name === 'string'
              ? args.name.trim()
              : ''
        if (!selector && !text)
          throw new ArtifactError('bad_request', 'click needs selector or text')
        let index = 0
        if (args.index !== undefined && args.index !== null && args.index !== '') {
          const n = Number(args.index)
          if (Number.isInteger(n) && n >= 0) index = n
        }
        const clicked = await browser.click({ selector, index, text })
        await settle()
        return {
          session: session.id,
          clicked,
          ...(args.state === false ? {} : { state: await browserState() }),
        }
      }
      if (op === 'type') {
        const selector = typeof args.selector === 'string' ? args.selector.trim() : ''
        if (!selector) throw new ArtifactError('bad_request', 'type needs a selector')
        const text =
          typeof args.text === 'string'
            ? args.text
            : typeof args.value === 'string'
              ? args.value
              : ''
        const typed = await browser.type({ selector, text, clear: args.clear !== false })
        await settle()
        return {
          session: session.id,
          typed,
          ...(args.state === false ? {} : { state: await browserState() }),
        }
      }
      const exprRaw = args.expression !== undefined ? args.expression : args.code
      const expression = typeof exprRaw === 'string' ? exprRaw.trim() : ''
      if (!expression) throw new ArtifactError('bad_request', 'eval needs expression')
      let ms = REPL_EVAL_TIMEOUT_MS
      if (args.timeout_ms !== undefined && args.timeout_ms !== null && args.timeout_ms !== '') {
        const n = Number(args.timeout_ms)
        if (Number.isFinite(n) && n > 0) ms = Math.min(10_000, Math.max(100, Math.round(n)))
      }
      const value = await browser.evaluate(expression, ms)
      await settle()
      return {
        session: session.id,
        value: safeJsonValue(value),
        errors: browser.errors(),
      }
    } catch (e) {
      // 目标页断开/崩溃或脚本错误：关闭 CDP 后端并回落到已有 dom-lite 路径，保持工具可用
      dropBrowser()
      if (e instanceof ArtifactError) throw e
    }
  }
  if (op === 'state') return stateOf(session)
  if (op === 'query') {
    const selector = typeof args.selector === 'string' ? args.selector.trim() : ''
    const textNeedle = typeof args.text === 'string' ? args.text.trim() : ''
    let limit = 50
    if (args.limit !== undefined && args.limit !== null && args.limit !== '') {
      const n = Number(args.limit)
      if (Number.isFinite(n) && n > 0) limit = Math.min(200, Math.max(1, Math.round(n)))
    }
    let raws: RawNode[]
    if (selector) raws = selectorAll(session, null, selector)
    else if (textNeedle) {
      const all: RawNode[] = []
      const walk = (n: RawNode): void => {
        if (isElementRaw(n) && normalizeText(visibleText(n)).includes(textNeedle)) all.push(n)
        for (const c of rawChildren(n)) walk(c)
      }
      walk(session.rawRoot)
      raws = all
    } else {
      throw new ArtifactError('bad_request', 'query needs selector or text')
    }
    const items = raws
      .slice(0, limit)
      .map((raw, index) => ({ index, ...summaryOf(wrapRaw(session, raw)) }))
    return { session: session.id, count: raws.length, items }
  }
  if (op === 'click') {
    const el = findTargetForClick(session, args)
    el.click()
    await settle()
    return {
      session: session.id,
      clicked: summaryOf(el),
      ...(args.state === false ? {} : { state: stateOf(session) }),
    }
  }
  if (op === 'type') {
    const selector = typeof args.selector === 'string' ? args.selector.trim() : ''
    if (!selector) throw new ArtifactError('bad_request', 'type needs a selector')
    const raw = selectorFirst(session, null, selector)
    if (!raw) throw new ArtifactError('not_found', `no element matches ${JSON.stringify(selector)}`)
    const el = wrapRaw(session, raw)
    const text =
      typeof args.text === 'string' ? args.text : typeof args.value === 'string' ? args.value : ''
    const clear = args.clear !== false
    const tag = rawName(raw)
    el.focus()
    if (tag === 'input' || tag === 'textarea') {
      const prev = clear ? '' : el.value
      el.value = prev + text
      dispatchElementEvent(session, raw, 'input', {
        bubbles: true,
        data: text,
        inputType: 'insertText',
      })
      dispatchElementEvent(session, raw, 'change', { bubbles: true })
    } else if (tag === 'select') {
      const options = findElementsByTag(session, raw, 'option')
      const match =
        options.find((o) => {
          const a = rawAttribs(o)
          return (
            String(a.value ?? rawText(o)) === text ||
            normalizeText(rawText(o)) === normalizeText(text)
          )
        }) ?? options[0]
      if (match) {
        el.value = rawAttribs(match).value ?? rawText(match)
        for (const o of options) {
          if (o === match) rawAttribs(o).selected = ''
          else delete rawAttribs(o).selected
        }
      }
      dispatchElementEvent(session, raw, 'input', { bubbles: true })
      dispatchElementEvent(session, raw, 'change', { bubbles: true })
    } else if (el.isContentEditable) {
      if (clear) el.textContent = ''
      el.textContent = (clear ? '' : el.textContent) + text
      dispatchElementEvent(session, raw, 'input', {
        bubbles: true,
        data: text,
        inputType: 'insertText',
      })
    } else {
      throw new ArtifactError('bad_request', `element ${rawName(raw)} is not editable`)
    }
    await settle()
    return {
      session: session.id,
      typed: summaryOf(el),
      ...(args.state === false ? {} : { state: stateOf(session) }),
    }
  }
  const value = await runEval(session, args)
  await settle()
  return {
    session: session.id,
    value: safeJsonValue(value),
    errors: session.errors.slice(-10),
  }
}

/** MCP 工具 artifact_repl 的执行入口。 */
export async function runArtifactReplTool(
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return runOp(args)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
