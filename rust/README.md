<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# rust/ · IHUI Rust 内核工作区

重活下沉到 Rust，界面与业务仍留在 TS/Python。当前成员：

| crate                       | 职责                                                                                  | 平台    |
| --------------------------- | ------------------------------------------------------------------------------------- | ------- |
| `crates/ihui-sandbox`       | 进程沙箱内核（Job Object 限额 / 超时回收 / 输出捕获 / 受限令牌 / Low IL 写面）        | Windows |
| `crates/ihui-sandbox-linux` | Linux 后端（Landlock 文件 ACL + rlimit + 进程组回收），二进制名 `ihui-sandboxd-linux` | Linux   |
| `crates/ihui-docparse`      | 文档解析 worker（xlsx/docx/pdf → JSON），二进制名 `ihui-docparse`                       | 全平台  |
| `crates/ihui-hash`          | 大文件摘要：单遍流式 SHA-256 + MD5，二进制名 `ihui-hash`                               | 全平台  |
| `crates/ihui-index`         | 工作区全文索引：tantivy 增量索引 + 中文 ngram 检索，二进制名 `ihui-index`              | 全平台  |
| `crates/ihui-diff`          | 行级差异 LCS + 相似度：与 Node `computeTextDiff` 同口径，二进制名 `ihui-diff`          | 全平台  |
| `crates/ihui-sse`           | SSE 边车：固定上游流代理 + 心跳 + 背压 + 并发上限，二进制名 `ihui-sse`                  | 全平台  |

## 构建与测试（Windows 本机）

```powershell
$env:RUSTUP_HOME='D:\DevEnv\rustup'
$msvc='C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Tools\MSVC\14.44.35207'
$sdk='C:\Program Files (x86)\Windows Kits\10'
$env:Path="$msvc\bin\Hostx64\x64;$sdk\bin\10.0.26100.0\x64;$env:Path"
$env:LIB="$msvc\lib\x64;$sdk\Lib\10.0.26100.0\ucrt\x64;$sdk\Lib\10.0.26100.0\um\x64"
cd D:\IHUI-AI\rust
rustup run stable cargo test --workspace -- --test-threads=1
```

测试必须串行：本机文件系统过滤驱动在并发建进程时抖动大，会把环境噪声误判成内核缺陷。

Linux 侧：

```bash
cd rust && cargo test -p ihui-sandbox-linux -- --test-threads=1
```

## JSON 契约（`ihui-sandboxd run <spec.json>`）

输入字段：

- `command`（必填，字符串数组）
- `cwd`、`timeout_ms`（0=不设超时）、`output_limit_bytes`
- `memory_limit_bytes`、`job_memory_limit_bytes`、`active_process_limit`、`cpu_time_limit_ms`
- `restrict_token`（默认 false）：用 `CreateRestrictedToken(DISABLE_MAX_PRIVILEGE)` 降权，
  子进程只保留 `SeChangeNotifyPrivilege` 等最小特权；建进程失败一律报错，不回退全权。
- `lua_token`（默认 false，需 `restrict_token=true`）：再叠 `LUA_TOKEN` 降到标准用户。
  **本机实测 LUA 会让子进程 `0xC0000142`（STATUS_DLL_INIT_FAILED）起不来**，故默认关闭，
  只在已验证的宿主上显式开启。
- `low_integrity`（默认 false，需 `restrict_token=true`，与 `lua_token` 互斥）：把子进程
  令牌降到 Low 完整性（S-1-16-4096）。未打 Low 标签的对象一律禁写；读不受限。
- `writable_paths` / `denied_paths`（绝对路径、必须存在，只在 `low_integrity=true` 时生效）：
  可写目录运行期打 Low 强制标签（OI/CI 继承），结束降回 Medium；与拒绝路径存在包含关系
  直接判非法，不做沉默取舍。
- `env_whitelist`（变量名数组）：非空时子进程不继承父环境，只注入名单内且父进程确实持有的
  变量（变量名大小写不敏感，环境块上限 32767 字符）；空 = 保持继承语义。

输出：`exit_code / timed_out / stdout / stderr / stdout_truncated / stderr_truncated /
elapsed_ms / peak_process_memory_bytes / active_process_limit / backend`。
`backend` 形如 `windows_job`、`windows_job+restricted_token`、
`windows_job+restricted_token+low_il+path_acl`，用于审计与降级归因。

## 文档解析（`ihui-docparse`）

```bash
cargo run -p ihui-docparse -- <file> [--max-cells N] [--max-text-chars N]
```

