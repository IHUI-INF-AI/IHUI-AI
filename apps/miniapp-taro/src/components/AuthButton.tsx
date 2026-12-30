// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Text, View } from '@tarojs/components'
import { type ReactNode, type ReactElement } from 'react'
import { Button } from '@ihui/ui-native'

/**
 * 认证按钮 —— 委托全项目唯一按钮基座 @ihui/ui-native 的 Button(与 RN/Web 同源),
 * 保留 login/register 两个历史变体与页面 CSS 钩子(login-btn / btn-login / btn-register)。
 * 外层 login-btn 控制宽度、高度与上边距;内层 Button 撑满并由共享基座统一交互与按压反馈。
 */

interface AuthButtonProps {
  /** 按钮文字 */
  children: ReactNode
  /** 点击回调 */
  onClick: () => void
  /** 禁用态(loading 时传 true) */
  disabled?: boolean
  /** 视觉变体:login=登录/找回密码,register=注册 */
  variant?: 'login' | 'register'
}

export default function AuthButton({
  children,
  onClick,
  disabled = false,
  variant = 'login',
}: AuthButtonProps): ReactElement {
  const variantClass = variant === 'register' ? 'btn-register' : 'btn-login'
  return (
    <View className="login-btn">
      <Button
        size="auto"
        className={`btn ${variantClass}`}
        style={{ width: '100%', height: '100%', padding: 0, borderRadius: 'var(--radius-md)' }}
        disabled={disabled}
        onClick={onClick}
        hoverClass="opacity-60"
      >
        <Text className="text-title font-semibold leading-none">{children}</Text>
      </Button>
    </View>
  )
}
