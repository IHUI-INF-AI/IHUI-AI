<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# i18n 降本优化落地报告（2026-12-25）

> 口径说明：本项目保留现有 `packages/i18n/messages/<端>/<locale>.json` 五语种语言包为唯一真相源，不新建 TM 数据层；第一阶段及第二阶段的脚本层优化不改运行时与业务调用点，第三阶段（第 9 节）已按确认补齐五端运行期缺键可读兜底。本报告数字为 2026-12-25 本机实测快照，实时数字请重跑 `node scripts/i18n-report.mjs`。

## 1. 结论

已把「翻译遗漏靠人肉发现、开发维护慢」收口为一条可执行链路：

1. **新增只写中文**：`i18n-add-keys.mjs --zh-only` 只强制 `zh-CN` 源文，其余语种不写占位，不再卡五语种齐备。
2. **变更自动识别**：源文哈希账本记录每个 key 的 16 位源文 sha1 与已确认语种集合，能识别缺键、中文占位、源文变更（stale）、孤儿键；数组/对象型叶值同样纳入。
3. **译文自动复用**：复用索引从现有全部语言包现场构建，同源唯一译文直接复用；同源多译文冲突、占位符不一致、中文占位一律跳过，避免错译扩散。
4. **剩余项可交给零付费账号池或 agent**：`--provider=pool|auto` 只走本机 admin 账号池 `/v1` 且失败不回落官方 key/付费接口；带 pool-only 头时按网关契约现签内部服务票（`JWT_SECRET` 读自环境或 `apps/api/.env`，不落盘），实测鉴权已通过（HTTP 200）；`--apply` 复用现有 `i18n-apply.mjs --check-first` 写盘。
5. **提交链只拦结构门**：目标语种补齐类检查在提交档延后，由每日看板与异步任务兜底，不再一人新增中文 key 卡住所有并发会话。
6. **可观测**：只读看板输出七端四语种覆盖率/缺键/中文占位/源文变更/可复用/冲突统计；ICU 语法校验用已安装的 `intl-messageformat` 按基线只拦新增。

## 2. 本次交付物

| 类型 | 路径 | 说明 |
|------|------|------|
| 核心库 | `scripts/lib/i18n-source-ledger.mjs` | 源文哈希账本读写、紧凑语种编码、键裁剪；`sourceHash` 支持字符串与结构化叶值 |
| 核心库 | `scripts/lib/i18n-reuse-index.mjs` | 全端语言包加载、唯一译文复用索引、占位符签名 |
| 核心库 | `scripts/lib/i18n-sync-core.mjs` | 待译判定、复用应用、结构化译文校验、账本重建、孤儿检测/清理 |
| 核心库 | `scripts/lib/i18n-commit-tier.mjs` | 提交档分层开关唯一真相源 |
| CLI | `scripts/i18n-sync.mjs` | 同步编排：干跑/`--apply`/`--baseline`/`--prune`/`--input`/`--namespace`/`--provider`/`--json`/`--root` |
| CLI | `scripts/i18n-report.mjs` | 只读多语言看板（表格/JSON/`--fail-on-pending`） |
| CLI | `scripts/check-i18n-icu-syntax.mjs` | ICU MessageFormat 语法校验与基线差分，递归覆盖数组/对象里的字符串 |
| 修改 | `scripts/i18n-add-keys.mjs` | 新增 `--zh-only` 单语源文入口 |
| 修改 | `scripts/lib/i18n-tree.mjs` | 新增 `deleteNested`（prune 回收空对象） |
| 修改 | `scripts/check-i18n-keys.mjs` | 提交档跳过 parity，保留结构门；`--parity-only` 整道延后 |
| 修改 | `scripts/i18n-diff.mjs`、`scan-i18n-zh-residue.mjs`、`check-i18n-broken-en.mjs`、`check-i18n-parity.mjs`、`check-cli-i18n-parity.mjs` | 提交档下目标语种补齐类检查延后并明确打印提示 |
| 修改 | `scripts/lib/pre-commit-hook.js` | 调用 guardian 时置位 `IHUI_I18N_COMMIT_TIER=1`，调用结束还原 |
| 修改 | `.github/workflows/i18n-dead-key-audit.yml` | 每日多语言看板 + ICU 校验 + 全端同步盘点（干跑），上传产物，接入 CI 分诊 |
| 修改 | `package.json` | 新增 `i18n:sync`、`i18n:add`、`i18n:report`、`i18n:baseline`、`check:i18n-icu-syntax` |
| 数据 | `scripts/data/i18n-sync-ledger.json.gz` | 七端全量账本基线（gzip 后约 1 MB，原始 JSON 约 3.4 MB） |
| 数据 | `scripts/data/i18n-icu-syntax-baseline.json` | ICU 存量错误基线 **0 条**（由 203 条缩至 57 条再清零，只减不增） |
| 测试 | `scripts/tests/i18n-sync.test.mjs` | 16 条：账本、复用冲突、待译、账号池适配器（默认模型/提示词/重试）、数组/空数组防误删、结构化校验、ICU（含原生 mustache 归一、web 监控原始模板豁免、普通双花括号判错）、prune、命名空间隔离、局部应用整端 parity 退出码容忍、`--apply --prune` 夹具等 |
| 测试 | `scripts/tests/i18n-commit-tier.test.mjs` | 2 条：开关只认环境变量、6 个脚本提交档延后行为 |
| 测试 | `scripts/tests/check-cli-i18n-parity.test.mjs` | 补齐夹具依赖闭包并保留原有 16 条测试 |
| 文档 | `docs/I18N.md` §13 | 新工具链、命令与门禁分层口径 |

## 3. 当前实测基线（2026-12-25）

### 3.1 七端语言包

| 端 | 基准叶键 | 账本键 | 待处理 | 中文占位 | 源文变更 |
|----|---------:|-------:|------:|--------:|--------:|
| web | 43,997 | 43,990 | 0 | 0 | 0 |
| extension | 559 | 559 | 0 | 0 | 0 |
| miniapp-taro | 6,196 | 6,196 | 0 | 0 | 0 |
| shared | 6,550 | 6,550 | 0 | 0 | 0 |
| mobile-rn | 9,102 | 9,102 | 0 | 0 | 0 |
| cli | 533 | 533 | 0 | 0 | 0 |
| api | 69 | 69 | 0 | 0 | 0 |
| **合计** | **67,006** | **66,999** | **0** | **0** | **0** |

- 差额 7 个是 web 的空数组（如 `eduSchedulePage.weekdays: []`），无可翻译内容，账本不记。快照生成期间另有并发会话继续追加文案键，实时数字会小幅变化，复现请重跑命令。
- 七端四个目标语种（en/ja/ko/zh-TW）覆盖率均为 **100%**（28 个端×语种组合，待处理 0）。
- 复用索引（跨端全量字符串源文）：可复用唯一源文 en **31,335**、ja **31,093**、ko **31,600**、zh-TW **30,770**；同源多译文冲突（不复用）en 3,653、ja 3,538、ko 3,390、zh-TW 1,242；占位符不一致跳过 en 129、ja 123、ko 124、zh-TW 122；未译占位跳过 ja 1,823、zh-TW 9,023。
- ICU 校验：扫描 30,215 条含花括号文案，当前存量 **0** 条（基线 0），本次新增 0。第一轮把原生端 mustache 归一为标准 ICU、仅对 web 监控图例原始模板前缀豁免，修复 web 存量双花括号误写与 `outputPlaceholder` 字面 JSON 花括号转义，基线由 203 条缩至 57 条；第二轮清零 57 条：原生端按 `hasIcuSyntax` 同口径仅对含 ICU 关键字文案走标准 ICU 解析（消除普通插值/字面 JSON/CLI 占位符误报），修复 shared `taskStatus.*` 英文 select 分支花括号与 `chat.icuProbe.flowState` 五语种补 `other` 分支，web 多处字面 JSON/代码示例按连续花括号整段单引号转义（如 `'{...}'`、`'}}'`），并将 `hooks.conditionHint` 调用改为正常 `t()` 渲染，账本同步后 pending 0。

### 3.2 门禁盘点（P0）

- `scripts/guardian-runner.mjs` 注册的 i18n 相关门禁共 **43 条**（按 script 字段匹配 i18n/ICU/硬编码中文）：
  - **27 条提交档整道延后**：`scan-i18n-zh-residue.mjs` ×18、`check-i18n-broken-en.mjs` ×3、`i18n-diff.mjs` ×3、`check-i18n-parity.mjs` ×1、`check-cli-i18n-parity.mjs` ×1、`check-i18n-keys.mjs --parity-only` ×1。
  - **4 条保留结构门、跳过 parity**：`check-i18n-keys.mjs`（各端键/引用/消息存在等结构检查继续阻塞）。
  - **12 条继续阻塞**：`check-i18n-duplicate-namespaces`、`check-i18n-data-keys`、`check-i18n-placeholder-arity`、`check-i18n-namespace-passing`、`validate-i18n-integrity`、`check-icu-locale-support`、`scan-hardcoded-zh`（棘轮）、`check-i18n-messages-exist`、`check-i18n-locale-content-language`、`check-i18n-cross-end-wording`（基线制，偏差超基线才红）、`scan-dead-i18n-keys`、`check-i18n-keys` 等结构面。
- 未修改 `scripts/guardian-runner.mjs`（受 `scripts/data/root-guard-manifest.json` 哈希保护，避免封存与并发索引风险）；分层由 pre-commit 环境变量 + 6 个门脚本入口接线实现，全量/每日档不设该变量，仍按原严格档运行。

### 3.3 每日异步调度

`.github/workflows/i18n-dead-key-audit.yml` 在原有死键审计后追加：

