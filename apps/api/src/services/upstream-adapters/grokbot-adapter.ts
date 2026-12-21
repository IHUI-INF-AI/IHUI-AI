// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Grok Bot(SpaceXAI/xAI 常驻 Agent)上游适配器(2026-10-27 立,2026-12-20 收敛到共用工厂)。
 * OpenAI 兼容面(端点/鉴权为合理推断,改端点只改常量区);请求翻译、模型清单、健康检查、
 * 鉴权判定与失败分级由 openai-bearer-adapter.ts 统一承载,本文件只保留厂商差异与配额点查。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { asTrimmedString as str } from '@ihui/shared/utils/trim-string'
import { resolveFetchImpl } from './proxy-fetch.js'
import { createOpenAiBearerAdapter, openAiErrorFrame } from './openai-bearer-adapter.js'
import { AUTH_BODY_TEXT } from './auth-body-markers.js'

const GROKBOT_API_BASE = 'https://api.x.ai'
const CHAT_PATH = '/v1/chat/completions'
const MODELS_PATH = '/v1/models'

/** 常见鉴权失效文案标记(小写比对) */
const AUTH_BODY_MARKERS = [
  AUTH_BODY_TEXT.unauthorized,
  AUTH_BODY_TEXT.invalidApiKey,
  AUTH_BODY_TEXT.invalidApiKeySnake,
  AUTH_BODY_TEXT.missingApiKey,
  AUTH_BODY_TEXT.authenticationFailed,
  AUTH_BODY_TEXT.tokenExpired,
]

/**
 * 周配额端点(codeburn providers/grokbot.md 实弹捕获 + ai-usagebar grokbot::fetch 双源):
 * 桌面端自调 POST https://api2.cursor.sh/aiserver.v1.DashboardService/GetSandUsageStatus
 * (Connect-RPC,空 JSON body,Authorization: Bearer <cursor-access-token>)。
 * 200 但解析不出 usagePercent 数字时如实未判定并带键名清单(§0.3,不猜字段)。
 */
const SAND_USAGE_URL = 'https://api2.cursor.sh/aiserver.v1.DashboardService/GetSandUsageStatus'

export const grokbotAdapter = createOpenAiBearerAdapter({
  providerCode: 'grokbot',
  label: 'grokbot',
  missingTokenMessage:
    'grokbot 账号缺少 token(tokenEnc 未导入或未解密;daemon 凭证为 sandSealedFile 密封串,解封后入库)',
  resolveBaseUrl: () => GROKBOT_API_BASE,
  chatPath: CHAT_PATH,
  modelsPath: MODELS_PATH,
  extractErrorFrame: openAiErrorFrame,
  shapeMismatchError:
    '模型清单响应缺少 data 数组(形状不符 ⇒ 未判定;grokbot 无公开 API 文档,以实测为准)',
  authBodyMarkers: AUTH_BODY_MARKERS,
  async getQuota(ctx, opts, isAuthFailure) {
    try {
      const token = str(ctx.credentials.token)
      if (!token) {
        throw new Error(
          'grokbot 账号缺少 token(tokenEnc 未导入或未解密;daemon 凭证为 sandSealedFile 密封串,解封后入库)',
        )
      }
      const res = await resolveFetchImpl(opts ?? {})(SAND_USAGE_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          'connect-protocol-version': '1',
        },
        body: JSON.stringify({}),
      })
      const text = await res.text().catch(() => '')
      if (!res.ok) {
        return {
          ok: false,
          ...(isAuthFailure(res.status, text) ? { authFailed: true } : {}),
          error: `GetSandUsageStatus HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
        }
      }
      let body: unknown
      try {
        body = JSON.parse(text)
      } catch {
        return {
          ok: false,
          error: `GetSandUsageStatus 200 但响应非 JSON(前 200 字: ${text.slice(0, 200)}) ⇒ 未判定`,
        }
      }
      const obj =
        body && typeof body === 'object' && !Array.isArray(body)
          ? (body as Record<string, unknown>)
          : null
      const raw = obj?.['usagePercent']
      if (typeof raw !== 'number' || !Number.isFinite(raw)) {
        const keys = obj ? Object.keys(obj) : []
        return {
          ok: false,
          error: `GetSandUsageStatus 200 但 usagePercent 非数字,响应键=[${keys.join(',') || '(空)'}] ⇒ 未判定(不猜字段)`,
        }
      }
      const ratio = raw / 100
      const resetsAt =
        typeof obj?.['nextResetTimestampUtc'] === 'string'
          ? obj['nextResetTimestampUtc']
          : undefined
      const planLabel =
        typeof obj?.['grokPlanLabel'] === 'string' ? obj['grokPlanLabel'] : undefined
      return {
        ok: true,
        quota: {
          used: raw,
          unit: '% (周用量 usagePercent)',
          ratio,
          ...(resetsAt ? { resetsAt } : {}),
          ...(planLabel ? { subscriptionName: planLabel } : {}),
        },
      }
    } catch (e) {
      return { ok: false, error: `余额点查失败: ${errorMessage(e)}` }
    }
  },
})
