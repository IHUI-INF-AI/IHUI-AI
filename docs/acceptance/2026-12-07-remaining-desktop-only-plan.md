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
| 5 | `member/dashboard` | 214 | `member-dashboard` | 1 | 14 | 直接接线候选(props 丰富) |
| 6 | `edu/dashboard` | 216 | `edu-dashboard` | 1 | 8 | 需补槽(props 偏少) |
| 7 | `commission/plan` | 238 | `plan` | 3 | 20 | 直接接线候选(props 丰富) |
| 8 | `developer/settings` | 269 | `settings` | 1 | 6 | 需补槽(props 偏少) |
| 9 | `account-pool` | 271 | `account-pool` | 2 | 10 | 需补槽(props 偏少) |
| 10 | `connectors` | 271 | `connectors` | 1 | 32 | 直接接线候选(props 丰富) |
| 11 | `help` | 333 | `help` | 1 |  | 需补槽(props 偏少) |
| 12 | `automations` | 336 | `automations` | 1 | 17 | 直接接线候选(props 丰富) |
| 13 | `artifacts` | 345 | `artifacts` | 1 | 22 | 直接接线候选(props 丰富) |
| 14 | `patrol` | 356 | `patrol` | 1 | 19 | 直接接线候选(props 丰富) |
| 15 | `exam/wrong-questions` | 366 | `wrong-questions` | 1 | 22 | 直接接线候选(props 丰富) |
| 16 | `student/notes` | 429 | `notes` | 2 | 9 | 需补槽(props 偏少) |
| 17 | `token-value` | 446 | `token-value` | 1 |  | 需补槽(props 偏少) |
| 18 | `docs/team` | 452 | `team` | 1 |  | 需补槽(props 偏少) |
| 19 | `community` | 456 | `community` | 6 | 20 | 直接接线候选(props 丰富) |
| 20 | `recruitment` | 456 | `recruitment` | 1 | 8 | 需补槽(props 偏少) |
| 21 | `repo-wiki` | 495 | `repo-wiki` | 1 | 21 | 直接接线候选(props 丰富) |
| 22 | `letters` | 499 | — | 0 | 0 | 需新建屏 |
| 23 | `models/usage` | 500 | `usage` | 1 | 10 | 需补槽(props 偏少) |
| 24 | `publish/account-pool` | 503 | `account-pool` | 2 | 10 | 需补槽(props 偏少) |
| 25 | `distribution/team` | 522 | `team` | 1 |  | 需补槽(props 偏少) |
| 26 | `groups` | 536 | `groups` | 1 | 19 | 直接接线候选(props 丰富) |
| 27 | `finance-ai` | 545 | `finance-ai` | 1 | 16 | 直接接线候选(props 丰富) |
| 28 | `spec` | 546 | `spec` | 1 | 15 | 直接接线候选(props 丰富) |
| 29 | `plan` | 577 | `plan` | 3 | 20 | 直接接线候选(props 丰富) |
| 30 | `payment` | 671 | `payment` | 1 | 21 | 直接接线候选(props 丰富) |
| 31 | `support` | 699 | `support` | 1 | 17 | 直接接线候选(props 丰富) |
| 32 | `developer/relay/usage` | 716 | `usage` | 1 | 10 | 需补槽(props 偏少) |
| 33 | `mcp-store` | 719 | `mcp-store` | 1 | 24 | 直接接线候选(props 丰富) |
| 34 | `context` | 755 | `context` | 1 | 19 | 直接接线候选(props 丰富) |
| 35 | `search` | 764 | `search` | 1 |  | 需补槽(props 偏少) |
| 36 | `settings/api-keys` | 855 | `api-keys` | 1 |  | 需补槽(props 偏少) |
| 37 | `team-knowledge` | 864 | `team-knowledge` | 1 | 33 | 直接接线候选(props 丰富) |
| 38 | `plaza` | 916 | `plaza` | 3 | 7 | 需补槽(props 偏少) |
| 39 | `vip` | 923 | `vip` | 4 | 22 | 直接接线候选(props 丰富) |
| 40 | `memory` | 926 | `memory` | 1 | 59 | 直接接线候选(props 丰富) |
| 41 | `workspace/[id]` | 962 | — | 0 | 0 | 需新建屏 |
| 42 | `business-card` | 996 | `business-card` | 2 | 15 | 直接接线候选(props 丰富) |
| 43 | `settings/devices` | 1075 | `devices` | 1 | 16 | 直接接线候选(props 丰富) |
| 44 | `tools` | 1121 | `tools` | 1 | 10 | 需补槽(props 偏少) |
| 45 | `teams` | 1188 | `teams` | 2 | 17 | 直接接线候选(props 丰富) |
| 46 | `edu/edu-management/history` | 1190 | `history` | 1 |  | 需补槽(props 偏少) |
| 47 | `user/profile` | 1238 | `profile` | 1 |  | 需补槽(props 偏少) |
| 48 | `exam` | 1283 | `exam` | 1 |  | 需补槽(props 偏少) |
| 49 | `publish/history` | 1359 | `history` | 1 |  | 需补槽(props 偏少) |
| 50 | `skills-market` | 1575 | `skills-market` | 3 |  | 需补槽(props 偏少) |
| 51 | `sag2` | 1663 | `sag2` | 1 |  | 需补槽(props 偏少) |
| 52 | `distribution` | 2276 | `distribution` | 1 |  | 需补槽(props 偏少) |
| 53 | `workflows` | 2552 | `workflows` | 4 | 22 | 直接接线候选(props 丰富) |
| 54 | `edu/edu-management/study-plan` | 2722 | `study-plan` | 1 |  | 需补槽(props 偏少) |
| 55 | `student` | 2730 | `student` | 6 | 6 | 需补槽(props 偏少) |
| 56 | `ai-world` | 4341 | `ai-world` | 5 | 20 | 直接接线候选(props 丰富) |
| 57 | `publish` | 8036 | `publish` | 1 | 23 | 直接接线候选(props 丰富) |
| 58 | `developer` | 8309 | `developer` | 1 |  | 需补槽(props 偏少) |
| 59 | `settings` | 17164 | `settings` | 1 | 6 | 需补槽(props 偏少) |

## AI 增量

不适用：本报告是按源码行数自动生成的收编施工图（机器初判），只用于排期与接线前核对，不新增用户可见页面或智能体能力，五问均不涉及。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
