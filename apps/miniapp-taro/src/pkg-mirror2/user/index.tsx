// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**

/**
 * 「我的」tab 镜像页 —— 直接承载 RN 壳 apps/mobile-rn/src/screens/ProfileScreen.tsx 本体,
 * 视觉/交互与 RN 端「我的」同源(共享个人中心卡、快捷入口、会员权益、创作内容区、悬浮 TabBar)。
 *
 * 同时保留小程序唯一登录弹窗宿主:rn-compat/navigation 的 navigate('Login') 与
 * login-host 的 switchTab 都会把登录意图落到本页;弹窗本体复用 components/LoginPopUp,
 * 登录成功走 useUserStore.setAuth 写回端内唯一登录态真相源。
 */
import { useEffect, useState } from 'react'
import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import RnShellPage from '@/components/RnShellPage'
import LoginPopUp, { DEFAULT_AVATAR } from '@/components/LoginPopUp'
import { NotificationProvider } from '@ihui/shared/notifications/notification-store'
import { ProfileScreen as ProfileScreenShell } from '@rn-shells/ProfileScreen'
import { consumeLoginIntent, subscribeLoginIntent } from '@/stores/login-intent'
import { useUserStore } from '@/stores/user'
import { beginMiniappSso, getSsoLoginUrl, SSO_REDIRECT_URI } from '@/utils/sso'
import { navigateToWebView } from '@/utils/webview-nav'
import { onToast } from '@/host/on-toast'
import * as api from '@/api'
import { fetchApi } from '@ihui/api-client'
import { normalizeAccessToken } from '@ihui/shared/auth'

export default function UserMirrorPage() {
  const [showLoginPopup, setShowLoginPopup] = useState(false)
  const [agreeChecked, setAgreeChecked] = useState(false)
  const user = useUserStore((s) => s.user)

  useEffect(() => {
    const openIfRequested = () => {
      if (consumeLoginIntent()) setShowLoginPopup(true)
    }
    openIfRequested()
    return subscribeLoginIntent(openIfRequested)
  }, [])

  const me = user
    ? {
        nickname: user.nickname || user.userName || user.realName || '',
        avatar: user.avatar,
        isVip: user.isVip ? 1 : 0,
        identityTypy: 0,
      }
    : undefined

  return (
    <View className="rn-home-viewport">
      <RnShellPage>
        <NotificationProvider>
          <ProfileScreenShell />
        </NotificationProvider>
      </RnShellPage>
      <LoginPopUp
        visible={showLoginPopup}
        defaultAvatar={DEFAULT_AVATAR}
        userInfo={me}
        onClose={() => setShowLoginPopup(false)}
        agreeChecked={agreeChecked}
        onAgreeChange={setAgreeChecked}
        onUpgrade={() => {
          setShowLoginPopup(false)
          Taro.navigateTo({ url: '/pkg-shop/vip/index' }).catch(() => {})
        }}
        onWebAuthLogin={() => {
          setShowLoginPopup(false)
          void beginMiniappSso()
            .then((state) => {
              navigateToWebView(
                getSsoLoginUrl(SSO_REDIRECT_URI, state),
                '网页授权登录',
              )
            })
            .catch(() => {
              onToast('登录失败', { kind: 'error' })
            })
        }}
        onOneClickLogin={async ({ loginCode, phoneCode }) => {
          try {
            const res = await api.oneTapLogin({ loginCode, phoneCode })
            if (!res?.accessToken || !res?.user) {
              onToast('登录失败，请重试', { kind: 'error' })
              return
            }
            useUserStore.getState().setAuth(res.accessToken, res.user, res.refreshToken)
            setShowLoginPopup(false)
            onToast('登录成功', { kind: 'success' })
          } catch {
            onToast('登录失败，请重试', { kind: 'error' })
          }
        }}
        onPasswordLogin={async (account, password) => {
          const res = await api.loginByPassword(account, password)
          if (!res?.accessToken || !res?.user) {
            throw new Error('登录失败，请重试')
          }
          useUserStore.getState().setAuth(res.accessToken, res.user, res.refreshToken)
          setShowLoginPopup(false)
          onToast('登录成功', { kind: 'success' })
        }}
        onTokenLogin={async (rawToken) => {
          const token = normalizeAccessToken(rawToken)
          if (!token) throw new Error('请先粘贴访问令牌')
          // 只认后端认的令牌：先拿 /user/profile 换出用户，换不到就当场报错，不做本地乐观放行。
          const res = await fetchApi<api.UserInfo>('/user/profile', {
            method: 'GET',
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.success || !res.data) {
            throw new Error(res.error || '令牌无效或已过期')
          }
          useUserStore.getState().setAuth(token, res.data, undefined)
          setShowLoginPopup(false)
          onToast('登录成功', { kind: 'success' })
        }}
      />
    </View>
  )
}