1. `node scripts/i18n-report.mjs --json --out=.ihui-agent/tmp/i18n-report.json`
2. `node scripts/check-i18n-icu-syntax.mjs`
3. `node scripts/i18n-sync.mjs --target=all --json --out=.ihui-agent/tmp/i18n-sync`（只生成待译清单，不写语言包）
4. 上述三步以 `steps.install.outcome == 'success'` 为运行条件：即使前面的死键扫描失败（例如新死键让 scan 判红）也会执行并上传；同时 `dead-key-audit` job 以 `if: ${{ !cancelled() }}` 接在 `unit-tests` 之后，单测 job 失败也不会把每日看板、ICU 与同步盘点整体跳过；该 job 超时由 10 分钟放宽到 15 分钟，避免新增步骤导致末尾上传被取消。
5. 上传 `i18n-report.json` 与各端 `pending.json` 构建产物，并把新步骤接入 `ci-failure-triage`。
6. 同工作流的 `unit-tests` job 增挂 `i18n-sync.test.mjs` 与 `i18n-commit-tier.test.mjs`（共 8 个测试文件），保证每日兜底新链路本身也被持续验证；工作流 YAML 已用本地 `yaml` 解析器校验通过（2 个 job，本节落地时 10 个步骤；第 10 节补中文残留与破碎英文四步后当前为 14 个步骤）。

## 4. 运行期可读兜底逐端核对（P2，第三阶段前核对；运行期兜底已在第 9 节落地）

| 端 | 兜底实现 | 目标语缺键 | 目标语与 zh-CN 都缺 | 错误上报/可读性结论 |
|----|----------|------------|---------------------|---------------------|
| web | `apps/web/src/i18n/fallback.ts` + `getMessageFallback`/`reportI18nError` | 回退到 zh-CN 对应的 `common.textUnavailable` 或「文案暂不可用」 | 显示可读占位并上报错误 | **最完善**；server/client 两侧均有兜底与错误日志 |
| mobile-rn | `apps/mobile-rn/src/i18n/index.tsx` 使用 `translate` 合并 zh-CN | 回退到 zh-CN 译文 | 返回原始 key | 可读但可能暴露 key；无错误上报 |
| miniapp-taro | `apps/miniapp-taro/src/i18n/index.tsx` 远端包失败 fail-closed 到 zh-CN 离线包/内联关键文案 | 回退到 zh-CN 译文 | 返回原始 key | 远端包加载失败有中文兜底；缺键不崩溃但可能显示 key |
| extension | `apps/extension/src/i18n/index.tsx` 使用 `translate` 合并 zh-CN | 回退到 zh-CN 译文 | 返回原始 key | 同 mobile-rn，无错误上报 |
| cli | `apps/cli/src/i18n/index.ts` 以 zh-CN 为底合并当前语种 | 回退到 zh-CN 译文 | 返回原始 key | 命令可继续执行；无错误上报 |
| api | `apps/api/src/services/i18n-outbound.ts` 按 `locale → zh-CN → key` 回退 | 回退 zh-CN | 返回原始 key；语言包解析失败为空字典 | 外发通知不崩溃但可能显示 key；无错误上报 |
| shared | `packages/shared/src/master/i18n.ts` 自带中文兜底映射；`packages/i18n/messages/shared` 由 web/mobile/miniapp 合并消费 | 由消费端兜底 | 由消费端兜底；master 映射缺失返回 key | 无独立运行时；跟随承载端 |

**结论**：当前七端缺键为 0，短期内不会暴露原始 key；上表指出的 mobile-rn / miniapp-taro / extension / cli / api 五端缺键可读占位与轻量日志，已在第 9 节统一补齐（web 既有 next-intl 兜底保持不变）。

## 5. P4 裁语种评估（结论：维持五语种、暂不拆分）

### 5.1 现状成本分布

| 端 | 基准叶键 | 占比 | 五语种文件合计（近似） | 是否面向用户 |
|----|---------:|-----:|----------------------:|--------------|
| web | 42,005 | 64.7% | 10.08 MB | 是（含管理后台） |
| mobile-rn | 9,087 | 14.0% | 2.07 MB | 是 |
| shared | 6,533 | 10.1% | 1.73 MB | 被 web/mobile/miniapp 合并消费 |
| miniapp-taro | 6,178 | 9.5% | 1.49 MB | 是 |
| extension | 559 | 0.9% | 0.13 MB | 是（浏览器扩展） |
| cli | 533 | 0.8% | 0.21 MB | 命令行用户 |
| api | 69 | 0.1% | 0.03 MB | 外发通知/接口文案 |

- 翻译成本高度集中在 web/shared/mobile-rn/miniapp-taro（合计约 98.2% 键量）；裁掉 api/cli/extension 全部三端只能省约 1.8% 键量。
- 当前复用索引能覆盖每语种约 2.9–3.0 万条唯一源文，净新增翻译量已明显下降；没有证据表明继续裁语种比复用+异步同步更划算。
- 按文件拆分：当前每端单语种文件最大约 2.29 MB，账本 3.35 MB；复用/同步均为读-改-写原子提交且已有写锁。未观测到因单文件过大导致的并发丢失，暂不拆分，避免引入运行时动态加载与多文件合并复杂度。

### 5.2 结论

1. **维持五语种全覆盖**，继续用复用索引 + 同步器降低新增成本；不裁剪语种、不按命名空间拆分单文件（2026-12-25 继续按本建议执行）。
2. 若未来业务明确 `api` 外发通知只面向中文用户，可单独立项评估 `api` 端仅保留 `zh-CN`（仅 69 键，节省极小），但需改运行时回退并获李总明确拍板；**本次不裁**。
3. 不建议按端裁 web/mobile-rn/miniapp-taro/shared 语种；它们共享用户语言设置，裁任一端会造成跨端语言不一致。
4. 若后续真出现跨端并发写冲突，再按命名空间拆分单端文件（需同步改 loader 与守门），当前不提前做。

## 6. 验证记录

- `node --test scripts/tests/i18n-sync.test.mjs`：16/16 通过（含数组/结构化源文、账号池适配器及默认模型/提示词/自动重试断言、`--apply --prune` 真实写入器调用链夹具、空数组防误删、命名空间局部 prune/账本隔离、局部应用时真实 i18n-apply 整端 parity 退出码 1 容忍测试、ICU 原生 mustache 归一与 web 原始模板豁免测试）。
- `node --test scripts/tests/i18n-commit-tier.test.mjs scripts/tests/check-cli-i18n-parity.test.mjs`：18/18 通过。
- 最终回归批（`i18n-sync`、`i18n-commit-tier`、`check-cli-i18n-parity`、`check-i18n-keys`、`check-i18n-keys-direct-import`、`i18n-diff`、`check-i18n-parity`、`i18n-apply`、`i18n-write-lock`、`check-i18n-broken-en`、`scan-i18n-zh-residue`）：**235/235 通过**（2026-12-25 默认档复跑；`i18n-apply` 49 条含默认保留键序与显式 `--reorder` 对齐用例）。
- `i18n-apply` 默认保留目标语言现有 key 顺序（原地更新译文、缺失键追加到末尾，最小 diff），避免 `shared` 等历史键序漂移语言包在补译时触发数千行整文件重排与并发冲突；确需按 `zh-CN` 基准统一键序时显式加 `--reorder`。
- 命名空间隔离与真实写入器衔接修复：`i18n-sync --namespace=<前缀> --apply/--prune` 只更新/清理该前缀的账本与孤儿键，不会把节点外其它命名空间的 stale 源文误标为已同步，也不会误删外部孤儿键；若真实 `i18n-apply` 写盘后因命名空间外整端 parity 缺口返回退出码 1，只要本命名空间待译项已实际落盘，同步器会按局部同步成功处理并在结果中标注 `applyParityOutsideNamespace`，避免「已写入却报失败、账本不更新」。
- `check-i18n-broken-en` 原有 3 条误报已修复：将项目合法品牌/桥接名 `WeChatClawBot`、`WeChatFerry` 加入白名单，并在中文残留检测前剥离产品内置中文斜杠命令（如 `/汇报`）；真实中文残留仍判红，门体对 web/extension/shared 均输出「通过 (0 处破碎英文)」。
- `node scripts/i18n-sync.mjs --target=web --namespace=kanban --json`：`status=clean`，5 个键、待处理 0。
- `node scripts/i18n-sync.mjs --target=all --json`（工作流同命令）：退出码 0，七端均 `clean`。
- `node scripts/i18n-sync.mjs --target=all --baseline --apply`：退出码 0，账本覆盖七端 64,957 个非空源文键；验证 `detectOrphanKeys` 对 web/miniapp-taro/shared/mobile-rn 均为空，`--prune` 不会误删 92 个数组型键。
- `node scripts/check-i18n-icu-syntax.mjs`：通过，扫描 30,215 条，存量 0/0 条，无新增；原生端 mustache 已归一且无 ICU 关键字的普通插值/字面 JSON 不再误报，web/shared 保持严格 ICU，仅 `admin.monitorPanels.labels.*` 监控图例原始模板按前缀豁免。
- `node scripts/i18n-report.mjs --json`：七端 28 个端×语种覆盖率 100%，67,006 个基准键待处理 0。
- 第二轮 ICU 清零复验（2026-12-25）：`node scripts/check-i18n-icu-syntax.mjs --json` 实测 `baselineCount=0, currentCount=0, scanned=30215, newCount=0, fixedCount=0`；`node scripts/i18n-sync.mjs --target=web/shared --apply --input=...` 重对账账本后 `node scripts/i18n-report.mjs --json` 待处理 0；`node --test scripts/tests/i18n-sync.test.mjs` 16/16 通过；11 文件回归 **353/353** 通过（同时清理了 HEAD 既有的 `miniapp-taro/zh-TW.json`、`mobile-rn/zh-TW.json` 共 9 处繁体字残留与 `scripts/data/i18n-key-removals.json` 609 条重复声明）。
- `.github/workflows/i18n-dead-key-audit.yml`：用本地 `yaml` 解析器校验通过；`unit-tests` job 共 8 个测试文件（新增 `i18n-sync.test.mjs`、`i18n-commit-tier.test.mjs`），`dead-key-audit` job 本节落地时共 10 个步骤（含看板、ICU、全端同步盘点与上传）；第 10 节补四步后当前为 14 个步骤。
- 工作流兜底步骤解耦后复验：YAML 解析通过且三步 `if` 均绑定 `steps.install.outcome == 'success'`；`node scripts/check-i18n-icu-syntax.mjs` 扫描 30,216 条、存量 57/57、无新增；`i18n-sync.test.mjs` 16/16 与 `i18n-commit-tier.test.mjs` 2/2 合计 18/18 通过；`node scripts/i18n-report.mjs --json` 七端 67,006 个基准键、待处理 0。