- 支持 `.xlsx/.xlsm/.xls`（calamine）、`.docx`（解 OOXML 抽 `w:t`）、`.pdf`（pdf-extract 按页抽文字层）。
- stdout 只输出单行 JSON，错误走 stderr + 退出码 2：
  - xlsx：`{"kind":"xlsx","sheets":[{"name","rows":[["值",42]]}],"truncated":false,"cells":2}`
  - docx：`{"kind":"docx","text":"第一段\n","truncated":false}`
  - pdf：`{"kind":"pdf","pages":["..."],"text":"...","truncated":false}`
- 默认上限：`--max-cells 200000`、`--max-text-chars 8000000`，超限截断并置 `truncated=true`。
- Node 旁路：`apps/api/src/services/docparse-bridge.ts`，环境变量
  `IHUI_DOCPARSER_BIN`（二进制绝对路径）+ `IHUI_DOCPARSER_MODE=off|shadow|on`（默认 off）。
  `shadow` 双跑只记差异并返回基线；`on` 以 Rust 为准、失败回落基线。
- 测试：`cargo test -p ihui-docparse -- --test-threads=1`（9 项，测试内程序化生成最小 OOXML/PDF 夹具）。
- 内存：40,000 行 × 8 列 xlsx 实测峰值 60.0MB，Node exceljs 基线 264.8MB（22.7%）。

## 大文件摘要（`ihui-hash`）

```bash
cargo run -p ihui-hash -- <file> [--chunk-kb N]
```

- 单遍流式读取，同时算 SHA-256 与 MD5，内存恒定；stdout 单行 JSON
  `{"sha256":"…","md5":"…","bytes":N}`，错误 stderr + 退出码 2。
- Node 旁路：`apps/api/src/services/hash-bridge.ts`，`IHUI_HASH_BIN` 指定二进制、
  `IHUI_HASH_MODE=off|shadow|on` 默认 off；影子双跑只记差异、返回 Node 基线；
  `upload-integrity.ts::hashFile` 与 `diff-service.ts::compareBinaryFiles` 共用
  `sha256File`：on 模式以 Rust 为准，失败或 off 时回落流式 Node crypto，
  不再用 `readFileSync` 把二进制整份读进内存。
- 256MB 文件实测：Rust 约 0.62–0.63s，Node crypto 约 1.11–1.18s（约 1.8×）。
- 测试：`cargo test -p ihui-hash -- --test-threads=1`（4 单元 + 3 CLI 契约）。

## 行级差异（`ihui-diff`）

```bash
cargo run -p ihui-diff -- <from-file> <to-file> [--max-cells N]
```

- 与 `apps/api/src/services/diff-service.ts` 的 `computeTextDiff` 逐字对齐：切行只认 `\n`、
  每行去掉一个行尾 `\r`、保留末尾空行；回溯平局优先删除；`lineNumber` 从 0 起，
  equal/add 自增、delete 不自增。
- stdout 单行 JSON：
  `{"additions":N,"deletions":N,"similarity":0.95,"changesList":[{"lineNumber":N,"content":"…","diffType":"add|delete"}]}`；
  错误 stderr + 退出码 2。`changesList` 只回前 100 条非 equal 行，计数仍是全量。
- `similarity` = LCS 命中行数 / 较大行数；两侧都空为 1，单侧空为 0。旧版路由在
  `compareFiles` 之后还要再跑一次 `getSimilarity`，现在一次 LCS 同时产出差异与相似度；
  该重复实现已从 `diff-service.ts` 删除，避免未来口径漂移，也不再二次阻塞事件循环。
- 预算与 Node 一致：单侧 5000 行、LCS 4,000,000 单元格；超限显式拒绝。
- Node 旁路：`apps/api/src/services/diff-bridge.ts`，`IHUI_DIFF_BIN` 指定二进制、
  `IHUI_DIFF_MODE=off|shadow|on` 默认 off；`compareTextFiles` 在 on 模式以 Rust 为准，
  失败自动回落；shadow 只比对计数、相似度与前 100 条 changesList，不把正文写日志。
- 2,000 行（100 增/100 删）实测：Node 原来两次 LCS（差异 + 相似度）平均 293.3ms；
  Rust CLI（含进程启动）46.8ms，三项结果逐字一致（约 6.3×，并把事件循环让出去）。
- 测试：`cargo test -p ihui-diff -- --test-threads=1`（7 单元 + 3 CLI 契约）。

## 工作区全文索引（`ihui-index`）

```bash
cargo run -p ihui-index -- index <root> --index <dir> [--max-file-mb N] [--max-docs N]
cargo run -p ihui-index -- search <index-dir> <query> [--limit N]
cargo run -p ihui-index -- stats <index-dir>
```

- tantivy 索引；中文用 1–3 元 ngram（默认空白分词对中文不可检索），代码/文档/配置文本
  才进索引，二进制、`.env`、密钥文件不碰；`node_modules/.git/target` 等目录整棵跳过。
