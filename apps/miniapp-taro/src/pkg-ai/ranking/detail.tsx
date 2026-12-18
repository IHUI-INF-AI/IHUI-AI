// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 端内独立实现:本路由是 AI 工具详情,与学员积分详情类共享屏业务对象不同,不参与镜像对账
import { useI18n, type TtFn } from '@/i18n'
import { logger } from '@/utils/logger'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro, { useRouter, useDidShow } from '@tarojs/taro'
import { useRef, useState, useCallback, useMemo } from 'react'
import * as api from '@/api'
import { DrawerComponent } from '@/components'
import ThemeRoot from '@/components/ThemeRoot'
import EmptyState from '@/components/EmptyState'
import { ScreenSkeleton } from '@/components/ScreenStates.taro'
import ScrollEdgeFades from '@/components/ScrollEdgeFades'
import { useAppTheme } from '@/lib/theme'
import { COLORS } from '@/constants/style'
import './detail.css'
import { onToast } from '@/host/on-toast'

/** 排行榜详情数据(字段从列表项中筛选,后端无单条详情接口时走列表 find) */
interface RankingDetail {
  id?: string | number
  logo?: string
  name?: string
  intro?: string
  attention?: string
  category?: string
  price?: string
  status?: number | string
  subCategory?: string
  productForm?: string
  org?: string
  url?: string
  imgs?: string
  icon?: string
  content?: string
}

/** 排行榜原始列表项(后端字段命名不统一,pick 函数兼容多命名) */
interface RankingRawItem {
  id?: string | number
  [key: string]: unknown
}

interface RankingListResponse {
  items?: RankingRawItem[]
  total?: number
}

/** 取字段值,兼容后端返回的多种命名 */
const pick = (obj: Record<string, unknown>, keys: string[]): string => {
  for (const k of keys) {
    const v = obj[k]
    if (v !== undefined && v !== null && v !== '') return String(v)
  }
  return ''
}

/** 状态码映射:2→已发布 / 4→测试中 / 6→已下线 / 其他→未知 */
const STATUS_MAP = (tt: TtFn): Record<string, { key: string; fallback: string }> => ({
  '2': { key: 'developer.index.published', fallback: tt('developer.index.published', '已发布') },
  '4': { key: 'rankingDetail.d1', fallback: tt('rankingDetail.d1', '测试中') },
  '6': { key: 'rankingDetail.d2', fallback: tt('rankingDetail.d2', '已下线') },
})

/** 抽屉模式:menu=历史菜单 / fenlei=分类 */
type DrawerMode = 'menu' | 'fenlei'

