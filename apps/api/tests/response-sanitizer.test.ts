// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import {
  buildSensitiveKeySet,
  isSensitiveKey,
  maskValue,
  createMaskRule,
  applyMaskStrategy,
  sanitizeData,
  MaskStrategy,
  DataMaskingPipeline,
  DEFAULT_SENSITIVE_KEYS,
  isNoMaskPath,
} from '../src/plugins/response-sanitizer.js'

describe('response-sanitizer — buildSensitiveKeySet', () => {
  it('包含默认敏感字段', () => {
    const keys = buildSensitiveKeySet()
    expect(keys.has('password')).toBe(true)
    expect(keys.has('phone')).toBe(true)
    expect(keys.has('idcard')).toBe(true)
    expect(keys.has('bankcard')).toBe(true)
    expect(keys.has('email')).toBe(true)
    expect(keys.has('token')).toBe(true)
    expect(keys.has('secret')).toBe(true)
  })

  it('合并 extraKeys', () => {
    const keys = buildSensitiveKeySet(['apikey', 'sessionid'])
    expect(keys.has('apikey')).toBe(true)
    expect(keys.has('sessionid')).toBe(true)
    expect(keys.has('password')).toBe(true)
  })

  it('extraKeys 大小写归一化', () => {
    const keys = buildSensitiveKeySet(['APIKey'])
    expect(keys.has('apikey')).toBe(true)
  })
})

