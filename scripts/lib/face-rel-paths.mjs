// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { listFaceFiles } from './face-reader.mjs'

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
