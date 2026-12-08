// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 被控端会话编排：采集 → 转 NV12 → 硬件编码，一帧不落内存。
//!
//! 会话跑在独立线程里，主线程只读统计。编码出的码流通过可选通道交给传输层，
//! 本版先只统计不发送，等传输层接入后直接把通道接上即可。

use std::collections::VecDeque;
use std::ffi::c_void;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Sender;
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use windows::core::Interface;
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::*;

use super::capture::ScreenCapture;
use super::encoder::{Codec, NvencDxEncoder};

/// 一帧编码后的产物，交给传输层。字段在传输层接入后启用。
#[derive(Clone, Debug)]
#[allow(dead_code)]
pub struct EncodedPacket {
    pub data: Vec<u8>,
    pub keyframe: bool,
    /// 相对会话开始的毫秒数，用于控制端音画同步。
    pub pts_ms: u64,
}

#[derive(Clone, Debug)]
pub struct SessionConfig {
    pub monitor_index: Option<usize>,
    pub codec: Codec,
    pub bitrate_mbps: u32,
    pub fps: u32,
    /// 有传输层时传入，编码出的每帧会推到这里。
    pub sink: Option<Sender<EncodedPacket>>,
}

#[derive(Clone, Debug, Default, serde::Serialize)]
pub struct SessionStats {
    pub running: bool,
    pub monitor: String,
    pub width: u32,
    pub height: u32,
    pub codec: String,
    pub target_fps: u32,
    pub bitrate_mbps: u32,
    pub frames_captured: u64,
    pub frames_encoded: u64,
    pub bytes_total: u64,
    /// 最近一秒的实际出帧数。
    pub fps_recent: f64,
    pub encode_p50_ms: f64,
    pub encode_p95_ms: f64,
    pub elapsed_secs: f64,
    pub last_error: Option<String>,
}

pub struct SessionHandle {
    stop: Arc<AtomicBool>,
    stats: Arc<Mutex<SessionStats>>,
    thread: Option<JoinHandle<()>>,
}

impl SessionHandle {
    pub fn stats(&self) -> SessionStats {
        self.stats
            .lock()
            .map(|s| s.clone())
            .unwrap_or_default()
    }

    /// 通知线程收尾并等它退出。重复调用安全。
    pub fn shutdown(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }
}

impl Drop for SessionHandle {
    fn drop(&mut self) {
        self.shutdown();
    }
}

pub fn start(config: SessionConfig) -> Result<SessionHandle, String> {
    let stats = Arc::new(Mutex::new(SessionStats::default()));
    let stop = Arc::new(AtomicBool::new(false));

    let thread_stats = stats.clone();
    let thread_stop = stop.clone();
    let thread = thread::Builder::new()
        .name("ihui-remote-host".to_string())
        .spawn(move || {
            if let Err(err) = run_loop(config, &thread_stop, &thread_stats) {
                if let Ok(mut s) = thread_stats.lock() {
                    s.running = false;
                    s.last_error = Some(err);
                }
            }
        })
        .map_err(|e| format!("启动远程会话线程失败：{e}"))?;

    Ok(SessionHandle {
        stop,
        stats,
        thread: Some(thread),
    })
}

