// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 通义灵码(lingma,阿里)上游适配器(2026-10-27 立,2026-12-20 收敛到共用工厂)。
 * DashScope OpenAI 兼容模式(国内/国际按 secrets.region 切换);请求翻译、模型清单、
 * 健康检查、鉴权判定与失败分级由 openai-bearer-adapter.ts 统一承载。
 * 灵码套餐余额无公开端点(阿里只在控制台页展示)⇒ getQuota 如实未判定,不发请求不猜字段。
 */
import { asTrimmedString as str } from '@ihui/shared/utils/trim-string'
import type { AdapterAccountContext } from '../relay-upstream-adapters.js'
import type { TranslatedChunk } from '../relay-upstream-adapters.js'
import { createOpenAiBearerAdapter, openAiErrorFrame } from './openai-bearer-adapter.js'
import { AUTH_BODY_TEXT } from './auth-body-markers.js'

/** DashScope OpenAI 兼容模式,国内(aliyun.com) */
const DASHSCOPE_CN_BASE = 'https://dashscope.aliyuncs.com'
/** DashScope OpenAI 兼容模式,国际(alibabacloud.com;国际版 Token 预留) */
const DASHSCOPE_INTL_BASE = 'https://dashscope-intl.aliyuncs.com'
const CHAT_PATH = '/compatible-mode/v1/chat/completions'
const MODELS_PATH = '/compatible-mode/v1/models'

/** 地域选择:secrets.region === 'intl' 走国际域名,其余(含缺省)走国内 */
function resolveBase(ctx: AdapterAccountContext): string {
  return str(ctx.credentials.secrets['region']) === 'intl' ? DASHSCOPE_INTL_BASE : DASHSCOPE_CN_BASE
}

/**
 * 错误帧识别(两形,HTTP 200 也可能出现):
 * - {"error":{code,message}}(OpenAI 兼容模式)
 * - {"code":"...","message":"...","request_id":"..."}(DashScope 原生;无 choices/usage 才算)
 */
function extractErrorFrame(rec: Record<string, unknown>): TranslatedChunk | null {
  const openAi = openAiErrorFrame(rec)
  if (openAi) return openAi
  const code = rec['code']
  if (typeof code === 'string' && code !== '' && !('choices' in rec) && !('usage' in rec)) {
    const message = typeof rec['message'] === 'string' ? rec['message'] : ''
    return { openaiChunk: { error: { code, message, type: 'upstream_error' } }, done: true }
  }
  return null
}

/** 常见鉴权失效文案/错误码标记(小写比对;InvalidApiKey/AccessDenied 为 DashScope 公开错误码) */
const AUTH_BODY_MARKERS = [
  AUTH_BODY_TEXT.invalidApiKeyCompact,
  AUTH_BODY_TEXT.invalidApiKeySnake,
  AUTH_BODY_TEXT.accessDeniedCompact,
  AUTH_BODY_TEXT.unauthorized,
  AUTH_BODY_TEXT.authenticationFailed,
  AUTH_BODY_TEXT.tokenExpired,
]

export const lingmaAdapter = createOpenAiBearerAdapter({
  providerCode: 'lingma',
  label: 'lingma',
  missingTokenMessage: 'lingma 账号缺少 token(tokenEnc 未导入或未解密)',
  resolveBaseUrl: resolveBase,
  chatPath: CHAT_PATH,
  modelsPath: MODELS_PATH,
  extractErrorFrame,
  shapeMismatchError: '模型清单响应缺少 data 数组(形状不符 ⇒ 未判定)',
  authBodyMarkers: AUTH_BODY_MARKERS,
  extraRatePattern: /throttling/i,
  quotaSupported: false,
  async getQuota() {
    return {
      ok: false,
      error:
        '灵码套餐/余额查询无公开端点(2026-10-27 取证,阿里只在控制台页展示) ⇒ 未判定(未发请求,不猜字段)',
    }
  },
})
