// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ImagePreviewModal 全屏图片预览(mobile-rn 端)
 *
 * 共享组件:抽取自 ModelRecordScreen / BusinessLicenseScreen 两处近复制的单图全屏预览 Modal。
 * - 透明 fade Modal + 半透明黑色遮罩,点击遮罩或关闭按钮即关闭
 * - 右上角 X 关闭按钮(lucide-react-native),hitSlop 8 提升可点性
 * - source 支持 ImageSourcePropType:兼容本地 require()(number)与远程 { uri: string }
 * - visible=false 时仍渲染 Modal 以保留 fade 淡出动画;source 为空时 Image 条件渲染
 *
 * D64② 接线(2026-09-25,H18 跨端一致):翻页/计数/缩放/保存复制成败的**判据**一律走
 * 共享真相源 `@ihui/shared/chat/element-pack`(zoomStep / pageImage / imageCounterView /
 * imageTransferView),端内不写第二份档位表或钳制逻辑。保存复制的**动作**由调用方经
 * `onTransfer` 注入(平台特有:落相册/剪贴板依赖原生权限,归宿主),本组件只按
 * imageTransferView 显式渲染成/败,失败不静默吞。
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type ImageSourcePropType,
  type ImageURISource,
} from 'react-native'
import { AppModal } from './common/AppModal'
import { ChevronLeft, ChevronRight, Copy, Download, Minus, Plus } from 'lucide-react-native'
import {
  ELEMENT_PACK_NAMESPACE,
  imageCounterView,
  imageTransferView,
  pageImage,
  zoomStep,
  type ImageTransferKind,
  type ImageTransferResult,
} from '@ihui/shared/chat/element-pack'
// G-853 平移判据的唯一出口 —— 与 web 端 `FilePreview.tsx` 同一份算式(§3:两处算同一件事
// 必须共用一份实现)。走子路径导入:`src/utils/index.ts` 那份 barrel 此刻被并行会话持有。
import {
  clampImagePreviewOffset,
  imagePreviewPanApplies,
} from '@ihui/shared/utils/image-preview-offset'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { AppImage, Button, CloseButton, ShareButton, Tappable } from '@ihui/ui-native'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { ICON_SIZES, rnCssLight, rnSpacing, rnType } from '@ihui/design-tokens'
/** 盒尺寸(dp)。RN 的 onLayout / onLoad 给的都是这个量纲,与平移量同一坐标系。 */
export interface ImagePreviewBox {
  readonly width: number
  readonly height: number
}

/**
 * `resizeMode="contain"` 之后**真正画出来的**那块尺寸。
 *
 * 为什么端内要有这一步、而 web 没有:web 可以直接量 `img.getBoundingClientRect()`(含 transform),
 * RN 的 `onLayout` 只给**布局盒**(图片视图铺满外层盒),缩放后的绘制区拿不到 —— 这是取材方式的平台
 * 差异,不是两套算法。这里只把"自然尺寸 + 盒子"折成 contain 尺寸,越界判据仍整份交给共享层。
 * 任一维度量不到(≤0 / 非有限)一律回 0 尺寸 ⇒ 共享层判"不平移",不把未测读成可拖。
 */
export function containedImageBox(natural: ImagePreviewBox, box: ImagePreviewBox): ImagePreviewBox {
  const num = (value: number) => (Number.isFinite(value) ? value : 0)
  const w = num(natural.width)
  const h = num(natural.height)
  const bw = num(box.width)
  const bh = num(box.height)
  if (w <= 0 || h <= 0 || bw <= 0 || bh <= 0) return { width: rnSpacing.none, height: rnSpacing.none}
  const fit = Math.min(bw / w, bh / h)
  return { width: w * fit, height: h * fit }
}

/**
 * 悬浮控件前景:全屏看图遮罩(surface.dark)亮暗两档都接近纯黑,前景必须取恒白常量。
 * 此前取 tokens.surface.light —— 暗色主题与水墨暗档下该键是近黑纸色,压黑遮罩几乎不可见。
 */
const HUD_COLOR = rnCssLight.white95

