// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! H.264 码流格式转换。
//!
//! 硬件编码器输出的是 Annex-B（每个单元前带 00 00 01 / 00 00 00 01 起始码），
//! 浏览器 WebCodecs 要的是 AVCC（每个单元前带 4 字节大端长度），并且第一次配置
//! 时要一段 AVCDecoderConfigurationRecord（业内叫 avcC）把 SPS/PPS 交代清楚。
//! 这里只做这两件事，不碰码流内容。

/// 一个 NAL 单元在原始码流里的切片。
pub struct NalUnit<'a> {
    pub data: &'a [u8],
    pub nal_type: u8,
}

/// 按起始码切分 Annex-B 码流。空单元与越界一律跳过，不 panic。
pub fn split_annexb(data: &[u8]) -> Vec<NalUnit<'_>> {
    let mut out = Vec::new();
    let mut cursor = 0usize;
    let mut unit_start: Option<usize> = None;

    while cursor + 3 <= data.len() {
        let three_byte = data[cursor] == 0 && data[cursor + 1] == 0 && data[cursor + 2] == 1;
        let four_byte = cursor + 4 <= data.len()
            && data[cursor] == 0
            && data[cursor + 1] == 0
            && data[cursor + 2] == 0
            && data[cursor + 3] == 1;
        if three_byte || four_byte {
            let header_len = if four_byte { 4 } else { 3 };
            if let Some(start) = unit_start {
                if cursor > start {
                    out.push(NalUnit {
                        data: &data[start..cursor],
                        nal_type: data[start] & 0x1F,
                    });
                }
            }
            unit_start = Some(cursor + header_len);
            cursor += header_len;
        } else {
            cursor += 1;
        }
    }
    if let Some(start) = unit_start {
        if start < data.len() {
            out.push(NalUnit {
                data: &data[start..],
                nal_type: data[start] & 0x1F,
            });
        }
    }
    out
}

/// SPS 与 PPS，用来构造 avcC。
pub struct AvcConfig {
    pub sps: Vec<u8>,
    pub pps: Vec<u8>,
}

impl AvcConfig {
    /// 从一组 NAL 里提取 SPS（类型 7）与 PPS（类型 8）。缺任一返回 None。
    pub fn from_nals(nals: &[NalUnit<'_>]) -> Option<Self> {
        let mut sps = None;
        let mut pps = None;
        for nal in nals {
            match nal.nal_type {
                7 if sps.is_none() => sps = Some(nal.data.to_vec()),
                8 if pps.is_none() => pps = Some(nal.data.to_vec()),
                _ => {}
            }
        }
        Some(Self {
            sps: sps?,
            pps: pps?,
        })
    }
}

/// 构造 AVCDecoderConfigurationRecord。浏览器把它作为 `description` 传给解码器。
pub fn build_avcc_description(config: &AvcConfig) -> Option<Vec<u8>> {
    let sps = &config.sps;
    let pps = &config.pps;
    if sps.len() < 4 || sps.len() > u16::MAX as usize || pps.len() > u16::MAX as usize {
        return None;
    }
    let mut out = Vec::with_capacity(11 + sps.len() + pps.len());
    out.push(1); // configurationVersion
    out.push(sps[1]); // AVCProfileIndication
    out.push(sps[2]); // profile_compatibility
    out.push(sps[3]); // AVCLevelIndication
    out.push(0xFF); // 6 位保留 + lengthSizeMinusOne=3（4 字节长度）
    out.push(0xE1); // 3 位保留 + numOfSequenceParameterSets=1
    out.extend_from_slice(&(sps.len() as u16).to_be_bytes());
    out.extend_from_slice(sps);
    out.push(1); // numOfPictureParameterSets
    out.extend_from_slice(&(pps.len() as u16).to_be_bytes());
    out.extend_from_slice(pps);
    Some(out)
}

/// Annex-B 转 AVCC：去掉起始码，每个单元前写 4 字节大端长度。
pub fn annexb_to_avcc(nals: &[NalUnit<'_>]) -> Vec<u8> {
    let total: usize = nals.iter().map(|n| n.data.len() + 4).sum();
    let mut out = Vec::with_capacity(total);
    for nal in nals {
        out.extend_from_slice(&(nal.data.len() as u32).to_be_bytes());
        out.extend_from_slice(nal.data);
    }
    out
}

/// 这组 NAL 里是否含 IDR（类型 5），即关键帧。
pub fn is_keyframe(nals: &[NalUnit<'_>]) -> bool {
    nals.iter().any(|n| n.nal_type == 5)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_stream() -> Vec<u8> {
        let mut data = Vec::new();
        // 4 字节起始码 + SPS（第 1 字节 0x67 = type 7）
        data.extend_from_slice(&[0, 0, 0, 1, 0x67, 0x42, 0xC0, 0x1F]);
        // 3 字节起始码 + PPS（0x68 = type 8）
        data.extend_from_slice(&[0, 0, 1, 0x68, 0xCE, 0x3C, 0x80]);
        // 3 字节起始码 + IDR（0x65 = type 5）
        data.extend_from_slice(&[0, 0, 1, 0x65, 0x88, 0x84, 0x00]);
        data
    }

    #[test]
    fn splits_three_and_four_byte_start_codes() {
        let data = sample_stream();
        let nals = split_annexb(&data);
        assert_eq!(nals.len(), 3);
        assert_eq!(nals[0].nal_type, 7);
        assert_eq!(nals[1].nal_type, 8);
        assert_eq!(nals[2].nal_type, 5);
        assert_eq!(nals[0].data, &[0x67, 0x42, 0xC0, 0x1F]);
    }

    #[test]
    fn extracts_sps_pps_and_builds_avcc() {
        let data = sample_stream();
        let nals = split_annexb(&data);
        let config = AvcConfig::from_nals(&nals).expect("SPS/PPS 应存在");
        let desc = build_avcc_description(&config).expect("avcC 应可构造");
        // 1 + 1 + 1 + 1 + 1 + 1 + 2 + 4 + 1 + 2 + 4
        assert_eq!(desc.len(), 19);
        assert_eq!(desc[0], 1);
        assert_eq!(desc[1], 0x42);
        assert_eq!(desc[4], 0xFF);
        assert_eq!(desc[5], 0xE1);
    }

    #[test]
    fn converts_to_avcc_and_detects_keyframe() {
        let data = sample_stream();
        let nals = split_annexb(&data);
        let avcc = annexb_to_avcc(&nals);
        // 第一个单元长度应为 4，前四字节是 00 00 00 04
        assert_eq!(&avcc[0..4], &[0, 0, 0, 4]);
        assert_eq!(avcc[4], 0x67);
        assert!(is_keyframe(&nals));
    }

    #[test]
    fn empty_and_garbage_input_is_safe() {
        assert!(split_annexb(&[]).is_empty());
        assert!(split_annexb(&[1, 2, 3]).is_empty());
        assert!(AvcConfig::from_nals(&split_annexb(&[0, 0, 1, 0x65, 0xFF])).is_none());
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
