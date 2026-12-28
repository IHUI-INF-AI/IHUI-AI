#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * 兼容入口：旧版启发式批量修复器已退役（2026-12-26）。
 *
 * 旧版会无条件对整份 zh-TW 套用 OpenCC 与大陆/台湾用词表，并把 ja/ko 的启发式问题
 * 直接回退为英文，属于与正式门禁并行的第二套判据。现 deep-i18n-audit 已改为只读聚合
 * 正式门禁，本入口不再读写任何语言包，调用时明确返回退出码 2（未执行），避免误把
 * 整份语言包交给历史启发式规则批量改写。
 *
 * 请改用：
 *   - 审计：node scripts/deep-i18n-audit.mjs
 *   - 低风险自动补译：node scripts/i18n-sync.mjs --target=all --auto-safe
 *   - 应用结构化译文：node scripts/i18n-apply.mjs（需先生成 translations.json）
 */
console.error('[fix-i18n-deep] 已退役：旧启发式批量改写会引入误报/英文回退，本脚本不读写语言包。')
console.error('  审计请用：node scripts/deep-i18n-audit.mjs')
console.error('  自动补译请用：node scripts/i18n-sync.mjs --target=all --auto-safe')
console.error('  应用人工/结构化译文请用：node scripts/i18n-apply.mjs')
process.exit(2)