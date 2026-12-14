// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 生成式 UI 表结构漂移检查 —— web 入口(2026-12-15 收敛)。
 *
 * 判据在第三十三轮已上收 `@ihui/shared/spec/gen-ui-drift`,让 API 定时巡检与页面
 * 打开时的检查共用同一份实现;本文件当时没跟着删,又留了一份旧副本(同一套
 * typeFamily / specFamily / staticDefaultLiteral),改判据要改两处。
 * 现改为纯转出:实现只存在共享层一处;共享层按结构子集(DriftSpecLike)声明入参,
 * CrudSpec / GenTablePayload 天然满足。
 */

export type {
  DriftStatus,
  SpecDriftIssue,
  SpecDriftReport,
} from '@ihui/shared/spec/gen-ui-drift'
export { sourceTableFromSpec, checkSpecDrift } from '@ihui/shared/spec/gen-ui-drift'