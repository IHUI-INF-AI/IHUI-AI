// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'

import { Linking } from '../platform/linking'
import { DEEP_LINK_PREFIXES } from './deep-link-prefixes'

/**
 * 深链路径读取。
 *
 * 为什么需要:react-navigation 的 linking 里,`admin/*` 与 `developer/*` 是一长串
 * 静态别名(alias),静态别名只决定"打开哪块屏幕",不产生路由参数 —— 深链进来后
 * 屏幕拿不到具体是哪一页,只能落到默认段。这里把原始 URL 的路由段读出来交给屏幕
 * 自己判断,与 params 传参互不冲突(params 优先,取不到才回落深链)。
 *
 * 前缀在 ./deep-link-prefixes,**本文件不 import navigation/linking**
 * (反向引用会循环依赖,2026-12-15 实测导致冷启动黑屏)。
 */

/** 前缀按长度降序,避免短前缀先命中。 */
function prefixesByLength(): readonly string[] {
  return [...DEEP_LINK_PREFIXES].sort((a, b) => b.length - a.length)
}

/**
 * 从原始 URL 里剥出路由段(`ihui://admin/live` → `admin/live`;
 * `https://aizhs.top/developer/billing?x=1` → `developer/billing`)。
 * 取不到有效段返回 null。
 */
export function pathOfDeepLink(url: string | null | undefined): string | null {
  const raw = (url ?? '').trim()
  if (!raw) return null

  let rest = raw
  const hit = prefixesByLength().find((p) => rest.toLowerCase().startsWith(p.toLowerCase()))
  if (hit) {
    rest = rest.slice(hit.length)
  } else {
    // 不在已知前缀里(例如自定义 scheme 带 host 的写法):丢掉 scheme 与 host,只留路径。
    const schemeAt = rest.indexOf('://')
    if (schemeAt < 0) return null
    const afterScheme = rest.slice(schemeAt + 3)
    const slashAt = afterScheme.indexOf('/')
    rest = slashAt < 0 ? '' : afterScheme.slice(slashAt)
  }

  // 先切查询串、再切锚点（解构默认值避开 noUncheckedIndexedAccess 的 undefined）
  const [beforeQuery = ''] = rest.split('?')
  const [beforeHash = ''] = beforeQuery.split('#')
  const cleaned = beforeHash.replace(/^\/+/, '').replace(/\/+$/, '')
  return cleaned || null
}

/**
 * 组件侧读取:冷启动取一次 initial URL,运行期订阅后续 url 事件。
 * 返回不带首尾斜杠的路由段;没被深链打开过返回 null。
 */
export function useDeepLinkPath(): string | null {
  const [path, setPath] = useState<string | null>(null)

  useEffect(() => {
    let alive = true

    void Linking.getInitialURL().then((url) => {
      if (alive) setPath(pathOfDeepLink(url))
    })

    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (alive) setPath(pathOfDeepLink(url))
    })

    return () => {
      alive = false
      subscription.remove()
    }
  }, [])

  return path
}

/**
 * 取深链里挂在某个父路径下的子段:`admin/live` + 父 `admin` → `live`;
 * `admin/edu/course/audit` + 父 `admin` → `edu/course/audit`;不匹配返回 null。
 */
export function subPathOfDeepLink(path: string | null, parent: string): string | null {
  if (!path) return null
  if (path === parent) return null
  if (!path.startsWith(`${parent}/`)) return null
  const sub = path.slice(parent.length + 1).replace(/\/+$/, '')
  return sub || null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
