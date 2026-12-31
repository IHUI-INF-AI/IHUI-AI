// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * APK 下载腿判据取证(2026-11-04 立)。
 *
 * 成对给夹具是刻意的:每一档「允许走国内腿」的条件都必须同时给出「摘掉该条件即退回主腿」
 * 的反例。否则判据可以被人整颗关掉而测试全绿 —— 本仓最高频的失效型(门恒绿两大成因之一)。
 */
import { describe, expect, it } from 'vitest'

import {
  APK_MIN_BYTES,
  APK_PROBE_BYTES,
  APK_SELF_HOSTED_ORIGIN,
  buildLegCandidates,
  buildSelfHostedApkUrl,
  isAllowedLegUrl,
  isSelfHostedApkDownloadUrl,
  isSelfHostedApkUrl,
  parseProbeTotal,
  pickLeg,
  resolveApkDownloadUrl,
  type LegProbe,
  type LegProbeTransport,
} from '../apk-download-legs'

const SITE = 'https://www.aizhs.top/remote-images/download/ihui-ai-latest.apk'
const CN_LEG = 'https://www.aizhs.top/downloads/mobile/ihui-ai-latest.apk'
const TOTAL = 84915649

function probe(over: Partial<LegProbe> = {}): LegProbe {
  return {
    id: 'site',
    url: SITE,
    status: 206,
    totalBytes: TOTAL,
    receivedBytes: APK_PROBE_BYTES,
    elapsedMs: 5000,
    error: null,
    ...over,
  }
}
function cnProbe(over: Partial<LegProbe> = {}): LegProbe {
  return probe({ id: 'cn', url: CN_LEG, elapsedMs: 300, ...over })
}

describe('允许域(字面量白名单,不许拼变量)', () => {
  it.each([
    SITE,
    'https://apk.aizhs.top/download/ihui-ai-0.0.18-26110608.apk?OSSAccessKeyId=x&Expires=1&Signature=y',
    CN_LEG,
    'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.34.2-103402000.apk',
    'https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/x/ihui-ai-latest.apk',
    'https://objects.githubusercontent.com/x',
  ])('%s ⇒ 放行', (u) => expect(isAllowedLegUrl(u)).toBe(true))

  it.each([
    'http://www.aizhs.top/remote-images/download/ihui-ai-latest.apk',
    'https://evil.com/ihui-ai-latest.apk',
    'https://www.aizhs.top.evil.com/ihui-ai-latest.apk',
    'http://apk.aizhs.top/download/ihui-ai-latest.apk',
    'https://apk.aizhs.top.evil.com/download/ihui-ai-latest.apk',
    'http://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.34.2-103402000.apk',
    'https://fast.aizhs.top/downloads/mobile/ihui-ai-1.34.2-103402000.apk',
    'file:///sdcard/ihui-ai-latest.apk',
    '',
    'not a url',
  ])('%s ⇒ 拒绝', (u) => expect(isAllowedLegUrl(u)).toBe(false))
})

