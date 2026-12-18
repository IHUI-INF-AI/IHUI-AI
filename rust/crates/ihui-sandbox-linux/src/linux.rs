// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! Linux 执行后端：Landlock 文件 ACL（内核强制）+ setrlimit 限额 + 进程组超时回收 + 输出截断。

use crate::{now_ms, SandboxError, SandboxOutcome, SandboxSpec};
use std::collections::BTreeMap;
use std::ffi::CString;
use std::io::Read;
use std::os::unix::ffi::OsStrExt;
use std::os::unix::process::ExitStatusExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

// ---- Landlock uapi（与 Python 侧 os_sandbox.py 常量逐位对齐）----
const LL_EXECUTE: u64 = 1 << 0;
const LL_WRITE_FILE: u64 = 1 << 1;
const LL_READ_FILE: u64 = 1 << 2;
const LL_READ_DIR: u64 = 1 << 3;
const LL_REMOVE_DIR: u64 = 1 << 4;
const LL_REMOVE_FILE: u64 = 1 << 5;
const LL_MAKE_CHAR: u64 = 1 << 6;
const LL_MAKE_DIR: u64 = 1 << 7;
const LL_MAKE_REG: u64 = 1 << 8;
const LL_MAKE_SOCK: u64 = 1 << 9;
const LL_MAKE_FIFO: u64 = 1 << 10;
const LL_MAKE_BLOCK: u64 = 1 << 11;
const LL_MAKE_SYM: u64 = 1 << 12;
const LL_REFER: u64 = 1 << 13; // ABI v2+
const LL_TRUNCATE: u64 = 1 << 14; // ABI v3+

const LL_RULE_PATH_BENEATH: u32 = 1;
const LL_CREATE_RULESET_VERSION: u32 = 1;

const SYS_LL_CREATE_RULESET: libc::c_long = 444;
const SYS_LL_ADD_RULE: libc::c_long = 445;
const SYS_LL_RESTRICT_SELF: libc::c_long = 446;

#[repr(C)]
struct RulesetAttrV1 {
    handled_access_fs: u64,
}

#[repr(C)]
struct PathBeneathAttr {
    allowed_access: u64,
    parent_fd: i32,
}

/// 父进程里预先建好 ruleset，子进程 pre_exec 只做 syscall（不分配、不分配 panic）。
pub struct Prepared {
    pub ruleset_fd: i32,
    pub abi: i32,
}

impl Drop for Prepared {
    fn drop(&mut self) {
        if self.ruleset_fd >= 0 {
            unsafe {
                libc::close(self.ruleset_fd);
            }
        }
    }
}

fn landlock_abi() -> i32 {
    let rc = unsafe {
        libc::syscall(
            SYS_LL_CREATE_RULESET,
            std::ptr::null::<libc::c_void>(),
            0usize,
            LL_CREATE_RULESET_VERSION,
        )
    };
    rc as i32
}

fn read_mask(abi: i32) -> u64 {
    let _ = abi;
    LL_EXECUTE | LL_READ_FILE | LL_READ_DIR
}

fn write_mask(abi: i32) -> u64 {
    let mut m = LL_WRITE_FILE
        | LL_REMOVE_DIR
        | LL_REMOVE_FILE
        | LL_MAKE_CHAR
        | LL_MAKE_DIR
        | LL_MAKE_REG
        | LL_MAKE_SOCK
        | LL_MAKE_FIFO
        | LL_MAKE_BLOCK
        | LL_MAKE_SYM;
    if abi >= 2 {
        m |= LL_REFER;
    }
    if abi >= 3 {
        m |= LL_TRUNCATE;
    }
    m
}

fn open_path(path: &Path) -> Result<i32, SandboxError> {
    let c = CString::new(path.as_os_str().as_bytes())
        .map_err(|e| SandboxError::InvalidSpec(format!("路径含 NUL: {e}")))?;
    let is_dir = std::fs::metadata(path)
        .map(|m| m.is_dir())
        .map_err(|e| SandboxError::InvalidSpec(format!("无法读取路径元数据 {path:?}: {e}")))?;
    let flags = libc::O_PATH
        | libc::O_CLOEXEC
        | if is_dir { libc::O_DIRECTORY } else { 0 };
    let fd = unsafe { libc::open(c.as_ptr(), flags) };
    if fd < 0 {
        return Err(SandboxError::Platform(format!(
            "打开路径失败 {path:?}: {}",
            std::io::Error::last_os_error()
        )));
    }
    Ok(fd)
}

