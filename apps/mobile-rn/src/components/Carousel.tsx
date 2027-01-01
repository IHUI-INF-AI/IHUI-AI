// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Carousel 轮播组件 (mobile-rn 端)
 * 基于 ScrollView horizontal + pagingEnabled 实现横向轮播
 * 保留自动播放 + 指示器功能
 * 迁移自旧项目 Vue 组件 (Ai-WXMiniVue/src/components/Carousel/index.vue)
 *
 * 共享类型 CarouselItem + 共享 hook useAutoPlay 已下沉到 packages,
 * 消除 mobile-rn / miniapp-taro 两端类型与自动播放逻辑重复。
 */
import { t as tStatic } from '../i18n'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { AppImage, Tappable } from '@ihui/ui-native'
import { tokens } from '../theme/active-tokens'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { useAutoPlay } from '@ihui/shared'
import {
  carouselDefaultHeightPx,
  carouselIndicatorWrapStyle,
  carouselDotStyle,
  carouselIndicatorRowHeightPx,
} from '@ihui/shared/ui/carousel-spec'

import { FONT_WEIGHTS, rnSpacing, rnType, rnCssLight } from '@ihui/design-tokens'
/**
 * 轮播图源:远端 URL(string)或打包进应用的本地资源(require 返回 number)。
 * bspapp 云存储 CDN 已整体不可达,外链图本地化后经 require 引入(2026-10-15);
 * CarouselItem(远端数据结构 img: string)结构兼容于 CarouselSlide。
 */
export type CarouselSlideImg = string | number
export interface CarouselSlide {
  img: CarouselSlideImg
  title?: string
  link?: string
}

/** 课程轮播叠加元数据(与小程序端 CourseMetaItem 同构,按 slide 下标对齐) */
export interface CourseMetaItem {
  title?: string
  price?: number
  isFree?: boolean
  tag?: string
}

export interface CarouselProps {
  banner: ReadonlyArray<CarouselSlide>
  height?: number
  /** 样式变体(与小程序端同名同义):'default' 通用 / 'course' 叠加课程标题与价格 */
  variant?: 'default' | 'course'
  /** course 变体叠加数据(与小程序端同名同义,与 banner 同长) */
  courseMeta?: ReadonlyArray<CourseMetaItem>
  /** 单张 slide 宽度(分页步长)。缺省用应用框架实际宽;
   *  容器有左右边距时必须传容器实际宽,否则 slide 比可视区宽、左右被裁切。 */
  itemWidth?: number
  autoplayInterval?: number
  /** 是否自动轮播;false 时停在当前页(与小程序端同名 prop 同义,默认 true) */
  autoplay?: boolean
  onItemPress?: (item: CarouselSlide, index: number) => void
  /** 单张图的「存活判据」宽限(毫秒)。到点仍未 onLoad 的 slide 视为取不到图并摘除,
   *  缺省 6000。RN `<Image>` 在图源不可达时**既不画像素也不保证触发 onError**
   *  (2026-12-15 真机实证:后端 5 条运营位存的是境外随机图服务,首屏只留一大块空气),
   *  所以不能只等 onError —— 必须有超时兜底。 */
  loadTimeoutMs?: number
  /** 传入的 banner 非空、但所有 slide 都取不到图(被摘光)时回调一次。
   *  调用方据此切到本地兜底素材,而不是让页面留一块空气。 */
  onAllSlidesFailed?: () => void
}

/** 应用框架实际宽度(2026-10-15 实证:web 预览下 #root 固定 430px,而 useWindowDimensions
 *  返回整窗宽 1280,直接用窗口宽会导致 slide 溢出框架被裁;原生端无 #root,窗口即框架)。
 *  web:实测 document.getElementById('root') 的布局宽(随窗口 resize / winW 变化重测);
 *  native:回退 useWindowDimensions().width。导出供 BottomFigure 等需要容器实际宽的组件复用。 */
