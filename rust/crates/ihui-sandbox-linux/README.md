# ihui-sandbox-linux · Linux 进程沙箱后端

与 `crates/ihui-sandbox` 共用同一份 JSON 契约；Linux 上替代 `apps/ai-service/app/services/os_sandbox.py` 的 ctypes 路径：
**Landlock 文件 ACL + setrlimit + 进程组超时回收 + 输出截断**。

二进制名 `ihui-sandboxd-linux`（避免与 Windows 版 `ihui-sandboxd` 同名冲突），CLI 与 Windows 版一致。

## 已生效

- 读 ACL：`readable_paths` 为空 = 不限制读；非空时只允许这些子树（含 EXECUTE）。
- 写 ACL：`writable_paths` 为空 = 禁止一切写入（内核强制）。
- `denied_paths` 与允许路径有包含关系时 fail-closed 拒绝执行；write ⊆ read 违规则判非法。
- 超时整组 `SIGKILL`（退出码 124）、`RLIMIT_AS`、`RLIMIT_CPU`、输出截断、env 白名单。

## 明确未生效

- 进程数上限：`RLIMIT_NPROC` 按用户命名空间+UID 计数，不是按作业；本版不启用，`active_process_limit` 仅回显。需 cgroup v2 `pids.max` 或 pid namespace。
- 网络隔离：需 Landlock ABI 4（内核 6.7+）；实测宿主为 ABI 3。
- 峰值内存：无 cgroup 可读，返回 `null`。

## 构建与测试

Linux 上：

```bash
cd rust && cargo test -p ihui-sandbox-linux -- --test-threads=1
```

Windows 上该 crate 可编译（执行时返回“当前平台不支持”），测试文件整体 `cfg(target_os = "linux")` 为空。

## 测试证据

9 项用例见 `tests/landlock_policy.rs`：写禁止/写允许、越界读拒绝、读不限、deny 冲突拒绝、超时整组回收、输出截断、env 隔离、内存上限。宿主实测内核 6.6.95、Landlock ABI 3。
