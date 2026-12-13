// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 把未知值读成数字:只有真正的 number 且非 NaN 才算数,其余一律 null。
 *
 * AgentScreen 与 ModelPlazaScreen 原本各写一份逐字相同的实现(都用于解析
 * 模型价格这类可能缺失的数值字段),收在这一处。
 */
export function readNumber(v: unknown): number | null {
  return typeof v === 'number' && !Number.isNaN(v) ? v : null
}
