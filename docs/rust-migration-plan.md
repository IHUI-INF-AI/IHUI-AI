<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-AI Rust 化落点与执行计划

> 口径：2026-12-09 对 `D:\IHUI-AI` 当前工作树实测（`git grep` 去重后计数），不是估算。
> 原则：只把 **CPU/内存密集、OS 边界、可独立进程化** 的部分下沉到 Rust；
> UI、业务编排、AI 生态继续留在 TypeScript / Python。

## 一、结论先行

不能全量 Rust 化。当前仓库 TS/TSX 15,120 个文件、Python 3,229 个、Rust 120 个，
三端 UI（Web/RN/小程序）与 AI 编排（LangGraph/LiteLLM/Playwright）没有 Rust 等价栈，
整体迁移是 10 人年量级且要重建数千条门禁。可行路径是“内核 Rust 化 + 边界进程化”。

已落地：进程沙箱 P0（Windows Job Object/受限令牌/Low IL/根内禁写，Linux Landlock），
Windows 影子对拍 97/97 全字段一致。

## 二、实测落点清单

| 落点 | 现状（实测） | Rust 方案 | 收益 | 风险 | 阶段 |
|---|---|---|---|---|---|
| 进程/OS 沙箱 | `os_sandbox.py` 1,999 行 + 3 后端 | Job Object / Landlock / seatbelt | 安全边界、跨语言复用 | 已解决 | P0 ✅ |
| 文档解析 | exceljs 52 处/16 文件、mammoth 25 处/9 文件、pdf-lib 8 处/4 文件；`document-parser.ts` 439 行、`workbook-service.ts` 1,175 行 | `calamine` + OOXML + `pdf-extract` 独立 CLI | 内存可控、无 Node GC 峰值、可并行 | 公式/样式/合并单元格语义差异 | P1-A |
| 桌面本地索引 | Tauri 177 个命令/22 文件，当前无统一全文索引 | `tantivy` 索引 sidecar | 搜索延迟、离线可用 | 索引落盘/升级迁移 | P1-B |
| 哈希/大文件校验 | `createHash` 961 处/437 文件（Node crypto 已是 C++） | `blake3`/`sha2` napi-rs | 只对批量/大文件有意义 | 原生模块分发、收益需实测 | P1-C |
| SSE 流式边车 | `ai-chat-stream.ts` 3,538 行 | Axum 边车承接背压/心跳 | 连接数、尾延迟 | 与 Python 事件模型耦合 | P2 |
| API 网关 | `apps/api` 路由层 | Axum 逐步接管 | 吞吐 | 鉴权/中间件/契约重建 | P3 |
| Python 热点 | 需先 profiling | PyO3 扩展 | 单点加速 | GIL/部署复杂度 | P3 |
| 三端 UI | TSX 5,337 + TS 9,783 | 不迁移 | — | 换栈=废跨端一致性 | 不做 |
| AI 编排 | LangGraph/LiteLLM/Playwright | 不迁移 | — | Rust 无对等生态 | 不做 |
| DB/ORM/队列 | Drizzle/Zod/BullMQ | 不迁移 | — | 生态绑定深 | 不做 |

## 三、分阶段任务与验收

### P0 进程沙箱（已完成）

- Windows：Job Object 限额、超时整组回收、受限令牌、Low IL 可写根、根内 `denied` 用 Medium 标签禁写。
- Linux：Landlock 文件 ACL、rlimit、进程组回收、deny 冲突 fail-closed。
- Python 影子接线：`IHUI_OS_SANDBOX_BACKEND=rust|rust_shadow`，影子只记日志不改生产结果。
- 验收：Rust 25 项、Python 75 项、Windows 对拍 97/97；已推送 `origin/main`（合并提交 `9e62933f9a`）。

### P1-A 文档解析 worker（xlsx/docx/pdf 已落地，夹具待补）

1. 新建 `rust/crates/ihui-docparse`：JSON 契约固定为
   `{"kind":"xlsx|docx|pdf","sheets":[{"name","rows"}],"text","pages"}`。