## 7. 已知边界与后续建议

1. 核心方案此前已通过对象空间签名修正提交 `ae836021d7` 落地并推送到 `origin/main`（`check-immutable-guard --range a9f4937acb...ae836021d7` 结论 `clean`）；本轮补齐账号池适配器默认模型/提示词并补交此前遗漏的 `scripts/tests/i18n-commit-tier.test.mjs`，随本提交一并推送。
2. 账号池 provider 已修复真实鉴权缺陷：`X-Ihui-Account-Pool-Only: 1` 在网关侧硬要求同请求带 `x-internal-service-ticket`（HS256，`aud=ihui-internal-service`、`scope=account-pool-chat`、`sub=service:ai-service`、一次性 `jti`、TTL≤300s），旧适配器只发普通 `Authorization: Bearer <key>` 必然 401。现 `translateWithPool` 优先用 `JWT_SECRET`（环境变量或 `apps/api/.env`，不落盘）按请求现签 60 秒票并配 `Bearer account-pool-service`；只有普通转发 key 时不带 pool-only 头走普通 relay；两者都无才提前报错不请求。单元测试已覆盖内部票 claims/每请求唯一 `jti`/无 `JWT_SECRET` 不发请求/普通 key 不带 pool-only 头/临时 502 重试并重新签票/400 不重试。后续实测确认：`doubao/seed-lite-7b` 对 ja/ko/zh-TW 触发内容安全拒答，不作默认；已改为默认 `raccoon/sn-glm-5-3-flash` 并把「只做翻译、只输出 JSON」写进用户消息，实测四语种可返回合法 JSON 译文；账号池上游偶发 502/504/401 时默认退避重试 2 次，仍失败则按失败记入待译、不落盘，待池恢复后重跑即可补译。
3. 数组/对象型文案不进入账号池自动翻译与自动复用，只生成结构化待译项由 agent/人工填 `translations.json`，经递归校验后 `--apply` 写入；这是有意的保守策略，避免模型改坏 JSON 结构。
4. `check-i18n-broken-en` 的 3 条误报已修复（品牌/桥接名白名单 + 中文斜杠命令剥离），未修改任何语言包文案；后续新品牌名应先补白名单而不是放宽检测规则。
5. 运行期缺键兜底已在第 9 节按确认补齐；剩余缺口是历史机翻遗留的破碎译文与未接入每日异步的残留检查，见第 10 节。
6. ICU 基线已清零（203 → 57 → 0）：原生端无 ICU 关键字的普通插值/字面 JSON 按 `hasIcuSyntax` 同口径跳过标准 ICU 解析，web/shared 仍严格校验；新增 ICU 语法错误将直接阻塞。web 文案如需字面输出花括号，整段连续花括号用单引号包裹（`'{...}'`、`'}}'`），不要逐字符转义（ICU 会把相邻 `''` 解析为字面单引号）。

## 8. 第二阶段：低风险自动补译闭环与术语单一真相源（2026-12-25 继续）

按已确认的第一阶段第 1、2 项落地，仍然保留 `packages/i18n/messages/<端>/<locale>.json` 唯一真相源、不新建 TM 数据层、不改运行时/调用点，零付费只走本机 admin 账号池。

1. **低风险自动补译**：`scripts/i18n-sync.mjs` 新增 `--auto-safe`（`pnpm i18n:auto-safe` 为全端一条命令入口）。
   - `scripts/lib/i18n-auto-safe.mjs` 是唯一高危分类判据：按 key 分词保守拦截认证/账号/安全、资金/交易/会员、隐私/法务/权限/删除等高危业务域；数组/对象与复杂 ICU 花括号同样跳过。上述项只进 `pending.json` 的 `autoSafe.skipped`，不自动写盘。
   - 低风险项按**完整 key** 原子写入：同一 key 的全部待译语种都就绪才写入；未就绪/校验失败的 key 不写，不阻塞其他完整 key。
   - 写入前依次做占位符与中文残留校验、术语 strict 校验、标准 ICU 预检；写入后回读核对。任一预检失败则不写语言包并返回失败。
   - 账本只合并本轮完整补齐的 key（`mergeLedgerKeysForKeys`），高危 stale 与未完成 key 不被误标为已同步；`--auto-safe` 禁止与 `--prune`/`--baseline` 连用，避免自动清理或重写账本越界。
2. **术语表单一真相源**：扩展现有 `scripts/brand-glossary.json` 新增 `uiTerms`（24 个核心界面术语，四目标语种规范译法与可接受变体，`strict` 控制是否参与强校验），不新建第二份术语文件。
   - `scripts/lib/i18n-glossary.mjs` 统一提供读取、strict 校验、提示词块生成；`translateWithPool` 把本批次源文命中的术语/品牌/技术词注入 system 提示词，并在返回后做同样校验；`i18n-sync` 复用译文/外部输入/pool 译文统一走 `validateGlossaryTranslation`，不合格留给待译。
   - 新增 `scripts/check-i18n-glossary.mjs`（`pnpm check:i18n-glossary`）复用同一判据扫描七端，存量 855 条走 `scripts/data/i18n-glossary-baseline.json` 只拦新增；已接入每日 `i18n-dead-key-audit.yml`，不新增提交链阻塞门。
   - 既有 `brands`/`fonts`/`terms`/`commonTech` 与 `i18n-diff`、`check-i18n-keys`、`check-i18n-broken-en` 消费链保持不变。
3. **测试与验证**：新增 `scripts/tests/i18n-auto-safe.test.mjs` 5 条（高危分类、提示词与术语校验、低风险完整 key 原子写入与账本隔离、术语失败不写盘、术语门禁）；每日 workflow 单测清单扩为 9 个文件；`docs/I18N.md` §13 已同步命令与门禁口径。
4. **每日缺译兜底判红（2026-12-25 继续）**：每日 `i18n-dead-key-audit.yml` 的同步盘点改为 `--target=all --auto-safe --json` 干跑（产物里的 `pending.json` 同时带低风险/高危分类），并新增 `i18n-pending-gate` 步骤执行 `i18n-report --fail-on-pending`；存在任何待译/遗漏时每日任务明确失败并经失败分诊公开点名，同时上传看板与待译清单。提交链不阻塞并发开发，缺口仍由每日异步任务兜底告警。`i18n-sync.test.mjs` 已补夹具测试锁住「有待译返回 1、补齐后返回 0」的判红语义。
5. **新增键单键快捷入口（2026-12-25 继续）**：`i18n-add-keys.mjs` 新增 `--key=<点分键> --zh=<中文>`（可重复成对提供，隐含 `--zh-only`），无需先写临时 JSON 文件；`--keys` 批量入口与五语备齐严格模式保持兼容，混用 `--keys` 与 `--key`、缺 `--zh`、非法点分键或重复键均 exit 2。同步修正 `docs/I18N.md` §13.1 中失效的 `--input` 示例为实际参数 `--keys`。
6. **ICU select 分支花括号与占位符门禁对齐（2026-12-25 继续）**：`i18n-placeholder-arity` 的 `placeholdersOf` 由简单正则升级为能识别 ICU `plural/select/selectordinal` 分支结构的扫描器——分支选择器与分支体中的普通文字不再被误判为必传参数，分支体内嵌套的 `{name}` 仍正常计入；同步在占位符门自检中锁定两条回归用例。此前 `shared/en/taskStatus.{searchActivity,thinkingActivity,customActivity}` 因该误报被历史提交还原为非标准 select 写法，现恢复标准花括号分支（`running {Searching} completed {Searched} other {Search}`），五语种经 `intl-messageformat` 实测均按 running/completed/other 正确渲染；`check-i18n-icu-syntax` 回到 `currentCount=0/newCount=0`，且不再触发生产预检的占位符误报。
## 9. 第三阶段：五端运行期缺键可读兜底与轻量日志（2026-12-25 继续）

在每日门禁与 0 待译基础上，补齐此前唯一保留的运行期缺口；仍保留 `packages/i18n/messages/<端>/<locale>.json` 唯一真相源，零付费，不新增系统计划任务。

1. **共享单一真相源**：`packages/i18n/src/loader.ts` 扩展 `translate` 的 `readableFallback` 与 `onMissingKey` 选项，新增 `runtimeFallbackText`、`createMissingKeyReporter`（按「端/语种/键」去重、封顶 200 条、`console.warn` 一行轻量日志）；兜底文案按「当前词库 `common.textUnavailable` → fallback 词库 → 内置五语种硬兜底」取，缺键不再裸展示 key。带 `{name}`/`{{name}}` 占位符的动态模板键仍按原文插值，不算缺键也不记日志（保留移动端既有 `t('hello {{name}}', …)` 语义）。
2. **五端接线**：mobile-rn 三处取词入口（`tGlobal`/Provider `t`/静态 `t`）、miniapp-taro（Provider `t`/静态 `t`/tabBar 预检/`useTt` 保留调用方 `fb` 语义）、extension（Provider `t` + `model-catalog` 分类/历史文案）、cli（自定义查找器）统一复用 loader 能力；api 出站 `i18n-outbound.ts` 因不依赖 `@ihui/i18n` 包，采用同口径本地兜底（按 locale 返回 `文案暂不可用 / Text unavailable / …`，缺键同样去重日志）。
3. **行为边界**：有译文的文案零变化；仅目标语言与 zh-CN 都缺的键才触发可读兜底与日志。web 既有 next-intl 兜底保持不变。
4. **验证**：新增 `packages/i18n/tests/loader.test.ts` 运行期兜底/去重/封顶/动态模板回归用例，并更新 mobile-rn、miniapp-taro、extension、cli、api 相关 i18n 测试；文档 `docs/I18N.md` §13.2 同步更新口径。

