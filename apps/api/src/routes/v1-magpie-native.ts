// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Magpie 原生透传路由（2026-12-22 第 262 批）：
 * `GET|POST|PUT|PATCH|DELETE /v1/magpie/native/<provider>/<path>`
 * 对齐 Magpie `internal/gateway/native.go`：用供应商自己的 API Key 把请求原样送到供应商主机，
 * 响应边到边回；受限 Key / 只读 Key 拒绝、无 API Key 的账号型供应商拒绝、Select none 拒绝聊天模型、
 * 路径穿越/绝对 URL 拒绝、调用方凭据头绝不外泄，并写 Requests 用量流水。
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import {
  MagpieGatewayApiError,
  assertMagpieFullAccess,
  type MagpieGatewayCaller,
} from '../services/relay-magpie-remote-serving.js'
import { getMagpieProviderNativeTarget } from '../services/relay-magpie-admin-providers.js'
import {
  MAGPIE_NATIVE_BODY_LIMIT,
  NativeSsePrivacyUnmasker,
  NativeUsageCapture,
  buildMagpieNativeTargetUrl,
  decodeMagpieNativePath,
  encodeNativeJsonBody,
  extractNativeModelFromBody,
  extractNativeUsage,
  filterNativeRequestHeaders,
  isArkNativeShortPath,
  isMagpieNativeMethod,
  isNativeResponseHeaderDropped,
  parseMagpieNativeRawUrl,
  parseNativeJsonBody,
  signNativeRequestHeaders,
} from '../services/relay-magpie-native.js'
import type { MagpieProviderNativeTarget as ProviderNativeTarget } from '../services/relay-magpie-admin-providers.js'
import { recordMagpieNativeCall } from '../services/relay-magpie-native-log.js'
import {
  createPrivacyMaskSession,
  isPrivacyMaskEnabled,
  privacyMaskMeta,
} from '../services/relay-privacy-mask.js'

interface ApiKeyLike {
  id: string
  userId: string
  key: string
  permissions: string[]
  allowedModels?: string[] | null
}

function callerOf(request: FastifyRequest, reply: FastifyReply): MagpieGatewayCaller | null {
  const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
  if (!apiKey?.id) {
    reply.status(401).send({
      code: 401,
      error: 'gateway_key_required',
      message: '需要网关 Key',
    })
    return null
  }
  return {
    id: apiKey.id,
    userId: apiKey.userId,
    key: apiKey.key,
    permissions: Array.isArray(apiKey.permissions) ? apiKey.permissions : [],
    allowedModels: apiKey.allowedModels ?? null,
  }
}

function sendNativeError(reply: FastifyReply, status: number, code: string, message: string) {
  return reply.status(status).send({ code: status, error: code, errorCode: code, message })
}

function statusAndCodeOf(err: unknown): {
  status: number
  code: string
  message: string
} {
  if (err instanceof MagpieGatewayApiError) {
    return { status: err.statusCode, code: err.code, message: err.message }
  }
  if (err && typeof err === 'object') {
    const e = err as {
      statusCode?: unknown
      code?: unknown
      message?: unknown
    }
    const status = typeof e.statusCode === 'number' ? e.statusCode : 500
    const code = typeof e.code === 'string' && e.code ? e.code : 'native_request_failed'
    const message = typeof e.message === 'string' && e.message ? e.message : '原生透传失败'
    return { status, code, message }
  }
  return {
    status: 500,
    code: 'native_request_failed',
    message: '原生透传失败',
  }
}

function bodyBufferOf(request: FastifyRequest): Buffer | undefined {
  const raw: unknown = request.body
  if (raw === undefined || raw === null) return undefined
  if (Buffer.isBuffer(raw)) return raw.length > 0 ? raw : undefined
  if (typeof raw === 'string') return raw.length > 0 ? Buffer.from(raw) : undefined
  return undefined
}

function nativePayloadLabel(target: ProviderNativeTarget): string {
  return target.providerName || target.providerId
}