export function useAppFrameWidth(): number {
  const { width: winW } = useWindowDimensions()
  const [frameW, setFrameW] = useState(winW)
  useEffect(() => {
    // 原生端连 document 这个名字都不该有;但本机实测有些 polyfill 会挂一个不完整的
    // document(有对象、没有 getElementById),只判 typeof document 会漏,调用即 TypeError。
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return
    const el = document.getElementById('root')
    const w = el ? el.getBoundingClientRect().width : 0
    if (w > 0) setFrameW(w)
  }, [winW])
  return frameW
}

/**
 * 小程序/H5 构建产物里的包内静态图路径（如 `/mobile-rn/assets/images/...`）。
 * 这类字符串是 webpack/Taro 产出的本地资产地址，不是后端站内相对路径，绝不能再经
 * resolveContentCoverUrl 拼到 Web 域名上（否则真机变成 `https://aizhs.top/mobile-rn/...` 404）。
 */
function isBundledLocalAssetPath(raw: string): boolean {
  return /^\/?mobile-rn\/assets\//.test(raw)
}

/** RN Image source:本地资源在 Metro web 下是 { uri } 资产对象(TS 标注 number,运行时按对象)、
 *  原生下是 require number,两者原样透传;远端 URL 包一层 { uri }。
 *  导出供本端其他 <Image> 渲染远端/本地混合图源处复用(如 CourseCarousel swiper)。 */
export function toImageSource(img: CarouselSlideImg): number | { uri: string } {
  if (typeof img === 'number') return img
  if (typeof img === 'string') {
    if (isBundledLocalAssetPath(img)) return { uri: img }
    return { uri: resolveContentCoverUrl(img) ?? img }
  }
  return img as unknown as { uri: string }
}

/** 只有远端 http(s) 图源参与超时判死;本地 require / 包内静态路径同步可得,不该被计时器误杀。 */
function isRemoteSource(img: CarouselSlideImg): boolean {
  const raw = typeof img === 'string' ? img : (img as { uri?: unknown }).uri
  if (typeof raw !== 'string') return false
  if (isBundledLocalAssetPath(raw)) return false
  return /^https?:\/\//i.test(resolveContentCoverUrl(raw) ?? raw)
}

/**
 * `onLoad` 回执的图源是否"一像素都没画"。
 *
 * 2026-12-16 真机实证(智能体页首屏):头像源 `https://www.aizhs.top/agents/coze/*.webp`
 * 在服务端是 404,但 RN(Android/Fresco)对这类失败**照样回调 `onLoad`**,且
 * `nativeEvent.source` 是 0×0 —— 一像素不画。此前 `onLoad` 无条件记成"已加载",
 * 于是 6s 超时兜底(它只追杀"未加载且未失败"的 slide)再也摘不掉它,
 * 结果就是首屏顶着一整块白卡 + 半透明标题条,而下面的列表还在正常加载。
 *
 * 只在**平台明确了某个维度且为 0**时判死:字段缺失(NaN)一律按未知处理、放行,
 * 仍交给 `loadTimeoutMs` 兜底 —— 不能因为少一个字段就把正常图片摘掉。
 * 导出供单测直接验判据,不必挂载整个轮播。
 */
export function isZeroPixelImageSource(
  source: { width?: unknown; height?: unknown } | null | undefined,
): boolean {
  if (!source || typeof source !== 'object') return false
  const w = source.width === undefined ? Number.NaN : Number(source.width)
  const h = source.height === undefined ? Number.NaN : Number(source.height)
  return (Number.isFinite(w) && w <= 0) || (Number.isFinite(h) && h <= 0)
}

/** failedSources 的键:远端取 URL,本地资产取其 uri —— 资产对象形态下若直接 String(img)
 *  三张 slide 会共用 "[object Object]" 一个键,一张失败将误摘全部。 */