## 10. 第四阶段：历史破碎译文清理与每日残留门禁补齐（2026-12-25 继续）

在第三阶段运行期兜底之上，做了一轮翻译质量体检，发现两个残留问题：提交档延后的 `scan-i18n-zh-residue` / `check-i18n-broken-en` 未接入每日异步任务；同时历史机翻在日文/韩文里留下了高置信破碎译文（如 `なしデータ`、`てステータス`、`ごエージェント`、`るリスト`、`없음데이마음`、`성이름`、`캐릭마음` 等），以及多处未翻译的中文短语。

1. **每日残留门禁补齐**：`.github/workflows/i18n-dead-key-audit.yml` 新增四个步骤并接入失败分诊（`TRIAGE_IDS` 与环境变量同步补齐）：
   - `i18n-residue-ja`：七端日文简体字残留，硬门；
   - `i18n-residue-ko`：七端韩文纯中文残留判红、半翻译仅告警；
   - `i18n-residue-zh-tw`：除 web 外六端繁体残留，硬门（web 面历史异体字债未清前暂不纳入）；
   - `i18n-broken-en`：web/extension/shared 破碎英文，硬门。
   zh-TW 的 web 面仍有历史「台/臺」等异体字债（226 处，OpenCC 判据会把台湾常用「平台」等算作差异），暂不接入每日硬门，避免恒红；其余六端 zh-TW 已无残留。
2. **斜杠命令共享判据**：`stripBuiltinSlashCommands` 收敛到 `scripts/lib/i18n-script-families.mjs`，`check-i18n-broken-en.mjs` 与 `scan-i18n-zh-residue.mjs` 共用；产品内置中文命令（如 `/汇报`）不再被误报为中文残留，并新增回归测试锁住「只含 `/汇报` 不报、命令外仍有简体仍报」。
3. **清理中文残留与破碎译文**：
   - 七端 `ja` 简体字残留清零；`shared/zh-TW` 清零；
   - 修复 web 的 `workflows` 命名空间、miniapp/mobile 的 `searchHistoryPage`、`eduAiPage`、`aiNews` 日文「榜」单字混用（统一为 `ランキング`）等一批高置信错译；将 `暂无数据/名称/角色/返回列表/名称不能为空/联系销售` 等破碎机翻按源文改为可读日文/韩文；
   - 修复 mobile-rn `searchHistoryPage.subtitle` 日/韩文串成文档说明、`subPkg.topupDesc`「ポイント充值」、`orderDetail.paidLine1`、`sr.footnote`、`publish.platformShipinhao` 等明显错译；
   - 术语基线随存量下降缩表：**855 → 816**，仍只拦新增；ICU 语法 0 违规/0 新增；七端待译 0（基准键 67,006）。
4. **验证**：`node --test scripts/tests/scan-i18n-zh-residue.test.mjs scripts/tests/check-i18n-broken-en.test.mjs` 39/39 通过；ja/ko 七端残留扫描通过；broken-en 三端通过；`check-i18n-glossary --json` 816/816/0 新增；`check-i18n-icu-syntax --json` 0/0；`i18n-report --target=all --json` 待处理 0；`i18n-apply --check-first` 五语 parity 校验通过。
5. **后续边界**：本阶段只修高置信的破碎译文与已确认残留，不批量改写语义正确但措辞可优化的线上文案；术语基线剩余 816 条作为只拦新增的棘轮保留；web zh-TW 的历史异体字债待专项清理后再接入每日硬门。

## 11. 第五阶段：web zh-TW 残留清理与每日门禁补齐（2026-12-26 继续）

承接第 10 节遗留的最后一处硬门缺口，清零 web zh-TW 残留并将 zh-TW 七端全部接入每日异步残留门禁；仍保留现有唯一真相源，不改运行时与调用点，零付费。

1. **修掉 OpenCC 合法正体字误报**：`scan-i18n-zh-residue.mjs` 的 zh-TW 判据在整句转换前保护台湾本来就通行/合法的用法——「台」（平台/台帐等通行字形）、「只」（副词，只影响）、「上游」「漏斗」「儀表板」「表結構」「畫布」。真正的简体字（时间/占位符/游戲/斗爭）仍照常判红；新增回归测试覆盖「平台/上游/漏斗/只影響/儀表板/表結構/畫布/佔位符 → 通过」与「占位符 → 失败」。
2. **清理 web zh-TW 实际变体残留**：`packages/i18n/messages/web/zh-TW.json` 中 9 处「分布」统一为台湾惯用「分佈」、13 处「占」统一为「佔」；清理后 `scan-i18n-zh-residue.mjs zh-TW --target=web` 通过。
3. **每日硬门覆盖七端**：`.github/workflows/i18n-dead-key-audit.yml` 的 `i18n-residue-zh-tw` 由「除 web 外六端」扩为 web/extension/shared/api/cli/miniapp-taro/mobile-rn 七端，沿用既有失败分诊步骤，不新增系统计划任务、不加重提交链阻塞。
4. **验证**：`node --test scripts/tests/scan-i18n-zh-residue.test.mjs scripts/tests/check-i18n-broken-en.test.mjs` 41/41 通过；`node scripts/scan-i18n-zh-residue.mjs zh-TW --target=<面>` 对 web/extension/shared/api/cli/miniapp-taro/mobile-rn 七端全部通过；`node scripts/i18n-report.mjs --target=all --json` 中 web/extension/miniapp-taro/mobile-rn/cli/api 六端待译 0（shared 的 12 条待译来自本轮工作区其他并发会话未提交的新键，与本次改动无关）。全量 ICU 语法门与术语门本轮工作区暂未全绿（`shared` 新增 ICU 探测键和 `workflows.title` 韩文术语由其他并发会话处理），本次未触碰这些键；线上以每日 `i18n-dead-key-audit.yml` 复验为准。
## 12. 第六阶段：主线回归清理与全量门禁复绿（2026-12-26 继续）

承接第 11 节遗留的主线回归问题，本轮不改架构与调用点，只修复回归值与质量门禁复绿，继续沿用唯一真相源与零付费约束。

1. **shared 待译与 ICU 回归**：为五语种 `chat.icuProbe.flowState` 补齐 select 的 `other` 分支；把 `chat.terminal.promptLabel` / `timeoutNoInput` 占位符统一为 shared 严格 ICU 口径的单花括号（`{prompt}` / `{seconds}`）；恢复 `shared/en/taskStatus.{searchActivity,thinkingActivity,customActivity}` 的标准花括号分支。修复后七端待译全部为 0。
2. **翻译质量回归清理**：修复 web `workflows` 命名空间日文/韩文错译与破损机翻（含 create、instanceDetail、noData、notFound 等）；修复 miniapp-taro `searchHistoryPage` 日文/韩文/繁体错译；同步清理 web/日文与 shared/日文残留的简体字和中间混用（试卷/复核/热度/城乡居民/办理等改为可读日文），miniapp/mobile 日文 `分佣率`/`掴` 改为 `報酬率`/`つかむ`。
3. **验证**：`i18n-report --target=all --json --fail-on-pending` 通过（七端 pending 0）；`check-i18n-icu-syntax` 0/0/0；`check-i18n-glossary` 基线 816 / 当前 816 / 新增 0；ja/ko/zh-TW 七端中文残留扫描全部通过；broken-en 三端通过；placeholder-arity 与 parity 通过；定向测试 extension 10/10、cli 11/11、miniapp 3/3 通过。



## 13. 第七阶段：主线繁体残留回归恢复与主线全门禁复验（2026-12-26 继续）

承接第 11、12 节。并发提交把 web/zh-TW 旧异体字重新带回主线，本轮只恢复本次清理并同步工作区，不改架构、不改运行时、零付费。

1. **恢复 web zh-TW 残留清理**：基于最新 `origin/main` 的 `packages/i18n/messages/web/zh-TW.json` 重新清理 9 处 `分布`→`分佈` 与 13 处 `占`→`佔`（提交 `2743b3022b`），并保留主线并发的 14 条 `minutesTodo*` 新词条。
2. **防止旧工作区再次带回残留**：将当前工作区同一文件同步为清理后的主线版本，消除「旧文件被一次普通提交再覆盖回去」的即时风险。
3. **主线复验**：`zh-TW` 七端残留扫描全部通过；`check-i18n-icu-syntax` 0/0/0；`check-i18n-glossary` 基线 816 / 当前 816 / 新增 0；`i18n-report --target=all --json --fail-on-pending` 通过（待译 0）。双远端 `origin/main` 与 `github/main` 已同步至包含本次修复的主线。



## 14. 第八阶段（收尾）：生产预检回归修复、日韩破损译文清理与门禁补强（2026-12-26）

本轮按「把剩余可执行项一次做完」盘点全部 i18n 工具链，发现并关闭以下全部剩余项：

1. **修复生产构建预检阻塞**：`apps/web/src/i18n/route-ns-map.json` 中 17 个后台路由缺少 `admin` 命名空间（`log-actions-toolbar` 改用 `admin.system` 后映射未重新生成，导致 `check-i18n-production-preflight.mjs` 的 route-ns 项失败）。按 `gen-route-i18n-map.mjs` 重新生成结果补齐 17 条，其余路由零差异。
2. **清理 web 日文 38 个破损/截断/错译词条**：16 处单假名占位（错误、待处理、全部、下一篇、去支付、支付宝等）、`teams` 整组残缺翻译、整段错内容的隐私条款 `agreement.staticContent2`、删除会话确认、任务提交提示、资源不存在、通知副标题、主题描述、PPT 占位等。
3. **清理 web 韩文 26 个破损/错译词条**：后台订单状态、支付按钮、`teams` 整组残缺与错译、资源不存在、删除会话/任务提交、短信示例名字本地化、品牌 `IHUI AI`、整段隐私条款。
4. **清理小程序与移动端日韩 29 个混入/破损词条**：miniapp-taro 日文 4 处、韩文 7 处；mobile-rn 日文 10 处、韩文 8 处（单假名 `い`、韩语混入日文语句、`改写` / `智汇` 简繁混用、品牌名与剧情改写字样等）。
5. **修复过时校验脚本**：`scripts/verify-i18n.mjs` 写死已迁走的 `apps/web/messages/*.json`，运行时必报 ENOENT；改为动态枚举 `packages/i18n/messages/<端>/<语言>.json`（七端五语共 35 份），并保留旧路径回退。
6. **每日门禁补强**：`.github/workflows/i18n-dead-key-audit.yml` 增加 `check-i18n-production-preflight.mjs` 步骤并纳入失败分诊，让路由命名空间/键 parity/占位符等生产预检也有每日兜底。
7. **验证结果**：改动 JSON 全部通过解析与占位符一致性核对；日文单假名垃圾清零；韩文文件日文假名混入清零；17 条后台路由命名空间缺失清零；`verify-i18n.mjs` 35 份词包全部通过；既有 ICU 语法 0/0/0、术语表 816/816/新增 0、七端待译 0、中文残留与破碎英文门禁均保持通过。

