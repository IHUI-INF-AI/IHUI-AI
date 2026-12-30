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

static RUNTIME_IDENTIFIER: OnceLock<String> = OnceLock::new();

/// 生产打包标识（仅进程内尚未注入运行期配置时作为兜底）。
const FALLBACK_IDENTIFIER: &str = "com.ihui.desktop";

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
        .unwrap_or(FALLBACK_IDENTIFIER)
}

pub(crate) fn is_set() -> bool {
    RUNTIME_IDENTIFIER.get().is_some()
}
