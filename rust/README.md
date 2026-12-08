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
| `crates/ihui-docparse`      | 文档解析 worker（xlsx/docx → JSON），二进制名 `ihui-docparse`                          | 全平台  |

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
