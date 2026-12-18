// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 低完整性（Low IL）写面收敛。
//!
//! 机制：子进程令牌打上 Low 完整性级别（S-1-16-4096），对未标记为 Low 的对象
//! 禁写不禁读（mandatory no-write-up）。允许写的目录预先打 Low 强制标签
//! （OI/CI 继承），运行结束把标签降回 Medium（等价于不限制）。
//!
//! 为何标签用 icacls 而不是 advapi32：本机实测 SetNamedSecurityInfo /
//! SetFileSecurity 对 SACL 一律返回成功但实际不落盘（SACL 回读为 NULL），
//! 同参数同权限下 icacls 生效。继续用 API 会得到"以为隔离了、其实没隔离"的
//! 假安全边界，故显式改为系统工具，并在失败时报警不回退。

use std::process::Command;

use windows_sys::Win32::Foundation::HANDLE;
use windows_sys::Win32::Security::{
    CreateWellKnownSid, SetTokenInformation, TOKEN_MANDATORY_LABEL, TokenIntegrityLevel,
    WinLowLabelSid,
};

/// SE_GROUP_INTEGRITY：令牌完整性 SID 属性。
const SE_GROUP_INTEGRITY: u32 = 0x20;
/// SECURITY_MAX_SID_SIZE（Windows 头文件口径）。
const MAX_SID_SIZE: usize = 68;

fn low_sid() -> Result<Vec<u8>, String> {
    let mut buf = [0u8; MAX_SID_SIZE];
    let mut size = MAX_SID_SIZE as u32;
    let ok = unsafe {
        CreateWellKnownSid(
            WinLowLabelSid,
            std::ptr::null_mut(),
            buf.as_mut_ptr() as *mut _,
            &mut size,
        )
    };
    if ok == 0 {
        return Err("CreateWellKnownSid(WinLowLabelSid) 失败".to_string());
    }
    Ok(buf[..size as usize].to_vec())
}

/// 把令牌完整性级别降到 Low。失败即报错，不回退。
pub fn set_low_integrity(token: HANDLE) -> Result<(), String> {
    let sid = low_sid()?;
    let label = TOKEN_MANDATORY_LABEL {
        Label: windows_sys::Win32::Security::SID_AND_ATTRIBUTES {
            Sid: sid.as_ptr() as *mut _,
            Attributes: SE_GROUP_INTEGRITY,
        },
    };
    let ok = unsafe {
        SetTokenInformation(
            token,
            TokenIntegrityLevel,
            &label as *const _ as *const _,
            std::mem::size_of::<TOKEN_MANDATORY_LABEL>() as u32,
        )
    };
    if ok == 0 {
        return Err(format!(
            "SetTokenInformation(TokenIntegrityLevel) 失败，Win32 错误码 {}",
            unsafe { windows_sys::Win32::Foundation::GetLastError() }
        ));
    }
    Ok(())
}

fn set_integrity(path: &str, level: &str) -> Result<(), String> {
    let out = Command::new("icacls.exe")
        .arg(path)
        .arg("/setintegritylevel")
        .arg(level)
        .output()
        .map_err(|e| format!("调用 icacls 失败: {e}"))?;
    if !out.status.success() {
        return Err(format!(
            "icacls {level} 失败（{path}）：{}{}",
            String::from_utf8_lossy(&out.stdout),
            String::from_utf8_lossy(&out.stderr)
        ));
    }
    Ok(())
}

/// 读取对象当前强制标签等级（L/M/H/S）；解析失败按 M 处理。
fn current_integrity(path: &str) -> String {
    let Ok(out) = Command::new("icacls.exe").arg(path).output() else {
        return "M".to_string();
    };
    let text = String::from_utf8_lossy(&out.stdout);
    for line in text.lines() {
        let lower = line.to_ascii_lowercase();
        if lower.contains("mandatory label") {
            if lower.contains("low mandatory") {
                return "L".to_string();
            }
            if lower.contains("high mandatory") {
                return "H".to_string();
            }
            if lower.contains("system mandatory") {
                return "S".to_string();
            }
        }
    }
    "M".to_string()
}

fn is_dir(path: &str) -> bool {
    std::fs::metadata(path).map(|m| m.is_dir()).unwrap_or(false)
}

fn level_spec(level: &str, dir: bool) -> String {
    if dir {
        format!("(OI)(CI){level}")
    } else {
        level.to_string()
    }
}

/// 一个目录的 Low 标签守卫；Drop 时把标签降回 Medium。
pub struct LabelGuard {
    path: String,
}

unsafe impl Send for LabelGuard {}

impl LabelGuard {
    /// 给目录（含子项）打 Low 强制标签（no-write-up）。
    pub fn apply(path: &str) -> Result<Self, String> {
        set_integrity(path, "(OI)(CI)L")?;
        Ok(LabelGuard {
            path: path.to_string(),
        })
    }
}

impl Drop for LabelGuard {
    fn drop(&mut self) {
        // 还原失败不能静默：至少留痕，避免让人误以为标签已回收。
        if let Err(e) = set_integrity(&self.path, "(OI)(CI)M") {
            eprintln!("[ihui-sandbox] 还原完整性标签失败: {e}");
        }
    }
}

/// 可写根内的局部禁写守卫：把子路径显式抬到 Medium，低完整性令牌对该对象
/// 失去写权限（no-write-up），宿主进程不受影响；Drop 时还原原等级。
pub struct DenyGuard {
    path: String,
    restore_level: String,
    dir: bool,
}

unsafe impl Send for DenyGuard {}

impl DenyGuard {
    pub fn apply(path: &str) -> Result<Self, String> {
        let dir = is_dir(path);
        let restore_level = current_integrity(path);
        set_integrity(path, &level_spec("M", dir))?;
        Ok(DenyGuard {
            path: path.to_string(),
            restore_level,
            dir,
        })
    }
}

impl Drop for DenyGuard {
    fn drop(&mut self) {
        if let Err(e) = set_integrity(&self.path, &level_spec(&self.restore_level, self.dir)) {
            eprintln!("[ihui-sandbox] 还原局部禁写标签失败: {e}");
        }
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
