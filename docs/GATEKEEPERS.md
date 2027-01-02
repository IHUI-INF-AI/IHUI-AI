<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 守门规则详解(Gatekeepers)

> IHUI-AI pre-commit / commit-msg / post-commit / pre-push 四阶段守门体系全解:各守门脚本的工作原理、失败排查与跳过策略。**门数与编号一律现读** —— `node scripts/guardian-runner.mjs --help` 的末行即权威现值(本文档刻意不钉数字 —— 连"今天有多少项"都不写:2026-09-21 那版写 29 项,当天晚些时候现读已是别的数,任何读数落地即开始腐烂,与本仓 §4 圆角门、§26 门编号漂移同型)。守门脚本速查表见 [AGENTS.md 守门脚本速查](../AGENTS.md),本文档聚焦每个脚本的检测逻辑与实操,不重复速查表。

---

## 1. 总览

IHUI-AI 通过 Husky git hooks 在 4 个阶段部署自动守门,从 commit 到 push 全链路防止问题进仓库或上远端。

| 阶段 | 钩子文件 | 职责 | 守门数 |
|------|----------|------|--------|
| pre-commit | `.husky/pre-commit` | 由 `scripts/guardian-runner.mjs` 调度 + lint-staged + 条件 typecheck/build | 现读 `--help` |
| commit-msg | `.husky/commit-msg` | commit message 规范 + `Verified-DOM:` trailer 校验 | 现读钩子文件 |
| post-commit | `.husky/post-commit` | 自动 push + 验证 local == remote(AGENTS §20) | 现读钩子文件 |
| pre-push | `.husky/pre-push` | 全量 typecheck 闸门(清 `.tsbuildinfo` 缓存)+ `guardian-runner --push-gate` | 现读 `--push-gate` |

**设计哲学**:把 [AGENTS.md](../AGENTS.md) 的强制规则从人工自觉变成机制守门,agent 单端改动时强制显式声明,否则 warn 提醒或阻塞 commit。

---

## 2. 钩子架构

### 2.1 pre-commit 流程

`.husky/pre-commit` 是跨平台 Node.js 脚本(Windows 兼容),按 runner 清单执行全部登记项(项数以 `node scripts/guardian-runner.mjs --help` 现读为准;本节旧版写死 "29 项",那是 2026-09-21 的读数,早已失真)。执行语义(2026-09-22 起):**跑完再汇总**,任一 blocking 失败不再中断本轮,末尾列失败门清单 + 单独复现命令后 exit 1(逃生舱 `GUARDIAN_STOP_ON_FIRST=1` 恢复旧的 fail-fast);**warn-only / info-only** 项只打印不阻塞。

```
git commit
  └─ .husky/pre-commit
       ├─ 1  check-api-key-leak        (阻塞)
       ├─ 2  check-i18n-keys           (阻塞)
       ├─ 2b scan-i18n-zh-residue zh-TW (阻塞)
       ├─ 2c scan-i18n-zh-residue ko   (阻塞)
       ├─ 2d scan-i18n-zh-residue ja   (阻塞,常用汉字表判据)
       ├─ 2e check-i18n-broken-en      (阻塞)
       ├─ 3  check-db-schema-drift     (阻塞)
       ├─ 4  check-stale-dist          (阻塞)
       ├─ 4b check-dist-encoding       (阻塞)
       ├─ 4c check-api-client-utf8     (阻塞)
       ├─ 5  lint-staged               (阻塞,eslint+prettier)
       ├─ 6  check-sanitizer-bypass    (阻塞)
       ├─ 7  check-dedupe              (阻塞)
       ├─ 8  check-api-routes          (阻塞)
       ├─ 9  check-safe-parse          (warn-only)
       ├─ 10 openapi-check             (informational)
       ├─ 11 check-rounded-full        (阻塞)
       ├─ 11d check-no-divider         (阻塞,§4 分割线 divide-y/divide-x)
       ├─ 12 check-delivery-report     (阻塞)
       ├─ 13b check-project-plan-size  (warn-only,<50KB;runner mode:'warn' 现读)
       ├─ 13c (已退役 2026-10-16,2026-10-29 摘净:门体与镜像测试均已移除,本行不提供可跑命令)
       ├─ 15 check-api-migration       (阻塞)
       ├─ 17 check-input-border-var    (阻塞)
       ├─ 18 check-native-title-tooltip (阻塞)
       ├─ 19 check-staged-pollution    (warn-only)
       ├─ 20 check-tailwind-class-conflict (阻塞)
       ├─ 21 check-multi-end-sync      (warn-only)
       ├─ 22 check-readme-sync         (warn-only)
       ├─ 24 check-sidebar-width       (阻塞)
       ├─ 23 check-staged-files        (info-only)
       ├─ 24 check-port-registry       (warn-only)
       ├─ 16 条件 typecheck (apps/web staged)
       └─ 16b 条件 database build (packages/database/src staged)
```

### 2.2 commit-msg 流程

`.husky/commit-msg` 校验:
- commit message 规范(`feat`/`fix`/`docs`/`chore`/`test`/`refactor` 前缀,见 [AGENTS.md §1](../AGENTS.md))
- `Verified-DOM:` trailer:若 staged 含 `apps/web/**/*.css` 改动,必须附 `Verified-DOM: http://localhost:8801/<path> (<DOM 属性=数值> ...)` trailer(由 commit-msg hook 自动守门,见 [AGENTS.md §17](../AGENTS.md))

### 2.3 post-commit 流程

`.husky/post-commit` 在 Git LFS post-commit 之后调用 `node scripts/git-push-guard.mjs`:
- 检测本地 ahead → 自动 push → 验证 local == remote
- 跳过:`HUSKY_SKIP_PUSH=1 git commit`(紧急本地暂存,不推荐)

### 2.4 pre-push 流程

`.husky/pre-push` 在 Git LFS pre-push 之后跑全量 typecheck:
- 清 `.tsbuildinfo` 缓存后跑 `pnpm typecheck:full`(防止缓存假象)
- 工作区有未提交改动时打印明确指引(3 个选项)
- 跳过:`HUSKY_SKIP_TYPECHECK=1 git push`(紧急 push,不推荐)

### 2.5 T1 逐包类型结论回执与耗时/归因自述

T1 判的是**工作树**(不是 HEAD 面),所以「本轮哪些包真的需要重跑 tsc」决定墙钟。判定实现唯一源 = `scripts/lib/typecheck-project-receipt.mjs`,由 `scripts/check-typecheck.mjs` 与 `scripts/typecheck-full.mjs` 调用;判据测试 `scripts/tests/typecheck-project-receipt.test.mjs`。

- **摘要键**:`sha256{unit, cmd, node 版本, tsc 版本, tsconfig.base blob, 该包自己目录全部 HEAD blob 摘要, 每个 workspace 依赖含传递闭包目录的 HEAD blob 摘要}`。只有 `.ts/.tsx/.mts/.cts`、`tsconfig*`、`package.json` 脏面才作废;README/css/i18n 不作废。
- **失效方向一律 fail-closed**:回执取不到、摘要算不出、node/tsc 版本取不到 ⇒ **不跳过,照常跑**,绝不把"没判"写成"判过"(§0.3)。
- **存储**:`.ihui-agent/state/typecheck-project-receipts.json`(被 `.gitignore` 忽略),包级与腿级(e2e / mypy)分开记。
- **旋钮**:`IHUI_TYPECHECK_PROJECT_RECEIPT=0` 关掉回执走全量(排查回执本身是否误命中);`IHUI_TYPECHECK_PROJECT_RECEIPT_TTL_HOURS` 调 TTL,默认 7 天。两条都是"多跑一遍"的开关,**不存在"少跑一遍"的开关**。
- **自述行(任何结局都打印,便于定位"这次为啥慢")**:`[IHUI-T1-TIMING] exit=<码> elapsed=<秒>s receipt=off|miss|hit scopeFiles=<N>`;判红时另有 `printT1Attribution` 打印「报错文件 N 个:原始推送面命中 A / 仅反向依赖闭包纳入 B / 面外 C」「工作树未提交 TS 级脏面 M 个 / 脏面且报错命中 D 个」与机器签名行 `[IHUI-T1-ATTRIB] raw= widened_only= outside= dirty= dirty_hit=`。
- **读法**:`elapsed` 大且 `receipt=miss` ⇒ 别席在工作树留下了半成品(回执作废、整轮重跑),看 `dirty=` 与 `dirty_hit=` 点名;`elapsed` 小且 `receipt=hit` ⇒ 命中回执,正常。

---

## 3. 守门脚本分类详解

> 编号对应 `.husky/pre-commit` 中的执行顺序。每项说明:用途 / 检测什么 / 失败原因 / 修复方法 / 跳过方式 / 阻塞 vs warn。

### 第 1 项 check-api-key-leak.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 防止 API key / secret 泄露进仓库 |
| 检测 | staged 文件中匹配常见 key 模式(`sk-`、`AKIA`、`ghp_`、`xoxb-`、`Bearer ` 等) |
| 失败原因 | 检测到疑似密钥字符串 |
| 修复 | 从代码移除密钥,改用环境变量;若为误报,在文件顶部加 `// allow-key-mention` 注释 |
| 跳过 | `--no-verify`(不推荐) |
| 模式 | `--staged`(pre-commit)/ 全量扫描 |

### 第 2 项 check-i18n-keys.mjs(阻塞)

详见 [I18N.md §5.3](./I18N.md)。以 zh-CN 为基准检测 5 语言 key parity,`--staged` 模式 exit 1 阻塞。

### 第 2b 项 scan-i18n-zh-residue.mjs zh-TW(阻塞)

详见 [I18N.md §5.1](./I18N.md)。opencc-js 简→繁字形转换检测 zh-TW.json 简体字残留,`converted !== value` 即 exit 1。

### 第 2c 项 scan-i18n-zh-residue.mjs ko(阻塞)

详见 [I18N.md §5.1](./I18N.md)。字符范围检测 ko.json 中文残留(value 含汉字且不含 Hangul → exit 1)。

### 第 2d 项 scan-i18n-zh-residue.mjs ja(阻塞)

详见 [I18N.md §5.1](./I18N.md)。按 2010 版常用汉字表(2136 字)与简体字形特征判定：纯简体中文残留 exit 1 阻塞，专名/半翻译仅 warn。

### 第 2e 项 check-i18n-broken-en.mjs(阻塞)

详见 [I18N.md §5.2](./I18N.md)。检测 en.json 破碎机翻英文(`no-space-concat`/`case-chaos`/`possible-pinyin`/`zh-residue`)。

### 第 3 项 check-db-schema-drift.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 防止 Drizzle TS schema 表名与 migration SQL 表名漂移 |
| 检测 | 对比 `packages/database/src/schema/*.ts` 的表名与 `packages/database/drizzle/*.sql` 的 `CREATE TABLE` 表名 |
| 失败原因 | schema 新增表但未生成 migration,或 migration 改表名但 schema 未同步 |
| 修复 | `pnpm --filter @ihui/database drizzle-kit generate` 生成新 migration |
| 跳过 | `--no-verify`(不推荐) |
| 检测(维度 5:外键名称级,2026-11-07 增补) | 迁移链终态(按 `packages/database/drizzle/meta/_journal.json` 顺序扫 `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY` 与 `CREATE TABLE ... CONSTRAINT ... FOREIGN KEY`,并按序应用 `DROP/RENAME CONSTRAINT`)对 journal 末条 snapshot 的 `foreignKeys` 做名称级对照;身份键 = `name + columnsFrom 列序 + tableTo + columnsTo 列序`;未加引号标识符折小写、`public.` 前缀归一;迁移侧抽取复用门 350 `check-hand-migration-snapshot.mjs` 的 `extractAddedObjects` / `maskSql`,不复制第二份 SQL 解析 |
| 失败原因(维度 5) | 迁移链声明过 FK,而 TS/snapshot 侧已不再声明(会掉约束的单向面);反向(声明有·迁移无)仅信息级 |
| 退出码(维度 5) | 0 = 无差异或仅存量(本轮 warn-only 默认只打印不阻断);1 = `--strict` 下出现"迁移有·声明无";2 = journal / 末条 snapshot / `foreignKeys` 输入面取不到,不记绿 |
| 未判定(维度 5) | `DO $$ ... EXECUTE format(...)`、分区自动建表等动态 SQL 解析不到记"未判定",不折红;本轮不新建基线文件、不冻结任何数字 |
| 修复(维度 5) | 补 migration 与 snapshot 对齐(重生成 drizzle snapshot),或走显式允许差异登记;自测见 `node scripts/check-db-schema-drift.mjs --self-test`,CLI 夹具见 `scripts/tests/check-db-schema-drift.test.mjs` FK 名称级 5 例 |

### 第 4 项 check-stale-dist.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 防止 `packages/*/dist` 陈旧导致 `module not found` |
| 检测 | 对比 `packages/*/src` 的 export 与 `packages/*/dist` 的实际 export |
| 失败原因 | src 新增 export 但 dist 未重建 |
| 修复 | `pnpm --filter <package> build` 重建 dist |
| 跳过 | `--no-verify`(不推荐) |

### 第 4b 项 check-dist-encoding.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 防止 `packages/*/dist` 文件含 UTF-16 LE BOM 导致 Turbopack 解析失败 |
| 检测 | 扫描 `packages/*/dist/**` 下 `.js/.mjs/.cjs/.ts/.map` 文件前 3 字节 |
| 失败原因 | PowerShell `WriteAllText` 默认 UTF-16 LE BOM 编码(2026-07-19 admin-auth.js 踩坑) |
| 修复 | 用 `fs.writeFileSync(path, content, 'utf8')` 重写,或 `pnpm --filter <package> build` 重建 |
| 立规依据 | 2026-07-19 admin-auth.js 踩坑落地 |

### 第 4c 项 check-api-client-utf8.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 防止 `packages/api-client/src/endpoints/*.ts` 字节级 UTF-8 损坏 |
| 检测 | 扫描 `src/endpoints/*.ts` 字节序列,检测非法 UTF-8 continuation bytes |
| 失败原因 | 中文注释字符级丢失(如"内容 *"丢失换行符导致 source map vlq 异常,Turbopack rope 合并时 `invalid utf-8 sequence` build 失败) |
| 修复 | 重新从 git 历史恢复文件,或手动修复损坏字节 |
| 立规依据 | 2026-07-19 share.ts 损坏踩坑落地 |

### 第 5 项 lint-staged(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 对暂存文件运行 eslint --fix 和 prettier --write |
| 检测 | ESLint 规则违规 + Prettier 格式不一致 |
| 失败原因 | 代码风格 / lint 错误 |
| 修复 | 按 eslint 输出修复,或 `npx eslint --fix <file>` |
| 配置 | `lint-staged` 字段在根 `package.json` |

### 第 6 项 check-sanitizer-bypass.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 防止 `skipResponseSanitization` 被滥用导致 token 被脱敏为 `***` |
| 检测 | staged 文件中 `skipResponseSanitization: true` 的使用 |
| 失败原因 | 新增 `skipResponseSanitization` 未在白名单 |
| 修复 | 移除不必要的 sanitizer bypass,或加白名单(需 review) |

### 第 7 项 check-dedupe.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 防止依赖版本碎片化(同一依赖多个版本) |
| 检测 | `pnpm-lock.yaml` 变更时检查重复依赖 |
| 失败原因 | 新增依赖引入与现有版本不兼容的重复 |
| 修复 | `pnpm dedupe` 或统一版本 |
| 模式 | `--staged`(仅 `pnpm-lock.yaml` 变更时触发) |

### 第 8 项 check-api-routes.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 前端 ↔ 后端路由一致性(strict,0 缺失) |
| 检测 | 前端 `src/lib/*-api.ts` 调用的端点必须在后端 `apps/api/src/routes/*.ts` 注册 |
| 失败原因 | 前端调用了后端不存在的端点 |
| 修复 | 在后端补注册路由,或修正前端调用路径 |

### 第 9 项 check-safe-parse.mjs(warn-only)

| 维度 | 说明 |
|------|------|
| 用途 | 巡检 `safeParse` 静默忽略错误(Zod `.safeParse()` 后 `if (!success) return null`) |
| 检测 | 全量扫描 `safeParse` 调用,标记静默忽略的风险点 |
| 失败原因 | 无(始终 exit 0,只打印风险点) |
| 修复 | 建议:静默忽略改为 `throw new AppError()` 或日志记录 |

### 第 10 项 openapi-check.mjs(informational)

| 维度 | 说明 |
|------|------|
| 用途 | OpenAPI spec 存在性检查 |
| 检测 | `apps/api` 的 OpenAPI spec 文件是否存在 |
| 失败原因 | 无(始终 exit 0,info-only) |

### 第 11 项 check-rounded-full.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 容器圆角守门,禁止 `rounded-full`/`rounded-pill`/`9999px`/`50%` 用于容器 |
| 检测 | staged 的 `.ts/.tsx/.js/.jsx/.css/.scss` 文件匹配违规模式 |
| 失败原因 | 容器(卡片/面板/按钮/输入框等)用了纯圆 / 胶囊圆角 |
| 修复 | 改用规范圆角档位:`rounded-xs`(2px)/`rounded-md`(6px)/`rounded-lg`(8px)/`rounded-xl`(12px)/`rounded-2xl`(16px);4px `rounded-sm` 档已于 2026-11-26 删除 |
| 豁免 | `<img>` 头像 / Switch Thumb / Radio / `<=14px` 装饰点 / 红点底 / `animate-spin` |
| 详见 | [UI_GUIDELINES.md §3](./UI_GUIDELINES.md) |

### 第 12 项 check-delivery-report-consistency.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 交付报告一致性,防止"无后续建议"与"P1-P5/TODO"在同一份 `.md` 报告同时出现 |
| 检测 | staged 的 `.md` 文件含新增行(+)的章节,检查矛盾措辞 |
| 失败原因 | 报告同时声明"完整收尾"和"后续任务" |
| 修复 | 统一结论:要么"完整收尾无后续",要么列出 P1-P5 |
| 豁免 | 讨论 AGENTS.md §11 本身的章节 / 本守门脚本章节 |
| 立规依据 | [AGENTS.md §10](../AGENTS.md) |

### 第 13b 项 check-project-plan-size.mjs(warn-only)

| 维度 | 说明 |
|------|------|
| 用途 | 防止 `PROJECT_PLAN.md` 膨胀超过 50KB 导致 AI 上下文窗口撑爆 |
| 检测 | `PROJECT_PLAN.md` 文件体积 |
| 失败原因 | 体积 > 50KB(约 1250 行) |
| 修复 | 按 [AGENTS.md §1「完成即删」](../AGENTS.md) 把已结清的登记行整行删除(不留档、不写归档件、不留 `<!-- 已归档 -->` 占位注释);出口器 `scripts/live-doc-edit.mjs` 的写盘闸默认把翻勾转成删行(回退档 `LIVE_KEEP_CLOSED_ROW=1`),同题重复行归并走 `node scripts/plan-tasks-merge.mjs --heal --commit` |
| 阈值 | 50KB |

### 第 13c 项 check-project-plan-archive.mjs(已退役 2026-10-16,2026-10-29 摘净)

| 维度 | 说明 |
|------|------|
| 用途 | 曾判"归档精简操作误删已完成任务条目";归档机制已于 2026-10-16 退役、2026-10-29 从 HEAD 摘净(门体、其镜像测试与自动归档器一并移除),不得恢复 |
| 检测 | 无检测面:`scripts/guardian-runner.mjs` 只有 13b 注册条目,13c 条目已随机制删除;本节因此不再列出任何可执行命令 |
| 失败原因 | 不适用 —— 未接线的门不可能判红;若提交链上再出现 13c,说明退役件被当"本机纯新增"回流,按 [AGENTS.md §1「归档机制(2026-10-16 退役,此行为留痕)」](../AGENTS.md) 处置(删除回流件,不恢复旧命令) |
| 修复 | 无修复动作可执行。现行口径 = 结清即整行删除,不留档、不归档、不写占位注释;防误删那一维由守门 71 `scripts/check-plan-line-loss.mjs` 承接(未勾登记行照旧拦,已勾行出保护集、删之合法) |
| 立规依据 | [AGENTS.md §1「完成即删」](../AGENTS.md);历史残余见 tag `backup/archive-removal-2026-10-16`,旧口径逐字底稿见 `.ihui-agent/archive/AGENTS_trim-2026-10-28.md` |

### 第 15 项 check-api-migration-completeness.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 迁移完整性守门(M-63 落地,7 大类 29 子项) |
| 检测 | `--staged` 模式:仅当 `PROJECT_PLAN.md` 被 staged 时强制审计报告存在性 |
| 失败原因 | oauth_private_keys/agent_billings 表回退 / agents.ts 8 端点回退 / 25 处 100% 声明无证据 |
| 修复 | 补齐迁移证据,或确认无需迁移 |

### 第 17 项 check-input-border-var.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | CSS 颜色 token 嵌套守门,防止 `hsl(var(--xxx))` / `rgb(var(--xxx))` 嵌套 |
| 检测 | staged 的 CSS/TSX 文件匹配嵌套模式 |
| 失败原因 | Tailwind v4 `@theme` 把 `--color-*` 序列化为 `hsl()`,外层包裹变成 `hsl(hsl(...))` 非法,被浏览器静默丢弃 |
| 修复 | 直接 `var(--color-*)` 引用;需要透明度用 `color-mix(in srgb, var(--xxx) 60%, transparent)` |
| 立规依据 | 2026-07-19 登录框描边样式回归落地 |

### 第 18 项 check-native-title-tooltip.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 原生 title tooltip 守门,防止 HTML `title` 属性用于 hover 提示 |
| 检测 | `<Button title="...">` / `<button title="...">` / `<td|div|span|p|a|img title="...">` |
| 失败原因 | 用了原生 `title` 属性(浏览器原生样式与项目 `<Tooltip>` 不一致) |
| 修复 | 用 `packages/ui` 的 `<Tooltip>` 包裹 |
| 豁免 | `<Modal/Alert/StatCard>` 自带 title prop / `<Button asChild title>`(透传) / `<iframe title>`(a11y) |
| 立规依据 | 2026-07-20 hover 提示统一项目样式落地 |

### 第 19 项 check-staged-pollution.mjs(warn-only)

| 维度 | 说明 |
|------|------|
| 用途 | Staged 污染预警,防止多 agent 并行时误把其他 agent 改动一起 commit |
| 检测 | 启发式:staged > 10 文件 + 跨 ≥ 3 个一级子目录 → warn |
| 失败原因 | 无(始终 exit 0,只 warn) |
| 修复 | `git reset HEAD <file>` 取消暂存其他 agent 文件 |
| 配套 | `scripts/guard-push-other-agent-changes.mjs`(白名单模式,阻塞) |
| 立规依据 | [AGENTS.md §16](../AGENTS.md) 污染事故 |

### 第 20 项 check-tailwind-class-conflict.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | Tailwind class 冲突守门,防止 className 模板字面量 BASE/BRANCH 出现多套 size 类 |
| 检测 | `className={`base ${cond ? '' : 'other'}`}` 形式 + BASE/BRANCH `h-X`/`w-Y` 不一致 |
| 失败原因 | 后值覆盖前值,UI 实际渲染与设计意图脱节 |
| 修复 | 用 `cn()` 合并,或确保 BASE/BRANCH 不冲突 |
| 豁免 | 行内/上方一行 `// tailwind-class-conflict-allow` / 纯三元 / 纯字符串 / `cn()` 调用 |
| 立规依据 | 2026-07-21 M-64 修复同步立,PageIndicator `h-4/h-2` + `w-1.5/w-2` 冲突教训 |

### 第 21 项 check-multi-end-sync.mjs(warn-only)

| 维度 | 说明 |
|------|------|
| 用途 | 多端同步开发守门,检测 staged 文件跨端分布 |
| 检测 | 4 场景:纯豁免目录 pass / `packages/*` 未标注 warn / ≥2 端 pass / 1 端未标注 warn |
| 失败原因 | 无(始终 exit 0,只 warn) |
| 修复 | 在 `PROJECT_PLAN.md` 任务条目标注"平台独占"或"跨端:仅 X 端" |
| 立规依据 | [AGENTS.md §9](../AGENTS.md) 多端同步开发强制规则 |
| 详见 | [MULTI_END.md](./MULTI_END.md) |

### 第 22 项 check-readme-sync.mjs(warn-only)

| 维度 | 说明 |
|------|------|
| 用途 | README 对外能力同步守门:窗口内新增的对外能力,逐条问 `README.md` 有没有描述 |
| 检测 | 窗口起点 = 「`README.md` 最后一次被提交」与「滚动回看点(默认 -7d)」里**更旧**的一枚 ⇒ 取该窗口内新增的对外能力(后端端点走守门 8 的唯一提取式 `lib/route-registration-extract.mjs`;web 页面走 App Router `page.tsx`),逐条在 README 面找**路径身份**;三态:已覆盖 / 未判定(别称·写法不同)/ 未描述。2026-10-23 重做——旧判据只看 `git diff --cached` 且"README 在改动集里就 return 0",历史欠账结构上审不到 |
| 失败原因 | 现测「未描述」**超出棘轮额度**(`scripts/readme-sync-baseline.json`,现 125 枚)⇒ exit 1;基线件读不懂 / 取不到被审面 / 锚点解不出 ⇒ exit 2 未判定。warn 档,**不阻塞提交**(§12e:存量未清不许上 blocking) |
| 修复 | 按 `--json` 的 `gaps[]` 在 README 对应能力段补路径身份(如 `/api/goods/select`);清一批后跑 `--update-baseline` 把额度压下去(**只许降,抬不动**),额度归零才谈升 blocking |
| 豁免 | 纯内部重构 / 修复 / 测试 / 配置 / 文档 / 守门脚本本身。本门只验"路径身份出现过",§21 要求的功能说明 / 使用方式 / 所属端仍需人写,不得据本门全绿断言 README 已达标 |
| 立规依据 | [AGENTS.md §21](../AGENTS.md) 功能开发同步更新 README 规则 |

### 第 23 项 check-staged-files.mjs(info-only)

| 维度 | 说明 |
|------|------|
| 用途 | 打印 staged 文件清单,commit 前最后看一眼 |
| 检测 | 无检测,始终 exit 0 |
| 立规依据 | 与第 19 项互补:19 是跨端超阈值 warn,23 是无条件打印清单 |

### 第 24a 项 check-sidebar-width-consistency.mjs(阻塞)

