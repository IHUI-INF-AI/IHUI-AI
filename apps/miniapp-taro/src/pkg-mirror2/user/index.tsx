// 镜像 packages/app/src/features/profile/ProfileScreen.tsx

/**
 * 「我的」tab 镜像页 —— 直接承载 RN 壳 apps/mobile-rn/src/screens/ProfileScreen.tsx 本体,
 * 视觉/交互与 RN 端「我的」同源(共享个人中心卡、快捷入口、会员权益、创作内容区、悬浮 TabBar)。
 */
import RnShellPage from '@/components/RnShellPage'
import { NotificationProvider } from '@ihui/shared/notifications/notification-store'
import { ProfileScreen as ProfileScreenShell } from '@rn-shells/ProfileScreen'
import { View } from '@tarojs/components'

export default function UserMirrorPage() {
  return (
    <View className="rn-home-viewport">
      <RnShellPage>
        <NotificationProvider>
          <ProfileScreenShell />
        </NotificationProvider>
      </RnShellPage>
    </View>
  )
}