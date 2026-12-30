// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 跨重装自动登录凭据持久层(2026-12-29 立)。
//!
//! 生产桌面薄壳的登录凭据是 WebView2 里的 httpOnly `refresh_token` cookie;卸载时勾选
//! 「删除应用数据」或测试清理 `%LOCALAPPDATA%\com.ihui.desktop` 会把整棵 EBWebView 一起
//! 删掉,重装后只能重新登录。这里把每次登录/轮转返回的 refresh token 用 Windows DPAPI
//! (当前用户作用域 + 固定熵)加密后写到 `%APPDATA%\IHUI-AI\auth-recovery.dat`——该路径
//! 不在 `com.ihui.desktop` 目录下,卸载/重装默认不会删它。
//!
//! 重装后冷启动在「会话提示 Cookie 缺席」时取回它,按 body 方式向 `/auth/refresh` 换新
//! 凭据(服务端 Cookie 优先:正常有 Cookie 时请求体里的恢复令牌会被忽略,不会与 Cookie
//! 抢轮转)。显式登出/会话被服务端否定时同步清掉这份凭据。

use std::path::{Path, PathBuf};

/// 固定的 DPAPI 附加熵:同用户下其他程序即便拿到密文也无法直接解出明文。
const ENTROPY: &[u8] = b"IHUI-AI-AUTH-RECOVERY-V1";
/// refresh token 长度上界(防异常输入写爆小文件)。
const MAX_TOKEN_BYTES: usize = 8192;

/// 凭据文件名：生产沿用原名 `auth-recovery.dat`（保证老用户升级后可继续读取），
/// 其他运行期标识（debug 构建的 `com.ihui.desktop.dev` 等）使用隔离文件名，
/// 避免调试实例读取、轮转或清除生产客户端的恢复令牌。
fn recovery_filename(identifier: &str) -> String {
    if identifier == crate::app_identity::PROD_IDENTIFIER {
        return "auth-recovery.dat".to_string();
    }
    let safe: String = identifier
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || matches!(c, '-' | '_') { c } else { '-' })
        .collect();
    let suffix = if safe.trim_matches('-').is_empty() { "dev".to_string() } else { safe };
    format!("auth-recovery-{suffix}.dat")
}

/// 凭据文件默认路径:生产 `%APPDATA%\IHUI-AI\auth-recovery.dat`；dev 为隔离文件名。
fn default_recovery_path() -> Result<PathBuf, String> {
    #[cfg(windows)]
    {
        let appdata = std::env::var_os("APPDATA")
            .filter(|v| !v.is_empty())
            .ok_or_else(|| "APPDATA 环境变量未设置".to_string())?;
        Ok(PathBuf::from(appdata)
            .join("IHUI-AI")
            .join(recovery_filename(crate::app_identity::get())))
    }
    #[cfg(not(windows))]
    {
        Err("跨重装登录凭据仅支持 Windows(DPAPI)".to_string())
    }
}

#[cfg(windows)]
fn dpapi_protect(plain: &[u8]) -> Result<Vec<u8>, String> {
    use windows::Win32::Foundation::{HLOCAL, LocalFree};
    use windows::Win32::Security::Cryptography::{
        CryptProtectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    unsafe {
        let input = CRYPT_INTEGER_BLOB {
            cbData: plain.len() as u32,
            pbData: plain.as_ptr() as *mut u8,
        };
        let entropy = CRYPT_INTEGER_BLOB {
            cbData: ENTROPY.len() as u32,
            pbData: ENTROPY.as_ptr() as *mut u8,
        };
        let mut output = CRYPT_INTEGER_BLOB::default();
        CryptProtectData(
            &input,
            None,
            Some(&entropy),
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )
        .map_err(|e| format!("CryptProtectData: {e}"))?;
        let out = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        let _ = LocalFree(Some(HLOCAL(output.pbData.cast())));
        Ok(out)
    }
}

#[cfg(windows)]
fn dpapi_unprotect(blob: &[u8]) -> Result<Vec<u8>, String> {
    use windows::Win32::Foundation::{HLOCAL, LocalFree};
    use windows::Win32::Security::Cryptography::{
        CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    unsafe {
        let input = CRYPT_INTEGER_BLOB {
            cbData: blob.len() as u32,
            pbData: blob.as_ptr() as *mut u8,
        };
        let entropy = CRYPT_INTEGER_BLOB {
            cbData: ENTROPY.len() as u32,
            pbData: ENTROPY.as_ptr() as *mut u8,
        };
        let mut output = CRYPT_INTEGER_BLOB::default();
        CryptUnprotectData(
            &input,
            None,
            Some(&entropy),
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )
        .map_err(|e| format!("CryptUnprotectData: {e}"))?;
        let out = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        let _ = LocalFree(Some(HLOCAL(output.pbData.cast())));
        Ok(out)
    }
}

/// 写入指定路径(测试与命令共用实现)。
fn write_to(path: &Path, token: &str) -> Result<bool, String> {
    let token = token.trim();
    if token.is_empty() {
        return clear_at(path);
    }
    if token.len() > MAX_TOKEN_BYTES {
        return Err(format!("refresh token 过长({} 字节)", token.len()));
    }
    #[cfg(windows)]
    {
        let sealed = dpapi_protect(token.as_bytes())?;
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir).map_err(|e| format!("创建目录失败: {e}"))?;
        }
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        // 唯一临时文件名：多窗口同时写不会抢同一个 .tmp；写入后原子替换目标
        // （Rust 在 Windows 用 MoveFileExW + MOVEFILE_REPLACE_EXISTING），不再先删旧文件，
        // 避免中途崩溃/断电把上一份可用恢复凭据弄丢。
        let tmp = path.with_extension(format!("dat.tmp-{}-{stamp}", std::process::id()));
        std::fs::write(&tmp, &sealed).map_err(|e| format!("写临时文件失败: {e}"))?;
        std::fs::rename(&tmp, path).map_err(|e| {
            let _ = std::fs::remove_file(&tmp);
            format!("落盘失败: {e}")
        })?;
        Ok(true)
    }
    #[cfg(not(windows))]
    {
        let _ = path;
        Err("跨重装登录凭据仅支持 Windows(DPAPI)".to_string())
    }
}