export default function RankingDetailPage() {
  const { t } = useI18n()
  /** i18n 兜底:key 未命中时返回 fallback */
  const tt = useCallback((k: string, fb: string) => (t(k) === k ? fb : t(k)), [t])

  const router = useRouter()
  const [data, setData] = useState<RankingDetail>({})
  const [loading, setLoading] = useState(true)
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('menu')
  const [relatedList, setRelatedList] = useState<RankingRawItem[]>([])
  // 抽屉列表边缘淡出(2026-11-10 多端一致规格,与 Web ScrollEdgeFades 同族):
  // 该 ScrollView 本端直接掌控 ⇒ onScroll 节流(≥150ms)并入 depKey,手指滑动即时重测显隐。
  const { resolved } = useAppTheme()
  const [drawerScrollTick, setDrawerScrollTick] = useState(0)
  const drawerScrollTsRef = useRef(0)
  const bumpDrawerScroll = () => {
    const now = Date.now()
    if (now - drawerScrollTsRef.current < 150) return
    drawerScrollTsRef.current = now
    setDrawerScrollTick((v) => v + 1)
  }

  const load = useCallback(async () => {
    const id = router.params.id
    if (!id) {
      setLoading(false)
      return
    }
    try {
      // 数据源 = AI World 工具库详情(原 /ranking/detail 与 /ranking 兜底都不是工具库,前者未注册)
      let raw: Record<string, unknown> = {}
      try {
        const res = (await api.get(`/ai-world/items/${id}`)) as Record<string, unknown> | undefined
        if (res && typeof res === 'object' && Object.keys(res).length > 0) raw = res
      } catch {
        // 详情取不到,降级到列表 find
      }
      const fetchRelated = async () => {
        try {
          const res = (await api.get('/ai-world/tools', {
            limit: 100,
            order: 'hot',
          })) as RankingListResponse | undefined
          setRelatedList(
            (res?.items || []).filter((it) => String(it.id) !== String(id)).slice(0, 20),
          )
        } catch {
          // ignore
        }
      }
      if (Object.keys(raw).length === 0) {
        const res = (await api.get('/ai-world/tools', {
          limit: 100,
          order: 'hot',
        })) as RankingListResponse | undefined
        const list = res?.items || []
        const item = list.find((it) => String(it.id) === String(id))
        raw = (item || {}) as Record<string, unknown>
        setRelatedList(list.filter((it) => String(it.id) !== String(id)).slice(0, 20))
      } else {
        await fetchRelated()
      }
      const statusVal = raw.status ?? raw.state
      setData({
        id: raw.id as string | number,
        logo: pick(raw, ['logo', 'avatar', 'icon', 'coverImage', 'field1']),
        name: pick(raw, ['name', 'title']),
        intro: pick(raw, ['intro', 'desc', 'description', 'summary']),
        attention: pick(raw, ['attention', 'viewCount', 'collectCount']),
        category: pick(raw, ['category', 'cate']) || tt('ranking.generalHelper', '通用助手'),
        price: pick(raw, ['price']) || tt('common.free', '免费'),
        status: statusVal as number | string | undefined,
        subCategory: pick(raw, ['subCategory', 'sub_category', 'subcategory']),
        productForm: pick(raw, ['productForm', 'product_form', 'form']),
        org: pick(raw, ['organization', 'org', 'company', 'orgName']),
        url: pick(raw, ['officialWebsite', 'url', 'website', 'officialUrl', 'link']),
        imgs: pick(raw, ['imgs', 'images', 'img', 'cover']),
        icon: pick(raw, ['icon', 'field1']),
        content: pick(raw, ['context', 'content', 'detail', 'details', 'body']),
      })
    } catch (e) {
      logger.error('ranking/detail', tt('ranking.detail.loadFailed', '加载失败'), e)
      onToast(tt('ranking.detail.loadFailed', '获取详情失败'), { kind: 'error' })
    } finally {
      setLoading(false)
    }
  }, [router.params.id, tt])

  useDidShow(load)

  /** 复制官方网址到剪贴板 */
  const onCopyUrl = useCallback(
    (url: string) => {
      if (!url) return
      Taro.setClipboardData({
        data: url,
        success: () => onToast(tt('success.copied', '已复制'), { kind: 'success' }),
      })
    },
    [tt],
  )

  const openDrawer = useCallback((mode: DrawerMode) => {
    setDrawerMode(mode)
    setDrawerVisible(true)
  }, [])

  const closeDrawer = useCallback(() => setDrawerVisible(false), [])

  /** 状态文本(2→已发布 / 4→测试中 / 6→已下线 / 其他→未知) */
  const statusText = useMemo(() => {
    const code = String(data.status ?? '')
    const cfg = STATUS_MAP(tt)[code]
    if (cfg) return tt(cfg.key, cfg.fallback)
    return tt('ranking.statusUnknown', '未知')
  }, [data.status, tt])

  /** imgs 逗号分隔取第一张,无则取 icon */
  const firstImg = data.imgs ? data.imgs.split(',')[0] : data.icon || ''

  /** 导航栏标题:detailData.title/name/"详情页" */
  const navTitle = data.name || tt('ranking.detailTitle', '详情页')

  if (loading) {
    return (
      <ThemeRoot>
        <View className="detail-page">
          <View className="detail-nav">
            <Text className="detail-nav-title">{tt('ranking.detailTitle', '详情页')}</Text>
          </View>
          <ScreenSkeleton variant="card" count={3} />
        </View>
      </ThemeRoot>
    )
  }

  return (
    <View className="detail-page">
      {/* 导航栏(对齐原项目:title=detailData.title/name/"详情页", showMenu=true, showFenLei=true) */}
      <View className="detail-nav">
        <Text className="detail-nav-title">{navTitle}</Text>
        <View className="detail-nav-actions">
          <View
            className="detail-nav-btn"
            onClick={() => openDrawer('fenlei')}
            hoverClass="opacity-60"
          >
            <Text>{tt('ranking.fenlei', '分类')}</Text>
          </View>
          <View
            className="detail-nav-btn"
            onClick={() => openDrawer('menu')}
            hoverClass="opacity-60"
          >
            <Text>{tt('ranking.menu', '菜单')}</Text>
          </View>
        </View>
      </View>

      <ScrollView scrollY className="detail-body">
        {/* 本端形态(端内独立实现,不参与镜像对账):单张白卡(radius24/padding28/gap24)承载 row1 + 指标行 + 详情盒 */}
        <View className="detail-card">
          {/* row-1:Logo + 标题 + 简介(排名/机构/关注度) */}
          <View className="head-card">
            {data.logo ? (
              <Image className="logo" src={data.logo} mode="aspectFill" />
            ) : (
              <View className="logo logo-fallback">
                <Text className="logo-text">{(data.name || '-').slice(0, 1)}</Text>
              </View>
            )}
            <View className="head-info">
              <Text className="title">{data.name || '-'}</Text>
              {data.intro ? <Text className="desc">{data.intro}</Text> : null}
              <View className="head-meta">
                {data.org ? (
                  <Text className="head-meta-item">
                    {tt('ranking.detail.org', '所属机构')}: {data.org}
                  </Text>
                ) : null}
                {data.attention ? (
                  <Text className="head-meta-item">
                    {tt('ranking.detail.attention', '关注度')}: {data.attention}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* row-2:4 列等宽指标(关注度/类别/价格/状态),样式对齐 RN metric(muted 底圆角盒) */}
          <View className="info-row">
            <View className="info-cell">
              <Text className="info-label">{tt('ranking.detail.attention', '关注度')}</Text>
              <Text className="info-value">{data.attention || '-'}</Text>
            </View>
            <View className="info-cell">
              <Text className="info-label">{tt('ranking.detail.category', '类别')}</Text>
              <Text className="info-value">{data.category || '-'}</Text>
            </View>
            <View className="info-cell">
              <Text className="info-label">{tt('ranking.detail.price', '价格')}</Text>
              <Text className="info-value">{data.price || '-'}</Text>
            </View>
            <View className="info-cell">
              <Text className="info-label">{tt('ranking.detail.status', '状态')}</Text>
              <Text className="info-value">{statusText}</Text>
            </View>
          </View>

          {/* row-common:细分类别/产品形式/所属机构(contextBox 形态:muted 底圆角盒) */}
          <View className="field-card">
            <View className="field-item">
              <Text className="field-label">{tt('ranking.detail.subCategory', '细分类别')}</Text>
              <Text className="field-value">{data.subCategory || '-'}</Text>
            </View>
            <View className="field-item">
              <Text className="field-label">{tt('ranking.detail.productForm', '产品形式')}</Text>
              <Text className="field-value">{data.productForm || '-'}</Text>
            </View>
            <View className="field-item">
              <Text className="field-label">{tt('ranking.detail.org', '所属机构')}</Text>
              <Text className="field-value">{data.org || '-'}</Text>
            </View>
          </View>

          {/* 官方网址(点击复制 + "点击复制"提示) */}
          {data.url ? (
            <View
              className="field-card"
              onClick={() => onCopyUrl(data.url!)}
              hoverClass="opacity-60"
            >
              <View className="field-item">
                <Text className="field-label">{tt('ranking.detail.url', '官方网址')}</Text>
                <Text className="field-value link-value">{data.url}</Text>
              </View>
              <Text className="copy-hint">{tt('ranking.detail.copyHint', '点击复制')}</Text>
            </View>
          ) : null}

          {/* 详细介绍文本:context(RN contextBox 形态) */}
          {data.content ? (
            <View className="content-card">
              <Text className="content-title">{tt('ranking.detail.contentTitle', '详细介绍')}</Text>
              <Text className="content-text">{data.content}</Text>
            </View>
          ) : null}
        </View>

        {/* 图片展示:imgs 逗号分隔取第1张 或 icon(白卡之外独立展示) */}
        {firstImg ? (
          <View className="img-card">
            <Image className="cover" src={firstImg} mode="widthFix" />
          </View>
        ) : null}

        <View className="detail-bottom-spacer" />
      </ScrollView>

      {/* 侧边栏抽屉(showMenu/showFenLei 触发,对齐原项目 DrawerComponent) */}
      <DrawerComponent visible={drawerVisible} onClose={closeDrawer}>
        <View className="drawer-content">
          <Text className="drawer-title">
            {drawerMode === 'fenlei' ? tt('ranking.fenlei', '分类') : tt('ranking.menu', '菜单')}
          </Text>
          {relatedList.length ? (
            <>
              <ScrollView scrollY className="drawer-list" onScroll={bumpDrawerScroll}>
                {relatedList.map((it) => {
                  const raw = it as Record<string, unknown>
                  const name = pick(raw, ['name', 'title'])
                  return (
                    <ThemeRoot key={String(it.id)}>
                      <View
                        className="drawer-item"
                        onClick={() => {
                          const itemId = it.id
                          if (itemId === undefined) return
                          closeDrawer()
                          Taro.redirectTo({ url: `/pkg-ai/ranking/detail?id=${itemId}` })
                        }}
                        hoverClass="opacity-60"
                      >
                        <Text className="drawer-item-text">{name || '-'}</Text>
                      </View>
                    </ThemeRoot>
                  )
                })}
              </ScrollView>
              {/* 列表滚动视口上/下边缘淡出(多端一致规格 24px 纯渐变,仅溢出方向显示,
                pointer-events 穿透;色 = 抽屉面板 bg-card 的 JS 同源值 bgSecondary) */}
              <ScrollEdgeFades
                scrollSelector=".drawer-list"
                depKey={`${relatedList.length}:${drawerScrollTick}`}
                bgColorHsl={COLORS.bgSecondary[resolved]}
              />
            </>
          ) : (
            <EmptyState
              text={tt('ranking.empty', '暂无数据')}
              aiPrompt="排行榜详情还没有数据，帮我看看怎么上榜或者提升排名"
            />
          )}
        </View>
      </DrawerComponent>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
