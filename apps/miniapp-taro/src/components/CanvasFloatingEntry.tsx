// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import Taro from '@tarojs/taro'
import { Button } from '@ihui/ui-native'

/**
 * 小程序页面右下角的无限画布悬浮入口。
 *
 * 从页面壳里抽出，避免路由页为了一枚固定按钮再堆业务 JSX（守门 299 要求
 * 承载共享屏的路由页保持薄壳）；按钮本体统一走 @ihui/ui-native 的 Button。
 */
export default function CanvasFloatingEntry() {
  return (
    <Button
      variant="default"
      size="touch"
      ariaLabel="无限画布"
      className="fixed right-xl bottom-[372rpx] z-50 shadow-elevation-md"
      onClick={() => void Taro.navigateTo({ url: '/pkg-mirror3/agent-canvas/index' })}
    >
      无限画布
    </Button>
  )
}