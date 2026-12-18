// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程图的唯一出口(2026-12-11 立,R9 档)。
 *
 * 为什么需要它:三根面(apps/mobile-rn/src、packages/app/src、packages/ui-native/src)
 * 里 <Image> 共 186 处,其中 137 处是远程图(source={{ uri }})且**没有一处写 onError** ——
 * 弱网、图片 404、图床挂掉时这 137 处全是白洞:头像位是空白、列表封面是空白、聊天图是空白,
 * 用户只能看到"加载不出来"但不知道是没图还是网断了。已有 onError 的 3 处(Carousel /
 * 二维码 / banner)各写各的兜底,同一个"图挂了"三种表现。
 *
 * 本组件把失败态收成一处:远程图加载失败 → 换成同尺寸的 surface.muted 占位块
 * (尺寸完全由调用方原 style 决定,所以不会跳布局、不会把卡片撑开)。
 * 本地资源(require)与已经自带兜底的调用方不受影响 —— 本地资源不会失败,
 * 而想自己画失败态的调用方把 onError 传进来,这里仍会转交(先切占位,再回调)。
 *
 * 用法与 <Image> 完全一致,只换组件名:
 *   <AppImage source={{ uri: item.cover }} style={styles.cover} resizeMode="cover" />
 */
import { useEffect, useState } from 'react'
import type { ComponentProps } from 'react'
import { Image, View } from './rn'
import { useAppColorScheme } from './color-scheme'
import { rnDarkTokens, rnLightTokens } from '@ihui/design-tokens'

export type AppImageProps = ComponentProps<typeof Image>

/** 该 source 是不是远程图(uri 族);本地 require 是数字,数组形态看首项 */
function remoteKeyOf(source: AppImageProps['source']): string | null {
  if (!source || typeof source !== 'object') return null
  const first = Array.isArray(source) ? source[0] : source
  if (!first || typeof first !== 'object') return null
  const uri = (first as { uri?: unknown }).uri
  return typeof uri === 'string' && uri ? uri : null
}

export function AppImage({ onError, source, style, ...rest }: AppImageProps) {
  const [failed, setFailed] = useState(false)
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  const uri = remoteKeyOf(source)

  // 换图(同一实例换了 uri)要把失败态清掉,否则新图永远显示占位块
  useEffect(() => {
    setFailed(false)
  }, [uri])

  if (failed && uri) {
    return <View style={[{ backgroundColor: tk.surface.muted }, style]} />
  }

  return (
    <Image
      source={source}
      style={style}
      onError={(e: unknown) => {
        setFailed(true)
        // 兼容层 Image 的 onError 类型面缺参数注解(Taro RNCompatProps),在本层收敛:
        // 只转交真实是函数的调用方,事件对象按 never 下传(不放大 any)。
        if (typeof onError === 'function') onError(e as never)
      }}
      {...rest}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