describe('response-sanitizer — isSensitiveKey', () => {
  const keys = buildSensitiveKeySet()

  it('精确匹配', () => {
    expect(isSensitiveKey('password', keys)).toBe(true)
  })

  it('子串匹配 (passwordHash)', () => {
    expect(isSensitiveKey('passwordHash', keys)).toBe(true)
  })

  it('大小写不敏感', () => {
    expect(isSensitiveKey('PASSWORD', keys)).toBe(true)
    expect(isSensitiveKey('UserPhone', keys)).toBe(true)
  })

  it('非敏感字段', () => {
    expect(isSensitiveKey('username', keys)).toBe(false)
    expect(isSensitiveKey('createdAt', keys)).toBe(false)
  })

  // 2026-10-26:`csrfToken` 曾被 "token" 子串误伤成 ***,而配套 cookie 是 HttpOnly,
  // 前端只能从响应体取 ⇒ /api/csrf-token 事实上不可用。钉死它不是敏感字段。
  it('csrfToken 属于交付给客户端的凭据,不得打码', () => {
    expect(isSensitiveKey('csrfToken', keys)).toBe(false)
    expect(sanitizeData({ csrfToken: 'sig.expiry.nonce' }, keys)).toEqual({
      csrfToken: 'sig.expiry.nonce',
    })
  })

  // 2026-12-05:成本预检区间是计量数字,不是凭据;P50/P75 四个字段都必须原样返回。
  it('成本预检 P50/P75 区间字段不得打码', () => {
    const estimate = {
      estimatedTokensOutLow: 134,
      estimatedTokensOutHigh: 407,
      estimatedTokensLow: 1548,
      estimatedTokensHigh: 1821,
      estimatedCostUsdLow: 0.001816,
    }
    expect(sanitizeData(estimate, keys)).toEqual(estimate)
  })

  // 2026-10-27:号池列表行投影里的三个字段被 "token" 子串误伤成 *** —— 前两个是时间戳、
  // 后一个是布尔,前端 `new Date('***')` 抛 RangeError 整页崩(admin 真机复现)。
  it('号池行的时间戳与「有无票」布尔不得打码', () => {
    const row = {
      tokenExpiresAt: '2026-10-28T04:17:50.000Z',
      refreshExpiresAt: '2027-04-07T00:15:04.000Z',
      hasRefreshToken: true,
    }
    expect(isSensitiveKey('tokenExpiresAt', keys)).toBe(false)
    expect(isSensitiveKey('refreshExpiresAt', keys)).toBe(false)
    expect(isSensitiveKey('hasRefreshToken', keys)).toBe(false)
    expect(sanitizeData(row, keys)).toEqual(row)
  })

  // 2026-11-28:注册表治理 E2E 真跑抓到 "token" 子串误伤:
  // precheckToken 被打码后 DELETE 必然 400,删除审批链不可用;
  // maxTokens 是模型输出配置,打码会让定义详情失真。
  it('注册表 precheckToken 与 maxTokens 不得打码', () => {
    const row = {
      precheckToken: 'pc_abcdefghijklmnopqrstuvwxyz012345',
      maxTokens: 8192,
    }
    expect(isSensitiveKey('precheckToken', keys)).toBe(false)
    expect(isSensitiveKey('maxTokens', keys)).toBe(false)
    expect(sanitizeData(row, keys)).toEqual(row)
  })

  // 2026-12-04:消息 metadata.usageDetail 用 camelCase 计量键,'token' 子串规则
  // 会把它们整值打成 "***" ⇒ 刷新历史后用量/费用徽章读不到数(表现为"刷新即消失")。
  // 这些都是公开计量数字,不是凭据。
  it('消息计量 usageDetail 的 camelCase token 计数不得打码', () => {
    const usageDetail = {
      totalTokens: 1429,
      promptTokens: 1420,
      completionTokens: 9,
      reasoningTokens: null,
      cacheReadTokens: 0,
      cacheWriteTokens: null,
      firstTokenMs: 812,
      durationMs: 2103,
      model: 'glm-5.3',
      costUsd: null,
    }
    for (const key of Object.keys(usageDetail)) {
      if (key.toLowerCase().includes('token')) expect(isSensitiveKey(key, keys)).toBe(false)
    }
    expect(sanitizeData({ metadata: { usageDetail } }, keys)).toEqual({
      metadata: { usageDetail },
    })
    // 裸 tokens 列仍按凭据面处理,不经本次白名单放行
    expect(isSensitiveKey('tokens', keys)).toBe(true)
  })

  // 2026-12-16:RN 真机「用量统计」抓到 `/api/v1/ai/usage/{quota,stats}` 的
  // used_tokens / total_input_tokens / total_output_tokens 与 breakdown 内的
  // input_tokens / output_tokens 被打成 "***",前端 formatTokens 只能原样显示 "***"。
  // 这些是本端点的计费数字,不是凭据;真实凭据字段必须继续脱敏。
  it('用量统计端点 token 计量字段不得打码', () => {
    const quota = {
      user_id: '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35',
      used_tokens: 12345,
      quota_limit: 10_000_000,
      remaining: 9_987_655,
      usage_percent: 0.12,
    }
    const stats = {
      user_id: '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35',
      days: 30,
      total_tokens: 12345,
      total_input_tokens: 12000,
      total_output_tokens: 345,
      total_cost: 0.42,
      total_calls: 7,
      daily_breakdown: { '2026-12-16': { input_tokens: 12000, output_tokens: 345, total_tokens: 12345, cost: 0.42, calls: 7 } },
      model_breakdown: { 'glm-5.3': { input_tokens: 12000, output_tokens: 345, total_tokens: 12345, cost: 0.42, calls: 7 } },
    }
    expect(sanitizeData(quota, keys)).toEqual(quota)
    expect(sanitizeData(stats, keys)).toEqual(stats)
    for (const key of [
      'used_tokens',
      'usedTokens',
      'total_input_tokens',
      'totalInputTokens',
      'total_output_tokens',
      'totalOutputTokens',
      'input_tokens',
      'inputTokens',
      'output_tokens',
      'outputTokens',
    ]) {
      expect(isSensitiveKey(key, keys)).toBe(false)
    }
    // 凭据本体不得被这次放行连带漏出
    expect(isSensitiveKey('access_token', keys)).toBe(true)
    expect(isSensitiveKey('refresh_token', keys)).toBe(true)
    expect(isSensitiveKey('token', keys)).toBe(true)
  })
})

