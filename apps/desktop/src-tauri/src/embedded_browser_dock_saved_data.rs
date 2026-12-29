// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


//! 停靠浏览器已保存的自动填充与密码：逐条查看、解密查看与删除。
//!
//! WebView2 公开接口只提供「全部清除」，没有逐条枚举/删除能力；这里直接读取停靠浏览器
//! 专属 profile 的 `Login Data` / `Web Data` 资料库，写入前使用 SQLite 忙等待并开启外键级联，
//! 不改动主应用登录态与站点登录 Cookie。

use base64::Engine;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

const PROFILE_DIR: &str = "builtin-browser-profile";
const DEFAULT_DIR: &str = "Default";
const CHROME_EPOCH_OFFSET_SECS: i64 = 11_644_473_600;

fn dock_default_dir(app: &AppHandle) -> Option<PathBuf> {
    Some(
        app.path()
            .app_local_data_dir()
            .ok()?
            .join(PROFILE_DIR)
            .join("dock-profile")
            .join("EBWebView")
            .join(DEFAULT_DIR),
    )
}

fn chromium_micros_to_unix_ms(value: i64) -> Option<u64> {
    if value <= 0 {
        return None;
    }
    let secs = value / 1_000_000 - CHROME_EPOCH_OFFSET_SECS;
    if secs <= 0 {
        return None;
    }
    Some((secs as u64) * 1000)
}

struct TempDirGuard(PathBuf);

impl Drop for TempDirGuard {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn unique_temp_dir() -> PathBuf {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    std::env::temp_dir().join(format!("ihui-dock-saved-{}-{nanos}", std::process::id()))
}

/// 把资料库（含回滚日志/预写日志）复制到临时目录再读，避免浏览器占库导致只读失败或读到半写页。
fn read_conn_from_copy(src: &Path) -> Result<Option<(TempDirGuard, Connection)>, String> {
    if !src.exists() {
        return Ok(None);
    }
    let dir = unique_temp_dir();
    std::fs::create_dir_all(&dir).map_err(|e| format!("创建临时资料目录失败: {e}"))?;
    let guard = TempDirGuard(dir.clone());
    let dst = dir.join("db.sqlite");
    std::fs::copy(src, &dst).map_err(|e| format!("复制浏览器资料库失败: {e}"))?;
    for suffix in ["-journal", "-wal", "-shm"] {
        let side = PathBuf::from(format!("{}{suffix}", src.to_string_lossy()));
        if side.exists() {
            let _ = std::fs::copy(&side, PathBuf::from(format!("{}{suffix}", dst.to_string_lossy())));
        }
    }
    let conn = Connection::open(&dst).map_err(|e| format!("打开浏览器资料库失败: {e}"))?;
    conn.busy_timeout(Duration::from_millis(1500))
        .map_err(|e| format!("设置资料库等待时间失败: {e}"))?;
    Ok(Some((guard, conn)))
}

fn table_exists(conn: &Connection, name: &str) -> Result<bool, String> {
    let found: Option<i64> = conn
        .query_row(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1 LIMIT 1",
            params![name],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("读取资料库表清单失败: {e}"))?;
    Ok(found.is_some())
}

fn list_passwords(profile_dir: &Path) -> Result<Vec<Value>, String> {
    let db_path = profile_dir.join("Login Data");
    let Some((_guard, conn)) = read_conn_from_copy(&db_path)? else {
        return Ok(Vec::new());
    };
    if !table_exists(&conn, "logins")? {
        return Ok(Vec::new());
    }
    let mut stmt = conn
        .prepare(
            "SELECT id, COALESCE(origin_url, ''), COALESCE(username_value, ''), \
                    COALESCE(date_last_used, 0), COALESCE(date_created, 0) \
             FROM logins \
             WHERE blacklisted_by_user = 0 \
               AND (length(password_value) > 0 OR length(username_value) > 0) \
             ORDER BY date_last_used DESC, date_created DESC LIMIT 300",
        )
        .map_err(|e| format!("读取已保存密码失败: {e}"))?;
    let rows = stmt
        .query_map([], |row| {
            let id: i64 = row.get(0)?;
            let origin_url: String = row.get(1)?;
            let username: String = row.get(2)?;
            let last_used: i64 = row.get(3)?;
            let created: i64 = row.get(4)?;
            let last_used_ms =
                chromium_micros_to_unix_ms(last_used).or_else(|| chromium_micros_to_unix_ms(created));
            Ok(json!({
                "id": id,
                "originUrl": origin_url,
                "username": username,
                "lastUsedMs": last_used_ms,
            }))
        })
        .map_err(|e| format!("查询已保存密码失败: {e}"))?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("读取已保存密码行失败: {e}"))
}

