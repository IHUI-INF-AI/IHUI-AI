// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Loading } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

import { getPlatformConfig } from '@/lib/third-party-config'
import { ensureOAuthConsentRecorded, generateState, saveOAuthState } from '@/lib/oauth-utils'
import { loadFeishuQrSdk, type FeishuQrInstance } from './sdk-loader'
import { UnconfiguredState, ErrorState, QR_PANEL_BOX } from './WechatQrPanel'

interface FeishuQrPanelProps {
  refreshKey: number
}

/** 扫码 iframe 的唯一合法来源;passport 之外的任何 frame/window 发来的"带 code 的 URL"一律丢弃 */
const FEISHU_PASSPORT_ORIGIN = 'https://passport.feishu.cn'

export function FeishuQrPanel({ refreshKey }: FeishuQrPanelProps) {
  const t = useTranslations('auth')
  const containerRef = React.useRef<HTMLDivElement>(null)
  const containerId = React.useId().replace(/[:]/g, '')
  const qrRef = React.useRef<FeishuQrInstance | null>(null)
  const [status, setStatus] = React.useState<'loading' | 'ready' | 'error' | 'unconfigured'>(
    'loading',
  )
  const [errorMsg, setErrorMsg] = React.useState('')

  React.useEffect(() => {
    const container = containerRef.current
    const config = getPlatformConfig('feishu')
    const clientId = config.clientId || config.appId
    if (!config.enabled || !clientId) {
      setStatus('unconfigured')
      return
    }

    let cancelled = false
    setStatus('loading')

    const state = generateState()
    saveOAuthState('feishu', state)

    // redirect_uri 优先读 env(生产配 bsm.aizhs.top 分域 SSO),env 留空时 fallback 到当前 origin(localhost dev)
    const redirectUri = config.redirectUri

    // 飞书 QRLogin SDK 通过 goto 参数指定完整 OAuth 授权 URL,
    // 扫码成功后 SDK 通过 postMessage 通知父窗口跳转(不会自动整页跳转)
    const gotoUrl = `https://passport.feishu.cn/suite/passport/oauth/authorize?${new URLSearchParams(
      {
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        state,
        scope: config.scope || 'contact:user.base:readonly',
      },
    ).toString()}`

    // 飞书 QRLogin SDK 官方协议(1.0.3):扫码确认后 iframe 向父窗口 postMessage
    // { source: 'qrcode', tmp_code }。必须用 SDK 返回的 matchOrigin / matchData
    // 校验来源与数据形状,然后把 tmp_code 拼回固定的 gotoUrl,由飞书服务端 302
    // 到 redirect_uri 并携带 code+state。旧实现去 data 里找 url/redirect_uri,
    // 与真实 SDK 消息形状不符 ⇒ 飞书扫码确认后永远不跳转。
    const handleMessage = (event: MessageEvent) => {
      if (cancelled) return
      const frame = container?.querySelector('iframe') ?? null
      if (!frame || event.source !== frame.contentWindow) return
      const data = event.data
      const qr = qrRef.current
      const originOk = qr?.matchOrigin
        ? qr.matchOrigin(event.origin)
        : event.origin === FEISHU_PASSPORT_ORIGIN
      const looksLikeQrResult =
        !!data &&
        typeof data === 'object' &&
        (data as { source?: unknown }).source === 'qrcode' &&
        typeof (data as { tmp_code?: unknown }).tmp_code === 'string' &&
        (data as { tmp_code: string }).tmp_code.length > 0
      const dataOk = qr?.matchData ? qr.matchData(data) : looksLikeQrResult
      if (!originOk || !dataOk || !looksLikeQrResult) return
      const tmpCode = (data as { tmp_code: string }).tmp_code
      window.location.href = `${gotoUrl}&tmp_code=${encodeURIComponent(tmpCode)}`
    }
    window.addEventListener('message', handleMessage)

    ensureOAuthConsentRecorded('feishu', state)
      .then(() => loadFeishuQrSdk())
      .then(() => {
        if (cancelled || !window.QRLogin || !container) return
        container.innerHTML = ''
        try {
          qrRef.current = new window.QRLogin({
            id: containerId,
            goto: gotoUrl,
            // 2026-10-27:与外框 QR_PANEL_BOX 同为 300×300 正方形
            // (原 280×260 非正方形,且 style 里又写成 260×260,与 width/height 参数自相矛盾)
            width: '300',
            height: '300',
            style: 'width:300px;height:300px;border:none;',
          })
          if (!cancelled) setStatus('ready')
        } catch (e) {
          if (cancelled) return
          const msg = toUserFriendlyMessage(e)
          setErrorMsg(msg)
          setStatus('error')
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        const msg = toUserFriendlyMessage(e)
        setErrorMsg(msg)
        setStatus('error')
      })

    return () => {
      cancelled = true
      window.removeEventListener('message', handleMessage)
      try {
        qrRef.current?.destroy?.()
      } catch {
        /* ignore */
      }
      qrRef.current = null
      if (container) container.innerHTML = ''
    }
  }, [containerId, refreshKey])

  if (status === 'unconfigured') {
    return <UnconfiguredState platform={t('feishuLogin')} />
  }

  if (status === 'error') {
    return <ErrorState message={errorMsg} />
  }

  // React 18 严格模式 + 第三方 SDK DOM 操作冲突修复(2026-07-22)
  // 详见 WechatQrPanel.tsx 同名注释
  return (
    <div className={QR_PANEL_BOX}>
      <div ref={containerRef} id={containerId} className="absolute inset-0" />
      {status === 'loading' && (
        <Loading iconOnly size="md" className="relative h-6 w-6 text-muted-foreground" />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
