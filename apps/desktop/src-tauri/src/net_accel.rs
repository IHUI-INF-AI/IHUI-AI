// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

//! 「网络加速 · 8K」本机托管（桌面端独占，2026-12-26）。
//!
//! 用户在「设置 → 客户端」点一次开关，桌面端自己把整条链路拉起来，不需要用户装
//! Python / Node / 任何代理软件：
//!   1. 调内置 Node 跑 `resources/net-accel/setup.cjs`（生成本机专属 CA + 叶子证书、
//!      免费注册用户自己的 WARP 身份、生成 mihomo 配置与 40 个通道端口）；
//!   2. 把本机 CA 静默装进「当前用户受信任根证书」（crypt32，不走会弹框的 certutil）；
//!   3. 用随包分发的 `mihomo.exe`（本地配置 `mihomo.yaml`）与 `accel.cjs`（本地 8K
//!      加速器）起两个隐藏子进程，并在启动时清掉上次遗留的同名进程；
//!   4. 把 Windows 系统代理（HKCU Internet Settings）指向 `127.0.0.1:17890`，并备份原值；
//! 关闭时反向执行：停子进程 + 还原系统代理原值（证书保留，下次复用）。
//! 应用退出（`RunEvent::Exit`）同样还原系统代理，避免把用户网络留在死端口上；
//! 但保留「上次是开启态」的标记，下次启动自动恢复。
//!
//! 边界：只绑 127.0.0.1；端口 17890/19090/18899/35500-35539 与生产 WarpMihomo 错开；
//! 所有派生进程 `CREATE_NO_WINDOW`（仓库 §0a 16 铁律）；不下载/不执行任何外部脚本。

use serde::{Deserialize, Serialize};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager};

/// 混合代理端口（系统代理指向它）
pub const MIXED_PORT: u16 = 17890;
/// mihomo 控制接口端口（只读探活）
pub const API_PORT: u16 = 19090;
/// 本地 8K 加速器监听端口（mihomo 把 googlevideo 流量送进来）
pub const ACCEL_PORT: u16 = 18899;
/// 节点专属端口起点（40 条通道，一节点一端口）
pub const SLOT_BASE: u16 = 35500;
/// 免费 WARP 身份目标数量
const WANT_IDS: u32 = 12;
/// 至少要有这么多身份才允许启用
const MIN_IDS: u32 = 6;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetAccelStatus {
    /// 是否支持托管（目前只在 Windows 实现）
    pub supported: bool,
    /// 用户上次是否开启（跨启动保留）
    pub enabled: bool,
    /// 链路是否真的在跑（子进程活着 + 系统代理指向我们）
    pub running: bool,
    /// idle | preparing | starting | running | stopping | error
    pub phase: String,
    /// 进度/错误的人话说明
    pub message: String,
    pub mixed_port: u16,
    pub api_port: u16,
    pub accel_port: u16,
    /// 系统代理当前是否指向本机加速端口
    pub system_proxy: bool,
}

impl NetAccelStatus {
    fn idle() -> Self {
        NetAccelStatus {
            supported: cfg!(windows),
            enabled: false,
            running: false,
            phase: "idle".into(),
            message: String::new(),
            mixed_port: MIXED_PORT,
            api_port: API_PORT,
            accel_port: ACCEL_PORT,
            system_proxy: false,
        }
    }
}

fn state_slot() -> &'static Mutex<NetAccelStatus> {
    static STATE: OnceLock<Mutex<NetAccelStatus>> = OnceLock::new();
    STATE.get_or_init(|| Mutex::new(NetAccelStatus::idle()))
}

fn read_state() -> NetAccelStatus {
    state_slot().lock().unwrap_or_else(|e| e.into_inner()).clone()
}

fn write_state(f: impl FnOnce(&mut NetAccelStatus)) {
    let mut g = state_slot().lock().unwrap_or_else(|e| e.into_inner());
    f(&mut g);
}

fn set_phase(phase: &str, msg: impl Into<String>) {
    let msg = msg.into();
    write_state(|s| {
        s.phase = phase.to_string();
        s.message = msg;
        s.running = phase == "running";
    });
}

