<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# rust/ · IHUI Rust 内核工作区

重活下沉到 Rust，界面与业务仍留在 TS/Python。当前成员：

| crate                                 | 职责                                                             | 平台    |
| ------------------------------------- | ---------------------------------------------------------------- | ------- |
| `crates/ihui-sandbox`                 | 进程沙箱内核（Job Object 限额 / 超时回收 / 输出捕获 / 受限令牌） | Windows |
| `crates/ihui-sandbox-linux`（待并入） | Linux 后端（Landlock 文件 ACL + rlimit + 进程组回收）            | Linux   |

## 构建与测试（Windows 本机）

```powershell
$env:RUSTUP_HOME='D:\DevEnv\rustup'
$msvc='C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Tools\MSVC\14.44.35207'
$sdk='C:\Program Files (x86)\Windows Kits\10'
$env:Path="$msvc\bin\Hostx64\x64;$sdk\bin\10.0.26100.0\x64;$env:Path"
$env:LIB="$msvc\lib\x64;$sdk\Lib\10.0.26100.0\ucrt\x64;$sdk\Lib\10.0.26100.0\um\x64"
cd D:\IHUI-AI\rust
rustup run stable cargo test -- --test-threads=1
```

测试必须串行：本机文件系统过滤驱动在并发建进程时抖动大，会把环境噪声误判成内核缺陷。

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

输出：`exit_code / timed_out / stdout / stderr / stdout_truncated / stderr_truncated /
elapsed_ms / peak_process_memory_bytes / active_process_limit / backend`。
`backend` 形如 `windows_job`、`windows_job+restricted_token`，用于审计与降级归因。

## 现状与边界

- 已生效：Job 内存/进程数/CPU 限额、超时整组回收、双流输出截断、受限令牌
  （`DISABLE_MAX_PRIVILEGE`，降权后子进程仅剩 `SeChangeNotifyPrivilege`）。
- 已判死：`WRITE_RESTRICTED` 写限制。实测 restricting list 为 logon+Everyone、
  +capability SID、+当前用户 SID、以及空 capability 四种组合，子进程一律
  `0xC0000142`；空 capability 也起不来，说明是该标志本身阻断进程初始化所需的
  注册表/桌面写入，与 SID 拼装无关。因此“capability SID 授 `(OI)(CI)FILE_ALL_ACCESS`
  - `WRITE_RESTRICTED`”的路径 ACL 方案在本机提升态服务上下文不可行，代码已回退，
    不保留半成品。
- 待设计：Windows 写面收敛改走低完整性标签（Low IL）或 AppContainer；前者改动小、
  隔离弱于 AppContainer，需先确认宿主账号形态（提升态服务账号 / 普通用户）再定。
- Linux 后端路径 ACL 已在独立 crate 完成并通过 9 项测试，待并入本工作区。
- Python 侧尚未接线：计划以 `IHUI_OS_SANDBOX_BACKEND=rust|python` 开关影子双跑后再灰度。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
