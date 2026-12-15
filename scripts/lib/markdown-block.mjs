// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:placeholder

/**
 * 取「标记块之外」的内容（标记之前 + 标记之后），用于判断除自动区外是否另有改动。
 *
 * 立因（2026-12-15 重复实现治理·第 58 批）：auto-update-readme-recent.mjs 与
 * sync-readme-numbers.mjs 各带一份逐字相同的 outsideBlock，只是标记常量不同
 * （RECENT UPDATES / GENERATED NUMBERS）。两个脚本都在做同一件事：写自动块之前
 * 先证明「块外没人动过」，这层判断漂一寸就会覆盖掉别人手写的段落。
 *
 * 取不到任一端标记 ⇒ 原样返回（调用方据此判「没法证明安全」，不得当成块外为空）。
 */
export function outsideBlockOf(text, begin, end) {
  const bi = text.indexOf(begin)
  const ei = text.indexOf(end)
  if (bi === -1 || ei === -1) return text
  return text.slice(0, bi) + '\n' + text.slice(ei + end.length)
}