function slideKey(img: CarouselSlideImg): string {
  if (typeof img === 'string') return img
  if (typeof img === 'number') return '#' + img
  const asset = img as { uri?: unknown }
  return typeof asset.uri === 'string' ? asset.uri : '#' + String(img)
}

/// 指示点几何/默认高度不在本文件取数 —— 唯一源是 @ihui/shared/ui/carousel-spec(与小程序端同档);
/// RN 单位是 dp,与逻辑 px 1:1,故换算取恒等(同 packages/app 那份共享层写法)。
const toUnit = (px: number) => px

const DEFAULT_HEIGHT = carouselDefaultHeightPx()

/** 失败图源集合的初始值:模块级常量,避免每次 render 造一个新 Set 打穿 useMemo 依赖。 */
const NO_FAILED_SOURCES: ReadonlySet<string> = new Set<string>()

const styles = StyleSheet.create({
  /** course 叠加条:位置贴底,数值取小程序端叠加层同档(p-3 → 12) */
  courseOverlay: {
    position: 'absolute',
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    paddingHorizontal: rnSpacing.md,
    paddingBottom: rnSpacing.md,
    backgroundColor: tokens.surface.muted,
  },
  courseTitle: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  coursePrice: {
    fontSize: rnType.label.size,
    color: tokens.brand.cta,
  },
  /** banner 标题条:压在图上,两档(图在/图挂)都读得出来;实底取半透黑,不取页底色。
   *  底部留白 = 指示点整行实占高度(底距+点高)+ 一档呼吸:指示点行居中压在图上,
   *  标题若贴底会被白点/胶囊盖住(2026-12-18 真机实拍),故把标题抬到点行上方。 */
  bannerOverlay: {
    position: 'absolute',
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing.sm,
    paddingBottom: carouselIndicatorRowHeightPx() + rnSpacing.xs,
    backgroundColor: rnCssLight.black50,
  },
  bannerTitle: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    // 恒纯白:压在 black50 遮罩上,两档都必须白。不取 surface.onBrand / brand.foreground ——
    // 那两个令牌暗档会翻黑、直接糊进遮罩(2026-12-15 复审:属「深底上的必然白字」,非硬编码遗留)。
    color: '#FFFFFF',
  },
})

