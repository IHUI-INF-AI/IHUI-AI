// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 远程控制传输层：连服务端 WebSocket，把编码帧推给控制端，把控制端的
//! 鼠标键盘事件收回本机执行。
//!
//! 协议（服务端只做同账号转发，不解析视频内容）：
//! - 文本消息 = 控制指令：`start` / `stop` / `input` / `viewer_left`
//! - 二进制消息 = 一帧视频：`[1字节标志][8字节时间戳 LE][AVCC 数据]`，标志 bit0 = 关键帧
//! - 首帧前先发一条 `ready` 文本消息，带分辨率与 avcC（解码器初始化参数）

use std::sync::mpsc;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use sha2::{Digest, Sha256};
use tokio::sync::mpsc::{unbounded_channel, UnboundedSender};
use tokio_tungstenite::tungstenite::Message;

use super::avcc;
use super::encoder::Codec;
use super::input;
use super::session::{self, EncodedPacket, SessionConfig, SessionHandle};

#[derive(Clone, Debug, Default, Serialize)]
pub struct TransportStatus {
    pub connected: bool,
    pub session_active: bool,
    pub frames_sent: u64,
    pub bytes_sent: u64,
    pub last_error: Option<String>,
}

enum Outbound {
    Text(String),
    Binary(Vec<u8>),
}

struct TransportHandle {
    stop: Arc<std::sync::atomic::AtomicBool>,
    status: Arc<Mutex<TransportStatus>>,
}

static TRANSPORT: OnceLock<Mutex<Option<TransportHandle>>> = OnceLock::new();

fn transport_cell() -> &'static Mutex<Option<TransportHandle>> {
    TRANSPORT.get_or_init(|| Mutex::new(None))
}

pub fn status() -> TransportStatus {
    let guard = match transport_cell().lock() {
        Ok(g) => g,
        Err(_) => return TransportStatus::default(),
    };
    guard
        .as_ref()
        .and_then(|h| h.status.lock().ok().map(|s| s.clone()))
        .unwrap_or_default()
}

pub fn disconnect() {
    let mut guard = match transport_cell().lock() {
        Ok(g) => g,
        Err(_) => return,
    };
    if let Some(handle) = guard.take() {
        handle.stop.store(true, std::sync::atomic::Ordering::Relaxed);
    }
}

/// 连上服务端并开始待命。`url` 形如 `wss://host/api/remote/host?token=xxx`。
pub fn connect(url: String) -> Result<(), String> {
    disconnect();
    let stop = Arc::new(std::sync::atomic::AtomicBool::new(false));
    let status = Arc::new(Mutex::new(TransportStatus {
        connected: false,
        ..Default::default()
    }));

    let thread_stop = stop.clone();
    let thread_status = status.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(err) = run(url, thread_stop, thread_status.clone()).await {
            if let Ok(mut s) = thread_status.lock() {
                s.connected = false;
                s.session_active = false;
                s.last_error = Some(err);
            }
        }
    });

    *transport_cell()
        .lock()
        .map_err(|_| "传输锁已损坏".to_string())? = Some(TransportHandle { stop, status });
    Ok(())
}

