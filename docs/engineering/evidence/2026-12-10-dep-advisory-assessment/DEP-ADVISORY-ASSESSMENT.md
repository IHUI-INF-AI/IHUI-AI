<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 依赖安全通告取证评估清单（2026-12-10）

> 本轮边界：**只做取证与评估，不改任何源码、不改 `package.json` / 锁文件、不跑 `pnpm install/update`**。
> 所有版本、引用链、补丁可得性均为 2026-12-10 当次现读；登记口径对齐既有守门政策（`scripts/data/dep-audit-policy.json`）与巡检器物（`scripts/dep-advisory-radar.mjs`）。

## 1. 取证口径与基准

| 项 | 取值 |
| --- | --- |
| 取证时间 | 2026-12-10（Asia/Shanghai） |
| 仓库根 | `C:\IHUI-AI`（`git rev-parse HEAD` 当次另读，报告不写死短 sha） |
| 包管理器 | pnpm 11.18.0，workspace（`apps/*` + `packages/*`），isolated linker |
| 通告数据源 | `pnpm audit --registry=https://registry.npmjs.org`（本机默认 registry 指向 npmmirror，其无 audit 端点，故审计直连 npmjs.org，只读） |
| 元数据源 | `https://registry.npmjs.org/<pkg>` / `<pkg>/<version>`（版本列表、宿主 dependencies 范围、engines） |
| 巡检器物复跑 | `node scripts/dep-advisory-radar.mjs --json --dry-run --registry=https://registry.npmjs.org`（结果落 `radar-dryrun.json`） |

**政策依据（为什么这些 dev 链通告不阻断生产）**
- 守门 260（`scripts/check-prod-dep-advisories.mjs`）只拦**生产可达**的 critical/high；构建链（devOnly）存量只报数、不拦提交（§12e 恒红门禁令）。
- 豁免（waiver）三要素：module / reason / expiresAt，必须先证明漏洞 API 运行时不可达。既有豁免：image-size、zod、ws（见 policy 文件）。
- 巡检 radar 只认**可修**通告（补丁版本非空且不是 `<0.0.0`）；同模块多条合并取最高严重级；按日配额（默认 3）出候选票；器物本身不代跑依赖树升级。

## 2. 全量通告现读（npmjs.org）

| 严重级 | 通告数（advisory 条） |
| --- | --- |
| critical | 27 |
| high | 57 |
| moderate | 49 |
| low | 11 |
| 合计 | 144 |

- 命中条目（finding）合计 180 条：**dev 链 141 条、生产链 39 条**。
- radar 候选（可修）49 个，日配额出 3 票：storybook（critical，`>=10.6.2`）、tinypool（critical，`>=2.1.1`）、@babel/traverse（critical，`>=7.23.2`）。
- 生产链 39 条命中的包（含既有政策已留痕/刻意不抬项，不在本清单 7 行台账范围内）：
  `@opentelemetry/instrumentation-http@0.221.0`、`css-what@6.2.2`、`esbuild@0.21.5`、`fast-xml-parser@5.11.0`、`glob@10.5.0/13.0.6/6.0.4/7.2.0/7.2.3`、`image-size@1.2.1`（metro 钉版豁免）、`katex@0.16.47`（刻意不抬）、`minimatch@10.2.6/9.0.9`、`node-forge@1.4.2`、`protobufjs@7.6.5`、`terser@5.50.0`、`unzipper@0.10.14`、`webpack@5.91.0`（钉版兼容）、`websocket-driver@0.8.2`、`ws@7.5.13/8.21.3`、`zod@3.25.76`（@expo/cli 构建期豁免）。

> 本清单台账 7 行对应的 4 个依赖，**命中条目全部 `dev=true`（开发期/构建期链），不在生产运行时链路**。

## 3. 台账 7 行 dep-advisory 逐项取证

台账 4 个依赖、7 行登记（vm2 重复 3 份、decompress 重复 2 份）。

### 3.1 vm2（台账号 G-71 / G-26 / G-29，重复登记 3 份）

| 取证项 | 结果 |
| --- | --- |
| 锁内版本 | 3.11.6 |
| 完整引用链 | `apps/miniapp-taro > @tarojs/webpack5-runner@4.2.1 > vm2` |
| 宿主声明范围 | `@tarojs/webpack5-runner@4.2.1` dependencies.vm2 = `^3.9.19`（范围覆盖 3.x 全线，不限制到 3.11） |
| 注册表最新版 | 3.12.2（engines node >=6.0） |
| 可得补丁版 | 3.11.7、3.11.8、3.12.0、3.12.1、3.12.2 均已发布；台账记的 `>=3.11.7` 已被后续通告超越（部分新通告补丁线要 `>=3.11.8` / `>=3.12.1` / `>=3.12.2`） |
| 通告概况 | 30 条（critical 19 / high 5 / moderate 6），多条 critical（沙箱逃逸 / 宿主 RCE / 凭据与 TLS 泄露 / 文件系统越权）；CWE 含 693/913/269/284/668/863 等 |
| 破坏性变更 | 3.11→3.12 为 minor；vm2 沙箱 API 面若被 Taro runner 内部使用，跨 minor 需 Taro 侧构建验证，不能仅凭范围允许就判定兼容 |
| 生产暴露 | 无。宿主是 Taro webpack5 构建期运行器，只在打包小程序时跑；miniapp-taro 端已按决策弃用维护 |
| 风险分级 | **中**：补丁可得，但升级需跑 miniapp-taro 构建回归；端已弃用，优先级低 |
| 处置建议 | ① 台账目标版本应由 `>=3.11.7` 更正为 `3.12.2`；② 不在本轮强升；待 miniapp-taro 工具链升级或独立验证 Taro runner 兼容 vm2 3.12.2 后，再经 override 收敛；③ 重复 3 份折叠为 1 行 |

