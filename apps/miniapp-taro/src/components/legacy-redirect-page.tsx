import { View } from '@tarojs/components'
import { useLegacyRedirect } from './legacy-redirect'

/** 旧路由兼容页共享承载：页面显示时跳转到新路由。 */
export default function LegacyRedirectPage({ to }: { to: string }) {
  useLegacyRedirect(to)
  return <View />
}