export default function Carousel({
  banner,
  height = DEFAULT_HEIGHT,
  itemWidth,
  autoplayInterval = 3000,
  autoplay = true,
  onItemPress,
  variant = 'default',
  courseMeta,
  loadTimeoutMs = 6000,
  onAllSlidesFailed,
}: CarouselProps) {
  /**
   * 图源加载失败的项**整项不渲染**(内容级降级),而不是在营销位摆一枚故障图形。
   *
   * 成因(真机拍到的「智能体」tab 首屏,像素归因见交付报告):轮播的图来自后端字段
   * (`agents.avatar` / `carousels.imageUrl` / `lessons.coverImage`),这些行里存的是
   * picsum.photos 这类境外随机图服务,国内移动网络可达性不稳 → 取不到图。
   * RN `<Image>` 失败时自身不产出任何占位,所以这一格此前的表现是"营销位空着";
   * 而把它摘掉才是这里要的处置:轮播是营销位,少一张卡远好过露一个错误态。
   * 键取 uri 而非下标 —— 数据换一批后同一 uri 仍应继续被摘除,下标则会错位。
   */
  const [failedSources, setFailedSources] = useState<ReadonlySet<string>>(NO_FAILED_SOURCES)
  const markSourceFailed = useCallback((uri: string) => {
    setFailedSources((prev) => (prev.has(uri) ? prev : new Set<string>(prev).add(uri)))
  }, [])

  /** 已经真正画出像素的图源。没有出现在这里、也没有被标失败的,就是「加载中/永不回话」。 */
  const [loadedSources, setLoadedSources] = useState<ReadonlySet<string>>(NO_FAILED_SOURCES)
  const markSourceLoaded = useCallback((uri: string) => {
    setLoadedSources((prev) => (prev.has(uri) ? prev : new Set<string>(prev).add(uri)))
  }, [])

  const slides = useMemo(
    () => (banner ?? []).filter((item) => !failedSources.has(slideKey(item.img))),
    [banner, failedSources],
  )

  /**
   * 超时兜底:到点还没 onLoad 的 slide 一律按「取不到图」摘除。
   * 这段不是为了救图片,而是为了**不让页面长时间停在空气上** —— 图源挂了就尽快降级。
   */
  useEffect(() => {
    const pending = slides.filter((item) => {
      if (!isRemoteSource(item.img)) return false
      const key = slideKey(item.img)
      return !loadedSources.has(key) && !failedSources.has(key)
    })
    if (pending.length === 0) return
    const timer = setTimeout(() => {
      setFailedSources((prev) => {
        const next = new Set(prev)
        for (const item of pending) next.add(slideKey(item.img))
        return next
      })
    }, loadTimeoutMs)
    return () => clearTimeout(timer)
  }, [slides, loadedSources, failedSources, loadTimeoutMs])

  /** banner 有货但一张都没画出来 → 通知调用方换本地兜底素材(调用方负责只切一次)。 */
  const hasBanner = (banner?.length ?? 0) > 0
  useEffect(() => {
    if (hasBanner && slides.length === 0) onAllSlidesFailed?.()
  }, [hasBanner, slides.length, onAllSlidesFailed])

  const { current, setCurrent } = useAutoPlay(
    slides.length,
    autoplayInterval,
    autoplay && slides.length > 1,
  )
  const scrollRef = useRef<ScrollView>(null)
  // slide 步长:调用方传了 itemWidth(容器实际宽)用它;否则用本组件 onLayout 量到的
  // 容器实际宽;首帧还没量到才退回应用框架宽。
  // 2026-12-10 真机实证:AgentScreen 顶部 banner 的容器有左右 margin(rpx(10)=5dp),
  // 只退回 appFrameWidth 会让每张 slide 比可视区宽 10dp —— 图片右边缘被裁、下一张从左
  // 侧漏出一条(真机截到白箭头),而该屏圆角 overflow:hidden 又把漏边遮掉一半,肉眼只
  // 看到"图右边怪怪的"。量容器宽是唯一不依赖调用方算 margin 的解法。
  const appFrameWidth = useAppFrameWidth()
  const [measuredWidth, setMeasuredWidth] = useState(0)
  const slideWidth = itemWidth ?? (measuredWidth > 0 ? measuredWidth : appFrameWidth)
  const onLayoutRoot = useCallback(
    (e: LayoutChangeEvent) => {
      const w = e.nativeEvent.layout.width
      // 半像素容差:横竖屏切换/字体缩放的亚像素抖动不该触发重排。
      if (w > 0 && Math.abs(w - measuredWidth) > 0.5) setMeasuredWidth(w)
    },
    [measuredWidth],
  )

  // 有项因失败被摘掉后,current 可能暂时越界(自动播放的下一跳会自己取模收敛),
  // 这里只把这一帧的落点夹回首项,不做任何位移补偿。
  const activeIndex = current < slides.length ? current : 0

  // current 变化时滚动到对应位置(useAutoPlay 内部已驱动 current 自动变化)
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ x: activeIndex * slideWidth, animated: true })
    }
  }, [activeIndex, slideWidth])

  const onScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = Math.round(e.nativeEvent.contentOffset.x / slideWidth)
      if (idx !== current && idx >= 0 && idx < slides.length) {
        setCurrent(idx)
      }
    },
    [current, slideWidth, slides.length, setCurrent],
  )

  if (slides.length === 0) {
    // 空列表整体不渲染 —— 与小程序端同名组件同形(小程序空列表 return null)。
    // 此前这里返回一整块「暂无轮播图」灰底占位盒:用户视角是一大块空壳压首屏,
    // 比没有更难看;2026-12-10 真机实拍复现(P1-5),主页/智能体页均可见。
    // 守门 128 记录过"此占位在小程序侧没有对照元素",删掉它正是两端对齐的方向。
    return null
  }

  return (
    // 圆角改在**组件根容器**这一层声明,与小程序端同名组件同层同档(hero → 2xl)。
    // 此前 RN 端的圆角落在各屏的外层 wrapper 上,于是:同名组件在两端声明在不同层 →
    // 跨端对账门读到的两个集合恒等而屏幕上并不等;而没包 wrapper 的那一屏干脆是方角。
    // 端内各屏的 wrapper 不再需要补圆角(边距仍归各屏)。
    // 底色取 surface.card(而不是 muted):图未到/图是透明底时这一格是"一张待图的卡片",
    // 与全站卡片同底。2026-12-15 真机:用 muted 时亮档比页底更暗,首屏是"一块陷下去的灰洞",
    // 而灰洞正是李总说的「轮播空灰块」观感来源;暗档 muted 又比卡片亮,两档都不像卡片。
    <View
      className="w-full overflow-hidden rounded-2xl"
      style={{ height, backgroundColor: tokens.surface.card }}
      onLayout={onLayoutRoot}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onScrollEnd}
        style={StyleSheet.absoluteFill}
      >
        {slides.map((item, index) => (
          <Tappable
            key={index}
            onPress={() => onItemPress?.(item, index)}
            style={{ width: slideWidth, height }}
          >
            <AppImage
              source={toImageSource(item.img)}
              onError={() => markSourceFailed(slideKey(item.img))}
              onLoad={(e) => {
                // 0×0 回执 = 没画像素(见 isZeroPixelImageSource 注释),必须按失败摘除,
                // 否则超时兜底永远放行它,首屏留一块白卡。
                const src = (e?.nativeEvent as { source?: { width?: unknown; height?: unknown } })
                  ?.source
                if (isZeroPixelImageSource(src)) {
                  markSourceFailed(slideKey(item.img))
                  return
                }
                markSourceLoaded(slideKey(item.img))
              }}
              style={{
                width: slideWidth,
                height,
                resizeMode: 'cover',
                backgroundColor: tokens.surface.muted,
              }}
            />
            {/* course 变体:底部叠加课程标题 + 价格/免费(与小程序端同一语义槽位) */}
            {variant === 'course' && courseMeta?.[index] ? (
              <View style={styles.courseOverlay} pointerEvents="none">
                {courseMeta[index].title ? (
                  <Text style={styles.courseTitle} numberOfLines={1}>
                    {courseMeta[index].title}
                  </Text>
                ) : null}
                <Text style={styles.coursePrice}>
                  {courseMeta[index].isFree
                    ? tStatic('course.free')
                    : `¥${courseMeta[index].price ?? ''}`}
                </Text>
              </View>
            ) : null}
            {/* banner 变体:底部叠标题条 —— 图未到/图挂时这一格原本只是一片灰,
                读者既不知道是哪一条、也点不下去(2026-12-15 真机:智能体页 5 张纯灰块)。 */}
            {variant !== 'course' && item.title ? (
              <View style={styles.bannerOverlay} pointerEvents="none">
                <Text style={styles.bannerTitle} numberOfLines={1}>
                  {item.title}
                </Text>
              </View>
            ) : null}
          </Tappable>
        ))}
      </ScrollView>

      {/* 指示器:容器结构与点的宽高一律取 carousel-spec(与小程序端同一份档),
          本文件只留配色与圆角两个端内落点(圆角归守门 77、配色归 tokens 派生链)。 */}
      <View style={carouselIndicatorWrapStyle(toUnit)}>
        {slides.map((_, index) => (
          <View
            key={index}
            style={[
              carouselDotStyle(toUnit, index === activeIndex),
              { backgroundColor: index === activeIndex ? tokens.surface.light : tokens.gray[600] },
            ]}
            className="rounded-md"
          />
        ))}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