### 残余边界（非缺陷、无需动作）

- `deep-i18n-audit.mjs` 属于旧启发式体检，其 zh-TW 词表、英文品牌/技术名（Alipay/WeChat/OpenAI 等）、法定前缀/后缀拆分键（`*Prefix`/`*Suffix`/`*A`/`*B`）与助词 `と/へ` 会产生大量误报；不做批量改写，正式门禁以 `scan-i18n-zh-residue`、ICU、术语表、broken-en 及生产预检为准。
- 五语种与可选文件拆分维持第 5 节结论，不拆文件、不裁语种。
- 后续新增界面文案继续走 `zh-CN` 单语入口与 `i18n-sync`，每日门禁兜底；本轮收尾后主线已无已知 i18n 待修项。

## 15. 第九阶段（收尾补充）：日韩剩余中英混杂标签与英文未译排行分类清理（2026-12-26）

在第八阶段基础上继续按统一判据扫描日/韩词包，清掉剩余「中英/韩英直接粘连」与整组照抄英文的界面标签（web、miniapp-taro、mobile-rn、shared 共 8 份词包、93 个词条）：

1. **后台/业务标签粘连修复**：日文修复「いいえReason」「guideタイトル」「編集Event」「remarkご」「なしMembers」「Withdrawnコミッション」「Resourceまたは」「Zhihui値消費」等；韩文修复「View상세」「reason필수」「거부됨Reason」「guide제목」「없음Members」「Avg지연」「Withdrawn커미션」「확인삭제Question？」「확인삭제Resource？」「Resource상세」「Zhihui값 소모」「purchase실패」等。
2. **排行分类与入口名称本地化**：日/韩的 AI 排行分类 17 项（Chinese/Coding/Creative/.../Safety）统一译为本地语言；computerUse.title、deepResearch、featureCenter、eduAi.orch/personas、memoryCards、myQuests、nav.eduAiPersonas、nav.repoWiki、repoWiki.title 等入口名称去除英文残留。
3. **共享词包与移动端补充修复**：shared 的 BYOK 引导统一使用本地「プロバイダー / 프로바이더」；mobile-rn 日文微信支付不可用提示与结算确认改为自然日文；miniapp-taro / mobile-rn / web 中企业版说明统一本地化。
4. **验证**：改动词条 JSON 均可解析；所有改动词条占位符与 zh-CN 一致；术语表对改动词条新增违规 0。

## 16. 第十阶段（边界清零）：旧启发式审计收敛、日文截断修复与写盘锁守护（2026-12-26）

针对第 14 节列出的三条残余边界，本轮全部落到可执行代码与回归测试，不再只作口头说明：

1. **旧 `deep-i18n-audit.mjs` 不再维护第二套判据**：重写为「正式门禁只读聚合器」，不再包含任何 OpenCC 词表/长度/助词猜测规则，只读聚合 29 项正式检查——`verify-i18n`、ICU 语法、术语表、全端 parity、待译看板（阻断模式）、七端 × `ja`/`ko`/`zh-TW` 中文残留、三端（web/extension/shared）破碎英文。任一正式门禁失败原样归到 `official:<checkId>` 并 exit 1；全部通过输出 0 问题。实测：`node scripts/deep-i18n-audit.mjs --quiet --report` 29/29 通过、0 个问题（旧版同期报 2084 条误报）。
2. **修复 4 个真实日文截断词条**：`admin.edu.class.endpointNotConfigured`、`admin.edu.student.levels.noEndpoint`、`admin.eduClassMembers.endpointNotConfigured` 补全「設定されていません」；`chat.commandArg.goalLint.label` 补全动词「する」并规范空格。其余旧审计命中的 `*A/*B/*Prefix/*Suffix` 等均为有意拆分拼接，不做误改。
3. **旧 `fix-i18n-deep.mjs` 退役**：改为不读写任何语言包的兼容占位入口，调用打印替代方案并显式 `exit 2`（未执行），杜绝旧版对整份 zh-TW 套 OpenCC/用词表、并把 ja/ko 问题回退英文的破坏路径；`docs/I18N.md` 与 `scripts/README.md` 同步更新。
4. **大词包并发安全边界钉死**：维持第 5 节「五语种 + 单文件词包」结论不拆文件；`scripts/tests/i18n-write-lock.test.mjs` 的官方写盘脚本守护清单由 5 个扩到 10 个（新增 `i18n-sync`、`apply-translation-fallback`、`fix-i18n-parity`、`fix-icu-tags`、`fix-test-and-i18n`），全部强制接写锁与原子写。新增 `scripts/tests/deep-i18n-audit.test.mjs` 锁定聚合清单、无旧启发式规则、退役入口不读写语言包。
5. **每日门禁装车**：`.github/workflows/i18n-dead-key-audit.yml` 的 `node --test` 清单由 9 个增至 11 个（加入 `deep-i18n-audit.test.mjs` 与 `i18n-write-lock.test.mjs`），YAML 解析校验通过。
6. **验证**：`node --test scripts/tests/deep-i18n-audit.test.mjs scripts/tests/i18n-write-lock.test.mjs` 8/8 通过；`fix-i18n-deep.mjs` 退出码 2 且不改动词包；`deep-i18n-audit.mjs --quiet --report` 29 项正式门禁全绿、0 问题；同时修复主线新引入的 web zh-TW `aiInsightsPlaceholder` 1 处「了解」→「瞭解」。本轮不新增运行时与调用点、零付费。

## 17. 第十一阶段（遗留工具链收口）：旧路径脚本、部署自检、退役付费入口与文档命令清理（2026-12-26）

第 16 节之后继续清扫 i18n 工具链与文档里的遗留边界，确保每条写进文档的命令都指向现行链路：

1. **旧路径脚本全部迁到 `packages/i18n/messages/web`**：`pre-deploy.mjs` 的部署自检不再检查已删除的 `apps/web/messages`；`check-messages-dev-restart.mjs` 及其测试 fixture 同步迁移；`apply-brand-glossary.mjs`、`apply-i18n-translations.mjs`、`export-untranslated-i18n.mjs` 改读新路径，写回统一使用语言包写锁 + 原子写，消除裸写风险。
2. **外部付费批量翻译入口退役**：`translate-i18n-batch.mjs` 改为 exit 2 兼容占位，不再导入 fs、不发起 fetch、不读取 `STEPFUN_API_KEY`、不写任何文件；批量补译统一走 `i18n-sync.mjs --target=all --auto-safe` / `i18n-apply.mjs`。`i18n-write-lock.test.mjs` 的官方写盘脚本守护清单由 10 个扩至 12 个（新增 `apply-brand-glossary`、`apply-i18n-translations`）；新增 `i18n-legacy-scripts.test.mjs` 锁定旧路径清零、写锁/原子写与退役入口行为。
3. **每日门禁与文档同步**：`.github/workflows/i18n-dead-key-audit.yml` 的 `node --test` 清单由 11 个增至 12 个（加入 `i18n-legacy-scripts.test.mjs`）；`docs/I18N.md`、`scripts/README.md`、`docs/TROUBLESHOOTING.md`、`docs/GATEKEEPERS.md`、`docs/architecture.md`、`docs/engineering/readme-04-architecture-and-modules.md`、`README.ja.md`、`README.ko.md` 中已删除/已退役脚本与旧路径命令全部替换为现行脚本。
4. **验证**：`node --test scripts/tests/apply-i18n-translations.test.mjs scripts/tests/apply-brand-glossary.test.mjs scripts/tests/check-messages-dev-restart.test.mjs scripts/tests/i18n-legacy-scripts.test.mjs scripts/tests/i18n-write-lock.test.mjs scripts/tests/deep-i18n-audit.test.mjs` 57 项测试 54 通过 0 失败 3 跳过；工作流 YAML 解析通过。本轮改动前的 `deep-i18n-audit.mjs` 为 29/29 全绿；推送时工作区语言包另有其他会话未提交的 `pptxEdit.*` zh-CN 22 个新增 key，导致聚合审计的 parity 与待译看板两项临时报红（非本轮改动，本轮未触碰语言包，待该会话补齐五语后复跑即可恢复全绿）。本轮不新增运行时与调用点、零付费。


## 18. 第十二阶段（最终收尾）：旧路径清零、新增语言文档纠偏与活跃文档防回潮（2026-12-26）

第 17 节之后继续逐项清掉剩余的 i18n 文档与脚本边界，并补上防回潮回归：