pub fn prepare(spec: &SandboxSpec) -> Result<Option<Prepared>, SandboxError> {
    let abi = landlock_abi();
    if abi < 1 {
        // 内核不支持 Landlock：只要规格提出了 ACL 诉求就必须失败（不允许静默降级）。
        if !spec.readable_paths.is_empty()
            || !spec.writable_paths.is_empty()
            || !spec.denied_paths.is_empty()
        {
            return Err(SandboxError::Unsupported(format!(
                "内核不支持 Landlock（syscall 返回 {abi}），无法执行路径 ACL"
            )));
        }
        return Ok(None);
    }

    let read: Vec<PathBuf> = spec
        .readable_paths
        .iter()
        .map(|p| std::fs::canonicalize(p))
        .collect::<Result<_, _>>()
        .map_err(|e| SandboxError::InvalidSpec(format!("路径解析失败: {e}")))?;
    let write: Vec<PathBuf> = spec
        .writable_paths
        .iter()
        .map(|p| std::fs::canonicalize(p))
        .collect::<Result<_, _>>()
        .map_err(|e| SandboxError::InvalidSpec(format!("路径解析失败: {e}")))?;

    let read_bits = read_mask(abi);
    let write_bits = write_mask(abi);

    // readable 为空 = 不限制读取：不把读位纳入 handled，内核直接放行读。
    let handled = if read.is_empty() {
        write_bits
    } else {
        read_bits | write_bits
    };

    let attr = RulesetAttrV1 {
        handled_access_fs: handled,
    };
    let size = std::mem::size_of::<RulesetAttrV1>() as u32; // ABI<4 = 8 字节
    let fd = unsafe {
        libc::syscall(
            SYS_LL_CREATE_RULESET,
            &attr as *const _ as usize,
            size,
            0u32,
        )
    };
    if fd < 0 {
        return Err(SandboxError::Platform(format!(
            "landlock_create_ruleset 失败: {}",
            std::io::Error::last_os_error()
        )));
    }
    let ruleset_fd = fd as i32;

    // 同一路径的读/写位合并，避免重复规则。
    let mut grants: BTreeMap<PathBuf, u64> = BTreeMap::new();
    for p in &read {
        grants.insert(p.clone(), read_bits);
    }
    for p in &write {
        let entry = grants.entry(p.clone()).or_insert(0);
        // writable 需要读/执行位才能进入目录并创建，且 write ⊆ read 已由校验保证。
        *entry |= write_bits | read_bits;
    }

    for (path, access) in &grants {
        let parent_fd = match open_path(path) {
            Ok(fd) => fd,
            Err(e) => {
                unsafe { libc::close(ruleset_fd) };
                return Err(e);
            }
        };
        let rule = PathBeneathAttr {
            allowed_access: *access,
            parent_fd,
        };
        let rc = unsafe {
            libc::syscall(
                SYS_LL_ADD_RULE,
                ruleset_fd,
                LL_RULE_PATH_BENEATH,
                &rule as *const _ as usize,
                0u32,
            )
        };
        unsafe { libc::close(parent_fd) };
        if rc < 0 {
            let err = std::io::Error::last_os_error();
            unsafe { libc::close(ruleset_fd) };
            return Err(SandboxError::Platform(format!(
                "landlock_add_rule 失败 {path:?}: {err}"
            )));
        }
    }

    Ok(Some(Prepared { ruleset_fd, abi }))
}

fn drain<R: Read + Send + 'static>(mut reader: R, cap: usize) -> thread::JoinHandle<(Vec<u8>, bool)> {
    thread::spawn(move || {
        let mut buf: Vec<u8> = Vec::new();
        let mut truncated = false;
        let mut chunk = [0u8; 8192];
        loop {
            match reader.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => {
                    let remain = cap.saturating_sub(buf.len());
                    if remain > 0 {
                        buf.extend_from_slice(&chunk[..n.min(remain)]);
                    }
                    if n > remain {
                        truncated = true;
                    }
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
                Err(_) => break,
            }
        }
        (buf, truncated)
    })
}

