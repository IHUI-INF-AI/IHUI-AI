// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 问答配图共享段(2026-11-07)。
 *
 * 立因:`pages/ask/create` 的选图一直写在端内(`Taro.chooseImage`),RN 侧无对应实现,
 * 同一交互两端各活各的。本段把"点击 + → 多选 → 追加缩略图 / 删除"整段下沉到 packages/app,
 * 选图一律走注入的 `media` 端口 —— 共享层零平台 API,宿主各自实现:
 *   - 小程序: `Taro.chooseImage`(apps/miniapp-taro/src/host/ask-create-ports.ts)
 *   - RN: `expo-image-picker`(apps/mobile-rn/src/screens/AskCreateScreen.tsx)
 *
 * 缺端口不静默降级:`pickAskImages` 走 `assertRequiredPort`,dev 直接抛 `[host-port] missing media`。
 */

import { StyleSheet, Text, View } from 'react-native'
import { STROKE_WIDTH, ICON_SIZES, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { assertRequiredPort, isPortErrorState } from '../../host/ports'
import type { MediaPort, OnToast } from '../../host/ports'

import { Button, AppImage, Tappable } from '@ihui/ui-native'
import { X as CloseIcon } from 'lucide-react-native'
/** 配图上限(与改动前的端内常量 IMAGE_MAX 同值)。 */
export const ASK_IMAGE_MAX = 3

type PickAskImagesStatus = 'added' | 'limited' | 'cancelled' | 'failed' | 'capability-off'

interface PickAskImagesResult {
  status: PickAskImagesStatus
  uris: string[]
}

interface PickAskImagesOptions {
  media: MediaPort | null | undefined
  images: readonly string[]
  maxCount?: number
  maxToast: string
  onToast: OnToast
  onAdd: (uris: string[]) => void
}

/**
 * 选图纯函数(不碰 React,便于直测):判定上限 → 调注入端口 → 追加 URI。
 * 取消/失败都不弹错(与改动前端内行为一致:取消静默、失败静默,不把"没选到"伪装成"选到了")。
 */
export async function pickAskImages({
  media,
  images,
  maxCount = ASK_IMAGE_MAX,
  maxToast,
  onToast,
  onAdd,
}: PickAskImagesOptions): Promise<PickAskImagesResult> {
  const port = assertRequiredPort('media', media)
  if (isPortErrorState(port)) return { status: 'capability-off', uris: [] }

  if (images.length >= maxCount) {
    onToast(maxToast, { kind: 'info' })
    return { status: 'limited', uris: [] }
  }

  let assets: readonly { uri: string }[]
  try {
    assets = await port.pickImages({ count: maxCount - images.length, source: 'album' })
  } catch {
    return { status: 'failed', uris: [] }
  }

  const uris = assets.map((a) => a.uri).filter((uri) => uri.length > 0)
  if (uris.length === 0) return { status: 'cancelled', uris: [] }

  onAdd(uris)
  return { status: 'added', uris }
}

interface AskImageFieldProps {
  images: readonly string[]
  /** 上限文案由宿主给出:两端都读 `aigcPublish.errorMaxFiles`(带 {max} 参数),口吻一致。 */
  maxToast: string
  media: MediaPort
  onToast: OnToast
  onAdd: (uris: string[]) => void
  onRemove: (index: number) => void
  maxCount?: number
  colorScheme?: 'light' | 'dark'
  /**
   * 删除角标的读屏文案,由宿主注入(2026-11-14)。
   *
   * 为什么是 prop 而不是写死:本组件是共享层,`packages/app` 里不许有界面中文
   * (`scripts/scan-hardcoded-zh.mjs` 对该文件的额度是 0 处)。此前这里写死
   * `移除第 N 张图片`,在 ja/ko/en 三个语言包里读屏会照念中文。
   * 传 `1` 起的序号(与视觉上的"第几张"一致),不是数组下标。
   * 不传时**不渲染 accessibilityLabel** —— 宁缺不错:猜一句英文默认值,
   * 会让 zh 用户听到英文,反而比没有更糟。
   */
  removeLabel?: (index: number) => string
  /** 添加入口的读屏文案,由宿主注入(与 removeLabel 同口径) */
  addLabel?: string
}

/** 配图共享段:缩略图网格 + 删除角标 + 添加入口。 */
export function AskImageField({
  images,
  maxToast,
  media,
  onToast,
  onAdd,
  onRemove,
  maxCount = ASK_IMAGE_MAX,
  colorScheme = 'light',
  removeLabel,
  addLabel,
}: AskImageFieldProps) {
  const tk = getTokens(colorScheme)
  const styles = createStyles(tk)

  const handleAdd = () => {
    void pickAskImages({ media, images, maxCount, maxToast, onToast, onAdd })
  }

  return (
    <View style={styles.grid}>
      {images.map((uri, index) => (
        <View key={`${index}-${uri}`} style={styles.tileWrap}>
          <AppImage source={{ uri }} style={styles.tile} resizeMode="cover" />
          <Button
            variant="destructive"
            size="icon-3xs"
            style={styles.del}
            onPress={() => onRemove(index)}

            accessibilityLabel={removeLabel ? removeLabel(index + 1) : undefined}
            // 命中区补足(2026-11-13):视觉尺寸是 18×18(缩略图角标,刻意做小),
            // 但触控下限是 36 ⇒ 缺 hitSlop 时实得只有 18,拇指点不中(反而易误触缩略图)。
            // 补 (44-18)/2 = 13,实得 18+26=44,视觉不变;36 只够旧下限,44 才是拇指可靠命中区。
            hitSlop={13}
          >
            <CloseIcon size={ICON_SIZES.sm} color={tk.surface.onBrand} />
          </Button>
        </View>
      ))}
      {images.length < maxCount ? (
        <Tappable
          style={styles.add}
          onPress={handleAdd}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
        >
          <Text style={styles.addIcon}>+</Text>
        </Tappable>
      ) : null}
    </View>
  )
}

/**
 * 尺寸逐值取自端内旧 CSS(create.css:139-182):160rpx=80px、36rpx=18px、
 * -10rpx=-5px、2rpx=1px、--radius-lg / --radius-md、--text-label / --text-display,
 * 只换渲染层不改观感。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    tileWrap: { width: rnSpacing['2xs'] * 40, height: rnSpacing['2xs'] * 40},
    tile: {
      width: rnSpacing['2xs'] * 40,
      height: rnSpacing['2xs'] * 40,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.card,
    },
    del: {
      position: 'absolute',
      top: rnSpacing['2xs'] * -2.5,
      right: rnSpacing['2xs'] * -2.5,
      zIndex: 2,
    },
    add: {
      width: rnSpacing['2xs'] * 40,
      height: rnSpacing['2xs'] * 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: STROKE_WIDTH.base,
      borderStyle: 'dashed',
      borderColor: tk.line.containerStrong,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.card,
    },
    addIcon: { ...rnType.display, color: tk.text.secondary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