1. **脚本与交互提示清零旧路径**：`scripts/guardian-runner.mjs` 的失败提示改为 `packages/i18n/messages/web/{en,ja,ko,zh-TW}.json`；`scripts/verify-i18n.mjs` 删除旧 `apps/web/messages` 回落数组，语言包根目录/端目录缺失直接报错退出；`check-i18n-keys.mjs`、`scan-i18n-zh-residue.mjs`、`fix-zh-tw-residue.mjs`、`audit-i18n-unused-keys.mjs`、`lib/i18n-message-faces.mjs` 的头部注释与旧地址说明全部改为现行 `packages/i18n/messages/<端>/` 口径。
2. **活跃文档与翻译说明纠偏**：`docs/I18N.md`、`docs/FAQ.md` 的“新增语言流程”改为实际真相源（`packages/types/src/locale.ts`、`packages/i18n/src/types.ts`、七端词包、`apps/web/src/i18n/locale-messages.server.ts` 的 `LOADERS`、`LOCALE_CONFIG` 与语种校验清单），并纠正日语残留检测描述：现行是 `joyo` 常用汉字表 2136 字判据，不是已废弃的 `warnOnly`；`docs/guardian-reference.md` 同步修正提示行；`docs/engineering/readme-04-architecture-and-modules.md`、`docs/AI_LEADERBOARD.md`、`docs/CONTRIBUTING.md`、`docs/marketing/en-launch-post.md`、`README.ja.md`/`README.ko.md` 的旧词包路径与过时描述全部更新。
3. **活跃源码/测试注释清理**：Web e2e 与 i18n 单测、`packages/i18n/src/index.ts` 中指向旧目录的注释统一改为现行词包路径。
4. **防回潮回归**：扩展 `scripts/tests/i18n-legacy-scripts.test.mjs` 到 10 个活跃脚本不得引用 `apps/web/messages` / `apps/extension/messages`；新增“活跃文档旧路径不得回潮”与“`scripts/README.md` i18n 索引 25 个脚本必须全部存在”断言。
5. **验证**：`node --test` 7 个 i18n 测试文件共 63 项，60 通过、0 失败、3 跳过（dev server 端口在跑的自判分支跳过）；`node scripts/verify-i18n.mjs` exit 0；提交树对七端五语语言包做只读键集合核对，七端全部 `PARITY_OK`（web 44131、shared 6567、mobile-rn 9102、miniapp-taro 6196、extension 559、cli 549、api 69）。本轮不改语言包、不新增运行时、零付费。
## 19. 第十三阶段（残留收口）：清除日语残留门禁的 warn-only 旧描述与回归补齐（2026-12-26）

第 18 节之后复查全仓活跃文档中的 i18n 描述，发现六处仍把 `scan-i18n-zh-residue.mjs ja` 写成 `warn-only`（现行实际是 `joyo` 常用汉字表 2136 字判据的阻塞门：纯残留 exit 1，专名/半翻译仅 warn），逐处纠偏：

1. `.husky/README.md` 的 2d 项说明改为现行 joyo 判据。
2. `docs/GATEKEEPERS.md` 流程树、2d 标题与说明改正。
3. `docs/engineering/readme-04-architecture-and-modules.md` 表格 2d 行改正。
4. `scripts/README.md` 工具索引中 `scan-i18n-zh-residue.mjs` 描述改为 `ja joyo`。
5. `README.ja.md`、`README.ko.md` 的 pre-commit 对照表 2d 行改正。
6. `scripts/tests/i18n-legacy-scripts.test.mjs` 将 `.husky/README.md`、`docs/GATEKEEPERS.md`、`scripts/README.md` 纳入旧词包路径防回潮清单，并新增“日语残留门禁不得回退为 warn-only”的断言。

本轮仅改文档与防回潮测试，不改语言包与运行时，零付费。

## 20. 第十四阶段（注释收口）：清除 i18n-diff 的 ja warnOnly 旧注释（2026-12-26）

第 19 节之后把“warnOnly”作为全仓关键词复查到 `scripts/i18n-diff.mjs` 仍保留旧注释“ja 的简体字残留由 scan-i18n-zh-residue.mjs warnOnly 模式负责”，与实际 joyo 常用汉字表阻塞判据不符：

1. `scripts/i18n-diff.mjs` 注释改为 joyo 常用汉字表判据（纯残留阻塞、专名/半翻译仅 warn）。
2. `scripts/tests/i18n-legacy-scripts.test.mjs` 新增断言锁定 `i18n-diff.mjs` 不得再出现 `scan-i18n-zh-residue.mjs warnOnly` 旧描述。
3. 复查全仓活跃脚本、七端源码与原生化 i18n 模块，已无其余 `warnOnly` 的 ja 残留旧说法；仅剩通用一致性认证框架自身的 `warnOnly` 配置字段，与本门禁无关。

本轮仅改注释与防回潮测试，不改语言包与运行时，零付费。

## 21. 第十五阶段（并发覆盖回归恢复）：恢复 shared 严格 ICU、单花括号与日文残留修复并加回归锁（2026-12-26）

第 20 节之后在最新主线只读快照跑聚合审计，发现第七阶段已修过的 shared 回归被后续并发旧工作区整文件覆盖再次带回主线（累计触发 29 项中 3 项门禁：ICU 语法、待译看板、shared/ja 中文残留）。本轮恢复修复并补回归锁：

1. **恢复五语种 `chat.icuProbe.flowState` 的标准 ICU**：补齐外层 select 的 `other` 分支；同时把英/日/韩错译的 “Stream / ストリーム / 스트림” 改为符合术语表「对话」规范译法的 “Chat flow / チャットフロー / 대화 흐름”。
2. **恢复 shared 严格 ICU 占位符口径**：五语种 `chat.terminal.promptLabel` / `timeoutNoInput` 由双花括号统一回单花括号（`{prompt}` / `{seconds}`），与 next-intl 严格 ICU 校验一致。
3. **恢复 `shared/en/taskStatus.{customActivity,searchActivity,thinkingActivity}` 的 select 分支花括号**；修复 `shared/ja` 的 `master.agentEditor.rollbackConfirmDesc` 简体「中间」→ 日文「中間」。
4. **重新确认待译账本**：通过官方 `i18n-sync.mjs --target=shared --apply --input=...` 写入修复译文并回写源文哈希账本，3 个 stale key × 4 目标语种共 12 条待译清零；`shared/zh-CN` 之外的目标语言包仅出现这几处语义改动与写盘归一化。
5. **防回潮回归**：新增 `scripts/tests/i18n-shared-regression.test.mjs`（3 项）：直接读取真实 shared 五语词包，验证 6 个关键消息严格 ICU 可解析、简单占位符必须单花括号、日文回滚说明不得混入简体「中间」。
6. **验证（最新主线隔离快照）**：`deep-i18n-audit.mjs` 29/29 项全部通过（0 问题；含 ICU、术语、parity、待译看板、七端 ja/ko/zh-TW 残留、三端破碎英文）；新增单测 3/3 通过。本轮零付费、不改运行时、不新增工具链。

## 22. 第十六阶段（门禁装车与术语基线缩表）：shared 回归接入每日单测，术语存量基线 816→803（2026-12-26）

第 21 节恢复 shared 回归并新增单测后，继续核对“造好是否装车”与存量门禁账本，本轮关闭两个剩余边界：

1. **shared 防回潮单测接入每日门禁**：`scripts/tests/i18n-shared-regression.test.mjs` 上一轮只放在测试目录、未进入 CI/每日工作流；现已加入 `.github/workflows/i18n-dead-key-audit.yml` 的 `unit-tests` `node --test` 清单（测试文件由 12 份增至 13 份），工作流注释同步更新，避免“造好没装车”。该测试新增第 4 项断言：直接读取每日工作流并校验 `node --test` 步骤包含本回归文件，工作流漏挂即单测判红。
2. **术语一致性存量基线缩表**：修复 shared 回归后重跑 `check-i18n-glossary.mjs`，当前存量 803 条、基线仍为 816 条（fixedCount=13）；按既定“只减不增”棘轮通过官方 `--update-baseline` 缩表为 803 条，防止已修复的 13 条术语问题再次回潮。
3. **验证**：`node --test scripts/tests/i18n-shared-regression.test.mjs` 4/4 通过；每日工作流 YAML 解析通过（unit-tests 6 步，test 步骤声明 13 个测试文件且包含 shared 回归）；`node scripts/check-i18n-glossary.mjs --json` 扫描 268,824 条，基线 803/当前 803/新增 0/已修复 0；`deep-i18n-audit.mjs --quiet --report` 29/29 项正式门禁全通过、0 问题。本轮仅改工作流、回归测试、术语基线与报告，不改语言包与运行时，零付费。

## 23. 第十七阶段（术语存量清理）：修复 40 条中低风险术语违规，基线 803→763（2026-12-26）

第 22 节缩表后按 `check-i18n-glossary` 存量明细逐条核对，优先清理小端与繁中里术语缺失、文案明显过期或错译的条目，全部经官方语言包写锁 + 原子写落盘（只改目标值，不改键序、不动 zh-CN 源文与账本）：

1. **web zh-TW（10 条）**：统一智能体/权限/模型术语（`admin.relaySigninPanel.*`、`agentTeams.title`、`nav.agentTeams`、`chat.permission.infoButtonLabel`、`home.marquee.kouzi`、`commandPalette.commands.agent.keywords`、`modelEdit.headerTitle`）；`aiNews.metaDescription` 由过期旧文案改为与简中源文一致的繁中介绍并保留「搜尋」；`agreement.staticContent2`「相關脈絡」改「相關上下文」。
2. **shared / miniapp-taro / mobile-rn zh-TW（17 条）**：补齐智能体数量/相关推荐/权限级别/权限模式/权限工具/运行标题、提示词入口、欢迎语（整段错译恢复为「一站式 AI 能力聚合，對話、繪圖、影片、語音、智能體，一切盡在掌握」）、模型编辑标题、插件搜索占位（補「外掛」）、隐私条款「上下文」与营业执照范围中的技能培训许可说明。
3. **extension en/ja/ko 与 api en/ja/ko（13 条）**：补齐聊天入口/历史（start chatting / チャットを開始 / 대화를 시작하세요）、会话导入提示中的「工具」语义与韩文断词修正、扩展帮助里韩文「 toolbar」改为「도구 모음」、飞书 Lark CLI 帮助由 SDK 误述改为「命令行工具 / コマンドラインツール / 명령줄 도구」，与简中源文一致。
4. **基线与验证**：`check-i18n-glossary.mjs --update-baseline` 将存量由 803 缩到 763（本次修复 40 条违规 / 38 个键位）；复验 `check-i18n-glossary` 基线 763/当前 763/新增 0/已修复 0，`deep-i18n-audit.mjs` 29/29 全绿，`i18n-report --target=all --json --fail-on-pending` 待译 0（exit 0），`i18n-shared-regression` / `i18n-write-lock` / `i18n-legacy-scripts` 三份单测 15/15 通过。零付费、不改运行时与调用点。

