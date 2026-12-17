// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { View, ScrollView, Image, Text } from '@tarojs/components'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { cn, rnRadiusFor, TARO_RPX_PER_PX } from '@ihui/design-tokens'
import {
  carouselDefaultHeightPx,
  carouselIndicatorWrapStyle,
  carouselDotStyle,
} from '@ihui/shared/ui/carousel-spec'
import { COMMUNITY_BANNER_FALLBACK_TONES } from '@ihui/shared/ui/community-banner-spec'
import { useAutoPlay } from '@ihui/shared'
import type { CarouselItem } from '@ihui/types'
import { rpx } from '@/utils/rpx'

/// 指示点几何/默认高度不在本文件取数 —— 唯一源是 @ihui/shared/ui/carousel-spec(与 RN 端同档);
/// 本文件只做 rpx 换算 + 挂 Taro 原语。数字类名(bottom-2/gap-1_5/h-1_5/w-1_5/w-4;小数档写成 CSS 侧的 _d 形态是刻意的 —— 注释里的类名同样进 @source 候选集,会生成永远挂不上的死规则并顶红守门 C8 fractional,勿改回)已撤,
/// 否则端内既定档就是第二份真相(守门 128 立项量出的 174 处差异档即此型)。
const toUnit = (px: number) => rpx(px * TARO_RPX_PER_PX)

// 共享类型 CarouselItem + 共享 hook useAutoPlay 已下沉到 packages,
// 消除 mobile-rn / miniapp-taro 两端类型与自动播放逻辑重复。
export type { CarouselItem }

/** 课程轮播叠加元数据(course variant 专用,与 items 同长,按索引覆盖在轮播图上) */
export interface CourseMetaItem {
  title?: string
  price?: number
  isFree?: boolean
  tag?: string
}

export interface CarouselProps {
  items?: CarouselItem[]
  /** 单张 slide 宽度(分页步长)(与 RN 端 itemWidth 同名同义);本端当前渲染整屏 slide,此项预留待接分页 */
  itemWidth?: number
  autoplay?: boolean
  interval?: number
  height?: number | string
  onItemClick?: (item: CarouselItem, index: number) => void
  className?: string
  /** 样式变体:'default'(通用,默认)/ 'course'(课程专用,叠加标题+价格)/ 'banner'(社区运营位,底部左对齐文案) */
  variant?: 'default' | 'course' | 'banner'
  /** course variant 专用:与 items 同长的元数据数组,覆盖在轮播图上 */
  courseMeta?: CourseMetaItem[]
  /** 单张远端图的「存活判据」宽限(毫秒)。到点仍未 onLoad 的 slide 视为取不到图并摘除,
   *  与 RN 端同名 prop 同义,缺省 6000。 */
  loadTimeoutMs?: number
  /** 传入的 items 非空、但所有 slide 都取不到图(被摘光)时回调一次,
   *  与 RN 端同名 prop 同义;调用方据此切到本地兜底素材。 */
  onAllSlidesFailed?: () => void
}

/** 失败图源集合的初始值:模块级常量,避免每次 render 造一个新 Set 打穿 useMemo 依赖。 */
const NO_FAILED_SOURCES: ReadonlySet<string> = new Set<string>()

/** 只有远端 http(s) 图源参与超时判死;本地资源不会被计时器误杀。 */
function isRemoteImage(img?: string): boolean {
  return typeof img === 'string' && /^https?:\/\//i.test(img)
}

/**
 * Carousel 通用轮播 / 课程专用轮播
 *
 * 两种 variant:
 * - 'default'(默认,兼容旧调用):通用图片轮播
 * - 'course'(课程专用):在轮播图上叠加底部渐变蒙层 + 课程标题 + 价格/免费标签
 *   注意:渐变蒙层使用 `bg-gradient-to-t from-black/60 to-transparent`(Tailwind 背景渐变),
 *   非 mask-image,符合 AGENTS.md §4 禁止渐变遮罩约束。
 */