describe('response-sanitizer — 公开榜单路径豁免', () => {
  // 2026-11-28:权威榜的 OpenRouter `tokens` 被 "token" 子串规则打成 ***,
  // 页面的真实用量卡片和综合榜整列看起来像数据缺失。公开榜单只含公开计量,
  // 按路径整体豁免,不能让凭据规则误伤业务数据。
  it('权威榜与状态接口不脱敏', () => {
    expect(isNoMaskPath('/api/ai-world/authoritative-leaderboard?x=1')).toBe(true)
    expect(isNoMaskPath('/api/ai-world/authoritative-leaderboard/status')).toBe(true)
  })

  it('其他接口仍按原规则脱敏', () => {
    expect(isNoMaskPath('/api/auth/token')).toBe(false)
    expect(isNoMaskPath('/oauth/token')).toBe(true)
    expect(isNoMaskPath('/.well-known/openid-configuration')).toBe(true)
  })
})

describe('response-sanitizer — maskValue (旧版简单脱敏)', () => {
  it('phone 保留前 3 后 4', () => {
    expect(maskValue('phone', '13812345678')).toBe('138****5678')
  })

  it('phone 短号码直接掩码', () => {
    expect(maskValue('phone', '12345')).toBe('***')
  })

  it('email 保留首字符+域名', () => {
    expect(maskValue('email', 'user@example.com')).toBe('u***@example.com')
  })

  it('email 无 @ 符号', () => {
    expect(maskValue('email', 'noemail')).toBe('***')
  })

  it('idcard 保留前 6 后 4', () => {
    const result = maskValue('idCard', '110101199001011234') as string
    expect(result.startsWith('110101')).toBe(true)
    expect(result.endsWith('1234')).toBe(true)
    expect(result).toContain('*')
  })

  it('非字符串值返回 ***', () => {
    expect(maskValue('password', 12345)).toBe('***')
    expect(maskValue('password', null)).toBe('***')
    expect(maskValue('password', { a: 1 })).toBe('***')
  })

  it('其他敏感字段统一 ***', () => {
    expect(maskValue('password', 'secret123')).toBe('***')
    expect(maskValue('token', 'jwt-payload')).toBe('***')
  })
})

describe('response-sanitizer — createMaskRule', () => {
  it('默认策略 FULL', () => {
    const rule = createMaskRule('password')
    expect(rule.field).toBe('password')
    expect(rule.strategy).toBe(MaskStrategy.FULL)
    expect(rule.keepPrefix).toBe(0)
    expect(rule.keepSuffix).toBe(0)
    expect(rule.enabled).toBe(true)
  })

  it('指定策略+选项', () => {
    const rule = createMaskRule('phone', MaskStrategy.PARTIAL, {
      keepPrefix: 3,
      keepSuffix: 4,
      enabled: false,
    })
    expect(rule.strategy).toBe(MaskStrategy.PARTIAL)
    expect(rule.keepPrefix).toBe(3)
    expect(rule.keepSuffix).toBe(4)
    expect(rule.enabled).toBe(false)
  })
})