pub fn run(spec: &SandboxSpec) -> Result<SandboxOutcome, SandboxError> {
    let prepared = prepare(spec)?;
    let ruleset_fd = prepared.as_ref().map(|p| p.ruleset_fd).unwrap_or(-1);
    let abi = prepared.as_ref().map(|p| p.abi).unwrap_or(0);

    let program = &spec.command[0];
    let mut cmd = Command::new(program);
    if spec.command.len() > 1 {
        cmd.args(&spec.command[1..]);
    }
    if let Some(cwd) = &spec.cwd {
        cmd.current_dir(cwd);
    }
    if !spec.env_whitelist.is_empty() {
        cmd.env_clear();
        for key in &spec.env_whitelist {
            if let Ok(val) = std::env::var(key) {
                cmd.env(key, val);
            }
        }
    }
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mem = spec.memory_limit_bytes;
    let cpu_ms = spec.cpu_time_limit_ms;

    unsafe {
        use std::os::unix::process::CommandExt;
        cmd.pre_exec(move || {
            if let Some(bytes) = mem {
                let lim = libc::rlimit {
                    rlim_cur: bytes,
                    rlim_max: bytes,
                };
                if libc::setrlimit(libc::RLIMIT_AS, &lim) != 0 {
                    return Err(std::io::Error::last_os_error());
                }
            }
            // 注意：RLIMIT_NPROC 是“按用户命名空间+UID 计数”，不是按作业计数。
            // 生产机上该用户本身就有几十个进程，直接设小值会让 fork 立刻失败，
            // 反而制造假故障。进程数上限在 Linux 上应由 cgroup v2 pids.max 或
            // pid namespace 实施；本版 cgroupfs 只读，故不启用，绝不假装生效。
            if let Some(ms) = cpu_ms {
                let secs = ((ms + 999) / 1000).max(1);
                let lim = libc::rlimit {
                    rlim_cur: secs,
                    rlim_max: secs,
                };
                if libc::setrlimit(libc::RLIMIT_CPU, &lim) != 0 {
                    return Err(std::io::Error::last_os_error());
                }
            }
            // 自成进程组，超时可整组回收。
            if libc::setpgid(0, 0) != 0 {
                return Err(std::io::Error::last_os_error());
            }
            if libc::prctl(libc::PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) != 0 {
                return Err(std::io::Error::last_os_error());
            }
            if ruleset_fd >= 0
                && libc::syscall(SYS_LL_RESTRICT_SELF, ruleset_fd as libc::c_long, 0 as libc::c_long)
                    != 0
            {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        });
    }

    let start = Instant::now();
    let mut child = cmd
        .spawn()
        .map_err(|e| SandboxError::Platform(format!("启动子进程失败: {e}")))?;
    let pid = child.id() as i32;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let cap = spec.output_limit_bytes;
    let out_rx = stdout.map(|s| drain(s, cap));
    let err_rx = stderr.map(|s| drain(s, cap));

    let deadline = start + Duration::from_millis(spec.timeout_ms.max(1));
    let mut timed_out = false;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) => {
                if Instant::now() >= deadline {
                    timed_out = true;
                    // 整组 SIGKILL；失败则退回单进程 kill。
                    if unsafe { libc::kill(-pid, libc::SIGKILL) } != 0 {
                        let _ = child.kill();
                    }
                    let _ = child.wait();
                    break std::process::ExitStatus::from_raw(124 << 8);
                }
                thread::sleep(Duration::from_millis(5));
            }
            Err(e) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(SandboxError::Platform(format!("等待子进程失败: {e}")));
            }
        }
    };

    let (out_buf, out_trunc) = out_rx
        .map(|h| h.join().unwrap_or((Vec::new(), false)))
        .unwrap_or((Vec::new(), false));
    let (err_buf, err_trunc) = err_rx
        .map(|h| h.join().unwrap_or((Vec::new(), false)))
        .unwrap_or((Vec::new(), false));

    let exit_code = if timed_out {
        124
    } else {
        match status.code() {
            Some(code) => code,
            None => 128 + status.signal().unwrap_or(0),
        }
    };

    Ok(SandboxOutcome {
        exit_code,
        timed_out,
        stdout: String::from_utf8_lossy(&out_buf).to_string(),
        stderr: String::from_utf8_lossy(&err_buf).to_string(),
        stdout_truncated: out_trunc,
        stderr_truncated: err_trunc,
        elapsed_ms: now_ms(start),
        peak_process_memory_bytes: None,
        active_process_limit: spec.active_process_limit,
        backend: if abi > 0 {
            format!("linux_landlock_abi{abi}")
        } else {
            "linux_rlimit".to_string()
        },
    })
}

#[allow(dead_code)]
fn unused_marker(_p: &mut Prepared) {}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
