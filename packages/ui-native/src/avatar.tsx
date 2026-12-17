// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { AppImage } from './app-image'
import { Text, View } from './rn'
import { useAppColorScheme } from './color-scheme'
import {
  AVATAR_PX,
  AVATAR_TEXT_PX,
  type AvatarSize,
  type AvatarShape,
} from '@ihui/shared/ui/avatar-spec'
import { avatarInitial } from '@ihui/shared/utils/avatar-initial'
import { FONT_WEIGHTS, rnDarkTokens, rnLightTokens, rnRadiusFor, rnType } from '@ihui/design-tokens'
import type { ImageStyle } from 'react-native'
import type { StyleProp, TextStyle } from './rn'

/**
 * RN Avatar —— 头像唯一实现(2026-12-17 收口)。
 *
 * 此前 50 多个屏各自写 avatar/avatarImg/avatarText/avatarFallback 四件套,
 * 尺寸、圆角、底色、文字色和远程图失败态都在各写一套。收口后:
 * - 尺寸:档位 xs/sm/md/lg/xl 取共享 AVATAR_PX,或直接传逻辑 px 数字;
 * - 圆角:按盒边长自动落小于半边的圆角角色(R37 禁正圆),调用方不再写 avatar 描边/圆角;
 * - 远程图:走 AppImage,加载失败自动回到首字或调用方 fallback;
 * - 首字:走共享 avatarInitial(跳过 [视频]/【官方】 等前缀符号);
 * - 底色/字色/边距:默认 surface.muted + text.secondary,场景色由 backgroundColor/textColor 传入。
 */
export interface AvatarProps extends Omit<ComponentProps<typeof View>, 'children'> {
  source?: ComponentProps<typeof AppImage>['source']
  name?: string
  size?: AvatarSize | number
  shape?: AvatarShape
  /** 无图或图片加载失败时显示的节点(图标/自定义占位);不传则显示 name 首字 */
  fallback?: ReactNode
  /** 覆盖底色(如品牌实底头像),默认 surface.muted */
  backgroundColor?: string
  /** 覆盖首字颜色,默认 text.secondary */
  textColor?: string
  imageStyle?: StyleProp<ImageStyle>
  textStyle?: StyleProp<TextStyle>
  /** 远程图节点的测试标识(有图时挂在图片占位层) */
  imageTestID?: string
  /** 首字兜底节点的测试标识(只在无图/失败态暴露,不与图片同时出现) */
  fallbackTestID?: string
}

function pxOfSize(size: AvatarSize | number | undefined): number {
  if (typeof size === 'number' && Number.isFinite(size) && size > 0) return size
  if (typeof size === 'string' && size in AVATAR_PX) return AVATAR_PX[size as AvatarSize]
  return AVATAR_PX.md
}

function tokenTextPxOf(size: AvatarSize | number | undefined, px: number): number {
  if (typeof size === 'string' && size in AVATAR_TEXT_PX) return AVATAR_TEXT_PX[size as AvatarSize]
  if (px <= 24) return rnType.caption.size
  if (px <= 36) return rnType.body.size
  if (px <= 44) return rnType.subtitle.size
  return rnType.title.size
}

/**
 * 头像圆角只从共享圆角角色里取,并且必须严格小于短边一半(R37:禁正圆、禁胶囊)。
 * 之前只按 44/22 两档硬分,12px 这类小盒会拿到 control(6)=短边一半,变成正圆。
 */
function avatarRadiusOf(px: number, square: boolean): number {
  const tiers = square
    ? [rnRadiusFor.card, rnRadiusFor.control, rnRadiusFor.tiny]
    : px >= 44
      ? [
          rnRadiusFor.hero,
          rnRadiusFor.panel,
          rnRadiusFor.card,
          rnRadiusFor.control,
          rnRadiusFor.tiny,
        ]
      : px >= 32
        ? [rnRadiusFor.panel, rnRadiusFor.card, rnRadiusFor.control, rnRadiusFor.tiny]
        : px >= 22
          ? [rnRadiusFor.card, rnRadiusFor.control, rnRadiusFor.tiny]
          : px >= 14
            ? [rnRadiusFor.control, rnRadiusFor.tiny]
            : [rnRadiusFor.tiny]
  const limit = px / 2
  return tiers.find((r) => r < limit) ?? 0
}

function sourceKeyOf(source: AvatarProps['source']): string {
  if (source === null || source === undefined) return ''
  if (typeof source === 'number') return 'asset:' + source
  const first = Array.isArray(source) ? source[0] : source
  if (first && typeof first === 'object' && 'uri' in first) {
    const uri = (first as { uri?: unknown }).uri
    return typeof uri === 'string' ? uri : ''
  }
  return ''
}

export function Avatar({
  source,
  name,
  size = 'md',
  shape,
  fallback,
  backgroundColor,
  textColor,
  imageStyle,
  textStyle,
  imageTestID,
  fallbackTestID,
  style,
  className,
  accessibilityLabel,
  ...props
}: AvatarProps) {
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  const px = pxOfSize(size)
  const sourceKey = sourceKeyOf(source)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [sourceKey])

  const radius = avatarRadiusOf(px, shape === 'square')
  const showImage = Boolean(source) && !failed
  const label = accessibilityLabel ?? name ?? '头像'

  return (
    <View
      className={className}
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[
        {
          width: px,
          height: px,
          borderRadius: radius,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          backgroundColor: backgroundColor ?? tk.surface.muted,
        },
        style,
      ]}
      {...props}
    >
      {fallback !== undefined ? (
        fallback
      ) : (
        <Text
          testID={showImage ? undefined : fallbackTestID}
          style={[
            {
              fontSize: tokenTextPxOf(size, px),
              fontWeight: FONT_WEIGHTS.semibold,
              color: textColor ?? tk.text.secondary,
            },
            textStyle,
          ]}
          numberOfLines={1}
        >
          {avatarInitial(name)}
        </Text>
      )}
      {showImage ? (
        <AppImage
          testID={imageTestID}
          source={source}
          resizeMode="cover"
          onError={() => setFailed(true)}
          style={
            [
              { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
              imageStyle,
            ] as StyleProp<ImageStyle>
          }
        />
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
