// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! Windows 后端：Job Object 约束 + 挂起创建 + 全子树回收。

use crate::{build_command_line, SandboxError, SandboxOutcome, SandboxSpec};
use std::ffi::OsStr;
use std::os::windows::ffi::OsStrExt;
use std::ptr;
use std::thread;

use windows_sys::Win32::Foundation::{
    CloseHandle, GetLastError, SetHandleInformation, HANDLE, HANDLE_FLAG_INHERIT, WAIT_OBJECT_0,
    WAIT_TIMEOUT,
};
use windows_sys::Win32::Security::SECURITY_ATTRIBUTES;
use windows_sys::Win32::Storage::FileSystem::ReadFile;
use windows_sys::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, QueryInformationJobObject, SetInformationJobObject,
    TerminateJobObject, JobObjectExtendedLimitInformation, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
    JOB_OBJECT_LIMIT_ACTIVE_PROCESS, JOB_OBJECT_LIMIT_JOB_MEMORY, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    JOB_OBJECT_LIMIT_PROCESS_MEMORY, JOB_OBJECT_LIMIT_PROCESS_TIME,
};
use windows_sys::Win32::Security::{
    CreateRestrictedToken, DuplicateTokenEx, SecurityImpersonation, TokenPrimary,
    DISABLE_MAX_PRIVILEGE, LUA_TOKEN, TOKEN_ADJUST_DEFAULT, TOKEN_ADJUST_PRIVILEGES, TOKEN_DUPLICATE,
    TOKEN_QUERY, TOKEN_QUERY_SOURCE,
};
use windows_sys::Win32::System::Pipes::CreatePipe;
use windows_sys::Win32::System::Threading::{
    CreateProcessAsUserW, CreateProcessW, CreateProcessWithTokenW, GetCurrentProcess,
    GetExitCodeProcess, OpenProcessToken, ResumeThread, TerminateProcess, WaitForSingleObject,
    CREATE_NO_WINDOW, CREATE_SUSPENDED, PROCESS_INFORMATION, STARTF_USESTDHANDLES, STARTUPINFOW,
};

const INFINITE: u32 = 0xFFFF_FFFF;
const STILL_ACTIVE: u32 = 259;
const MAXIMUM_ALLOWED: u32 = 0x0200_0000;
const ERROR_PRIVILEGE_NOT_HELD: u32 = 1314;
const CREATE_UNICODE_ENVIRONMENT: u32 = 0x0000_0400;
/// Windows 环境块上限（字符数）。
const MAX_ENV_BLOCK_CHARS: usize = 32767;

struct OwnedHandle(HANDLE);

unsafe impl Send for OwnedHandle {}

impl Drop for OwnedHandle {
    fn drop(&mut self) {
        if self.0 != 0 {
            unsafe {
                CloseHandle(self.0);
            }
        }
    }
}

fn wide(s: &str) -> Vec<u16> {
    OsStr::new(s)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect()
}

/// 按白名单构造 Unicode 环境块：变量名不区分大小写，只注入父进程确实持有的键。
/// 返回的缓冲区必须活到 CreateProcess 返回。
fn build_env_block(keys: &[String]) -> Result<Vec<u16>, SandboxError> {
    use std::collections::BTreeMap;

    let mut entries: BTreeMap<String, String> = BTreeMap::new();
    for key in keys {
        let slot = key.to_ascii_uppercase();
        if entries.contains_key(&slot) {
            continue;
        }
        if let Ok(value) = std::env::var(key) {
            entries.insert(slot, format!("{key}={value}"));
        }
    }

    let mut block: Vec<u16> = Vec::new();
    for entry in entries.values() {
        block.extend(entry.encode_utf16());
        block.push(0);
    }
    block.push(0);
    if block.len() > MAX_ENV_BLOCK_CHARS {
        return Err(SandboxError::InvalidSpec(format!(
            "环境块超过 {MAX_ENV_BLOCK_CHARS} 字符上限（当前 {}）",
            block.len()
        )));
    }
    Ok(block)
}

fn last_error(context: &str) -> SandboxError {
    let code = unsafe { GetLastError() };
    SandboxError::Platform(format!("{context} 失败，Win32 错误码 {code}"))
}

