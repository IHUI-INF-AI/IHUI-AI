// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 独立静态 HTML 页的统一提示气泡基座(无 React 运行时可用)。
 *
 * 使用面:Artifact 查看器/分享页、gen-ui 静态预览、桌面内置浏览器页面注入脚本等
 * 拿不到 React <Tooltip> 的独立文档。气泡几何/动效/阴影取值全部来自
 * @ihui/shared/ui/tooltip-spec 与 @ihui/design-tokens 的设计令牌,与主站
 * packages/ui-react/src/components/tooltip.tsx 保持同一视觉规格;不另行定义第二套皮肤。
 *
 * 固定约定:
 * - 触发协议与主站 AutoTooltipLayer 一致:data-tooltip="文案" 或 data-tooltip={i18nKey} 解析后字符串;
 * - 宿主可用 CSS 变量 --ihui-static-tip-bg / --ihui-static-tip-fg / --ihui-static-tip-border 对齐明暗主题;
 * - 运行时自动把页面上的原生 HTML title(以及 SVG <title>)迁移为 data-tooltip 并移除 title,
 *   防止第三方/历史代码残留把浏览器默认提示重新带回来;
 * - 气泡直接用 CSSOM 内联样式创建(不注入 <style>),因此在带 style-src CSP 的独立页也能工作。
 */
import { ELEVATION_CSS, RADIUS_CSS_PX } from '@ihui/design-tokens'
import { FLOATING_VIEWPORT_PADDING_PX } from '../ui/floating-layer-spec'
import {
  TOOLTIP_GAP_PX,
  TOOLTIP_MOTION_DURATION_MS,
  TOOLTIP_MOTION_TRAVEL_PX,
  TOOLTIP_PADDING_X_PX,
  TOOLTIP_PADDING_Y_PX,
  TOOLTIP_RADIUS_TIER,
  TOOLTIP_SHADOW_TIER,
} from '../ui/tooltip-spec'

export const STATIC_HTML_TOOLTIP_VERSION = 'v1'
export const STATIC_HTML_TOOLTIP_CLASS = 'ihui-static-tooltip'
export const STATIC_HTML_TOOLTIP_ATTR = 'data-tooltip'
export const STATIC_HTML_TOOLTIP_DELAY_MS = 300

export interface StaticHtmlTooltipConfig {
  cls: string
  attr: string
  delay: number
  gap: number
  pad: number
  duration: number
  travel: number
  hideDelay: number
  style: string
  neutralize: boolean
}

const TOOLTIP_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)'

export function staticHtmlTooltipConfig(
  options: { neutralize?: boolean } = {},
): StaticHtmlTooltipConfig {
  return {
    neutralize: options.neutralize !== false,
    cls: STATIC_HTML_TOOLTIP_CLASS,
    attr: STATIC_HTML_TOOLTIP_ATTR,
    delay: STATIC_HTML_TOOLTIP_DELAY_MS,
    gap: TOOLTIP_GAP_PX,
    pad: FLOATING_VIEWPORT_PADDING_PX,
    duration: TOOLTIP_MOTION_DURATION_MS,
    travel: TOOLTIP_MOTION_TRAVEL_PX,
    hideDelay: TOOLTIP_MOTION_DURATION_MS + 40,
    style: [
      'position:fixed',
      'z-index:2147483647',
      'box-sizing:border-box',
      'pointer-events:none',
      'max-width:min(24rem,calc(100vw - 16px))',
      `padding:${TOOLTIP_PADDING_Y_PX}px ${TOOLTIP_PADDING_X_PX}px`,
      'border:1px solid var(--ihui-static-tip-border,rgba(0,0,0,.18))',
      `border-radius:${RADIUS_CSS_PX[TOOLTIP_RADIUS_TIER]}`,
      'background:var(--ihui-static-tip-bg,#ffffff)',
      'color:var(--ihui-static-tip-fg,#111111)',
      'font-family:inherit',
      'font-size:12px',
      'line-height:16px',
      'font-weight:400',
      'text-align:left',
      'overflow-wrap:break-word',
      `box-shadow:${ELEVATION_CSS[TOOLTIP_SHADOW_TIER]}`,
      'opacity:0',
      `transform:translateY(${TOOLTIP_MOTION_TRAVEL_PX}px) scale(.95)`,
      `transition:opacity ${TOOLTIP_MOTION_DURATION_MS}ms ${TOOLTIP_EASE},transform ${TOOLTIP_MOTION_DURATION_MS}ms ${TOOLTIP_EASE}`,
      'will-change:opacity,transform',
    ].join(';'),
  }
}

