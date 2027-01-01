// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { asString as readString } from '@ihui/shared/utils/trim-string'
import { makeRefreshHandler } from '../lib/refresh-handler'
import { useTheme } from '../context/ThemeContext'
import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { listLlmModels, type LlmModel } from '@ihui/api-client'
import {
  MODEL_PLAZA_ALL_PROVIDERS,
  modelProviderGroupLabelOf,
  sortModelProviders,
} from '@ihui/types'
import {
  ModelPlazaScreen as SharedModelPlazaScreen,
  type ModelPlazaItem,
  type ModelPlazaModelType,
  type ModelPlazaProvider,
  type ModelPlazaTypeFilter,
} from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 厂商胶囊列表：顺序与 Web 模型市场同一套（国际原厂 → 国内厂商 → 推理加速 →
 * 云平台 → 聚合平台 → 本地，未登记厂商殿后），归属文案取共享分组表，
 * 让手机上也能一眼看出"这个是国内厂商还是国际原厂"。
 */
function buildProviders(models: ModelPlazaItem[]): ModelPlazaProvider[] {
  const map = new Map<string, ModelPlazaProvider>()
  for (const m of models) {
    if (!map.has(m.providerId)) {
      map.set(m.providerId, {
        id: m.providerId,
        name: m.providerId,
        total: 0,
        desc: modelProviderGroupLabelOf(m.providerId),
      })
    }
    map.get(m.providerId)!.total += 1
  }
  const ordered = sortModelProviders(Array.from(map.keys()))
  return ordered.map((id) => map.get(id)!)
}

/**
 * 统一模型目录(Web /models 用的同一份数据)的用途分类 → 本屏三档类型。
 *
 * Web 有 6 个用途分类(对话推理/语音合成/语音识别/图像生成/视频生成/安全审核),
 * 本屏只有「文本 / 图像 / 音视频」三档页签(SegmentedTabs 在手机上撑不下 6 格)。
 * 单一真相源仍是后端的 category 字段,这里只做"用途 → 三档"的展示收敛,不另立一套分类。
 * guard(安全审核)按文本侧模型归档,并在此注明,避免被当成遗漏。
 */
const CATEGORY_TO_TYPE: Record<string, ModelPlazaModelType> = {
  chat: 'text',
  image: 'image',
  tts: 'av',
  asr: 'av',
  video: 'av',
  guard: 'text',
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** 上下文 tag:目录给的是 token 数,按 K/M 取整与 Web 同一读法(128000 → 128K) */
function contextTagFromTokens(n: unknown): string | null {
  const t = num(n)
  if (!t || t <= 0) return null
  if (t >= 1_000_000) return `${Math.round((t / 1_000_000) * 10) / 10}M上下文`
  return `${Math.round(t / 1000)}K上下文`
}

/**
 * 列表整体按「厂商分组 + 组内次序」排(国际原厂 → 国内厂商 → 推理加速 → 云平台 →
 * 聚合平台 → 本地,未登记殿后)。这样默认选中的厂商就是胶囊条最左边那一个,
 * 不会出现"选中态在屏幕外、用户不知道自己在看谁"。
 */
function orderItemsByProviderGroup(items: ModelPlazaItem[]): ModelPlazaItem[] {
  const order = sortModelProviders(Array.from(new Set(items.map((m) => m.providerId))))
  const rank = new Map(order.map((id, i) => [id, i] as const))
  return items
    .map((m, i) => ({ m, i, r: rank.get(m.providerId) ?? Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => (a.r === b.r ? a.i - b.i : a.r - b.r))
    .map((x) => x.m)
}

/**
 * 统一目录行 → 本屏列表项(对齐 Web /models 展示口径)。
 * 价格缺省(null)时不画价格行,与 Web 的"未知不猜"一致。
 */
function mapLlmModel(m: LlmModel): ModelPlazaItem {
  const raw = m as unknown as Record<string, unknown>
  const inp = num(raw.input_price) ?? num(raw.inputPricePerMillion)
  const out = num(raw.output_price) ?? num(raw.outputPricePerMillion)
  const ctx = contextTagFromTokens(raw.context_length)
  return {
    id: m.id,
    providerId: m.provider,
    name: m.name,
    type: CATEGORY_TO_TYPE[m.category ?? 'chat'] ?? 'text',
    inputPrice: inp,
    outputPrice: out,
    desc: readString(raw.bare_model),
    tags: ctx ? [ctx] : [],
    payMode: inp === 0 && out === 0 ? 'free' : '',
  }
}

export default function ModelPlazaScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [models, setModels] = useState<ModelPlazaItem[]>([])
  // 默认「全部厂商」:与 Web /models 首屏同口径(先看全量模型),用户再按需收窄到某一家。
  // 哨兵常量来自 @ihui/types 唯一真源,与共享屏同一个值。
  const [providerId, setProviderId] = useState<string>(MODEL_PLAZA_ALL_PROVIDERS)
  const [typeFilter, setTypeFilter] = useState<ModelPlazaTypeFilter>('all')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  /** 装列表并定住选中厂商(选中项失效时才回落到「分组第一」,不再四段重复赋值) */
  const applyList = useCallback((raw: ModelPlazaItem[]) => {
    const list = orderItemsByProviderGroup(raw)
    setModels(list)
    setProviderId((prev) => {
      // 「全部厂商」是恒定有效的选中项,刷新后不许被打回第一家(否则列表突然缩成一家)
      if (prev === MODEL_PLAZA_ALL_PROVIDERS) return prev
      return prev && list.some((m) => m.providerId === prev) ? prev : (list[0]?.providerId ?? '')
    })
  }, [])

  const load = useCallback(async () => {
    setError('')
    // 唯一数据源：统一模型目录(/api/llm/models，Web /models 同一份)——
    // 平台目录为空或请求失败时显式给出空态/错误态，不再降级到旧 AiModel 表或静态兜底模型。
    try {
      const res = await listLlmModels<{ models: LlmModel[] }>()
      if (!res.success) {
        applyList([])
        setError(res.error || t('modelPlaza.loadFailed'))
        return
      }
      applyList((res.data?.models ?? []).map(mapLlmModel))
    } catch {
      applyList([])
      setError(t('modelPlaza.loadFailed'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [applyList, t])

  useEffect(() => {
    void load()
  }, [load])

  const onRefresh = makeRefreshHandler(setRefreshing, load)

  const providers = buildProviders(models)

  const handleCompare = () =>
    appAlert(t('modelPlaza.compare.title'), t('modelPlaza.compare.message'))
  const handleDetail = (m: ModelPlazaItem) =>
    appAlert(t('modelPlaza.detail.title'), t('modelPlaza.detail.message', { name: m.name }))

  return (
    <View style={styles.shell}>
      <View style={styles.viewport}>
        <SharedModelPlazaScreen
          t={t}
          items={models}
          providers={providers}
          providerId={providerId}
          typeFilter={typeFilter}
          loading={loading}
          refreshing={refreshing}
          error={error}
          onSelectProvider={(id) => {
            setProviderId(id)
            setTypeFilter('all')
          }}
          onSelectType={setTypeFilter}
          onRefresh={onRefresh}
          onPressCompare={handleCompare}
          onPressItem={handleDetail}
          onBack={() => navigation.goBack()}
          colorScheme={resolvedTheme}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: tokens.surface.bg,
  },
  viewport: {
    flex: 1,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