fn run_loop(
    config: SessionConfig,
    stop: &AtomicBool,
    stats: &Mutex<SessionStats>,
) -> Result<(), String> {
    let capture = ScreenCapture::new(config.monitor_index)?;
    let width = capture.width();
    let height = capture.height();
    let device = capture.device().clone();
    let context = capture.context().clone();

    let video_device: ID3D11VideoDevice = device
        .cast()
        .map_err(|e| format!("取视频设备接口失败：{e}"))?;
    let video_context: ID3D11VideoContext = context
        .cast()
        .map_err(|e| format!("取视频上下文失败：{e}"))?;

    let content_desc = D3D11_VIDEO_PROCESSOR_CONTENT_DESC {
        InputFrameFormat: D3D11_VIDEO_FRAME_FORMAT_PROGRESSIVE,
        InputFrameRate: DXGI_RATIONAL {
            Numerator: config.fps,
            Denominator: 1,
        },
        InputWidth: width,
        InputHeight: height,
        OutputFrameRate: DXGI_RATIONAL {
            Numerator: config.fps,
            Denominator: 1,
        },
        OutputWidth: width,
        OutputHeight: height,
        Usage: D3D11_VIDEO_USAGE_PLAYBACK_NORMAL,
    };
    let enumerator = unsafe { video_device.CreateVideoProcessorEnumerator(&content_desc) }
        .map_err(|e| format!("创建视频处理器枚举器失败：{e}"))?;
    let processor = unsafe { video_device.CreateVideoProcessor(&enumerator, 0) }
        .map_err(|e| format!("创建视频处理器失败：{e}"))?;

    // NV12 中间纹理：编码器直接读它，全程留在显存。
    let nv12_desc = D3D11_TEXTURE2D_DESC {
        Width: width,
        Height: height,
        MipLevels: 1,
        ArraySize: 1,
        Format: DXGI_FORMAT_NV12,
        SampleDesc: DXGI_SAMPLE_DESC {
            Count: 1,
            Quality: 0,
        },
        Usage: D3D11_USAGE_DEFAULT,
        BindFlags: (D3D11_BIND_RENDER_TARGET.0 | D3D11_BIND_SHADER_RESOURCE.0) as u32,
        CPUAccessFlags: 0,
        MiscFlags: 0,
    };
    let mut nv12_tex: Option<ID3D11Texture2D> = None;
    unsafe { device.CreateTexture2D(&nv12_desc, None, Some(&mut nv12_tex)) }
        .map_err(|e| format!("创建 NV12 纹理失败：{e}"))?;
    let nv12_tex = nv12_tex.ok_or_else(|| "NV12 纹理为空".to_string())?;

    let out_desc = D3D11_VIDEO_PROCESSOR_OUTPUT_VIEW_DESC {
        ViewDimension: D3D11_VPOV_DIMENSION_TEXTURE2D,
        Anonymous: D3D11_VIDEO_PROCESSOR_OUTPUT_VIEW_DESC_0 {
            Texture2D: D3D11_TEX2D_VPOV { MipSlice: 0 },
        },
    };
    let mut out_view: Option<ID3D11VideoProcessorOutputView> = None;
    unsafe {
        video_device.CreateVideoProcessorOutputView(&nv12_tex, &enumerator, &out_desc, Some(&mut out_view))
    }
    .map_err(|e| format!("创建输出视图失败：{e}"))?;
    let out_view = out_view.ok_or_else(|| "输出视图为空".to_string())?;

    let in_desc = D3D11_VIDEO_PROCESSOR_INPUT_VIEW_DESC {
        FourCC: 0,
        ViewDimension: D3D11_VPIV_DIMENSION_TEXTURE2D,
        Anonymous: D3D11_VIDEO_PROCESSOR_INPUT_VIEW_DESC_0 {
            Texture2D: D3D11_TEX2D_VPIV {
                MipSlice: 0,
                ArraySlice: 0,
            },
        },
    };

    let mut encoder = NvencDxEncoder::new(
        device.as_raw() as *mut c_void,
        width,
        height,
        config.codec,
        config.bitrate_mbps.saturating_mul(1_000_000),
        config.fps,
    )?;
    encoder.register_texture(nv12_tex.as_raw() as *mut c_void)?;

    {
        let mut s = stats.lock().map_err(|_| "统计锁已损坏".to_string())?;
        s.running = true;
        s.monitor = capture.monitor_name().to_string();
        s.width = width;
        s.height = height;
        s.codec = match config.codec {
            Codec::H264 => "h264".to_string(),
            Codec::Hevc => "hevc".to_string(),
        };
        s.target_fps = config.fps;
        s.bitrate_mbps = config.bitrate_mbps;
        s.last_error = None;
    }

    let started = Instant::now();
    let mut last_window = Instant::now();
    let mut frames_in_window: u64 = 0;
    let mut encode_window: VecDeque<f64> = VecDeque::with_capacity(240);

    while !stop.load(Ordering::Relaxed) {
        let Some(frame) = capture.try_next_frame() else {
            thread::sleep(Duration::from_micros(300));
            continue;
        };

        let mut in_view: Option<ID3D11VideoProcessorInputView> = None;
        unsafe {
            video_device.CreateVideoProcessorInputView(
                frame.texture(),
                &enumerator,
                &in_desc,
                Some(&mut in_view),
            )
        }
        .map_err(|e| format!("创建输入视图失败：{e}"))?;
        let in_view = in_view.ok_or_else(|| "输入视图为空".to_string())?;

        let mut stream = D3D11_VIDEO_PROCESSOR_STREAM::default();
        stream.Enable = windows::Win32::Foundation::TRUE;
        stream.OutputIndex = 0;
        stream.InputFrameOrField = 0;
        stream.pInputSurface = std::mem::ManuallyDrop::new(Some(in_view));
        unsafe { video_context.VideoProcessorBlt(&processor, &out_view, 0, &[stream]) }
            .map_err(|e| format!("视频处理器转换失败：{e}"))?;

        let encode_start = Instant::now();
        let packet = encoder.encode()?;
        let encode_ms = encode_start.elapsed().as_secs_f64() * 1000.0;

        frames_in_window += 1;
        encode_window.push_back(encode_ms);
        if encode_window.len() > 240 {
            encode_window.pop_front();
        }

        if let Some(data) = packet {
            if let Some(sink) = &config.sink {
                let _ = sink.send(EncodedPacket {
                    // 关键帧标记下一版由编码器在编码时直接给出，本版先留给传输层判决。
                    keyframe: false,
                    data,
                    pts_ms: started.elapsed().as_millis() as u64,
                });
            }
        }

        if last_window.elapsed() >= Duration::from_secs(1) {
            let stats_snapshot = encoder.stats();
            let mut sorted: Vec<f64> = encode_window.iter().copied().collect();
            sorted.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
            let p50 = percentile(&sorted, 0.50);
            let p95 = percentile(&sorted, 0.95);
            if let Ok(mut s) = stats.lock() {
                s.frames_captured += frames_in_window;
                s.frames_encoded = stats_snapshot.frames;
                s.bytes_total = stats_snapshot.bytes;
                s.fps_recent = frames_in_window as f64 / last_window.elapsed().as_secs_f64();
                s.encode_p50_ms = p50;
                s.encode_p95_ms = p95;
                s.elapsed_secs = started.elapsed().as_secs_f64();
            }
            frames_in_window = 0;
            last_window = Instant::now();
        }
    }

    if let Ok(mut s) = stats.lock() {
        let snapshot = encoder.stats();
        s.running = false;
        s.frames_encoded = snapshot.frames;
        s.bytes_total = snapshot.bytes;
        s.elapsed_secs = started.elapsed().as_secs_f64();
    }
    Ok(())
}

fn percentile(sorted: &[f64], p: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    let idx = ((sorted.len() as f64 - 1.0) * p).round() as usize;
    sorted[idx.min(sorted.len() - 1)]
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 真机冒烟：开 3 秒会话，确认采集与编码真的在出帧。
    /// 依赖桌面会话与 NVIDIA 显卡（NVENC），CI 上不带 `--ignored` 时自动跳过。
    #[test]
    #[ignore]
    fn session_encodes_frames() {
        let mut handle = start(SessionConfig {
            monitor_index: None,
            codec: Codec::Hevc,
            bitrate_mbps: 20,
            fps: 60,
            sink: None,
        })
        .expect("会话启动失败");
        thread::sleep(Duration::from_secs(3));
        let stats = handle.stats();
        handle.shutdown();
        println!("3 秒会话统计: {stats:?}");
        assert!(stats.last_error.is_none(), "会话报错：{stats:?}");
        assert!(
            stats.frames_encoded > 10,
            "3 秒内编码帧数过少（静态桌面可能确实没有新帧）：{stats:?}"
        );
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
