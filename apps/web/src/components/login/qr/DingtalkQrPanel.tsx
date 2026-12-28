// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Loading } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import { getPlatformConfig } from '@/lib/third-party-config'
import { ensureOAuthConsentRecorded, generateState, saveOAuthState } from '@/lib/oauth-utils'
import { isDingtalkActionableError, loadDingtalkQrSdk, type DingtalkFrameInstance } from './sdk-loader'
import { UnconfiguredState, ErrorState, QR_PANEL_BOX } from './WechatQrPanel'

interface DingtalkQrPanelProps {
  refreshKey: number
}

export function DingtalkQrPanel({ refreshKey }: DingtalkQrPanelProps) {
  const t = useTranslations('auth')
  const router = useRouter()
  const containerRef = React.useRef<HTMLDivElement>(null)
  const containerId = React.useId().replace(/[:]/g, '')
  const frameRef = React.useRef<DingtalkFrameInstance | null>(null)
  const [status, setStatus] = React.useState<'loading' | 'ready' | 'error' | 'unconfigured'>(
    'loading',
  )
  const [errorMsg, setErrorMsg] = React.useState('')

  React.useEffect(() => {
    const container = containerRef.current
    const config = getPlatformConfig('dingtalk')
    const clientId = config.clientId || config.appId
    if (!config.enabled || !clientId) {
      setStatus('unconfigured')
      return
    }

    let cancelled = false
    setStatus('loading')

    const state = generateState()
    saveOAuthState('dingtalk', state)

    // redirect_uri 优先读 env(生产配 bsm.aizhs.top 分域 SSO),env 留空时 fallback 到当前 origin(localhost dev)
    const redirectUri = config.redirectUri

    ensureOAuthConsentRecorded('dingtalk', state)
      .then(() => loadDingtalkQrSdk())
      .then(() => {
        if (cancelled || !window.DTFrameLogin || !container) return
        container.innerHTML = ''
        try {
          // 新版 h5-dingtalk-login SDK(0.21.0+)API:
          // DTFrameLogin(containerOpts, authParams, onSuccess, onError)
          // authParams 是拆解后的字段,不再用 goto URL
          frameRef.current = window.DTFrameLogin(
            {
              id: containerId,
              // 2026-10-27:与外框 QR_PANEL_BOX 同为 300×300 正方形
              // (原 280×260 非正方形,iframe 比外框矮 ⇒ 底部留白且码偏小)
              width: 300,
              height: 300,
            },
            {
              client_id: clientId,
              redirect_uri: redirectUri,
              response_type: 'code',
              scope: config.scope || 'openid',
              state,
              prompt: 'consent',
            },
            (loginResult) => {
              if (cancelled) return
              // 钉钉 SDK 通过 postMessage 把 authCode 传给父页面,
              // 不需要整页跳转,直接路由到 /callback?platform=dingtalk&code=xxx&state=xxx
              const { authCode, state: returnedState } = loginResult
              const cbUrl = `/callback?platform=dingtalk&code=${encodeURIComponent(authCode)}&state=${encodeURIComponent(returnedState)}`
              router.push(cbUrl)
            },
            (errMsg) => {
              if (cancelled) return
              // 钉钉 SDK 会把登录页子框架的任意 postMessage 交给 onError(含无 errorMsg 的
              // 浏览器扩展消息),只有非空字符串才是钉钉真实报错,否则保持二维码继续加载。
              if (!isDingtalkActionableError(errMsg)) return
              setErrorMsg(errMsg)
              setStatus('error')
            },
          )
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
      try {
        frameRef.current?.destroy?.()
      } catch {
        /* ignore */
      }
      frameRef.current = null
      if (container) container.innerHTML = ''
    }
  }, [containerId, refreshKey, router])

  if (status === 'unconfigured') {
    return <UnconfiguredState platform={t('dingtalkLogin')} />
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
