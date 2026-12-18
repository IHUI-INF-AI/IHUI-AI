// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方证据闸门(2026-12-14 立,2026-12-19 扩到人社/医保渠道)。
 *
 * 代办跑完拿回来的文件,必须同时满足:
 *   1. 来源地址是官方渠道域名(税务/人社/医保,https),且与办理事项所属渠道一致;
 *   2. 内容非空;
 *   3. 是真实 PDF(文件头 %PDF-);
 *   4. 指纹可用(sha256,用于后续对账与防篡改)。
 *
 * 不满足任何一条都拒收。这样“系统自己排一张证明塞进台账”在代码层就走不通。
 */
import { createHash } from 'node:crypto'

import {
  officialChannelOfUrl,
  OFFICIAL_CHANNEL_LABELS,
  type OfficialChannel,
} from './official-domains.js'

export interface EvidenceInspection {
  ok: boolean
  reason: string | null
  sha256: string
  bytes: number
  contentType: 'pdf' | 'unknown'
}

export function inspectOfficialEvidence(input: {
  sourceUrl: string | null | undefined
  buffer: Uint8Array
  /** 指定必须来自哪个官方渠道;不传则认任意官方渠道 */
  channel?: OfficialChannel
}): EvidenceInspection {
  const bytes = input.buffer.byteLength
  const sha256 = createHash('sha256').update(input.buffer).digest('hex')
  const sourceChannel = officialChannelOfUrl(input.sourceUrl)
  if (!sourceChannel) {
    return { ok: false, reason: '证据来源不是官方渠道域名，拒收', sha256, bytes, contentType: 'unknown' }
  }
  if (input.channel && sourceChannel !== input.channel) {
    return {
      ok: false,
      reason: `证据来源不是「${OFFICIAL_CHANNEL_LABELS[input.channel]}」的官方域名，拒收`,
      sha256,
      bytes,
      contentType: 'unknown',
    }
  }
  if (bytes === 0) {
    return { ok: false, reason: '证据文件为空，拒收', sha256, bytes, contentType: 'unknown' }
  }
  const head = Buffer.from(input.buffer.slice(0, 5)).toString('latin1')
  if (head !== '%PDF-') {
    return { ok: false, reason: '证据不是 PDF 文件，拒收', sha256, bytes, contentType: 'unknown' }
  }
  return { ok: true, reason: null, sha256, bytes, contentType: 'pdf' }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
