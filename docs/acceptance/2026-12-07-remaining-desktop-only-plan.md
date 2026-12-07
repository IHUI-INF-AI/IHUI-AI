<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 剩余 desktop-only 页收编施工图

> 自动生成:`node .DevEnv/Temp/gen-plan.cjs`。字段含义:
> 「屏体量」= 对应 `packages/app/src/features/<dir>` 下 tsx 文件数;
> 「props 行」= 该屏 Props 接口的行数,越大说明可注入面越宽;
> 「判定」是机器初判,接线前仍以屏内 t 键与 prop 名为准。

| # | 路由 | Web 行数 | 对应共享屏 | 屏体量 | props 行 | 判定 |
|---|------|---------|-----------|-------|---------|------|
| 1 | `master` | 72 | `master` | 2 | 12 | 直接接线候选(props 丰富) |
| 2 | `home` | 102 | `home` | 1 |  | 需补槽(props 偏少) |
| 3 | `settings/activity` | 189 | `activity` | 1 |  | 需补槽(props 偏少) |
| 4 | `ranking` | 193 | `ranking` | 1 |  | 需补槽(props 偏少) |
| 5 | `commission/plan` | 238 | `plan` | 3 | 20 | 直接接线候选(props 丰富) |
| 6 | `developer/settings` | 269 | `settings` | 1 | 6 | 需补槽(props 偏少) |
| 7 | `connectors` | 271 | `connectors` | 1 | 32 | 直接接线候选(props 丰富) |
| 8 | `help` | 333 | `help` | 1 |  | 需补槽(props 偏少) |
| 9 | `automations` | 336 | `automations` | 1 | 17 | 直接接线候选(props 丰富) |
| 10 | `patrol` | 356 | `patrol` | 1 | 19 | 直接接线候选(props 丰富) |
| 11 | `exam/wrong-questions` | 366 | `wrong-questions` | 1 | 22 | 直接接线候选(props 丰富) |
| 12 | `student/notes` | 429 | `notes` | 2 | 9 | 需补槽(props 偏少) |
| 13 | `token-value` | 446 | `token-value` | 1 |  | 需补槽(props 偏少) |
| 14 | `docs/team` | 452 | `team` | 1 |  | 需补槽(props 偏少) |
| 15 | `community` | 456 | `community` | 6 | 20 | 直接接线候选(props 丰富) |
| 16 | `recruitment` | 456 | `recruitment` | 1 | 8 | 需补槽(props 偏少) |
| 17 | `repo-wiki` | 495 | `repo-wiki` | 1 | 21 | 直接接线候选(props 丰富) |
| 18 | `letters` | 499 | — | 0 | 0 | 需新建屏 |
| 19 | `models/usage` | 500 | `usage` | 1 | 10 | 需补槽(props 偏少) |
| 20 | `publish/account-pool` | 503 | `account-pool` | 2 | 10 | 需补槽(props 偏少) |
| 21 | `distribution/team` | 522 | `team` | 1 |  | 需补槽(props 偏少) |
| 22 | `groups` | 536 | `groups` | 1 | 19 | 直接接线候选(props 丰富) |
| 23 | `finance-ai` | 545 | `finance-ai` | 1 | 16 | 直接接线候选(props 丰富) |
| 24 | `spec` | 546 | `spec` | 1 | 15 | 直接接线候选(props 丰富) |
| 25 | `plan` | 577 | `plan` | 3 | 20 | 直接接线候选(props 丰富) |
| 26 | `payment` | 671 | `payment` | 1 | 21 | 直接接线候选(props 丰富) |
| 27 | `support` | 699 | `support` | 1 | 17 | 直接接线候选(props 丰富) |
| 28 | `developer/relay/usage` | 716 | `usage` | 1 | 10 | 需补槽(props 偏少) |
| 29 | `mcp-store` | 719 | `mcp-store` | 1 | 24 | 直接接线候选(props 丰富) |
| 30 | `context` | 755 | `context` | 1 | 19 | 直接接线候选(props 丰富) |
| 31 | `search` | 764 | `search` | 1 |  | 需补槽(props 偏少) |
| 32 | `settings/api-keys` | 855 | `api-keys` | 1 |  | 需补槽(props 偏少) |
| 33 | `team-knowledge` | 864 | `team-knowledge` | 1 | 33 | 直接接线候选(props 丰富) |
| 34 | `plaza` | 916 | `plaza` | 3 | 7 | 需补槽(props 偏少) |
| 35 | `vip` | 923 | `vip` | 4 | 22 | 直接接线候选(props 丰富) |
| 36 | `memory` | 926 | `memory` | 1 | 59 | 直接接线候选(props 丰富) |
| 37 | `workspace/[id]` | 962 | — | 0 | 0 | 需新建屏 |
| 38 | `business-card` | 996 | `business-card` | 2 | 15 | 直接接线候选(props 丰富) |
| 39 | `settings/devices` | 1075 | `devices` | 1 | 16 | 直接接线候选(props 丰富) |
| 40 | `tools` | 1121 | `tools` | 1 | 10 | 需补槽(props 偏少) |
| 41 | `teams` | 1188 | `teams` | 2 | 17 | 直接接线候选(props 丰富) |
| 42 | `edu/edu-management/history` | 1190 | `history` | 1 |  | 需补槽(props 偏少) |
| 43 | `user/profile` | 1238 | `profile` | 1 |  | 需补槽(props 偏少) |
| 44 | `exam` | 1283 | `exam` | 1 |  | 需补槽(props 偏少) |
| 45 | `publish/history` | 1359 | `history` | 1 |  | 需补槽(props 偏少) |
| 46 | `skills-market` | 1575 | `skills-market` | 3 |  | 需补槽(props 偏少) |
| 47 | `sag2` | 1663 | `sag2` | 1 |  | 需补槽(props 偏少) |
| 48 | `distribution` | 2276 | `distribution` | 1 |  | 需补槽(props 偏少) |
| 49 | `workflows` | 2552 | `workflows` | 4 | 22 | 直接接线候选(props 丰富) |
| 50 | `edu/edu-management/study-plan` | 2722 | `study-plan` | 1 |  | 需补槽(props 偏少) |
| 51 | `student` | 2730 | `student` | 6 | 6 | 需补槽(props 偏少) |
| 52 | `ai-world` | 4341 | `ai-world` | 5 | 20 | 直接接线候选(props 丰富) |
| 53 | `publish` | 8036 | `publish` | 1 | 23 | 直接接线候选(props 丰富) |
| 54 | `developer` | 8309 | `developer` | 1 |  | 需补槽(props 偏少) |
| 55 | `settings` | 17164 | `settings` | 1 | 6 | 需补槽(props 偏少) |

> 状态补记（2026-12-07）：本报告的机器初判已被 `docs/acceptance/2026-12-07-desktop-only-reclassification.md` 的第二版语义判据取代（该报告明确指出「机器初判不可信」），保留作为初判过程留痕，施工不以本表为准。

## AI 增量

不适用：本报告是 desktop-only 页收编的机器初判施工图（纯规划文档），未改动页面代码、未新增或改动 AI 可调用能力，也未改变智能体的工具面。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
