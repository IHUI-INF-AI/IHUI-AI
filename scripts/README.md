<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# scripts/ 守门脚本索引

> 注:一次性脚本(fix-_/scan-zh-tw-_)已删除,迁移审计脚本已归档到 .ihui-agent/archive/scripts/migration-audit/。精简日期:2026-07-25

本目录汇集 IHUI-AI 仓库的全部 Node.js 守门/审计/工具脚本(共 92 个 `.mjs`),覆盖 pre-commit 钩子、迁移审计、i18n 流水线、Git 协作守门、部署自检与运维工具。所有脚本均为 ESM(`.mjs`)、零第三方依赖(纯 Node 内置模块),通过 `guardian-runner.mjs` 在 pre-commit 单进程批量执行,详见 `AGENTS.md` 守门脚本速查表(pre-commit 第 1-29 项)。

---

## 一、i18n 守门与处理(25 个)

涵盖 i18n 键完整性校验、中文残留扫描、同步/看板、品牌术语映射与质量审计。旧一次性脚本(`fix-zh-tw-simp` / `fix-zhtw-parity` / `sync-i18n-fixes` / `generate-i18n` 等)与缺失脚本已从清单移除；`fix-i18n-deep`、`translate-i18n-batch` 仅保留 exit 2 退役占位。

| 脚本名                           | 用途                                                                                                 | pre-commit 项                        | 备注                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------ |
| check-i18n-keys.mjs              | i18n 键完整性 + parity + 翻译白名单(15 条豁免)                                                       | 2 / 16                               | 支持 `--staged` `--target=web\|extension`                          |
| check-i18n-broken-en.mjs         | en.json 破碎机翻英文检测(no-space-concat / case-chaos / pinyin)                                      | 2e                                   | 支持 `--readme` `--target=`                                        |
| check-i18n-messages-exist.mjs    | i18n messages 文件存在性                                                                             | —                                    | 多端覆盖检查                                                       |
| check-i18n-icu-syntax.mjs        | ICU 语法校验(仅拦新增，存量基线)                                                                      | —                                    | 每日门禁 + 本地聚合审计                                            |
| check-i18n-glossary.mjs          | 术语一致性校验(仅拦新增，存量基线)                                                                   | —                                    | 每日门禁 + 本地聚合审计                                            |
| check-i18n-parity.mjs            | 全端五语 parity                                                                                      | —                                    | 生产预检同口径                                                     |
| check-i18n-production-preflight.mjs | 生产构建预检(路由命名空间/键 parity/占位符等)                                                      | —                                    | 每日门禁接入                                                       |
| scan-i18n-zh-residue.mjs         | 通用 i18n 中文残留守门(zh-TW opencc / ko 字符范围 / ja joyo;纯残留阻塞,专名/半翻译警告)                                    | 2b / 2c / 2d                         | 支持 `--target=<端>`                                               |
| scan-hardcoded-zh.mjs            | 扫描硬编码中文，按每文件额度对比基线棘轮拦截新增                                                     | `scripts/hardcoded-zh-baseline.json` | `--json <out>` `--top N` `--staged` `--exit 1` `--update-baseline` |
| i18n-report.mjs                  | 多语言看板(待译/覆盖/复用/冲突统计)                                                                  | —                                    | `--fail-on-pending` 阻断模式                                       |
| i18n-sync.mjs                    | 统一补译编排(待译扫描/复用/低风险自动补译/写回)                                                      | —                                    | 新增文案后的主入口                                                 |
| i18n-add-keys.mjs                | 五语载荷或 `--zh` 单语快捷新增 key(写锁+原子写)                                                      | —                                    | 支持 `--dry-run` `--apply`                                         |
| i18n-apply.mjs                   | 应用人工/结构化译文并按 zh-CN 基准重排 key                                                           | —                                    | 读 `.ihui-agent/tmp/i18n-translations.json`                        |
| i18n-diff.mjs                    | i18n 翻译流水线差异检测(零 LLM API)，输出 pending.json                                               | 2f-web / 2f-miniapp-taro             | 与 i18n-apply.mjs 配套                                             |
| deep-i18n-audit.mjs              | 正式门禁只读聚合审计(词包/ICU/术语/parity/待译/七端残留/破碎英文)                                   | —                                    | 支持 `--quiet` `--report`                                          |
| verify-i18n.mjs                  | 验证七端五语语言包语法 + 重复键检测                                                                  | —                                    | 动态枚举 `packages/i18n/messages/`                                 |
| apply-brand-glossary.mjs         | 应用 brand-glossary.json 品牌/字体/术语 canonical 映射(写锁+原子写)                                   | —                                    | 支持 `--dry-run` `--locale=`                                       |
| apply-i18n-translations.mjs      | 读取 `.ihui-agent/goal-runtime/i18n-translation-<lang>.json` 映射补译(写锁+原子写)                   | —                                    | 旧英文值映射链路，已迁新语言包路径                                 |
| apply-translation-fallback.mjs   | 为 ja/ko 补全 ASCII(===en)未翻译键(全角 Latin 兜底)                                                  | —                                    | 机器翻译 fallback                                                  |
| export-untranslated-i18n.mjs     | 导出未翻译键(值===en 且纯 ASCII)到 goal-runtime JSON                                                 | —                                    | 已迁新语言包路径                                                   |
| fix-zh-tw-residue.mjs            | 按目标端修复 zh-TW 简体字残留                                                                        | —                                    | 支持 `--target=` `--dry-run`                                       |
| analyze-unique-i18n-values.mjs   | 统计未翻译键中的唯一英文值，输出到 goal-runtime JSON                                                 | —                                    | 翻译前置分析                                                       |
| audit-i18n-unused-keys.mjs       | i18n 无引用 key 审计，输出 markdown 报告(只审计不删除)                                               | —                                    | 2026-07-25 立                                                      |
| fix-i18n-deep.mjs                | 已退役兼容入口(exit 2，不读写语言包)；审计用 deep-i18n-audit，补译用 i18n-sync --auto-safe           | —                                    | 2026-12-26 退役                                                    |
| translate-i18n-batch.mjs         | 已退役兼容入口(exit 2，不调用外部付费接口)；改用 i18n-sync --auto-safe                               | —                                    | 2026-12-26 退役                                                    |