export default function Carousel({
  items = [],
  itemWidth,
  autoplay = true,
  interval = 3000,
  height = carouselDefaultHeightPx(),
  onItemClick,
  className = '',
  variant = 'default',
  courseMeta = [],
  loadTimeoutMs = 6000,
  onAllSlidesFailed,
}: CarouselProps) {
  const tt = useTt()
  /**
   * 图源加载失败的项**整项不渲染**(内容级降级),与 RN 端 `apps/mobile-rn/src/components/
   * Carousel.tsx` 同一处置 —— 两端同名组件的失败语义必须同形(守门 128 的立项理由)。
   *
   * 成因:轮播图来自后端字段(carousels.imageUrl / lessons.coverImage / agents.avatar),
   * 行内存的是 picsum.photos 这类境外随机图服务,国内移动网络可达性不稳 → 取不到图。
   * 小程序 <Image> 失败时不留任何占位,营销位就是空一块;摘掉该项才是这里要的结果。
   * 键取 uri 而非下标:换一批数据后同一 uri 仍应继续被摘除,下标会错位。
   * 注意:img 本就是空串的项**不进这一格** —— 它走下方既有的「无图兜底文案卡」,
   * 那是有意设计的文字形态(pkg-ai/ai/agent.tsx 三张营销卡就靠它),不是失败态。
   * 2026-11-27 增补:社区 `variant='banner'` 是例外 —— 图源失败仍保留该项(hasImg
   * 转 false),走品牌渐变 + 标题/副标题兜底,不能让营销位从页面上消失。
   */
  const [failedSources, setFailedSources] = useState<ReadonlySet<string>>(NO_FAILED_SOURCES)
  const markSourceFailed = useCallback((uri: string) => {
    setFailedSources((prev) => (prev.has(uri) ? prev : new Set<string>(prev).add(uri)))
  }, [])

  /** 已经真正加载完成的图源;与 RN 端同口径,只有远端图源参与超时判死。 */
  const [loadedSources, setLoadedSources] = useState<ReadonlySet<string>>(NO_FAILED_SOURCES)
  const markSourceLoaded = useCallback((uri: string) => {
    setLoadedSources((prev) => (prev.has(uri) ? prev : new Set<string>(prev).add(uri)))
  }, [])

  const slides = useMemo(
    () =>
      items
        .map((item, sourceIndex) => ({ item, sourceIndex }))
        .filter(({ item }) =>
          // banner 是社区营销位:图源失败时不能整项摘掉,否则国内网络下 picsum
          // 全灭会只剩一格无字灰块。这里保留该项,由 hasImg=false 走品牌渐变 + 文案兜底;
          // 其余变体继续沿用「失败即摘项」的既有语义。
          variant === 'banner' ? true : !item.img || !failedSources.has(item.img),
        ),
    [items, failedSources, variant],
  )

  /** 超时兜底:到点仍未 onLoad 的远端 slide 按「取不到图」摘除,与 RN 端同一处置。 */
  useEffect(() => {
    const pending = slides.filter(({ item }) => {
      if (!isRemoteImage(item.img)) return false
      return !loadedSources.has(item.img) && !failedSources.has(item.img)
    })
    if (pending.length === 0) return
    const timer = setTimeout(() => {
      setFailedSources((prev) => {
        const next = new Set(prev)
        for (const { item } of pending) next.add(item.img)
        return next
      })
    }, loadTimeoutMs)
    return () => clearTimeout(timer)
  }, [slides, loadedSources, failedSources, loadTimeoutMs])

  /** items 有货但一张都没站住 → 通知调用方换本地兜底素材(调用方负责只切一次)。 */
  const hasItems = items.length > 0
  useEffect(() => {
    if (hasItems && slides.length === 0) onAllSlidesFailed?.()
  }, [hasItems, slides.length, onAllSlidesFailed])

  const { current, setCurrent } = useAutoPlay(slides.length, interval, autoplay)
  const total = slides.length

  const goTo = useCallback(
    (idx: number) => {
      if (total === 0) return
      setCurrent(((idx % total) + total) % total)
    },
    [total, setCurrent],
  )

  const heightStyle = typeof height === 'number' ? `${height}px` : height

  if (total === 0) {
    /**
     * 全部图源失败(或本来就没有项)时,**留一格同高的静默兜底**,而不是 return null。
     *
     * 旧写法 return null ⇒ 移动网络下 picsum 这类境外图源整批取不到时,营销位从
     * `height` 高直接塌成 0,下方内容整屏上跳(实拍"图片暂时没到"被读成"页面坏了"的
     * 另一半成因)。RN 端同一格 `apps/mobile-rn/src/components/Carousel.tsx` 走的正是
     * "同高 + muted 底 + 无图形"这条路,两端同名组件的失败语义必须同形(守门 128 立项理由)。
     *
     * 三条形态约束:① 高度取同一档 `height`(不是新数字,来源仍是 carousel-spec);
     * ② 底色 `bg-muted` + 圆角 `rounded-2xl`(hero 档,与本文件主容器同层同档,归守门 77);
     * ③ **不放任何图标/文案** —— 告警图形(三角、叉)在这里是错误语义,而这一格的语义是
     * "图暂时没到",不是"出错了"(AGENTS §4 图标与禁用分割线/告警回潮同条)。
     * 调用方传进来的 `className`(外边距等)一并保留,否则塌的不只是盒子还有槽位。
     */
    return (
      <View
        className={cn('w-full overflow-hidden bg-muted', 'rounded-2xl', className)}
        style={{ height: heightStyle }}
      />
    )
  }

  // 有项因图失败被摘掉后,current 可能暂时越界(自动播放的下一跳会自己取模收敛),
  // 这里只把这一帧的落点夹回首项,不做任何位移补偿。与 RN 端同一处理。
  const activeIndex = current < total ? current : 0

  return (
    // 容器圆角取角色档 hero(特大容器:首页主视觉 / 活动横幅),档值一律走档位表、
    // 角色→档的对应走角色表,本行是小程序端**唯一**一处轮播容器圆角落点。banner 变体
    // 与默认变体同档 2xl(16),与 RN `rounded-2xl`、共享 BannerCarousel `rnRadius.lg` 对齐。
    // 立因:此前小程序端把圆角声明在组件根、RN 端声明在各屏的外层 wrapper —— 同一元素两处在
    // 不同层取值,跨端对账门只配组件文件因而配不到真值,用户实拍的"两端不一样"长期无人看守。
    // 调用点不得再各写一档,那等于把本行的单点声明绕开。
    <View
      className={cn('relative w-full overflow-hidden bg-muted', 'rounded-2xl', className)}
      style={{ height: heightStyle }}
    >
      <ScrollView
        scrollX
        scrollWithAnimation
        scrollIntoView={`carousel-item-${activeIndex}`}
        className="h-full"
        style={{ height: heightStyle }}
      >
        {/* itemWidth 提供时按固定分页步长排版(与 RN 端 itemWidth 同义);未提供时仍按整屏等分 */}
        <View
          style={{
            display: 'flex',
            width: itemWidth ? toUnit(itemWidth * total) : `${total * 100}%`,
          }}
        >
          {slides.map(({ item, sourceIndex }, index) => {
            // courseMeta / onItemClick 的入参下标语义 = 调用方传进来的那个数组的下标,
            // 所以一律用 sourceIndex —— 前面某项因图失败被摘掉后,叠加层与点击回调
            // 不得跟着错位(courseMeta 与 items 同长是按原下标对齐的)。
            const meta = variant === 'course' ? courseMeta[sourceIndex] : undefined
            // 修复 (2026-08-12 v2 + 2026-09-03 亮色化):img 为空 → 渐变 banner fallback。
            //   H5 实测 inline backgroundImage 会被 Taro 样式序列化丢弃，导致首屏只剩浅灰。
            //   方案:① className 绑定 carousel-fallback-0/1/2（由 app.css 全局写死亮色 token
            //        linear-gradient，与 web 端 bg-muted/bg-card 亮色兜底同族，两端一致）；
            //        ② 不再内联深色科技风 solid/gradient（曾致微信端深色残留，2026-09-03 已删，
            //        与 app.css .carousel-fallback-* 亮色定义保持一致）。
            const hasImg = !!item.img && !failedSources.has(item.img)
            // 2026-12-17 页面治理：无跳转地址的 banner 不应显示可点击态，也不触发误导性的点击提示。
            // 仅当调用方传入 onItemClick 且该项未显式标记 clickable:false 时才可点击。
            const clickable = !!onItemClick && item.clickable !== false
            const FALLBACK_COUNT = 3
            const fbIndex = index % FALLBACK_COUNT
            const fallbackTone =
              variant === 'banner'
                ? COMMUNITY_BANNER_FALLBACK_TONES[fbIndex % COMMUNITY_BANNER_FALLBACK_TONES.length]
                : undefined
            return (
              <View
                key={index}
                id={`carousel-item-${index}`}
                className={
                  hasImg
                    ? 'relative'
                    : `relative carousel-fallback carousel-fallback-$(fbIndex)${
                        variant === 'banner' ? ' community-banner-fallback' : ''
                      }`.replace('$(fbIndex)', String(fbIndex))
                }
                style={{
                  width: itemWidth ? toUnit(itemWidth) : `${100 / total}%`,
                  // 修复:H5 ScrollView 内 h-full (100%) 继承高度不稳定,导致渐变背景 h=0。
                  // 显式设置高度,保证 banner 的渐变/纯色完整铺满可见区域。
                  // 2026-11-27:社区 banner 用深色三档打底(`community-banner-fallback`
                  // + `carousel-fallback-0/1/2`),图片未解码/未命中时先显示品牌深色,
                  // 解码完成再由 <Image> 覆盖;这里给同色 inline 兜底,避免 H5 样式序列化
                  // 丢失时闪一帧灰底。
                  height: heightStyle,
                  flex: '0 0 auto',
                  backgroundColor: fallbackTone,
                }}
                onClick={clickable ? () => onItemClick?.(item, sourceIndex) : undefined}
                hoverClass={clickable ? 'opacity-60' : 'none'}
              >
                {hasImg ? (
                  <Image
                    src={item.img}
                    mode="aspectFill"
                    className="h-full w-full"
                    onLoad={() => markSourceLoaded(item.img)}
                    onError={() => markSourceFailed(item.img)}
                  />
                ) : null}
                {!hasImg && variant === 'banner' ? (
                  <View
                    style={{
                      position: 'absolute',
                      right: '-22px',
                      top: '-26px',
                      width: '88px',
                      height: '88px',
                      borderRadius: rnRadiusFor.hero,
                      borderWidth: '2rpx',
                      borderStyle: 'solid',
                      borderColor: 'var(--color-stroke-inverse)',
                      boxSizing: 'border-box',
                    }}
                  />
                ) : null}
                {!hasImg && variant === 'banner' ? (
                  <View
                    style={{
                      position: 'absolute',
                      right: '30px',
                      top: '26px',
                      width: '46px',
                      height: '46px',
                      borderRadius: rnRadiusFor.panel,
                      borderWidth: '2rpx',
                      borderStyle: 'solid',
                      borderColor: 'var(--color-stroke-inverse)',
                      boxSizing: 'border-box',
                    }}
                  />
                ) : null}
                {variant === 'banner' && (item.title || item.subtitle) ? (
                  // 社区 banner 与 web / RN 同形:文案压在底部左侧,不走默认变体的居中兜底。
                  // 图存在时同样叠这一层 —— 否则小程序有图 banner 会连标题一起消失。
                  <View
                    className={cn(
                      'absolute bottom-none left-none right-none px-md pb-sm pt-sm',
                      hasImg &&
                        'bg-gradient-to-t from-[var(--color-black-60)] via-[var(--color-black-20)] to-transparent',
                    )}
                  >
                    {item.title ? (
                      <Text className="block text-body font-semibold line-clamp-1 text-[var(--color-white-98)]">
                        {item.title}
                      </Text>
                    ) : null}
                    {item.subtitle ? (
                      <Text className="mt-xs block text-caption line-clamp-1 text-[var(--color-white-80)]">
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {!hasImg && variant !== 'banner' && (item.title || item.subtitle) ? (
                  // 守门 128:整块「无图兜底文案」(p-4/text-heading/mb-2/text-body 折出 16/20/8/14)是
                  // 小程序端独有渲染 —— RN 同名文件不渲染逐项兜底,无同一元素可对照。
                  // 数字刻意留在类名里可见、不入 spec、不改走函数(裁决与禁假绿依据见
                  // @ihui/shared/ui/carousel-spec 头注;收口前置 = RN 移植该渲染或台账拆对声明)。
                  <View className="absolute inset-none flex flex-col items-center justify-center p-lg">
                    {/* 亮色 fallback(2026-09-03):浅色 token 渐变底 → 文字用深色,与 web 端 bg-muted 兜底同族 */}
                    {item.title ? (
                      <Text className="text-heading font-bold text-foreground drop-shadow-[0_2px_4px_var(--color-black-15)] text-center mb-sm">
                        {item.title}
                      </Text>
                    ) : null}
                    {item.subtitle ? (
                      <Text className="text-body text-muted-foreground drop-shadow-[0_1px_3px_var(--color-black-10)] text-center">
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {meta ? (
                  // 守门 128:「course 变体叠加层」(p-3/gap-2/mt-1/px-2/py-[4rpx]/text-body/text-label 折出
                  // 12/8/4/8/2/14/12)同为小程序端独有渲染:variant='course'/courseMeta 只在小程序
                  // 组件入参存在,RN 侧课程卡是另一枚组件(CourseCarousel),不在本配对面上。
                  // 处置同上方兜底块 —— 数字留在类名可见,收口前置见 carousel-spec 头注。
                  <View className="absolute bottom-none left-none right-none bg-gradient-to-t from-[var(--color-black-60)] to-transparent p-md">
                    {meta.title ? (
                      <Text className="block text-body text-[var(--color-white-98)] line-clamp-1">
                        {meta.title}
                      </Text>
                    ) : null}
                    {meta.isFree || meta.price !== undefined || meta.tag ? (
                      <View className="flex items-center gap-sm mt-xs">
                        {meta.isFree ? (
                          <Text className="text-label text-success-foreground bg-success px-sm py-[4rpx] rounded-md">
                            {tt('course.free', '免费')}
                          </Text>
                        ) : meta.price !== undefined ? (
                          <Text className="text-label text-cta-foreground bg-cta px-sm py-[4rpx] rounded-md">
                            ¥{meta.price}
                          </Text>
                        ) : null}
                        {meta.tag ? (
                          <Text className="text-label text-[var(--color-white-80)]">
                            {meta.tag}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            )
          })}
        </View>
      </ScrollView>
      {total > 1 && variant !== 'banner' && (
        <View style={carouselIndicatorWrapStyle(toUnit)}>
          {/* 指示点两态的档与 RN 同一份落点:活跃 16×6 取 md、非活跃 6×6 取 sm(此前两端声明不同档) */}
          {/* 透明命中层承接点击与按压反馈,把可点区扩到 weapp 最小热区;圆点视觉尺寸仍唯一取 carouselDotStyle */}
          {slides.map((_, index) => (
            <View
              key={index}
              onClick={() => goTo(index)}
              hoverClass="opacity-60"
              className="flex items-end justify-center"
              style={{ width: rpx(88), height: rpx(88) }}
            >
              <View
                style={carouselDotStyle(toUnit, activeIndex === index)}
                className={cn(
                  'transition-all',
                  activeIndex === index
                    ? 'rounded-md bg-foreground/80'
                    : 'rounded-md bg-foreground/30',
                )}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
