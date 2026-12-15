// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:placeholder

import { existsSync, readdirSync } from 'node:fs'

/**
 * 枚举归档根顶层条目名（升序，按本地化比较）。
 *
 * 立因（2026-12-15 重复实现治理·第 59 批）：archive-gc.mjs 与 retire-git-archive.mjs
 * 各带一份逐字相同的 listEntries。两个脚本面对的是同一个归档根，一个是定期垃圾回收、
 * 一个是按世代退役；它们对「根不可读」的处置必须完全一样 ——
 * **抛错，让调用方判无法判定，绝不能当成空目录**（当成空目录就等于宣布「无可删」，
 * 该清的清不掉，而报告却显示一切正常）。这条口径只留一份实现，才不会一边改一边漏。
 *
 * 排序口径也固定在这里：同 mtime 并列时按名字定序，删谁不删谁才可复现。
 */
export function listEntries(root) {
  if (!existsSync(root)) throw new Error(`归档根不存在:${root}`)
  return readdirSync(root).sort((a, b) => a.localeCompare(b))
}