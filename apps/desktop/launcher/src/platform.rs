// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 平台层：单实例互斥、原子替换、隐藏控制台细节。
//!
//! 单实例必须由 Launcher 持有：第二个快捷方式启动只拉起“当前版本”给壳的单实例
//! 插件去聚焦，绝不能在旧壳还在跑的时候把 pending 切掉。

use std::ffi::OsStr;
use std::path::Path;

#[cfg(windows)]
use std::os::windows::ffi::OsStrExt;
#[cfg(windows)]
use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, ERROR_ALREADY_EXISTS};
#[cfg(windows)]
use windows_sys::Win32::System::Threading::CreateMutexW;

/// Launcher 的进程级单实例守卫。`is_primary == false` 表示已有 Launcher 在跑。
pub struct PrimaryGuard {
    #[cfg(windows)]
    handle: Option<isize>,
    primary: bool,
}

impl PrimaryGuard {
    pub fn is_primary(&self) -> bool {
        self.primary
    }
}

impl Drop for PrimaryGuard {
    fn drop(&mut self) {
        #[cfg(windows)]
        if let Some(handle) = self.handle.take() {
            unsafe {
                CloseHandle(handle);
            }
        }
    }
}

#[cfg(windows)]
pub fn primary_guard(root: &Path) -> PrimaryGuard {
    let name = format!("Local\\IHUI-Desktop-Launcher-{:016x}", fnv1a(root));
    let wide = |s: &OsStr| -> Vec<u16> { s.encode_wide().chain(std::iter::once(0)).collect() };
    let name = wide(OsStr::new(&name));
    // bInitialOwner = 0：不占用 owner，只靠命名对象存在性判定。
    let handle = unsafe { CreateMutexW(std::ptr::null(), 0, name.as_ptr()) };
    if handle == 0 {
        // 创建失败按 primary 处理（fail-open 只会让第二个实例多起一次，不会吞更新）。
        return PrimaryGuard {
            handle: None,
            primary: true,
        };
    }
    let already = unsafe { GetLastError() } == ERROR_ALREADY_EXISTS;
    if already {
        unsafe {
            CloseHandle(handle);
        }
        PrimaryGuard {
            handle: None,
            primary: false,
        }
    } else {
        PrimaryGuard {
            handle: Some(handle),
            primary: true,
        }
    }
}

#[cfg(not(windows))]
pub fn primary_guard(_root: &Path) -> PrimaryGuard {
    PrimaryGuard { primary: true }
}

#[cfg(windows)]
fn fnv1a(path: &Path) -> u64 {
    let text = path.to_string_lossy().to_lowercase();
    let mut hash = 0xcbf2_9ce4_8422_2325u64;
    for byte in text.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01B3);
    }
    hash
}

#[cfg(windows)]
pub fn allow_foreground_handoff() {
    // 2026-12-23:Launcher 由资源管理器/外部程序拉起时拥有前台许可;把它交给
    // 已运行的 ihui-app 实例,后者才能真正把主窗 SetForegroundWindow 置前,
    // 而不是被 Windows 前台锁降级成任务栏闪烁。
    unsafe {
        let _ = windows_sys::Win32::UI::WindowsAndMessaging::AllowSetForegroundWindow(
            windows_sys::Win32::UI::WindowsAndMessaging::ASFW_ANY,
        );
    }
}