| 维度 | 说明 |
|------|------|
| 用途 | 侧栏宽度一致性守门。**期望值唯一来源 = 几何档** `packages/design-tokens/src/geometry.js` 的 `drawerWidth`(140) / `sidebarMinWidth`(120) / `sidebarMaxWidth`(140) / `sidebarCollapsedWidth`(48,2026-12-31 李总再收窄 60→48)。校验五面:① `tokens.css` 的 `--sidebar-width` / `--sidebar-collapsed-width` ↔ 档(只认**顶层** `:root`,多个顶层 `:root` 取末次生效值);② `sidebar.tsx` 四枚常量必须**精确绑定**到指定档(`= rnGeometry.<档>`,或经解构别名等价),不得是数字/表达式/`Number()`,右值**跨行书写**同样必须整体可解;③ `sidebar/` 子目录**递归**扫描:任何宽度常量都必须接档,且不得用 `w-[Npx]` 类名写死(只在同行提到 sidebar/aside/drawer 时认,避免目录内徽标误红);④ `token-registry.ts` defaultValue ↔ `tokens.css`(缺条目 = 未判定,不是一致);⑤ 端内其它载体五处逐处认形态:`apps/web/app/layout.tsx` 首屏内联脚本、`apps/web/app/globals.css` 平板区间、`packages/ui-react/.../sidebar.tsx`、`apps/mobile-rn/src/components/Drawer.tsx`、`apps/miniapp-taro/src/components/DrawerComponent.tsx`(这几处无法 import 档常量,任一处回退成字面量都要判红) |
| 检测 | 绑定式解析(右值整体必须可解到档,不做"字符串出现过吗"的存在性检查,且按括号深度识别跨行续写)+ 子模块目录递归(2026-08-28 拆分后真实消费在 `sidebar/` 里,只看 barrel 等于只审声明面)+ 五载体形态核对。不一致 exit 1;几何档取不到/缺档、CSS 无该 token / 非 px 单位 / 只出现在媒体查询(非顶层 `:root`)、registry 缺条目、载体文件读不到 ⇒ exit 2「未判定」——**该行同时写 stderr**(`gate-failure-kind.mjs` 的 `detectUndetermined` 只认 stderr,只打 stdout 会被判成红,2026-11-07 实测修正) |
| 失败原因 | ① 多源漂移:展开宽度不一致导致首屏 CSS 预设 → JS 生效的宽度跳变闪烁;② `sidebar.tsx` 又写回 `const SIDEBAR_WIDTH = 160` 这类字面量,或写成 `= rnGeometry.drawerWidth + 40`(含**换行写**的 `+ 40`,旧版行内正则只捕第一段就判绿)⇒ 三端变回"数值碰巧相等而不同源"(实测后果:web 160 / RN 250 / 小程序 250);③ 删掉 CSS token 或换成 `10rem`、末尾再补一条 `:root{--sidebar-width:250px}` ⇒ 旧版只警告/取第一条判绿,现已改为未判定/末次生效;④ 首屏脚本回退成 `sn>=160&&sn<=180`、globals.css 回退成三连 `60px`、ui-react 复活 `w-[54px]`、RN 回退成 `Math.min(…, 250)`、小程序回退成 `rpx(250)` ⇒ 五处载体各自判红 |
| 修复 | 宽度只改 `geometry.js` 一处;`tokens.css` 是 CSS 无法 import JS 的**镜像值**,改档必须同步它(门会拦),改 `token-registry.ts` 后需 `npm run build`(packages/design-tokens)同步 dist |
| 立规依据 | 2026-07-22 立(design-tokens.css 200px vs sidebar.tsx 130px 跳变教训);2026-09-09 扩展(`--sidebar-collapsed-width` 漂移 54px vs 60 长期未被发现);2026-11-07 判据重写(机主要求「三端同一数字、改一处生效」——期望值从 tsx 字面量改为几何档,并把"引用"从存在性检查改成绑定式,扫描面从 barrel 扩到 `sidebar/` 全目录;三条绕过路径由独立证伪探针实测确认后逐个封堵) |

### 第 24b 项 check-port-registry.mjs(warn-only)

| 维度 | 说明 |
|------|------|
| 用途 | 端口注册表守门,检测 staged 文件中 `localhost:PORT` 引用 |
| 检测 | PORT 非 `88xx` → warn |
| 失败原因 | 无(始终 exit 0,只 warn) |
| 修复 | 按 [docs/port-management.md §3](./port-management.md) 端口分配规则使用 `88xx` |
| 豁免 | CI workflows / 测试默认值 / Docker 容器内部端口 / healthcheck / 第三方端口 |

### 第 16 项 条件 typecheck(阻塞,条件触发)

| 维度 | 说明 |
|------|------|
| 用途 | 防止"commit 通过但 push 失败"的循环 |
| 检测 | staged 文件涉及 `apps/web/` 时跑 `pnpm --filter @ihui/web run typecheck` |
| 失败原因 | apps/web typecheck 错误 |
| 修复 | 修复 TS 错误后再 commit |
| 立规依据 | f21dc473 commit 漏掉 import 的教训 |

### 第 16b 项 条件 database build(阻塞,条件触发)

| 维度 | 说明 |
|------|------|
| 用途 | 防止"schema 加字段但 dist 未重建导致运行时字段缺失" |
| 检测 | staged 文件涉及 `packages/database/src/` 时跑 `pnpm --filter @ihui/database build` |
| 失败原因 | database 包 build 失败(注意:typecheck 用 src 不报错,但 api 运行时用 dist 会字段缺失) |
| 修复 | 修复 schema 编译错误后 `pnpm --filter @ihui/database build` |
| 立规依据 | 0108 icon_svg 字段踩坑 |

---

## 3b. 跨端五门(288/290/291/292/298,2026-11-03 落地,均 blocking)

> 编号 = `scripts/guardian-runner.mjs` 注册 id(`id: '288'`/`'290'`/`'291'`/`'292'`/`'298'`);本节只记语义与出口,存量/计数一律现读(`AGENTS.md §0.1`)。

### 第 288 项 check-cross-end-component-props-parity.mjs(差值棘轮,不是绝对恒红)

- **判什么**:两端同名组件对的 props 键集与必选性。判据引擎在 `scripts/lib/component-props-parity.mjs`(门脚本零复算)。
- **存差键**:每对只记 `onlyRn` / `onlyMini` / `reqDrift` 三个集合;台账 `scripts/data/cross-end-props-parity-baseline.json` 登记当下账。
- **棘轮**:在册对的三个集合**只减不增**,新键 ⇒ 红并逐键点名;全新同名对带漂移进仓而未落账 ⇒ 红;键集缩小 = 向统一收敛 ⇒ 绿并可提示收紧台账。落账唯一出口 `node scripts/check-cross-end-component-props-parity.mjs --update-baseline`(不许静默入账)。
- **`mapped` 等价映射表**:`scripts/data/component-props-equivalence.json` 只收「同一语义槽位、两端命名不同」的键(event/content/style 三类);命中即归 `mapped`、从存差键剔除、不计存量(`scripts/lib/component-props-parity.mjs:184`)。**行为缺口不得入表**(一端真没有对应能力只能真实现或登记分叉台账);表条目增长必须与漂移键同轮减少,否则红;两端已自然对齐的条目记 `mappedStale` 供体检,不静默留白。
- **`not-applicable` 裁决档**(整对不构成对账对象):owner + expires + evidence(仓库内 `文件:行`,该行必须真是声明)+ why 四件齐全、未到期才生效。可裁 `undetermined`(把"没读到"显式裁决掉),也可裁"能量出但确非同物"的整对(后者至少 2 条证据覆盖双端);缺字段/过期/证据指空 ⇒ `invalid-not-applicable-ruling` 红,`--update-baseline` 冲不掉,只能显式撤销;不许拿它把单键缺口洗成"整对不适用"。
- **出口**:`node scripts/check-cross-end-component-props-parity.mjs [--staged|--json|--quiet|--self-test]`;应急 `HUSKY_SKIP_CROSS_END_PROPS_PARITY=1`。

### 第 292 项 check-plan-deferred-expiry.mjs(台账 `deferred@` 到期)

- **标记**:`deferred@YYYY-MM-DD(到期复评)` 里的日期是**允许继续挂着的最后一天**——当天不红,次日起红(`scripts/check-plan-deferred-expiry.mjs:10`);编号/owner 分别取 `scripts/lib/plan-task-index.mjs` 与 `scripts/data/plan-fields.jsonl`,本门不复制键名规则。
- **宽限**:`--grace N`(默认 0)把红线整体顺延 N 天,是"允许补复评的时间",不是"再挂 N 天"(`scripts/check-plan-deferred-expiry.mjs:15`)。
- **三态**:0 全未到期(汇总 `rows=N expired=M`)/ 1 到期未复评(逐条点名行号+编号+日期+owner+超期天数)/ 2 未判定(台账或侧车取不到、marker 日期非法、参数非法)。真出路只有两条:复评后续期,或结清摘行;**不许只删标记**。
- **出口**:`node scripts/check-plan-deferred-expiry.mjs [--as-of YYYY-MM-DD] [--grace N] [--staged|--worktree|--json|--gate]`;应急 `HUSKY_SKIP_PLAN_DEFERRED_EXPIRY=1`。

### 第 290 项 check-miniapp-interaction-hygiene.mjs(只判静态可证的死可点)

- **A1 blocking 假可点**(`scripts/check-miniapp-interaction-hygiene.mjs:15`):handler 是空实现(`() => {}` / `() => undefined` / `() => void 0` / `() => null` / 同文件可证的空函数名)、可点标签的 className 同时带 `pointer-events-none`、handler 字面量为 `undefined`/`null`。绝对零容忍。
- **A2 blocking 空端口**(`:23`):`onNavigate`/`onToast` 等端口被赋空实现(JSX 属性或对象字面量);端口名 import 门「端口等价层」的 `PORT_TYPE_DECLARATIONS`,端口表新增自动进射程,本门不另立清单。
- **A3 advisory 交互反馈缺失**(`:30`):可点 `View`/`Text` 既无 `hoverClass`、也无 `active:`/`hover:` 类变体,且 handler 无导航意图 ⇒ 只报数;`--strict` 才折进退出码。不上 blocking 的原因:静态判不出"外层已有反馈、内层只做命中区"的合法结构,判红就是拿误报逼人写冗余代码。
- **A4 advisory**(`:44`):`Taro.showModal` 无 `showCancel`/`cancelText`/`onCancel`,也无 `success`/`fail` 处理取消 ⇒ 用模态框做单按钮提示。
- **A3 挂账形态**:条目进 `scripts/data/miniapp-interaction-allowlist.json`,带 owner/expires/evidence/rationale/count;A3 条目的 `expires` 不得早于 `ADVISORY_MIN_EXPIRES`(`2027-01-31`)。判序:到期即红;现读多于认领 ⇒ advisory(未挂账);认领多于现读 ⇒ advisory(清单腐烂,复核后下调或删除);现读归零 ⇒ 可销账。**A3 可挂账,但挂账不是销账。**
- **出口**:`node scripts/check-miniapp-interaction-hygiene.mjs [--gate|--staged] [--json] [--strict] [--self-test]`;应急 `HUSKY_SKIP_MINIAPP_INTERACTION_HYGIENE=1`。

### 第 291 项 check-web-rn-copy-parity.mjs(web↔RN 可见措辞)

- **B1 blocking**:同屏 web 侧已走 i18n 键,RN 侧仍硬编码与该键 `zh-CN` 译文**逐字相同**的中文(JSX 文本节点或 `placeholder`/`title`/`accessibilityLabel` 等用户可见属性)。
- **B2 advisory**:两侧键不同(`K_rn ≠ K_web`)但译文逐字相同。
- **B3 同义键异值(`B3-synonym-drift`)**:B1/B2 只认逐字相等,同义换词与同族取值不同是**结构性盲区**;B3 按语义族 `SYNONYM_FAMILIES` 把不同键名的同义键配对,再用归一化(大小写/标点/术语/单位/占位符顺序)后的取值比较,分"硬编码值落在族内"与"两侧键同族异名"两路取证。
- **台账**:`scripts/data/web-rn-copy-diffs.json`。B1/B3 新增未挂账 ⇒ 红;B2 只 advisory;但三条 rule 的条目**过期/缺字段一律红**(账本纪律不因 advisory 档放松)。
- **出口**:`node scripts/check-web-rn-copy-parity.mjs [--gate|--staged] [--json] [--self-test]`;应急 `HUSKY_SKIP_WEB_RN_COPY_PARITY=1`。

### 第 298 项 check-staged-downgrade.mjs(旧 blob 回写)

- **判据**:暂存 blob **整 blob 逐字**等于该路径某枚祖先 blob、而 HEAD 已有更新版本 ⇒ 红,点名「路径 + 祖先 sha + HEAD oid」。祖先窗口默认回看 80 枚"改过该路径"的提交(`scripts/lib/ancestor-downgrade.mjs:30`);判据单源同文件,`gen-ui-mirror --apply` 写手侧前置复用(`downgrade=` 拒写)。
- **合法回滚**:提交正文行首写 `intentional-revert: <依据>`(大小写不敏感,依据去空白 ≥8 字符,`scripts/lib/ancestor-downgrade.mjs:33`、`:36`);行首才认,模板注释 `#` 之后不算(`:52`)。命中 ⇒ 放行并逐条留痕 `.ihui-agent/state/intentional-revert.jsonl`(留痕失败不影响放行)。空口"有意回退"不算。
- **出口**:`node scripts/check-staged-downgrade.mjs --staged`;应急 `HUSKY_SKIP_STALE_DOWNGRADE=1`。

---

## 3c. 跨端四把尺(299/300/301/329,2026-11-05 起落地,均 blocking)

> 编号 = `scripts/guardian-runner.mjs` 注册 id;判据唯一实现在各脚本头注与 `scripts/lib/**`;存量/读数一律现读(`AGENTS.md §0.1`)。

### 第 299 项 check-miniapp-shell-form.mjs(小程序「薄壳 vs 复制」实现形态)

- **判什么**:在册页面若在共享屏登记表/四形镜像声明里被声明为镜像/委托,却**没有真的 import** 共享壳(`@rn-shells/*` / `@ihui/rn-app/features/*` / barrel 同名屏)⇒ 判为复制页。新增复制页即红,存量 93 页走 `scripts/data/miniapp-shell-copy-ledger.jsonl` 棘轮(纯复制 81 / 有本地改动 12)。
- **面**:默认 HEAD、`--staged` 索引、`--worktree` 人工逃生舱;台账读工作树。映射/在册页读不到 ⇒ exit 2 点名,不折绿。
- **出口**:`node scripts/check-miniapp-shell-form.mjs [--staged|--worktree|--json|--explain|--self-test|--emit-baseline]`;应急 `HUSKY_SKIP_MINIAPP_SHELL_FORM=1`。

### 第 300 项 check-api-endpoint-delta.mjs(API 端点「端内直拼」差异台账)

- **判什么**:三端 `src` 内的 `/api` 路径字面量/模板串/常量透传,按端与共享端点清单做差集;端内独有前缀未登记 ⇒ 红,新登记行必须带 `verdict`(非 pending)+ owner + reason(≥10 字);识别不了的调用点记「未判定」并计数,不当成「没有」。
- **面**:默认 HEAD、`--staged` 索引;共享真相源 `packages/api-client/src/endpoints/**`;台账 `scripts/data/api-endpoint-delta-ledger.jsonl`(存量 119 行全 baseline,逐条待裁决,不批量白名单)。
- **出口**:`node scripts/check-api-endpoint-delta.mjs [--staged|--json|--explain|--self-test|--emit-baseline|--depth N]`;应急 `HUSKY_SKIP_API_ENDPOINT_DELTA=1`。

### 第 301 项 check-web-mp-route-carriers.mjs(web ↔ 小程序共享屏承载路由)

- **判什么**:共享屏的 web 路由在小程序侧是否真有承接路由;缺承载 / 路由不存在 / 别名冲突 ⇒ 红,认不出的单列「未判定」。基线读数(现读):272 屏 / 承载 253 / 缺承载 0 / 路由不存在 0 / 未判定 1 / 合法 18 / 别名 1 / 冲突 0。
- **面**:`apps/web/`、`apps/miniapp-taro/src/app.config.ts`、`packages/app/src/features/`、`scripts/data/web-rn-screen-map.jsonl`、`scripts/data/cross-end-screen-registry.json`、`scripts/data/web-mp-route-carrier-{ledger,legal}.jsonl`。
- **出口**:`node scripts/check-web-mp-route-carriers.mjs [--staged|--gate|--json|--explain|--self-test]`;应急 `HUSKY_SKIP_WEB_MP_ROUTE_CARRIERS=1`。

### 第 330 项 check-cross-end-route-contract.mjs(全量 Web↔小程序路由契约;原 329 因皮肤门占号迁 330)

- **判什么**:932 条 Web 功能路由逐条归入唯一承载体(`mini-native`/`mini-native-direct`/`mini-native-own`/`mini-webview`/`rn-only`/`rn-pending`/`web-only`);出现未分类、承载缺账、小程序路由不存在或门户页缺失 ⇒ 红。`rn-only` 62 条去重 51 屏,已全部逐屏裁决(41 屏落 `cross-end-rn-only-verdicts.jsonl` 平台差、10 屏沿用既有 `not-applicable`),0 屏待审;`mini-native-direct` 10 条是小程序直接 import RN shell 的真实承载、`mini-native-own` 14 条含 `memory/new → pkg-mirror2/memory/index` 人工复核页、`community` 1 条是待验收,不冒充共享屏全量承载。`rn-only` 未裁决屏也会判红,防止新路由绕过复核。
- **面**:默认 worktree、`--staged` 索引;读 `web-rn-screen-map.jsonl`、`cross-end-screen-registry.json`、`web-mp-route-carrier-{ledger,legal}.jsonl`、小程序 343 页清单。契约产物 `cross-end-route-contract.jsonl`/`-summary.json`/`-rn-only-review.json` 与当前面必须同代;新增 `cross-end-rn-only-verdicts.jsonl` 为逐屏平台差单一真相源。
- **RN 深链子检查(I-04)**:`--check` 会再跑 `node scripts/generate-rn-linking.mjs --check`,要求契约中 `rn != null` 的 300 行全部能生成到 `apps/mobile-rn/src/navigation/linking.screens.generated.ts`,现读 `300/300 → 239 屏 + 60 alias / 0 未解析`。生成文件过期、人工覆盖缺失或任一契约行解析不到屏都会让 330/330p 判红。300/300 只证明机械可达,不证明 5 个无参 alias 的业务详情态已验收。
- **出口**:`node scripts/check-cross-end-route-contract.mjs [--write|--check|--json|--staged|--head]`;`--check` 同时校验 62 条 rn-only 的 51 屏逐屏复核清单(含 0 屏待审)和 `cross-end-rn-only-verdicts.jsonl` 的 verdict 白名单。pre-commit 面编号 `330`,push 面编号 `330p`(同脚本、同判据,避免 runner 同号冲突);`--push-gate --only=330p` 可单独复跑。应急 `HUSKY_SKIP_CROSS_END_ROUTE_CONTRACT=1`。

### 第 331 项 check-control-height-tokens.mjs(控件高度唯一 token;pre-commit 331 / push 331p)

- **判什么**:共享屏(`packages/app/src`)、RN 壳(`apps/mobile-rn/src`)、`packages/ui-native/src` 里按钮/输入/chip/分页器等单行控件的 style 块,出现 `height` / `minHeight` 裸数值即红;必须写 `rnControlHeight.<mini|compact|regular|medium|touch>`(单一源 `packages/design-tokens/src/control-height.ts`)。多行输入(`maxHeight` / `textAlignVertical` / `numberOfLines`)、富文本、取色盘、开关轨道、图片按钮按显式规则豁免,不做一刀切。
- **面**:默认 worktree、`--staged` 索引;门体自带 `--self-test`(8 个正反样本)满足单门直跑预检。现读 `CONTROL_HEIGHT_TOKEN=PASS (0 raw numeric control heights)`。
- **出口**:`node scripts/check-control-height-tokens.mjs [--staged|--worktree|--self-test]`;H5 实拍复验 `node scripts/verify-control-height-h5.mjs`。提交面编号 `331`,push 面编号 `331p`;应急 `HUSKY_SKIP_CONTROL_HEIGHT=1`。

### 第 332 项 check-typography-tokens.mjs(字体排版唯一 token;pre-commit 332 / push 332p)

- **判什么**:共享屏(`packages/app/src`)、RN 壳(`apps/mobile-rn/src`)、`packages/ui-native/src`、共享 UI spec(`packages/shared/src`)、小程序(`apps/miniapp-taro/src`)、Web(`apps/web/app` + `apps/web/src`)、`packages/ui-react/src`、扩展端(`apps/extension/entrypoints`)里再出现 `fontSize` 裸数值 / px / rpx 字面量 / `rpx(n)` / `toUnit(n)` / JSX `fontSize={字面量}` / 三元里的 `'Npx'` / Tailwind 任意 `text-[Npx|Nrpx|Nrem]` / 未映射的 `text-7xl|8xl|9xl` / CSS 裸 `font-size: Npx|rpx|rem|em|%|pt`、`font-weight` 数字/关键字、`font-family` 裸栈、`font-style` 关键字、TS/TSX 字符串内联 CSS 的 `font-size: N…`、`font-weight: N|bold`、`font-family:` 裸栈、`font: Npx/…` 简写、`const *_FONT* = 数字`、`fontWeight` 数值或 `'bold'` / `'normal'`、`fontFamily` 字符串、`fontStyle` 字符串、`fontSize: rnGeometry.text*`,即红。唯一源:字号 `rnType` / `taroType` 的 18 档、字重 `FONT_WEIGHTS`(300–800)、字族 `RN_FONT_FAMILIES`(`sans` / `mono` / `monoIos`)、字形 `FONT_STYLES`;Web/扩展端 Tailwind 标准字号类由 `styles/tailwind-text-aliases.css` 的 `--text-xs|sm|…|6xl → --text-*` 别名锁住,RN/小程序标准字号类由 `tailwind-preset.js` 的 `fontSize` 10 档映射锁住。
- **字形盒**:图标/emoji/头像首字母/logo/装饰序号不是文字号阶,统一走 `GLYPH_BOX_SIZES`(RN/共享屏)与 `var(--glyph-*)`(小程序/CSS)、`--glyph-decor-*`(Web 装饰序号);`@font-glyph` 仅保留人工标注,字形盒豁免读数为 0。
- **其它文件级标注**:`@font-doc` 用于 PDF/PPTX/证书/分享图/导出 HTML/独立打印面保真;`@font-display` 品牌展示字族;`@font-config` 外观枚举;`@font-runtime` 代码编辑器/外观面板字号上下限;`@font-fallback` 独立错误页系统字体;`@font-ios` Safari 输入框 ≥16px 防缩放。`@font-face` 字体资源元数据不判。
- **面与档位(2026-12-10 收口)**:默认 HEAD、`--staged` 索引、`--worktree` 人工排查;三者一律按「**逐文件对锚点棘轮**」判——锚点 = 被审面的父面(HEAD 面锚 `HEAD^`,`--staged`/`--worktree` 锚 `HEAD`),只有「该文件现读数 > 锚点读数」才算新增并判红,存量只报数(AGENTS §5/§12e,存量不为零的判据不得挂成 blocking)。要看清账进度走 `--full` 全量档:任何裸值即红,人工审计用,不进提交链。门体自带 `--self-test`(60 个正反样本,含 6 条棘轮样本)。现读 `TYPOGRAPHY_TOKEN=PASS (新增 0 处;存量 58 处按文件对 HEAD^ 棘轮只报数)`。
- **出口**:`node scripts/check-typography-tokens.mjs [--staged|--worktree|--full|--self-test]`。提交面编号 `332`,push 面编号 `332p`;应急 `HUSKY_SKIP_TYPOGRAPHY=1`。
- **关联小程序构建边界(2026-11-28)**:`apps/miniapp-taro/config/expo-native-boundary-plugin.ts` 在 h5/mini 两段 `webpackChain` 拦截真实 `node_modules/expo-modules-core/`,报出 issuer + request 并中止;新增 Expo 依赖必须走 `src/rn-compat/*` 承载面 + config alias,不得把未编译 TS 拖到产物阶段。单测 `apps/miniapp-taro/tests/expo-native-boundary-plugin.test.ts`。

### 第 343 项 check-web-button-single-source.mjs(Web 按钮单一基座;pre-commit 343 / push 343p)