/**
 * 注入到独立文档的提示气泡运行时(自包含函数,只能引用参数 C 与浏览器全局)。
 * 不要在本函数内引用模块作用域常量/导入:staticHtmlTooltipScript() 会把它整体
 * 序列化后送进独立页面,任何外部引用在目标页都会变成未定义。
 */
export function installStaticHtmlTooltip(d: Document, C: StaticHtmlTooltipConfig): void {
  const doc = d as Document & { __ihuiStaticTooltip?: boolean }
  if (doc.__ihuiStaticTooltip) return
  doc.__ihuiStaticTooltip = true

  function boot(): void {
    const win = doc.defaultView || window
    const tip = doc.createElement('div')
    tip.id = 'ihui-static-tooltip'
    tip.className = C.cls
    tip.setAttribute('role', 'tooltip')
    tip.setAttribute('data-ihui-static-tooltip', '1')
    tip.setAttribute('aria-hidden', 'true')
    tip.hidden = true
    tip.style.cssText = C.style
    tip.style.display = 'none'
    const arrow = doc.createElement('span')
    arrow.setAttribute('aria-hidden', 'true')
    arrow.style.cssText =
      'position:absolute;width:10px;height:5px;pointer-events:none;background:var(--ihui-static-tip-bg,#ffffff);display:block'
    tip.appendChild(arrow)
    doc.body.appendChild(tip)

    const reduced =
      typeof win.matchMedia === 'function' &&
      win.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) tip.style.transition = 'none'

    let showTimer: ReturnType<typeof setTimeout> | null = null
    let hideTimer: ReturnType<typeof setTimeout> | null = null
    let active: Element | null = null
    let open = false
    let side = 'top'

    function triggerOf(target: EventTarget | null, path?: EventTarget[]): Element | null {
      if (path) {
        for (let i = 0; i < path.length; i++) {
          const n = path[i] as Element | null
          if (n && n.nodeType === 1 && n.getAttribute) {
            const value = n.getAttribute(C.attr)
            if (value && value !== 'false') return n
          }
        }
      }
      let el = (target as Element | null) || null
      if (el && el.nodeType !== 1) el = el.parentElement
      while (el) {
        const value = el.getAttribute && el.getAttribute(C.attr)
        if (value && value !== 'false') return el
        el = el.parentElement
      }
      return null
    }

    function textOf(el: Element | null): string {
      if (!el) return ''
      return el.getAttribute(C.attr) || ''
    }

    function convertOne(el: Element): void {
      if (!el || el === tip || el === arrow) return
      const tag = (el.tagName || '').toLowerCase()
      if (tag === 'html' || tag === 'head' || tag === 'title' || tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'link') return
      const title = el.getAttribute('title')
      if (title === null) return
      if (tag === 'iframe') {
        if (title && !el.getAttribute('aria-label')) el.setAttribute('aria-label', title)
        el.removeAttribute('title')
        return
      }
      if (title && !el.getAttribute(C.attr)) el.setAttribute(C.attr, title)
      el.removeAttribute('title')
    }

    function neutralize(root: Element | Document | null): void {
      if (!root) return
      if (root.nodeType === 1) {
        const el = root as Element
        if ((el.tagName || '').toLowerCase() === 'title' && el.parentElement && (el.parentElement.tagName || '').toLowerCase() === 'svg') {
          const svg = el.parentElement
          const txt = (el.textContent || '').trim()
          if (txt && !svg.getAttribute(C.attr)) svg.setAttribute(C.attr, txt)
          if (el.parentNode) el.parentNode.removeChild(el)
          return
        }
        convertOne(el)
      }
      let list: NodeListOf<Element>
      try {
        list = root.querySelectorAll('[title]')
      } catch {
        return
      }
      for (let i = 0; i < list.length; i++) {
        const item = list[i]
        if (item) convertOne(item)
      }
      try {
        const svgTitles = root.querySelectorAll('svg > title')
        for (let j = 0; j < svgTitles.length; j++) {
          const st = svgTitles[j]
          if (!st) continue
          const svg = st.parentElement
          if (!svg) continue
          const txt = (st.textContent || '').trim()
          if (txt && !svg.getAttribute(C.attr)) svg.setAttribute(C.attr, txt)
          if (st.parentNode) st.parentNode.removeChild(st)
        }
      } catch {
        /* querySelectorAll unavailable on unusual roots */
      }
    }

    if (C.neutralize) {
      neutralize(doc.body)
      try {
        const ObserverCtor = win.MutationObserver || MutationObserver
        if (ObserverCtor) {
          const mo = new ObserverCtor(function (mutations) {
            for (let i = 0; i < mutations.length; i++) {
              const m = mutations[i]; if (!m) continue
              if (m.type === 'attributes' && m.attributeName === 'title' && m.target && m.target.nodeType === 1) {
                convertOne(m.target as Element)
              } else if (m.addedNodes && m.addedNodes.length) {
                for (let j = 0; j < m.addedNodes.length; j++) {
                  const n = m.addedNodes[j]
                  if (n && n.nodeType === 1) neutralize(n as Element)
                }
              }
            }
          })
          mo.observe(doc.documentElement, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['title'],
          })
        }
      } catch {
        /* observer is best-effort */
      }
    }

    function cancelShow(): void {
      if (showTimer) {
        clearTimeout(showTimer)
        showTimer = null
      }
    }

    function hide(): void {
      open = false
      tip.setAttribute('aria-hidden', 'true')
      tip.style.opacity = '0'
      tip.style.transform = 'translateY(' + (side === 'top' ? C.travel : -C.travel) + 'px) scale(.95)'
      if (hideTimer) clearTimeout(hideTimer)
      hideTimer = setTimeout(function () {
        if (!open) {
          tip.style.display = 'none'
          tip.hidden = true
          active = null
        }
      }, C.hideDelay)
    }

    function place(el: Element): void {
      const text = textOf(el)
      if (!text) return
      tip.textContent = text
      tip.appendChild(arrow)
      tip.hidden = false
      tip.style.display = 'block'
      tip.style.opacity = '0'
      tip.style.transform = 'translateY(' + C.travel + 'px) scale(.95)'
      tip.setAttribute('aria-hidden', 'true')

      const r = el.getBoundingClientRect()
      const w = tip.offsetWidth
      const h = tip.offsetHeight
      const vw = win.innerWidth || doc.documentElement.clientWidth || 0
      const vh = win.innerHeight || doc.documentElement.clientHeight || 0
      const pad = C.pad
      const spaceTop = r.top - C.gap - h
      const spaceBottom = vh - r.bottom - C.gap - h
      let nextSide = 'top'
      let top = spaceTop
      if (spaceTop < pad && (spaceBottom >= pad || spaceBottom > spaceTop)) {
        nextSide = 'bottom'
        top = r.bottom + C.gap
      }
      top = Math.min(Math.max(pad, top), Math.max(pad, vh - pad - h))
      let left = r.left + r.width / 2 - w / 2
      left = Math.min(Math.max(pad, left), Math.max(pad, vw - pad - w))
      side = nextSide
      tip.style.left = Math.round(left) + 'px'
      tip.style.top = Math.round(top) + 'px'

      let arrowX = r.left + r.width / 2 - left
      arrowX = Math.min(Math.max(10, arrowX), Math.max(10, w - 10))
      arrow.style.left = Math.round(arrowX) + 'px'
      arrow.style.transform = 'translateX(-50%)'
      if (side === 'top') {
        arrow.style.top = 'auto'
        arrow.style.bottom = '-5px'
        arrow.style.clipPath = 'polygon(0 0,100% 0,50% 100%)'
        arrow.style.transform = 'translateX(-50%)'
      } else {
        arrow.style.top = '-5px'
        arrow.style.bottom = 'auto'
        arrow.style.clipPath = 'polygon(50% 0,100% 100%,0 100%)'
        arrow.style.transform = 'translateX(-50%)'
      }
      const closedTransform = 'translateY(' + (side === 'top' ? C.travel : -C.travel) + 'px) scale(.95)'
      tip.style.transform = closedTransform
      // force layout so the enter transition always starts from the closed state
      void tip.offsetWidth
      open = true
      tip.setAttribute('aria-hidden', 'false')
      tip.style.opacity = '1'
      tip.style.transform = 'translateY(0) scale(1)'
    }

    function schedule(el: Element | null, immediate?: boolean): void {
      if (!el || !el.isConnected) return
      const text = textOf(el)
      if (!text) return
      if (active === el && (open || showTimer)) return
      cancelShow()
      if (active && active !== el && open) hide()
      if (active !== el) {
        if (hideTimer) {
          clearTimeout(hideTimer)
          hideTimer = null
        }
        if (open) hide()
      }
      active = el
      if (immediate) {
        place(el)
        return
      }
      showTimer = setTimeout(function () {
        showTimer = null
        if (active === el && el.isConnected) place(el)
      }, C.delay)
    }

    doc.addEventListener(
      'pointerover',
      function (e) {
        const pe = e as PointerEvent
        if (pe.pointerType === 'touch') return
        const path = typeof e.composedPath === 'function' ? e.composedPath() : undefined
        const el = triggerOf(e.target, path)
        if (el) schedule(el)
      },
      true,
    )
    doc.addEventListener(
      'pointerout',
      function (e) {
        const pe = e as PointerEvent
        if (pe.pointerType === 'touch') return
        const path = typeof e.composedPath === 'function' ? e.composedPath() : undefined
        const el = triggerOf(e.target, path)
        if (!el || !active || active !== el) return
        const rel = e.relatedTarget as Node | null
        if (rel && el.contains && el.contains(rel)) return
        cancelShow()
        hide()
      },
      true,
    )
    doc.addEventListener(
      'pointerdown',
      function () {
        cancelShow()
        if (open || active) hide()
      },
      true,
    )
    doc.addEventListener(
      'focusin',
      function (e) {
        const el = triggerOf(e.target)
        if (!el) return
        let visible = true
        try {
          visible = !el.matches || el.matches(':focus-visible')
        } catch {
          visible = true
        }
        if (visible) schedule(el)
      },
      true,
    )
    doc.addEventListener(
      'focusout',
      function (e) {
        if (active && (active === e.target || (active.contains && active.contains(e.target as Node)))) {
          cancelShow()
          hide()
        }
      },
      true,
    )
    doc.addEventListener(
      'keydown',
      function (e) {
        if ((e as KeyboardEvent).key === 'Escape') {
          cancelShow()
          if (open || active) hide()
        }
      },
      true,
    )
    win.addEventListener(
      'scroll',
      function () {
        cancelShow()
        if (open || active) hide()
      },
      true,
    )
    win.addEventListener('resize', function () {
      cancelShow()
      if (open || active) hide()
    })
  }

  if (doc.body) boot()
  else doc.addEventListener('DOMContentLoaded', boot, { once: true })
}

export function staticHtmlTooltipScript(options: { neutralize?: boolean } = {}): string {
  // 函数源码 + JSON 配置:单一来源序列化,独立页面无需构建链即可运行。
  return ';(' + installStaticHtmlTooltip.toString() + ')(document,' + JSON.stringify(staticHtmlTooltipConfig(options)) + ');'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