describe('生产自建直出地址(零成本高速源)', () => {
  it('版本号 + 构建号齐全 ⇒ 拼出版本化直链', () => {
    expect(buildSelfHostedApkUrl('1.34.2', 103402000)).toBe(
      `${APK_SELF_HOSTED_ORIGIN}/downloads/mobile/ihui-ai-1.34.2-103402000.apk`,
    )
  })
  it.each([
    ['1.34', 103402000],
    ['1.34.2.1', 103402000],
    ['latest', 103402000],
    ['1.34.2', null],
    ['1.34.2', 0],
    [null, 103402000],
  ])('不合规输入 %s / %s ⇒ null(交给服务端原地址)', (v, b) => {
    expect(buildSelfHostedApkUrl(v as string | null, b as number | null)).toBeNull()
  })
  it('自建直出判据只认本域 /downloads/mobile/*.apk', () => {
    expect(
      isSelfHostedApkUrl(`${APK_SELF_HOSTED_ORIGIN}/downloads/mobile/ihui-ai-1.34.2-103402000.apk`),
    ).toBe(true)
    expect(isSelfHostedApkUrl('https://www.aizhs.top/downloads/mobile/ihui-ai-latest.apk')).toBe(
      false,
    )
    expect(isSelfHostedApkUrl(`${APK_SELF_HOSTED_ORIGIN}/api/app-version/download/latest`)).toBe(
      false,
    )
    expect(isSelfHostedApkUrl('https://fast.aizhs.top:8443.evil.com/downloads/mobile/x.apk')).toBe(
      false,
    )
  })
  it('快腿下载入口判据同时认服务端跳板 /api/app-version/download/latest,且同域限制不放宽', () => {
    expect(
      isSelfHostedApkDownloadUrl(
        `${APK_SELF_HOSTED_ORIGIN}/api/app-version/download/latest?platform=android`,
      ),
    ).toBe(true)
    expect(
      isSelfHostedApkDownloadUrl(
        `${APK_SELF_HOSTED_ORIGIN}/downloads/mobile/ihui-ai-1.35.0-103500000.apk`,
      ),
    ).toBe(true)
    expect(
      isSelfHostedApkDownloadUrl('https://www.aizhs.top/api/app-version/download/latest'),
    ).toBe(false)
    expect(isSelfHostedApkDownloadUrl(`${APK_SELF_HOSTED_ORIGIN}/downloads/mobile/evil.html`)).toBe(
      false,
    )
  })
})

describe('候选腿', () => {
  it('只有服务端下发的一条腿（2026-12-07 收敛后不再追加国内腿）', () => {
    expect(buildLegCandidates(SITE)).toEqual([{ id: 'site', url: SITE }])
  })
  it('服务端下发的就是 apk.aizhs.top 时同样只有这一条', () => {
    expect(buildLegCandidates('https://apk.aizhs.top/ihui-ai-latest.apk')).toEqual([
      { id: 'site', url: 'https://apk.aizhs.top/ihui-ai-latest.apk' },
    ])
  })
  it('主腿非法 ⇒ 空清单(连主腿都不替它猜)', () => {
    expect(buildLegCandidates('https://evil.com/x.apk')).toEqual([])
  })
})

describe('探针总量:206 取 Content-Range,200 无 Range 才退 Content-Length', () => {
  it(`bytes 0-${APK_PROBE_BYTES - 1}/${TOTAL} ⇒ ${TOTAL}`, () => {
    expect(parseProbeTotal(`bytes 0-${APK_PROBE_BYTES - 1}/${TOTAL}`)).toBe(TOTAL)
  })
  it.each([null, '', 'bytes 0-1/0', 'bytes 0-1/not-a-number'])('%s ⇒ null', (v) =>
    expect(parseProbeTotal(v)).toBeNull(),
  )
  it('Content-Range 读不懂 ⇒ null,不拿分片长度冒充总量', () => {
    expect(parseProbeTotal('bytes 0-1/*', String(TOTAL))).toBeNull()
  })
  it.each([String(TOTAL), ` ${TOTAL} `])(
    '没有 Content-Range、Content-Length=%s ⇒ 总量(不认 Range 的整包腿)',
    (v) => expect(parseProbeTotal(null, v)).toBe(TOTAL),
  )
  it.each([null, '', 'not-a-number', '0', '-1'])('Content-Length=%s ⇒ null', (v) =>
    expect(parseProbeTotal(null, v)).toBeNull(),
  )
})