### 3.2 decompress（台账号 G-55 / G-44，重复登记 2 份）

| 取证项 | 结果 |
| --- | --- |
| 锁内版本 | 4.2.1 |
| 完整引用链 | `apps/miniapp-taro > @tarojs/cli > download-git-repo > download@7.1.0 > decompress`；`apps/miniapp-taro > miniprogram-ci > download@8.0.0 > decompress` |
| 宿主声明范围 | `download@7.1.0` deps.decompress = `^4.2.0`；`download@8.0.0` deps.decompress = `^4.2.1` |
| 注册表最新版 | **4.2.1（即漏洞版，4.2.2 尚未发布）**；注册表共 41 版，尾部最高 `4.2.1` |
| 可得补丁版 | **无**。台账记的 `>=4.2.2` 在 npm registry 不存在，写 override 只会让 install 直接失败（与既有 deepmerge 未发补丁同型） |
| 通告概况 | 4 条：critical 路径穿越 / 符号链接链越权 / 硬链接越权创建，moderate Zip Slip 任意文件写；CWE 22/59/732/29 |
| 破坏性变更 | 不适用（无可升版本） |
| 生产暴露 | 无。宿主是 CLI 下载模板/包的构建期工具链 |
| 风险分级 | **不可修（上游未发补丁）** |
| 处置建议 | 登记为「等上游发布 4.2.2+」，不写 override；定期复跑 radar 观察补丁是否发布；重复 2 份折叠为 1 行 |

### 3.3 form-data（台账号 G-45）

| 取证项 | 结果 |
| --- | --- |
| 锁内版本 | 漏洞版 2.3.3（另一条现代链用安全版 4.0.6：axios@1.19.0、jsdom@24.1.3 等） |
| 完整引用链 | `apps/miniapp-taro > miniprogram-ci > cos-nodejs-sdk-v5 > request@2.88.2 > form-data@2.3.3`；`apps/miniapp-taro > miniprogram-ci > request@2.88.2 > form-data@2.3.3` |
| 宿主声明范围 | `request@2.88.2` deps.form-data = `~2.3.2`（仅允许 2.3.x 补丁，**不允许升到 2.5.x / 4.x**） |
| 注册表版本 | 2.x 线最新 2.5.7；4.x 线最新 4.0.7；漏洞版 2.3.3 被宿主 `~2.3.2` 锁死 |
| 可得补丁版 | 单靠 override **不可得**：抬到 2.5.7 或 4.0.7 都违反 request 的 `~2.3.2` 范围；request@2.88.2 本身已停止维护，不会放宽范围 |
| 通告概况 | 2 条：critical 边界随机数不安全（CWE-330）；high multipart 字段名/文件名 CRLF 注入（CWE-93，补丁线 `>=2.5.6`，高于台账记的 `>=2.5.4`） |
| 破坏性变更 | 2.3.3→4.0.7 跨 major；要解只能换掉弃维的 request 宿主链（miniprogram-ci / cos-nodejs-sdk-v5 升级或替换），属大改 |
| 生产暴露 | 无。宿主是小程序 CI 构建期上传/请求链 |
| 风险分级 | **不可经 override 修复** |
| 处置建议 | 不单独立项强升；随 miniprogram-ci / cos-nodejs-sdk-v5 宿主链升级或替换时一并解决；台账补丁线应从 `>=2.5.4` 更正为「CRLF 那条需 `>=2.5.6`，但当前被 request 范围锁死」 |

### 3.4 storybook（台账号 G-46）