fn list_autofill(profile_dir: &Path) -> Result<Vec<Value>, String> {
    let db_path = profile_dir.join("Web Data");
    let Some((_guard, conn)) = read_conn_from_copy(&db_path)? else {
        return Ok(Vec::new());
    };
    if !table_exists(&conn, "autofill")? {
        return Ok(Vec::new());
    }
    let mut stmt = conn
        .prepare(
            "SELECT COALESCE(name, ''), COALESCE(value, ''), COALESCE(count, 0), \
                    COALESCE(date_last_used, 0), COALESCE(date_created, 0) \
             FROM autofill \
             WHERE length(COALESCE(value, '')) > 0 \
             ORDER BY date_last_used DESC, count DESC LIMIT 300",
        )
        .map_err(|e| format!("读取自动填充记录失败: {e}"))?;
    let rows = stmt
        .query_map([], |row| {
            let name: String = row.get(0)?;
            let value: String = row.get(1)?;
            let count: i64 = row.get(2)?;
            let last_used: i64 = row.get(3)?;
            let created: i64 = row.get(4)?;
            let last_used_ms =
                chromium_micros_to_unix_ms(last_used).or_else(|| chromium_micros_to_unix_ms(created));
            Ok(json!({
                "name": name,
                "value": value,
                "count": count,
                "lastUsedMs": last_used_ms,
            }))
        })
        .map_err(|e| format!("查询自动填充记录失败: {e}"))?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("读取自动填充记录行失败: {e}"))
}

fn local_state_aes_key(profile_dir: &Path) -> Result<Vec<u8>, String> {
    let state_path = profile_dir
        .parent()
        .ok_or_else(|| "定位浏览器 Local State 失败".to_string())?
        .join("Local State");
    let text = std::fs::read_to_string(&state_path)
        .map_err(|e| format!("读取浏览器加密配置失败: {e}"))?;
    let data: Value = serde_json::from_str(&text)
        .map_err(|e| format!("解析浏览器加密配置失败: {e}"))?;
    let encoded = data["os_crypt"]["encrypted_key"]
        .as_str()
        .ok_or_else(|| "浏览器加密配置缺少主密钥".to_string())?;
    let raw = base64::engine::general_purpose::STANDARD
        .decode(encoded)
        .map_err(|e| format!("解码浏览器主密钥失败: {e}"))?;
    let blob = raw
        .strip_prefix(b"DPAPI")
        .ok_or_else(|| "浏览器主密钥缺少 DPAPI 前缀".to_string())?;
    crate::checkin_capture::dpapi_unprotect(blob)
}

fn decrypt_password_blob(profile_dir: &Path, blob: &[u8]) -> Result<String, String> {
    if blob.starts_with(b"v10") {
        let key = local_state_aes_key(profile_dir)?;
        let (nonce, cipher) = crate::checkin_capture::split_v10_blob(blob)
            .ok_or_else(|| "密码密文格式无法识别".to_string())?;
        let plain = crate::checkin_capture::aes256gcm_decrypt(&key, nonce, cipher)
            .ok_or_else(|| "密码解密失败".to_string())?;
        return String::from_utf8(plain).map_err(|_| "密码内容不是有效文本".to_string());
    }
    if blob.starts_with(b"v20") {
        return Err("这条密码使用系统应用绑定加密，暂不支持查看；可删除后重新登录保存".to_string());
    }
    let plain = crate::checkin_capture::dpapi_unprotect(blob)?;
    String::from_utf8(plain).map_err(|_| "密码内容不是有效文本".to_string())
}

fn reveal_password(profile_dir: &Path, id: i64) -> Result<String, String> {
    let db_path = profile_dir.join("Login Data");
    let Some((_guard, conn)) = read_conn_from_copy(&db_path)? else {
        return Err("未找到已保存的登录数据".to_string());
    };
    if !table_exists(&conn, "logins")? {
        return Err("未找到已保存的登录数据".to_string());
    }
    let blob: Option<Vec<u8>> = conn
        .query_row(
            "SELECT password_value FROM logins WHERE id = ?1 AND blacklisted_by_user = 0",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("读取该条密码失败: {e}"))?;
    let blob = blob.ok_or_else(|| "未找到该条已保存密码".to_string())?;
    if blob.is_empty() {
        return Err("该条记录没有可查看的密码".to_string());
    }
    decrypt_password_blob(profile_dir, &blob)
}

