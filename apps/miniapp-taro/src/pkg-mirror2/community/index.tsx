// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像 packages/app/src/features/community-home/CommunityHomeScreen.tsx

/**
 * 由 scripts/gen-miniapp-mirror.mjs 以「壳承载形制」生成:端内不写布局、不写数据。
 *   渲染 = packages/app/src/features/community-home/CommunityHomeScreen.tsx(经 apps/miniapp-taro/src/rn-compat 兼容层落地),
 *   数据与交互 = RN 壳 apps/mobile-rn/src/screens/CommunityMainScreen.tsx 本体,
 *   取词/主题 = config/rn-shell-replace-plugin.ts 按发起上下文换到端内真相源。
 * ⇒ 2026-12-26 李总指出 1.39.5 社区 tab 还是旧 Uniapp 样式、与 RN 端不一致:
 *   社区 tab 改为跳转本镜像页,直接承载 RN 同一份壳(顶栏/NavChrome/分类胶囊/最近使用/推荐卡/RN TabBar 全同源),
 *   原 1507 行自绘旧页退役;源头(RN 屏或壳)改一笔,这一页自动跟随。
 */
import RnShellPage from '@/components/RnShellPage'
import { NotificationProvider } from '@ihui/shared/notifications/notification-store'
import CommunityMainShell from '@rn-shells/CommunityMainScreen'
import { View } from '@tarojs/components'

export default function CommunityMirrorPage() {
  return (
    <View className="rn-home-viewport">
      <RnShellPage>
        <NotificationProvider>
          <CommunityMainShell />
        </NotificationProvider>
      </RnShellPage>
    </View>
  )
}