| 取证项 | 结果 |
| --- | --- |
| 锁内版本 | 10.5.8 |
| 直接声明 | `apps/web/package.json` devDependencies：`storybook: ^10.5.5`、`@storybook/nextjs: ^10.5.5`、`@storybook/react: ^10.5.5` |
| 完整引用链 | `apps/web > @storybook/nextjs@10.5.8 > @storybook/builder-webpack5 / @storybook/preset-react-webpack / @storybook/react > storybook@10.5.8`（另 web 根直接依赖 storybook） |
| 宿主声明范围 | `@storybook/nextjs@10.5.8` peerDependencies.storybook = `^10.5.5`（允许 10.6.x） |
| 注册表版本 | 10.x 线最新 **10.6.10**（peer 范围内，可升）；新 major 11.0.3（跨大版本，peer 不允许，需整族一起升） |
| 可得补丁版 | 10.6.10 可得、低风险；台账记的 `>=10.6.2` 已被 10.6.10 覆盖 |
| 通告概况 | 2 条：critical 预览页缺来源校验致恶意网站注入代码；high 本地网络 dev server 代码注入；CWE 22/94/96/346/441/749/862/1021/306/1188 |
| 破坏性变更 | 10 线内 10.5.8→10.6.10 为补丁/minor，同 monorepo 内部对齐，兼容面小；11.x 为大版本升级，配置与 API 均有迁移成本 |
| 生产暴露 | **无**。storybook 仅本地文档站（`storybook dev -p 6006`），在 devDependencies，不进 Next 生产构建包 |
| 风险分级 | **低（唯一可低风险立刻处置项）** |
| 处置建议 | 工作区干净后，在 web devDependencies 内把锁内 10.5.8 线收敛到 10.6.10，跑一次 `storybook dev` 冒烟确认文档站可起；11.x 升级另立项评估，不与本轮捆绑 |

## 4. 台账重复登记归并建议

| 依赖 | 重复行 | 建议 |
| --- | --- | --- |
| vm2 | G-71、G-26、G-29（3 份，同模块同通告族） | 折叠为 1 行，目标版本更正 3.12.2，状态标「构建期链、待 Taro 工具链升级验证」 |
| decompress | G-55、G-44（2 份） | 折叠为 1 行，状态标「上游未发补丁，等待中」 |
| form-data | G-45（1 份） | 保留，备注被 request `~2.3.2` 锁死 |
| storybook | G-46（1 份） | 保留，优先级最高 |

> 折叠动作属台账写档，需在工作区干净、经 `scripts/plan-tasks-merge.mjs` 或人工对齐后落盘；本轮未改 `PROJECT_PLAN.md`。

## 5. O76 总管巨组件拆分 —— 现状核实

台账 O76 备注：仅剩 `MasterChatPanel`、`MasterCockpit` 两个组件在别席工作区改着，待其提交后接手。当次现读（取证后复核）：

| 组件 | HEAD 行数 | 工作区行数 | 工作区状态 | 判定 |
| --- | --- | --- | --- | --- |
| `apps/web/src/components/master/MasterChatPanel.tsx` | 227 | 227 | 无改动（已落袋） | 拆分已进本地提交，无未提交差异 |
| `apps/web/src/components/master/MasterCockpit.tsx` | 123 | 123 | `M`（未提交） | 仅 1 行样式令牌替换（`text-[11px]` → `text-caption`），别席在改、未落袋，**阻塞接手** |

结论：`MasterChatPanel` 已落袋；`MasterCockpit` 仍有 1 行未提交的样式收尾改动，阻塞状态不变，需等别席落袋后再接手；当前工作区改动不可代提交、不可代摘认领。本地另有两条 O76 拆分提交（`11ec340fc`、`da85428b`）尚未推到双远端，待远端对齐后一并核对。

## 6. 处置优先级与后续可执行步骤（工作区干净后）

按风险从低到高，均需在工作区无他人半成品、可跑完整 install/构建回归时执行：

1. **storybook（先做）**：web devDependencies 锁内 10.5.8 → 10.6.10（声明区间 `^10.5.5` 覆盖）；`pnpm install` 后启动 storybook 冒烟；确认生产构建不含 storybook 引用。11.x 另立项。
2. **vm2（次位，低优先）**：待 miniapp-taro 工具链窗口，或单独验证 `@tarojs/webpack5-runner@4.2.1` 兼容 vm2 3.12.2 后，经 override 收敛；必须跑 miniapp-taro 构建回归。
3. **decompress（等待）**：不写 override；定期复跑 radar，上游发 4.2.2+ 后再评估。
4. **form-data（随宿主链解决）**：不单列强升；等 miniprogram-ci / cos-nodejs-sdk-v5 升级或替换弃维 request 链时一并处理。
5. **台账整理**：vm2 三份、decompress 两份折叠；更正 vm2 / form-data / storybook 的补丁版本口径。

## 7. 取证证据文件清单

| 文件 | 内容 |
| --- | --- |
| `audit-npmjs-raw.json` | `pnpm audit --registry=https://registry.npmjs.org --json` 原始输出（144 通告全量、findings 路径与 dev 标记） |
| `radar-dryrun.json` | `dep-advisory-radar.mjs --json --dry-run` 现读结果（严重级计数、候选票与指纹） |
| 本文件 | 逐项引用链、宿主范围、注册表版本、补丁可得性与风险分级结论 |

**未决/不在本轮范围**：生产链 39 条命中包的逐项处置（属既有审计与 override 口径，另线跟踪）；storybook 11.x 大版本升级；miniapp-taro 端工具链整体升级。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
