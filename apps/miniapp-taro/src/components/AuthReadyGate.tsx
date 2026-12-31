// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖端内 store 的冷启动鉴权就绪位(`@/hooks/use-auth-ready-gate`)与 Taro 存储面

import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { View, Text } from '@tarojs/components'
import { t } from '@/i18n'
import { toUnit } from '@/utils/rpx'
import {
  LOADING_INLINE_PADDING_X_PX,
  LOADING_INLINE_PADDING_Y_PX,
  LOADING_LABEL_FONT_PX,
  LOADING_LABEL_GAP_PX,
  loadingSpinnerBoxStyle,
} from '@ihui/shared/ui/loading-spec'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'

/** 鉴权就绪前的加载态:直角几何全部消费 @ihui/shared/ui/loading-spec,与 RN 区块级 Loading 同源。 */
function GateLoading() {
  return (
    <View
      className="flex flex-col items-center justify-center"
      style={{
        paddingTop: toUnit(LOADING_INLINE_PADDING_Y_PX),
        paddingBottom: toUnit(LOADING_INLINE_PADDING_Y_PX),
        paddingLeft: toUnit(LOADING_INLINE_PADDING_X_PX),
        paddingRight: toUnit(LOADING_INLINE_PADDING_X_PX),
      }}
    >
      <View style={{ ...loadingSpinnerBoxStyle(toUnit), marginBottom: toUnit(LOADING_LABEL_GAP_PX) }}>
        <View className="w-3xl h-3xl rounded-full border-2 border-line-container border-t-line-selected animate-spin" />
      </View>
      <Text className="text-muted-foreground" style={{ fontSize: toUnit(LOADING_LABEL_FONT_PX) }}>
        {t('tail.8')}
      </Text>
    </View>
  )
}

/**
 * 鉴权就绪门 —— 壳承载页的通用外罩(2026-10-27 立)。
 *
 * 共享屏 / RN 壳在自己挂载时立刻取数,而小程序的鉴权判定要等冷启动落定;未落定就挂载会打出一屏
 * 401 错误态。端内手写页此前用 `useDidShow + gate.waitUntilReady(load)` 处理同一件事 ——
 * 本组件把"等就绪再放行"固化成一处(现读 35 枚手写页带着同一个钩子),壳承载页只需包一层,
 * 行为与原页一致:未就绪显示加载中,落定后渲染真相源。
 */
export default function AuthReadyGate({ children }: { children: ReactNode }) {
  // gate 对象本身每次渲染都是新字面量(`useAuthReadyGate` 的返回值),但其中
  // `waitUntilReady` 是 `useCallback([], …)` 的稳定引用 ⇒ 解构出稳定成员作依赖,
  // 语义与 `gate.ready` / `gate.waitUntilReady` 逐一对应,effect 不会因新对象重跑。
  const { ready: gateReady, waitUntilReady } = useAuthReadyGate()
  // 等的是"鉴权判定落定"(gateReady),**不是**"已登录"(gate.allow):
  // 未登录但已判定时照常渲染真相源,由壳自己的 401 处理显示错误态 —— 与原手写页一致;
  // 若这里等 allow,未登录用户会永久停在加载中,比原来更差。
  const [ready, setReady] = useState(gateReady)
  useEffect(() => {
    if (gateReady) {
      setReady(true)
      return
    }
    return waitUntilReady(() => setReady(true))
  }, [gateReady, waitUntilReady])
  if (!ready) return <GateLoading />
  return <>{children}</>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