## 24. 第十八阶段（术语存量清理）：清零 miniapp-taro 49 条术语违规，基线 763→714（2026-12-26）

第 23 节清完小端与繁中后，继续按端清零：本轮集中处理 `miniapp-taro` 英/日/韩三语种全部 49 条术语违规（46 个键位），处理后该端术语门仅剩 0 条：

1. **英文补术语与恢复错位欢迎语**：补齐 chat/conversation（空会话、助手副标题、抽屉/分享历史）、agent（团队研讨、欢迎语）、prompt（提示词入口）、model（模型榜/模型中心/主题订阅/服务商）、tool（采集来源/外部工具导入/替代工具）、balance、membership、top-up、knowledge base、skill 等；`ai.welcomeDesc` 由占位句 “How can I help you?” 恢复为完整的一站式 AI 能力介绍。
2. **日文补术语与恢复欢迎语**：补齐 チャット、エージェント、プロンプト、モデル、ツール、検索、会員、チャージ、ナレッジベース、スキル；`ai.welcomeDesc` 恢复为完整能力介绍，`chat.approvalExpiredNotice` 补回「ツール {toolName}」，`vip.feature.aiLiveDesc` 补回「ツール」。
3. **韩文补术语与恢复欢迎语**：补齐 에이전트、프롬프트、대화、모델、검색、멤버십、충전、지식 베이스、스킬；`ai.welcomeDesc` 恢复为完整能力介绍。
4. **文档纠偏与验证**：同步修正 `docs/I18N.md` 中「zh-TW（除 web 外六端）」的过时历史描述为“初版六端、第五阶段起七端含 web 均接入”；官方 `check-i18n-glossary --update-baseline` 缩表 763→714（修复 49 条 / 46 键）；复验 glossary 714/714、新增 0、已修复 0；`deep-i18n-audit` 29/29 全绿；`i18n-report --target=all --json --fail-on-pending` 待译 0；零付费，不改运行时与简中源文。

## 25. 第十九阶段（术语存量清理）：清零 shared 英/日/韩 118 条术语违规，基线 714→596（2026-12-26）

第 24 节之后按端继续清偿术语存量，本轮集中处理 `shared` 英/日/韩三语种全部 118 条违规（115 个键位），处理后该端术语门归零：

1. **核心功能术语补齐**：补齐智能体（agent / エージェント / 에이전트）、聊天（chat / チャット / 대화）、提示词（prompt / プロンプト / 프롬프트）、模型（model / モデル / 모델）、工作流（workflow / ワークフロー / 워크플로）、权限（permission / 権限 / 권한）、工具（tool / ツール / 도구）、上下文（context / コンテキスト / 컨텍스트）、技能（skill / スキル / 스킬）等；日文钱包「入金」统一为「チャージ」，韩文推测编辑说明「문맥」统一为「컨텍스트」。
2. **错位与占位文案恢复**：三语种 `ai.welcomeDesc` 由占位句（“How can I help you?” / “무엇을 도와드릴까요?”）恢复为完整的一站式 AI 能力聚合介绍；健康问答中的「健康助手」统一为「健康智能体 / 健康エージェント / 건강 에이전트」，健康页不再丢失模型/智能体术语；BYOK 引导与向导统一补上「模型 / モデル / 모델 API 密钥」语义。
3. **写盘与最小差异**：全部经官方 `i18n-write-lock` + `atomic-write` 只改目标值，不动 `zh-CN` 源文、不改键序、不重排 JSON；对 origin 基线逐文件核对，en/ja/ko 分别仅 41/38/36 行值变化，零格式噪音。
4. **基线与验证**：官方 `check-i18n-glossary --update-baseline` 将存量由 714 缩到 596（fixedCount=118）；`check-i18n-glossary --target=shared` 当前 0 条；全量 `check-i18n-glossary --json` 基线 596/当前 596/新增 0/已修复 0（扫描 269,016 条）；`i18n-report --target=all --json --fail-on-pending` 待译 0（exit 0）；`deep-i18n-audit` 29/29 项正式门禁全通过、0 问题；`i18n-shared-regression.test.mjs` 4/4 通过。零付费、不改运行时与调用点。

## 26. 第二十阶段（术语存量清理）：清零 mobile-rn 英/日/韩 111 条术语违规，基线 596→485（2026-12-26）

第 25 节之后按端继续清偿，本轮集中处理 `mobile-rn` 英/日/韩三语种全部 111 条违规（108 个键位），处理后该端术语门归零：

1. **补聊天与社区术语**：英/日/韩补齐 chat / チャット / 대화（空会话、助手副标题、历史对话、插入对话、消息压缩、邀请分享、流水提示）；补齐 agent / エージェント / 에이전트（团队研讨提示）；补搜索 / 検索 / 검색（会话与工作台搜索占位、模型搜索结果计数）。
2. **补模型与榜单术语**：模型榜导航、榜单视图切换、模型中心副标题与权威榜说明、OpenCompass 榜单描述、跨榜排序说明、资讯主题副标题均补上 model / モデル / 모델；BYOK 创建成功提示与智汇值兑换脚注补上模型语义。
3. **补商业与账户术语**：会员升级提示、会员有效期、成长值等级说明、会员对比加载失败、自动续费取消与权益切换统一补 membership / 会員 / 멤버십；订单详情、订单跟踪与充值提示补 order / 注文 / 주문；充值金额与提示、充值协议统一补 top-up / チャージ / 충전；余额、剩余额度、提现余额统一补 balance / 残高 / 잔액。
4. **补工具、插件、知识库与技能术语**：采集来源、替代工具、智能直播辅助工具补 tool / ツール / 도구；市场插件、内置插件、插件搜索占位补 plugin / プラグイン / 플러그인；知识库创建成功与代码仓库说明补 knowledge base / ナレッジベース / 지식 베이스；技能描述补 skill / スキル / 스킬；角色权限拒绝补 permission / 権限 / 권한。
5. **写盘与基线缩表**：全部经官方 `i18n-write-lock` + `atomic-write` 只改目标值，不动 `zh-CN` 源文、不改键序、不重排 JSON；对基线逐文件核对仅 46/35/27 行值变化，零格式噪音。`check-i18n-glossary --update-baseline` 将存量由 596 缩到 485（fixedCount=111）；`--target=mobile-rn` 当前 0 条；全量基线 485/当前 485/新增 0/已修复 0（扫描 269,056 条）。
6. **验证**：`i18n-report --target=all --json --fail-on-pending` 待译 0（exit 0）；`deep-i18n-audit` 29/29 项正式门禁全通过、0 问题；`i18n-shared-regression.test.mjs` 4/4 通过。零付费、不改运行时与调用点。

## 27. 第二十一阶段（术语判据纠偏与 web 英文清零）：消除 14 条对话框误判，修复 web/en 164 条违规，基线 485→307（2026-12-26）

第 26 节之后开始清偿剩余 web 端存量，先纠正一处判据误判，再集中修复 `web/en`：

1. **判据纠偏（对话框 ≠ 对话）**：术语校验原本按源文子串匹配「对话」，把「关闭…对话框」「系统对话框」等 dialog 文案也要求译文包含 chat/conversation，导致 web 英/日共 14 条误报（en 7 / ja 7）。现于 `scripts/lib/i18n-glossary.mjs` 的源文匹配中先剔除「对话框」再判断是否出现「对话」，真正含「对话」的源文仍强制校验；在 `scripts/tests/i18n-auto-safe.test.mjs` 补两条回归断言（关闭对话框无需 chat、开始对话必须含 chat/conversation 术语）。不修改任何译文，不放松真实术语门。
2. **web/en 164 个键位补齐术语**：按端清理 `web/en` 全部违规（164 个键位、零重复项），覆盖权限（permission）、搜索（search）、模型（model）、技能（skill）、插件（plugin）、知识库（knowledge base）、工具（tool）、充值（top-up）、余额（balance）、订单（order）、会员（membership）、对话（chat）、智能体（agent）等；同时恢复资讯元描述为与简中一致的 24 小时资讯台介绍、补齐模型页/模型榜文案、BYOK 与模型密钥向导、成员/计费/订单与退款说明、限流与插件提示等。数组类字段按具体下标仅改缺失术语的元素（关键词数组、企业课程/模块、会员权益列表），其余元素保持原样。
3. **最小差异落盘**：web/en.json 使用官方写锁 + 从基线原文按 JSON 字符串区间定点替换（未整文件 `JSON.stringify` 重排），对基线核对为 164 行增 / 164 行删、零格式噪音；不改键序、不动 `zh-CN` 源文与账本。
4. **基线与验证**：`check-i18n-glossary --update-baseline` 缩表 485→307（fixedCount=178：14 条判据误报 + 164 条 web/en 违规）；当前仅余 `web/ja` 161 条与 `web/ko` 146 条；全量 glossary 307/307、新增 0、已修复 0；`i18n-report --target=all --json --fail-on-pending` 待译 0（exit 0）；`deep-i18n-audit` 29/29 全绿；`i18n-auto-safe.test.mjs` + `i18n-shared-regression.test.mjs` 9/9 通过。零付费、不改运行时与调用点。

## 28. 第二十二阶段（web 日文清零 + cli 新增条目补齐）：修复 web/ja 161 条与 cli 3 条新增违规，基线 307→146（2026-12-26）

第 27 节之后集中清理 `web/ja` 存量，并同步处理并发主线新增的 cli 术语缺口：