/// 2026-12-27(李总实报:点网址链接/授权回跳要等一两秒才响应):
/// 已有运行实例时,**不要**再拉起 43MB 的 ihui-app.exe(实测仅进程加载预热就约 1.06s)。
/// 本函数由 518KB 的稳定 Launcher 直接找到它的单实例隐藏消息窗
/// (`{id}-sic` / `{id}-siw`,通过窗口所属进程映像名 `ihui-app.exe` 与成对后缀识别,
/// 不写死任何 identifier),投与 tauri-plugin-single-instance 完全同形的
/// `WM_COPYDATA`(dwData=1542,负载 `cwd|argv0|argv1|...\0`),已有实例回调原样
/// 承担 URL 开标签 / ihui:// 深链 / 文件打开 / 唤起主窗。投递成功返回 true,
/// 调用方立即退出;找不到窗口或投递失败返回 false,调用方回退原「起壳」路径。
#[cfg(windows)]
pub fn fast_handoff_running(root: &Path, args: &[String]) -> bool {
    use std::ffi::OsString;
    use std::os::windows::ffi::OsStringExt;
    use windows_sys::Win32::Foundation::{CloseHandle, BOOL, HWND, LPARAM, TRUE};
    use windows_sys::Win32::System::DataExchange::COPYDATASTRUCT;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumWindows, FindWindowW, GetClassNameW, GetWindowTextW, GetWindowThreadProcessId,
        SendMessageTimeoutW, SMTO_ABORTIFHUNG, SMTO_BLOCK, WM_COPYDATA,
    };

    /// 构建时注入的 Tauri identifier（正式版 com.ihui.desktop）。已知它时可直接
    /// `FindWindowW("{id}-sic", "{id}-siw")` 命中单实例隐藏窗，省掉每击一次
    /// EnumWindows 全量遍历；未注入/找不到/归属校验失败时仍退回通用遍历。
    const EXPECTED_APP_IDENTIFIER: Option<&str> = option_env!("IHUI_APP_IDENTIFIER");

    unsafe fn send_handoff_payload(hwnd: HWND, payload: &[u8]) -> bool {
        let cds = COPYDATASTRUCT {
            dwData: 1542,
            cbData: payload.len() as u32,
            lpData: payload.as_ptr() as *mut _,
        };
        let mut result: usize = 0;
        SendMessageTimeoutW(
            hwnd,
            WM_COPYDATA,
            0,
            &cds as *const _ as LPARAM,
            SMTO_ABORTIFHUNG | SMTO_BLOCK,
            3000,
            &mut result as *mut usize,
        ) != 0
    }

    let root_norm = root
        .to_string_lossy()
        .replace('/', "\\")
        .trim_end_matches('\\')
        .to_ascii_lowercase();
    let versions_prefix = format!("{root_norm}\\versions\\");

    fn belongs_to_app(hwnd: HWND, versions_prefix: &str) -> bool {
        let mut pid = 0u32;
        unsafe {
            GetWindowThreadProcessId(hwnd, &mut pid);
        }
        if pid == 0 {
            return false;
        }
        let handle = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) };
        if handle == 0 {
            return false;
        }
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = unsafe { QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len) };
        unsafe {
            CloseHandle(handle);
        }
        if ok == 0 {
            return false;
        }
        let path = OsString::from_wide(&buf[..len as usize])
            .to_string_lossy()
            .replace('/', "\\")
            .to_ascii_lowercase();
        // 只认当前安装根下 versions\<版本>\ihui-app.exe 的壳，避免误投到开发版/其他副本。
        path.starts_with(&versions_prefix) && path.ends_with("\\ihui-app.exe")
    }

    struct HandoffCtx<'a> {
        versions_prefix: &'a str,
        payload: &'a [u8],
        delivered: bool,
    }

    unsafe extern "system" fn try_handoff(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let ctx = &mut *(lparam as *mut HandoffCtx<'_>);
        let mut class_buf = [0u16; 256];
        let mut title_buf = [0u16; 256];
        let class_len = GetClassNameW(hwnd, class_buf.as_mut_ptr(), class_buf.len() as i32);
        if class_len <= 4 {
            return TRUE;
        }
        let clen = class_len as usize;
        // 先只读类名并核验 "-sic" 后缀，普通顶层窗直接跳过，不再对每个窗口取标题/建字符串。
        if class_buf[clen - 4] != b'-' as u16
            || class_buf[clen - 3] != b's' as u16
            || class_buf[clen - 2] != b'i' as u16
            || class_buf[clen - 1] != b'c' as u16
        {
            return TRUE;
        }
        let title_len = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
        if title_len != class_len {
            return TRUE;
        }
        let tlen = title_len as usize;
        if class_buf[..clen - 4] != title_buf[..tlen - 4]
            || title_buf[tlen - 4] != b'-' as u16
            || title_buf[tlen - 3] != b's' as u16
            || title_buf[tlen - 2] != b'i' as u16
            || title_buf[tlen - 1] != b'w' as u16
        {
            return TRUE;
        }
        if !belongs_to_app(hwnd, ctx.versions_prefix) {
            return TRUE;
        }
        if unsafe { send_handoff_payload(hwnd, ctx.payload) } {
            ctx.delivered = true;
            return 0;
        }
        TRUE
    }

    let cwd = std::env::current_dir().unwrap_or_default();
    let cwd = cwd.to_str().unwrap_or_default();
    let data = format!("{cwd}|{args}\0", args = args.join("|"));
    let mut ctx = HandoffCtx {
        versions_prefix: &versions_prefix,
        payload: data.as_bytes(),
        delivered: false,
    };
    crate::log::trace_mark(root, "url-handoff:find-window-begin");
    if let Some(identifier) = EXPECTED_APP_IDENTIFIER.filter(|s| !s.is_empty()) {
        // 2026-12-29(外链秒开三十三压): 壳已常驻独立外链接收窗/线程，HTTP URL 优先直投
        // 该窗——它不挂主线程消息泵，SendMessage 不再被主窗渲染/回调阻塞。找不到或
        // 不是 http/https(深链/文件/普通启动)仍走原单实例窗，行为不变。
        let has_http_url = args.iter().any(|arg| {
            let t = arg.trim_start();
            t.starts_with("http://") || t.starts_with("https://")
        });
        if has_http_url {
            let intake_class: Vec<u16> = "IHUI.AI.ExternalLinkIntake"
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect();
            let intake_title: Vec<u16> = format!("{identifier}-ext-intake")
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect();
            let intake = unsafe { FindWindowW(intake_class.as_ptr(), intake_title.as_ptr()) };
            if intake != 0 && belongs_to_app(intake, &versions_prefix) {
                crate::log::trace_mark(root, "url-handoff:direct-intake-window");
                if unsafe { send_handoff_payload(intake, ctx.payload) } {
                    ctx.delivered = true;
                }
            }
        }
        if !ctx.delivered {
            let class: Vec<u16> = format!("{identifier}-sic")
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect();
            let title: Vec<u16> = format!("{identifier}-siw")
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect();
            let direct = unsafe { FindWindowW(class.as_ptr(), title.as_ptr()) };
            if direct != 0 && belongs_to_app(direct, &versions_prefix) {
                crate::log::trace_mark(root, "url-handoff:direct-window");
                if unsafe { send_handoff_payload(direct, ctx.payload) } {
                    ctx.delivered = true;
                }
            }
        }
    }
    if !ctx.delivered {
        unsafe {
            EnumWindows(Some(try_handoff), &mut ctx as *mut _ as LPARAM);
        }
    }
    crate::log::trace_mark(
        root,
        if ctx.delivered {
            "url-handoff:delivered"
        } else {
            "url-handoff:not-delivered"
        },
    );
    ctx.delivered
}