describe('pickLeg:国内腿要同时满足「更快 ∧ 体积对账 ∧ 真读到字节」', () => {
  it('两条腿同包、国内腿更快 ⇒ 走国内腿', () => {
    const out = pickLeg([probe({ elapsedMs: 5000 }), cnProbe()], SITE)
    expect(out.leg).toBe('cn')
    expect(out.url).toBe(CN_LEG)
    expect(out.reason).toContain('体积对账 same')
  })
  it('国内候选腿是 200 整包腿(不认 Range)也能选中', () => {
    const out = pickLeg(
      [probe({ elapsedMs: 5000 }), cnProbe({ status: 200, elapsedMs: 900 })],
      SITE,
    )
    expect(out.leg).toBe('cn')
    expect(out.url).toBe(CN_LEG)
    expect(out.reason).toContain('体积对账 same')
  })
  it('反向①:两条腿体积不等 ⇒ 只用权威腿(冒名旧包防线)', () => {
    const out = pickLeg([probe({ elapsedMs: 9000 }), cnProbe({ totalBytes: TOTAL + 4096 })], SITE)
    expect(out.leg).toBe('site')
    expect(out.url).toBe(SITE)
    expect(out.reason).toContain('different')
  })
  it('反向②:国内腿没真读到字节 ⇒ 淘汰', () => {
    const out = pickLeg([probe({ elapsedMs: 9000 }), cnProbe({ receivedBytes: 0 })], SITE)
    expect(out.leg).toBe('site')
  })
  it('反向③:包体积小于下限 ⇒ 淘汰(不许拿一个 HTML 错误页当安装包)', () => {
    const out = pickLeg([probe({ elapsedMs: 9000 }), cnProbe({ totalBytes: 4096 })], SITE)
    expect(out.leg).toBe('site')
  })
  it('反向④:HTTP 404 / XHR 报错 ⇒ 淘汰', () => {
    expect(pickLeg([probe({ elapsedMs: 9000 }), cnProbe({ status: 404 })], SITE).leg).toBe('site')
    expect(
      pickLeg([probe({ elapsedMs: 9000 }), cnProbe({ error: '探针 8000ms 超时' })], SITE).leg,
    ).toBe('site')
  })
  it('主腿更快 ⇒ 保持主腿(不选国内腿不是失败)', () => {
    const out = pickLeg([probe({ elapsedMs: 200 }), cnProbe({ elapsedMs: 4000 })], SITE)
    expect(out.leg).toBe('site')
  })
  it('主腿超时、只有国内腿可用 ⇒ 单边降级,并如实记原因', () => {
    const out = pickLeg([probe({ status: 0, receivedBytes: 0, error: '超时' }), cnProbe()], SITE)
    expect(out.leg).toBe('cn')
    expect(out.reason).toContain('单边降级')
  })
  it('全灭 ⇒ 保持服务端主腿,绝不抛', () => {
    const out = pickLeg(
      [
        probe({ status: 0, receivedBytes: 0, error: '超时' }),
        cnProbe({ status: 404, receivedBytes: 0 }),
      ],
      SITE,
    )
    expect(out.url).toBe(SITE)
    expect(out.leg).toBe('site')
    expect(out.probed).toBe(true)
  })
})

describe('resolveApkDownloadUrl:选腿失败不能把更新入口弄坏', () => {
  it('只有一条腿时探针通过 ⇒ 就是它', async () => {
    const onlySite: LegProbeTransport = async () => ({
      status: 206,
      totalBytes: TOTAL,
      receivedBytes: APK_PROBE_BYTES,
      elapsedMs: 300,
      error: null,
    })
    const out = await resolveApkDownloadUrl(SITE, { transport: onlySite })
    expect(out.url).toBe(SITE)
    expect(out.leg).toBe('site')
    // 只有一条腿时不跑探针（省掉最多 8 秒白等），如实标 probed=false
    expect(out.probed).toBe(false)
  })
  it('反向:两条腿都抛 ⇒ 保持主腿,不抛异常', async () => {
    const out = await resolveApkDownloadUrl(SITE, {
      transport: async () => {
        throw new Error('网络栈炸了')
      },
    })
    expect(out.url).toBe(SITE)
    expect(out.leg).toBe('site')
  })
  it('主腿非法 ⇒ 不探测,保持原样', async () => {
    const transport: LegProbeTransport = async () => {
      throw new Error('不该被调用')
    }
    const out = await resolveApkDownloadUrl('https://evil.com/x.apk', {
      transport,
    })
    expect(out.url).toBe('https://evil.com/x.apk')
    expect(out.probed).toBe(false)
  })
  it(`体积下限读数 = ${APK_MIN_BYTES}B(与单源 JSON 同值)`, () => {
    expect(APK_MIN_BYTES).toBe(52428800)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