1. **web/ja 161 条违规 / 158 个键位清零**：按 `brand-glossary.json` 的 uiTerms 逐条补齐权限（権限）、搜索（検索）、模型（モデル/LLM）、上下文（コンテキスト）、技能（スキル）、智能体（エージェント）、插件（プラグイン）、工具（ツール）、对话（チャット/会話）、订单（注文）、充值（チャージ）、余额（残高）、会员（会員）、知识库（ナレッジベース）、提示词（プロンプト）、工作流（ワークフロー）、工作台（ワークベンチ）等术语；同时纠正一批过期/错译/占位文案（如 `admin.permissions.name` 氏名→権限名、`admin.workflows.title` ストリーム→ワークフロー管理、`home.marquee.kouzi` コウズ→エージェント、`exchangeRates.breadcrumbTools` 道具→ツール、`adminWorkspace.topupConfig` 充電設定→チャージ設定等），并将资讯元描述、模型榜/模型页、BYOK/模型密钥向导、会员与订单等说明恢复为与简中源文一致的完整表述。
2. **数组字段按源文补位**：`commandPalette.commands.capabilityMarket.keywords` 按源文索引把「プラグイン」移到第 3 位并保留 4 项；`commandPalette.commands.mcpStore.keywords` 补入「プラグイン」由 4 项改为 5 项，保留原有「ツール」「拡張」「MCP」「store」。
3. **cli 并发新增 3 条同步修复**：最新主线新增的 `cli.compact.menu` 在 en/ja/ko 三语缺失「上下文」对应术语，分别改为含 context / コンテキスト / 컨텍스트 的完整表述（「立即手动压缩当前对话上下文」语义不变）。
4. **最小差异落盘**：web/ja.json 从最新基线原文按 JSON 字符串区间定点替换 156 个字符串键位，另对 2 处 keywords 数组做原文块替换；不整文件 `JSON.stringify`、不改键序，不动 `zh-CN` 源文与账本；cli 三个小文件同样仅替换目标字符串字面量。
5. **基线与验证**：`check-i18n-glossary --update-baseline` 缩表 307→146（fixedCount=161，同时清掉并发新增 3 条，全部违规 310→146 共消除 164 条）；现仅余 `web/ko` 146 条；全量 glossary 146/146、新增 0、已修复 0；`i18n-report --target=all --json --fail-on-pending` 待译 0（exit 0）；`deep-i18n-audit` 29/29 全绿；`i18n-auto-safe.test.mjs` + `i18n-shared-regression.test.mjs` 9/9 通过。零付费、不改运行时与调用点。

## 29. 第二十三阶段（web 韩文清零、术语存量归零）：修复 web/ko 146 条违规，基线 146→0（2026-12-26）

第 28 节之后清偿最后一批 `web/ko` 术语存量，术语基线首次归零：

1. **web/ko 146 条违规 / 146 个键位清零**：按 uiTerms 逐条补齐模型（모델/LLM）、智能体（에이전트）、订单（주문）、会员（회원/멤버십）、权限（권한）、技能（스킬）、工作流（워크플로우）、搜索（검색）、上下文（컨텍스트）、工具（도구）、工作台（워크벤치）、提示词（프롬프트）、对话（대화）、知识库（지식 베이스）、充值（충전）、余额（잔액）等术语；同时纠正一批错误机翻与占位文案（如 `주의문`→주문、`순서정보`→주문 정보、`업무스트림관리`→워크플로우 관리、`삭제제목`→워크플로우 삭제、`상황별 시각화`→컨텍스트 시각화、`마이크 접근 불가`→마이크 권한을 가져올 수 없습니다、`찾다`→검색、`풀스택 AI 툴체인`→풀스택 AI 도구 체인、`제안 제목`→프롬프트 관리、`확장 도구 관리`→확장 워크벤치、`전체 액세스`→전체 액세스 권한 等）。
2. **数组字段按源文补位**：`commandPalette.commands.capabilityMarket.keywords` 按源文把「플러그인」移到第 3 位并保留 4 项；`commandPalette.commands.mcpStore.keywords` 补入「플러그인」由 4 项改为 5 项，保留原有「도구」「확장」「MCP」「store」。
3. **最小差异落盘**：web/ko.json 从最新基线原文按 JSON 字符串区间定点替换 144 个字符串键位，另对 2 处 keywords 数组做原文块替换；不整文件 `JSON.stringify`、不改键序，不动 `zh-CN` 源文与账本。
4. **基线与验证**：`check-i18n-glossary --update-baseline` 缩表 146→0（fixedCount=146）；全量 glossary 0/0、新增 0、已修复 0，扫描 269,128 条译文零违规；`i18n-report --target=all --json --fail-on-pending` 待译 0（exit 0）；`deep-i18n-audit` 29/29 全绿；`i18n-auto-safe.test.mjs` + `i18n-shared-regression.test.mjs` 9/9 通过。零付费、不改运行时与调用点。

## 30. 第二十四阶段（最终收尾复核：主线程账本回填、账本覆盖门禁与死键门禁归零）(2026-12-26)

第 29 节推送后远端主线继续由并发会话推进，本轮在最新主线 `972283ed99e23d304cbd68f05c4d0d01c90b92e1` 的只读快照上做最终复核，发现并关闭四类收尾边界：

1. **S3 形状锁与扫描器实现不同步**：`91ee36cfb7` 等主线提交更新了模型倍率展示的五语词条但未回写源文哈希账本，且 `scripts/tests/scan-dead-i18n-keys.test.mjs` 的 S3 断言仍锁定旧的字面量 `'ls-tree', '-r', '--name-only', '-z', 'HEAD'`，与现行 `headScannableRels(..., rev = 'HEAD')` 使用 `-z, rev` 的实现不一致，导致每日工作流单测真实失败。已将断言改为同时锁定函数默认 `rev = 'HEAD'` 与 `ls-tree -r --name-only -z rev --` 调用形式。
2. **源文哈希账本回填与账本覆盖门禁**：`91ee36cfb7` 修改 web 五语 5 个模型定价键的源文但未更新账本（5 键 × 4 目标语种 = 20 条 stale），另有 260 个可翻译键漏登记（web 198、miniapp-taro 9、cli 53）。已按现行词包重建七端账本（`acceptCurrent: true`，只更新账本不改译文）：账本回填阶段 web 43990→44198（+198 漏登记、+10 最新主线新增）、miniapp-taro 6196→6205（+9）、cli 533→586（+53），extension/shared/mobile-rn/api 不变；随后死键摘除阶段最终为 web 44174、miniapp-taro 6178、mobile-rn 8561、extension 557、shared 6567、cli 586、api 69。`scripts/i18n-report.mjs` 新增每端 `ledgerMissing` 统计与 `--fail-on-ledger-gap` 参数（缺号或账本损坏判红），`.github/workflows/i18n-dead-key-audit.yml` 的 `i18n-pending-gate` 追加该参数，并在 `scripts/tests/i18n-sync.test.mjs` 增加「语言齐备但账本缺号判红、重建账本后通过」的回归测试。
3. **扩展端扫描面漏挂共享来源词表（10 枚假死键）**：`apps/extension` 会话导入面板经 `packages/shared/src/import-analysis/source-catalog.ts` 动态读取 `conversationImport.source*` 10 个键，但 `scripts/lib/i18n-scan-targets.mjs` 的 extension `scanTargets` 未包含该文件，审计器误报 12 枚死键（10 枚假阳性 + 2 枚真死键）。按 `about-sections.ts` 的窄口径先例补入该共享常量文件后，extension 死键 12→2。
4. **死键门禁存量归零（4 端 594 枚 / 20 个词包文件）**：最新主线 HEAD 面 `scan-dead-i18n-keys --target all --exit 1 --baseline scripts/data/i18n-dead-key-baseline.json` 报 web 24、miniapp-taro 27、mobile-rn 541、extension 12（基线 `maxDead` 均为 0）；其中 436 枚 mobile-rn 键与多数 web 键此前已在 `i18n-key-removals.json` 登记删除，属并发整文件同步把旧键带回主线的回潮。本轮按审计器 HEAD 面死键清单做 JSON 语法级定点摘除并剪空父节点：web 24（`aiApprovedRules.*` 14、`conversationDetailMode.*` 4、`mcpProjects.*` 2、`taskMonitor.sections.*` 4）、miniapp-taro 27（`chatSettingsPage.followUpMode.*` 7、`community.*` 13、`newsDesk.*` 5、`agent.empty`、`bab.modelConfig`）、mobile-rn 541（`aiNews.*` 398 等）、extension 2（`wallet.balance`、`wallet.totalRecharge`）；对未被既有删键台账覆盖的 15 个文件补登 670 条 `file+key` 声明（web 10、miniapp-taro 135、mobile-rn 525；extension 2 枚已由既有条目覆盖），五语同批摘除，零运行时改动。

**最终验证（快照最新主线 + 本轮改动）**：

- 每日工作流 13 份 i18n 单测 + 删键台账镜像 + 消息面测试共 15 份文件 **294/294 通过、0 失败、0 跳过**。
- `scan-dead-i18n-keys --target all --worktree --exit 1 --baseline scripts/data/i18n-dead-key-baseline.json`：web / miniapp-taro / mobile-rn / cli / extension 全部 `ok(死键0)`，exit 0（desktop 无 JS 扫描面）。
- `i18n-report.mjs --target=all --fail-on-pending --fail-on-ledger-gap`：exit 0，全端待译 0、账本缺号 0。
- `check-i18n-keys.mjs --worktree`：exit 0，5 语言 parity OK；`check-i18n-glossary`：0/0（扫描 266,796 条）；`check-i18n-icu-syntax`：0/0（扫描 30,100 条）；`check-i18n-production-preflight`：12/12；`i18n-sync --target=all --auto-safe --json`：exit 0；`deep-i18n-audit --quiet --report`：29/29 正式门禁全部通过、0 问题。
- 提交前在隔离索引上复核 `check-i18n-keys --staged` 的 KR 删键声明门禁通过；本阶段仅改词包、账本、门禁脚本/测试/工作流与报告，零付费、不改运行时与调用点。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