// ---------- 路径 ----------

/// 数据目录：`%LOCALAPPDATA%\IHUI\net-accel`（不放仓库、不放安装目录，升级不丢身份/证书）。
pub fn data_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    base.join("IHUI").join("net-accel")
}

/// 资源目录：安装包 `resource_dir()/net-accel`；开发态回落到源码树 `resources/net-accel`。
fn resource_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(dir) = app.path().resource_dir() {
        let p = dir.join("net-accel");
        if p.is_dir() {
            return Some(p);
        }
    }
    let dev = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join("net-accel");
    if dev.is_dir() {
        return Some(dev);
    }
    None
}

// ---------- 隐藏子进程（复用 device_executor 的实现，不另写第二份） ----------

use crate::device_executor::{find_node, hidden_command};

fn kill_pid(pid: u32) {
    if pid == 0 {
        return;
    }
    let _ = hidden_command("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

fn read_pids(data: &Path) -> (Option<u32>, Option<u32>) {
    let Ok(raw) = std::fs::read_to_string(data.join("pids.json")) else {
        return (None, None);
    };
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return (None, None);
    };
    (
        v.get("mihomo").and_then(|x| x.as_u64()).map(|x| x as u32),
        v.get("accel").and_then(|x| x.as_u64()).map(|x| x as u32),
    )
}

fn write_pids(data: &Path, mihomo: Option<u32>, accel: Option<u32>) {
    let _ = std::fs::write(
        data.join("pids.json"),
        serde_json::json!({ "mihomo": mihomo, "accel": accel }).to_string(),
    );
}

/// 清掉上一次留下的子进程（pid 来自我们自己的 pids.json，只动这两个 pid）。
fn kill_recorded(data: &Path) {
    let (m, a) = read_pids(data);
    if let Some(p) = a {
        kill_pid(p);
    }
    if let Some(p) = m {
        kill_pid(p);
    }
    let _ = std::fs::remove_file(data.join("pids.json"));
}

fn port_open(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, Duration::from_millis(400)).is_ok()
}

fn port_free(port: u16) -> bool {
    TcpListener::bind(("127.0.0.1", port)).is_ok()
}