/// 读取指定路径;文件不存在/解不开(密钥换人、文件损坏)一律返回 None(按无凭据处理)。
fn read_from(path: &Path) -> Option<String> {
    #[cfg(windows)]
    {
        let blob = std::fs::read(path).ok()?;
        let plain = dpapi_unprotect(&blob).ok()?;
        let token = String::from_utf8(plain).ok()?;
        let token = token.trim().to_string();
        if token.is_empty() {
            None
        } else {
            Some(token)
        }
    }
    #[cfg(not(windows))]
    {
        let _ = path;
        None
    }
}

/// 清除指定路径;返回是否确实删掉了文件。
fn clear_at(path: &Path) -> Result<bool, String> {
    match std::fs::remove_file(path) {
        Ok(()) => Ok(true),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(format!("删除凭据失败: {e}")),
    }
}

/// 读取恢复凭据(无文件/解密失败/非 Windows → None,绝不抛给前端阻断登录)。
pub fn read() -> Option<String> {
    let path = default_recovery_path().ok()?;
    read_from(&path)
}

/// 写入恢复凭据(由每次登录/刷新成功后的前端调用)。
pub fn write(token: &str) -> Result<bool, String> {
    let path = default_recovery_path()?;
    write_to(&path, token)
}

/// 清除恢复凭据(显式登出/会话失效时调用)。
pub fn clear() -> Result<bool, String> {
    let path = default_recovery_path()?;
    clear_at(&path)
}

// ==================== Tauri 命令(远程页只允许这三条窄口,见 build.rs / capabilities) ====================

#[tauri::command]
pub fn auth_recovery_read() -> Result<Option<String>, String> {
    Ok(read())
}

#[tauri::command]
pub fn auth_recovery_write(token: String) -> Result<bool, String> {
    write(&token)
}

#[tauri::command]
pub fn auth_recovery_clear() -> Result<bool, String> {
    clear()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_path(tag: &str) -> PathBuf {
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        std::env::temp_dir().join(format!("ihui-auth-recovery-{tag}-{stamp}")).join("auth-recovery.dat")
    }

    #[test]
    fn write_read_clear_roundtrip() {
        #[cfg(windows)]
        {
            let path = temp_path("roundtrip");
            assert!(read_from(&path).is_none());
            assert_eq!(write_to(&path, "rt-sample-token-123").unwrap(), true);
            assert_eq!(read_from(&path).as_deref(), Some("rt-sample-token-123"));
            // 密文不得包含明文令牌。
            let raw = std::fs::read(&path).unwrap();
            assert!(!raw.windows(11).any(|w| w == b"rt-sample-t"));
            // 二次写入覆盖为新值(轮转同步)。
            assert_eq!(write_to(&path, "rt-rotated-token-456").unwrap(), true);
            assert_eq!(read_from(&path).as_deref(), Some("rt-rotated-token-456"));
            assert_eq!(clear_at(&path).unwrap(), true);
            assert!(read_from(&path).is_none());
            assert_eq!(clear_at(&path).unwrap(), false);
            let _ = std::fs::remove_dir_all(path.parent().unwrap());
        }
    }

    #[test]
    fn recovery_filename_keeps_prod_path_and_isolates_dev() {
        assert_eq!(
            recovery_filename(crate::app_identity::PROD_IDENTIFIER),
            "auth-recovery.dat"
        );
        let dev = recovery_filename(crate::app_identity::DEV_IDENTIFIER);
        assert_ne!(dev, "auth-recovery.dat");
        assert!(dev.starts_with("auth-recovery-"));
        assert!(dev.ends_with(".dat"));
        assert!(!dev.contains('/') && !dev.contains('\\'));
    }

    #[test]
    fn empty_token_write_clears_and_corrupt_file_reads_none() {
        #[cfg(windows)]
        {
            let path = temp_path("edge");
            write_to(&path, "rt-token").unwrap();
            assert_eq!(write_to(&path, "   ").unwrap(), true);
            assert!(read_from(&path).is_none());
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(&path, b"not-a-dpapi-blob").unwrap();
            assert!(read_from(&path).is_none());
            let _ = std::fs::remove_dir_all(path.parent().unwrap());
        }
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