describe('response-sanitizer — applyMaskStrategy', () => {
  const secretKey = Buffer.from('test-secret-key-32-bytes-long!!!!', 'utf8')

  it('FULL → [REDACTED]', () => {
    const rule = createMaskRule('x', MaskStrategy.FULL)
    expect(applyMaskStrategy(rule, 'anything', secretKey)).toBe('[REDACTED]')
  })

  it('PARTIAL 保留前缀+后缀', () => {
    const rule = createMaskRule('x', MaskStrategy.PARTIAL, { keepPrefix: 2, keepSuffix: 2 })
    expect(applyMaskStrategy(rule, 'abcdefgh', secretKey)).toBe('ab****gh')
  })

  it('PARTIAL 过短时返回 ***', () => {
    const rule = createMaskRule('x', MaskStrategy.PARTIAL, { keepPrefix: 5, keepSuffix: 5 })
    expect(applyMaskStrategy(rule, 'abc', secretKey)).toBe('***')
  })

  it('KEEP_PREFIX 保留前 N', () => {
    const rule = createMaskRule('x', MaskStrategy.KEEP_PREFIX, { keepPrefix: 3 })
    expect(applyMaskStrategy(rule, 'abcdefg', secretKey)).toBe('abc***')
  })

  it('KEEP_PREFIX 过短返回 ***', () => {
    const rule = createMaskRule('x', MaskStrategy.KEEP_PREFIX, { keepPrefix: 10 })
    expect(applyMaskStrategy(rule, 'abc', secretKey)).toBe('***')
  })

  it('HASH 返回 sha256 截断 16 位', () => {
    const rule = createMaskRule('x', MaskStrategy.HASH)
    const result = applyMaskStrategy(rule, 'test', secretKey)
    expect(result).toHaveLength(16)
    expect(result).toMatch(/^[0-9a-f]{16}$/)
  })

  it('HMAC 返回 hmac 截断 16 位', () => {
    const rule = createMaskRule('x', MaskStrategy.HMAC)
    const result = applyMaskStrategy(rule, 'test', secretKey)
    expect(result).toHaveLength(16)
    expect(result).toMatch(/^[0-9a-f]{16}$/)
  })

  it('AES 返回 AES: 前缀 + base64', () => {
    const rule = createMaskRule('x', MaskStrategy.AES)
    const result = applyMaskStrategy(rule, 'test', secretKey)
    expect(result.startsWith('AES:')).toBe(true)
  })

  it('EMAIL 邮箱脱敏', () => {
    const rule = createMaskRule('x', MaskStrategy.EMAIL)
    expect(applyMaskStrategy(rule, 'user@example.com', secretKey)).toBe('u***@example.com')
  })

  it('PHONE 手机脱敏', () => {
    const rule = createMaskRule('x', MaskStrategy.PHONE)
    expect(applyMaskStrategy(rule, '13812345678', secretKey)).toBe('138****5678')
  })

  it('ID_CARD 身份证脱敏', () => {
    const rule = createMaskRule('x', MaskStrategy.ID_CARD)
    const result = applyMaskStrategy(rule, '110101199001011234', secretKey) as string
    expect(result.startsWith('110101')).toBe(true)
    expect(result.endsWith('1234')).toBe(true)
  })

  it('CUSTOM 自定义函数', () => {
    const rule = createMaskRule('x', MaskStrategy.CUSTOM, {
      customFn: (v) => `CUSTOM:${String(v).toUpperCase()}`,
    })
    expect(applyMaskStrategy(rule, 'hello', secretKey)).toBe('CUSTOM:HELLO')
  })

  it('CUSTOM 无函数返回 [REDACTED]', () => {
    const rule = createMaskRule('x', MaskStrategy.CUSTOM)
    expect(applyMaskStrategy(rule, 'hello', secretKey)).toBe('[REDACTED]')
  })

  it('CUSTOM 函数抛错返回 [ERROR]', () => {
    const rule = createMaskRule('x', MaskStrategy.CUSTOM, {
      customFn: () => {
        throw new Error('boom')
      },
    })
    expect(applyMaskStrategy(rule, 'hello', secretKey)).toBe('[ERROR]')
  })
})