- 增量口径 `mtime_ms + size`：未变文件不重读；新增/修改/删除分别按 path 字段精确增删，
  不会产生重复文档。单文件默认 2MiB、文档默认 20 万条上限，超限计数并置 `truncated`。
- 桌面接线：`git_channel_ipc.rs` 的 `workspace_fulltext_index` /
  `workspace_fulltext_search`，索引目录落 `%LOCALAPPDATA%\IHUI-AI\workspace-index\<根哈希>`；
  Tauri 三处（`invoke_handler`、`build.rs` 命令表、`capabilities/default.json`）已同步。
  前端出口 `apps/web/src/lib/tauri-bridge.ts` 的 `workspaceFulltextIndex/Search`。
- 宿主 Git 面板已装车：`host-git-section.tsx` 提供「建全文索引」与全文搜索框；建库回包按
  facts/undetermined/command_failed 三态分别显示篇数、原因或失败；检索结果逐条显示路径与
  preview，索引重建后旧命中自动作废；五语言文案已补齐，组件用例 17 项。
- 10 万文件实测：首次建库 62.1s、索引体积 16.5MB；二次增量 1.0s（100,000 unchanged）；
  检索 0.06s、返回 20 条。测试：`cargo test -p ihui-index -- --test-threads=1`
  （4 单元 + 2 CLI 契约）。

## SSE 边车（`ihui-sse`）

```bash
$env:IHUI_SSE_UPSTREAM='http://127.0.0.1:3000/api/ai/chat/stream'
$env:IHUI_SSE_TOKEN='<token>'
cargo run -p ihui-sse
```

- 环境：`IHUI_SSE_BIND`（默认 `127.0.0.1:8799`）、`IHUI_SSE_UPSTREAM`（必填、固定地址，
  不做任意 URL 代理以杜绝 SSRF）、`IHUI_SSE_TOKEN`（非回环监听必填）、
  `IHUI_SSE_MAX_CONNECTIONS`（默认 128）、`IHUI_SSE_HEARTBEAT_SECS`（默认 15）。
- 路由：`GET /healthz` 公开；`/v1/chat/stream` 需 `Authorization: Bearer <token>`。
  并发满直接 503，不无界排队；SSE 响应带心跳注释帧，上游结束即结束，不会把连接挂死。
- 只做传输层，不改 `apps/api/src/routes/ai-chat-stream.ts` 内的会话/计费/重放逻辑；
  可用独立进程选择性接入，出问题整进程摘掉。
- 测试：`cargo test -p ihui-sse -- --test-threads=1`（6 项，含 mock 上游端到端流式、
  鉴权、健康检查）。

## 全量 Rust 化的边界（结论）

**适合下沉到 Rust 的**：进程沙箱、文档解析、批量文件扫描/哈希、全文索引、行级差异、
SSE 传输层、无业务状态的 CLI/边车。这些地方要么是 CPU/IO 重活，要么是纯传输，
Rust 的收益可量化。

**不适合整段改写的**：Next/React 界面与交互、Fastify 路由里的鉴权/计费/会话/重放、
Python 智能体编排与模型调用、Tauri 窗口与少量 IPC。它们的成本主要在协议、生态和人的
操作路径，换语言只会重建一遍契约，吞吐收益接近零。

**P3 网关/PyO3 的现场证据（2026-12-09）**：生产 AI 服务 python 进程运行约 5 小时累计
CPU 492s（约 2.7% 单核），生产 API 路由 node 进程累计 43s/48s（各约 0.24% 单核）；
两者都不是 CPU 瓶颈。`deploy/win/ihui-api-router.mjs` 还承载 WAF、限流、蓝绿切换、
WebSocket 升级与证据账本，等价重写风险远高于收益。因此 P3 只保留评估结论，
**不替换生产路由、不引入 PyO3 扩展**；只有将来 profiling 出现明确 CPU 热点时才重启。

## 剩余候选收口（2026-12-09）