/// 构造受限主令牌：DISABLE_MAX_PRIVILEGE 剥离特权；`lua` 为真时再叠 LUA_TOKEN
/// 降到标准用户令牌。注意：LUA 令牌在部分宿主（本机实测）会让子进程 0xC0000142
/// 起不来，故默认关闭、由调用方显式开启；开启后建进程失败一律报错，不回退。
fn restricted_primary_token(lua: bool) -> Result<OwnedHandle, SandboxError> {
    let mut base: HANDLE = 0;
    let access = TOKEN_DUPLICATE
        | TOKEN_QUERY
        | TOKEN_QUERY_SOURCE
        | TOKEN_ADJUST_PRIVILEGES
        | TOKEN_ADJUST_DEFAULT;
    let ok = unsafe { OpenProcessToken(GetCurrentProcess(), access, &mut base) };
    if ok == 0 {
        return Err(last_error("OpenProcessToken"));
    }
    let base = OwnedHandle(base);

    let mut flags = DISABLE_MAX_PRIVILEGE;
    if lua {
        flags |= LUA_TOKEN;
    }
    let mut restricted: HANDLE = 0;
    let ok = unsafe {
        CreateRestrictedToken(
            base.0,
            flags,
            0,
            ptr::null(),
            0,
            ptr::null(),
            0,
            ptr::null(),
            &mut restricted,
        )
    };
    if ok == 0 {
        return Err(last_error("CreateRestrictedToken"));
    }
    let restricted = OwnedHandle(restricted);

    // CreateRestrictedToken 的句柄不能直接给 CreateProcessAsUser，
    // 必须 DuplicateTokenEx 转成主令牌（Python 侧同口径）。
    let mut primary: HANDLE = 0;
    let ok = unsafe {
        DuplicateTokenEx(
            restricted.0,
            MAXIMUM_ALLOWED,
            ptr::null(),
            SecurityImpersonation,
            TokenPrimary,
            &mut primary,
        )
    };
    if ok == 0 {
        return Err(last_error("DuplicateTokenEx"));
    }
    Ok(OwnedHandle(primary))
}

fn create_job(spec: &SandboxSpec) -> Result<OwnedHandle, SandboxError> {
    let job = unsafe { CreateJobObjectW(ptr::null(), ptr::null()) };
    if job == 0 {
        return Err(last_error("CreateJobObjectW"));
    }
    let job = OwnedHandle(job);

    let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = unsafe { std::mem::zeroed() };
    info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;

    if let Some(bytes) = spec.memory_limit_bytes {
        info.ProcessMemoryLimit = bytes as usize;
        info.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_PROCESS_MEMORY;
    }
    if let Some(limit) = spec.active_process_limit {
        info.BasicLimitInformation.ActiveProcessLimit = limit;
        info.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
    }
    if let Some(ms) = spec.cpu_time_limit_ms {
        // 100ns 为单位。
        info.BasicLimitInformation.PerProcessUserTimeLimit = (ms as i64) * 10_000;
        info.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_PROCESS_TIME;
    }
    if let Some(bytes) = spec.job_memory_limit_bytes {
        info.JobMemoryLimit = bytes as usize;
        info.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_JOB_MEMORY;
    }

    let ok = unsafe {
        SetInformationJobObject(
            job.0,
            JobObjectExtendedLimitInformation,
            &info as *const _ as *const _,
            std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        )
    };
    if ok == 0 {
        return Err(last_error("SetInformationJobObject"));
    }
    Ok(job)
}

fn inheritable_pipe() -> Result<(OwnedHandle, OwnedHandle), SandboxError> {
    let sa = SECURITY_ATTRIBUTES {
        nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
        lpSecurityDescriptor: ptr::null_mut(),
        bInheritHandle: 1,
    };
    let mut read: HANDLE = 0;
    let mut write: HANDLE = 0;
    let ok = unsafe { CreatePipe(&mut read, &mut write, &sa, 0) };
    if ok == 0 {
        return Err(last_error("CreatePipe"));
    }
    // 读端不给子进程继承。
    let ok = unsafe { SetHandleInformation(read, HANDLE_FLAG_INHERIT, 0) };
    if ok == 0 {
        return Err(last_error("SetHandleInformation"));
    }
    Ok((OwnedHandle(read), OwnedHandle(write)))
}

fn drain(handle: OwnedHandle, limit: usize) -> (Vec<u8>, bool) {
    let mut buf = [0u8; 8192];
    let mut out = Vec::new();
    let mut truncated = false;
    loop {
        let mut read: u32 = 0;
        let ok = unsafe {
            ReadFile(
                handle.0,
                buf.as_mut_ptr() as *mut _,
                buf.len() as u32,
                &mut read,
                ptr::null_mut(),
            )
        };
        if ok == 0 || read == 0 {
            break;
        }
        let chunk = &buf[..read as usize];
        if out.len() < limit {
            let room = limit - out.len();
            let take = room.min(chunk.len());
            out.extend_from_slice(&chunk[..take]);
            if take < chunk.len() {
                truncated = true;
            }
        } else {
            truncated = true;
        }
    }
    (out, truncated)
}

