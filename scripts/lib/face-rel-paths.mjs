// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { listFaceFiles, readBatchFiles } from './face-reader.mjs'

/** 路径是否属于测试文件(测试目录或 .test/.spec 扩展名)。 */
export function isTestPath(p) {
  return p.includes('/__tests__/') || p.includes('/tests/') || /\.(test|spec)\.(tsx?|jsx?)$/.test(p)
}

/**
 * 构造「某取材面下、扫描根内、非测试源码」枚举器(代码文件口径唯一实现)。
 * 调用方给各自扫描根/扩展名/测试路径判定,过滤顺序与旧实现逐字一致。
 */
export function makeFaceRelPaths({ scanRoots, codeRe, isTestPath, timeout } = {}) {
  return function faceRelPaths(root, face) {
    const all = listFaceFiles(root, face, { paths: scanRoots, ...(timeout ? { timeout } : {}) })
    return all
      .filter((p) => codeRe.test(p))
      .filter((p) => scanRoots.some((r) => p === r || p.startsWith(r + '/')))
      .filter((p) => !isTestPath(p))
      .filter((p) => !p.includes('/node_modules/'))
  }
}

/** 测试面路径判定(测试目录 / __tests__ / e2e / .test|.spec 扩展名)。 */
export function isTestSurfacePath(p) {
  return (
    /(^|\/)tests?\//.test(p) ||
    p.includes('__tests__/') ||
    /(^|\/)e2e\//.test(p) ||
    /\.(test|spec)\.[cm]?[jt]sx?$/i.test(p)
  )
}

/** 取材面对应的 git 对象引用:`HEAD:<rel>` / `:<rel>` / 工作树相对路径。 */
export function faceSpecOf(face, rel) {
  return face === 'worktree' ? rel : face === 'staged' ? `:${rel}` : `HEAD:${rel}`
}

/** 取材面在 git 对象规格里的前缀:staged=>':'、head=>'HEAD:'、其余 null。 */
export function faceSpecPrefix(face) {
  if (face === 'staged') return ':'
  if (face === 'head') return 'HEAD:'
  return null
}

/** 构造「相对路径是否命中自豁免清单」判定器(统一路径分隔符后做前缀/等值匹配)。 */
export function makeSelfExemptChecker(selfExempt) {
  return (rel) => {
    const norm = String(rel).replace(/\\/g, '/')
    return selfExempt.some((p) => norm === p || norm.startsWith(p))
  }
}

/** 构造「索引面 :rel / 其余 HEAD:rel」规格解析器(闭包捕获当前取材面)。 */
export function makeStagedHeadSpecResolver(face) {
  return (rel) => (face === 'staged' ? `:${rel}` : `HEAD:${rel}`)
}

/** 构造「工作树 rel / 其余 HEAD:rel」规格解析器(闭包捕获当前取材面)。 */
export function makeWorktreeHeadSpecResolver(face) {
  return (rel) => (face === 'worktree' ? rel : `HEAD:${rel}`)
}

/** 构造按取材面批量读取仓库相对路径的读取器。 */
export function makeFaceBatchReader(root, face, revOf) {
  return (rels) => readBatchFiles(root, face, rels, revOf)
}

/** 构造带路径键映射与空值归零的取材读取器。 */
export function makeFaceTextAccessor(face, texts) {
  const keyOf = (rel) => faceSpecOf(face, rel)
  return { keyOf, get: (rel) => texts.get(keyOf(rel)) ?? null }
}
