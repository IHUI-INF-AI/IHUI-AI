// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 词库命名空间并集（2026-12-15 立，单独成模块）。
 *
 * 为什么不能放在 route-messages.ts：那个文件静态 import 了 shared/zh-CN.json 与
 * route-ns-map.json，只该跑在服务端。客户端的 I18nProvider 也要做同样的并集
 * （`businessLicense` 这类命名空间在 shared 与 web 两本里各占一半子键），
 * 因此把纯函数抽到这里：两端共用一份口径，又不会把整本词库带进客户端包。
 */
export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 两本词库同名命名空间的安全并集：右侧覆盖同名叶子，左侧独有键保留。 */
export function mergeNamespace(a: unknown, b: unknown): unknown {
  if (!isPlainObject(a) || !isPlainObject(b)) return b ?? a
  const out: Record<string, unknown> = { ...a }
  for (const [k, v] of Object.entries(b)) {
    out[k] = isPlainObject(out[k]) && isPlainObject(v) ? mergeNamespace(out[k], v) : v
  }
  return out
}