describe('response-sanitizer — sanitizeData (递归脱敏)', () => {
  const keys = buildSensitiveKeySet()

  it('递归处理嵌套对象', () => {
    const data = {
      user: 'alice',
      password: 'secret',
      profile: { phone: '13812345678', bio: 'hello' },
    }
    const out = sanitizeData(data, keys) as Record<string, unknown>
    expect(out.user).toBe('alice')
    expect(out.password).toBe('***')
    const profile = out.profile as Record<string, unknown>
    expect(profile.phone).toBe('138****5678')
    expect(profile.bio).toBe('hello')
  })

  it('递归处理数组', () => {
    const data = [
      { username: 'a', token: 't1' },
      { username: 'b', token: 't2' },
    ]
    const out = sanitizeData(data, keys) as Array<Record<string, unknown>>
    expect(out[0]!.username).toBe('a')
    expect(out[0]!.token).toBe('***')
    expect(out[1]!.token).toBe('***')
  })

  it('字段级规则优先于默认 maskValue', () => {
    const rules = [createMaskRule('password', MaskStrategy.HASH)]
    const out = sanitizeData({ password: 'secret' }, keys, { rules }) as Record<string, unknown>
    expect(out.password).toMatch(/^[0-9a-f]{16}$/)
  })

  it('disabled 规则回退到默认 maskValue', () => {
    const rules = [createMaskRule('password', MaskStrategy.HASH, { enabled: false })]
    const out = sanitizeData({ password: 'secret' }, keys, { rules }) as Record<string, unknown>
    expect(out.password).toBe('***')
  })

  it('非对象/数组原样返回', () => {
    expect(sanitizeData('hello', keys)).toBe('hello')
    expect(sanitizeData(42, keys)).toBe(42)
    expect(sanitizeData(null, keys)).toBe(null)
  })

  it('空对象返回空对象', () => {
    expect(sanitizeData({}, keys)).toEqual({})
  })

  it('空数组返回空数组', () => {
    expect(sanitizeData([], keys)).toEqual([])
  })

  it('未命中敏感字段时原样返回同一引用（供响应层跳过重复序列化）', () => {
    const data = {
      code: 0,
      data: {
        items: [
          { id: 1, title: '公开资讯', tags: ['ai'] },
          { id: 2, title: '公开资讯 2', meta: { tokens: 12 } },
        ],
      },
    }
    expect(sanitizeData(data, keys)).toBe(data)
    expect(sanitizeData(data.data.items, keys)).toBe(data.data.items)
  })

  it('仅在命中敏感字段的层级复制，未改动分支保持同一引用', () => {
    const clean = { id: 1, title: 'ok' }
    const data = { clean, nested: { password: 'secret', keep: { id: 2 } } }
    const out = sanitizeData(data, keys) as {
      clean: typeof clean
      nested: { password: string; keep: { id: number } }
    }
    expect(out).not.toBe(data)
    expect(out.clean).toBe(clean)
    expect(out.nested.password).toBe('***')
    expect(out.nested.keep).toBe(data.nested.keep)
    expect(data.nested.password).toBe('secret')
  })
})

