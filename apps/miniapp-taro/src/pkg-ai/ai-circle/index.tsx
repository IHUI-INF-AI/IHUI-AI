// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌​​​​‌‌‍‍​‌​​‌‌‌​‌‍‍​‌‌​​‌​​‌‍‍​‌​​​‌‌‌‍​‌​‌‌‌​‌‍‍‌​​‌​‌​‌‌​‍‌​​‌‍‌‌‌‌‌‌⁠

/**
 * AI 圈子旧页(孤儿路由 /pkg-ai/ai-circle/index)。
 *
 * 旧实现是另一份「/circles group 数据 + 帖子字段渲染」的重复页,与 pages/circle/index
 * 同病、且无外部入口。现统一重定向到圈子广场共享壳,避免第三份实现继续漂移。
 */
import { View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

export default function AiCircleLegacyPage() {
  useDidShow(() => {
    void Taro.redirectTo({ url: '/pkg-user/circle-index/index' })
  })
  return <View />
}
