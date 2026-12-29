// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// NVENC + DirectX 11 编码器：WGC 抓到的 D3D11 纹理直接注册给硬件编码器，零 CPU 回读。
//
// ABI 结构体复用 rusty_nvenc::abi（Apache-2.0；其对 Windows x86_64 的字段布局
// 做过编译期对拍），加载器与 DX11 会话由本仓自写：现成 crate 的 Windows 路径
// 全是 stub，Linux 路径只支持 CUDA 设备类型。

use std::ffi::c_void;
use std::ptr;

use rusty_nvenc::abi::*;
use windows::core::Interface;
use windows::Win32::Foundation::TRUE;
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::*;

/// 所有 NVENC 调用的统一错误出口：0 成功，其余带十六进制状态码。
macro_rules! nvcheck {
    ($st:expr, $what:expr) => {
        if $st.0 != 0 {
            return Err(format!("{} 返回 0x{:X}", $what, $st.0));
        }
    };
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Codec {
    H264,
    Hevc,
}

impl Codec {
    fn codec_guid(self) -> GUID {
        match self {
            Codec::H264 => NV_ENC_CODEC_H264_GUID,
            Codec::Hevc => NV_ENC_CODEC_HEVC_GUID,
        }
    }
    fn profile_guid(self) -> GUID {
        match self {
            Codec::H264 => NV_ENC_H264_PROFILE_HIGH_GUID,
            Codec::Hevc => NV_ENC_HEVC_PROFILE_MAIN_GUID,
        }
    }
}

#[derive(Debug, Default, Clone, Copy)]
pub struct EncodeStats {
    pub frames: u64,
    pub bytes: u64,
    pub keyframes: u64,
    pub max_frame_bytes: usize,
}

pub struct NvencDxEncoder {
    _lib: libloading::Library,
    api: NV_ENCODE_API_FUNCTION_LIST,
    session: *mut c_void,
    bitstream: *mut c_void,
    registered: *mut c_void,
    width: u32,
    height: u32,
    frame_idx: u64,
    force_idr: bool,
    stats: EncodeStats,
}

/// 只探测驱动能力，不建会话。返回驱动支持的 NVENC API 版本（高 28 位主版本、低 4 位次版本）。
pub fn probe_nvenc() -> Result<u32, String> {
    unsafe {
        let lib = libloading::Library::new("nvEncodeAPI64.dll")
            .map_err(|e| format!("加载 nvEncodeAPI64.dll 失败: {e}"))?;
        let get_version: libloading::Symbol<NvEncodeAPIGetMaxSupportedVersionFn> = lib
            .get(b"NvEncodeAPIGetMaxSupportedVersion\0")
            .map_err(|e| format!("缺少 NvEncodeAPIGetMaxSupportedVersion: {e}"))?;
        let mut version: u32 = 0;
        nvcheck!(
            get_version(&mut version),
            "NvEncodeAPIGetMaxSupportedVersion"
        );
        Ok(version)
    }
}

impl NvencDxEncoder {
    /// `device` 必须是 `ID3D11Device*`。
    pub fn new(
        device: *mut c_void,
        width: u32,
        height: u32,
        codec: Codec,
        bitrate_bps: u32,
        fps: u32,
    ) -> Result<Self, String> {
        unsafe {
            let lib = libloading::Library::new("nvEncodeAPI64.dll")
                .map_err(|e| format!("加载 nvEncodeAPI64.dll 失败: {e}"))?;

            let get_version: libloading::Symbol<NvEncodeAPIGetMaxSupportedVersionFn> = lib
                .get(b"NvEncodeAPIGetMaxSupportedVersion\0")
                .map_err(|e| format!("缺少 NvEncodeAPIGetMaxSupportedVersion: {e}"))?;
            let mut drv_ver: u32 = 0;
            nvcheck!(
                get_version(&mut drv_ver),
                "NvEncodeAPIGetMaxSupportedVersion"
            );
            let (major, minor) = (drv_ver >> 4, drv_ver & 0xF);
            if (major, minor) < (12, 1) {
                return Err(format!("驱动 NVENC API 版本 {major}.{minor}，低于要求的 12.1"));
            }

            let create: libloading::Symbol<NvEncodeAPICreateInstanceFn> = lib
                .get(b"NvEncodeAPICreateInstance\0")
                .map_err(|e| format!("缺少 NvEncodeAPICreateInstance: {e}"))?;
            let mut api = NV_ENCODE_API_FUNCTION_LIST::ZERO;
            api.version = NV_ENCODE_API_FUNCTION_LIST_VER;
            nvcheck!(create(&mut api), "NvEncodeAPICreateInstance");

            // 打开 DX11 会话
            let mut open = NV_ENC_OPEN_ENCODE_SESSION_EX_PARAMS::ZERO;
            open.version = NV_ENC_OPEN_ENCODE_SESSION_EX_PARAMS_VER;
            open.deviceType = NV_ENC_DEVICE_TYPE_DIRECTX;
            open.device = device;
            open.apiVersion = NVENCAPI_VERSION;
            let f_open = api
                .nvEncOpenEncodeSessionEx
                .ok_or("函数表缺 nvEncOpenEncodeSessionEx")?;
            let mut session: *mut c_void = ptr::null_mut();
            nvcheck!(
                f_open(&mut open, &mut session),
                "nvEncOpenEncodeSessionEx（D3D11 设备指针无效或驱动不支持 DX 会话）"
            );

            // 以 P1 + ultra-low-latency 预设为基准，再覆写码率控制
            let mut preset = NV_ENC_PRESET_CONFIG::ZERO;
            preset.version = NV_ENC_PRESET_CONFIG_VER;
            preset.presetCfg.version = NV_ENC_CONFIG_VER;
            let f_preset = api
                .nvEncGetEncodePresetConfigEx
                .ok_or("函数表缺 nvEncGetEncodePresetConfigEx")?;
            nvcheck!(
                f_preset(
                    session,
                    codec.codec_guid(),
                    NV_ENC_PRESET_P1_GUID,
                    NV_ENC_TUNING_INFO_ULTRA_LOW_LATENCY,
                    &mut preset,
                ),
                "nvEncGetEncodePresetConfigEx"
            );

            let mut config = preset.presetCfg;
            config.profileGUID = codec.profile_guid();
            config.gopLength = fps * 2;
            config.frameIntervalP = 1;
            config.rcParams.rateControlMode = NV_ENC_PARAMS_RC_CBR;
            config.rcParams.averageBitRate = bitrate_bps;
            config.rcParams.maxBitRate = bitrate_bps;
            config.rcParams.vbvBufferSize = bitrate_bps / fps * 2;
            config.rcParams.vbvInitialDelay = config.rcParams.vbvBufferSize;

            let mut init = NV_ENC_INITIALIZE_PARAMS::ZERO;
            init.version = NV_ENC_INITIALIZE_PARAMS_VER;
            init.encodeGUID = codec.codec_guid();
            init.presetGUID = NV_ENC_PRESET_P1_GUID;
            init.encodeWidth = width;
            init.encodeHeight = height;
            init.darWidth = width;
            init.darHeight = height;
            init.frameRateNum = fps;
            init.frameRateDen = 1;
            init.enableEncodeAsync = 0;
            init.enablePTD = 1;
            init.tuningInfo = NV_ENC_TUNING_INFO_ULTRA_LOW_LATENCY;
            init.bufferFormat = NV_ENC_BUFFER_FORMAT_NV12;
            init.encodeConfig = &mut config;
            let f_init = api
                .nvEncInitializeEncoder
                .ok_or("函数表缺 nvEncInitializeEncoder")?;
            nvcheck!(
                f_init(session, &mut init),
                "nvEncInitializeEncoder（该分辨率/码率超出 GPU 能力）"
            );

            // 输出码流缓冲：按 0.5 字节/像素预留，4K 约 4MB
            let mut bs = NV_ENC_CREATE_BITSTREAM_BUFFER::ZERO;
            bs.version = NV_ENC_CREATE_BITSTREAM_BUFFER_VER;
            bs.size = width * height / 2;
            let f_bs = api
                .nvEncCreateBitstreamBuffer
                .ok_or("函数表缺 nvEncCreateBitstreamBuffer")?;
            nvcheck!(f_bs(session, &mut bs), "nvEncCreateBitstreamBuffer");

            Ok(Self {
                _lib: lib,
                api,
                session,
                bitstream: bs.bitstreamBuffer,
                registered: ptr::null_mut(),
                width,
                height,
                frame_idx: 0,
                force_idr: false,
                stats: EncodeStats::default(),
            })
        }
    }

    /// 注册一张 NV12 D3D11 纹理，只需一次，之后每帧 map/unmap。
    pub fn register_texture(&mut self, texture: *mut c_void) -> Result<(), String> {
        unsafe {
            if !self.registered.is_null() {
                if let Some(f) = self.api.nvEncUnregisterResource {
                    f(self.session, self.registered);
                }
                self.registered = ptr::null_mut();
            }
            let mut reg = NV_ENC_REGISTER_RESOURCE::ZERO;
            reg.version = NV_ENC_REGISTER_RESOURCE_VER;
            reg.resourceType = NV_ENC_INPUT_RESOURCE_TYPE_DIRECTX;
            reg.width = self.width;
            reg.height = self.height;
            reg.pitch = 0;
            reg.subResourceIndex = 0;
            reg.resourceToRegister = texture;
            reg.bufferFormat = NV_ENC_BUFFER_FORMAT_NV12;
            reg.bufferUsage = NV_ENC_BUFFER_USAGE(0); // NV_ENC_INPUT_IMAGE
            let f = self
                .api
                .nvEncRegisterResource
                .ok_or("函数表缺 nvEncRegisterResource")?;
            nvcheck!(
                f(self.session, &mut reg),
                "nvEncRegisterResource（纹理必须是 D3D11_USAGE_DEFAULT + NV12）"
            );
            self.registered = reg.registeredResource;
            Ok(())
        }
    }

    /// 请求下一个编码帧为关键帧。传输层在检测到画面剧烈变化或丢包时使用。
    #[allow(dead_code)]
    pub fn request_idr(&mut self) {
        self.force_idr = true;
    }

    /// 编码一帧，返回码流；首帧或请求关键帧时带 SPS/PPS。
    pub fn encode(&mut self) -> Result<Option<Vec<u8>>, String> {
        Ok(self.encode_packet()?.map(|(data, _)| data))
    }

    /// 编码一帧并返回 `(码流, 是否关键帧)`；关键帧同时带 SPS/PPS，便于接收端在
    /// 中途重连或每两秒刷新时从任意关键帧独立初始化解码器。
    pub fn encode_packet(&mut self) -> Result<Option<(Vec<u8>, bool)>, String> {
        unsafe {
            let mut map = NV_ENC_MAP_INPUT_RESOURCE::ZERO;
            map.version = NV_ENC_MAP_INPUT_RESOURCE_VER;
            map.registeredResource = self.registered;
            let f_map = self
                .api
                .nvEncMapInputResource
                .ok_or("函数表缺 nvEncMapInputResource")?;
            nvcheck!(f_map(self.session, &mut map), "nvEncMapInputResource");

            let mut pic = NV_ENC_PIC_PARAMS::ZERO;
            pic.version = NV_ENC_PIC_PARAMS_VER;
            pic.inputWidth = self.width;
            pic.inputHeight = self.height;
            pic.inputPitch = 0;
            pic.bufferFmt = NV_ENC_BUFFER_FORMAT_NV12;
            pic.inputBuffer = map.mappedResource;
            pic.outputBitstream = self.bitstream;
            pic.frameIdx = self.frame_idx as u32;
            pic.pictureStruct = NV_ENC_PIC_STRUCT_FRAME;
            pic.inputTimeStamp = self.frame_idx;
            pic.inputDuration = 1;
            let want_idr = self.force_idr || self.frame_idx == 0;
            if want_idr {
                pic.encodePicFlags =
                    NV_ENC_PIC_FLAG_FORCEIDR.0 | NV_ENC_PIC_FLAG_OUTPUT_SPSPPS.0;
                self.force_idr = false;
            }

            let f_enc = self
                .api
                .nvEncEncodePicture
                .ok_or("函数表缺 nvEncEncodePicture")?;
            nvcheck!(f_enc(self.session, &mut pic), "nvEncEncodePicture");

            if let Some(f) = self.api.nvEncUnmapInputResource {
                f(self.session, map.mappedResource);
            }

            let mut lock = NV_ENC_LOCK_BITSTREAM::ZERO;
            lock.version = NV_ENC_LOCK_BITSTREAM_VER;
            lock.outputBitstream = self.bitstream;
            let f_lock = self
                .api
                .nvEncLockBitstream
                .ok_or("函数表缺 nvEncLockBitstream")?;
            nvcheck!(f_lock(self.session, &mut lock), "nvEncLockBitstream");

            let size = lock.bitstreamSizeInBytes as usize;
            let data = if size > 0 && !lock.bitstreamBufferPtr.is_null() {
                std::slice::from_raw_parts(lock.bitstreamBufferPtr as *const u8, size).to_vec()
            } else {
                Vec::new()
            };

            if let Some(f) = self.api.nvEncUnlockBitstream {
                f(self.session, self.bitstream);
            }

            self.stats.frames += 1;
            self.stats.bytes += size as u64;
            self.stats.max_frame_bytes = self.stats.max_frame_bytes.max(size);
            if want_idr {
                self.stats.keyframes += 1;
            }
            self.frame_idx += 1;

            Ok(Some((data, want_idr)))
        }
    }

    pub fn stats(&self) -> EncodeStats {
        self.stats
    }

    /// 编码分辨率。传输层协商分辨率时用来回读实际值。
    #[allow(dead_code)]
    pub fn dimensions(&self) -> (u32, u32) {
        (self.width, self.height)
    }
}

/// 从 WGC 纹理直接转 NV12 并调用 NVENC 的通用硬件编码管线：
/// 采集纹理 → D3D11 视频处理器缩放/色彩转换 → NV12 纹理 → NVENC H.264 码流。
/// 远程控制会话与看屏 30fps 视频流共用这一份实现（不各写一套 D3D11/NVENC 初始化）。
pub(crate) struct H264TextureEncoder {
    // encoder 必须先析构(注销 NV12 纹理),再让纹理/视图释放。
    encoder: NvencDxEncoder,
    out_view: ID3D11VideoProcessorOutputView,
    processor: ID3D11VideoProcessor,
    enumerator: ID3D11VideoProcessorEnumerator,
    _nv12_texture: ID3D11Texture2D,
    video_device: ID3D11VideoDevice,
    video_context: ID3D11VideoContext,
    in_desc: D3D11_VIDEO_PROCESSOR_INPUT_VIEW_DESC,
    width: u32,
    height: u32,
}

impl H264TextureEncoder {
    #[allow(clippy::too_many_arguments)]
    pub(crate) fn new(
        device: &ID3D11Device,
        context: &ID3D11DeviceContext,
        src_width: u32,
        src_height: u32,
        out_width: u32,
        out_height: u32,
        bitrate_bps: u32,
        fps: u32,
    ) -> Result<Self, String> {
        if src_width == 0 || src_height == 0 || out_width == 0 || out_height == 0 {
            return Err("硬件编码尺寸无效".to_string());
        }
        let video_device: ID3D11VideoDevice = device
            .cast()
            .map_err(|e| format!("取视频设备接口失败：{e}"))?;
        let video_context: ID3D11VideoContext = context
            .cast()
            .map_err(|e| format!("取视频上下文失败：{e}"))?;
        let content_desc = D3D11_VIDEO_PROCESSOR_CONTENT_DESC {
            InputFrameFormat: D3D11_VIDEO_FRAME_FORMAT_PROGRESSIVE,
            InputFrameRate: DXGI_RATIONAL {
                Numerator: fps,
                Denominator: 1,
            },
            InputWidth: src_width,
            InputHeight: src_height,
            OutputFrameRate: DXGI_RATIONAL {
                Numerator: fps,
                Denominator: 1,
            },
            OutputWidth: out_width,
            OutputHeight: out_height,
            Usage: D3D11_VIDEO_USAGE_PLAYBACK_NORMAL,
        };
        let enumerator =
            unsafe { video_device.CreateVideoProcessorEnumerator(&content_desc) }
                .map_err(|e| format!("创建视频处理器枚举器失败：{e}"))?;
        let processor = unsafe { video_device.CreateVideoProcessor(&enumerator, 0) }
            .map_err(|e| format!("创建视频处理器失败：{e}"))?;

        let nv12_desc = D3D11_TEXTURE2D_DESC {
            Width: out_width,
            Height: out_height,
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
        let mut nv12_texture: Option<ID3D11Texture2D> = None;
        unsafe { device.CreateTexture2D(&nv12_desc, None, Some(&mut nv12_texture)) }
            .map_err(|e| format!("创建 NV12 纹理失败：{e}"))?;
        let nv12_texture = nv12_texture.ok_or_else(|| "NV12 纹理为空".to_string())?;

        let out_desc = D3D11_VIDEO_PROCESSOR_OUTPUT_VIEW_DESC {
            ViewDimension: D3D11_VPOV_DIMENSION_TEXTURE2D,
            Anonymous: D3D11_VIDEO_PROCESSOR_OUTPUT_VIEW_DESC_0 {
                Texture2D: D3D11_TEX2D_VPOV { MipSlice: 0 },
            },
        };
        let mut out_view: Option<ID3D11VideoProcessorOutputView> = None;
        unsafe {
            video_device.CreateVideoProcessorOutputView(
                &nv12_texture,
                &enumerator,
                &out_desc,
                Some(&mut out_view),
            )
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
            out_width,
            out_height,
            Codec::H264,
            bitrate_bps.max(500_000),
            fps.max(1),
        )?;
        encoder.register_texture(nv12_texture.as_raw() as *mut c_void)?;
        Ok(Self {
            encoder,
            out_view,
            processor,
            enumerator,
            _nv12_texture: nv12_texture,
            video_device,
            video_context,
            in_desc,
            width: out_width,
            height: out_height,
        })
    }

    pub(crate) fn dimensions(&self) -> (u32, u32) {
        (self.width, self.height)
    }

    pub(crate) fn encode_texture(
        &mut self,
        texture: &ID3D11Texture2D,
        force_keyframe: bool,
    ) -> Result<Option<(Vec<u8>, bool)>, String> {
        let mut in_view: Option<ID3D11VideoProcessorInputView> = None;
        unsafe {
            self.video_device.CreateVideoProcessorInputView(
                texture,
                &self.enumerator,
                &self.in_desc,
                Some(&mut in_view),
            )
        }
        .map_err(|e| format!("创建输入视图失败：{e}"))?;
        let in_view = in_view.ok_or_else(|| "输入视图为空".to_string())?;
        let mut stream = D3D11_VIDEO_PROCESSOR_STREAM::default();
        stream.Enable = TRUE;
        stream.OutputIndex = 0;
        stream.InputFrameOrField = 0;
        stream.pInputSurface = std::mem::ManuallyDrop::new(Some(in_view));
        unsafe {
            self.video_context
                .VideoProcessorBlt(&self.processor, &self.out_view, 0, &[stream])
        }
        .map_err(|e| format!("视频处理器转换失败：{e}"))?;
        if force_keyframe {
            self.encoder.request_idr();
        }
        self.encoder.encode_packet()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::Win32::Foundation::HMODULE;
    use windows::Win32::Graphics::Direct3D::{
        D3D_DRIVER_TYPE_HARDWARE, D3D_FEATURE_LEVEL_11_0,
    };

    /// 真实 NVENC 硬件验收(默认忽略):合成 35 帧纯色 BGRA 纹理,逐帧经 D3D11 VideoProcessor
    /// 转 NV12 后硬件编码;检查首帧与第 31 帧是带 SPS/PPS 的关键帧、其余是 P 帧。
    /// 设置 IHUI_NVENC_DUMP_PATH 可把每包 base64 落盘,交给服务端 PyAV 解码端到端验证。
    #[test]
    #[ignore = "需要真实 NVIDIA NVENC 硬件与图形桌面,按需手动运行"]
    fn h264_texture_encoder_emits_keyframes_and_packets() {
        use base64::Engine;
        use windows::Win32::Graphics::Direct3D11::{
            D3D11CreateDevice, D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_SDK_VERSION,
        };

        unsafe {
            let mut device: Option<ID3D11Device> = None;
            let mut context: Option<ID3D11DeviceContext> = None;
            D3D11CreateDevice(
                None,
                D3D_DRIVER_TYPE_HARDWARE,
                HMODULE::default(),
                D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                Some(&[D3D_FEATURE_LEVEL_11_0]),
                D3D11_SDK_VERSION,
                Some(&mut device),
                None,
                Some(&mut context),
            )
            .expect("创建 D3D11 设备");
            let device = device.expect("D3D11 设备为空");
            let context = context.expect("D3D11 上下文为空");
            let width = 320u32;
            let height = 180u32;
            let desc = D3D11_TEXTURE2D_DESC {
                Width: width,
                Height: height,
                MipLevels: 1,
                ArraySize: 1,
                Format: DXGI_FORMAT_B8G8R8A8_UNORM,
                SampleDesc: DXGI_SAMPLE_DESC {
                    Count: 1,
                    Quality: 0,
                },
                Usage: D3D11_USAGE_DEFAULT,
                BindFlags: (D3D11_BIND_SHADER_RESOURCE.0 | D3D11_BIND_RENDER_TARGET.0) as u32,
                CPUAccessFlags: 0,
                MiscFlags: 0,
            };
            let mut texture: Option<ID3D11Texture2D> = None;
            device
                .CreateTexture2D(&desc, None, Some(&mut texture))
                .expect("创建输入纹理");
            let texture = texture.expect("输入纹理为空");
            let resource: ID3D11Resource = texture.cast().expect("转输入资源接口");
            let mut encoder = H264TextureEncoder::new(
                &device, &context, width, height, width, height, 3_000_000, 30,
            )
            .expect("初始化 H264TextureEncoder 失败");
            assert_eq!(encoder.dimensions(), (width, height));

            let mut dump = String::new();
            let mut keyframes = Vec::new();
            for index in 0..35u32 {
                let pixels: Vec<u8> = (0..(width * height))
                    .flat_map(|pixel| {
                        let base = ((index * 7) % 256) as u8;
                        [
                            base.wrapping_add(pixel as u8),
                            base.wrapping_mul(3),
                            base.wrapping_add(80),
                            255,
                        ]
                    })
                    .collect();
                context.UpdateSubresource(
                    &resource,
                    0,
                    None,
                    pixels.as_ptr() as *const c_void,
                    width * 4,
                    0,
                );
                let want_keyframe = index == 0 || index == 30;
                let (packet, is_keyframe) = encoder
                    .encode_texture(&texture, want_keyframe)
                    .expect("硬件编码单帧失败")
                    .expect("NVENC 未返回码流");
                assert!(!packet.is_empty(), "第{index}帧码流为空");
                assert_eq!(is_keyframe, want_keyframe, "第{index}帧关键帧标记不符");
                if is_keyframe {
                    keyframes.push(index);
                }
                if std::env::var("IHUI_NVENC_DUMP_PATH").is_ok() {
                    dump.push_str(&format!(
                        "{{\"width\":{width},\"height\":{height},\"keyframe\":{is_keyframe},\"data\":\"{}\"}}\n",
                        base64::engine::general_purpose::STANDARD.encode(&packet)
                    ));
                }
            }
            assert_eq!(keyframes, vec![0, 30]);
            if let Ok(path) = std::env::var("IHUI_NVENC_DUMP_PATH") {
                if !path.trim().is_empty() {
                    std::fs::write(path, dump).expect("写出 NVENC 码流样本");
                }
            }
        }
    }
}

impl Drop for NvencDxEncoder {
    fn drop(&mut self) {
        unsafe {
            if !self.registered.is_null() {
                if let Some(f) = self.api.nvEncUnregisterResource {
                    f(self.session, self.registered);
                }
            }
            if !self.bitstream.is_null() {
                if let Some(f) = self.api.nvEncDestroyBitstreamBuffer {
                    f(self.session, self.bitstream);
                }
            }
            if !self.session.is_null() {
                if let Some(f) = self.api.nvEncDestroyEncoder {
                    f(self.session);
                }
            }
        }
    }
}

// SAFETY: 编码器内部只持有驱动句柄，调用方保证单线程使用。
unsafe impl Send for NvencDxEncoder {}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
