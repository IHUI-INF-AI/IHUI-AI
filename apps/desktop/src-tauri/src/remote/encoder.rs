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
                pic.encodePicFlags = NV_ENC_PIC_FLAG_FORCEIDR.0;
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

            Ok(Some(data))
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