/** 预览入口统一归一远程资源地址:本地 require 与本地 file:// 原样保留 */
function normalizePreviewSource(value: ImageSourcePropType): ImageSourcePropType {
  if (typeof value === 'number') return value
  if (Array.isArray(value)) {
    return value.map((item) => normalizePreviewSource(item) as ImageURISource) as ImageURISource[]
  }
  if (value && typeof value === 'object' && 'uri' in value) {
    const uri = value.uri
    if (typeof uri !== 'string') return value
    const resolved = resolveContentCoverUrl(uri) ?? uri
    return resolved === uri ? value : { ...value, uri: resolved }
  }
  return value
}

export interface ImagePreviewModalProps {
  visible: boolean
  source: ImageSourcePropType | null
  onClose: () => void
  /** 多图预览(传了则启用翻页+计数;省略时退化为 source 单图,现网行为不变) */
  sources?: readonly ImageSourcePropType[]
  /** 初始索引(0 基,经 pageImage 钳制) */
  initialIndex?: number
  /**
   * 保存/复制动作注入点(宿主实现落相册/写剪贴板);
   * 返回成败判定,组件据此渲染 imageTransferView 显式文案,不静默吞失败。
   */
  onTransfer?: (kind: ImageTransferKind) => Promise<ImageTransferResult>
  /** 顶部左侧分享入口(宿主注入当前图);不传则不渲染分享按钮 */
  onShare?: (current: ImageSourcePropType | undefined) => void
  /** 分享按钮文案(与 onShare 成对传,跟随端内 i18n) */
  shareLabel?: string
  /** 分享按钮无障碍文案(不传时退回 shareLabel) */
  shareAccessibilityLabel?: string
  /** 叠加层(如宿主的图片分享弹窗),渲染在本预览 Modal 之内 */
  overlay?: ReactNode
}

