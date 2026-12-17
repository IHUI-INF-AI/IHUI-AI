// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View, Text, Image } from '@tarojs/components'
import { cn } from '@ihui/design-tokens'
import {
  AVATAR_PX,
  AVATAR_TEXT_PX,
  type AvatarSize,
  type AvatarShape,
} from '@ihui/shared/ui/avatar-spec'
import { useTt } from '@/i18n'

export interface AvatarProps {
  src?: string
  name?: string
  size?: AvatarSize
  shape?: AvatarShape
  onClick?: () => void
  /** 可点击时覆盖默认无障碍名称(如「更换头像」);不传则用「点击查看大图」 */
  accessibilityLabel?: string
}

/**
 * 类名表留在本端文件里是**必须的**,不是没做完:小程序 tailwind 的 content 只扫 `./src/**`
 * (见 `apps/miniapp-taro/tailwind.config.ts:22`),类名写进 `packages/shared` 就进不了产物,
 * 头像会静默失去尺寸。跨端唯一真相是数值表 `@ihui/shared/ui/avatar-spec` 的 `AVATAR_PX`,
 * 这张表与它的对应关系由 `packages/shared/src/ui/__tests__/avatar-spec-wiring.test.ts` 钉住
 * (任一端改数值而没改这张 ⇒ 测试红)。
 * 2026-10-22 机主定档:取 web/RN 已同值的五档,小程序整体升一档(sm 24→32…xl 56→64)。
 */
const SIZES: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
}

/** 形状 → 本端圆角类:键集直接取 spec 的 `AvatarShape`(= `AVATAR_SHAPE_STEP` 的键),spec 加形状而本端没给类名 ⇒ tsc 直接红。 */
const SHAPE_CLASS: Record<AvatarShape, string> = { circle: 'rounded-md', square: 'rounded-lg' }

export default function Avatar({
  src,
  name = '',
  size = 'md',
  shape = 'circle',
  onClick,
  accessibilityLabel,
}: AvatarProps) {
  const tt = useTt()
  // 仅在可点击时才给无障碍名称:纯展示头像不该被读屏当作一个无名按钮朗读。
  // Image 在 Taro 4.2.1 只支持 ariaLabel(无 ariaRole),承载体是 View 时补 ariaRole="button"。
  const a11yLabel = onClick
    ? (accessibilityLabel ?? tt('user.avatar.tapPreview', '点击查看大图'))
    : undefined
  const sizeClass = SIZES[size]
  // 圆角档名取自跨端唯一表 AVATAR_SHAPE_STEP(circle→md / square→lg),类名留本端(扫描面);
  // 项目规则:头像外层容器禁止 rounded-full,统一 rounded-md,故 circle 档 = rounded-md
  const shapeClass = SHAPE_CLASS[shape]
  // 首字母缩写对齐 RN:按空格分词、各词首字母、最多 2 个、大写(中文名无空格取首字;空名留空)
  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : ''

  if (src) {
    return (
      <Image
        className={cn(sizeClass, shapeClass, 'overflow-hidden bg-muted')}
        src={src}
        mode="aspectFill"
        onClick={onClick}
        ariaLabel={a11yLabel}
      />
    )
  }

  return (
    <View
      className={cn(
        'flex items-center justify-center overflow-hidden',
        sizeClass,
        shapeClass,
        'bg-muted',
      )}
      onClick={onClick}
      hoverClass="opacity-60"
      ariaRole={onClick ? 'button' : undefined}
      ariaLabel={a11yLabel}
    >
      <Text className="text-muted-foreground font-medium">{initials}</Text>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
