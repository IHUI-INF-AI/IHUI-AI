// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 考勤状态判定纯函数出口(2026-11-01 立,2026-12-20 收敛为单源转发)。
 * 判定实现唯一在 @ihui/attendance-core(教育/人事共用);本文件只保留教育路由既有导入路径,
 * 禁止再写第二份判据。契约仍为 judgeStatus(input) → present/late/early/absent。
 */
export type {
  AttendanceStatus,
  AttendanceJudgeInput,
  AttendanceJudgeResult,
} from '@ihui/attendance-core'
export { hmOfLocalDate, judgeStatusDetailed, judgeStatus, __test__ } from '@ihui/attendance-core'
