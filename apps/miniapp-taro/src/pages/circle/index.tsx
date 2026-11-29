// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌​​​​‌‌‍‍​‌​​‌‌‌‌‌‍‍​​‌‌​​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‍​‌‌‍‌​​‌‍‍‌‌‌​​‌‌‌‍​‌​‌‌‌​‌‍‍‌​​‌​‌​‌‌​‍‌​​‌‍‌‌‌‌‌‌⁠

/**
 * 圈子广场入口(兼容旧路由 /pages/circle/index)。
 *
 * 旧实现把 /circles 的 group 数据当帖子流渲染(标题/点赞/评论全为空),业务对象与
 * web /circles、RN CircleIndexScreen 不一致。现改为重定向到共享壳
 * pkg-user/circle-index/index,由 RN CircleIndexScreen + 共享 CircleIndexScreen 承载。
 */
import { View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

export default function CircleIndexLegacyPage() {
  useDidShow(() => {
    void Taro.redirectTo({ url: '/pkg-user/circle-index/index' })
  })
  return <View />
}
