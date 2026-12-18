// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n } from '@/i18n'
import { View, Text, WebView } from '@tarojs/components'
import {
  navigateTo,
  navigateBack,
  useRouter,
  setNavigationBarTitle,
  getStorageSync,
  reLaunch,
  setClipboardData,
} from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { WEBVIEW_FILE_CACHE_KEY } from '@/constants/storage'
import { logger } from '@/utils/logger'
import { getRefreshToken, getToken, getUserInfo } from '@/utils/auth'
import { useUserStore } from '@/stores/user'
import {
  clearMiniappSsoState,
  consumeSsoCode,
  extractSsoCodeFromWebviewMessages,
  peekMiniappSsoState,
} from '@/utils/sso'
import { safeDecodeURIComponent } from '@ihui/shared'
import { parseWebviewBridgeEvent } from '@ihui/shared/constants'
import ThemeRoot from '@/components/ThemeRoot'
import { isTrustedWebviewUrl } from '@/utils/webview-trust'
import { onToast } from '@/host/on-toast'

/** 导航到 webview 页面并加载指定 URL(title 可选:带上后导航栏显示功能名而非空白) */
export function navigateToWebView(url: string, title?: string): void {
  const titleParam = title ? `&title=${encodeURIComponent(title)}` : ''
  navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(url)}${titleParam}` })
}

export default function WebviewIndex() {
  const { t } = useI18n()
  const router = useRouter()
  const params = router.params
  const [url, setUrl] = useState('')
  // fileCache 本地缓存(对齐原项目 uni.getStorageSync('webviewFileCache'),用于文件下载等场景)
  const fileCacheRef = useRef<unknown>(null)
  // 标记 onLoad 逻辑是否已执行,避免重复触发(对齐原项目 onLoad 只执行一次)
  const initedRef = useRef(false)

  // 对齐原 pagesA/webview/index.vue onLoad options 处理
  useEffect(() => {
    if (initedRef.current) return
    initedRef.current = true

    // 标题设置(对齐原项目 uni.setNavigationBarTitle;decode 已收敛到跨端唯一 safe 出口)
    if (params.title) {
      setNavigationBarTitle({ title: safeDecodeURIComponent(params.title) })
    }

    // URL 参数处理(对齐原项目 decodeURIComponent + 额外参数追加)
    if (params.url) {
      const decodedUrl = safeDecodeURIComponent(params.url)
      // 应用层 WebView 信任校验(纵深):仅 https 且 host 在受信白名单内才加载,
      // 防深链把 WebView 引到白名单域外任意页(微信业务域名白名单之外的逃逸面)。
      if (!isTrustedWebviewUrl(decodedUrl)) {
        // 安全不回退:应用内不加载;保留可达性 —— 复制链接,由用户在自己浏览器打开。
        console.warn('webview 拒绝加载非信任 URL,已改为复制链接:', decodedUrl)
        void setClipboardData({ data: decodedUrl })
          .then(() => onToast(t('webview.untrustedCopied'), { kind: 'info' }))
          .catch(() => onToast(t('webview.untrusted'), { kind: 'info' }))
      } else {
        // 追加除 url/title 外的其他参数到 URL query string
        const h5Params: Record<string, string | undefined> = { ...params }
        delete h5Params.url
        delete h5Params.title
        const paramString = Object.entries(h5Params)
          .map(([k, v]) => `${k}=${encodeURIComponent(v ?? '')}`)
          .join('&')
        const separator = decodedUrl.includes('?') ? '&' : '?'
        setUrl(paramString ? `${decodedUrl}${separator}${paramString}` : decodedUrl)
      }
    } else {
      console.warn('未接收到有效的URL参数')
    }

    // fileCache:本地缓存(用于文件下载等场景)
    try {
      fileCacheRef.current = getStorageSync(WEBVIEW_FILE_CACHE_KEY)
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 挂载时加载一次,load 依赖 t/setState 但无需重跑
  }, [])

  // SSO 回传腿接管(G-957):H5 页登录完成后用 wx.miniProgram.postMessage 回传
  // sso_code,微信在「后退/组件销毁/分享」时机把消息投给 bindmessage。
  // 收到即走 consumeSsoCode 换登录态(与 app.tsx 启动腿同一出口),成功后 600ms reLaunch
  // 首页(与登录页微信登录成功路径同形)。ref 防重:消息数组在销毁时机可能整批重投。
  //
  // 失效方向(本票强制口径 = 如实提示 + 绝不静默当成功):consumeSsoCode 对"空码/换票
  // 失败/网络异常"一律返回 false 且不弹错,把提示的决定权留给调用方(app.tsx 启动腿选
  // 静默是有意 —— 冷启动不该为一张过期的票打扰用户)。本页是用户走完网页授权后停在
  // 等结果的那一屏,这里静默等于"点了没反应",所以两条失败支路都必须显式提示;取词
  // login.loginFailed(五语言包已在位,不新增文案,AGENTS §19)。
  const ssoReturnInflightRef = useRef(false)
  // XUI-044:600ms 后的 reLaunch 定时器必须可取消 —— 用户登录成功后立刻返回/切页时,
  // 旧实现仍会把页面栈强行重置回首页。
  const reLaunchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const paymentCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (reLaunchTimerRef.current) {
        clearTimeout(reLaunchTimerRef.current)
        reLaunchTimerRef.current = null
      }
      if (paymentCloseTimerRef.current) {
        clearTimeout(paymentCloseTimerRef.current)
        paymentCloseTimerRef.current = null
      }
    },
    [],
  )
  const handleWebviewMessage = (e: unknown) => {
    logger.info('webview', 'message', String(e))
    if (ssoReturnInflightRef.current) return
    const detail = (e as { detail?: { data?: unknown } })?.detail
    // 2026-12-05 统一回传协议：先按 shared 的 webview-bridge 信封解，命中即由本页消费；
    // 未命中再落回旧 SSO 裸码解析（增量，不破坏既有微信登录回跳）。
    const bridgeEvent = parseWebviewBridgeEvent(detail?.data)
    if (bridgeEvent) {
      if (bridgeEvent.type === 'nav' && bridgeEvent.action === 'back') {
        navigateBack()
        return
      }
      // 支付完成：H5 结果页已显示成功，给 900ms 让用户看见终态后回小程序；
      // 回屏后钱包/会员页重取余额与会员态。定时器可取消，避免退出后弹栈。
      if (bridgeEvent.type === 'payment' && bridgeEvent.action === 'paid') {
        onToast(t('pay.result.paid'), { kind: 'success' })
        if (paymentCloseTimerRef.current) clearTimeout(paymentCloseTimerRef.current)
        paymentCloseTimerRef.current = setTimeout(() => {
          paymentCloseTimerRef.current = null
          navigateBack({
            delta: 1,
            fail: () => reLaunch({ url: '/pages/index/index' }),
          })
        }, 900)
      }
      return
    }
    // 2026-10-31 第 24 批:必须存在本次登录发起时记下的 state,才认 web-view 回传的码。
    // 没有待处理登录(用户没在这里点过网页授权)⇒ 任何码都不采信,直接忽略。
    const expectedState = peekMiniappSsoState()
    if (!expectedState) return
    const code = extractSsoCodeFromWebviewMessages(detail?.data, expectedState)
    if (!code) return
    ssoReturnInflightRef.current = true
    void consumeSsoCode(code, () => t('login.loginSuccess'))
      .then((ok) => {
        if (ok) {
          // 2026-10-31 第 24 批:这次登录已完结,清掉 state(避免它驻留被复用)
          clearMiniappSsoState()
          // 登录完成 = storage + store 双写(与 utils/wechat-login、utils/miniapp-login 同一惯例)。
          // consumeSsoCode 只落 storage,而 app 级的通知 WS(UserBroadcastHandler →
          // useUserBroadcastSync)只订阅 useUserStore.token —— 缺这一步时"登录成功但通知通道
          // 到冷启动前都不建连",与网页授权拿回登录态的目标不符。这里复用既有 store API
          // (setAuth),不新造状态;判据与取票仍在 utils/sso 的同一出口,本页只做落地同步。
          const token = getToken()
          const user = getUserInfo()
          if (token && user) {
            try {
              useUserStore.getState().setAuth(token, user, getRefreshToken())
            } catch (err: unknown) {
              // store 同步失败不得阻断登录态落地(磁盘上的 token 仍有效),只留诊断
              logger.warn('webview', 'sso 登录态同步 store 失败', String(err))
            }
          }
          if (reLaunchTimerRef.current) clearTimeout(reLaunchTimerRef.current)
          reLaunchTimerRef.current = setTimeout(() => {
            reLaunchTimerRef.current = null
            reLaunch({ url: '/pages/index/index' })
          }, 600)
        } else {
          // 换票失败(code 过期/网络异常):如实提示,并释放防重锁允许用户回 H5 重试
          ssoReturnInflightRef.current = false
          onToast(t('login.loginFailed'), { kind: 'error' })
        }
      })
      .catch((err: unknown) => {
        logger.warn('webview', 'sso 回传消费异常', String(err))
        ssoReturnInflightRef.current = false
        onToast(t('login.loginFailed'), { kind: 'error' })
      })
  }

  // web-view 加载完成回调(对齐原项目 onWebviewLoad)
  const onWebviewLoad = (e: unknown) => {
    logger.info('webview', 'loaded', String(e))
  }

  if (!url) {
    return (
      // 对齐 RN WebViewScreen:根容器 bg-white/dark neutral-900 → var(--color-card);
      // 头部 px-4(32rpx)/pt-3(24rpx)/pb-2(16rpx),标题 text-title(32rpx) font-medium;底部那条 2rpx 描边按 §4 摘除
      <ThemeRoot>
        <View className="min-h-screen bg-card">
          <View className="px-[32rpx] pt-[24rpx] pb-[16rpx]">
            <Text className="text-title font-medium text-foreground">{t('webview.title')}</Text>
          </View>
          <View className="flex flex-col items-center py-[96rpx]">
            <Text className="text-body text-muted-foreground">{t('webview.missingUrl')}</Text>
          </View>
        </View>
      </ThemeRoot>
    )
  }

  return (
    // 加载态:根容器对齐 RN(bg-white / dark neutral-900 → var(--color-card)),
    // 网页内容由原生 WebView 组件全屏承载,返回/标题由原生导航栏提供
    <ThemeRoot>
      <View className="min-h-screen bg-card">
        <WebView src={url} onMessage={handleWebviewMessage} onLoad={onWebviewLoad} />
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