fn delete_password(profile_dir: &Path, id: i64) -> Result<(), String> {
    let db_path = profile_dir.join("Login Data");
    if !db_path.exists() {
        return Err("未找到已保存的登录数据".to_string());
    }
    let mut conn =
        Connection::open(&db_path).map_err(|e| format!("打开已保存密码资料库失败: {e}"))?;
    conn.busy_timeout(Duration::from_millis(200))
        .map_err(|e| format!("设置资料库等待时间失败: {e}"))?;
    conn.execute_batch("PRAGMA foreign_keys = ON;")
        .map_err(|e| format!("启用资料库外键约束失败: {e}"))?;
    let tx = conn
        .transaction()
        .map_err(|e| format!("开始删除密码事务失败: {e}"))?;
    let changed = tx
        .execute("DELETE FROM logins WHERE id = ?1", params![id])
        .map_err(|e| format!("删除已保存密码失败: {e}"))?;
    if changed == 0 {
        return Err("未找到该条已保存密码，可能已被删除".to_string());
    }
    let _ = tx.execute(
        "DELETE FROM insecure_credentials WHERE parent_id = ?1",
        params![id],
    );
    tx.commit()
        .map_err(|e| format!("保存删除密码结果失败: {e}"))?;
    Ok(())
}

fn delete_autofill(profile_dir: &Path, name: &str, value: &str) -> Result<(), String> {
    let db_path = profile_dir.join("Web Data");
    if !db_path.exists() {
        return Err("未找到自动填充资料库".to_string());
    }
    let mut conn =
        Connection::open(&db_path).map_err(|e| format!("打开自动填充资料库失败: {e}"))?;
    conn.busy_timeout(Duration::from_millis(200))
        .map_err(|e| format!("设置资料库等待时间失败: {e}"))?;
    let tx = conn
        .transaction()
        .map_err(|e| format!("开始删除自动填充事务失败: {e}"))?;
    let changed = tx
        .execute(
            "DELETE FROM autofill WHERE name = ?1 AND value = ?2",
            params![name, value],
        )
        .map_err(|e| format!("删除自动填充记录失败: {e}"))?;
    if changed == 0 {
        return Err("未找到该条自动填充记录，可能已被删除".to_string());
    }
    tx.commit()
        .map_err(|e| format!("保存删除自动填充结果失败: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_saved_data_list(app: AppHandle) -> Result<Value, String> {
    let dir = dock_default_dir(&app).ok_or_else(|| "获取停靠浏览器资料目录失败".to_string())?;
    let passwords = list_passwords(&dir)?;
    let autofill = list_autofill(&dir)?;
    Ok(json!({
        "ok": true,
        "passwords": passwords,
        "autofill": autofill,
    }))
}

#[tauri::command]
pub fn embedded_browser_dock_saved_password_reveal(app: AppHandle, id: i64) -> Result<Value, String> {
    let dir = dock_default_dir(&app).ok_or_else(|| "获取停靠浏览器资料目录失败".to_string())?;
    let password = reveal_password(&dir, id)?;
    Ok(json!({ "ok": true, "password": password }))
}

/// 停靠浏览器 WebView2 退出时需要一点时间释放 SQLite 独占锁；在限定时间内对
/// “database is locked”做短间隔重试，其他错误立即返回。
fn retry_while_locked<T>(mut op: impl FnMut() -> Result<T, String>) -> Result<T, String> {
    const ATTEMPTS: u32 = 60;
    let mut last_err = String::new();
    for attempt in 0..ATTEMPTS {
        match op() {
            Ok(value) => return Ok(value),
            Err(err) => {
                let locked = err.to_ascii_lowercase().contains("locked");
                last_err = err;
                if !locked || attempt + 1 == ATTEMPTS {
                    return Err(last_err);
                }
                std::thread::sleep(Duration::from_millis(100));
            }
        }
    }
    Err(last_err)
}

async fn delete_with_dock_suspended<T, F>(app: &AppHandle, op: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnMut() -> Result<T, String> + Send + 'static,
{
    let resume = crate::embedded_browser_dock::suspend_dock_for_profile_write(app);
    let outcome = tauri::async_runtime::spawn_blocking(move || retry_while_locked(op)).await;
    let resume_app = app.clone();
    let _ = tauri::async_runtime::spawn_blocking(move || {
        crate::embedded_browser_dock::resume_dock_after_profile_write(&resume_app, resume)
    })
    .await;
    outcome.map_err(|e| format!("写入停靠浏览器资料库任务失败: {e}"))?
}

#[tauri::command]
pub async fn embedded_browser_dock_saved_password_delete(app: AppHandle, id: i64) -> Result<Value, String> {
    let dir = dock_default_dir(&app).ok_or_else(|| "获取停靠浏览器资料目录失败".to_string())?;
    let op_dir = dir.clone();
    delete_with_dock_suspended(&app, move || delete_password(&op_dir, id)).await?;
    log::info!("[embedded-browser-dock] 已删除一条已保存密码 id={id}");
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub async fn embedded_browser_dock_saved_autofill_delete(
    app: AppHandle,
    name: String,
    value: String,
) -> Result<Value, String> {
    let dir = dock_default_dir(&app).ok_or_else(|| "获取停靠浏览器资料目录失败".to_string())?;
    let op_dir = dir.clone();
    delete_with_dock_suspended(&app, move || delete_autofill(&op_dir, &name, &value)).await?;
    log::info!("[embedded-browser-dock] 已删除一条自动填充记录");
    Ok(json!({ "ok": true }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_profile() -> (TempDirGuard, PathBuf) {
        let root = unique_temp_dir();
        let dir = root.join("EBWebView").join("Default");
        std::fs::create_dir_all(&dir).unwrap();
        (TempDirGuard(root), dir)
    }

    fn seed_login_db(profile_dir: &Path) {
        let conn = Connection::open(profile_dir.join("Login Data")).unwrap();
        conn.execute_batch(
            "CREATE TABLE logins (origin_url TEXT, username_value TEXT, password_value BLOB, \
                blacklisted_by_user INTEGER NOT NULL DEFAULT 0, date_created INTEGER NOT NULL DEFAULT 0, \
                date_last_used INTEGER NOT NULL DEFAULT 0, id INTEGER PRIMARY KEY AUTOINCREMENT); \
             CREATE TABLE insecure_credentials (parent_id INTEGER REFERENCES logins(id) ON DELETE CASCADE, \
                insecurity_type INTEGER NOT NULL, create_time INTEGER NOT NULL);",
        )
        .unwrap();
        conn.execute(
            "INSERT INTO logins (origin_url, username_value, password_value, date_created, date_last_used) \
             VALUES ('https://example.com/login', 'alice', X'76313000', 13380000000000000, 13380000000000000)",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO logins (origin_url, username_value, password_value, blacklisted_by_user) \
             VALUES ('https://never.example', '', X'', 1)",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO insecure_credentials (parent_id, insecurity_type, create_time) VALUES (1, 1, 1)",
            [],
        )
        .unwrap();
    }

    fn seed_web_data(profile_dir: &Path) {
        let conn = Connection::open(profile_dir.join("Web Data")).unwrap();
        conn.execute_batch(
            "CREATE TABLE autofill (name TEXT, value TEXT, date_created INTEGER DEFAULT 0, \
                date_last_used INTEGER DEFAULT 0, count INTEGER DEFAULT 1);",
        )
        .unwrap();
        conn.execute(
            "INSERT INTO autofill (name, value, date_created, date_last_used, count) \
             VALUES ('email', 'alice@example.com', 13380000000000000, 13380000000000000, 2)",
            [],
        )
        .unwrap();
    }

    #[test]
    fn chromium_time_converts_to_unix_ms() {
        let micros = (CHROME_EPOCH_OFFSET_SECS + 1_700_000_000) * 1_000_000;
        assert_eq!(chromium_micros_to_unix_ms(micros), Some(1_700_000_000_000));
        assert_eq!(chromium_micros_to_unix_ms(0), None);
    }

    #[test]
    fn lists_and_deletes_saved_password_and_autofill() {
        let (_guard, dir) = temp_profile();
        seed_login_db(&dir);
        seed_web_data(&dir);

        let passwords = list_passwords(&dir).unwrap();
        assert_eq!(passwords.len(), 1);
        assert_eq!(passwords[0]["username"], "alice");
        assert_eq!(passwords[0]["originUrl"], "https://example.com/login");

        let autofill = list_autofill(&dir).unwrap();
        assert_eq!(autofill.len(), 1);
        assert_eq!(autofill[0]["name"], "email");

        let id = passwords[0]["id"].as_i64().unwrap();
        delete_password(&dir, id).unwrap();
        assert!(list_passwords(&dir).unwrap().is_empty());
        let check = Connection::open(dir.join("Login Data")).unwrap();
        let children: i64 = check
            .query_row("SELECT COUNT(*) FROM insecure_credentials", [], |r| r.get(0))
            .unwrap();
        assert_eq!(children, 0);

        delete_autofill(&dir, "email", "alice@example.com").unwrap();
        assert!(list_autofill(&dir).unwrap().is_empty());
    }

    #[test]
    fn retries_database_locked_but_not_other_errors() {
        let mut calls = 0;
        let result = retry_while_locked(|| {
            calls += 1;
            if calls < 3 {
                Err("保存删除密码结果失败: database is locked".to_string())
            } else {
                Ok("ok")
            }
        });
        assert_eq!(result.unwrap(), "ok");
        assert_eq!(calls, 3);

        let mut other_calls = 0;
        let other = retry_while_locked::<()>(|| {
            other_calls += 1;
            Err("未找到该条已保存密码".to_string())
        });
        assert!(other.is_err());
        assert_eq!(other_calls, 1);
    }

    #[test]
    fn missing_databases_return_empty_lists() {
        let (_guard, dir) = temp_profile();
        assert!(list_passwords(&dir).unwrap().is_empty());
        assert!(list_autofill(&dir).unwrap().is_empty());
    }
}