---

## 二、迁移审计(7 个)

IHUI-AI 架构迁移(Java 微服务 → TS Monorepo)的多阶段审计脚本,比对历史项目存档与当前仓库,输出 CSV/JSON 报告。

| 脚本名                           | 用途                                                       | pre-commit 项 | 备注                                           |
| -------------------------------- | ---------------------------------------------------------- | ------------- | ---------------------------------------------- |
| audit-migration.mjs              | 4 合 1 审计脚本(i18n/frontend-routes/db-fields/api-routes) | —             | `--target=<子项>` 切换                         |
| audit-migration-file-list.mjs    | 阶段 1:文件清单级迁移审计(6 个子项目 vs IHUI-AI)           | —             | 输出 `reports/migration-audit-*.csv`           |
| audit-migration-api-routes.mjs   | 阶段 2:Java 微服务端点 vs Fastify 路由 content-level 比对  | —             | 输出 4 类对照表 CSV                            |
| audit-migration-db-schema.mjs    | 阶段 3:数据库 schema content-level 比对(旧 SQL vs Drizzle) | —             | 比对来源:edu/agent_zhs_py/ai-smart-society-java |
| audit-edu-pages-sample-check.mjs | edu 业务编辑子页抽样核对(架构迁移审计阶段 5)               | —             | 三分类输出                                     |
| audit-multi-platform-sync.mjs    | 多端同步对接审计(8 端 vs 6 个新端点 + 27 张表)             | —             | AGENTS.md §9                                   |
| audit-remaining-evaluate.mjs     | 架构迁移审计 P3 剩余评估项三分类决策                       | —             | 设计风格差异 / 真实补开发 / 废弃               |

---

## 三、守门检查(36 个)

pre-commit / commit-msg / pre-push 钩子使用的 `check-*` 守门脚本(含 `openapi-check.mjs`),集成于 `guardian-runner.mjs` 批量执行器。

