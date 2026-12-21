// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 凭据提取器共用的两个纯字段工具。
 *
 * 立因：`cstr`（取字符串）与 `fingerprintOf`（sha256 前 12 位指纹）在 11 个
 * `*-auth-extract.mjs` 里各抄一份，其中 cstr 10 份逐字相同、fingerprintOf 10 份
 * 逐字相同。这类"每人一份"的底层判据最危险：一处把 `trim()` 去掉、另一处把
 * 指纹长度改成 16，提取结果就对不上，排查时又各自看着"自己那份是对的"。
 */

import crypto from 'node:crypto'
import { asStringTrimmed } from './script-utils.mjs'

/** 凭据字段取字符串：非字符串一律空串，前后空白不算值。 */
export const cstr = asStringTrimmed

/** 凭据指纹：sha256 十六进制前 12 位。只用于比对与展示，绝不回显原值。 */
export function fingerprintOf(token) {
  return crypto.createHash('sha256').update(String(token), 'utf8').digest('hex').slice(0, 12)
}

/** 单条凭据条目摘要：零明文，只出源/键/主机/值长度/值指纹。 */
export function summarizeEntry(e) {
  const rec = e ?? {}
  return {
    source: cstr(rec.source) || '(未知源)',
    key: cstr(rec.key) || '(未知键)',
    host: cstr(rec.host) || '-',
    valueLength: cstr(rec.value).length,
    valueFingerprint: rec.value ? fingerprintOf(rec.value) : '-',
  }
}

/** 可导入判据：值非空即算（值 = raw 直通，形状判读全交服务端，本模块零映射）。 */
export function pickImportableEntries(entries) {
  const valid = []
  let skipped = 0
  for (const e of Array.isArray(entries) ? entries : []) {
    const rec = e ?? {}
    if (cstr(rec.value) === '') {
      skipped++
      continue
    }
    valid.push(rec)
  }
  return { valid, skipped }
}