async fn run(
    url: String,
    stop: Arc<std::sync::atomic::AtomicBool>,
    status: Arc<Mutex<TransportStatus>>,
) -> Result<(), String> {
    let (ws, _) = tokio_tungstenite::connect_async(url.as_str())
        .await
        .map_err(|e| format!("连接服务端失败：{e}"))?;
    if let Ok(mut s) = status.lock() {
        s.connected = true;
        s.last_error = None;
    }

    let (mut write, mut read) = ws.split();
    let (out_tx, mut out_rx) = unbounded_channel::<Outbound>();

    let writer = tauri::async_runtime::spawn(async move {
        while let Some(msg) = out_rx.recv().await {
            let result = match msg {
                Outbound::Text(t) => write.send(Message::Text(t.into())).await,
                Outbound::Binary(b) => write.send(Message::Binary(b.into())).await,
            };
            if result.is_err() {
                break;
            }
        }
    });

    // 被控端协助码：连上即上报一组 8 位大写码，之后每 4 分钟轮换一次（服务端 5 分钟有效）。
    let pair_out = out_tx.clone();
    let pair_stop = stop.clone();
    let pair_task = tauri::async_runtime::spawn(async move {
        loop {
            let code = generate_pair_code();
            let payload = serde_json::json!({"type": "pair_code", "code": code});
            if pair_out.send(Outbound::Text(payload.to_string())).is_err() {
                return;
            }
            for _ in 0..480 {
                if pair_stop.load(std::sync::atomic::Ordering::Relaxed) {
                    return;
                }
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
        }
    });

    let mut active: Option<SessionHandle> = None;
    let mut active_rx: Option<std::thread::JoinHandle<()>> = None;

    while let Some(message) = read.next().await {
        if stop.load(std::sync::atomic::Ordering::Relaxed) {
            break;
        }
        match message {
            Ok(Message::Text(text)) => {
                handle_control(
                    text.as_str(),
                    &out_tx,
                    &status,
                    &mut active,
                    &mut active_rx,
                );
            }
            Ok(Message::Close(_)) => break,
            Ok(_) => {}
            Err(err) => {
                if let Ok(mut s) = status.lock() {
                    s.last_error = Some(format!("连接中断：{err}"));
                }
                break;
            }
        }
    }

    if let Some(mut handle) = active.take() {
        handle.shutdown();
    }
    if let Some(join) = active_rx.take() {
        let _ = join.join();
    }
    writer.abort();
    pair_task.abort();
    if let Ok(mut s) = status.lock() {
        s.connected = false;
        s.session_active = false;
    }
    Ok(())
}

fn handle_control(
    text: &str,
    out: &UnboundedSender<Outbound>,
    status: &Arc<Mutex<TransportStatus>>,
    active: &mut Option<SessionHandle>,
    active_rx: &mut Option<std::thread::JoinHandle<()>>,
) {
    let value: serde_json::Value = match serde_json::from_str(text) {
        Ok(v) => v,
        Err(_) => return,
    };
    let kind = value.get("type").and_then(|v| v.as_str()).unwrap_or_default();
    match kind {
        "start" => {
            if active.is_some() {
                return;
            }
            let codec = match value.get("codec").and_then(|v| v.as_str()) {
                Some("hevc") => Codec::Hevc,
                _ => Codec::H264,
            };
            let bitrate = value
                .get("bitrateMbps")
                .and_then(|v| v.as_u64())
                .unwrap_or(20) as u32;
            let fps = value.get("fps").and_then(|v| v.as_u64()).unwrap_or(60) as u32;
            let monitor = value
                .get("monitorIndex")
                .and_then(|v| v.as_u64())
                .map(|v| v as usize);

            let (pkt_tx, pkt_rx) = mpsc::channel::<EncodedPacket>();
            match session::start(SessionConfig {
                monitor_index: monitor,
                codec,
                bitrate_mbps: bitrate,
                fps,
                sink: Some(pkt_tx),
            }) {
                Ok(handle) => {
                    *active = Some(handle);
                    let bridge_out = out.clone();
                    let bridge_status = status.clone();
                    *active_rx = Some(std::thread::spawn(move || {
                        forward_frames(pkt_rx, bridge_out, bridge_status);
                    }));
                    if let Ok(mut s) = status.lock() {
                        s.session_active = true;
                        s.frames_sent = 0;
                        s.bytes_sent = 0;
                    }
                }
                Err(err) => {
                    let _ = out.send(Outbound::Text(
                        serde_json::json!({"type": "error", "message": err}).to_string(),
                    ));
                    if let Ok(mut s) = status.lock() {
                        s.last_error = Some(err);
                    }
                }
            }
        }
        "stop" | "viewer_left" => {
            if let Some(mut handle) = active.take() {
                handle.shutdown();
            }
            if let Ok(mut s) = status.lock() {
                s.session_active = false;
            }
        }
        "input" => {
            if let Some(event) = value.get("event") {
                if let Ok(parsed) = serde_json::from_value::<input::InputEvent>(event.clone()) {
                    let _ = input::inject(&parsed);
                }
            }
        }
        _ => {}
    }
}

const PAIR_CODE_ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/// 生成 8 位免密协助码；去掉 I/O/0/1 等易混字符，与 Python 被控端口径一致。
fn generate_pair_code() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let marker = 0u8;
    let mut hasher = Sha256::new();
    hasher.update(nanos.to_le_bytes());
    hasher.update(std::process::id().to_le_bytes());
    hasher.update((&marker as *const u8 as usize).to_le_bytes());
    hasher.update(format!("{:?}", std::thread::current().id()).as_bytes());
    let digest = hasher.finalize();
    (0..8)
        .map(|i| PAIR_CODE_ALPHABET[(digest[i] as usize) % PAIR_CODE_ALPHABET.len()] as char)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::generate_pair_code;

    #[test]
    fn pair_code_matches_server_format() {
        for _ in 0..8 {
            let code = generate_pair_code();
            assert_eq!(code.len(), 8);
            assert!(code.bytes().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit()));
            assert!(!code.contains('I') && !code.contains('O') && !code.contains('0') && !code.contains('1'));
        }
    }
}

/// 把会话线程吐出的 Annex-B 包转成 AVCC 帧，推到网络发送队列。
/// 第一帧同时把 SPS/PPS 抽出来，发一条 ready 让控制端初始化解码器。
fn forward_frames(
    rx: mpsc::Receiver<EncodedPacket>,
    out: UnboundedSender<Outbound>,
    status: Arc<Mutex<TransportStatus>>,
) {
    let mut config_sent = false;
    while let Ok(packet) = rx.recv() {
        let nals = avcc::split_annexb(&packet.data);
        if nals.is_empty() {
            continue;
        }
        if !config_sent {
            if let Some(config) = avcc::AvcConfig::from_nals(&nals) {
                if let Some(desc) = avcc::build_avcc_description(&config) {
                    use base64::Engine;
                    let encoded = base64::engine::general_purpose::STANDARD.encode(&desc);
                    // avc1.PPCCLL：profile / 兼容位 / level 都取自 SPS，写死会让部分
                    // 显卡驱动拒绝初始化解码器。
                    let codec = format!(
                        "avc1.{:02x}{:02x}{:02x}",
                        config.sps[1], config.sps[2], config.sps[3]
                    );
                    let ready = serde_json::json!({
                        "type": "ready",
                        "codec": codec,
                        "description": encoded,
                    });
                    let _ = out.send(Outbound::Text(ready.to_string()));
                    config_sent = true;
                }
            }
        }
        let keyframe = avcc::is_keyframe(&nals);
        let payload = avcc::annexb_to_avcc(&nals);
        let mut frame = Vec::with_capacity(9 + payload.len());
        frame.push(if keyframe { 1u8 } else { 0u8 });
        frame.extend_from_slice(&packet.pts_ms.to_le_bytes());
        frame.extend_from_slice(&payload);
        let len = frame.len() as u64;
        if out.send(Outbound::Binary(frame)).is_err() {
            break;
        }
        if let Ok(mut s) = status.lock() {
            s.frames_sent += 1;
            s.bytes_sent += len;
        }
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