fn query_peaks(job: &OwnedHandle) -> (Option<u64>, Option<u32>) {
    let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = unsafe { std::mem::zeroed() };
    let ok = unsafe {
        QueryInformationJobObject(
            job.0,
            JobObjectExtendedLimitInformation,
            &mut info as *mut _ as *mut _,
            std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            ptr::null_mut(),
        )
    };
    if ok == 0 {
        (None, None)
    } else {
        let limit = if info.BasicLimitInformation.LimitFlags & JOB_OBJECT_LIMIT_ACTIVE_PROCESS != 0 {
            Some(info.BasicLimitInformation.ActiveProcessLimit)
        } else {
            None
        };
        (Some(info.PeakProcessMemoryUsed as u64), limit)
    }
}

pub fn run(spec: &SandboxSpec) -> Result<SandboxOutcome, SandboxError> {
    let job = create_job(spec)?;

    let (out_read, out_write) = inheritable_pipe()?;
    let (err_read, err_write) = inheritable_pipe()?;
    let (in_read, in_write) = inheritable_pipe()?;
    // 子进程读到 EOF 即可；父进程立即放弃写端。
    drop(in_write);

    let mut si: STARTUPINFOW = unsafe { std::mem::zeroed() };
    si.cb = std::mem::size_of::<STARTUPINFOW>() as u32;
    si.dwFlags = STARTF_USESTDHANDLES;
    si.hStdInput = in_read.0;
    si.hStdOutput = out_write.0;
    si.hStdError = err_write.0;

    let mut pi: PROCESS_INFORMATION = unsafe { std::mem::zeroed() };
    let mut cmdline = wide(&build_command_line(&spec.command));
    let cwd = spec.cwd.as_deref().map(wide);

    let token = if spec.restrict_token {
        Some(restricted_primary_token(spec.lua_token)?)
    } else {
        None
    };
    let restricted = token.is_some();
    if spec.low_integrity {
        let t = token
            .as_ref()
            .ok_or_else(|| SandboxError::InvalidSpec("low_integrity 缺少受限令牌".into()))?;
        crate::low_il::set_low_integrity(t.0).map_err(SandboxError::Platform)?;
    }
    // 打 Low 标签必须在建进程之前完成；守卫随本函数结束统一还原。
    let mut _labels = Vec::new();
    let mut _denies = Vec::new();
    if spec.low_integrity {
        for path in &spec.writable_paths {
            _labels.push(crate::low_il::LabelGuard::apply(path).map_err(SandboxError::Platform)?);
        }
        // 根内局部禁写：把这些子路径显式抬到 Medium，低令牌写不进去。
        for path in &spec.denied_paths {
            _denies.push(crate::low_il::DenyGuard::apply(path).map_err(SandboxError::Platform)?);
        }
    }
    let desktop = wide("Winsta0\\Default");
    if restricted {
        // 受限令牌下必须显式指定窗口站桌面，否则部分命令起不来。
        si.lpDesktop = desktop.as_ptr() as *mut u16;
    }

    let env_block = if spec.env_whitelist.is_empty() {
        None
    } else {
        Some(build_env_block(&spec.env_whitelist)?)
    };
    let env_ptr: *const _ = env_block.as_ref().map_or(ptr::null(), |b| b.as_ptr() as *const _);

    let creation_flags = CREATE_SUSPENDED
        | CREATE_NO_WINDOW
        | if env_block.is_some() {
            CREATE_UNICODE_ENVIRONMENT
        } else {
            0
        };
    let cwd_ptr = cwd.as_ref().map_or(ptr::null(), |c| c.as_ptr());
    let created = match &token {
        None => unsafe {
            CreateProcessW(
                ptr::null(),
                cmdline.as_mut_ptr(),
                ptr::null(),
                ptr::null(),
                1, // bInheritHandles
                creation_flags,
                env_ptr,
                cwd_ptr,
                &si,
                &mut pi,
            )
        },
        Some(t) => {
            let mut ok = unsafe {
                CreateProcessAsUserW(
                    t.0,
                    ptr::null(),
                    cmdline.as_mut_ptr(),
                    ptr::null(),
                    ptr::null(),
                    1,
                    creation_flags,
                    env_ptr,
                    cwd_ptr,
                    &si,
                    &mut pi,
                )
            };
            let first_error = if ok == 0 {
                unsafe { GetLastError() }
            } else {
                0
            };
            if ok == 0 && first_error == ERROR_PRIVILEGE_NOT_HELD {
                // 服务账号缺 SeAssignPrimaryToken 时改走 CreateProcessWithToken（需要 SeImpersonate）。
                ok = unsafe {
                    CreateProcessWithTokenW(
                        t.0,
                        0,
                        ptr::null(),
                        cmdline.as_mut_ptr(),
                        creation_flags,
                        env_ptr,
                        cwd_ptr,
                        &si,
                        &mut pi,
                    )
                };
            }
            if ok == 0 {
                let second = unsafe { GetLastError() };
                return Err(SandboxError::Platform(format!(
                    "受限令牌建进程失败（CreateProcessAsUser 错误码 {first_error} / CreateProcessWithToken 错误码 {second}）；拒绝回退为全权执行"
                )));
            }
            ok
        }
    };
    if created == 0 {
        return Err(last_error("CreateProcessW"));
    }

    let process = OwnedHandle(pi.hProcess);
    let thread = OwnedHandle(pi.hThread);

    let assigned = unsafe { AssignProcessToJobObject(job.0, process.0) };
    if assigned == 0 {
        unsafe {
            TerminateJobObject(job.0, 1);
        }
        return Err(last_error("AssignProcessToJobObject"));
    }

    unsafe {
        ResumeThread(thread.0);
    }

    // 父进程不再持有输出管道的写端，读端才会在子进程全部退出后 EOF。
    drop(out_write);
    drop(err_write);
    drop(in_read);
    drop(thread);

    let limit = spec.output_limit_bytes;
    let out_thread = thread::spawn(move || drain(out_read, limit));
    let err_thread = thread::spawn(move || drain(err_read, limit));

    let wait_ms = if spec.timeout_ms == 0 {
        INFINITE
    } else {
        spec.timeout_ms.min(INFINITE as u64 - 1) as u32
    };
    let waited = unsafe { WaitForSingleObject(process.0, wait_ms) };

    let mut timed_out = false;
    if waited == WAIT_TIMEOUT {
        timed_out = true;
        let killed = unsafe { TerminateJobObject(job.0, 124) };
        let second = unsafe { WaitForSingleObject(process.0, 1_000) };
        if killed == 0 || second == WAIT_TIMEOUT {
            // Job 终止失败时兜底直接杀主进程；子树仍由 Job 关闭时统一回收。
            unsafe {
                TerminateProcess(process.0, 124);
                WaitForSingleObject(process.0, 2_000);
            }
        }
    } else if waited != WAIT_OBJECT_0 {
        unsafe {
            TerminateJobObject(job.0, 1);
        }
        return Err(last_error("WaitForSingleObject"));
    }

    let mut code: u32 = STILL_ACTIVE;
    let got = unsafe { GetExitCodeProcess(process.0, &mut code) };
    let exit_code = if got == 0 || code == STILL_ACTIVE {
        None
    } else {
        Some(code as i32)
    };

    let (peak_memory, active) = query_peaks(&job);

    // 关闭 Job 会连带回收仍存活的子孙进程，管道随之关闭，读线程收敛。
    drop(process);
    drop(job);

    let (stdout_bytes, stdout_truncated) = out_thread
        .join()
        .unwrap_or_else(|_| (Vec::new(), false));
    let (stderr_bytes, stderr_truncated) = err_thread
        .join()
        .unwrap_or_else(|_| (Vec::new(), false));

    Ok(SandboxOutcome {
        exit_code,
        timed_out,
        stdout: String::from_utf8_lossy(&stdout_bytes).into_owned(),
        stderr: String::from_utf8_lossy(&stderr_bytes).into_owned(),
        stdout_truncated,
        stderr_truncated,
        elapsed_ms: 0,
        peak_process_memory_bytes: peak_memory,
        active_process_limit: active,
        backend: {
            let mut b = if restricted {
                "windows_job+restricted_token".to_string()
            } else {
                "windows_job".to_string()
            };
            if spec.low_integrity {
                b.push_str("+low_il");
            }
            if spec.low_integrity && !spec.writable_paths.is_empty() {
                b.push_str("+path_acl");
            }
            if spec.low_integrity && !spec.denied_paths.is_empty() {
                b.push_str("+deny_label");
            }
            b
        },
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
