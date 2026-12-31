// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 运行期应用标识单一取源（dev / 生产隔离）。
//!
//! 由 `run()` 在 `tauri::generate_context!()` 之后尽早写入
//! `context.config().identifier`；所有需要落到 `%APPDATA%\{identifier}` 或
//! `%LOCALAPPDATA%\{identifier}` 的模块一律经此取值，禁止再写死生产标识。
//! 单测/极早期无上下文时回落到打包标识 `com.ihui.desktop`，保证既有行为不变。

use std::sync::OnceLock;

/// 生产打包标识（仅 release 构建与极早期无上下文时使用）。
pub(crate) const PROD_IDENTIFIER: &str = "com.ihui.desktop";
/// dev 构建标识（与 `tauri.dev.json` 保持同值；debug 构建运行期强制隔离到这一枚）。
pub(crate) const DEV_IDENTIFIER: &str = "com.ihui.desktop.dev";
/// 正式版二进制隔离自测标识：设置环境变量 `IHUI_DESKTOP_TEST_ISOLATION=1` 时，即使 release
/// 构建也改用这枚固定标识（独立单实例锁/数据目录/WebView 缓存），用于真实二进制冷启压测
/// 时不碰李总正在使用的生产客户端。
pub(crate) const TEST_IDENTIFIER: &str = "com.ihui.desktop.selftest";

pub(crate) fn test_isolation_active() -> bool {
    matches!(
        std::env::var("IHUI_DESKTOP_TEST_ISOLATION").as_deref(),
        Ok("1")
    )
}

/// 隔离自测标识：默认 `com.ihui.desktop.selftest`；多个会话并行压测时可用
/// `IHUI_DESKTOP_TEST_IDENTIFIER` 指定独立标识，避免单实例锁/WebView 缓存互相抢占。
pub(crate) fn test_isolation_identifier() -> String {
    if let Ok(raw) = std::env::var("IHUI_DESKTOP_TEST_IDENTIFIER") {
        let trimmed = raw.trim();
        let valid = !trimmed.is_empty()
            && trimmed != PROD_IDENTIFIER
            && trimmed != DEV_IDENTIFIER
            && trimmed
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_');
        if valid {
            return trimmed.to_string();
        }
    }
    TEST_IDENTIFIER.to_string()
}

/// 计算本次构建实际使用的运行期标识。
///
/// 2026-12-31 根治：部分调试/验证流程直接 `cargo build` / `tauri build --debug` 或手工运行
/// `ihui-desktop.exe`，没有带 `--config tauri.dev.json`，编译期烘焙的仍是生产标识。若 debug
/// 二进制带生产标识启动，`startup_guard::preflight` / single-instance 会把正在运行的生产
/// 客户端当成“已有实例”发送唤起消息，甚至当作僵尸清理。故 **debug 构建一律强制离开生产
/// 标识**：生产标识 → `com.ihui.desktop.dev`，其他自定义标识 → 追加 `.dev`（已是 `.dev`
/// 则保持原样），release 构建保持配置原值。锁名、日志、数据目录、WebView 缓存全部随
/// 运行期 `app.config().identifier` 一起分家。
pub(crate) fn effective_identifier(configured: &str, debug_build: bool) -> String {
    if !debug_build {
        return configured.to_string();
    }
    let trimmed = configured.trim();
    if trimmed.is_empty() || trimmed == PROD_IDENTIFIER {
        return DEV_IDENTIFIER.to_string();
    }
    if trimmed.ends_with(".dev") {
        return trimmed.to_string();
    }
    format!("{trimmed}.dev")
}

/// debug 兜底硬闸：运行期标识绝不允许等于生产标识。
pub(crate) fn debug_identity_is_safe(identifier: &str, debug_build: bool) -> bool {
    !debug_build || (!identifier.is_empty() && identifier != PROD_IDENTIFIER)
}

static RUNTIME_IDENTIFIER: OnceLock<String> = OnceLock::new();

pub(crate) fn set(identifier: &str) {
    if identifier.is_empty() {
        return;
    }
    let _ = RUNTIME_IDENTIFIER.set(identifier.to_string());
}

pub(crate) fn get() -> &'static str {
    RUNTIME_IDENTIFIER
        .get()
        .map(String::as_str)
        .unwrap_or(if cfg!(debug_assertions) {
            DEV_IDENTIFIER
        } else {
            PROD_IDENTIFIER
        })
}

pub(crate) fn is_set() -> bool {
    RUNTIME_IDENTIFIER.get().is_some()
}

/// 当前运行期标识对应的本地应用数据根目录（Windows `%LOCALAPPDATA%\<identifier>`）。
/// debug 构建的标识已被强制改为 dev，因此日志、投递收件箱、调试口文件、凭据种子等
/// 全部跟生产客户端分家，杜绝调试实例读写生产客户端目录或向其投递唤醒消息。
pub(crate) fn local_app_data_dir() -> Option<std::path::PathBuf> {
    let local = std::env::var_os("LOCALAPPDATA")?;
    if local.is_empty() {
        return None;
    }
    Some(std::path::PathBuf::from(local).join(get()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn debug_build_with_production_identifier_is_forced_to_dev() {
        assert_eq!(
            effective_identifier(PROD_IDENTIFIER, true),
            DEV_IDENTIFIER
        );
        assert_ne!(effective_identifier(PROD_IDENTIFIER, true), PROD_IDENTIFIER);
    }

    #[test]
    fn debug_build_with_dev_config_does_not_double_suffix() {
        assert_eq!(effective_identifier(DEV_IDENTIFIER, true), DEV_IDENTIFIER);
    }

    #[test]
    fn debug_build_custom_identifier_gets_dev_suffix() {
        assert_eq!(
            effective_identifier("com.example.desktop", true),
            "com.example.desktop.dev"
        );
    }

    #[test]
    fn debug_build_empty_identifier_falls_back_to_dev() {
        assert_eq!(effective_identifier("  ", true), DEV_IDENTIFIER);
    }

    #[test]
    fn release_build_keeps_configured_identifier() {
        assert_eq!(effective_identifier(PROD_IDENTIFIER, false), PROD_IDENTIFIER);
        assert_eq!(effective_identifier(DEV_IDENTIFIER, false), DEV_IDENTIFIER);
    }

    #[test]
    fn debug_identity_gate_rejects_production_identifier() {
        assert!(!debug_identity_is_safe(PROD_IDENTIFIER, true));
        assert!(debug_identity_is_safe(DEV_IDENTIFIER, true));
        assert!(debug_identity_is_safe(PROD_IDENTIFIER, false));
    }
}
