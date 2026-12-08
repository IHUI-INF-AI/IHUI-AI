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
use windows_sys::Win32::System::Pipes::CreatePipe;
use windows_sys::Win32::System::Threading::{
    CreateProcessW, GetExitCodeProcess, ResumeThread, TerminateProcess, WaitForSingleObject,
    CREATE_NO_WINDOW, CREATE_SUSPENDED, PROCESS_INFORMATION, STARTF_USESTDHANDLES, STARTUPINFOW,
};

const INFINITE: u32 = 0xFFFF_FFFF;
const STILL_ACTIVE: u32 = 259;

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

fn last_error(context: &str) -> SandboxError {
    let code = unsafe { GetLastError() };
    SandboxError::Platform(format!("{context} 失败，Win32 错误码 {code}"))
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

    let ok = unsafe {
        CreateProcessW(
            ptr::null(),
            cmdline.as_mut_ptr(),
            ptr::null(),
            ptr::null(),
            1, // bInheritHandles
            CREATE_SUSPENDED | CREATE_NO_WINDOW,
            ptr::null(),
            cwd.as_ref().map_or(ptr::null(), |c| c.as_ptr()),
            &si,
            &mut pi,
        )
    };
    if ok == 0 {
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
        backend: "windows_job".to_string(),
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
