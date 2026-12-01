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
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { tokens } from '../theme/active-tokens'
import { useAutoPlay } from '@ihui/shared'
import {
  carouselDefaultHeightPx,
  carouselIndicatorWrapStyle,
  carouselDotStyle,
} from '@ihui/shared/ui/carousel-spec'

import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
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
  /** 样式变体(与小程序端同名同义):'default' 通用 / 'course' 叠加课程标题与价格 /
   *  'agent' 智能体推荐卡(左图右文,不再把方版头像拉满整条横幅裁成一张局部特写) */
  variant?: 'default' | 'course' | 'agent'
  /** course 变体叠加数据(与小程序端同名同义,与 banner 同长) */
  courseMeta?: ReadonlyArray<CourseMetaItem>
  /** 单张 slide 宽度(分页步长)。缺省用应用框架实际宽;
   *  容器有左右边距时必须传容器实际宽,否则 slide 比可视区宽、左右被裁切。 */
  itemWidth?: number
  autoplayInterval?: number
  /** 是否自动轮播;false 时停在当前页(与小程序端同名 prop 同义,默认 true) */
  autoplay?: boolean
  onItemPress?: (item: CarouselSlide, index: number) => void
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

/** RN Image source:本地资源在 Metro web 下是 { uri } 资产对象(TS 标注 number,运行时按对象)、
 *  原生下是 require number,两者原样透传;远端 URL 包一层 { uri }。
 *  导出供本端其他 <Image> 渲染远端/本地混合图源处复用(如 CourseCarousel swiper)。 */
export function toImageSource(img: CarouselSlideImg): number | { uri: string } {
  if (typeof img === 'number') return img
  if (typeof img === 'string') return { uri: img }
  return img as unknown as { uri: string }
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
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: rnSpacing.md,
    paddingBottom: rnSpacing.md,
    backgroundColor: tokens.surface.muted,
  },
  courseTitle: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  coursePrice: {
    fontSize: rnType.label.size,
    color: tokens.brand.cta,
  },
  /** agent 变体:方版智能体头像当缩略图用,右侧放名字与「开始对话」;
   *  原实现直接把头像 cover 拉满整条 16:7 横幅,真机上只剩书本图标中间一条。 */
  agentSlide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.lg,
    paddingHorizontal: rnSpacing.lg,
    backgroundColor: tokens.surface.muted,
  },
  agentAvatarWrap: {
    width: 104,
    height: 104,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: tokens.surface.card,
  },
  agentAvatar: { width: '100%', height: '100%' },
  agentCopy: { flex: 1, justifyContent: 'center' },
  agentKicker: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    marginBottom: rnSpacing['2xs'],
  },
  agentTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  },
  agentCta: {
    marginTop: rnSpacing.sm,
    fontSize: rnType.label.size,
    color: tokens.brand.cta,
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

  const slides = useMemo(
    () => (banner ?? []).filter((item) => !failedSources.has(slideKey(item.img))),
    [banner, failedSources],
  )

  const { current, setCurrent } = useAutoPlay(
    slides.length,
    autoplayInterval,
    autoplay && slides.length > 1,
  )
  const scrollRef = useRef<ScrollView>(null)
  // slide 步长:调用方传了 itemWidth(容器实际宽)用它,否则退回应用框架实际宽
  const appFrameWidth = useAppFrameWidth()
  const slideWidth = itemWidth ?? appFrameWidth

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
    // 守门 128:此占位文案(text-xs=12)在小程序侧**没有对照元素** —— 小程序空列表 return null。
    // 它当前与小程序叠加层的 p-3/text-xs 数值巧合相消,不是两端同值;别把这一行读成已收口档
    // (映射与裁决依据见 @ihui/shared/ui/carousel-spec 头注,O81)。
    return (
      // 空态盒与下方主容器共用同一档(hero),否则两端比出来的圆角集合会凭空多出一档。
      // 它是主容器在"无数据"那一帧的同一屏槽位形态,不是另一种元素。
      <View
        className="w-full items-center justify-center rounded-2xl"
        style={{ height, backgroundColor: tokens.surface.muted }}
      >
        <Text className="text-xs" style={{ color: tokens.text.medium }}>
          {tStatic('uiText.noCarousel')}
        </Text>
      </View>
    )
  }

  return (
    // 圆角改在**组件根容器**这一层声明,与小程序端同名组件同层同档(hero → 2xl)。
    // 此前 RN 端的圆角落在各屏的外层 wrapper 上,于是:同名组件在两端声明在不同层 →
    // 跨端对账门读到的两个集合恒等而屏幕上并不等;而没包 wrapper 的那一屏干脆是方角。
    // 端内各屏的 wrapper 不再需要补圆角(边距仍归各屏)。
    <View className="w-full overflow-hidden rounded-2xl" style={{ height }}>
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
          <TouchableOpacity
            key={index}
            activeOpacity={0.9}
            onPress={() => onItemPress?.(item, index)}
            style={{ width: slideWidth, height }}
          >
            {variant === 'agent' ? (
              <View style={[styles.agentSlide, { width: slideWidth, height }]}>
                <View style={styles.agentAvatarWrap}>
                  <Image
                    source={toImageSource(item.img)}
                    onError={() => markSourceFailed(slideKey(item.img))}
                    style={styles.agentAvatar}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.agentCopy}>
                  <Text style={styles.agentKicker}>{tStatic('community.banners')}</Text>
                  <Text style={styles.agentTitle} numberOfLines={2}>
                    {item.title ?? ''}
                  </Text>
                  <Text style={styles.agentCta}>{tStatic('aiAssistant.startChat')} ›</Text>
                </View>
              </View>
            ) : (
              <Image
                source={toImageSource(item.img)}
                onError={() => markSourceFailed(slideKey(item.img))}
                style={{
                  width: slideWidth,
                  height,
                  // 2026-11-30 真机:试过 contain,方版运营图会在 16:7 槽位里缩成一张小卡,
                  // 两侧留出整块空底,比裁切更难看。轮播是满幅主视觉,恢复 cover;
                  // 裁切问题由运营侧按 16:7 出图解决,端上不再牺牲首屏气势。
                  resizeMode: 'cover',
                }}
              />
            )}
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
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* 指示器:容器结构与点的宽高一律取 carousel-spec(与小程序端同一份档),
          本文件只留配色与圆角两个端内落点(圆角归守门 77、配色归 tokens 派生链)。 */}
      <View style={carouselIndicatorWrapStyle(toUnit)}>
        {slides.map((_, index) => (
          <View
            key={index}
            style={carouselDotStyle(toUnit, index === activeIndex)}
            className={index === activeIndex ? 'bg-white rounded-md' : 'bg-white/50 rounded-md'}
          />
        ))}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