#[cfg(windows)]
pub fn exit_immediately(code: u32) -> ! {
    // 外链快移交成功后直接结束当前一次性 Launcher 进程，不执行 Rust main 返回后的
    // CRT/stdio 收尾；进程没有输出缓冲或待销毁句柄需要保留。
    unsafe {
        windows_sys::Win32::System::Threading::ExitProcess(code);
    }
    std::process::abort()
}

#[cfg(not(windows))]
pub fn exit_immediately(code: u32) -> ! {
    std::process::exit(code as i32)
}

#[cfg(not(windows))]
pub fn fast_handoff_running(_root: &Path, _args: &[String]) -> bool {
    false
}

#[cfg(not(windows))]
pub fn allow_foreground_handoff() {}

#[cfg(windows)]
pub fn fatal(message: &str) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};

    let text: Vec<u16> = message.encode_utf16().chain(std::iter::once(0)).collect();
    let caption: Vec<u16> = "智汇AI".encode_utf16().chain(std::iter::once(0)).collect();
    // 失败路径没有控制台可读，必须给用户一个原生可见出口。
    unsafe {
        MessageBoxW(0, text.as_ptr(), caption.as_ptr(), MB_OK | MB_ICONERROR);
    }
}

#[cfg(not(windows))]
pub fn fatal(message: &str) {
    eprintln!("{message}");
}
#[cfg(not(windows))]
fn fnv1a(_path: &Path) -> u64 {
    0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