| 脚本名                                | 用途                                                                                                                                                                                                                                                                              | pre-commit 项  | 备注                                       |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------ |
| check-api-key-leak.mjs                | API Key 泄露检查(暂存文件 + .example + memory)                                                                                                                                                                                                                                    | 1 (blocking)   | 已知 key 前缀黑名单                        |
| check-db-schema-drift.mjs             | packages/database schema drift 检测(TS schema vs migration SQL)                                                                                                                                                                                                                   | 3 (blocking)   | 检测缺失/死 migration/DROP 后重建          |
| check-stale-dist.mjs                  | packages 陈旧 dist 检测(src export vs dist export 集合比对)                                                                                                                                                                                                                       | 4 (blocking)   | tsbuildinfo 为唯一真相源                   |
| check-dist-encoding.mjs               | packages/* + apps/* dist 文件 UTF-8 BOM 守门                                                                                                                                                                                                                                      | 4b (blocking)  | 防 Turbopack UTF-8 解析报错                |
| check-api-client-utf8.mjs             | packages/api-client 源码字节级 UTF-8 完整性                                                                                                                                                                                                                                       | 4c (blocking)  | 检测 3 字节序列第 3 字节 0x3F 损坏         |
| check-sanitizer-bypass.mjs            | skipResponseSanitization 一致性(reply.send 含 token 必须旁路)                                                                                                                                                                                                                     | 6 (blocking)   | 白名单:auth/auth-sso/gdpr/developer/agents |
| check-dedupe.mjs                      | 依赖版本碎片化检查(pnpm-lock.yaml 可去重版本)                                                                                                                                                                                                                                     | 7 (warn)       | `pnpm check:dedupe`                        |
| check-api-routes.mjs                  | 前端 API 调用 vs 后端路由注册比对(防 404)                                                                                                                                                                                                                                         | 8 (blocking)   | —                                          |
| check-safe-parse.mjs                  | Fastify 路由 safeParse 反模式巡检(silent ignore)                                                                                                                                                                                                                                  | 9 (warn)       | 检测 5 行内是否 return 400                 |
| openapi-check.mjs                     | OpenAPI spec 存在性 + 路由数量一致性                                                                                                                                                                                                                                              | 10 (info)      | 始终 exit 0                                |
| check-rounded-full.mjs                | 容器圆角违规(rounded-full / 9999px / 50%)                                                                                                                                                                                                                                         | 11 (blocking)  | AGENTS.md §4 唯一豁免清单                  |
| check-no-divider.mjs                  | 分割线违规(`<hr>` / divide / 单边线 / 1-4px 盒子线)                                                                                                                                                                                                                                | 11d + pre-commit (blocking) | AGENTS.md §4;`--staged` 提交链、`--ci` CI 全量阻断,改用 space-y-* 或背景对比 |
| check-delivery-report-consistency.mjs | 交付报告一致性(防"无后续建议 + 列后续建议"矛盾)                                                                                                                                                                                                                                   | 12 (blocking)  | AGENTS.md §10                              |
| check-project-plan-size.mjs           | PROJECT_PLAN.md 体积守门(500KB 软参考)                                                                                                                                                                                                                                            | 13b (warn)     | 2026-07-23 解除阻塞                        |
| check-api-migration-completeness.mjs  | 防"100% 整合迁移"虚假声明                                                                                                                                                                                                                                                         | 15 (blocking)  | 基于代码实测覆盖率                         |
| check-input-border-var.mjs            | CSS 颜色 token 嵌套守门(禁 hsl(var(--xxx)))                                                                                                                                                                                                                                       | 17 (blocking)  | Tailwind v4 @theme 序列化                  |
| check-native-title-tooltip.mjs        | 浏览器原生 title tooltip 违规(必须用项目 Tooltip 组件)                                                                                                                                                                                                                            | 18 (blocking)  | AGENTS.md §4                               |
| check-staged-pollution.mjs            | Staged 文件污染预警(跨 ≥4 目录)                                                                                                                                                                                                                                                   | 19 (warn)      | 多 agent 并行场景                          |
| check-tailwind-class-conflict.mjs     | Tailwind 同元素 size 类冲突(模板字面量 BASE/BRANCH)                                                                                                                                                                                                                               | 20 (blocking)  | 2026-07-21 M-64 类问题                     |
| check-multi-end-sync.mjs              | 多端同步守门(单端未标注平台独占)                                                                                                                                                                                                                                                  | 21 (warn)      | AGENTS.md §9,8 端映射                      |
| check-readme-sync.mjs                 | README 同步守门(功能代码改动但 README 未更新)                                                                                                                                                                                                                                     | 22 (warn)      | AGENTS.md §22                              |
| check-staged-files.mjs                | 打印 staged 文件清单(info-only)                                                                                                                                                                                                                                                   | 23 (info)      | 始终 exit 0                                |
| check-sidebar-width-consistency.mjs   | 侧边栏宽度一致性(design-tokens vs sidebar.tsx)                                                                                                                                                                                                                                    | 24a (blocking) | 防首屏宽度跳变闪烁                         |
| check-port-registry.mjs               | 端口注册表守门(非 88xx)                                                                                                                                                                                                                                                           | 24b (warn)     | 豁免 CI/Docker/healthcheck                 |
| check-workspace-hygiene.mjs           | 项目外路径违规(代码层守门)                                                                                                                                                                                                                                                        | 25 (blocking)  | v2,7 大漏洞修复                            |
| check-parent-pollution.mjs            | 项目父目录污染巡查(运行时守门;2026-09-23 起 `CREDENTIAL_DIR_NAMES` 8 项(secrets/secret/credentials/credential/密钥/certs/certificates/.pybcrypt)整目录不扫 —— `--auto-clean` 对"仅文件名强信号命中"直接 unlinkSync 实删文件且无二次确认(内容双信号命中只告警),曾会删掉用户凭据库) | 26 (blocking)  | 命中凭据目录时先补豁免再清理               |
| check-root-dir-clean.mjs              | 根目录整洁(一级目录白名单 blocking;另对"被 git 忽略的根级临时产物 .log/.html/cookies/截图/ad-hoc 脚本"只告警)                                                                                                                                                                     | 44 (blocking)  | 2026-09-23 补忽略产物告警面                |
| check-z-index-guard.mjs               | z-index 层叠防护(禁 !important + inline script + fade-in 回归)                                                                                                                                                                                                                    | 27 (blocking)  | 2026-07-24 立                              |
| check-overlay-zindex.mjs              | 全屏遮罩 z-index 层级(防 fixed inset-0 + z-50 复发)                                                                                                                                                                                                                               | 28 (blocking)  | 根治 SSO 登录遮罩盖不住 AI 面板            |
| check-push-sync.mjs                   | Push 同步兜底(commit 前检测未 push 的 commit)                                                                                                                                                                                                                                     | 29 (blocking)  | §21 第一道防线                             |
| check-style-verification.mjs          | 样式改动强制验证(commit message 附 `Verified-DOM:` trailer)                                                                                                                                                                                                                       | commit-msg     | AGENTS.md §17/§19                          |
| check-agents.mjs                      | 检查 agents 表新列(collect_count/publish_status/suggested_questions)                                                                                                                                                                                                              | —              | 数据库 schema 检查工具                     |
| check-ignore-todos.mjs                | warn-only TODO 检查                                                                                                                                                                                                                                                               | —              | 始终 exit 0                                |
| check-lock.mjs                        | 防 next dev 与 next build 并行 + stale dev server 警告                                                                                                                                                                                                                            | —              | 锁文件机制                                 |
| check-messages-dev-restart.mjs        | i18n messages 修改后 dev server 重启提醒                                                                                                                                                                                                                                          | —              | Next.js server 静态嵌入 chunk              |
| check-nativewind-status.mjs           | NativeWind 升级就绪监控(等 5.0 stable)                                                                                                                                                                                                                                            | —              | 监控 npm registry                          |
| check-rn-global-css-sync.mjs          | mobile-rn/global.css 颜色变量与 tokens.css 同步                                                                                                                                                                                                                                   | —              | NativeWind 4.x 手动复制变量                |

### 守门 77 `check-no-conflict-markers.mjs` 的三条执行路径(2026-09-23 接齐 CI)

这道门判"被提交的内容含成对 Git 冲突标记(`<<<<<<< ` / `>>>>>>> `)"。它拦的正是本地钩子失效的场面——2026-09-23 本机 `.git` 被宿主清除期间,多个会话用 `--no-verify` 提交,pre-commit 整链一跳未跑,`apps/cli/tests/file-edit.test.ts` 带着标记一路进 HEAD 树。所以三条路径缺一不可:

| 路径            | 入口                                                                                     | 命令                                                    | 判据对象                                   |
| --------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------ |
| 本地 pre-commit | `scripts/guardian-runner.mjs` id `77`(blocking,`HUSKY_SKIP_CONFLICT_MARKERS=1` 应急跳过) | `node scripts/check-no-conflict-markers.mjs --staged`   | 索引内容(`git show :<path>`)+ U 未合并路径 |
| **CI**          | `.github/workflows/ci.yml` job `lint-typecheck-test` step "Conflict marker check"        | `node scripts/check-no-conflict-markers.mjs --rev HEAD` | 刚被 push / PR 合并出来的**提交树**        |
| 本地聚合        | 根 `package.json`:`pnpm check:conflict-markers`,并作为**首门**接入 `pnpm check:all`      | `node scripts/check-no-conflict-markers.mjs`            | 全部跟踪文件的工作区内容                   |

- **CI 侧必须是 `--rev HEAD`,不得改用 `--staged`**:CI 检出没有暂存区(索引恒等于 HEAD),`--staged` 在那儿恒绿,等于把这道门在远端形同虚设。`--rev HEAD` 在 push 事件下判被推的那棵树,在 pull_request 事件下 actions/checkout 检出的是 PR 与 base 的 merge ref,故判的是"合进来之后"的树——两种触发都覆盖。
- 该 step 放在 `pnpm install` **之前**(与 "Provenance watermark check" 同一位置):本门零第三方依赖、纯 node + git,前置可让失败在几十秒内暴露,且不受依赖安装波动影响。blocking —— 未设 `continue-on-error`,红即 CI 红。
- 三种模式共用同一判据与同一套护栏(自豁免 / >2MB / 二进制 / E1 合法 `<<<<<<< SEARCH`-`>>>>>>> REPLACE` 补丁格式对),所以"CI 绿"与"本地绿"不会因为口径不同而打架。判据变更须同步 `--self-test`(临时仓端到端取证,不触碰真实仓;2026-09-23 实跑全绿)。

---

## 四、构建/部署(2 个)

| 脚本名         | 用途                                                                                  | pre-commit 项 | 备注         |
| -------------- | ------------------------------------------------------------------------------------- | ------------- | ------------ |
| pre-deploy.mjs | R65 生产部署 pre-deploy 自检(typecheck/lint/test/i18n parity/migration/页面/端点/env) | —             | 8 项硬性门禁 |

---

## 五、工具脚本(23 个)

Git 协作守门、CLI 验证、运维工具、证书管理、API 工具、基础设施工具等。

### Git 协作守门(3 个)

| 脚本名                             | 用途                                                                   | pre-commit 项 | 备注                 |
| ---------------------------------- | ---------------------------------------------------------------------- | ------------- | -------------------- |
| safe-commit.mjs                    | 多 agent 并行 commit 边界守门(5 步零信任:reset→add→校验→commit→verify) | —             | AGENTS.md §12        |
| git-push-guard.mjs                 | 杜绝"commit 后忘记 push"(检测+推送+验证三合一)                         | post-commit   | AGENTS.md §21 主防线 |
| guard-push-other-agent-changes.mjs | 跨 Agent 改动保护(whitelist/baseline/danger 三模式)                    | —             | AGENTS.md §16/§12    |

### CLI 验证(3 个)

| 脚本名                       | 用途                                                                  | pre-commit 项 | 备注                             |
| ---------------------------- | --------------------------------------------------------------------- | ------------- | -------------------------------- |
| verify-cli-settings-init.mjs | settings.json 模板生成端到端验证(settings init --force)               | —             | IHUI_HOME 重定向到临时目录       |
| verify-cli-acp-launch.mjs    | ACP (Agent Client Protocol) server 启动验证(initialize + session/new) | —             | 模拟最小 ACP 客户端              |
| verify-cli-stepfun-llm.mjs   | 真实 LLM 联调验证(stepfun/agnes plan 套餐 key 连通)                   | —             | 真实 key 从 .env 读取,验证后清理 |

### API 工具(1 个)

| 脚本名                   | 用途                                                   | pre-commit 项 | 备注                                                                 |
| ------------------------ | ------------------------------------------------------ | ------------- | -------------------------------------------------------------------- |
| find-route-conflicts.mjs | 扫描后端路由文件,输出按 method+path 分组的真实重复路由 | —             | 取材面=server.ts+routes/index.ts 两入口,barrel 递归下钻,只报数不判红 |

### 基础设施(4 个)

| 脚本名              | 用途                                                       | pre-commit 项     | 备注                           |
| ------------------- | ---------------------------------------------------------- | ----------------- | ------------------------------ |
| guardian-runner.mjs | 守门脚本批量执行器(单进程顺序执行所有 check-*)             | pre-commit 主入口 | blocking/warn/info 三模式      |
| guardian-utils.mjs  | 守门脚本共享工具模块(git staged/参数解析/颜色/退出码/glob) | —                 | 纯 Node 内置模块               |
| typecheck-full.mjs  | 全量 TypeScript 类型检查(清除 .tsbuildinfo 增量缓存)       | —                 | `pnpm typecheck:full`          |
| verify-ui.mjs       | UI 视觉回归守门(Playwright)                                | —                 | 支持 `--spec` `--check-server` |

### 运维/部署工具(7 个)

| 脚本名                         | 用途                                                                                                                                        | pre-commit 项 | 备注                                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| dev-web.mjs                    | 启动 @ihui/web dev server + 进程树生命周期管理(防僵尸 next-server)                                                                          | —             | 支持 `--clean` `--port`                                                                                                                               |
| miniapp-preview.mjs            | 启动 miniapp H5 开发服务器并输出预览 URL                                                                                                    | —             | `pnpm -F @ihui/miniapp-taro dev:h5`                                                                                                                   |
| grant-ihui-superuser.mjs       | 给 ihui 数据库用户授予 SUPERUSER                                                                                                            | —             | 幂等                                                                                                                                                  |
| test-llm-connection.mjs        | 验证 AI service LLM 接入是否可用(/health + 模型调用)                                                                                        | —             | 默认 AI_URL=http://localhost:8803                                                                                                                     |
| video-ops.mjs                  | 视频下载(yt-dlp)与 OSS 上传工具                                                                                                             | —             | 等价自历史项目 PowerShell 脚本                                                                                                                        |
| heal-unresponsive-services.mjs | 不响应服务自愈动作器(默认只读;`--apply` 才重启)。判据只取 `check-service-binary-paths.mjs --json`,连续 N 轮才动 + 冷却 + 窗口上限防重启风暴 | —             | 台账 `scripts/data/service-auto-restart.json`。`expected-stopped` 档(退役服务 / 蓝绿冷备)由门裁定、动作器**绝不**拉起                                 |
| scrub-temp-fixtures.mjs        | TEMP / scratch 夹具残留清扫(默认只报;`--apply` 才删)                                                                                        | —             | 7 天账龄闸 + 名字围栏 + 绝不穿重解析点;24h 档由 `git-guardian` 调度。扫描根取 `scratch-dir.mjs` 的 `scratchRoot()`(G-158 后落点在仓内 `.DevEnv/Temp`) |

### 证书管理(4 个)

| 脚本名                         | 用途                                                                         | pre-commit 项 | 备注                                              |
| ------------------------------ | ---------------------------------------------------------------------------- | ------------- | ------------------------------------------------- |
| fetch-wechat-platform-cert.mjs | 微信支付 V3 平台证书拉取(写入 cert/platform_cert.pem)                        | —             | 用于验签回调                                      |
| cert-renew-watchdog.mjs        | 平台证书续签 Watchdog(周期拉取,有变化才写入)                                 | —             | 建议 cron:每月 1 次                               |
| cert-expiry-check.mjs          | 证书过期检查(提前 30 天告警 + 私钥格式 + 证书私钥匹配)                       | —             | 已过期 exit 1                                     |
| check-asset-path-health.mjs    | 受管 `.env` 引用的绝对路径可达性 + 证书到期(委托 cert-expiry-check,单一判据) | —             | `git-guardian` 每 6h 派发(`auditAssetPathHealth`) |

### 其他工具(1 个)

| 脚本名                | 用途                             | pre-commit 项 | 备注                         |
| --------------------- | -------------------------------- | ------------- | ---------------------------- |
| refresh-cli-token.mjs | 刷新 CLI apiKey(JWT accessToken) | —             | Windows 任务计划每周一 03:00 |

---

## 附录:分类统计

| 类别                              | 数量   |
| --------------------------------- | ------ |
| i18n 守门与处理                   | 25     |
| 迁移审计                          | 7      |
| 守门检查(check-* + openapi-check) | 36     |
| 构建/部署                         | 2      |
| 工具脚本                          | 22     |
| **合计**                          | **92** |

## 附录:pre-commit 项速查

详见 `AGENTS.md` "守门脚本速查(pre-commit 第 1-27 项)" 表格,本 README 的 pre-commit 项编号与之一一对应。`blocking` 失败阻塞 commit,`warn` 仅提醒,`info` 仅打印。post-commit 钩子调用 `git-push-guard.mjs`(自动推送);自动归档已退役(2026-10-16 机主令:完成即删)。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