fn wait_port(port: u16, secs: u64) -> bool {
    let start = Instant::now();
    while start.elapsed() < Duration::from_secs(secs) {
        if port_open(port) {
            return true;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    false
}

// ---------- Windows 系统代理 / CA ----------

#[cfg(windows)]
mod win {
    use std::ffi::c_void;
    use std::path::Path;
    use winreg::enums::*;
    use winreg::RegKey;

    const INET_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Internet Settings";

    #[derive(serde::Serialize, serde::Deserialize)]
    pub struct ProxyBackup {
        pub enable: u32,
        pub server: String,
        pub over: String,
        pub pac: String,
    }

    /// 读当前系统代理（备份用）
    pub fn read_proxy() -> ProxyBackup {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let key = match hkcu.open_subkey_with_flags(INET_KEY, KEY_READ) {
            Ok(k) => k,
            Err(_) => {
                return ProxyBackup {
                    enable: 0,
                    server: String::new(),
                    over: String::new(),
                    pac: String::new(),
                }
            }
        };
        ProxyBackup {
            enable: key.get_value::<u32, _>("ProxyEnable").unwrap_or(0),
            server: key.get_value::<String, _>("ProxyServer").unwrap_or_default(),
            over: key.get_value::<String, _>("ProxyOverride").unwrap_or_default(),
            pac: key.get_value::<String, _>("AutoConfigURL").unwrap_or_default(),
        }
    }

    fn write_values(enable: u32, server: &str, over: &str, pac: &str) -> Result<(), String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let key = hkcu
            .open_subkey_with_flags(INET_KEY, KEY_READ | KEY_WRITE)
            .map_err(|e| format!("打开系统代理设置失败: {e}"))?;
        key.set_value("ProxyEnable", &enable)
            .map_err(|e| format!("写系统代理开关失败: {e}"))?;
        if server.is_empty() {
            let _ = key.delete_value("ProxyServer");
        } else {
            key.set_value("ProxyServer", &server)
                .map_err(|e| format!("写系统代理地址失败: {e}"))?;
        }
        if over.is_empty() {
            let _ = key.delete_value("ProxyOverride");
        } else {
            let _ = key.set_value("ProxyOverride", &over);
        }
        if pac.is_empty() {
            let _ = key.delete_value("AutoConfigURL");
        } else {
            let _ = key.set_value("AutoConfigURL", &pac);
        }
        notify_wininet();
        Ok(())
    }

    /// 把系统代理指向本机加速端口（首次调用前把原值落到 backup 文件）
    pub fn enable_system_proxy(data: &Path, port: u16) -> Result<(), String> {
        let backup_path = data.join("proxy-backup.json");
        if !backup_path.exists() {
            let b = read_proxy();
            let txt = serde_json::to_string(&b).map_err(|e| e.to_string())?;
            std::fs::write(&backup_path, txt).map_err(|e| format!("备份系统代理失败: {e}"))?;
        }
        write_values(
            1,
            &format!("127.0.0.1:{port}"),
            "localhost;127.*;10.*;192.168.*;<local>",
            "",
        )
    }

    /// 还原系统代理原值（没备份就只把开关关掉，不猜别的值）
    pub fn restore_system_proxy(data: &Path) {
        let backup_path = data.join("proxy-backup.json");
        let restored = std::fs::read_to_string(&backup_path)
            .ok()
            .and_then(|t| serde_json::from_str::<ProxyBackup>(&t).ok());
        match restored {
            Some(b) => {
                let _ = write_values(b.enable, &b.server, &b.over, &b.pac);
                let _ = std::fs::remove_file(&backup_path);
            }
            None => {
                // 没备份：只把「指向我们」的那一项关掉，别动用户的其它设置
                let now = read_proxy();
                if now.server.contains(&format!("127.0.0.1:{}", super::MIXED_PORT)) {
                    let _ = write_values(0, &now.server, &now.over, &now.pac);
                }
            }
        }
    }

    pub fn system_proxy_is_ours() -> bool {
        let b = read_proxy();
        b.enable == 1 && b.server.contains(&format!("127.0.0.1:{}", super::MIXED_PORT))
    }

    #[link(name = "wininet")]
    extern "system" {
        fn InternetSetOptionW(
            hinternet: *mut c_void,
            dwoption: u32,
            lpbuffer: *const c_void,
            dwbufferlength: u32,
        ) -> i32;
    }

    fn notify_wininet() {
        // INTERNET_OPTION_SETTINGS_CHANGED = 39, INTERNET_OPTION_REFRESH = 37
        unsafe {
            InternetSetOptionW(std::ptr::null_mut(), 39, std::ptr::null(), 0);
            InternetSetOptionW(std::ptr::null_mut(), 37, std::ptr::null(), 0);
        }
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CertOpenStore(
            store_provider: *const u8,
            encoding_type: u32,
            crypt_prov: usize,
            flags: u32,
            para: *const c_void,
        ) -> *mut c_void;
        fn CertAddEncodedCertificateToStore(
            store: *mut c_void,
            encoding_type: u32,
            encoded: *const u8,
            encoded_len: u32,
            disposition: u32,
            ctx: *mut *mut c_void,
        ) -> i32;
        fn CertCloseStore(store: *mut c_void, flags: u32) -> i32;
    }

    /// 把 PEM 证书静默装进「当前用户 → 受信任的根证书颁发机构」。
    /// 走 crypt32 直写，不调会弹确认框的 certutil（仓库 §0a 16 零弹窗）。
    pub fn install_root_ca(pem_path: &Path) -> Result<(), String> {
        use base64::Engine as _;
        let pem = std::fs::read_to_string(pem_path).map_err(|e| format!("读 CA 证书失败: {e}"))?;
        let body: String = pem
            .lines()
            .filter(|l| !l.trim_start().starts_with("-----"))
            .collect::<Vec<_>>()
            .join("");
        let der = base64::engine::general_purpose::STANDARD
            .decode(body.as_bytes())
            .map_err(|e| format!("CA 证书解码失败: {e}"))?;
        let root: Vec<u16> = "ROOT\0".encode_utf16().collect();
        const CERT_STORE_PROV_SYSTEM_W: usize = 10;
        const CERT_SYSTEM_STORE_CURRENT_USER: u32 = 0x0001_0000;
        const X509_ASN_ENCODING_OR_PKCS7: u32 = 0x0001_0001;
        const CERT_STORE_ADD_REPLACE_EXISTING: u32 = 3;
        unsafe {
            let store = CertOpenStore(
                CERT_STORE_PROV_SYSTEM_W as *const u8,
                0,
                0,
                CERT_SYSTEM_STORE_CURRENT_USER,
                root.as_ptr() as *const c_void,
            );
            if store.is_null() {
                return Err("打开当前用户根证书库失败".into());
            }
            let ok = CertAddEncodedCertificateToStore(
                store,
                X509_ASN_ENCODING_OR_PKCS7,
                der.as_ptr(),
                der.len() as u32,
                CERT_STORE_ADD_REPLACE_EXISTING,
                std::ptr::null_mut(),
            );
            CertCloseStore(store, 0);
            if ok == 0 {
                return Err("把本机 CA 装进受信任根证书失败".into());
            }
        }
        Ok(())
    }
}

// ---------- 主流程 ----------

fn setup_result_line(text: &str) -> Option<serde_json::Value> {
    text.lines()
        .rev()
        .find_map(|l| l.strip_prefix("RESULT "))
        .and_then(|j| serde_json::from_str::<serde_json::Value>(j).ok())
}

/// 调 setup.cjs（幂等）：证书 / 免费 WARP 身份 / mihomo.yaml / ports.txt
fn run_setup(app: &AppHandle, data: &Path, res: &Path) -> Result<serde_json::Value, String> {
    let node = find_node(Some(app)).ok_or_else(|| "没找到内置 Node 运行时，无法准备加速组件".to_string())?;
    let setup_js = res.join("setup.cjs");
    if !setup_js.is_file() {
        return Err(format!("缺少准备脚本 {}", setup_js.display()));
    }
    let out_path = data.join("setup.out.log");
    let out = std::fs::OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(true)
        .open(&out_path)
        .map_err(|e| format!("打开准备日志失败: {e}"))?;
    let err = out.try_clone().map_err(|e| format!("复制日志句柄失败: {e}"))?;
    let mut cmd = hidden_command(&node);
    cmd.arg(&setup_js)
        .arg("--data")
        .arg(data)
        .arg("--res")
        .arg(res)
        .arg("--accel-port")
        .arg(ACCEL_PORT.to_string())
        .arg("--slot-base")
        .arg(SLOT_BASE.to_string())
        .arg("--want-ids")
        .arg(WANT_IDS.to_string())
        .arg("--min-ids")
        .arg(MIN_IDS.to_string())
        .arg("--api-port")
        .arg(API_PORT.to_string())
        .arg("--mixed-port")
        .arg(MIXED_PORT.to_string())
        .stdin(Stdio::null())
        .stdout(Stdio::from(out))
        .stderr(Stdio::from(err));
    let mut child: Child = cmd.spawn().map_err(|e| format!("启动准备脚本失败: {e}"))?;
    let start = Instant::now();
    let mut status = None;
    while start.elapsed() < Duration::from_secs(180) {
        match child.try_wait() {
            Ok(Some(st)) => {
                status = Some(st);
                break;
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(300)),
            Err(e) => return Err(format!("等待准备脚本失败: {e}")),
        }
    }
    if status.is_none() {
        let _ = child.kill();
        return Err("准备免费 WARP 身份超时（3 分钟）：请稍后重试".into());
    }
    let text = std::fs::read_to_string(&out_path).unwrap_or_default();
    let result = setup_result_line(&text);
    let ok = result
        .as_ref()
        .and_then(|v| v.get("ok"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    if !ok {
        let detail = result
            .as_ref()
            .and_then(|v| v.get("error"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| {
                text.lines()
                    .last()
                    .unwrap_or("准备脚本没有返回结果")
                    .chars()
                    .take(200)
                    .collect()
            });
        return Err(detail);
    }
    Ok(result.unwrap_or(serde_json::Value::Null))
}

/// 把随包的数据库文件拷进数据目录（mihomo 启动要读；缺了会自己联网下载，离线机器就起不来）
fn ensure_data_assets(res: &Path, data: &Path) {
    for name in ["geoip.metadb", "geosite.dat", "country.mmdb"] {
        let src = res.join(name);
        let dst = data.join(name);
        if src.is_file() && !dst.is_file() {
            let _ = std::fs::copy(&src, &dst);
        }
    }
}

fn spawn_logged(cmd: &mut Command, log_path: &Path) -> Result<Child, String> {
    let out = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(log_path)
        .map_err(|e| format!("打开日志失败: {e}"))?;
    let err = out.try_clone().map_err(|e| format!("复制日志句柄失败: {e}"))?;
    cmd.stdin(Stdio::null())
        .stdout(Stdio::from(out))
        .stderr(Stdio::from(err));
    cmd.spawn().map_err(|e| format!("启动失败: {e}"))
}

fn do_enable(app: &AppHandle) -> Result<(), String> {
    #[cfg(not(windows))]
    return Err("当前系统暂不支持：网络加速 8K 目前只在 Windows 桌面端提供".into());

    #[cfg(windows)]
    {
        let data = data_dir();
        std::fs::create_dir_all(&data).map_err(|e| format!("建数据目录失败: {e}"))?;
        let res = resource_dir(app).ok_or_else(|| "安装包缺少 net-accel 资源目录".to_string())?;
        let mihomo_exe = res.join("mihomo.exe");
        if !mihomo_exe.is_file() {
            return Err("安装包缺少内置 mihomo 内核（mihomo.exe）".into());
        }
        let accel_js = res.join("accel.cjs");
        if !accel_js.is_file() {
            return Err("安装包缺少本地加速器脚本（accel.cjs）".into());
        }

        // 0) 清掉上次残留（pid 来自自己的记录）
        kill_recorded(&data);

        // 1) 端口占用检查（提示用户关掉占用程序，别悄悄换端口）
        for (p, label) in [
            (MIXED_PORT, "混合代理端口"),
            (API_PORT, "内核控制端口"),
            (ACCEL_PORT, "本地加速器端口"),
        ] {
            if !port_free(p) {
                return Err(format!("{label} {p} 已被其它程序占用，请先关掉它再试"));
            }
        }

        // 2) 准备：证书 / 免费 WARP 身份 / 配置
        set_phase("preparing", "正在准备本机证书与免费 WARP 身份（首次约半分钟）…");
        ensure_data_assets(&res, &data);
        let result = run_setup(app, &data, &res)?;
        let thumb = result
            .get("thumbprint")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        // 3) 把本机 CA 装进当前用户根证书库（静默）
        set_phase("starting", "正在信任本机证书并启动本地加速内核…");
        let ca = data.join("ca.crt");
        if ca.is_file() {
            win::install_root_ca(&ca)?;
        }

        // 4) 启动 mihomo 内核
        let log = data.join("mihomo.log");
        let mut m = hidden_command(&mihomo_exe.to_string_lossy());
        m.arg("-d").arg(&data).arg("-f").arg(data.join("mihomo.yaml"));
        let mihomo = spawn_logged(&mut m, &log)?;
        let mihomo_pid = mihomo.id();
        write_pids(&data, Some(mihomo_pid), None);
        if !wait_port(API_PORT, 25) {
            kill_pid(mihomo_pid);
            let _ = std::fs::remove_file(data.join("pids.json"));
            return Err("加速内核启动超时（控制端口 19090 没起来）".into());
        }

        // 5) 启动本地 8K 加速器（Node，随包运行时）
        let node = find_node(Some(app)).ok_or_else(|| "没找到内置 Node 运行时".to_string())?;
        let mut a = hidden_command(&node);
        a.arg(&accel_js).arg("--data").arg(&data).arg("--listen").arg(ACCEL_PORT.to_string());
        let accel = spawn_logged(&mut a, &data.join("accel.out.log"))?;
        let accel_pid = accel.id();
        write_pids(&data, Some(mihomo_pid), Some(accel_pid));
        if !wait_port(ACCEL_PORT, 15) {
            kill_pid(accel_pid);
            kill_pid(mihomo_pid);
            let _ = std::fs::remove_file(data.join("pids.json"));
            return Err("本地 8K 加速器启动超时（端口 18899 没起来）".into());
        }

        // 6) 切换系统代理（先备份原值）
        win::enable_system_proxy(&data, MIXED_PORT)?;

        // 7) 记住「用户要的是开启态」
        let _ = std::fs::write(data.join("state.json"), r#"{"enabled":true}"#);
        set_phase("running", format!("已启用（本机证书 {thumb}，出口 127.0.0.1:{MIXED_PORT}）"));
        let _ = (mihomo_pid, accel_pid);
        Ok(())
    }
}

fn do_disable() {
    let data = data_dir();
    kill_recorded(&data);
    #[cfg(windows)]
    win::restore_system_proxy(&data);
    let _ = std::fs::write(data.join("state.json"), r#"{"enabled":false}"#);
    set_phase("idle", "已关闭，系统代理已还原");
    write_state(|s| s.enabled = false);
}

fn state_enabled() -> bool {
    let raw = std::fs::read_to_string(data_dir().join("state.json")).unwrap_or_default();
    serde_json::from_str::<serde_json::Value>(&raw)
        .ok()
        .and_then(|v| v.get("enabled").and_then(|b| b.as_bool()))
        .unwrap_or(false)
}

/// 把子进程是否活着同步进状态（错误/进行中状态不动）
fn refresh_running() {
    let data = data_dir();
    let (m, a) = read_pids(&data);
    let alive = m.is_some() && port_open(API_PORT) && a.is_some() && port_open(ACCEL_PORT);
    write_state(|s| {
        s.running = s.phase == "running" && alive;
    });
}

// ---------- 对外入口 ----------

/// 应用启动时调用：读上次的开启标记，是就自动恢复整条链路（后台线程，不阻塞启动）。
pub fn init(app: &AppHandle) {
    let enabled = state_enabled();
    write_state(|s| {
        s.supported = cfg!(windows);
        s.enabled = enabled;
        if enabled {
            s.phase = "preparing".into();
            s.message = "正在自动恢复上次开启的网络加速…".into();
        }
    });
    if enabled && cfg!(windows) {
        let app = app.clone();
        std::thread::spawn(move || {
            if let Err(e) = do_enable(&app) {
                set_phase("error", e);
            }
        });
    }
}

/// 应用退出时调用：停子进程 + 还原系统代理（保留开启标记，下次启动自动恢复）。
pub fn on_app_exit() {
    let data = data_dir();
    kill_recorded(&data);
    #[cfg(windows)]
    win::restore_system_proxy(&data);
}

#[tauri::command]
pub fn net_accel_status() -> NetAccelStatus {
    refresh_running();
    let mut s = read_state();
    #[cfg(windows)]
    {
        s.system_proxy = win::system_proxy_is_ours();
    }
    s.enabled = state_enabled();
    s
}

#[tauri::command]
pub fn net_accel_enable(app: AppHandle) -> Result<NetAccelStatus, String> {
    if !cfg!(windows) {
        return Err("当前系统暂不支持：网络加速 8K 目前只在 Windows 桌面端提供".into());
    }
    let cur = read_state();
    if cur.running || cur.phase == "preparing" || cur.phase == "starting" {
        return Ok(net_accel_status());
    }
    set_phase("preparing", "正在开启网络加速…");
    write_state(|s| s.enabled = true);
    let handle = app.clone();
    std::thread::spawn(move || {
        if let Err(e) = do_enable(&handle) {
            set_phase("error", format!("开启失败：{e}"));
        }
    });
    Ok(net_accel_status())
}

#[tauri::command]
pub fn net_accel_disable() -> Result<NetAccelStatus, String> {
    set_phase("stopping", "正在关闭网络加速…");
    do_disable();
    Ok(net_accel_status())
}

#[allow(dead_code)]
fn _unused(_: &mut Command) {}