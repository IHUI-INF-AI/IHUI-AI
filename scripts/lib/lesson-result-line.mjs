// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:placeholder

/**
 * 机读末行格式化：`<TAG> k=v k=v`，空白一律换成下划线。
 *
 * 立因（2026-12-15 重复实现治理·第 53 批）：lesson-apply.mjs 与 lesson-draft.mjs
 * 各带一份逐字相同的 buildResultLine，两者标榜"同形"，却分两处维护。机读末行是
 * 上层脚本解析的契约，两处漂一格空格就可能一边解析得出、一边解析不出。
 *
 * 两个脚本各自保留 buildResultLine(fields) 的导出名，只是把 tag 钉在自己那一侧
 * （LESSON-APPLY-RESULT / LESSON-DRAFT-RESULT），格式判定全在本模块。
 */

export function formatResultLine(tag, fields) {
  const pairs = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${String(v).replace(/\s+/g, '_')}`)
  return `${tag} ${pairs.join(' ')}`
}