- **为什么要有这条门(2026-12-11 现读)**:`apps/web` 里 `<Button>` 3595 处(导入分布在 1235 个文件,几乎全走 `@ihui/ui-react`),同时并存 **1922 处裸 `<button>`(770 个文件),其中 0 处接过 `buttonVariants` 基座**,1332 处自带「内边距 + 圆角 + 底色/描边 + 高度」四件套——等于各自手搓了一套按钮。两套并存 ⇒ 圆角/间距/悬停/禁用/聚焦环逐页漂移。此前没有任何门拦过裸 `<button>`,所以新页面想怎么写就怎么写,这是"按钮不统一"的机制根因。
- **判什么**:`apps/web/app` + `apps/web/src` 的 `.tsx`(排除测试/快照)里,裸 `<button` 标签(花括号感知解析完整开标签,跨行也认)同时满足「未出现 `buttonVariants`」+「className 文本命中按钮外观四件套 ≥3 类」(pad `px-*/py-*/p-*`、radius `rounded*`、surface `bg-*/border*`、size `h-*/py-*/min-h-*`)⇒ 红。图标按钮(`grid h-8 w-8 rounded-md hover:bg-*`)会命中 3 类而判红,**这是故意的**:统一出路是 `<Button size="icon" variant="ghost">`。
- **放行**:`<Button>` 组件本身、无 className 的结构性按钮、只挂 1–2 类的、以及元素上一行写 `button-exempt: <原因>` 的行内豁免(逐行生效)。
- **第二判据「裸 focus-visible:outline」(2026-12-11 立,2026-12-12 收窄并清零)**:声明了 `focus-visible:outline` 但**不带 style 词**(`-solid`/`-none`/`-dashed`)即红。成因是 `cn()` 背后的 tailwind-merge 把裸 `outline` 与 `outline-2` 归进同一冲突组,后者胜出 ⇒ 类被吞掉、`outline-style` 落回默认。真浏览器实测:交给 twMerge 的 `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus` 出来只剩后三项。**2026-12-12 实测驱动收窄**:twMerge 只作用于**经过它**的字符串 —— 落在 `cn()/clsx()/twMerge()/cx()/classNames()` 实参里的才算缺陷;直接写在原生标签 `className="…"` 字面量上的裸 `outline` 不经 twMerge,浏览器照常画环,是**正常工作**的写法。此前一刀切把 271 处里的 144 处字面量也算缺陷,等于逼人改一段没坏的代码(AGENTS §0「重交付结果」的反面)。现判据三档:① 命中落在 wrapper 调用圆括号内 ⇒ 判缺陷;② 落在**原生标签**字面量 ⇒ 放行;③ 落在**非本仓已知组件**(大驼峰)字面量、或静态读不准是否经 wrapper ⇒ 单列 `FOCUS_BARE_OUTLINE_SUSPECT=INFO`,**不计入红**但列清单靠人工复核(AGENTS §10 失效方向:宁可多问一次,不可多放一次误红)。只有 `Button`/`TapTarget`/`IconButton` 三个**本仓已知内部 `cn(variants, className)`** 的组件,才把它们的字面量 className 判红。**53 处真缺陷已于本日全部改为 `outline-solid`**(40 文件,可访问性修复:焦点环此前在这 53 处根本没画出来)。**同日再补一层「变量字面量逃逸」追踪**:命中行是 `const X = '…裸 outline…'` 时,命中行本身不在 wrapper 内,但若 X 在文件别处落进 `cn(X, …)` 的实参,一样会被吞 —— 实测样本 `a2a/page.tsx` 的 `textareaClassName` 只在 `cn(textareaClassName, 'font-mono')` 一处使用,那一处焦点环此前就没画出来;`admin/gen-ui/ai/page.tsx` 的 `AREA_CLASS`、`business-form-card.tsx` 的 `INPUT_CLASS` 同型。这一层又挖出 **8 处真缺陷**(6 处变量 + 2 处常量),全部改为 `outline-solid`。做法是取命中行往上 4 行内最近的 `const/let` 变量名,在全文件做括号配对,看它有没有出现在 `cn/clsx/twMerge/cx/classNames` 的实参里。现读 `FOCUS_BARE_OUTLINE=PASS (新增 0 处;存量 0 处)` + `SUSPECT=INFO 95 处`,self-test 25 例。
- **面与档位**:默认 HEAD、`--staged` 索引、`--worktree` 人工排查;三者一律按「**逐文件对锚点棘轮**」判——锚点 = 被审面的父面(HEAD 面锚 `HEAD^`,`--staged`/`--worktree` 锚 `HEAD`),只有「该文件现读数 > 锚点读数」才算新增并判红,存量只报数(AGENTS §5/§12e)。`--full` 全量档任意自搓按钮/裸 outline 即红(人工清账用,不进提交链);`--list` 打逐条明细。门体自带 `--self-test`(21 个正反样本,含 5 条棘轮样本与 4 条裸 outline 样本)。现读 `WEB_BUTTON_SINGLE_SOURCE=PASS (新增 0 处;存量 511 处)` + `FOCUS_BARE_OUTLINE=PASS (新增 0 处;存量 271 处)`。
- **出口**:`node scripts/check-web-button-single-source.mjs [--staged|--worktree|--full|--list|--self-test]`。提交面编号 `343`,push 面编号 `343p`;应急 `HUSKY_SKIP_WEB_BUTTON_SINGLE_SOURCE=1`。
- **棘轮判据单源**:`countByFile` / `compareWithAnchor` 唯一实现 = `scripts/lib/ratchet-by-file.mjs`,门 332 与门 343 共用(AGENTS §6,禁止各写一遍)。
- **存量分档与迁移台账(2026-12-11 现读)**:全部裸 `<button>` 按「可迁移性」归档,可无损迁移的四档已于本日清完,其余由差值棘轮兜住(存量只报数,新增 0 才算绿):

  | 档 | 判据 | 现读 | 处置 |
  |---|---|---|---|
  | 无外观可点层 | 命中形状 ≥3 但无常驻底色/描边(仅 `hover:`/`transparent`) | 310 文件 309 覆盖 | ✅ 迁 `<TapTarget>`,只注入焦点环与禁用态 |
  | 实底 CTA 档 | 常驻 `bg-cta` + `text-cta-foreground` | 59 处 / 47 文件 | ✅ 迁 `<Button>`(default),className 原样保留 |
  | 描边档 | 静态 className + 整框描边 + 常驻内边距 + 无实底 + `hover:bg-*` | 65 处 / 40 文件 | ✅ 迁 `<Button variant="outline">` |
  | 墨档主按钮 | 常驻 `bg-primary` + `text-primary-foreground` | 3 处 | ✅ 迁 `<Button>`(default),取值与 cta 全等、语义归位 |

  不迁的四档(登记理由,不属遗漏):① **动态 className**(`cn()`/字符串拼接/模板插值,26 处)——外观在运行时才确定,静态判据不可靠;② **语义色**(`amber/red/sky/rose` 等,19 处)——语义状态按钮(警告/成功/危险态),非通用档,强行归一反而丢信息;③ **形状命中但语义非按钮**(tab 下划线、master 主题色小 chip,3 处);④ **有意不引组件库**(如 `registry-approval-confirm.tsx` 头注写明"避免总管页拖着整套组件图编译",1 处)。