| 候选 | 结论 | 依据 |
| --- | --- | --- |
| `diff-service` 行级差异 + 相似度 | 已下沉 | LCS 是同步 CPU 活；2,000 行原路由两次 LCS 约 293ms，Rust 47ms 且不占事件循环 |
| `diff-service` 二进制比较 | 已下沉 | 原实现 `readFileSync` 整份读入再哈希，大文件阻塞事件循环；现复用 `sha256File`，on 走 `ihui-hash`、off 走流式 Node crypto |
| 工作区全文索引界面 | 已装车 | 命令与 bridge 早已存在，缺的是用户可达入口；已补按钮/搜索/三态/五语言/17 项组件用例 |
| ExcelJS 导入/导出 | 不迁 | 要保留合并单元格、公式对象、富文本、样式、列宽、公式缓存的等价语义，docparse 只覆盖读文本/矩阵，重写面远大于收益 |
| pdfkit / pdf-lib | 不迁 | 中文字体嵌入、分页、表格布局都在 JS 侧；Rust PDF 库不是等价替换，换库会改文档外观 |
| `process-probe.ts` | 不迁 | 全仓只命中自身，没有生产调用点，也就没有热路径可优化 |
| cheerio / RSS / Markdown 解析 | 不迁 | 以网络 IO 或低频任务为主，CPU 占比低；搬进程只增加序列化与故障面 |
| Web 端 WASM 化 diff/CSV/token 估算 | 不迁 | 浏览器侧已有行数/字节预算，未被 profiling 证明是瓶颈；WASM 会放大包体与调试成本 |
| parquet / sql.js / 图片处理 / PPTX 生成 | 不迁 | 已有原生依赖或格式边界过宽；等价重写无法逐字对拍 |

结论：在“有真实调用点、CPU/IO 可测、契约可逐字对拍”三条同时成立的范围里，已经全部落地；
剩下的不是“还没做”，而是等价重写不划算或没有生产消费者。

## 现状与边界

- 已生效：Job 内存/进程数/CPU 限额、超时整组回收、双流输出截断、受限令牌
  （`DISABLE_MAX_PRIVILEGE`，降权后子进程仅剩 `SeChangeNotifyPrivilege`）。
- 已判死：`WRITE_RESTRICTED` 写限制。实测 restricting list 为 logon+Everyone、
  +capability SID、+当前用户 SID、以及空 capability 四种组合，子进程一律
  `0xC0000142`；空 capability 也起不来，说明是该标志本身阻断进程初始化所需的
  注册表/桌面写入，与 SID 拼装无关。因此“capability SID 授 `(OI)(CI)FILE_ALL_ACCESS`
  - `WRITE_RESTRICTED`”的路径 ACL 方案在本机提升态服务上下文不可行，代码已回退，
    不保留半成品。
- 待设计：Windows 写面收敛已改走低完整性标签（Low IL），见下条；AppContainer 暂不采用
  （会切断对用户目录的读，CLI 工具大面积跑不起来）。
- 已生效（Low IL）：令牌降 Low + 可写目录打 Low 强制标签，越界写被 `拒绝访问` 挡住；
  `tests/low_il.rs` 两条用例覆盖"根内可写 / 根外拒写"。
  已知宿主坑：`SetNamedSecurityInfo` / `SetFileSecurity` 对 SACL 一丢返回成功但实际不落盘
  （同参数同权限下 `icacls` 生效），故标签打/还走系统 `icacls.exe`，失败即报错不回退。
- Linux 后端已并入 `crates/ihui-sandbox-linux`：Landlock 文件 ACL + rlimit + 进程组回收，
  9 项测试在云主机（内核 6.6.95 / ABI 3）全绿，端到端越界写被拒；Windows 上可编译、
  执行时明确返回“不支持”。
- Python 侧已接线（影子期）：`apps/ai-service/app/services/os_sandbox_rust.py`，
  开关 `IHUI_OS_SANDBOX_BACKEND=rust|rust_shadow`；影子模式先跑 Python 后端、再跑 Rust
  并逐项比对，只记日志不改生产结果。Linux/Windows 都已接：Windows 走
  `ihui-sandboxd run`（Job Object + 受限令牌 + Low IL，可写根全打标签、环境白名单收敛）。
  本机端到端实测：`backend=windows_job+restricted_token+low_il+path_acl`、根内命令正常、
  父进程密钥被子进程屏蔽、根外写被 `拒绝访问` 且文件未产生。
  读面由策略层 `can_read` 负责；根内局部禁写（denied 落在可写根内）用 Medium 强制标签
  抬升实现，低完整性令牌写不进、宿主不受影响，`backend` 追加 `+deny_label`。
- 影子对拍（Windows）：`apps/ai-service/scripts/rust_shadow_parity.py` 用专用探针
  `rust/crates/ihui-sandbox/examples/parity_probe.rs`（echo/stderr/exit/env/cwd/
  根内写/根外写/根内禁写/sleep/中文输出）逐条比较 Python WinJob 与 Rust 后端，避免 PowerShell
  的语言模式、编码与启动抖动污染结论。本机 97/97 全字段一致（exit/stdout/stderr/
  timed_out/根外写/根内禁写全拒），单次约 76 秒；两个失败点已修：根外写改由环境变量传路径
  （Python 命令路径校验会先挡绝对路径参数）、Python 超时退出码由 1 统一为 124。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