2. xlsx：`calamine` 读取全部 sheet，单元格转字符串，超过 `--max-cells` 截断并标记。
3. docx：解 zip 读 `word/document.xml`，按 `w:p` 分段抽取 `w:t` 文本。
4. pdf：`pdf-extract` 按页抽文本（独立提交，避免拖累前两项）。
5. CLI：`ihui-docparse <file> [--max-cells N] [--max-text-chars N]`，stdout 只出 JSON，
   错误走 stderr + 退出码 2。
6. Node 适配：`document-parser.ts` 增加 `IHUI_DOCPARSER_BIN` 旁路，未设置时完全走原实现；
   影子模式逐文件比对文本，差异只告警。
7. 验收：xlsx 20 份、docx 20 份、pdf 10 份夹具逐字段一致；单文件峰值 RSS 不超过 Node 基线的 70%；
   旁路开关默认关闭。

落地状态（2026-12-09）：

- 1-6 已完成：crate `rust/crates/ihui-docparse`、CLI、Node 旁路
  `apps/api/src/services/docparse-bridge.ts` 均已落盘；9 项 Rust 测试覆盖 xlsx 单元格/截断、
  docx 分段、pdf 分页/截断、未知后缀报错、CLI 退出码与 stdout 洁净。
- Node 旁路模式 `IHUI_DOCPARSER_MODE=off|shadow|on`，默认 off；`shadow` 双跑只记差异并返回基线，
  `on` 以 Rust 为准、失败回落；4 项 vitest 覆盖开关与回落；实测 `on` 模式经 Node 调用
  Rust 解析真实 exceljs 产出，结果 `"标题\t42\n第二行\t3.5"`。
- 内存实测：40,000 行 × 8 列 xlsx（320,000 单元格），Node exceljs 峰值 264.8MB，
  Rust worker 峰值 60.0MB，为基线的 22.7%，满足 ≤70% 门槛。
- 待办：20/20/10 份真实夹具与 docx/pdf 的 RSS 基线测量；真实夹具需从生产样本脱敏后入仓，
  测试内最小 OOXML/PDF 工艺夹具已先行覆盖结构正确性。

### P1-B 桌面本地索引

1. `tantivy` 独立索引进程，监听本地命名管道/端口，Tauri 侧只做 RPC。
2. 索引 schema：路径、标题、正文、mtime、类型；增量更新按 mtime+size。
3. 验收：10 万文档 P95 查询 < 50ms；索引损坏可重建；升级不丢数据。

### P1-C 哈希/大文件

1. 只替换批量文件校验、导出包摘要、超大文件分块哈希，不碰请求级短字符串。
2. napi-rs 模块 + 纯 Rust CLI 双形态；先基准后接线。
3. 验收：1GB 文件哈希吞吐不低于 Node crypto 的 90%，安装包增量 < 8MB。

### P2 SSE 边车

Axum 承接 `/ai-chat-stream` 的连接管理、背压、心跳；Python 继续产出 token。
验收：1,000 并发连接内存 < 300MB，P99 首字节不劣化。

### P3 网关与 PyO3

只在 P0-P2 稳定、且有 profiling 证据后启动；不做全量迁移。

## 四、门禁与回滚

- 每个落点必须有“影子模式”：Rust 旁路运行、生产结果不变、差异留痕。
- 未经影子对拍不得切主路径；切换开关必须可按进程粒度关闭。
- 不引入 Docker、不产生付费依赖；新增 crate 必须能离线/镜像构建。
- 每次提交只含声明文件，测试与 lint 全绿后才推送。

## 五、执行记录

- 2026-12-09：P0 完成并推送；P1-A 的 xlsx/docx/pdf 解析、CLI、Node 影子旁路已落地并通过
  Rust 9 项 + vitest 4 项测试，40k×8 表格内存为 Node 基线的 22.7%；真实夹具留在后续提交。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