export default function ImagePreviewModal({
  visible,
  source,
  onClose,
  sources,
  initialIndex = 0,
  onTransfer,
  onShare,
  shareLabel,
  shareAccessibilityLabel,
  overlay,
}: ImagePreviewModalProps) {
  const { t } = useI18n()
  const list: readonly ImageSourcePropType[] = (
    sources && sources.length > 0 ? sources : source ? [source] : []
  ).map((item) => normalizePreviewSource(item))
  const total = list.length
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [toastKey, setToastKey] = useState<string | null>(null)

  // ---- G-853:放大后的平移(mobile-rn 侧)-------------------------------------------
  // 越界判据 = 共享层的 `clampImagePreviewOffset` / `imagePreviewPanApplies`,与 web 同一份。
  // RN **没有 pointer capture 这个 API**(它走 responder 系统,授权随触点结束自动归还),
  // 所以票面要求的"三个出口显式释放"在本端逐一对应成:onResponderRelease(松手)、
  // onResponderTerminate(RN 的 cancel 等价形态:被别的组件抢走 responder)、以及
  // 关闭/换图/改缩放时的复位(= web 的卸载出口)。少一个同样会留下"还在拖"的幽灵状态。
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [wrapBox, setWrapBox] = useState<ImagePreviewBox>({ width: rnSpacing.none, height: rnSpacing.none})
  const [natural, setNatural] = useState<ImagePreviewBox>({ width: rnSpacing.none, height: rnSpacing.none})
  const dragRef = useRef<{ x0: number; y0: number; ox: number; oy: number } | null>(null)

  /** 绘制区(contain 之后)× 缩放 ⇒ 喂给共享判据的"缩放后实际占用尺寸" */
  const drawn = containedImageBox(natural, wrapBox)
  const panGeometryAt = useCallback(
    (offsetX: number, offsetY: number) => ({
      offsetX,
      offsetY,
      scaledWidth: drawn.width * zoom,
      scaledHeight: drawn.height * zoom,
      viewportWidth: wrapBox.width,
      viewportHeight: wrapBox.height,
    }),
    [drawn.width, drawn.height, zoom, wrapBox.width, wrapBox.height],
  )
  /** 只有真的溢出了才把手势面打开 —— 未放大时 tap-to-close 现网行为一字不变 */
  const panApplies = imagePreviewPanApplies(panGeometryAt(0, 0))

  const handleGrant = (event: GestureResponderEvent) => {
    dragRef.current = {
      x0: event.nativeEvent.pageX,
      y0: event.nativeEvent.pageY,
      ox: offset.x,
      oy: offset.y,
    }
  }
  const handleMove = (event: GestureResponderEvent) => {
    const drag = dragRef.current
    if (!drag) return
    setOffset(
      clampImagePreviewOffset(
        panGeometryAt(
          drag.ox + (event.nativeEvent.pageX - drag.x0),
          drag.oy + (event.nativeEvent.pageY - drag.y0),
        ),
      ),
    )
  }
  /** 两个出口共用:释放 = 清空拖拽起点,不平移量归零(归零会让人松手瞬间跳图) */
  const handleEnd = () => {
    dragRef.current = null
  }

  // 打开时复位:索引取 initialIndex 经钳制,缩放回 1,平移与拖拽起点清空,提示清空
  useEffect(() => {
    if (visible) {
      setIndex(pageImage(initialIndex, total) ?? 0)
      setZoom(1)
      setToastKey(null)
    }
    setOffset({ x: 0, y: 0 })
    dragRef.current = null
  }, [visible, initialIndex, total])

  // 换图 / 改缩放 ⇒ 平移复位并丢掉 responder 起点(尺寸一变,旧偏移就指向图外)
  useEffect(() => {
    setOffset({ x: 0, y: 0 })
    dragRef.current = null
  }, [index, zoom])

  // 换图后上一张的自然尺寸不再有效:清成 0 ⇒ 判据在量到新尺寸前判"不平移"
  useEffect(() => {
    setNatural({ width: rnSpacing.none, height: rnSpacing.none})
  }, [index])

  // 成败提示 2.2s 自动消失(成败都要显式,但常驻会挡图)
  useEffect(() => {
    if (!toastKey) return
    const timer = setTimeout(() => setToastKey(null), 2200)
    return () => clearTimeout(timer)
  }, [toastKey])

  const current = list[index]
  const counter = imageCounterView(index, total)
  const multi = total > 1

  const go = (delta: number) => setIndex((i) => pageImage(i + delta, total, { wrap: true }) ?? i)

  const transfer = async (kind: ImageTransferKind) => {
    if (!onTransfer) return
    let result: ImageTransferResult
    try {
      result = await onTransfer(kind)
    } catch {
      // 宿主动作抛错按失败显式呈现,不吞
      result = 'failed'
    }
    setToastKey(imageTransferView(kind, result))
  }

  return (
    <AppModal
      visible={visible}
      variant="fade"
      statusBarTranslucent={false}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* 遮罩关闭层:点空白关预览;内容区为兄弟节点,不冒泡 */}
        <Tappable
          feedback={false}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        {onShare ? (
          <View style={styles.shareBtn}>
            <ShareButton
              label={shareLabel ?? t('profile.shareBtn')}
              variant="overlay-soft"
              size="mini"
              iconSize={ICON_SIZES.sm}
              onPress={() => onShare(current)}
              hitSlop={8}
              accessibilityLabel={shareAccessibilityLabel ?? shareLabel ?? t('profile.shareImage')}
            />
          </View>
        ) : null}
        <View style={styles.closeBtn}>
          <CloseButton
            size="xl"
            tone="onDark"
            onPress={onClose}
            hitSlop={8}
            accessibilityLabel={t('common.close')}
          />
        </View>
        {/*
          手势面只在本端真的溢出时才打开(pointerEvents 由共享判据给值):
          未放大时保持 "none",点击照常穿透到遮罩走关闭 —— 现网行为一字不变。
          transform 顺序 = translate 在前、scale 在后:矩阵为 T∘S,平移量因此是**视口 dp**
          而不是"缩放后的 dp",与共享判据的坐标系一致(端内不得再乘一次 zoom)。
        */}
        <View
          style={styles.imageWrap}
          pointerEvents={panApplies ? 'auto' : 'none'}
          onLayout={(event) =>
            setWrapBox({
              width: event.nativeEvent.layout.width,
              height: event.nativeEvent.layout.height,
            })
          }
          onStartShouldSetResponder={() => panApplies}
          onMoveShouldSetResponder={() => panApplies}
          onResponderGrant={handleGrant}
          onResponderMove={handleMove}
          onResponderRelease={handleEnd}
          onResponderTerminate={handleEnd}
        >
          {current ? (
            <AppImage
              source={current}
              style={[
                styles.image,
                {
                  transform: [{ translateX: offset.x }, { translateY: offset.y }, { scale: zoom }],
                },
              ]}
              resizeMode="contain"
              onLoad={(event) =>
                setNatural({
                  width: event.nativeEvent.source?.width ?? 0,
                  height: event.nativeEvent.source?.height ?? 0,
                })
              }
              testID="image-preview-modal-image"
              accessibilityLabel={t('chat.imagePreview')}
            />
          ) : null}
        </View>
        <View style={styles.bottomBar}>
          {toastKey ? (
            <Text style={styles.hudText}>{t(`${ELEMENT_PACK_NAMESPACE}.${toastKey}`)}</Text>
          ) : null}
          {multi && counter ? (
            <Text style={styles.hudText}>
              {t(`${ELEMENT_PACK_NAMESPACE}.${counter.labelKey}`, counter.values)}
            </Text>
          ) : null}
          <View style={styles.row}>
            {multi ? (
              <>
                <Button
                  variant="icon-muted"
                  size="icon-lg"
                  onPress={() => go(-1)}
                  hitSlop={10}

                  accessibilityLabel={t(`${ELEMENT_PACK_NAMESPACE}.imagePreview.prev`)}
                >
                  <ChevronLeft size={ICON_SIZES.md} color={HUD_COLOR} />
                </Button>
                <Button
                  variant="icon-muted"
                  size="icon-lg"
                  onPress={() => go(1)}
                  hitSlop={10}

                  accessibilityLabel={t(`${ELEMENT_PACK_NAMESPACE}.imagePreview.next`)}
                >
                  <ChevronRight size={ICON_SIZES.md} color={HUD_COLOR} />
                </Button>
              </>
            ) : null}
            <Button
              variant="icon-muted"
              size="icon-lg"
              onPress={() => setZoom((z) => zoomStep(z, 'out'))}
              hitSlop={10}

              accessibilityLabel={t(`${ELEMENT_PACK_NAMESPACE}.imagePreview.zoomOut`)}
            >
              <Minus size={ICON_SIZES.md} color={HUD_COLOR} />
            </Button>
            <Text style={styles.hudText}>{`${Math.round(zoom * 100)}%`}</Text>
            <Button
              variant="icon-muted"
              size="icon-lg"
              onPress={() => setZoom((z) => zoomStep(z, 'in'))}
              hitSlop={10}

              accessibilityLabel={t(`${ELEMENT_PACK_NAMESPACE}.imagePreview.zoomIn`)}
            >
              <Plus size={ICON_SIZES.md} color={HUD_COLOR} />
            </Button>
            {onTransfer ? (
              <>
                <Button
                  variant="icon-muted"
                  size="icon-lg"
                  onPress={() => void transfer('save')}
                  hitSlop={10}

                  accessibilityLabel={t(`${ELEMENT_PACK_NAMESPACE}.imagePreview.save`)}
                >
                  <Download size={ICON_SIZES.md} color={HUD_COLOR} />
                </Button>
                <Button
                  variant="icon-muted"
                  size="icon-lg"
                  onPress={() => void transfer('copy')}
                  hitSlop={10}

                  accessibilityLabel={t(`${ELEMENT_PACK_NAMESPACE}.imagePreview.copy`)}
                >
                  <Copy size={ICON_SIZES.md} color={HUD_COLOR} />
                </Button>
              </>
            ) : null}
          </View>
        </View>
      </View>
      {overlay}
    </AppModal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    // 全屏看图取 surface.dark 档(随主题的不透明深色画布),不再写死 rgba 当第二份真相;
    // 判据与 ChatScreen.imagePreviewOverlay 同一条。
    backgroundColor: tokens.surface.dark,
  },
  shareBtn: {
    position: 'absolute',
    top: rnSpacing['4xl'],
    left: rnSpacing.xl,
    zIndex: 1,
  },
  closeBtn: {
    position: 'absolute',
    top: rnSpacing['4xl'],
    right: rnSpacing.xl,
    zIndex: 1,
  },
  imageWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  bottomBar: {
    position: 'absolute',
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing['2xl'],
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.lg,
  },
  hudText: {
    color: HUD_COLOR,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