- **第三批补漏:开标签截断缺陷修正(2026-12-11,存量 1325 → 511)**:前两批迁移器用 `src.indexOf('>', start)` 取开标签,凡按钮带 `onClick={() => ...}` 就被箭头函数的 `>` 提前截断、className 读不全而漏迁。改用门同款花括号/引号/递归深度感知的 `tagEnd()` 后重扫,补迁 **描边档 87 处 / 34 文件**(20 + 67,border 档从 231 降到 144)、实底 cta 20 处、ghost 1 处、图标 1 处。**教训(已入本档)**:判定用的 `maskComments`(`scripts/lib/code-mask.mjs`)会把注释整体删掉(实测单文件短 1608 字节),只能用于判红不能用于索引回写;回写必须自写等长掩码(注释位替换为空格、保留 `\n` 与总长),否则索引错位会把整段 JSX 写坏——本日一度写坏 16 个文件并波及 2 个他人文件,已全部修复。
- **描边档剩余 144 处的构成(不迁,登记理由)**:master 主题专属色板 55 处(`border-master-line`/`bg-master-surface`/`text-master-ink-*`,该域有独立色源,迁 `Button` 会丢色)、remote 沉浸工具条 29 处(见下条豁免)、灰底与选中底 45 处(`bg-muted`/`bg-accent`,是标签与菜单项而非按钮)、`gen-app` 宿主壳 8 处(该域有独立约定,门 `EXCLUDE_RE` 外)、其余 7 处(`card-row` 卡片行 / `absolute` 浮层)。
- **语义色档 36 处实底按钮(2026-12-12 已解)**:`bg-red-500|600`、`bg-green-600`、`bg-amber-500|600`、`bg-violet-600`、`bg-sky-500` 等实底 + `text-white` 的真按钮,`Button` 原只有 `default/secondary/destructive/outline/ghost/link` 六档,**没有 success/warning/ai 档**。真解是扩基座而非逐处特判,已落:`tokens.css` 补 `--color-brand-ai`(#7c3aed,取 violet-600,与既有 6 处实底逐字相等)、`button.tsx` 加 `success`/`warning`/`brand-ai` 三档(底色前景取自既有 `--color-success`/`--color-warning`/新 `--color-brand-ai`),同笔立 `icon-lg` 36×36 档收编 `h-9 w-9` 覆盖。已迁 14 处 / 12 文件。**刻意保留 3 处**:`registry-approval-confirm`(文件头注写明"总管页避免拖入整套组件图编译",已补行内豁免)、`auto-topup-settings`(`<button` 在 `cn()` 里静态读不到底色)、`byok-wizard`(`fixed` 悬浮条,非按钮语义)。`tokens.css` 的 `@theme` 段由 sync 脚本派生,但该脚本只补 `:root`/`.dark` 区尾、**不补 `@theme` 新键**,本次 `--color-brand-ai` 在 `app.css` 的 `@theme` 段是手补的(与源头逐字等值),后续新增令牌需注意同一缺口。
- **剩余 437 处的逐档定性(2026-12-12 现读,穷尽结论)**:① `dyn 203` —— 全部是 `cn(...)` 多参或模板插值,内容为 tab/语言/周期切换的**运行时选中态**(`status === tab.value ? '…' : '…'`),外观取决于状态,静态判据不可靠,不迁;② `other 84` —— 形状命中 <3 类,其中最大一族是**墨档反白**(`bg-foreground text-background`,9 处)与深色域按钮(`bg-slate-900`/`bg-black`/`bg-white`)。**墨档 ≠ CTA**:亮档 #0a0a0a/#f5f5f5 对 cta #000000/#ffffff 近似、暗档 #fafafa/#242424 对 #ffffff/#000000 差距明显,迁 `default` 会改暗色观感,故不迁;③ `semantic 39` —— 淡底语义徽章(`border-destructive/40 bg-destructive/10 text-destructive`),是状态标记不是按钮;④ `border 145` —— master 专属色板 55 / 灰底选中底 45 / gen-app 8 / 其余 37(remote 29 已由文件级豁免摘除);⑤ `ghost 26` —— 卡片行、暗色域小图标钮、小徽章;⑥ `icon 8` —— `absolute` 浮层角标、圆形钮、`h-5`/`h-6` 紧凑档(门 361 已豁免);⑦ `cta 2` —— 位于含他人未提交改动的文件。**判定:web 端静态可无损迁移的裸 `<button>` 已全部迁完**。
- **文件级豁免两度被并发 merge 覆盖 + 三处口径 bug(2026-12-12 教训)**:`button-exempt-file:` 这套机制**落地过两次都被并发会话的 merge 覆盖回旧版**(提交 `b7e5969716d2`、`63bd412fd2ac` 都推上去了,但 HEAD 里的门脚本又变回只有行内 `button-exempt:`);判断是否还在的唯一可靠办法是 `git show HEAD:scripts/check-web-button-single-source.mjs | Select-String 'button-exempt-file'`,不是看工作树。**重建时自测连抓三个真 bug**:① 原因是多行注释、`@期限` 写在块尾,而首版只截 `[^\n]*` 单行 ⇒ 期限漏读、整文件永远不豁免(remote 69 处白挂两轮就是这么来的);② 只取注释行不行,标记本体所在行不以 `//` 开头,得无条件收下第一行;③ 算原因长度前没摘掉 `button-exempt-file:` 这 18 个字符,导致"只写了 @期限、没写原因"也蒙混过关。三处已全部修好,self-test 从 25 例加到 **29 例**(4 条专测文件级豁免:块尾期限 active / 无期限 none / 过期 expired / 无原因 none)。**修好后存量从 506 降到 437**,remote 两文件 69 处才真正从存量里消失。
- **RN 侧按钮现状对账(2026-12-12 现读,结论:不需要同型门)**:扫 `packages/app/src`+`apps/mobile-rn/src`+`packages/ui-native/src` 共 945 个 `.tsx`,带 `className` 的可点标签 149 个(含 `TouchableOpacity`/`Tappable`/`Pressable`/`Button`),其中**只有 8 个写固定高度**(7 个 `h-9`、1 个 `h-[70%]`,且 `h-9` 那一批就是 36px 主行),**109 个用 `py-*` 撑高度**、127 个带 `rounded`。RN 无 CSS 文本高度确定性,用内边距撑高是平台正确写法,web 的「固定高度 size 档」判据**不适用**(硬搬会把 109 处逼成 8 个固定档,是为形式牺牲弹性)。`py-*` 档位分布:`0.5/1/1.5/2/2.5/3` 共 173 处,换算 2/4/6/8/10/12px **全部落在 2px 栅格上**(与 `spacing` 档 `[0,2,4,6,8,10,12,14,16,20,24,32,40,48,64]` 同源),不构成"脏值"。**故 RN 侧不立按钮尺寸门**;跨端一致性由门 128(UI parity)与门 342(RN 底色分层)、门 273(按压档)承担,已全绿。
- **图标按钮两档制(2026-12-11 修订,同日入库)〔历史档,已被 2026-12-13 五档归一取代 —— 现行口径见本项末条「图标按钮归一收官」;本条保留原貌以留判断链,勿按它立新档〕**:`packages/design-tokens/src/icon-button.ts` 的 `ICON_BUTTON_SIZES` = `default` 32×32 / `compact` 24×24(行内紧凑,只用于表格行、嵌套项、密集列表);20px/16px 须收编进这两档、不得新起第三档。判据:现实有 24px 56 处 / 20px 20 处 / 16px 12 处,一刀切 32px 会把紧凑容器整体撑宽(坏影响)。`ui-react` 的 `IconButton` 相应接受 `size?: 'default' | 'compact'`,图标尺寸随档。
- **同批副作用修复:Button 高度类收口(2026-12-11,门 361 归零)**:上表四档迁移采用「只换标签名、className 原样」策略,`<button>` 上原有的 `h-7/h-8/h-9` 搬到 `<Button>` 上后触发门 361(`check-button-height.mjs`,Button 禁止 className 覆盖高度)。当日 20 处全部收口到 size 档(`h-7→xs` / `h-8→sm` / `h-9→default` 后删除裸类),并在 `realtime-voice-dialog.tsx` 把 72px 圆形语音主钮还原为原生 `<button>`(非标准档,门对原生自绘豁免,行内 `button-exempt` 已登记)。现读门 361 **0 违规**(扫描 3526 个 tsx/jsx)——该门为全量拦截制,归零后任何人新增 `h-*`/`w-*` 覆盖立即红。
- **沉浸工具条豁免(2026-12-11 登记,**2026-12-12 升级为文件级**)**:`apps/web/app/(main)/remote/page.tsx`(58 处)与 `apps/web/src/components/remote/RemoteConsole.tsx`(11 处)属远程控制台专用视觉域——`font-[weight:inherit]` 继承字重、`border-white/30` 半透明白描边、`hover:bg-white/10` 半透明悬停、`max-md:` 响应式变体(`hidden`↔`inline-flex` 切换,**Button 基座是 `inline-flex`,迁入会盖掉 `hidden`**)、画布浮层绝对定位;61 处里 90% 是 `'…' + (cond ? 'a' : 'b')` 的运行时拼接,静态判据读不到完整外观。**此前用的是文件头 `button-exempt:` 行内标记,而门 343 的豁免是逐行生效(只认当前行与上一行),文件头注释对远处按钮根本不生效** —— 58 处一直挂在"存量"里从未真正豁免,这是 2026-12-12 复核发现的口径缺陷。已给门补**文件级豁免** `button-exempt-file: <原因> @<YYYY-MM-DD>`,`fileExemptState()` 判定三态:`none`(不豁免)/`active`(未到期放行)/`expired`(到期后按普通文件判红),**没写 `@期限` 一律不算豁免**,从而不会变成永久逃生舱(AGENTS §7)。两文件头已改文件级登记、复核期限 `@2027-06-30`;`--full --list` 现读已不再计入这两文件。
- **8 个二级导航 pill 的胶囊违规已改档(2026-12-12)**:`apps/web/src/components/{community,content,gen-app,inbox,knowledge,news,pricing,skills}/*-subnav.tsx` 八份 `PILL_BASE` 都写 `borderRadius: 999`,三条件全中(盒形只取自身属性区 / 非正方盒 / 短边 31.5px ≥ 16px)⇒ 正是 AGENTS §4 明令「胶囊判红」的那一型,门 77 的 B9 判红是对的。**改法是回到既有半径表、不给 tab pill 另开口子**:`borderRadius: 999` → `borderRadius: 'var(--radius-lg)'`(8px),与项目既有 `theme-card.tsx` 的写法同源、走令牌不写字面量。**为什么不新开 pill 角色**:AGENTS §4 的定档是"半径一刀切 ≤2xl",给 tab 单独加一个 `pill` 角色等于在半径角色表里加一档只服务 8 个文件的口子,而 `RADIUS_ROLES` 的规矩是"新增角色必须同笔有消费方"——8 个文件能算消费方,但语义上 pill 属"容器形状"、不是"角色档",开进去会让下一个人误以为胶囊在容器上也被允许。改完门 77 **违规 0 处(新增 0)**、门 11 容器纯圆 rc=0。这 8 份是 `2693f68f8`(admin 后台新目录收编)带进来的,改前工作树干净、无夹带他人改动。
- **`border` 形状档定性:域内紧凑描边操作按钮,出路是域内薄壳而非通用 variant(2026-12-12)**:门 343 存量里 `border` 一档现读 145 处 / 76 文件,按目录归组为 `src/components` 86 / `app/(main)` 51 / `src/gen-app` 8;其中 `app/(main)` 的 29 处是 remote 控制台(已文件级豁免),净剩 116 处。**这一档的共同形态**:`rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-badge|caption`,即高度由上下内边距撑出、色彩走各域自己的语义令牌(`master-line` / `master-surface` / `master-ink-muted` / `master-gold` / `master-red-soft`)。**为什么不直接迁 `<Button>`**:通用 `Button` 的 variant 表里没有 master 语义色,硬塞等于把域色搬进通用基座,破坏单一色值源;而尺寸上这些是靠 `py-*` 撑高、与 size 档的固定 `h-*` 不是同一套度量,替换后密集列表的行高会整体变。**正确出路**:每个域立一层薄包装(如 `MasterOutlineButton = (p) => <Button variant="outline" size="xs" className={域令牌} {...p}/>`),域内逐处换用它——既收进统一基座、又保住域视觉与行高。**本轮不做**:master 目录是总管改版并行会话的主战场,60+ 处 / 20+ 文件的一次性重写会与在飞改动互撞;`border` 档现按存量只报数,门 343 只拦新增。台账在此点名出路,接手的会话照此模板推进即可。

- **语义控件豁免:role 不是按钮,是判据原先看不见的第三类(2026-12-12 立,本轮审查判据本身时发现)**:`scanTsx` 只看 className 命中几条形态规则,**完全不看 `role`** —— 于是 `role="switch"` 的开关、`role="menuitem"` 的菜单项、`role="tab"` 的页签全被算成"自搓按钮"。这三类换成 `<Button>`(它渲染 `button` 且不带这些 role)**会破坏 WAI-ARIA 语义**:读屏器不再报"开关/菜单项",菜单的上下键导航失效。**这是正确性要求,不是为消红放宽** —— 被豁免的每一处换成 `<Button>` 都是错的。
  已补 `SEMANTIC_ROLE_RE`(switch / tab / menuitem / menuitemcheckbox / menuitemradio / option / radio / checkbox / separator / slider / treeitem),`role="button"` **不在豁免内**(那本来就是个按钮,该走基座)。
  **量数要说实话**:源码里这类裸 `<button>` 约 103 处(`add-menu-popover` 30 / `sub-agent-task-tree` 12 / `TagsView` 9 / `permission-mode-popover` 7 / `tool-approval-dialog` 7 / `message-input` 6 …),但其中多数 className 本就不到 3 条形态规则、压根没被计入 ⇒ **豁免后存量只从 320 降到 312**,不是"砍掉三成"。把 103 当成可降量会得出错误结论。
  **落地过程自纠一笔**:首版把正则写进文件时被模板字符串吞了反斜杠(`\b` 变成退格符、`\s` 变成字母 s),两个新自检用例当场抓到(37 例,PASS);没有那两例,这个豁免会静默失效、存量一个都不会降 —— 这就是「判据改了自检必须同步」的用处。
- **第 4 层判据:导出常量的跨文件逃逸(2026-12-12 立,self-test 29→32 例)**:同文件的「变量字面量逃逸」靠 `owningVarName` 往上 4 行找 `const`,但**看不到「A 文件定义、B 文件 `cn()` 使用」**——而 B 文件那一处一样会过 twMerge、焦点环一样被吞。更隐蔽的是**常量常住在 `.ts`**(`lib/composer-menu-row.ts`),而焦点判据的 `FILE_RE = /\.tsx$/` 把它整族排除在外。**实测两处真缺陷**:① `message-item-parts.tsx` 的 `ACTION_BTN_CLASS` → 被 `message-feedback-actions.tsx:116`、`message-more-menu.tsx:68`、`MessageItem.tsx` 三处的 `cn(ACTION_BTN_CLASS, …)` 使用;② `lib/composer-menu-row.ts` 的 `COMPOSER_MENU_ROW_CLASS` → 被 `tools-panel-toggle.tsx:41/75` 的 `cn(…)`、以及 `agent-progress-trigger`/`permission-mode-popover`/`agent-picker`/`mode-switcher`/`voice-toolbar` 五处的三元 `? COMPOSER_MENU_ROW_CLASS` 使用,合计 7 个引用点全部丢环。**判据实现**:`constDefsIn()` 用 `(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=` 跨行抓常量定义(600 字符窗口,允许块注释插在中间),`wrapperArgHits()` 对每个命中行做 `insideWrapperCall` 括号配对,只在能静态证明「常量名落进 wrapper 圆括号」时判红,**报的是引用行**(源定义行不双报、仍归同文件变量追踪那一层)。**取材面比焦点判据宽一档**:`/\.(tsx?|mts)$/` 全扩——只按 `.tsx` 取材会整族漏掉 `.ts` 里的常量(这正是 COMPOSER_MENU_ROW_CLASS 一直没被看见的原因)。**组件 props 直传仍留 SUSPECT**:`<SelectTrigger className={X}>` 这类静态判不出内部是否走 cn,不逼人改可能没坏的代码;但本轮把 `gen-ui/renderer/fields.tsx` 的 `CONTROL_CLASS` 手工定性为真缺陷(`<SelectTrigger>` 内部确定走 `cn()`)并改为 `outline-solid`。**验证手法**:临时把常量改回裸 `outline`、跑 `--worktree --list`,确认新判据报出 7 处引用、再 `git checkout HEAD --` 还原——**不这样验一次,新判据很可能是空转的死代码**(首版就因 `.tsx` 取材漏掉 `.ts` 而完全空转,是这次临时回退才发现的)。加完现读 `FOCUS_BARE_OUTLINE=PASS (新增 0,存量 0)`。
- **`SelectableChip` 基座:运行时选中态按钮的唯一出口(2026-12-12 立并已迁 39 处 / 32 文件)**:`dyn` 档 203 处里有一族是**外观随选中态变化**的真·可选项(筛选 chip、分段切换、多选标签),此前全部裸 `<button>` + 三元 className。**先量的数**:带条件类名的裸 `<button>` 50 处里**只有 11 处声明了 `aria-pressed`/`aria-selected`/`role`,覆盖率 22%** —— 屏幕阅读器读不出哪个被选中,这是可访问性缺陷而非风格问题;精化后(排除纯动效三元)真·外观随选中态变化 14 处,6 处有契约、8 处缺。基座 `packages/ui-react/src/components/selectable-chip.tsx`:`selected` 驱动外观、`aria-pressed` 与 `data-state={selected?'on':'off'}` 由基座保证;两 variant 对应两种真实场景不可互串——`outline`(选中 `border-stroke-selected bg-primary/10 text-primary` / 未选 `border-stroke-default text-muted-foreground hover:text-foreground`)、`cta`(选中 `border-transparent bg-cta text-cta-foreground` / 未选 `border-stroke-default text-muted-foreground hover:bg-muted hover:text-foreground`);两档 size(`sm` = `px-2 py-0.5 text-size-badge` / `md` = `px-3 py-1.5 text-body`),高度靠 `py-*` 撑出**不走 `h-*`**(可选项常与文本同排,固定高度在密集列表会错行)。**迁移手法**:`size` 给基础内边距,再用 `className` 把原字号/间距精确盖回去(如 `className="px-3 py-1"`),保证行高字号一个像素不变;顺带把 `border-border`/`border-input` 换成角色名 `border-stroke-default`;删掉手写 `type="button"` 与 `aria-pressed`(基座负责)。**已迁 30 处 / 25 文件**:`admin/logs`(清理天数)、`admin/notification-dispatch`(目标模式)、`admin/model-pricing-console`(3 处)、`publish/ai-draft`(2)、`publish/history/TaskCard`(2)、`media-tasks`(2)、`agent-teams`(团队筛选)、`ai-generation/AiGenerationHeader`(子标签)、`developer/team/TeamDialog`(角色)、`developer/relay/keys`(作用域)、`developer/webhooks/WebhookDialog`(事件)、`settings/llm/CompareModelsDialog`(模型对比)、`tools/pdf/split`(拆分模式)、`tools/pdf/watermark`(水印位置)、`components/agents/UnifiedTaskDashboard`(任务源筛选)、`gen-ui/renderer/fields`(选项)、`components/start/start-command-bar`(平台多选)、`cost-dashboard`(粒度)、`components/ai/memory-graph-panel`(布局)、`admin/model-pricing`(三档 tab)、`feature-center/{documents,models,sdks,agents,apis}`(分类筛选)、`sag2/PageClient`(格式)、`media-tasks`(视图切换 list/board)、`business-card/edit`(模板)。**刻意不并入的两种**:下划线标签页(选中 `border-b-2 border-stroke-selected`)属 Tab 语义走 `Tabs`;卡片式切换(`flex flex-col items-center gap-2 rounded-md border p-3` + 选中加描边/阴影,如 `settings/preferences`、`settings/ThemeCard`)属卡片选择走 Card——硬并进来会改变交互语义,是破坏而非统一。**未迁的两族**(需要逐处看容器底,不能一刀切):`solid-seg` 60 处(选中 `bg-slate-900 text-white` 的独立分段控件)与 `soft-seg` 32 处(浅灰容器内的选中块);判据是容器是否有 `bg-muted` 底,可作为后续按 `variant="solid"/"soft"` 分批的依据。
- **`ghost 26` / `icon 8` / `other 85` 三档定性:紧凑密度域与 Button 高度档不兼容(2026-12-12 逐处过完)**:这三档加起来 119 处,是门 343 存量里最后一批没逐处定性的。结论是**都不迁**,理由各不相同但都指向同一条:Button 的高度档是从 28px 起(xs/icon-2xs 28、sm/icon-sm 32、default/icon 36、lg 40),而这三档的控件实测在 **20-24px**,硬并会抬高 4-8px 并在密集列表里错行,属 AGENTS §4「不得产生坏影响」。逐族:
  - **`ghost` 26 处**:`skill-library.tsx` 10 处(12px 字号 + `px-1.5/2 py-0.5/1`,实测 20-24px;含 3 处 `h-6 w-6`/`h-5 w-5` 图标方块)、`RemoteConsole.tsx` 10 处与 `remote/page.tsx` 3 处(已在文件级豁免内)、`master/*` 2 处(域色 `text-master-ink-subtle`)、`capability-app-rail.tsx` 1 处。**`skill-library.tsx` 是紧凑密集域的代表**:13 处命中里 9 处 ≤24px,与 Button 最近档差 4px 以上;不迁,等该域做一次密度统一(或全站引入 24px 紧凑档)时同批处理,不在本轮硬并。
  - **`icon` 8 处**:`h-10 w-10`(`share/[code]/AnswerArea.tsx` 2 处,分享页浮层翻页)、`h-7 w-7`(`ProfileAvatar` 1 处,头像角标)、`h-6 w-6`(`agent-panel` 1 处)、`h-5 w-5`(`ai-input-bar` 1 处,**`rounded-full` 浮在输入框角上**)、`h-9 w-9`(`realtime-voice-dialog` 1 处 `rounded-full`)、`h-8 w-8`(`MasterDispatchInspector` 2 处,域色)。**共同点是"绝对定位浮层"或"域色"**:前五种压在图片/输入框/头像上,底色取 `bg-white/10`/`bg-black/60` 这类**压在任意底图上的实底**,Button 的 ghost/outline 都给不了;后一种属 master 域。不迁。
  - **`other` 85 处**:命中不到 3 类形状的**实底/无描边**小按钮(如 `rounded-md bg-muted/50 px-1.5 py-0.5 text-size-caption`、`inline-flex gap-1.5 rounded-md bg-master-ink px-…`),门 343 判据本就不拦它们(形状命中 <3);它们的问题是"实底配色各写一套",出路是 `<Button variant="secondary"/"destructive">` 或域薄壳,归 §4 的 Button 变体口径,**不在按钮单源门射程内**,此处只登记不追。
- **`border` 形状档的现读归属(2026-12-12 复核)**:门 343 存量 `border` 144 处,出路仍是各域薄壳(如 master 域的 `MasterOutlineButton`),不是通用 variant —— `border` 这一档本身不是错误,错的是"每个域各自拼一遍描边+内边距+字号"。master 目录是并行会话主战场,本轮不动。
- **`solid` / `soft` 两档被删:0 消费方就是死代码(2026-12-12,同日自纠)**:`cta` 补档之后做了一次全量消费方清点(脚本 `.ihui-agent/tmp/count-chip-variants.mjs`,读 HEAD 面而不是工作树),现读 `outline`(含默认)25 + 显式 `outline` 2 / `cta` 7 / **`solid` 0 / `soft` 0**。`solid`(`bg-selection`)与 `soft`(`bg-accent`)是建基座时**预留**的两档,从落地到清点没有任何一处调用 —— 按 AGENTS §4「新增角色必须同笔有消费方」属违规,且"预留"比"缺失"更糟:后来人会以为有两种未经任何真实页面验证过的形态可选,一旦有人照着用,先天没被走查过的外观就直接上线。故**整档删除**,基座收敛为 `outline`(默认)+ `cta` 两档,每个都有真实消费方。那两族裸 button(`bg-slate-900` 的独立分段 60 处、`bg-muted` 容器内选中块 32 处)真要迁时,**连同同笔的调用点一起**把 variant 加回来 —— 先有消费方,再有档位。**这是可复用的自检动作**:任何新立的 variant/角色档,落地后立刻数一次消费方,数到 0 就当笔回滚,不要等下一次复查。
- **`outline` 描边改取角色名 + 删 0 消费孤儿档 `switch-project`(2026-12-12,本门自纠,`cb1c4e70fd89`)**:两件事同笔。
  ① `SHARED_BUTTON_VARIANT_CLASSES.outline` 与 `SHARED_QUICK_ACTION_BORDER_CLASS` 里的 `border-input` 换成角色名 `border-stroke-default`。**两值逐字节相同**(亮 `rgba(0,0,0,0.14)` / 暗 `rgba(255,255,255,0.16)`),`token-registry.ts` 早已注明 `--color-input` 是"与 stroke-default 同值,仅兼容未迁移调用点"的 legacy 别名,AGENTS §4 亦要求"新代码一律取角色名" ⇒ 换名**零观感变化**,但让 1542 处 `variant="outline"` 与 `SHARED_QUICK_ACTION_BORDER_CLASS` 的 4 个消费点一起从旧名迁出。**三端可生成已验**:`tailwind-preset.ts` 的 `stroke.default` 键是专为 v3 两端(miniapp-taro / mobile-rn)立的,脚本注释写明"写 `border-stroke-*` 时没有对应键会静默生成不出规则";`packages/app` 已有 5 处、`packages/ui-native` 已有 2 处实例在用。
  ② Button 的 `switch-project` 档**整档删除**:全仓只在定义处出现(0 消费,`git log -S` 追到它在 2026-11-22 仓库快照里就在),且 `cva` 里 `size` 排在 `variant` 之后 ⇒ 它写的 `px-3 py-1.5` 永远被 `size="default"` 的 `px-4 py-2` 覆盖,**档位里的内边距是死代码,用了也出不来设计值**。同形态需求一律走 `outline`。**这是"孤儿档"的第二种形态**:不只是没人用,还夹着一段永远不生效的样式——只数消费方(0)就能发现,不必等到有人踩;顺手也解释了为什么此前没人敢用 `border` 族的所谓"正好现成的档"去收编。
- **门 343 扫描面审计(2026-12-12,回答"门有没有盲区"):面是完整的,三个边界都合理**:`TARGETS = ['apps/web/app','apps/web/src']` 覆盖 2299 + 1400 = **3699 个 `.tsx`**,即 `apps/web` 下全部生产 tsx(`tests/` 85 个是测试文件,写裸 `<button>` 属正常;其余顶层目录 0 个 tsx)。**面外三处逐个看过、都属设计边界而非缺口**:① `packages/ui-react` 57 个 tsx 里 50 处裸 `<button>` 是基座本体(`Button`/`TapTarget`/`SelectableChip`/`IconButton` 必须渲染真 `<button>`),它只在焦点判据的 `FOCUS_EXTRA_TARGETS` 里、不进自搓判据,是对的;② `packages/app/src/components/PayButton.tsx` 5 处裸 `<button>` **全是 `style={viewStyles.*()}` 内联样式、一个 className 都没有**,而本门判据的立足点是 className 命中形状 ≥3 类,inline style 天然不在射程,且该文件是跨端共享层(头注写"平台无关:不依赖 @tarojs/* 或 react-native"),既不能用 Tailwind 也不能用 `<Button>`;③ `packages/app` 另 1 处是测试 mock。**结论:不必扩面**;将来若要管 inline style 自绘按钮,那是另一套判据,不能塞进本门。
- **`aria-pressed` 裸 `<button>` 的可迁性复核:零阻力可迁 = 0(2026-12-12)**:脚本 `.ihui-agent/tmp/chip-cand.mjs` 按 `SelectableChip` 两档的真实令牌组合逐处比对工作树 58 处 `aria-pressed` 裸 button,**没有一处能在不改外观的前提下迁入**。分布:remote 系 22 处(沉浸黑底域,在 L521 文件级豁免内)、3 处自动化/巡检表单的选择块(`automation-form-dialog.tsx:254/320`、`patrol-form-dialog.tsx:282`:选中 `border-brand-accent-deep bg-cta text-cta-foreground`、未选 `border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10` —— 与 `cta` 档差在"选中带深色描边"与"未选常驻 `bg-foreground/5` 浅底",且字号是 `text-label` 不是 `text-body`)、1 处绝对定位浮层(`cdp-browser-view.tsx:872`)、其余是固定高度图标块与卡片式(已在上面 ghost/icon/other 三档定性)。**故 `SelectableChip` 的覆盖已饱和**,再收编只能加第 5 个 variant;真要收那 3 处,得先决定"选中带域描边 + 未选常驻浅底"是不是一种正式形态(它在亮档加深、暗档提亮,与 `cta` 语义相反),属视觉决策不属代码整洁。
- **门 343 补第 3.5 层:`className={CONST}` 送已知 cn 组件必须判红(2026-12-12,self-test 32→35)**:此前这类写法一律落 SUSPECT,理由是"要证明常量逃逸到 cn()"——但 **owner 本身就是最强证据**:`Button`/`TapTarget`/`IconButton` 内部确定走 `cn(variants({…, className}))`,传进去的裸 `outline` 必被 `outline-solid` 吞。新增 `cnComponentReceives()`,只认「标签名在白名单内 ∧ `className` 直接就是该常量」,不做传递推断;命中行还必须**本身**是 className 传参行(含 `className={`),与 `const X = '…'` 定义行严格分开 —— 否则往上 30 行碰巧有个 `<Button` 就误红(AGENTS §10 不许"多放一次误红")。名单上提为模块级 `KNOWN_CN_COMPONENT_RE`,与字面量那一层共用同一份。**self-test 加 3 例**:Button 判红 / TapTarget 判红 / 原生 button 仍放行(不经 cn,环实际有效)。
- **两处本地副本图标按钮样式被收编(2026-12-12,`890abb3fb012`)**:`markdown-table-toolbar.tsx` 的 `ICON_BUTTON_BASE` 与 `MermaidDiagram.tsx` 的 `zoomToolBtnClass` 各是一份**本地复制的 24px 图标按钮样式**,逐条对账差在那几处:漏 `shrink-0`、漏 `disabled:*` 三件、`hover:bg-muted`(全域标准是 `hover:bg-accent`)、**焦点环写裸 `focus-visible:outline`**(一旦被 `cn()` 合并就会被 twMerge 吞掉,环直接画不出来)。改为 `` `${ICON_BUTTON_BASE_CLASS} ${ICON_BUTTON_SIZES.compact.box}` `` —— 尺寸与视觉回到 `@ihui/design-tokens` 单一源,覆盖 1 + 6 = 7 个按钮。**这两处此前长期停在 SUSPECT 池里,账面一直是"裸 outline 存量 0"** —— 这也是补第 3.5 层判据的直接动因:不是推演出来的缺口,是这两处先被看见、才回头补的判据。
- **图标按钮归一收官:77 处消费迁完、`<IconButton>` 零消费、增第四组判据(2026-12-13,`4a6b7d637`/`bb5060b94`/`2c3fe95ef`/`7444bc4d1`/`db3c5b3bb`)**:此前 `IconButton`(裸 `button` + `cloneElement` 注入图标尺寸)与 `Button size="icon-*"` 是同一个"图标按钮"语义的两条出口,尺寸表也是两份平行刻度(`ICON_BUTTON_SIZES` 三档 vs `button.tsx` cva 五档)。
  ① **尺寸表归一**:`icon-button.ts` 改五档一份表 `3xs` 24 / `2xs` 28 / `sm` 32 / `lg` 36 / `xl` 40,每档三字段 `box`/`icon`/`svg`(`icon` 给 `IconButton` 的 cloneElement，`svg` 是 `[&_svg]:size-*` 父级形态给 `Button`);`IconButton` 的 default/compact/large 降为 sm/3xs/xl 三个别名,逐档像素值一格未动。
  ② **消费面迁移**:`apps/web` 73 处常规调用 + `ui-react` 包内 2 处(code-block 复制钮、password-input 密码可见钮)迁到 `Button size="icon-*" variant="icon-muted"`;最后 4 处「尺寸被容器挤压」的特殊场景(environment-info-popover 24px/12px、realtime-voice-dialog 40px/16px、ImageViewer ×2 32px/20px)用 `[&_svg]:size-3|4|5` 精确补偿做到**逐像素等价**后再迁。迁移器用字符级扫描(跟踪 `{} () []` 与引号配对)避开 `=>` 箭头截断标签的坑 —— 首版正则版曾把 43 个文件写成语法碎片。
  ③ **组件收编**:`IconButton` 内部改为 `<Button size="icon-*" variant="icon-muted">` 的薄壳,焦点环/禁用透明度/图标尺寸全由基座承担,与 `Button` 的唯一机制差异(cloneElement 可覆盖)随消费归零而消失。
  ④ **第四组判据 `ICON_BUTTON_CONSUMER`**:射程 = 既有 `TARGETS`,排除定义文件 `icon-button.tsx`;全量档任何一处即 FAIL,差分档**零容忍不比锚点**(存量已 0,出现即回潮);报红附正解映射。self-test 29→**57 例**(新增 4 条:消费即红 / `Button size="icon"` 放行 / 注释不判 / 定义文件自身不判)。
  现读 `WEB_BUTTON_SINGLE_SOURCE=PASS (全量档:0 自搓按钮 / 0 裸 outline / 0 TapTarget 误用 / 0 IconButton 消费)`;`apps/web` 全仓 `<IconButton>` 消费 = 0。
- **订正一条过期登记**:上面 ghost 档那一段写过「`skill-library.tsx` 10 处不迁,等该域做一次密度统一」—— 该文件已于 2026-12-12 由 `1f6d8ba92`(refactor(web): skill-library 14 处裸 button 全量迁 TapTarget)全部迁完,现读该文件 **0 处裸 `<button>`、29 处 TapTarget**。保留这句是为了让后来人知道:文档里的"不迁"是会过期的,**派单前必须现读门读数,不能只读 GATEKEEPERS**。
- **合并把已落地内容退回基线:这一格此前零观测,现已立尺并接守护(2026-12-12)**：三把既有合并尺(`check-merge-content-loss` / `check-merge-addition-loss` / `check-merge-deletion-resurrection`)判的都是**存在性**(键还在不在、行还在不在、文件复活没有),而本轮事故的形态是**值被退回旧版** —— `35e4abf6275` 丢的 11 条路径里,8 个 RN 弹层组件的行**都还在**(旧版也有那些行)⇒ 内容闸判绿、事故照发生。新尺 `scripts/check-merge-drop.mjs` 只判路径级 blob 被退回基线:硬判据 = `base≠p1`(我方改过) ∧ `p2==base`(对方根本没动这条路径) ∧ `M==base`(结果回到改动前原样) ⇒ 丢且无可辩解;软判据(双方都改、合并取了对方侧)只记 warn 交人工,因为那可能是正当的冲突裁决。三态出口 `ok/flagged/unjudged`,区间内 0 个合并提交一律 unjudged,不用 0 冒充"没丢过"。已按 `auditLandedReverts` 同档接进守护主 tick(30 分钟节流、**只写日志不推邮件**、不进提交链),`gate-owners.json` 按字母序登记。**同一批事故里还查出一条真丢**:`scripts/check-category-menu-single.mjs` 的判定面修复(旧版 `fs.readFileSync(p)` 直接读工作树,判定面是 HEAD 时清单含"工作树已删"的旧文件 ⇒ ENOENT 崩门;修复版走 `readAt(p)`,null 即 continue)被同一次合并退回旧版且**至今无人恢复**,已由 `58ffe284abdb` 从 `526373cfa2a` 逐字取回并实跑 `OK` 验通。**可复用的自检动作**:`git merge-base --is-ancestor` 只证提交在链上、**不证内容还在树里** —— 落地后必须 `git show HEAD:<路径> | Select-String <关键串>` 复验内容,本轮三次内容消失全部是这样才发现的。
  **量数与存量归零(2026-12-12 同日第二轮)**:尺子先补了 `stillLost` 维再把数字量出来 —— 不补这一维,报出来的只有一个总数,人无法判断该不该动手。实量最近 **200 个合并:14 条真丢弃、0 条误报**,其中 **13 条已由并发会话自己恢复**(它的提交标题就写着「重落被三次 sync merge 吞掉的弹层收编」),**唯一仍在丢的是 `637c49e7f7f` 吞掉的 `scripts/check-rn-app-migration.mjs` 三条白名单**(`CompanyMainScreen` / `SubagentDispatchDetailScreen` / `subagents-status`,各带 why + expires),缺了它们三个已定性为「RN 独占、不迁移」的文件会被判成未迁移;已由 `eca31c779518` 从该合并第一父逐字取回,门现读 `✓ 无未迁移 screen、白名单无腐烂条目`。**至此存量归零 ⇒ §12e 的升档前置已满足**,下一步可把它并入 `content-loss-gate` 作为**拒绝落地**的一臂(那要动所有合并路径,误报会阻塞全仓同步,故本轮只量不升)。

  **同日第二刀:把判据从「只读尺」升成「拒绝落地」的一臂(2026-12-12)** ——
  补 `stillLost` 只解决「看得见」,不解决「拦得住」。本轮把同一份分类器
  (`scripts/lib/path-value-loss.mjs`)接进 `union-converge.mjs` 的落地前闸(内容级闸之后):
  硬档 `process.exit(1)`、软档只报数,出口是逐条 `--kept-theirs` 或
  `IHUI_ALLOW_PATH_VALUE_LOSS=1` + `..._REASON`(定向说明留痕)。
  **判据单源**:`scripts/check-merge-drop.mjs` 也改为 import 同一份,不再自己写第三套。
  三段实测:①lib 判据自检 9 例(含两个删除形态);②`35e4abf6275` 四元组端到端跑出 **19 条**
  真丢弃(旧尺只看 11 条,差的 8 条全是「我方删除被复活」);③按新判据复量最近 30 个合并
  **0 条硬丢、2 条软档** ⇒ 正常合并不误伤。
  新判据立刻咬出真问题并修掉:200 个合并里 **7 条「我方删除被复活」**,全部是
  `bc2946d31` 删的零引用死组件被 `35e4abf6275` 折回;逐条核实引用面后重删
  (第 8 件 `InkBackdrop` 因 `App.tsx` L73/L721 真在用而保留),复量 **0 条仍在丢**。
  **观测方法学(踩过)**:`--limit N` 按 HEAD 向前数窗口,HEAD 被并发推进时窗口滑动、
  两次读数不可比(本轮先 23 条/7 仍在丢、几分钟后 14 条/0 仍在丢,差的是样本不是判据);
  长期观测改用 `--from <固定 sha>`。**落地方式(踩过)**:Edit 完工作树再 land 的几十秒窗口
  会被 sync 的「工作区幻影漂移对齐」整片还原(落了个空提交 `2e59be23fc5f`);
  可靠形态是读 HEAD blob → 内存替换 → hash-object → 临时索引 → commit-tree → update-ref CAS。
- **`cta` 变体为何必须独立于反白实底(2026-12-12 补档)**:两者的选中底色令牌在**亮档正好相反**——反白实底取 `bg-selection`(亮档 `#ffffff` 白底 + `#0a0a0a` 黑字)、`cta` 取 `bg-cta`(亮档 `#000000` 黑底 + `#ffffff` 白字),暗档亦反向对调。项目里大批分段控件的既有形态是**黑底白字**(`bg-cta text-cta-foreground`),若硬塞进反白实底档(`bg-selection`,亮档白底黑字)就等于把选中项从"黑块"改成"白块",是可见的视觉破坏。故 `cta` 不是反白实底的别名而是对立的另一端,二者**任何情况不得互串**;`cta` 未选态刻意补 `border-stroke-default`,让选中/未选描边宽度恒定,顺带修掉某些旧写法"选中无 border、未选有 border"造成的盒子 2px 抖动(如 `admin/model-pricing` 三档 tab)。现读消费方 7 处。
- **基座硬编码 `font-medium` 造成 17 处静默加粗——自曝回归与修复手法(2026-12-12)**:基座首版把 `font-medium` 写进基类,而首批迁进去的 30 处里**17 处原按钮是默认 400 字重**——等于借迁移把它们悄悄加粗了。**这个回归只有翻 diff 抽「被删除的原行」才抓得到**,跑门、跑 typecheck、看文件最终态都发现不了。修复:字重属排版层、不属「可选中」语义,故从基类移除(附注释说明为何不带字重),再给原本确有 `font-medium` 的 6 个文件补回。**可复用的排查法**:`git log --diff-filter=M -S "<SelectableChip" --format=%H -- <file>` 取每处迁移的落地提交,`git show <commit> -- <file>` 只看 `^-` 行是否含 `font-(normal|medium|semibold|bold)`,逐处对账"原来有现在没有"与"原来没有现在有";脚本落在 `.ihui-agent/tmp/check-chip-weight.mjs`。
- **master 域薄壳 `MasterButton` 立档并清零(2026-12-12,本域 65 → 0)**:master 是独立暖色域(`--color-master-*` 21 个令牌,`canvas #fbfaf7`/`surface #ffffff`/`line #ded8ce`/`ink-muted #6d665b`/`gold #8a6114`/`red #a2483b`),描边/墨色/hover 底都与通用 `stroke-*`/`muted` 不同源。**判定:立域内薄壳,不给 Button 加 variant** —— 把域色塞进 `@ihui/ui-react` 等于让通用基座认识业务域,方向反了。组件 `apps/web/src/components/master/master-button.tsx`:基类 `inline-flex items-center justify-center gap-1 rounded-md border whitespace-nowrap transition-colors` + `disabled:cursor-not-allowed disabled:opacity-40` + `focus-visible:outline-solid outline-2 offset-0 stroke-focus`;**6 档 tone**(每档都有真实消费方,AGENTS §4):`neutral` 次级、`danger` 描边删除、`dangerSolid` 最终确认实底红(3 处)、`gold` 金标审批、`goldLine`/`line3` 偏好档选中/未选中(各 2 处);**3 档 size**:`badge` `px-1.5 py-0.5 text-size-badge` / `caption` `px-2.5 py-1.5 text-size-caption` / `label` `px-3.5 py-2 text-size-label`。**已迁 33 处 / 13 文件**:created-agents-card 6、created-agents-unified-row 6、my-tasks-board-header 2、conversation-artifacts-card 1、master-agent-editor-versions 1、SharedMasterTasksView 1、created-agents-delete-dialogs 6(3 取消 + 3 确认删除)、created-agents-header 2、master-chat-welcome 1、MasterConversationArtifactsPanel 1、MasterRunControlPanel 1、my-tasks-clear-dialog 1、shared-master-tasks-clear-dialog 1、my-tasks-run-detail 2、shared-master-tasks-run-detail 1、my-tasks-runs 5、MasterPersonaSettings 4。**迁移手法**:定位锚用 `onClick` 源码片段或唯一 class 片段(同一 class 串出现多次时按 count 断言 + 从后往前替换,行号不漂);**窗口法** = 锚点行上溯 `<button`、下溯 `</button>`,属性区原样保留(多行 `onClick={() => {…}}` 不会被拆散),正文原样保留;生成器把原块的收尾 `>` 当正文多带一次的坑已修(判据:`trim()==='>'` 的行不进正文)。**master 剩余的 `bg-master-canvas`/`bg-master-ink` 实底主操作不迁**(实底主操作该走通用 Button 口径),`rounded`(4px 档已废)在迁移时顺手收正为基座 `rounded-md`。
- **`TapTarget` 是「无外观可点层」唯一出口,不是第二个通用 Button(2026-12-12 复用确认)**:`packages/ui-react/src/components/tap-target.tsx` 头注写明契约 —— **不注入任何尺寸/颜色/圆角/display**,className 原样透传(换用它视觉零变化),只注入焦点环 `FOCUS_RING_CLASS` 单源 + `disabled:pointer-events-none disabled:opacity-50` + `type="button"` 默认值。**按「有没有外观」分工**:有描边的按钮走 `Button`/域薄壳(`MasterButton`),没有外观、只缺焦点环与禁用语义的可点层走 `TapTarget`。**本轮实证**:`skill-library.tsx` 14 处(紧凑 chip、页签、整行可点项、`h-6 w-6`/`h-5 w-5` 图标方块、文字按钮)**全量换标签名、className 一字未动** ⇒ 门 343 里该文件 13 处直接摘除、视觉零变化;`MasterPulseRail.tsx` 5 处(下划线「未同步」、待办/复盘工具条、`h-5 w-5` 刷新、全部任务)同法。**判据**:先看 class 里有没有常驻 `bg-*`/`border-*` —— 没有就是无外观可点层,直接 `TapTarget`;有就是有外观按钮,要 `Button`/域薄壳或登记豁免。**不要再给 `TapTarget` 加 tone/size** —— 一旦加了就变成第二个通用 Button,与本门的存在理由冲突。
- **三处「域/语义」文件级豁免登记(2026-12-12,原因+期限齐备)**:① `gen-app/settings.tsx`(12 处)与 `gen-app/workspace-host.tsx`(5 处)——「生成应用皮肤域」,按钮底色取运行时注入的 `--gen-primary`(每个生成应用自己的品牌色,fallback `#0f766e`),字号走生成器文档档 `text-body`/`text-label`,描边用 `slate-200/300` 与主站 `border-input` 刻意不同源;宿主壳的标签页还是 `min-w-0` 弹性编排 + `font-[weight:inherit]` 字重继承 + `fixed inset-x-0 top-0` 浮层(Button 基座 `inline-flex` 会盖掉定位)。**已知待还的债:同页主操作色一半 `--gen-primary`、一半 `slate-900`,应收敛为「生成应用主操作色」单一口径** —— 那是产品视觉决策,先记在这里。② `ai/dispatch-subagent-dialog.tsx`(7 处)—— 两类:优先级/最大次数选择器外观由 `o.color`/`emerald-500` 运行时拼接;DAG 节点移除与角色列表「手动新建/编辑/删除」是 `px-1.5 py-0.5 text-size-badge` 的 **18-20px 微徽章**,通用 Button 最小档 xs 28px,迁入撑高 8-10px 会错行。③ `media/ai-revision-panel.tsx`(5 处)—— **紫色语义域**(`border-violet-200/70 bg-violet-50/60`、`bg-violet-600`、`border-violet-300/70 text-violet-700`,三处都带 `dark:` 暗档),迁入会丢掉「AI 修订」自己的识别色。三处复核期限均 `@2027-06-30`。**若要统一这三族,得先立「微徽章档」「语义色枚举档」「生成应用品牌色基座」,属设计体系决策,不是代码整洁度能推的。**
- **门 343 存量 403 → 320 的构成(2026-12-12 收官读)**:master 域 33 处(域薄壳)、skill-library 13 处 + PulseRail 5 处(TapTarget)、gen-app 17 处 + dispatch 7 处 + revision 5 处(文件级豁免)、SelectableChip 扩迁 6 处(feature-center agents/apis、media-tasks 视图切换、business-card/edit)。**剩余 320 处已全部有族级处置结论**(见上五条 + `dyn`/`other`/`semantic`/`ghost`/`icon` 四档定性),不存在"没看过的"——门保持差值棘轮(新增 0 = PASS),存量只报数。
- **两条环境/并发事故与本门的关系(2026-12-12 实测,踩过就记)**:① **`land-files.mjs` 落地的提交会被并发 merge 挤掉** —— `commit-tree` 的 CAS 只保证"我的父是你给的那个 base",不保证"别人的 merge 会带你"。实测 `fb5b762a78f5`(skill-library 迁移)落地成功、门读数从 345 降到 332,但 5 分钟后 `git merge-base --is-ancestor fb5b762a78f5 HEAD` 返回 1、HEAD 里该文件又变回 14 处裸 `<button>`。**规矩:每次落地后立刻 `git merge-base --is-ancestor <new> HEAD` 自证,不信 landing 脚本的返回值也不信门读数**,OUT 就原样重落(重落时 base 换成当前 HEAD)。② **环境重连后 PATH 会被 sandbox 覆盖**,`git`/`pnpm` 都不在 PATH 里;`check-staged-typecheck.mjs` 内部 spawn `pnpm`,拿不到就表现为 **「❌ apps/web 失败 (exit 1) / 无声明文件错误输出」的假红** —— 这个文案会让人以为是自己改坏了文件。**判读口诀:看到"失败但没有任何 error TS"先查 `Get-Command pnpm`,补齐 `C:\Program Files\Git\cmd` + `C:\Users\Administrator\AppData\Local\pnpm` + `C:\Program Files\nodejs` 再重跑。** 同批顺带清掉 `apps/web/tsconfig.staged-typecheck.*.json` 22 份残留(历次超时中断没跑到清理步;`.gitignore` 已忽略,不在索引里)。
- **门 343 存量 320 → 279 的构成(2026-12-12 第二轮收官读)**:① `D-bare` **10 处迁 `TapTarget`**(语言 tab `i18n-dashboard/missing`、状态流转 chip `TaskDetailDialog`、AI FAB `ai-side-panel`、能力应用 tab `capability-app-rail`、智能体选择触发 `agent-picker`、反馈提交 `feedback-survey-card`、侧栏分组头与「更多」`AdminNav`×2、总管状态条 `MasterStatusPill`、未登录行 `SidebarUserRow`),`className` 一字未动;② **整行/整卡可点层 23 处迁 `TapTarget`**(22 文件:clawdbot 消息行、i18n 缺失项、监控面板表头、计划卡 `agent-plan/progress`、时间线卡、考试选项、forge 卡、通知项、工单行、任务中心卡、看板卡、失败提示条、差异行号×2、工作树选项、下一步卡、压缩提示条、提问行、会话条、符号结果、总管派单检视、移动分组),判据 `(text-left + w-full|flex-1) 或 (w-full + py|p-* + hover:*)`;**零视觉变化的依据是 `TapTarget` 的 className 全透传契约**;③ 两处标准描边裸 button 迁 `Button variant="outline"`(记忆提取走 default 36px、技能取消走 xs 28px,**字号档不动**);④ **迁入后残留的裸 `focus-visible:outline` 两处被第二判据抓到并删净**(`KanbanTaskCard` / `agent-task-progress-pane` —— `TapTarget` 已注入统一环,重复那次会被 twMerge 吞掉)。
- **279 处的完整族谱(2026-12-12 现读,按外观构成细分;脚本 `.ihui-agent/tmp/family-279.mjs`)**:`solid` 46 实底无描边(46 文件)、`micro` 46 微控件 <28px 或徽章字号(38 文件)、`border` 41 纯描边无底(35 文件)、`solid+border` 38 实底带描边(32 文件)、`domain` 38 业务域色 `master-*`/`gen-*`(22 文件)、`dyn` 22 运行时拼接(18 文件)、`semantic` 18 语义色域(14 文件)、`hardcoded` 15 硬编码色 `slate/zinc/hex`(13 文件)、`pill` 9 胶囊 `rounded-full`(8 文件)、`bare` 6 无底无描边(6 文件,其中 3 处是 `border-b-2` 下划线 Tab、1 处 roving-focus radio、1 处琥珀实底、1 处 `border-2` 语义域,全部有独立语义)。
- **为什么不再往下硬迁:把 279 全改 `TapTarget` 是「账面归零」,不是「视觉统一」(2026-12-12 判断)**:`TapTarget` 的 className 全透传意味着**迁完之后这 279 处各自外观一像素都不变** —— 门读数归零了,用户看到的仍然有 279 种按钮样式。**这正是本门要治的病,不能用「门读数好看」冒充治好**(AGENTS §0「卖结果不卖过程」)。真要视觉统一只有两条路:① 逐处设计判断「该不该归一 + 归到哪个档」;② 归一所需的三个体系决策 —— **微徽章档(<28px)**、**语义色枚举档**、**生成应用品牌色基座**。三条都是产品视觉决策,不是代码整洁度能推的,且改动会落在 `@ihui/ui-react` 公共契约与三端,必须真机验收。**故本轮在此收口:能无损归一的已全部迁完,剩余按族登记、门守新增。**
- **本轮同时确认的两条口径**:① `TapTarget` **已 `forwardRef`**,所以带 `ref` 的可点层(如 `ai-side-panel` 的拖拽 FAB)也能迁,**不再有「有 ref 就豁免」这一说**;② **`permission-mode-popover` 的 roving-focus radio 刻意不迁** —— 它自己写 `isFocused && 'outline outline-2 …'` 做键盘漫游高亮,迁入会与 `FOCUS_RING_CLASS` 叠成双层环,属需单独设计交互反馈的组件。



### 第 302/302p 项 check-cross-end-parity-drift.mjs(漂移回归棘轮,G-04 已闭环)

- **判什么**:不是 60min 巡检专属读数,`guardian-runner` 已登记为提交链 `302`(commit blocking,`--gate`+索引面)与 `302p`(push blocking,全维)。跨端承载/镜像/对齐/样式档六维与仓内基线 `scripts/data/cross-end-drift-gate-baseline.json` 比:commit 面只拦承载削减与对齐回退,新登记/样式档上涨只报数;push 面任一维恶化即红。取不到子尺结论一律 exit 2,不折成绿。
- **出口**:`node scripts/check-cross-end-parity-drift.mjs --gate`(302,runner 追加 `--staged`)/`--gate --push`(302p);应急 `HUSKY_SKIP_CROSS_END_PARITY_DRIFT=1`。

---

## 3d. 手写迁移 snapshot 回写尺(350,2026-11-07 落地,只读、未挂提交链)

> 350 为文档登记号,未注册进 `scripts/guardian-runner.mjs`:存量未归零前本尺不挂提交链(§12e),以 `--check` 供人工/CI 定点使用;判据唯一实现在脚本头注。

| 编号 | 脚本 | 一句话判据 | 存量基线 |
|---|---|---|---|
| 350 | `scripts/check-hand-migration-snapshot.mjs` | 每条迁移新增的列/索引/约束必须存在于同号 snapshot(缺号取最近前序);基线外新增即红,取不到即未判定 | 1086 |

---

## 3e. UI 按钮描边颜色尺(314,2026-11-11 落地,blocking)

### 第 314 项 check-button-border-color.mjs(按钮描边颜色显式化对账)

- **判什么**:会渲染界面的源码(.tsx/.jsx)里的**按钮类元素**(标签 `button`/`Button*`、样式键/类名头词元命中 button|btn|control;行归属用 `lib/jsx-scope.mjs` 修复后的 scanJsx,`footer={<button …/>}` 归按钮本体)若类串里有**无状态修饰的描边宽度类**(`border`/`border-2`/`border-x`…)却**没有任何无状态修饰的显式描边颜色类**(`border-<色>`/`border-[var(--…)]`/`border-[#…]`;`hover:`/`data-*:` 等只算状态覆盖)⇒ 判红族 `border-color-implicit`(裸 border 落 `@layer base` 全局默认档,2026-11-11 实拍"同屏快捷按钮描边深浅不一"同源)。合规来源两种:类串直写 `border-<色>`,或引用 `button-variants.ts` 共享描边档(**值按被审面解析,门内不写死副本**)。无按钮类证据的描边元素(卡片/面板)不在射程,按第四个数单列、`--all` 逐条报名。**RN StyleSheet 面(2026-11-11 遗留票收编,族 `border-color-missing-rn`)**:RN 端目录(`packages/app`/`packages/ui-native`/`packages/rn-app`/`apps/mobile-rn`)的 .ts/.tsx 对象字面量内 `border*Width` 非零宽、同对象无 `border*Color`(含方向色键)亦无 `...` 展开 ⇒ 判红(RN 缺省边框色落黑);零宽 `borderWidth: 0` 豁免(不画边)、展开注色落未判定报名、静态对象由唯一调用点内联注色的存量入台账锚点(理由见台账 `$rn-inline-injected`)。CSS `border:` 简写面仍 OUT_OF_SCOPE,但 2026-11-11 全仓实测源码面仅 1 处(taro chat.css:121)且已补回退色清零。
- **面**:默认 HEAD、`--staged` 索引、`--worktree` 人工逃生舱;台账 `scripts/button-border-color-baseline.json`(键 = 文件|族(两族见上),锚点 = 该文件在被审面的自身违规数,只允许下降;台账读工作树,门 299 同例)。建门现读存量(HEAD 面):59 处 / 35 文件,top:goal-card.tsx 9、integrations-panel.tsx 4、computer-use/memory-manager/repo-wiki-panel/CloudRunsView 各 3 —— 2026-11-11 同日清偿批已全部清零入台账;治理档 `SHARED_QUICK_ACTION_BORDER_CLASS` 亦已随同枚提交入 HEAD。
- **出口**:`node scripts/check-button-border-color.mjs [--staged|--worktree|--files <a> <b>|--json|--all|--strict|--emit-baseline|--self-test]`;应急 `HUSKY_SKIP_BUTTON_BORDER_COLOR=1`。新门未与被判面同枚提交时带面旗直跑报"门体与被判面不同代" ⇒ `$env:IHUI_GATE_BODY_SOURCE='worktree'` 显式声明。

---

### 第 323 项 check-border-system.mjs(容器描边角色系统)

- **判什么**:六条判据,守住 2026-11-15 收口后的 8 个描边角色(`stroke-subtle/default/strong/inverse/field/focus/selected/danger`)。**R1** tokens.css 的 alpha 角色(subtle/default/strong/inverse/field)必须写 `rgba()` 阶梯,不许裸 hex/hsl(focus/selected/danger 是不透明强调色,允许 hex);**R2** 禁 `border-border/<N>`(token 本身已是 alpha,再叠 `/N` 就是双层 alpha,实际值不可读);**R3** `border-primary` / `ring-primary` 只允许出现在 focus 变体里,容器描边不得取墨档(聚焦是 AGENTS §4 唯一例外位);**R4** `packages/ui-react/src` 原语只允许 1px/2px 描边宽度(`border-3`…`border-9` 判红);**R5** tokens.css / tailwind-preset.js / rn-tokens.ts 三张表必须都有 8 个角色名(缺一档 = v3 端静默生成不出规则);**R6** alpha 角色上禁止再写 `/N`(双层 alpha),focus/selected/danger 允许单层 `/N`。注释行不判。
- **2.0 视觉契约(2026-11-15 第二轮)**:档位固定 `subtle 6% < default 10% < field 14% < strong 18%`(暗色 8/12/16/22),输入控件必须比容器实、弹层必须比卡片重;**聚焦统一 2px `outline` + 2px `outline-offset` 的墨色,不得再用 `focus*:border-stroke-focus` / `focus*:ring-stroke-focus` 换色或叠 1px ring**(border 宽度不变,避免文字位移);无障碍开关 `html[data-focus-ring='true']` 的全局兜底环同取 `--color-stroke-focus`、同宽同偏移,只扩大覆盖面,不构成第二套聚焦外观;legacy `--color-input` 必须与 `stroke-default` 同值(14%),避免未迁移调用点停在旧 8% 形成第二档深浅;行分隔与表头下沿取 `stroke-default`,弹层/下拉/菜单容器取 `stroke-strong`。
- **面**:默认读工作树全量(约 2000 个文件,~3s);`--staged` 读索引面,但只判本次新增行 —— 一次 `git diff --cached -U0` 取齐,避免 Windows 上逐文件 `git show` 把 pre-commit 拖到两分钟超时(实测单次 git 调用 ~0.7s)。tokens.css / preset / rn-tokens 三张源表在两面都直读对应面。
- **出口**:`node scripts/check-border-system.mjs [--staged]`;应急 `HUSKY_SKIP_BORDER_SYSTEM=1`。新门未与被判面同枚提交时直跑会报"门体与被判面不同代" ⇒ `$env:IHUI_GATE_BODY_SOURCE='worktree'` 显式声明。

---

## 4. post-commit git-push-guard.mjs

`scripts/git-push-guard.mjs` 是 [AGENTS.md §21](../AGENTS.md) 任务完成硬定义的核心防线,解决"commit 后忘记 push"协作事故。

### 工作原理

```
git commit 成功
  └─ .husky/post-commit
       ├─ git lfs post-commit
       └─ node scripts/git-push-guard.mjs
            ├─ 检测本地 ahead(git rev-list --count origin/<branch>..HEAD)
            ├─ 有 ahead → git push origin <branch>
            ├─ 验证 local HEAD == remote HEAD
            └─ 完全对齐 → exit 0 / 失败 → exit 1 阻断
```

### 跳过

```bash
HUSKY_SKIP_PUSH=1 git commit -m "..."   # 紧急本地暂存,不推荐,需手动 git push
```

### 手动验证(兜底)

```bash
node scripts/git-push-guard.mjs          # 任何时候手跑,打印 local vs remote HEAD
```

---

## 5. pre-push typecheck 闸门

`.husky/pre-push` 在 push 前跑全量 typecheck,防止 subagent 靠 `.tsbuildinfo` 缓存假象报"全绿"。

### 工作原理

```bash
# 清 .tsbuildinfo 缓存
# 串行全量 typecheck
pnpm typecheck:full
```

### 工作区检测优化

检测工作区是否干净,不干净时打印 3 个选项指引:
1. 先 commit/stash 工作区改动,再 push
2. `HUSKY_SKIP_TYPECHECK=1 git push` 跳过 typecheck(不推荐)
3. 修复 typecheck 错误后正常 push

> 不用 `git stash` 隔离方案:stash pop 在工作区被 lint-staged/IDE 修改后会冲突,风险高于收益。

### 跳过

```bash
HUSKY_SKIP_TYPECHECK=1 git push   # 紧急 push,不推荐
```

---

## 6. 跳过场景

### 6.1 `--no-verify` 合法 vs 非法

**默认没有合法场景(2026-11-03 机主明令,见 [AGENTS.md §12](../AGENTS.md))**:
- 钩子判红后的归因只回答"这道红是不是本任务引入的",**不是跳钩授权**;默认非零退出、不落地。
- 出路只有三条:修红后重跑 / 等并发会话释放索引 / 走 `node scripts/object-space-land.mjs`(不跑钩子,落地后自动复跑受影响门并把结果打进 stdout)。
- 仅限人工确认后显式走 `safe-commit.mjs --allow-skip-hooks="<原因>"`(正文自动写入「人工授权跳钩」一行,默认关闭);裸 `--no-verify` 不再列为合法操作。

**非法场景**:
- hook 失败原因是**本任务自己代码** → 必须修复后正常 commit,**禁止** `--no-verify` 跳过

### 6.2 各钩子跳过方式

| 钩子 | 跳过方式 | 说明 |
|------|----------|------|
| pre-commit | `git commit --no-verify` | 跳过提交链上**全部**登记门(项数现读;这就是本仓反复写"一道恒红门 = 全部守门作废"的原因) |
| commit-msg | `git commit --no-verify` | 跳过 message 校验 + Verified-DOM |
| post-commit | `HUSKY_SKIP_PUSH=1 git commit` | 跳过自动 push,commit 仅落地本地 |
| pre-push | `HUSKY_SKIP_TYPECHECK=1 git push` | 跳过全量 typecheck |

> `--no-verify` 不是流程事故,前提是本任务改动文件已通过 typecheck + lint + build 验证(见 [AGENTS.md §16](../AGENTS.md))。**2026-11-23 口径改为默认允许跳钩**:归因非 mine 时 safe-commit 自动跳并留痕(`auto:…`),`--forbid-skip-hooks` 退回旧口径;pre-push 门批次失败默认继续推送并留痕 `.ihui-agent/state/pre-push-skips.jsonl`,阻断用 `IHUI_PRE_PUSH_SKIP_DEFAULT=forbid`。见 §6.1。

### 6.3 跨端门应急跳过变量(2026-11-03 五门 / 2026-11-05 补三门 / 2026-11-06 补 86 号)

| 门 | 脚本 | 跳过变量 | 默认档 |
|----|------|----------|--------|
| 288 | `scripts/check-cross-end-component-props-parity.mjs` | `HUSKY_SKIP_CROSS_END_PROPS_PARITY=1` | blocking(差值棘轮) |
| 292 | `scripts/check-plan-deferred-expiry.mjs` | `HUSKY_SKIP_PLAN_DEFERRED_EXPIRY=1` | blocking |
| 290 | `scripts/check-miniapp-interaction-hygiene.mjs` | `HUSKY_SKIP_MINIAPP_INTERACTION_HYGIENE=1` | blocking(A1/A2);A3/A4 advisory |
| 291 | `scripts/check-web-rn-copy-parity.mjs` | `HUSKY_SKIP_WEB_RN_COPY_PARITY=1` | blocking(B1/B3);B2 advisory |
| 298 | `scripts/check-staged-downgrade.mjs` | `HUSKY_SKIP_STALE_DOWNGRADE=1` | blocking |
| 299 | `scripts/check-miniapp-shell-form.mjs` | `HUSKY_SKIP_MINIAPP_SHELL_FORM=1` | blocking(新增复制页;存量 93 页棘轮) |
| 300 | `scripts/check-api-endpoint-delta.mjs` | `HUSKY_SKIP_API_ENDPOINT_DELTA=1` | blocking(未登记端内独有前缀) |
| 301 | `scripts/check-web-mp-route-carriers.mjs` | `HUSKY_SKIP_WEB_MP_ROUTE_CARRIERS=1` | blocking(缺承载/路由不存在/冲突) |
| 330 | `scripts/check-cross-end-route-contract.mjs` | `HUSKY_SKIP_CROSS_END_ROUTE_CONTRACT=1` | blocking(932 Web 路由逐条 carrier;漂移/未知即红;原 329 让号给皮肤门) |
| 330p | `scripts/check-cross-end-route-contract.mjs` | `HUSKY_SKIP_CROSS_END_ROUTE_CONTRACT=1` | blocking(push 面同判据,防绕过 pre-commit 直推) |
| 331 | `scripts/check-control-height-tokens.mjs` | `HUSKY_SKIP_CONTROL_HEIGHT=1` | blocking(单行控件 height/minHeight 裸数值即红;多行输入按规则豁免) |
| 331p | `scripts/check-control-height-tokens.mjs` | `HUSKY_SKIP_CONTROL_HEIGHT=1` | blocking(push 面同判据,防绕过 pre-commit 直推) |
| 332 | `scripts/check-typography-tokens.mjs` | `HUSKY_SKIP_TYPOGRAPHY=1` | blocking(逐文件对 `HEAD^` 棘轮:只拦本次新增的裸字号/字重/字族/字形;存量只报数;含 TS 字符串内联 CSS;`--full` 全量档任意裸值即红) |
| 332p | `scripts/check-typography-tokens.mjs` | `HUSKY_SKIP_TYPOGRAPHY=1` | blocking(push 面同判据,防绕过 pre-commit 直推) |
| 343 | `scripts/check-web-button-single-source.mjs` | `HUSKY_SKIP_WEB_BUTTON_SINGLE_SOURCE=1` | blocking(逐文件对 `HEAD^` 棘轮:只拦本次新增的自搓裸 `<button>` 与裸 `focus-visible:outline`;存量 1325/272 只报数;`--full` 全量档任意一处即红) |
| 343p | `scripts/check-web-button-single-source.mjs` | `HUSKY_SKIP_WEB_BUTTON_SINGLE_SOURCE=1` | blocking(push 面同判据,防绕过 pre-commit 直推) |
| 86 | `scripts/check-verify-tmp-files.mjs` | `HUSKY_SKIP_VERIFY_TMP_FILES=1` | blocking(2026-11-06 由 warn 升档;前置 = 全量档存量 0) |

> 各跳过变量名以 `scripts/guardian-runner.mjs` 的 `skipEnv` 现值为准(`AGENTS.md §0.8`);跳过只免本次退出码,不销账、不删台账,且必须留痕(守门 89 同款纪律)。

---

## 7. 添加新守门脚本流程

新增守门脚本(如 `check-xxx.mjs`)需 3 步:

1. **写脚本**:`scripts/check-xxx.mjs`,遵循现有脚本风格(`#!/usr/bin/env node` + JSDoc 注释 + `--staged` 模式 + exit 0/1)

2. **注册到 `.husky/pre-commit`**:在对应编号位置插入:
```javascript
// NN. xxx 守门(YYYY-MM-DD 立)
// 用途说明
if (!run('🔍 检查 xxx...', 'node scripts/check-xxx.mjs --staged')) {
  process.exit(1)
}
```

3. **更新 [本文 §10 守门脚本速查](./GATEKEEPERS.md)**:在对应族的条目里加一行,说明脚本用途(2026-11-04 起速查表已自 AGENTS.md 逐字迁入本文,AGENTS 只留指针)

**约定**:
- 阻塞项用 `if (!run(...)) { process.exit(1) }`
- warn-only / info-only 项用 `run(...)`(不检查返回值)
- 编号沿用现有顺序,新增项追加末尾或填补空缺编号(如 14 已移除)

---

## 8. 常见失败排查

### 8.1 i18n 守门失败

| 症状 | 守门项 | 修复命令 |
|------|--------|----------|
| zh-TW 简体字残留 | 2b | `node scripts/fix-zh-tw-residue.mjs --target=web --dry-run` 核对后写回 |
| ko 中文残留 | 2c | `node scripts/i18n-sync.mjs --target=all --auto-safe` 或手动补译 |
| en 破碎机翻 | 2e | `node scripts/check-i18n-broken-en.mjs --fix`(看建议手动改) |
| key parity 缺失 | 2 | `node scripts/i18n-add-keys.mjs` 补 key + `node scripts/i18n-sync.mjs --auto-safe` |

详见 [I18N.md §10 常见问题](./I18N.md)。

### 8.2 schema / dist 守门失败

| 症状 | 守门项 | 修复命令 |
|------|--------|----------|
| schema drift | 3 | `pnpm --filter @ihui/database drizzle-kit generate` |
| dist 陈旧 | 4 | `pnpm --filter <package> build` |
| dist UTF-16 BOM | 4b | `pnpm --filter <package> build`(重建) |
| api-client UTF-8 损坏 | 4c | `git checkout -- packages/api-client/src/endpoints/<file>` 恢复 |

### 8.3 UI 守门失败

| 症状 | 守门项 | 修复命令 |
|------|--------|----------|
| rounded-full 违规 | 11 | 改用规范圆角档位,详见 [UI_GUIDELINES.md §3](./UI_GUIDELINES.md) |
| 原生 title tooltip | 18 | 用 `<Tooltip>` 包裹替代 |
| CSS token 嵌套 | 17 | `hsl(var(--xxx))` → `var(--color-xxx)` |
| Tailwind class 冲突 | 20 | 用 `cn()` 合并或加 `// tailwind-class-conflict-allow` |

### 8.4 PROJECT_PLAN.md 守门失败

| 症状 | 守门项 | 修复命令 |
|------|--------|----------|
| 体积 > 50KB | 13b(warn-only) | 按 [AGENTS.md §1「完成即删」](../AGENTS.md) 把已结清登记行整行删除(默认出口器 `scripts/live-doc-edit.mjs`;归并走 `node scripts/plan-tasks-merge.mjs --heal --commit`)。归档机制已于 2026-10-16 退役 ⇒ 不再写 `.ihui-agent/archive/`、不留占位注释 |
| 已完成任务被误删 | 13c(已退役 2026-10-16,2026-10-29 摘净) | 该档已无守门(门体与镜像测试均已移除,不得恢复)。防误删现由 §1「完成即删」+ 门 71 `check-plan-line-loss.mjs`(未勾行保护)+ 门 229 `check-plan-closed-stock.mjs`(跨枚滞留)承担 |

### 8.5 push 失败

| 症状 | 阶段 | 修复 |
|------|------|------|
| post-commit push 失败 | post-commit | `git push origin <branch>` 手动重推 |
| pre-push typecheck 失败 | pre-push | 修复 TS 错误后重 push,或 `HUSKY_SKIP_TYPECHECK=1 git push`(其他 agent 代码) |
| local != remote | git-push-guard | 先 `node scripts/git-push-converge.mjs`(只读六态);真分叉再 `node scripts/git-sync-converge.mjs`(索引层合并,零触碰他人未提交文件;禁止 rebase) |

---

## 9. 巡检腿与常驻器物(不进提交链,§12e)

这些器物判的是**机器状态**或**派生产物新旧**,提交者结构上满足不了 ⇒ 一律不进 pre-commit / CI,挂在 `scripts/git-guardian.mjs` 的巡检轮或根 `package.json`。节流与超时以 guardian 里的常量现值为准。

| 器物 | 干什么 | 怎么手动跑 |
| --- | --- | --- |
| `scripts/heal-derived-in-checkout.mjs` | 派生产物(小程序离线语言包 / 四端 ui-routes)陈旧时**按被审面重生成并复量后才落 HEAD**(唯一落地接缝:blob 走对象空间 CAS,不写工作树) | `--family i18n|ui-routes [--json] [--dry-run|--check]` |
| `scripts/lib/derived-copy-state.mjs` | 判"盘上那份派生件能不能覆盖"的四态尺(equal / 滞后副本 / 未入库生成物 / 在飞),取不到凭据一律算在飞 | 被上面那枚 import |
| `scripts/lib/land-derived-blobs.mjs` | 派生件落地契约:`LAND_PATHS` 用 `;` 分隔、`LAND_BLOBS` 是 40 位 oid 清单、成功判据是"CAS 成功/回读"而非退出码 | 被上面那枚 import |
| `scripts/lib/push-divergence-watch.mjs` | 本地↔origin/main 真分叉的到人报警(三态 ok/breach/unjudged,身份 = 分档+持续档,不塞会抖的计数) | `--status` |
| `scripts/lib/i18n-bundle-inputs.mjs` | 离线包钉输入清单的**唯一构造规则**(生成器与守门 105 共用;加/减一层只改这一处) | 被两侧 import |
| `scripts/check-mirror-purge-intact.mjs --fix` | 守门 238 的修复出口(在飞副本闸 + 量级闸;拒绝时不猜) | `--fix [--staged] [--dry-run]` |

四个巡检腿(全在 `git-guardian.mjs`,全部判机器状态 ⇒ 不进提交链):

- `healI18nBundleLeg` / `healUiRoutesLeg` —— 上面那枚自愈器的调度器。离线包一族在主仓按面生成(实测整轮 2m51s,其中生成 12s),ui-routes 一族才建检出。
- `auditPushDivergenceLeg` —— 分叉到人。
- `healMirrorPurgeLeg` —— 守门 238 回潮通道的兜底。

**为什么生成器能跑进秒级**(2026-10-27 实测):闭包解析对每条说明符按 TS 惯例探 9 个候选路径,绝大多数**本来就不存在**;此前每个不存在的候选都起一个 git 进程(一轮约 8 万次 ⇒ 59 分 23 秒),现在一次 `ls-tree` 读满被审面整棵树 + 存在性全集短路,同一轮 **11.756s**。判据:`node scripts/gen-i18n-compressed.mjs --head` 的输出末行与守门 105 的「离线包自述钉:matched」要同时成立。

---

## 相关文档

- [本文 §10 守门脚本速查](./GATEKEEPERS.md) — 速查表本体(2026-11-04 自 AGENTS.md 逐字迁入;项数与编号同样以 runner 现值为准)
- [AGENTS.md §21](../AGENTS.md) — 任务完成硬定义 / git-push-guard 5 条标准
- [AGENTS.md §12/§16](../AGENTS.md) — `--no-verify` 合法性边界
- [I18N.md](./I18N.md) — i18n 守门脚本(第 2/2b/2c/2d/2e 项)详解
- [UI_GUIDELINES.md](./UI_GUIDELINES.md) — UI 守门(第 11/17/18/20 项)详解
- [MULTI_END.md](./MULTI_END.md) — 多端同步守门(第 21 项)详解
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 10. 守门脚本速查(自 AGENTS.md 迁入 2026-11-04)

> **出处与效力**:本节逐字迁自 `AGENTS.md` 的「## 守门脚本速查(压缩索引)」整节(2026-11-04,门 207 体积 96000B 硬顶;迁出不是删除,原文一字未改)。
> AGENTS.md 该节只留指针 + 三条不迁的硬约束(门 89 R4 / runner 现值唯一源 / immutable-exempt trailer);两处若有出入,**以本节原文为准**。
> `mode/blocking/skipEnv/编号` 仍以 `scripts/guardian-runner.mjs` 现值为准(§0.1),本文不复制第二份。

## 守门脚本速查(压缩索引)
- **横向口径**(适用于绝大多数内容门,勿逐门重抄):全量判 HEAD blob / `--staged` 判索引 blob / `--worktree` 仅人工;两面旗同给 exit 2;取不到判「无法判定」不回落;枚举到 0 判死;棘轮锚点 = 该文件 HEAD 自身违规数;行内豁免须带原因且多登记守门 108 存活期表;取证 = `--self-test` + §22c 镜像测试,例数现读;遮罩统一引 `scripts/lib/code-mask.mjs`,方向分两档(判字面量的门只遮注释,判代码结构的门注释与字符串都遮)。
- **门名点名索引 + 常驻工具清单**:整体迁 `README.md` 同名节与末段(R4 文档面含 README,不重复抄;原文 `.ihui-agent/archive/AGENTS_trim-2026-10-25b.md`)。
- tracked-but-ignored: `check-tracked-ignored.mjs`(236,blocking,只拦本次**新增**的 gitignored 路径;存量只报数;跳过 `HUSKY_SKIP_TRACKED_IGNORED`)
- **判据面不可变护栏(2026-10-30 接线)**:`check-immutable-guard.mjs` 判「判据面(门体 / `scripts/lib` / 豁免台账 / guardian-runner / AGENTS.md)被改动而提交信息无 `immutable-exempt: <≥10 字理由>`」;判据顺序单源 = `scripts/lib/immutable-guard.mjs` 的 `decide`,清单单源 = `scripts/data/immutable-guard.json`(坏/空/取不到 ⇒ exit 2,`reviewBy` 到期 ⇒ 红)。唯一调度器 = `git-guardian.mjs` 的 `auditImmutableGuardNewCommits()`;不进**守门批**(执行器无条件追加 `--staged`,那里结构上拿不到提交信息 ⇒ exit 2 ⇒ 恒堵门,§12e),但 `.husky/commit-msg` 2026-11-04 起另挂一档 `--staged --message-file "$1"` **只报不拦**的预警——目的是在"还改得动"时报,而非等 push 门才发现(那时只能由持钥方追认台账),判红经到人通道按稳定身份去重(§5e-3)。
- **教训候选稿合法性尺子**:`check-lesson-draft.mjs` 判 `lesson-draft.mjs` 候选稿形态(frontmatter 必填键齐 ∧ `writeBack` 恒 `immutable-exempt-required` ∧ kind 在策略白名单 ∧ 三段标题各恰一次 ∧ rule 不超上限 ∧ 不许自称「写回已完成」);判据源单量 = `scripts/data/lesson-writeback-policy.json`;0 合法/1 违规/2 未判定。用法 `node scripts/check-lesson-draft.mjs <稿路径>|--self-test`。
- **服务运行配置入库真相源对账尺** `check-service-inventory.mjs`(如实:未进提交链/CI/守门批 `guardian-runner.mjs` ⇒ 只在门 89 的 R3 报数集,不属 R4 射程;常驻派发 = `git-guardian.mjs` 的 `auditServiceInventory()`(30 分钟节流,只有 drift 发信,unjudged 只写日志);问责 = 手动 / `pnpm check:service-inventory` / 上述巡检轮):注册表实际值 ↔ 仓内 `scripts/data/service-inventory.json` 四键逐字节对账,三态 ok/drift/unjudged 绝不并桶;**枚举到 0 个候选服务 ⇒ exit 2 未判定**(§0.3,不用 0 冒充「没有」);清单只存脱敏形态,原始秘密不出仓不出 stdout。
<!-- 2026-11-03 守门 207 体积清偿留痕逐字在 .ihui-agent/archive/AGENTS_trim-2026-11-03.md;§0–§29 条款一条未减。 -->
- **暴露凭据主动轮换器(2026-10-30 立)**:`scripts/rotate-exposed-upstream-credentials.mjs` 按「已知暴露值」的 sha256 前缀走既有 refresh 通道轮换,并**验证旧值不再被接受**(只换不验 = 没做);登记面 `scripts/data/exposed-credentials.jsonl` 只住 fp 与出处、**绝不含凭据原文**;节律面 = `git-guardian.mjs` 的 `sweepExposedCredentialRotation()`(有未结清条目才动,空转零写零推零派生);取不到旧值/库不在线 ⇒ exit 2 未判定(§0.3)。用法 `--dry-run`/`--json`/`--list`/`--register`/`--retire`。
- **待拍板条目一律禁止(2026-10-23 机主强制令,凌驾本仓一切"呈批等人"惯例)**:台账与计划文档里**不允许存在或新增**任何"待拍板/等人拍板/需拍板/待用户确认"的任务条目——存量逐条由 agent 深度分析后按最优推荐方案直接执行结清(决策与依据写进结清注记或 commit message);增量由守门 130 F11 差值棘轮当场判红拦截。§24 的"暂停→确认"流程对本仓**不再适用**。
- `pnpm check:all` = `scripts/all-checks-runner.mjs`(子步骤跑完再汇总、不短路,条数现读)+ `pnpm check:dep-links:strict`。**牙有三态**:`--strict` 下「判不出」「台账腐烂」「文档与代码仍脱节且无有效豁免」⇒ exit 2 顶红。合法暂态唯一出口 = 登记表挂 `exemptUntil`(会到期)+ `exemptReason`(≥10 字):缺一半/过短/形态坏/已到期 ⇒ 视同无豁免顶红;豁免粘连(挂在非「仍存在」条上)判腐烂顶红(§0.7/§0.10)。
### 读数不得断行(强制)
- 「一格一读数」格子的**读数必须整条单行**;放不下只能减列/减栏,禁折行、禁截断、禁缩字号。只补 `nowrap` 会把折行变成溢出压邻格,列宽下限与栏阈值须与它同批改(算式与量法见 `docs/UI_GUIDELINES.md` §13)。守门 `check-readout-no-break.mjs`(240,blocking,含"摘掉即翻红"成对夹具);像素够不够本门不判,另用只读尺 `verify-wallboard-readout.mjs --locale <五语言>` 逐格量。
- **守门接线层对账**(89):`scripts/check-gate-wiring.mjs`(blocking,跳过 `HUSKY_SKIP_GATE_WIRING=1`)...**R1/R2** 头注或文档声称已接而五处权威点(`guardian-runner` ∪ `scripts/lib/pre-commit-hook.js` ∪ `.husky/*` ∪ 根 `package.json` ∪ `.github/workflows`+cert)零命中 ⇒ 拦;**R4** 已接线而 AGENTS.md/README.md 通篇未点名 ⇒ 拦(去后缀同名即算,文档面按 HEAD∪索引判,绝不读工作区);**R5** 同 id 登记两门 ⇒ 拦;**R7** dispatcher 依据文件不存在 ⇒ 拦;**R8** `stagedTriggers` 会让 `guardian-triggers.mjs` 当场抛错 ⇒ 拦;**R13** 一个注册对象里出现两个 `id:`/`script:` ⇒ 拦(插号器少写一个 `},` 或字段平铺,后写字段覆盖前写,被吞的那道门从注册表静默消失,R5 看不见它——两个 id 各出现一次,只是同处一个 `{}`)。R3/R6/弱接线只报数。台账 `scripts/gate-wiring-allowlist.json` 只救 R3;**R9** 判据与各条修法详解见归档 `.ihui-agent/archive/AGENTS_trim-2026-10-23c.md`。
- 端侧(RN / 共享源)同一约束,按宿主分五档:**等分格**行加 `flexWrap: 'wrap'` + 格加 `minWidth`(=`最坏读数单行宽`,两条缺一不可,只给 minWidth 是溢出压邻格、只给 flexWrap 时 `flex:1` 的 `flexBasis` 是 0 永不触发);**`space-between` 行 / `absolute` 容器**内的读数加 `flexShrink: 0`(否则行宽不够时先压读数、标签反而完整);**定宽格(`width:NN%` / `flexBasis`)**只能靠 `minWidth`(`flexShrink` 是纵向主轴属性,对横向定宽无效)。守门 `check-rn-readout-cell.mjs`(241,blocking,AST 判 JSX 父子关系,存量 23→69 处均已归零),写法见 `docs/UI_GUIDELINES.md` §13.4。
- **短信通道只读哨兵** `check-sms-channel-health.mjs`(2026-10-27 立,判机器状态不进提交链):吃本地投递审计表判短信通道健康(欠费停机型,如 OUT_OF_SERVICE 悬而无人喊),不碰云端接口、不引新凭据;判据/自检/派发面见门体头注。
- **跨端造页闭环腿(2026-10-26 立,巡检轮)**:`scripts/git-guardian.mjs` 的 `sweepCrossEndShellPages()` 把 `scripts/land-cross-end-shell-pages.mjs` 从"只能人工敲"变成 30 分钟自跑一轮:blob = `git show HEAD:<file> ⊕ 本批行`(盘上未提交字节一字节不读),结论走 `--json` 的 summary(形状由 `scripts/tests/cross-end-shell-sweep-dispatch.test.mjs` C1 钉住,不手抄);clean 即零写零推,blocked/pending 只写日志不喊人(§5e-1),结论取不到记未判定不记绿。判机器状态 ⇒ 不进提交链(§12e)。**容量上限**:单分包 2 MiB;判据 `scripts/lib/cross-end-subpackage-capacity.mjs`,门 110 **AB3** 兜底。
- **等条件条目同型禁止(2026-10-25 机主令,与待拍板禁令同族)**:台账里**不允许存在或新增**任何挂"等条件/等环境"桶的条目——出路只有三条:**agent 侧能当场做的当场做完**;真卡在机主动作面(供值/凭据/资质/控制台/真机扫码)的**改归属为「归:机主X面」出桶**(归他人桶,不是等条件桶);两者都不是的按观察类结清摘行(事实进 commit message)。机器级时序依赖的出路 = 把执行**器物化**(探测器自动找窗口),不是挂账等条件。增量由守门 130 F12 差值棘轮拦(基线 F12 键集,存量清偿后收窄为 `[]` 永久地板);派单统计里等条件桶应读 0;不得改措辞绕 v2 尺(§12f)。**兜底清扫器 `strip-banned-buckets.mjs`**(2026-10-25 立,与待拍板 F11 同射程):union 收敛器/复翻席不走提交链 ⇒ 棘轮拦不到"主动写回",由 guardian 巡检轮 `sweepBannedBuckets` 派发(5min 节流)自动摘 HEAD 面两桶未勾行并留痕 f12-purge;判据 import 单源(plan-task-index v2 尺 + readFieldsFace),结论行三态;镜像 `scripts/tests/strip-banned-buckets.test.mjs` 7 例(留痕在落地之后、落地不自带 CAS、已勾行不进射程)。复翻 union 带回行**必须同步摘禁令形态**(翻勾或改归属),否则本器 5 分钟内再摘。
- **git 网络与推送**:同步一律 `git fetch <remote> main` + `git merge --ff-only FETCH_HEAD`,**禁止 `git pull --rebase`**;rebase 由 `.husky/pre-rebase` 钩子机器硬拦(2026-10-24 立,凌晨 stash+rebase 烂尾事故根治;逃生口 = `IHUI_ALLOW_REBASE=1` + `IHUI_ALLOW_REBASE_REASON="<≥10字定向说明>"`,stderr 留痕)。**agent 禁止手写 `git push`**:origin 由 post-commit `git-push-guard.mjs` 自动异步推送(ahead 检测+后台 worker+回读验证,状态 `.ihui-agent/state/push-state.json`);**仓库只有 `origin` 一个远端**:国内代码镜像（旧代码镜像平台）与 `mirror-to-cn.yml` 作业已于 2026-10-23 整体弃用并删除,见到残留远端或跟踪引用应删掉而不是修。收尾核验只跑 `node scripts/git-push-converge.mjs`(只读六态);遇 non-FF 跑 `node scripts/git-sync-converge.mjs`(索引层合并,零触碰他人未提交文件),禁止手工 fetch/merge/push 循环。
- **238 镜像 purge 内容完好**:`check-mirror-purge-intact.mjs`(blocking,2026-10-23 立,射程 10 文档 = 4 版 README + AGENTS.md + 5 个 purge 覆盖文档;判据 M1–M4 全文见门体头注与 runner onFailHint,**此处不重抄** —— 判据字面量恰是本门的禁语,点名行写全会被本门当场判红;一行多条只计最先;绝对零容忍非差值棘轮;自检 19/镜像 10 例;跳过 `HUSKY_SKIP_MIRROR_PURGE_INTACT=1`)
- agent 跑 PowerShell 必须用 `pwsh.exe`(7+),禁 `powershell -File`/`powershell -Command`(5.1 的 UTF8→UTF16LE BOM bug、代码页截断);项目内 `.ps1` 第一行 `#requires -Version 7`;**例外**:`deploy/**` 的 `.ps1` 不吃该 pragma(守门 `check-pwsh-version.mjs` 对该面只报名,真判据在调用侧:调 `deploy/**.ps1` 必须显式 `pwsh` 或经 `.vbs` 包装);路径统一正斜杠;`.ps1` 用 UTF-8 with BOM 写。**根治@2026-10-29 实测**:嵌套 `pwsh -Command "…"` 双引号被外层(pwsh7)展开吃 $变量⇒ParserError;`-EncodedCommand` 编码必须是 UTF-16LE base64(UTF-8 字节错位=“CJK 乱码”假命令名);Bash 工具的 pwsh 恒带 -NoProfile 可绕用户 profile。正解=点源 `C:/Users/Public/Documents/PowerShell/ihui-shell-fix.ps1`(纯ASCII+BOM;pwshx 走 -EncodedCommand 零引号暴露、ihui-ps1 跑前自动补 BOM),真相源与三装载点登记见注记。〔取证细节逐字归档 `.ihui-agent/archive/AGENTS_powershell-shellfix-2026-10-29.md`〕
- 原速查整区归档于 `.ihui-agent/archive/AGENTS_full-pre-compact-2026-10-14.md`;本区只留门 89 + 横向口径 + 点名索引(R4:每道已接线门须在本文或 README 可见)。**mode/blocking、skipEnv、编号以 `scripts/guardian-runner.mjs` 现值为准**(§0.1)。
- **手动全量**:`node scripts/guardian-runner.mjs --staged`(pre-commit 模式)/不带为全量;失败不中断,跑完汇总再 exit 1(子门 exit 75 中断仍立即传播;`GUARDIAN_STOP_ON_FIRST=1` 恢复 fail-fast)。
- **207 体积对账**:`check-agents-doc-size.mjs`(blocking,预算 96,000 字节,跳过 `HUSKY_SKIP_AGENTS_DOC_SIZE=1`);阈值锚点 = 1,261,607B⇒ratio 1.000、96KB≈7.6%,非拍整数;阈值/定级以门体头注与 runner 现值为准。
- **非色档三族同源(2026-10-28 立)**:间距 `SPACING_STEPS` / 字号 `TYPE_STEPS`+`FONT_WEIGHTS` / 阴影 `ELEVATION_CSS` 是唯一真源,由 `scripts/sync-css-tokens.mjs` 生成到 tokens.css 的 `css-tokens:managed` 受管块(`@theme` 内末尾,47 档),web 由此获得 `p-md` / `text-body` / `shadow-elevation-md` 这类工具类(写进 `:root` 则 v4 一条工具类都不产出,见脚本头注 §二实测)。受管块是**派生态禁止手改**:改值改 TS 源后跑 `node scripts/sync-css-tokens.mjs --write`;守门 93 的 R9/R10/R11 判受管块与 TS 源逐值同源(缺档/漂移/多档三方向都红),`pnpm check:tokens-css` 可单跑。圆角仍走 `radius.js` 单源,不重复生成(同值两名生产者 = 漂移)。
- **结构与守护**:活 gitdir **按当次实测**(§0:`.git` 可能是 gitfile 指仓外 gitdir,判据现问 `git rev-parse --git-dir`/`--git-path <件>`,本文不存现状);仓外 gitdir 与 `.git-backup-*` 遗留形态**均禁删清**(§5b)。守护 = `git-guardian.mjs`(daemon + 计划任务 `IHUI-AI git-guardian` 每 2 分钟),分层自愈 `指针→环境→HEAD→嵌套 ref→本地备份→远端`,破坏性覆盖前先归档到 `gitArchiveDir()`,**手工抢修也不得把 `.git*` 归档 mv 到工作区根**。诊断 `node scripts/git-guardian.mjs --status|--check`;日志 `.ihui-agent/state/git-guardian.log`。〔原行(含 10-31 现读值)在 `.ihui-agent/archive/AGENTS_trim-2026-11-04d.md`〕
- **监控告警词表单一真相源**(275):canonical = `packages/types/src/monitor-vocabulary.ts` 的 `MONITOR_ALERT_SEVERITIES/STATUSES`(库列 severity/status 真值),web 只 re-export + 展示元数据;`check-monitor-alert-vocabulary.mjs` 按差值棘轮只拦新增同值副本(锚点=文件 HEAD 面自身,存量只报数)。
- **只读对账尺子不进提交链**(判机器状态/票面文本,提交者结构上满足不了 ⇒ 挂成提交门即 §12e 恒红门):`check-temp-landing.mjs`、`check-landed-reverts.mjs`(调度器 = guardian `auditLandedReverts()` 30min 轮)、`check-dispatch-premise.mjs`(需 `--ticket`)、`check-alertmanager-live-config.mjs`、`check-monitor-runtime-parity.mjs`。`check-cross-end-parity-drift.mjs` 已是例外:以 `--gate` + 索引面 / `--gate --push` 挂入提交链 302/302p,G-04 已由 P3 升 blocking。**会写盘的那格** = `repair-cross-end-mirror.mjs` 的 `healCrossEndMirror()` 30min 轮(只补登记表已有的声明缺口、他席在飞拒落、只留日志不喊人)。各尺判据见门体头注。〔原索引在 `.ihui-agent/archive/AGENTS_trim-2026-11-04d.md`〕
- **R4 点名补登记(2026-11-01/04,四条折一条)**:`check-redirect-target-origin-pinned.mjs`、`check-like-wildcard-escape.mjs`、`check-pool-isolation.mjs`、`check-autonomy-leg-health.mjs` 与 `check-dev-db-rotation-window.mjs`(判机器状态⇒**不进提交链**,调度=guardian 巡检轮,判据 import `auto-evolve.mjs` 零复算)、`check-plan-row-length.mjs`、`check-panel-metric-exists.mjs`、`check-hairline-separator.mjs`、`check-retry-aliases.mjs`、`check-permission-lease-bounded.mjs`(编号 293–297 均 blocking;**293 属元门档、本地 pre-commit 可跑,294–297 不是元门 ⇒ 真执行点在 CI 或 `IHUI_GATE_SCOPE=full`,别读成"本地已拦"**)、A8 黑腿维判据 `scripts/lib/autonomy-leg-liveness.mjs` + 清单 `scripts/data/autonomy-leg-liveness.json`(A1-A7 在位已量、时长未量)。各维判据见门体头注。另:门 222 `check-panel-datasource-wiring.mjs`(blocking,A 面板 uid 必须在 provisioning 中、B 声明了零面板使用只报数、C gridPos 相交/越界;自检 `--self-test` + 镜像 `scripts/tests/check-panel-datasource-wiring.test.mjs`;跳过 `HUSKY_SKIP_PANEL_DATASOURCE_WIRING=1`)。〔原四条逐字在 `.ihui-agent/archive/AGENTS_trim-2026-11-04c.md`〕
- **门 11d 族 7"语义分隔件"豁免收窄(2026-11-11)**:发丝线(`h-px bg-*` / RN `height:1+中性 backgroundColor`)的 `role="separator"` / 宿主 `*Separator` 豁免收窄为**交互式手柄** —— 元素窗口须同时带拖拽/调整交互特征(`aria-orientation`/`onPointerDown`/`onMouseDown`/`tabIndex`)才放过(指纹住在 `structuralTypeOf`,`check-hairline-separator.mjs` import 同一份、同判);菜单类分隔组件(Radix Separator / DropdownMenuSeparator / ContextMenuSeparator / `divider:true` 渲染线)不再享豁免,命中纯线形状照判,替代 = `DropdownMenu.Label` 分组 + 间距。立因:菜单分割线借旧"语义分隔件"豁免整族漏网,机主定档清零;带文本标题的折叠结构件(compression-divider)不带纯线形状,不受影响。
- **改判据面/守门脚本一律带豁免 trailer(2026-11-02 机主定档)**:凡本次提交触及受保护面(清单现读 `scripts/data/immutable-guard.json`:`scripts/check-*.mjs`、`scripts/lib/**`、`scripts/data/*-exemptions.json`、`scripts/guardian-runner.mjs`、`AGENTS.md`、清单自身),提交信息正文必须带一行 `immutable-exempt: <≥10 字理由>`;无 trailer 即 `undeclared`,`--audit-new` 事后判红,**且提交者自己改不了这一格**(`--record` 只对已声明项留痕);"先提交、后补声明"的唯一合法出路 = 持钥方追认台账 `scripts/data/immutable-guard-acks.jsonl`(`--ack <40位sha> --reason --by --expires`:逐枚具名、必到期、验不过即不生效,台账自身也登记在受保护面上)——自治会话手里没有这把钥匙 ⇒ 判据面那一格结构上只能由人结清,所以 `auto-evolve` 落账腿对命中判据面的产物整批拒收。多席并行改 `check-ops-patrol.mjs` / `check-typecheck.mjs` 同此。
- **本票新增只读哨兵点名(R4 义务,2026-11-04)**:`check-git-probe-headroom.mjs` 量「`git status` 到宿主 5000ms 探测预算之间的余量」(此前无尺子量余量本身 = 安静失效型)。五维定级 `status-latency`/`collector-tailers`/`monitor-trust`/`accel-live`/`app-probe-stall`(量宿主卡死重放,它不自愈),另 `untracked-walk-share` 只归因;阈值一律标出处不自拍,算式见门体头注。两要点:① `accel-live` = 活 gitdir config 说 fsmonitor+untrackedCache 开着而索引尾区缺 FSMN/UNTR ⇒ drift(整份替换索引会抹掉扩展,实测 `git status` 连跑 5 次不自愈 ⇒ 账面启用≠真生效;出路 `git update-index --untracked-cache`,反复掉就关回);② 判机器状态 ⇒ **刻意不进提交链**(§12e;反向锁钉「注册进 guardian-runner 即红」)。调度 = `git-guardian.mjs` 的 `sweepGitProbeHeadroom()`,main 单轮 + daemon tick 双挂点共用节流戳,判过 30min / 未判定 10min(先写戳后判定 = 哨兵自己成静默源)。两路读数(块面 + git 自测)不一致 ⇒ 未判定,不挑一个信;例数一律现读(§0.1)。〔立因与实测账原文在 `.ihui-agent/archive/AGENTS_trim-2026-11-04c.md`〕
- **`deferred@` 到期由门 292 判**(`check-plan-deferred-expiry.mjs`):`deferred@YYYY-MM-DD(到期复评)` 到期即红,不再靠人记。
- **工作流/部署脚本死引用(298,blocking,跳过 `HUSKY_SKIP_DEAD_SCRIPT_REFS=1`)**:`check-dead-script-refs.mjs` 判 `deploy/**` 与 `.github/workflows/**` 引用的 `scripts/*.ts|mjs` 是否存在:cwd 按 `working-directory`(步骤级>job 级 defaults)、`pnpm --filter` exec、shell `cd`、Dockerfile `WORKDIR`、相对/祖先路径解析;能定 cwd 判真死 exit 1,定不了 exit 2 不折绿;回滚态(HEAD 有、工作树缺)只报数。`--staged` 复验、`--self-test` 自检。
- **自主环判据不变量守卫(299,blocking,跳过 `HUSKY_SKIP_AUTONOMY_INVARIANTS=1` 须附定向说明)**:`check-autonomy-invariants.mjs` 治多会话共树的**整片旧基线回写**这一型。立因(2026-11-05 实测):一席的在飞副本若是当天落地前的基线(当次现读工作树 `scripts/auto-evolve.mjs` 2851 行 vs HEAD 2263 行,且**缺当天全部 6 项判据**),它提交时是整文件回写,会把 HEAD 上今天的判据静默抹掉;而门 84 R1 要"暂存 blob == 某祖先"(它带新增 ⇒ 不等于任何祖先,放行)、`check-immutable-guard` 只管受保护面(调度器刻意不在面上)、分档对账测试住在 CI/nightly 层 ⇒ **提交链上原本没人抓得住**。判据 = **绝对要求,非差值棘轮**:清单 `scripts/data/autonomy-invariants.json` 的每条锚点必须在被审面逐字实有 —— 这里的失效型就是"悄悄少一条",拿该文件自身历史违规数当锚点等于自我豁免。清单取不到/JSON 坏/`entries` 空/某份文件取不到面 ⇒ 一律未判定不折绿(§0.3)。解禁某条锚点的唯一出路 = 改清单并在**同一枚提交**里带上改名后的新锚点(不留"清单还认旧名"的僵尸);无行内豁免位。射程由 `stagedTriggers` 收在调度器 + 阶梯 + 健康尺 + 清单 + 门体本身。自检 9 例含"整片回写成旧版 ⇒ drift"这条反向牙。
- **新增共享屏必须壳或台账二选一**:`packages/app/src/features/**` 新增 `*Screen.tsx` 时,同一提交内必须给 `apps/mobile-rn/src/screens/` 落对应薄壳(可先 `node scripts/gen-rn-shell-scaffold.mjs --screen <spec> --write` 生成骨架再人工补数据源),或在 `scripts/data/rn-host-shell-manual.json` 登记 owner/expires/evidence;两者都没有 ⇒ `check-rn-host-shell-coverage.mjs` 判红并打印造壳命令。
- **import 目标完整性(324,blocking,跳过 `HUSKY_SKIP_IMPORT_INTEGRITY=1`)**:`check-import-integrity.mjs`。立因 = 2026-11-15 一天内两批同型故障(`093e778d7e` / `c6ce232d0c5` 两笔"全量提交工作树"兜底提交):引用方进库、被引用文件当刻不在工作树 ⇒ `@/stores/appearance-scope`、`./message-style-menu`、`@/lib/bionic-reading`、`@/hooks/use-resolved-appearance`、`rn-compat/press-handlers.ts` 悬空,`apps/web` 与 `apps/miniapp-taro` 的 typecheck 结构性红。杀伤力不在当笔 —— **此后每一笔**的 pre-push typecheck 都必然红,逼所有人 `--no-verify`,一次绕门等于该提交上全部守门作废。判据 R1 本地/别名引用必须解析到同一棵树、R2 差值棘轮只拦本笔新增、R3 尺子失效 exit 2;测试面不判(虚拟模块/`?raw`/反向断言全是假红)。立门现读存量 0 处 / 0 文件(8256 候选),故直接 blocking。判据条文与出口见 §3g。
- **容器描边角色系统(323,blocking,跳过 `HUSKY_SKIP_BORDER_SYSTEM=1`)**:`check-border-system.mjs`。6 条判据 R1–R6:alpha 角色只许 `rgba()` 阶梯、禁 `border-border/N` 双层 alpha、`border-primary`/`ring-primary` 仅 focus、ui-react 原语宽度仅 1/2、三端 8 角色齐全、alpha 角色禁再叠 `/N`(focus/selected/danger 不透明可单层 `/N`)。工作树面全量、`--staged` 只判新增行;2.0 起聚焦固定 2px `outline`(offset 2)、分隔线取 default、弹层取 strong。判据条文与出口见 §3f。2026-11-15 立,配套单源 = tokens.css 的 8 个 `--color-stroke-*`。
- **字体面覆盖与回退链对账(313,blocking,跳过 `HUSKY_SKIP_TYPOGRAPHY_FACE_COVERAGE=1` 须附定向说明)**:`check-typography-face-coverage.mjs`。立因(2026-11-10 用户报"界面里字体一个粗一个细,看着不像一个字体";字体这一层此前全仓无门可守,字号/圆角/描边都有门)。2027-01-02 第55-56批已统一为 HarmonyOS Sans SC 四档官方完整字库（Light 300 / Regular 400 / Medium 500 / Bold 600 800，每档 29063 码位、20902 汉字），本门继续作防回潮硬闸，三臂:
  - **T1 字重必须有面**:档位表(`typography.ts` 的 `FONT_WEIGHTS`/`TYPE_STEPS.weight` + `tokens.css` 的 `--text-*--font-weight`)请求的每个字重（300/400/500/600/700/800）,必须在 `apps/web/app/globals.css` + `apps/web/app/font-slices.css` 里被某条 `@font-face` 的**显式字重区间**覆盖；现行四档声明为 300 / 400 / 500 / 600 800，Bold 显式覆盖 600–800，禁止退回缺面、单点 Bold 或浏览器合成假粗。
  - **T2 完整字库防缩水**:`scripts/data/font-subset-manifest.json` 各 GB2312 档汉字数不得低于 `scripts/data/typography-face-baseline.json` 基线(唯一写入口 `--update-baseline`,只钉 gb2312 档 —— 窄档由源码扫描得出,钉它会造出"删一个中文字就红"的恒红门,§12e)；manifest 仅作历史棘轮基线，现行四档均为官方完整字库；`globals.css`/`font-slices.css` 引用的每个 `/fonts/*.woff2` 必须在该判定面上存在；缺字哨兵必须为 `ok`。
  - **T3 回退链与假粗**:`--font-sans` 必须含中文现代黑体族且排在 `ui-sans-serif`/`system-ui` 之前(否则缺字落"系统默认 sans-serif",在默认被设成宋体的机器上当场换脸;注释里的裸族名不算数,判据先剥注释)；单面 display 家族(EDIX)必须声明字重区间,否则 `font-bold` 走浏览器**合成假粗**,与同版面真 Bold 并存即"两套字"。
  现行资产核验 = `apps/web/app/font-slices.css` 68 个切片（四档 × 17）全部在位；`python scripts/subset-fonts.py` 仅保留为历史子集工具，**不得再用于缩减现行四档字库**。复验 `--staged`;自检 `--self-test` + `node --test scripts/tests/check-typography-face-coverage.test.mjs`(12 例,含四条变异夹具反向牙:600/800 面被收回 / EDIX 退回单点 / 中文族被删 / 拉丁截胡)。
## 速查索引(自 AGENTS.md 迁入,2026-12-03)

> 逐字迁入,判据与内容一字未改;门名全量清单见 `README.md`「守门门名全量清单」。档位与应急变量一律以 `scripts/guardian-runner.mjs` 与各门体现值为准。

- **两端同名组件 props 对账由门 288 判**(`check-cross-end-component-props-parity.mjs`):在册对的 onlyRn/onlyMini/reqDrift 差值棘轮,新键或新对未落账 ⇒ 红;命名差异只走 `scripts/data/component-props-equivalence.json`(mapped 不计存量,行为缺口不得入表);整对 `not-applicable` 裁决须 owner+expires+evidence+why 且证据是真 `文件:行`;落账仅 `--update-baseline`;应急 `HUSKY_SKIP_CROSS_END_PROPS_PARITY=1`。详见 `docs/GATEKEEPERS.md §3b`。
- **小程序交互卫生由门 290 判**(`check-miniapp-interaction-hygiene.mjs`):A1 假可点/A2 空端口 blocking;A3 无按压反馈/A4 modal 误用只出 advisory(不进退出码);台账 `scripts/data/miniapp-interaction-allowlist.json` 到期即红;应急 `HUSKY_SKIP_MINIAPP_INTERACTION_HYGIENE=1`。A3 可挂账但非销账(条款见 §9),自查 `node scripts/check-miniapp-interaction-hygiene.mjs --gate`。
- **web↔RN 措辞一致性由门 291 判**(`check-web-rn-copy-parity.mjs`):B1 同屏 web 已走 i18n、RN 仍硬编码同文案 ⇒ blocking;B2 同值异键只出 advisory;台账 `scripts/data/web-rn-copy-diffs.json` 到期即红;应急 `HUSKY_SKIP_WEB_RN_COPY_PARITY=1`。B1/B2 只比逐字相等是盲区,故补 B3 同义键异值;B1/B3 新增未挂账 ⇒ 红,自查 `node scripts/check-web-rn-copy-parity.mjs`。
- **项目品牌图标统一官方 Logo 由门 333 判**(`check-brand-logo.mjs`):4 个品牌 SVG 必须内嵌 `apps/web/public/images/logo.png` 且不得含 `<text>` 纯文字标,离线页 ≥2 处官方标,移动端 `gen-assets.mjs` 必须以 `images/logo.png` 为源;带“智汇 AI”/“智汇AI社区”文字的组合锁(RN/Web 副本)必须不存在,RN 登录页必须改用纯图标 `logo.png`;任一处回潮即红;应急 `HUSKY_SKIP_BRAND_LOGO=1`;自查 `node scripts/check-brand-logo.mjs --staged`。
- **API 端点扫描(生成器,非门,2026-11-09)**:`scripts/scan-api-routes.mjs`(`npm run gen:api-endpoints`;`--report-only` 只报不写),从 `apps/api/src/routes/**/*.ts` 抽 Fastify 挂载图,供 `gen-ai-tools-from-routes.mjs` 做存在性校验;零依赖、秒级;与 `check-api-routes.mjs` 的取值重复与精度边界见脚本头注。
- **A8 黑腿探测器(2026-11-04)**:判据 `scripts/lib/autonomy-leg-liveness.mjs` + 清单 `scripts/data/autonomy-leg-liveness.json`,量各腿"多久没动"。
- **读准防线元门点名(R4,2026-11-07)**:`check-face-spec-hardcode` / `check-face-empty-guard-coverage` / `check-generated-pin-face` / `check-gate-owner-declaration` / `check-worktree-link-integrity`,由 `run-reading-trust-defense.mjs` 统一调度(CI = `.github/workflows/reading-trust-defense.yml`);编号 / 档位以 runner 现值为准。
- **临时派生检出寿命由 Y-71 判**(`scripts/check-temp-worktree-lifetime.mjs`,warn 档、只读哨兵绝不 prune):扫 `git worktree list` 里落在 `scratch/` / `D:\DevEnv\Temp` / `$env:TEMP` 下的派生检出,`silentMs≥24h` 或目录 `ageMs≥48h` 判 stale、目录已缺而条目仍在判 orphan,mixed 一并点名;`--json` 出结构化,exit 0=ok / 1=stale|orphan|mixed / 2=未判定;自查 `node scripts/check-temp-worktree-lifetime.mjs`。
- **屏/路由/小程序页登记同步由门 302r 判**(`check-screen-registration-sync.mjs`):提交期双向对账——新增 web 页 / RN 屏必须能在 `scripts/data/web-rn-screen-map.jsonl` 找到认领,新增小程序页必须进 `app.config.ts` pages / subPackages;加了屏/路由却没登记、登记了幽灵键、pages 双向不一致 ⇒ 判红;档位与 runner 同形(warn:只报数不阻断),push 面由 302p 兜底;runner 现读未设 skipEnv ⇒ 无应急跳过变量;自检 `node --test scripts/tests/check-screen-registration-sync.test.mjs`,自查 `node scripts/check-screen-registration-sync.mjs --staged`。
- **12i 旧 blob 回写由门 298 判**(`scripts/check-staged-downgrade.mjs`,2026-11-03 立):暂存内容**整 blob 逐字**等于该路径某枚祖先提交、而 HEAD 已有更新版本 ⇒ 红并点名「路径 + 祖先 sha + HEAD oid」(这是"`git add <file>` 交旧基线"的机器化;祖先窗口默认 80 枚,判据单源 `scripts/lib/ancestor-downgrade.mjs`);确属有意回滚须在提交正文写一行 `intentional-revert: <依据>`(≥8 字符)⇒ 放行并留痕 `.ihui-agent/state/intentional-revert.jsonl`;应急 `HUSKY_SKIP_STALE_DOWNGRADE=1`(跳门留痕)。写手侧同一判据已前置到 `gen-ui-mirror --apply`:派生结果若逐字等于祖先旧档,一律拒写并点名 `downgrade=`。
- **207 体积对账**:`check-agents-doc-size.mjs`(blocking,预算 96,000 字节,**无逃生舱**——超限只能裁剪,不得加回 skipEnv;runner 现读未设 skipEnv);阈值出处与定级以门体头注及 runner 现值为准。
- **防膨胀器物存活由门判**(`scripts/check-bloat-guards-alive.mjs`):按终态符号存在性判,不判 diff;git-guardian/prune-tmp-scratch 关键机制被整份退回即红;自查 `node scripts/check-bloat-guards-alive.mjs --self-test`,无应急跳过变量,档位以 runner 现值为准。
- **横向边线单一源由门判**(`scripts/check-horizontal-gutter.mjs`):首页关键 padding/margin 必须走 `home-layout-spec`,新页面自造横向值即红;存量在 `scripts/data/horizontal-gutter-baseline.json` 差值棘轮;自查 `node scripts/check-horizontal-gutter.mjs`,无应急跳过变量。

### 343-badge-xs · 微徽章档(2026-12-12 立)

现读:全量 269 处(本轮 320 → 312 → 269)。

**remote 三组件文件级豁免(+43 降)**:
`remote-floating-panel.tsx`(20) / `remote-header-bar.tsx`(18) / `remote-session-panel.tsx`(5)
与 `remote/page.tsx`、`src/components/remote/RemoteConsole.tsx` 同属「远程控制台沉浸黑底视觉域」——
特征逐条对上:`font-[weight:inherit]` 继承字重、`border-white/30` 半透明白描边、
`hover:bg-white/10` 半透明悬停、`max-md:` 响应式切换(基座 `inline-flex` 会盖掉 `hidden`)、
画布浮层绝对定位、`'…' + (cond ? 'a' : 'b')` 运行时拼接。迁 `Button` 会同时丢字重继承、
响应式切换与浮层定位。复核期限 `@2027-06-30`,与其他两份同域豁免同一出路。

**新立两档(依据 = 18 处逐字相同的真实写法,非凭想象造档)**:

- `size: 'badge-xs'` = `h-auto px-1.5 py-0.5 rounded-md text-size-caption`
- `variant: 'muted'` = `bg-muted/50 text-muted-foreground transition-colors hover:bg-muted`

为什么必须立档而不是迁 `xs`:`xs` 是 `h-7`(28px)**定高**且字号写死 `text-xs`;
微徽章要的是「高度由内容撑(`h-auto`) + 字号走 `text-size-caption` 令牌」,
既有 `default/sm/xs/icon-*` 各档都表达不了。按 §4「需要新高度先在 size 表立档」执行,
不改任何既有档位 ⇒ 存量调用零影响。

18 处分布(首见 `handoff-package-card.tsx`):`side-task-lifecycle-card` ×3、
`connector-auth-card` ×2、`progress-sections/worktree-card` ×2,以及
`AuthoritativeBenchmark` / `boot-status/page` / `quota-ownership-card` /
`turn-status-badge` / `pr-checks-card` / `auto-topup-settings` / `input-source-cards` /
`mcp-status-notice` / `writing-block` / `hook-failure-card` 各 1 处。

**注意**:18 处里含 `<span>`/`<div>` 徽章(非 `<button>`),迁移前须逐处确认标签类型 ——
只迁 `<button>` 的才是降门 343 存量。

**聚类方法学(可复用)**:`apps/web` 下 242 处裸 button(独立脚本复刻门 343 判定)的
className token 频次 Top:`rounded-*` 229 / `px-*` 191 / `py-*` 164 / `items-center` 125 /
`border` 120 / `gap-*` 106 / `inline-flex` 87 / `transition-colors` 85。
画像说明这批存量绝大多数是**小尺寸文本按钮 / 徽章按钮 / 行内操作**,不是主按钮 ——
所以「统一」的正确形态是补齐档位让它们有处可去,不是把它们硬塞进 `default` 档。

#### 微徽章迁移实测(2026-12-12)

**门前读数**:320 → 312(role 豁免) → 269(remote 三文件) → **257**(微徽章 13 处)。

**18 处微徽章写法不是「9 处一模一样」,是 6 种变体** —— 这一点必须先看清再动手:

| 变体 | 处数 | 处置 |
|---|---|---|
| 标准体(`text-muted-foreground` + `hover:text-foreground`) | 9 | 迁 `<Button variant="muted" size="badge-xs">` |
| 带额外布局类(`gap-1` / `self-start`) | 2 | 同上,额外类保留进 `className` |
| `text-foreground` 强调体 | 2 | 同上 + `className="text-foreground"` 只改文字色 |
| 缺前景色(继承父级) | 1 | **不迁**(迁了会强制加 `text-muted-foreground` ⇒ 观感变化) |
| `className={cn(...)}` 动态拼接 | 1 | **不迁**(静态判据读不到完整外观,且原处有 30px 紧凑档行内豁免注释) |
| 字符串常量(非 JSX) | 1 | **不迁**(是 `actionButtonClass` 常量,非标签) |
| `<span>` 徽章 | 2 | **不迁**(不是按钮) |

**基座 muted 变体首版漏了 `hover:text-foreground`** —— 立档时没逐字比对调用点就落盘,迁移时才对齐。
教训:立档必须先把同族调用点的完整写法取齐再定档,不能凭「大致是这样」写。

**迁移用 `@babel/parser` 精确定位而非正则** —— 正则改 JSX 会漏掉多行属性、误配 `</button>` 的配对。
定位 `openingElement.start` + `closingElement.end` 做切片替换,从后往前替换保偏移。

**typecheck web 的存量红与本次无关**:6 类 `exam-history`/`page.test.tsx` 的 TS2769/TS2786、
7 类 `liquid-glass/controls/Checkbox.tsx` 的 TS2307/TS18048/TS2532(缺 `@ui-sdk/react/checkbox` 模块)。
改动后 9 个文件 + 基座全部不在报错清单内。

> **后续(2026-12-13,提交 `844b8a42c`)**:本段点名的两族存量已全部清偿 ——
> ① `exam-history`/`page.test.tsx` 两个测试随 `user/exam/page.tsx` 收为重定向壳而退役
> (共享屏 `ExamHistoryScreen` 不动,RN 端仍在用),接替者为 `member/exam/record/__tests__/page.test.tsx`;
> ② `liquid-glass/controls/Checkbox.tsx` 随整个死模块删除。本段保留原文作为历史诊断记录。

#### master 域:补丁收进 base,而不是继续打补丁(2026-12-12)

门 343 现读 **257 → 254**。这 3 处的降量是副产品,真正修的是薄壳的根因。

**发现**:`master-button.tsx`(同日早些时候立的域内薄壳)已有 17 个消费文件、
37 处调用 —— **不是死壳**。但它的 base 写的是 `gap-1` + `disabled:opacity-40`,
而真实需求是 `gap-1.5` + `disabled:opacity-50`:
`disabled:opacity-50` 在 master 目录出现 **19 次**、`gap-1.5` 出现 **60+ 次**,
37 处调用里约 18 处正在用 `className` 逐个补这两个值。

**这就是「统一」的反面**:薄壳建起来了,但每个调用方都在自己补 ——
补丁散在 9 处,源头还是错的。统一不是把补丁写得更整齐,是**把补丁收进 base**。

**做法**(净观感零变化,因为收进去的就是补丁本来的值):
- base `gap-1` → `gap-1.5`、`disabled:opacity-40` → `disabled:opacity-50`
- `dangerSolid` 档补 `font-medium`(与那 3 处删除确认逐字等价)
- 用 `@babel/parser` 剥掉 9 处调用里的 `gap-1.5` / `disabled:opacity-50` 补丁
  (其余类如 `px-3`、`ml-auto` 保留;剥空的整个 className 属性删掉,不留 `className=""`)

**`dangerSolid` 此前是零消费方的空档** —— 它的注释写着「最终确认(实底红,3 处)」,
但那 3 处根本没迁,还是裸 `<button>`。同一个删除确认对话框里「取消」已用
`MasterButton`(还带 `className="disabled:opacity-50"` 补丁)、「确认删除」却还是裸 button,
典型的半成品。本笔把 3 处迁为 `tone="dangerSolid" size="label"`,该档**首次真正装车**。

**观测方法学第二个坑(PowerShell)**:`Select-String -Path 'apps/web/src/**/*.tsx'`
在 PowerShell 里 `**` **不是递归通配**,会静默返回 0 命中 —— 据此判「MasterButton 零消费」
会得出完全相反的结论(实际 17 个文件)。查引用面一律用 `Grep` 工具或 `git grep`,不用裸 glob。

**未处理(留给下一批)**:`registry-approval-list.tsx` 3 处 ——
`L102` 用裸 hex `border-[#e4d6bd]`(§4 违规,须换成 `master-gold-*` 令牌)、
`L161` 的 hover 是 `bg-master-soft-3`、`L76` 是 `px-3 py-2` 而非 `px-3.5`,
三处都不完全匹配现有六档 —— 需先定档再迁,不硬塞。

#### 剩余存量的真实形态:配档位路线到此为止(2026-12-12)

门 343 现读 **254**。查完四域后可以下一个定论:**剩下的不再是"同一套外观被抄了 N 份",而是"每次都是临时写的"**。

**四域聚类(复刻门判据,按完整 className 逐字比对)**:

| 域 | 处数 | 文件 | 成簇(≥3 逐字相同) |
|---|---|---|---|
| `app/(main)/admin` | 7 | 6 | **0 簇** |
| `app/(main)/share` | 6 | 4 | **0 簇** |
| `src/gen-app` | 4 | 2 | **0 簇** |
| `src/components/ai` | 25 | 17 | **0 簇** |

全仓 151 处(复刻口径)里,成簇的只有已经处理过的两族(master 域 14 处、微徽章 9 处)。
**没有第三个"逐字相同 ≥3 处"的簇** —— 这就是"立档 + 批量迁"这条路的终点。

**为什么立不出"padding 撑高档"**:114 处(75%)**没有定高**(`h-*`),靠 padding 撑开,
而 Button 基座每一档都是 `h-*` 定高。看着像是缺一个"撑高档",但实测:

**114 处发散到 43 种 padding/字号组合**(Top 7 只覆盖 40 处 / 35%):
`px-2 py-1 text-size-caption` ×9、`px-3 py-1.5 text-label` ×6、`px-3 py-1.5 text-size-caption` ×6、
`px-1.5 py-0.5 text-size-badge` ×5、`px-2 py-1 text-size-badge` ×5、`px-2 py-1 text-label` ×5、
`px-2 py-0.5 text-size-badge` ×4 …… 且同 padding 下 `text-label`(12px)与 `text-size-caption`(11px)混用。

**43 种 = 平均每种 2.6 处**,立一个档覆盖不了,立七个档等于把 43 种换皮成 7 种再由各处 `className` 覆盖回来 ——
那是把乱搬到另一处。**结论:这批不该"统一到某个档",该"逐个确认它是不是真需要自成一形"。**

**"门误判容器"这个假说不成立**:判别信号探针(`text-left` / `justify-start` / `flex-col` / `items-start`)
只命中 **4 处(2.6%)** —— `ai-capture-tab` 的空态上传区、`parent-views` 的卡片、`resource-library` 的行、
`page.tsx` 的代码块。151 处里 147 处确实是"按钮型",门没冤枉它们。

**顺手查清的一个假警报**:`text-size-caption` 在 `packages/design-tokens` 的 CSS 里搜不到 `--text-size-*`,
一度怀疑"上千处字号类全是无效 no-op"。实测**不是**:`text-size-*` 由
`packages/design-tokens/src/styles/tailwind-text-aliases.css` 的 `@utility` 逐条落地
(`text-size-caption` = `var(--text-caption)` = 11px),构建产物 `.next/**/*.css` 能命中该类名。
两套命名(`text-caption` 与 `text-size-caption`)**同值等价**,不是漂移。

**但查这条时抓到一个真错**:`scripts/cross-end-ui-parity-baseline.json` 里 `CategoryBar` 的豁免理由
写着「item `text-size-caption`=13」—— `text-size-caption` 是 **11px**,13px 来自 `--text-body-sm`。
数值对(10/13 逐值同)、归因错。已改正并注明出处,避免下一个人按错误归因去"修" 11px。

**对账门(128)因本批两个立档被咬,已按 §4 处置**:`badge-xs` 的 `px-1.5 py-0.5` 引入几何值 2/6,
web 腿报「Button 仅 web 几何」。**没有给 RN/小程序补数字**(那是为消红造第二来源),
而是在 `webWaivers` 显式登记 `Button` 一条:理由写明该档是 web 独占微徽章档、2/6 就是 `py-0.5`/`px-1.5`
不是新造刻度、RN 小程序无对应消费方;到期 `2027-06-30`。门复验 `GATE_EXIT=0`。
将来若 RN/小程序真出现微徽章需求,正路是把它提升进 `SHARED_BUTTON_SIZE_CLASSES` 再同步三端,不是各自加档。

**观测方法学第三个坑(同一天第三次)**:`Select-String -Path 'apps/web/**/*.tsx'` 在 PowerShell 里
`**` 不递归、静默返回 0 命中(前两次分别是判 `MasterButton` 零消费、判字号类零存在)。
**查引用面一律 `Grep` 工具或 `git grep`,不用裸 glob。**

#### 容器型可点项归 TapTarget(2026-12-12)

门 343 存量 **255 → 251**。这 4 处不是"按钮样式不统一",是**被当成按钮的容器**:

| 位置 | 它到底是什么 | 原 className 关键特征 |
|---|---|---|
| `edu/.../procurement/components/ai-capture-tab.tsx:145` | 整块拍照上传区(`h-56 w-full`,图标 + 两行说明) | `border-dashed` |
| `edu/parent/parent-views.tsx:130` | 孩子卡片(头像 + 多行信息,内容 690 字符) | `group` + `p-3 text-left` |
| `settings/login-security/page.tsx:936` | 恢复码可复制块 | `cursor-pointer` + `font-mono text-left` |
| `ai-generation/resource-library.tsx:190` | 资源卡片(缩略图 + 元信息,内容 960 字符) | `space-y-1` + `p-2 text-left` |

**为什么不是迁 `Button`**:这四处的"外观"就是它们作为容器的样子(虚线框、卡片底、代码块),
Button 的 size/variant 档会强加定高与按钮底色。而 `TapTarget` 的契约恰好是
**不注入任何尺寸/颜色/圆角/display,className 原样透传 ⇒ 视觉零变化**,
只补两样它们原本真的缺的东西:**统一焦点环**(`FOCUS_RING_CLASS` 单源)与**禁用语义**。
这 4 处此前**一个都没有 `focus-visible` 类** —— 键盘用户点到它们时看不见焦点在哪,这是可访问性缺陷,不是风格问题。

**我自己在这笔里犯的错(当场被 typecheck 抓住)**:首版补 import 的判据写的是
`if (!/\bTapTarget\b/.test(out.replace(/<TapTarget/g, '')))` —— 只清掉了开标签,
`</TapTarget>` 还在文本里,于是正则判定"已经导入",3 个文件漏加 import,
`tsc` 直接报 3 个文件 6 条 `TS2304 Cannot find name 'TapTarget'`。
**教训:判"是否已导入"要看 import 声明的 AST 节点(`ImportSpecifier`),不要在整段源码上做标识符正则 ——
JSX 标签本身就会命中同一个词。**

**`registry-approval-list.tsx` 的裸 hex `border-[#e4d6bd]` 决定不动**:查 tokens.css 原文,
这个值是 2026-12-04「总管目录 610 处硬编码 hex → 令牌」那次迁移**刻意留下的 5 处之一**
(连同头像品牌色 `#252b39` / `#9fe3bd`),原文写明「它们不承担主题语义,暗色下也不刺眼,故不进色板」。
已决策过的豁免不擅自推翻;要动它得先证明暗色下行为等价,不是本轮该顺手做的事。

**顺带登记一个存量事实**:`apps/web` 全量 `typecheck` 现有 **303 条** `error TS`,
高度集中在 `src/components/liquid-glass/`(`glass-sweep` 54 / `engine` 46 / `dom-snapshot` 40 /
`controls/Checkbox` 29 / `glass-popup` 23 / `glass-gather` 20 …)。
此前几次核查用 `Select-Object -First 12` 只看前 12 条,误以为只有 13 条 —— **看错误总数不能用 `-First`**。
本轮 4 个文件的类型检查均零错误,与这批存量无关。

> **后续(2026-12-13,提交 `844b8a42c`)**:上面这段登记的 303 条已整批清偿 ——
> `src/components/liquid-glass/` 经四条判据(零消费 / 依赖本仓不存在的 `@ui-sdk` 故 24 处 TS2307 修不好 /
> 归属未登记完整 / 项目自己已判定「造好没装车 = 没有」)确认是死模块,整体删除(40 文件),连带
> `copied.json` 条目、门 77 豁免条目、`web-rn-screen-map.jsonl` 的腐烂 gap 行同批摘除。
> `apps/web` 全量 `tsc --noEmit` 由 303 → 1。本段保留原文作为历史诊断记录,不作改写。

#### ai 域三组逐处判定(2026-12-12)

门 343 存量 **250 → 248**。三组看着像"同族尺寸变体",逐处查完是三种不同情况:

**① \`github-config-dialog\`:3 处自立 CTA,已收正(-3)**

原写法 \`bg-foreground px-3 text-label font-medium text-background transition-opacity hover:opacity-90\`,
看着就是主按钮。**关键在令牌值不同源**:

| 令牌 | 亮档 | 暗档 |
|---|---|---|
| \`bg-foreground\` / \`text-background\` | \`#0a0a0a\` / \`#f5f5f5\` | \`#fafafa\` / \`#242424\` |
| \`bg-cta\` / \`text-cta-foreground\` | \`#000000\` / \`#ffffff\` | \`#ffffff\` / \`#000000\` |

**近黑 vs 纯黑、浅灰 vs 纯白** —— 这正是 §4「禁止端内自立 CTA 档」要堵的形态。
迁 \`<Button size="sm">\`(默认 variant=default):尺寸同(\`h-8 px-3\`)、字重同(基座有 \`font-medium\`)、
字号同(\`sm\` 的 \`text-xs\` = \`var(--text-label)\` = 12px = 原文 \`text-label\`)。
**观感变化(如实登记)**:底色从近黑收正到纯黑、字从浅灰收正到纯白,并带上基座 \`shadow\`。
这是"收正到单一 CTA 源"的代价,方向正确。

同文件另两处(\`hover:underline\` 的文字链接)**没有迁** —— 它们无边框无底色,不是按钮外观。

**② \`spec-panel/SpecBranchesTab\`:3 处动作按钮,不迁(待观察)**

不是 chip:它们是**「合并 / 对比 / 废弃」三个动作按钮**(图标 + 文字,Tooltip 包裹)。
和 \`SelectableChip\` 的差异是实质性的:原文有 \`h-6\` 定高(24px)、\`bg-background\` 底色、\`text-foreground\` 主色;
chip 刻意「靠 \`py-\` 撑高、不定高、未选中透明、\`text-muted-foreground\`」,两者语义也不同(chip 是选中态)。
迁 chip 会把「动作按钮」画成「筛选标签」。

不立档的理由:3 处里**只有 2 处逐字相同**(第 3 处是 \`text-red-600 hover:bg-red-500/10\` 危险色变体),
按「≥3 处逐字相同才立档」不够。**这是台账里记过的「24px 文本型档」的真实样本** ——
将来若出现第 4、第 5 处 \`h-6 + 图标 + 文字 + 描边\` 的消费方,按规矩立 \`size: '2xs'\` 并把消费方同笔带进来。

**③ \`change-request-panel\`:2 处,不同族,不迁**

\`rounded-md bg-muted px-1.5 py-0.5 text-size-caption hover:bg-accent\` —— 底色是 **100% \`bg-muted\`**(不是 \`/50\`)、
hover 是 \`accent\`(不是 \`muted\`)、且**没有前景色**(继承父级)。与已立的 \`badge-xs + muted\`
(\`bg-muted/50 + text-muted-foreground + hover:bg-muted hover:text-foreground\`)**三项都不同**。
只有 2 处,不够立第二条微徽章档。硬套会让观感变(底色加深、加前景色、换 hover 色)。

**方法学**:这三组说明「同一目录 / 相似外观」不足以判定同族 ——
必须逐处看**令牌值、定高与否、语义(动作 vs 选中)**三件事,否则会把三种东西硬塞进一个档。

#### master 墨底主操作:11 处收进 inkSolid(2026-12-12,门 343 245→234)

`master-button.tsx` 自己的注释早写着「未覆盖的 `bg-master-ink` 实底主操作」。这次收掉,
而且发现的问题比"没搬进基座"更严重:**同一个"墨底主操作"被写出了三种前景令牌**。

| 令牌 | 亮档 | 暗档 | 是否该用在墨底 |
|---|---|---|---|
| `--color-master-ink`(底) | `#2c2823` | `#f0eae0` | 是 |
| **`--color-master-ink-foreground`** | **`#ffffff`** | **`#221f1a`** | **是(唯一正确答案)** |
| `--color-master-surface` | `#ffffff` | `#22201c` | 否(卡片色) |
| `--color-master-canvas` | `#fbfaf7` | `#1a1815` | 否(画布色) |

11 处里 **5 处**把 `canvas`/`surface` 当前景。亮档它们与 `#ffffff` 只差 4~24 阶(看不出来),
暗档因为 canvas/surface 也变深了、**碰巧还能读** —— 所以这个错一直没被肉眼抓到。
但它暗档 `#1a1815`/`#22201c` 压在 `#f0eae0` 米白墨底上,对比度是"擦边过"而不是设计值。
收正到 `ink-foreground` 后两主题都由令牌自动反转。

顺带修掉三个同族不一致:

- **悬停三种**:8 处 `hover:opacity-90` / 2 处无悬停 / 1 处 `hover:bg-master-ink-muted` ⇒ 统一 `opacity-90`。
- **禁用态 40 vs 50**:2 处 `disabled:opacity-40` 收正到基座 `50`。
- **`transition-colors` 根本不过渡 opacity**(真 bug):base 写 `transition-colors` 时,`gold` 档的
  `hover:opacity-90` 是瞬跳不是渐变 —— opacity 不在颜色过渡组里。已改 base 为 `transition`。

**新增两档,都有实测消费方(AGENTS §4 规矩)**:

- `tone: 'inkSolid'` = `border-master-ink bg-master-ink font-medium text-master-ink-foreground hover:opacity-90`(11 处)
- `size: 'compact'` = `px-3 py-1.5 text-size-caption`(6 处 `px-3 py-1.5` 实测密度;
  与 caption 的 `px-2.5`、label 的 `px-3.5` 各差 2px —— 两边都不贴合,所以是第四档而不是硬套)

**如实登记两处观感变化**:① `registry-definition-list` 悬停从"换底色 `ink-muted`"变"变淡";
② `master-cockpit-header`/`MasterRegistryConsole` 的 `h-8` 两处 `px` 由 2.5/3 收正到 3.5(+2~4px 宽)。

残余 `bg-master-ink` 已逐条核:导航选中态(`MasterConsoleNav`/`MasterTeamRunsPanel`/`master-cockpit-header`)、
状态点 `bg-master-ink-faint`(`MasterOrgChart`/`MasterPulseRail`/`team-runs-*`)、
遮罩 `bg-master-ink/45`(两个 clear-dialog)、`<span>` 徽章(`my-tasks-hierarchy`) —— **没有遗漏的按钮**。

#### 存量指纹:168 族、单例 128 个(2026-12-12,门 343 加 `--json` 后现读)

给门 343 加了 `--json`(全量逐条,不参与判定),把 245 处剩余存量按**形态指纹**聚类
(高度/宽度/padding/字号/底色/描边/圆角/前景 八维):

| 指标 | 读数 |
|---|---|
| 形态族数 | **168 个** |
| 单例族(全仓只此一份) | **128 个**(128 处) |
| 双例族 | 25 个(50 处) |
| ≥3 处的族 | 15 个,覆盖 67 处(**27.3%**) |
| 落不进 ≥3 族 | **178 处(72.7%)** |

**这是"立档/批量迁路线走不通"的硬证据**:七成存量是"一处一个样"的独有写法,
它们不是"抄错了的同一个东西",而是各自为解决某个具体上下文写的外观
(表格行内、画布浮层、进度条附带、密集工具条……)。把它们捏成一个档,
等于把 128 种上下文压成一种观感 —— 那才是真的"产生坏影响"。

**所以"统一"的正确终点不是"248→0",是**:
① 同类走同一基座(已有 Button / MasterButton / SelectableChip / IconButton / TapTarget 五个口子);
② 域特有的视觉域显式登记豁免(remote 4 文件);
③ 新增写法由门 343 按文件对 HEAD 棘轮拦住;
④ 存量按域的"是否为乱"逐个确认,而不是按总量清零。

`--json` 的用法:`node scripts/check-web-button-single-source.mjs --json` 输出一行 `__JSON__[...]`,
盘点脚本解析后聚类(参考 `.ihui-agent/tmp/fingerprint-stock.mjs`)。

#### 台账纠错:\`bg-slate-900\` 不是 60 处,是 21 处(2026-12-12)

`SelectableChip` 注释里写「那两族(裸 button 里的 `bg-slate-900` 独立分段约 60 处、
`bg-muted` 容器内的选中块约 32 处)真要迁时把 variant 加回来」。本次现读:

```
git grep -o 'bg-slate-900' -- 'apps/web/src' 'apps/web/app' | wc -l   ⇒  21
```

分布:**10 个文件、最大 4 处**(app-square 4 / SubagentDetailClient 4 / workspace-host 3 /
subagents 2 / RegistryItemCard 2 / gen-app settings 2 / 其余各 1)。**"约 60 处"是旧读数,错了。**

更要紧的是这 21 处**混了两类语义**,不能当一族:

| 类型 | 样本 | 该去哪 |
|---|---|---|
| 真·选中态分段 | `app-square`: `'bg-slate-900 text-white'` + `'border-slate-900 bg-slate-900 text-white'` | `SelectableChip variant="cta"` 或 `Button` |
| `dark:` 状态徽章 | `SubagentDetailClient`: `'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300'` | 令牌化(`bg-muted text-muted-foreground`),与 chip 无关 |

**所以"把 solid 档加回来"这个动作的触发条件并不成立** —— 真·选中态分段不足 3 处,
另一类是硬编码色要收令牌,与 chip 档位无关。CHIP 保持两档。

**新发现的下一维度(不在门 343 射程)**:`apps/web` 里仍有裸 `slate-*` / `white` / `red-600`
这类**硬编码色**充当状态/选中外观。这是"单一色值源"的问题,该由令牌覆盖率那条线管
(`check-cross-end-tokens` / 圆角描边系),不归"按钮单源"。

#### TapTarget 是第二套按钮壳:667 处里 130 处实为按钮(2026-12-12,门 343 新增第三组)

这是「按钮统一」这条线上**最大的一次结构性发现**,由「基座装车审计」意外带出。

**基座装车现读**(AGENTS §0.9「造好没装车 = 没有」):

| 基座 | 文件 | 调用处 | 判定 |
|---|---|---|---|
| `<Button>` | 1365 | **3826** | 主基座,健康 |
| `<TapTarget>` | 332 | **665** | 装车充分 —— 但见下 |
| `<MasterButton>` | 26 | 56 | 域内够用 |
| `<SelectableChip>` | 26 | 33 | 装着 |
| `<IconButton>` | 15 | 36 | 装着 |
| `chipVariants`(导出) | **0** | **0** | 外部零消费(仅组件内部用) |

**问题**:`TapTarget` 的契约写的是「不注入任何尺寸/颜色/圆角,className 原样透传 ⇒ 视觉零变化」,
它的存在理由是**容器型可点区**(整块卡片 / 整行 / 拍照上传区)—— 那些地方包不出按钮基座。
但实测 **667 处里 662 处自带外观类(99.3%)**,其中 **143 处是按钮形态**(21.4%):

```
inline-flex items-center rounded-md px-2 py-1 border border-border bg-background hover:bg-accent
  ⇒ 这就是 Button variant="outline"
inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:bg-accent
  ⇒ 这就是 Button variant="ghost"
```

**而门 343 完全不管它** —— 判据正则只找 `<button`,TapTarget 不是 button。等于说:
过去所有"把按钮写成 TapTarget"的代码,从未被任何门拦过一次。

**处置(新增第三组 `TAPTARGET_AS_BUTTON`,存量 130 处按文件对 HEAD 棘轮)**

- 形态判据:行内布局 + `px-` + 圆角 + (实底 或 描边),且**不是**卡片(`p-3`以上 / `text-left` / `w-full`)。
- 固定尺寸图标方块(`h-6 w-6`)刻意**不在本组射程** —— 它该走 `Button size="icon"`,属另一档,否则两组互相盖。
- 存量 130 只报数不清零:143→130 的差是口径差异(部分命中卡片特征被排除),不是漏判。
- 自检从 **37 → 44 例**(+7:outline/ghost 形态红、卡片/上传区/图标方块/无外观/行内豁免放行)。
- 顺带修:自检计数公式原漏了 `tapCases`,新增用例跑了但数字不动(违反"读数即现值"),已补。

**反向验证(判据真的会红,不只是自检绿)**:新建一个只含 1 处按钮形态 TapTarget 的探测文件,
`--worktree` 跑门 ⇒ `TAPTARGET_AS_BUTTON=FAIL (新增 5 处)` 并点名文件;删除探测文件后回到 PASS。

**为什么不清零 130 处**:逐处迁要先判每一处该是 outline 还是 ghost、要不要保留原有间距,
是典型的高观感风险 / 低收益动作。这一组的价值是**拦住新增**,让"第二套按钮"不再扩张。

#### 一次我自己的误判(必须记,否则下次还会犯)

我先用 AST 探查出「312 处裸 button 的 className 是动态表达式,其中 138 处命中四件套」,
据此判定「门 343 有 37% 的盲区」。**结论是错的。**

门 343 的 `classTextOf()` 对 `className={...}` 是**把整个花括号原文推入**的,
分支里的每个字符串字面量本来就在里面,`SHAPE_RULES` 照样能命中。
验证方法:取 6 个我认为"漏掉"的样本(含 `bg-cta` 选中态的 site-map、`bg-slate-900` 的 reports,
以及 mobile-adapter / monitor-panels / CategoryDialog / agent-plan-progress),
比对 `--json` 明细 ⇒ **6/6 全部 IN-STOCK**。

**教训**:怀疑判据有盲区时,先拿 3~6 个样本去比对判据自己的输出(`--json`),
而不是拿自己写的探查脚本的读数去下结论 —— 两份实现口径不同,差异可能全部来自我的脚本。
若按错误前提去"修判据",会把一个本来正确的门改坏。

#### 基座穿透审计与两条副路的定位(2026-12-12)

「五个基座是不是真的在管外观」需要三个读数:装车量(有没有人用)、穿透率(调用方能不能改外观)、
靶子余量(该治的治完了没有)。本轮把后两个量完。

**① 穿透率:调用方用 className 覆盖基座外观的比例**

| 基座 | 调用处 | 传外观类 | 比例 | 结论 |
|---|---|---|---|---|
| `SelectableChip` | 33 | 3 | 9.1% | 健康 |
| `MasterButton` | 56 | 6 | 10.7% | 健康 |
| `IconButton` | 36 | 16 | 44.4% | 偏高但**是设计允许** |

`IconButton` 的 44.4% 来自浮层按钮(`border border-stroke-strong bg-popover shadow-elevation-sm`):
popover 里的按钮本来就该跟浮层同底色。而且它的实现是 `cn(iconButtonClasses(size), className)` ——
**className 在后、覆盖是预期行为**,与 `TapTarget`(className 是唯一外观源)性质不同。
所以这一项**不加判据**:硬拦会逼人写 `button-exempt`,把真实需求当违规。

**② 图标按钮:180 : 36,是「主路 + 副路」不是两套平分**

| 出口 | 用量 |
|---|---|
| `<Button size="icon">` | 79 |
| `<Button size="icon-sm">` | 52 |
| `<Button size="icon-xs">` | 34 |
| `<Button size="icon-2xs">` | 14 |
| `<Button size="icon-lg">` | 1 |
| **小计** | **180** |
| `<IconButton>` | **36** |

`IconButton` 集中在 `ai-side-panel`(10)/ `RuleItem`(5)/ `local-folder-picker`(4) 三个密集工具条场景。

**两者的实质差异只有一处**:`IconButton` 会给每个子元素注入随档缩放的图标类
(compact 档 14px),`Button` 用 `[&_svg]:size-4` 固定 16px。所以迁 IconButton 到 Button
在 compact 档会产生 **2px 图标变化** —— 36 处逐处迁 = 观感风险 > 收益,
**本轮不定归一,只登记分工**:有变体需求走 `Button size="icon*"`(主路),
纯图标密集工具条走 `IconButton`。将来若要归一,前提是 Button 的 icon 档先支持随档图标尺寸。

**③ SelectableChip 的靶子已基本打空**

台账早前写「Web 端有 200 处按钮是选中态换装写法」。现读:`aria-pressed` 共 **240 处**,
分布是 `<button>` 122 / `<TapTarget>` 84 / `<Button>` 28 / `<IconButton>` 6 ——
**无障碍契约(aria-pressed)覆盖是完整的**,不是两成。

而「门 343 存量里的条件换装」只剩 **11 处**,且逐处分类后:
- 3 处 `border-b-2` 下划线页签 ⇒ 属 Tabs 语义(`<Tabs>` 已有 345 处),不归 chip;
- 3 处 `text-left` 卡片式 ⇒ 属 Card 语义,不归 chip;
- 1 处 `h-1.5 w-6/w-1.5` 指示点 ⇒ 不是按钮;
- **真正该迁 `SelectableChip` 的只剩 2~3 处**(site-map 的胶囊 / shared-pilot 的描边分段)。

所以 chip 该治的量已经治完,剩下的是「语义不同」而不是「没统一」。
`chipVariants` 的外部导出零消费(仅组件内部用)—— 属可清理的冗余出口,留待与其它 API 清理同批。

#### Button 缺默认 `type="button"`:表单里忘写 type 就是 submit(2026-12-13)

审 `button.tsx` 时发现的**不是外观问题、是真隐患**:`Button` 的实现是
`({ className, variant, size, asChild, children, ...props }) => <Comp {...props}>`,
**没有给 `type` 设默认值**。而 HTML 规范里 `<button>` 缺省 `type="submit"` ——
意味着任何放在 `<form>` 里、又忘了写 `type` 的 `<Button>`,点一下就会提交表单。

对照:同门的 `TapTarget` 从一开始就写了 `type = 'button'`(见其 37 行),`Button` 反而漏了。

**为什么可以直接补默认值而不破坏现有提交按钮**:现读 `type="submit"` 被**显式**写了 509 处
(`<Button` 244 + 含原生 button 共 265),`<form>` 出现在 252 个文件里 ——
本项目的惯例就是「要提交就显式声明」。显式传入的 `type` 会覆盖默认值,所以补默认
**只修隐患、不动任何显式 submit**。

落地:`9662b0d68a13`。写法照抄 `TapTarget` 的成熟做法 —— `{...(asChild ? {} : { type })}`,
`asChild` 时不传(把 `type` 传给 `<a>` 既无意义也不是合法属性)。

#### ghost 56 处:整批不迁,逐桶理由(2026-12-13)

上一轮量出「按钮形态 TapTarget 里 ghost 外观 56 处」,本轮把 56 处按尺寸分桶,
结论是**没有一批能精确落到现有档位**,因此整批不迁。这不是偷懒,是逐桶算过的:

| 桶 | 处数 | 原文尺寸 | 最近档位 | 差异 |
|---|---|---|---|---|
| `other` | 30 | 各式 `px-*`/`py-*` 混写 | 无 | 无共同形态 |
| `px2-py1-label` | 11 | `px-2 py-1 text-label`(24px 高) | 无(最小文本档 `xs` 是 h-7=28px) | 撑高差 4px |
| `badge-micro` | 9 | `px-1.5 py-0.5 text-size-badge`(10px 字) | `badge-xs`(`text-size-caption` 11px) | padding 全同、**字号差 1px** |
| `h8-sm` | 3 | `h-8 px-2 text-label` | `sm`(`h-8 px-3`) | 高度同、**宽度差 4px** |
| `h7` | 3 | `h-7` 变体 | `xs`(`h-7 px-3`) | 宽度差 |

进一步把「接近档位」的 12 处(badge-micro 9 + h8-sm 3)逐处 dry-run 了 className 剥离,
看剥掉基座已定义的类之后还剩什么 —— **只有 2 处是纯 ghost 语义**
(`inline-diff-viewer:774`、`markdown-stream:294`,剩 `gap-1` 而已)。
其余 10 处保留项里带真实语义:
- `text-primary` / `hover:bg-primary/5`(4 处,主色强调,ghost 是 neutral 档,迁了会变灰);
- `hover:bg-destructive/10 hover:text-destructive`(3 处,破坏性悬停);
- `text-body`(14px)与 `sm` 档的 `text-xs`(12px)差 2px 字号(1 处);
- `hover:bg-accent/40`(1 处自定义浓度)。

**如果为了消化这 10 处给 `Button` 加 `ghostPrimary`/`ghostDanger` 之类的变体,
那才是真的「乱七八糟」** —— 同一条 ghost 语义会长出 6 个变体名。
交给门 343 拦新增就够了:存量 130 处只报数、新增即红。

#### chipVariants 导出清理 + TapTarget 契约补判据(2026-12-13)

两笔零风险的减法,合在 `32d4fb6015e9`:

- **`chipVariants` 公共导出删除**:全仓现读只有 `selectable-chip.tsx` 内部三处使用
  (定义 / VariantProps / 渲染),`index.ts` 的再导出与组件文件里的 `export { chipVariants }`
  外部零消费(台账 1225 行早有登记)。按 AGENTS.md §3「零冗余」清掉两条导出,**组件本身不动**。
- **`TapTarget` 契约补「什么叫写成了按钮」**:原注释只说"不要当万能按钮用",没有可执行判据 ——
  这正是 130 处按钮形态 TapTarget 的成因。补进契约与门 343 `TAPTARGET_AS_BUTTON` 同一口径:
  行内布局 **且** `px-*` **且** `rounded-*` **且** (实底 或 描边) = 自己画的按钮;
  整块卡片/整行/上传区(有 `p-3` 以上、`text-left`、`w-full`)与固定尺寸图标方块(`h-N w-N`)不算。
  写的人和判的人读同一句话,不会再各写一套。

#### chip 靶子最后两处形似者:逐属性核验后都不迁(2026-12-13)

上一段说「真正该迁 `SelectableChip` 的只剩 2~3 处(site-map 胶囊 / shared-pilot 描边分段)」。
本轮把这两处逐属性对完,**结论是不迁 —— 它们是另一种设计语言,不是没统一**。

| | site-map:138 | shared-pilot:111 | `SelectableChip` 的 `outline`/`md` |
|---|---|---|---|
| 圆角 | `rounded-full`(胶囊) | `rounded-md` | `rounded-md` |
| 字号 | `text-label`(12px) | `text-body`(14px) | `text-body`(14px) |
| 内边距 | `px-3 py-1.5` | `px-3 py-1.5` | `px-3 py-1.5` |
| 选中底色 | `bg-muted`(中性灰) | `bg-muted`(中性灰) | `bg-primary/10`(主色 10%) |
| 选中字色 | `text-foreground` | `text-foreground` | `text-primary` |
| 未选中悬停 | 变底 | `hover:bg-muted/60`(加底) | `hover:text-foreground`(只变字色) |

`shared-pilot` 那处的 `rounded-md border px-3 py-1.5 text-body` 与 `md` 档**尺寸逐字相同**,
但**选中态语义相反**:它是「选中加中性灰底、字仍用前景色」(低调分段),chip 是
「选中加主色浅底、字转主色」(强调选中)。把它迁进 chip = 换一套选中视觉,
不是消除不统一 —— 正是 AGENTS.md §0 禁止的「用形式统一冒充修问题」。
`site-map` 那处连尺寸都不同(`rounded-full` + 12px),是胶囊导航不是 chip。

**所以 chip 这条线到此为止**:该治的治完了(此前已迁 13 处微徽章 / 4 处容器型),
剩下两处是两套合法设计各自的表达。门 343 拦新增即可,存量不再动。

#### 一轮收尾的读数汇总(2026-12-13)

| 项 | 读数 |
|---|---|
| 门 343 `WEB_BUTTON_SINGLE_SOURCE` | PASS(新增 0 / 存量 234) |
| 门 343 `FOCUS_BARE_OUTLINE` | PASS(新增 0 / 存量 0) |
| 门 343 `TAPTARGET_AS_BUTTON` | PASS(新增 0 / 存量 130) |
| 门 343 自检 | PASS(44 cases) |
| `apps/web` 干净 tsc | **1 条**存量(2026-12-13 本批把 `liquid-glass` 死模块整体删除后,303 → 1;仅剩 `src/i18n/route-messages.ts` 的 1 处,该文件当时有并发会话未提交改动,未由本批触碰) |
| `chipVariants` 外部消费 | 0(导出已摘,组件内仍用) |
| Button 默认 `type` | `button`(asChild 时不传) |
| 同源 | 本地 = origin/main |

#### Button 档位表膨胀:18 个档只有 11 个有人用(2026-12-13)

前面几段都在治「调用方乱写」,这一段反过来审**基座自己的档位表**。
判据:AST 扫全仓 3835 处 `<Button>`(含默认值补全:不写 variant 记 `default`,不写 size 记 `default`),
再确认 `buttonVariants()` 直接调用 **0 处** ⇒ 所有消费都在 JSX 属性上,静态可数。

| variant | 用量 |
|---|---|
| outline | 1511 |
| default | 1151 |
| ghost | 921 |
| destructive | 97 |
| secondary | 33 |
| brand-ai | 6 |
| link | 4 |
| **success** | **2** |
| **warning** | **1** |
| send | 1(浏览器扩展) |
| **primary** | **3** |

**18 个档里 7 个是 0 消费的死档**:`hero-cta` / `login` / `card-action` / `mobile-login` /
`btn-luxe` / `agreement-agree` / `muted`。它们是历史平台的遗留(单页登录、协议同意、VIP 金档),
web 端从未或已不再消费;**留着的代价是每个新人都要在 18 个档里找一个不存在的用途**。
size 侧 `badge-xs` 同为零消费。

**处置(两笔)**:
- `e95a52399493`:删 7 个死 variant + `badge-xs` 死 size(共 8 档),档位表 18→11,`variants` 表头留了留痕注释。
- `c9c430967537` + `a676af06942c`:**合并同义重档 `primary` → `default`**。两者都是
  「黑底白字主操作」,只差阴影档(`primary` 用 `shadow-elevation-sm`,`default` 用 Tailwind 内置
  `shadow`)。3 处调用改走默认档;其中 sag2 的 2 处是三元表达式(`variant={cond ? 'primary' : 'outline'}`),
  字面量正则覆盖不到,首笔落地后 ts 报 3 条 TS2322,由补笔修掉。
- 结果:variant **18 → 10**(default/destructive/outline/ghost/secondary/link/success/warning/brand-ai/send),
  `apps/web` tsc **303 条**与基线一致、零新增。

**一条必须记的跨会话事实**:上一轮我把 13 处微徽章迁到 `variant="muted" size="badge-xs"`,
另一个会话的 `869342c28`「13 处旧按钮档位迁移到 secondary/xs」**把同一批按钮覆盖了** ——
所以本轮开始时 `muted` 与 `badge-xs` 都是 0 消费。两个会话给同一批微徽章选了不同的档
(`muted`+20px 高 vs `secondary`+28px 高),**最终以 `secondary/xs` 为准**(它落地更晚)。
这条不是追责,是提醒:**共享工作树下,同一批元素的迁移会被另一席覆盖;迁移前先 grep 一遍当前形态。**

**size 侧还剩一处已知冗余,本轮刻意不动**:`icon-xs` / `icon-sm` / `icon` 三档同值
(`ICON_BUTTON_SIZE`),消费 34+51+79 = **164 处**。收敛成一个名字要改 164 处、收益只是少两个别名,
风险明显大于收益 ⇒ 只在 size 表留注释指向「新代码统一用 `icon`」,不做迁移。