describe('response-sanitizer — DataMaskingPipeline', () => {
  it('addRule + mask 应用规则', () => {
    const pipeline = new DataMaskingPipeline()
    pipeline.addRule(createMaskRule('ssn', MaskStrategy.FULL))
    const out = pipeline.mask({ ssn: '123-45-6789', name: 'alice' }) as Record<string, unknown>
    expect(out.ssn).toBe('[REDACTED]')
    expect(out.name).toBe('alice')
  })

  it('removeRule 移除规则', () => {
    const pipeline = new DataMaskingPipeline()
    pipeline.addRule(createMaskRule('ssn', MaskStrategy.FULL))
    expect(pipeline.removeRule('ssn')).toBe(true)
    expect(pipeline.removeRule('ssn')).toBe(false)
    const out = pipeline.mask({ ssn: '123' }) as Record<string, unknown>
    expect(out.ssn).toBe('123')
  })

  it('mask 递归处理嵌套对象', () => {
    const pipeline = new DataMaskingPipeline()
    pipeline.addRule(createMaskRule('password', MaskStrategy.FULL))
    const out = pipeline.mask({ a: { password: 'x' }, b: [{ password: 'y' }] }) as Record<
      string,
      unknown
    >
    const a = out.a as Record<string, unknown>
    const b = out.b as Array<Record<string, unknown>>
    expect(a.password).toBe('[REDACTED]')
    expect(b[0]!.password).toBe('[REDACTED]')
  })

  it('maskRows 过滤行', () => {
    const pipeline = new DataMaskingPipeline()
    pipeline.addRule(createMaskRule('secret', MaskStrategy.FULL))
    pipeline.addRowFilter((row) => row.deleted === true)
    const rows = [
      { name: 'a', secret: 'x', deleted: false },
      { name: 'b', secret: 'y', deleted: true },
    ]
    const out = pipeline.maskRows(rows)
    expect(out).toHaveLength(1)
    expect(out[0]!.name).toBe('a')
    expect(out[0]!.secret).toBe('[REDACTED]')
  })

  it('listAudits 返回审计记录', () => {
    const pipeline = new DataMaskingPipeline()
    pipeline.addRule(createMaskRule('password', MaskStrategy.FULL))
    pipeline.mask({ password: 'secret' })
    const audits = pipeline.listAudits()
    expect(audits.length).toBe(1)
    expect(audits[0]!.field).toBe('password')
    expect(audits[0]!.strategy).toBe(MaskStrategy.FULL)
    expect(audits[0]!.originalHash).toHaveLength(12)
    expect(audits[0]!.replaced).toBe('[REDACTED]')
  })

  it('stats 返回统计', () => {
    const pipeline = new DataMaskingPipeline()
    pipeline.addRule(createMaskRule('password', MaskStrategy.FULL))
    pipeline.addRule(createMaskRule('token', MaskStrategy.HASH))
    pipeline.mask({ password: 'x', name: 'alice' })
    pipeline.mask({ token: 'y' })
    const stats = pipeline.stats()
    expect(stats.ruleCount).toBe(2)
    expect(stats.totalMasked).toBe(2)
    expect(stats.totalSkipped).toBe(1)
    expect(stats.totalFiltered).toBe(0)
  })

  it('无规则时跳过脱敏', () => {
    const pipeline = new DataMaskingPipeline()
    const out = pipeline.mask({ password: 'secret' }) as Record<string, unknown>
    expect(out.password).toBe('secret')
    expect(pipeline.stats().totalSkipped).toBe(1)
  })

  it('DEFAULT_SENSITIVE_KEYS 覆盖凭据族,且每个名字都真的命中', () => {
    // 2026-11-01:原断言写死"8 个",而它测的是**数量**不是**覆盖** —— 于是
    // `api_key` 因为子串不匹配(`'api_key'.includes('apikey') === false`)从未生效过,
    // 这个用例照样是绿的。数量断言只能防"有人删了一行",防不了"名字根本命中不了"。
    expect(DEFAULT_SENSITIVE_KEYS).toHaveLength(14)
    expect(DEFAULT_SENSITIVE_KEYS).toContain('password')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('phone')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('idcard')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('bankcard')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('email')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('token')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('secret')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('apikey')
    // 2026-11-01 补齐的六个(注释承诺过但从未生效的那一族)
    expect(DEFAULT_SENSITIVE_KEYS).toContain('api_key')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('authorization')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('private_key')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('cookie')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('dsn')
    expect(DEFAULT_SENSITIVE_KEYS).toContain('credential')
  })

  it('每个默认键都真的能命中 isSensitiveKey(不是只躺在数组里)', () => {
    const keys = buildSensitiveKeySet()
    for (const k of DEFAULT_SENSITIVE_KEYS) {
      expect(isSensitiveKey(k, keys), `默认键 ${k} 命中不了自己`).toBe(true)
    }
    // 逐点名:这七个是"注释写了、代码没做到"的历史坑位,任何一个回退都必须翻红
    for (const name of [
      'api_key',
      'apiKey',
      'authorization',
      'private_key',
      'cookie',
      'dsn',
      'credential',
    ]) {
      expect(isSensitiveKey(name, keys), `${name} 必须命中`).toBe(true)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