async function handleNative(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const caller = callerOf(request, reply)
  if (!caller) return

  const method = request.method.toUpperCase()
  if (!isMagpieNativeMethod(method)) {
    reply.header('Allow', 'GET, POST, PUT, PATCH, DELETE')
    return sendNativeError(
      reply,
      405,
      'native_method_not_allowed',
      '原生透传只支持 GET/POST/PUT/PATCH/DELETE',
    )
  }

  try {
    await assertMagpieFullAccess(caller)
  } catch (err) {
    const { status, code, message } = statusAndCodeOf(err)
    return sendNativeError(reply, status, code, message)
  }

  const rawUrl = request.raw.url ?? request.url
  const parsed = parseMagpieNativeRawUrl(rawUrl)
  if (!parsed) {
    return sendNativeError(
      reply,
      400,
      'native_path_invalid',
      '原生透传路径格式应为 /v1/magpie/native/<provider>/<path>',
    )
  }
  if (!parsed.rawPath) {
    return sendNativeError(reply, 400, 'native_path_required', '缺少要转发的供应商路径')
  }

  let target: ProviderNativeTarget
  try {
    target = (await getMagpieProviderNativeTarget(parsed.provider)) as ProviderNativeTarget
  } catch (err) {
    const { status, code, message } = statusAndCodeOf(err)
    return sendNativeError(reply, status, code, message)
  }

  const decoded = decodeMagpieNativePath(parsed.rawPath)
  if (!decoded.path) {
    return sendNativeError(reply, 400, 'native_path_refused', decoded.error ?? '路径不被允许')
  }

  const arkShort = target.isArk && isArkNativeShortPath(method, decoded.path)
  if (target.noModels && !arkShort) {
    return sendNativeError(
      reply,
      403,
      'native_select_none',
      `${nativePayloadLabel(target)} 已设为 Select none，原生透传不提供聊天模型（Ark 媒体短路径仍可用）`,
    )
  }

  const targetUrl = buildMagpieNativeTargetUrl(
    target.baseUrl,
    parsed.rawPath,
    parsed.rawQuery,
    arkShort,
  )
  if (!targetUrl) {
    return sendNativeError(
      reply,
      400,
      'native_path_refused',
      '路径或查询串不被允许，无法安全拼出供应商地址',
    )
  }

  const body = method === 'GET' ? undefined : bodyBufferOf(request)
  const model = extractNativeModelFromBody(body)
  if (
    model &&
    target.disabledModels.some((m) => m === model || m === `${target.providerId}/${model}`)
  ) {
    return sendNativeError(
      reply,
      403,
      'native_model_disabled',
      `${nativePayloadLabel(target)} 的模型 ${model} 已停用`,
    )
  }

  const privacySession = isPrivacyMaskEnabled() ? createPrivacyMaskSession() : null
  let outboundBody = body
  if (privacySession && body) {
    const parsedBody = parseNativeJsonBody(body)
    if (!parsedBody.ok) {
      return sendNativeError(
        reply,
        400,
        'native_json_required',
        '隐私掩码开启时，原生透传只接受 JSON 请求体',
      )
    }
    try {
      const masked = await privacySession.maskValueAsync(parsedBody.value)
      if (privacySession.blocked) {
        return sendNativeError(
          reply,
          503,
          'privacy_mask_blocked',
          '隐私掩码命中阻断规则，请求未发送',
        )
      }
      outboundBody = parsedBody.value === undefined ? undefined : encodeNativeJsonBody(masked)
    } catch {
      return sendNativeError(
        reply,
        503,
        'privacy_mask_unavailable',
        '隐私掩码服务不可用，请求未发送',
      )
    }
  }

  const filtered = filterNativeRequestHeaders(
    request.headers as Record<string, string | string[] | number | undefined>,
  )
  if (privacySession && outboundBody) filtered['content-type'] = 'application/json'
  let outgoingHeaders: Record<string, string>
  if (arkShort) {
    const minimal: Record<string, string> = {}
    if (filtered.accept) minimal.accept = filtered.accept
    if (outboundBody) minimal['content-type'] = 'application/json'
    outgoingHeaders = signNativeRequestHeaders(minimal, target.apiKey, target.protocol)
  } else {
    outgoingHeaders = signNativeRequestHeaders(filtered, target.apiKey, target.protocol)
  }

  const started = Date.now()
  const controller = new AbortController()
  const onClientClose = () => {
    if (!reply.raw.writableEnded) controller.abort()
  }
  reply.raw.on('close', onClientClose)

  let upstream: Response
  try {
    upstream = await fetch(targetUrl, {
      method,
      headers: outgoingHeaders,
      body: outboundBody && method !== 'GET' ? new Uint8Array(outboundBody) : undefined,
      redirect: 'manual',
      signal: controller.signal,
    })
  } catch (err) {
    reply.raw.off('close', onClientClose)
    const message = err instanceof Error ? err.message : String(err)
    const errorText = `${nativePayloadLabel(target)} 没有应答：${message}`
    void recordMagpieNativeCall({
      userId: caller.userId,
      apiKeyId: caller.id,
      providerId: target.providerId,
      providerName: target.providerName,
      model: model ?? `${target.providerId}/native`,
      method,
      path: decoded.path,
      httpStatus: 502,
      ok: false,
      errorMessage: errorText,
      latencyMs: Date.now() - started,
      usage: {
        input: 0,
        output: 0,
        total: 0,
        cacheRead: 0,
        cacheWrite: 0,
        reasoning: 0,
      },
      configId: target.configId,
      keyPoolId: target.keyPoolId,
      keyName: target.keyName,
      clientIp: request.ip || null,
      stream: false,
      usageUnknown: false,
      ...(Object.keys(privacyMaskMeta(privacySession)).length
        ? { extraMetadata: privacyMaskMeta(privacySession) }
        : {}),
    })
    return sendNativeError(reply, 502, 'native_upstream_unreachable', errorText)
  }

  const contentType = upstream.headers.get('content-type') ?? ''
  const capture = new NativeUsageCapture()
  let streamError: unknown = null
  reply.hijack()
  const res = reply.raw
  res.statusCode = upstream.status
  upstream.headers.forEach((value, key) => {
    if (isNativeResponseHeaderDropped(key)) return
    try {
      res.setHeader(key, value)
    } catch {
      // 非法响应头跳过
    }
  })
  res.flushHeaders()

  const contentTypeLower = contentType.toLowerCase()
  const sseUnmasker =
    privacySession && contentTypeLower.includes('text/event-stream')
      ? new NativeSsePrivacyUnmasker(privacySession, target.protocol)
      : null
  const decoder = sseUnmasker ? new TextDecoder() : null
  const unmaskWholeResponse =
    privacySession && !sseUnmasker && /json|text\//i.test(contentTypeLower)
  let bufferedForUnmask: Buffer[] = []
  let bufferedBytes = 0
  const writeOutput = async (chunk: Buffer): Promise<void> => {
    if (chunk.length === 0) return
    if (!res.write(chunk)) {
      await new Promise<void>((resolve) => res.once('drain', resolve))
    }
  }

  try {
    if (upstream.body) {
      const reader = upstream.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value || value.byteLength === 0) continue
        const chunk = Buffer.from(value.buffer, value.byteOffset, value.byteLength)
        capture.push(chunk)
        if (sseUnmasker && decoder) {
          const textOut = sseUnmasker.push(decoder.decode(chunk, { stream: true }))
          if (textOut) await writeOutput(Buffer.from(textOut, 'utf8'))
        } else if (unmaskWholeResponse && privacySession) {
          bufferedBytes += chunk.length
          if (bufferedBytes > MAGPIE_NATIVE_BODY_LIMIT) {
            throw new Error('隐私掩码响应体超过上限')
          }
          bufferedForUnmask.push(chunk)
        } else {
          await writeOutput(chunk)
        }
      }
    }
    if (sseUnmasker && decoder) {
      const tail = sseUnmasker.push(decoder.decode()) + sseUnmasker.flush()
      if (tail) await writeOutput(Buffer.from(tail, 'utf8'))
    } else if (unmaskWholeResponse && privacySession) {
      const plain = Buffer.concat(bufferedForUnmask).toString('utf8')
      await writeOutput(Buffer.from(privacySession.unmaskText(plain), 'utf8'))
      bufferedForUnmask = []
    }
    res.end()
  } catch (err) {
    streamError = err
    try {
      res.destroy()
    } catch {
      // 客户端已断
    }
  } finally {
    reply.raw.off('close', onClientClose)
  }

  const usage = extractNativeUsage(contentType, capture.snapshot())
  const failed = upstream.status >= 400 || streamError !== null
  const errorMessage =
    streamError !== null
      ? streamError instanceof Error
        ? streamError.message
        : String(streamError)
      : upstream.status >= 400
        ? `${nativePayloadLabel(target)} answered ${upstream.status}`
        : null
  const usageUnknown = !failed && usage.total === 0 && usage.input === 0 && usage.output === 0
  const privacyAuditMeta = privacyMaskMeta(privacySession)

  void recordMagpieNativeCall({
    userId: caller.userId,
    apiKeyId: caller.id,
    providerId: target.providerId,
    providerName: target.providerName,
    model: model ?? `${target.providerId}/native`,
    method,
    path: decoded.path,
    httpStatus: upstream.status,
    ok: !failed,
    errorMessage,
    latencyMs: Date.now() - started,
    usage,
    configId: target.configId,
    keyPoolId: target.keyPoolId,
    keyName: target.keyName,
    clientIp: request.ip || null,
    stream: contentTypeLower.includes('text/event-stream'),
    usageUnknown,
    ...(Object.keys(privacyAuditMeta).length ? { extraMetadata: privacyAuditMeta } : {}),
  })
}

export async function v1MagpieNativeRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store')
  })
  await server.register(async (scope) => {
    const parserOpts = {
      parseAs: 'buffer' as const,
      bodyLimit: MAGPIE_NATIVE_BODY_LIMIT,
    }
    const bufferParser = (
      _request: FastifyRequest,
      body: Buffer,
      done: (err: Error | null, body?: unknown) => void,
    ) => {
      done(null, body)
    }
    // 根实例已注册自定义 application/json(空体容错 parser),子作用域继承同名 parser ⇒
    // 直接 add 会抛 FST_ERR_CTP_ALREADY_PRESENT,必须先 remove 再 add(与 server.ts/routes/live.ts 同约定)。
    scope.removeContentTypeParser('application/json')
    scope.addContentTypeParser('application/json', parserOpts, bufferParser)
    scope.addContentTypeParser('*', parserOpts, bufferParser)
    const routeOpts = {
      preHandler: [requireApiKeyAuth],
      bodyLimit: MAGPIE_NATIVE_BODY_LIMIT,
    }
    scope.all('/v1/magpie/native/:provider', routeOpts, handleNative)
    scope.all('/v1/magpie/native/:provider/*', routeOpts, handleNative)
  })
}

export default v1MagpieNativeRoutes
