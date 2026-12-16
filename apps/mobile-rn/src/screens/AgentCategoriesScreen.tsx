// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体分类 —— 对齐 web `/agents/categories` 与 `/agents/categories/[id]`。
 *
 * 端点按 apps/api/src/routes/agents.ts 现读:
 *  - GET /api/categories/list?page=1&pageSize=100&status=1   ⇒ { list, total }
 *        (市场浏览公开面,游客可读)
 *  - GET /api/categories/:categoryId                        ⇒ Category(需登录)
 *  - GET /api/agents/list?categoryId=...&status=published&page=1&pageSize=100
 *        ⇒ { list, total }
 *
 * 分类详情 + 分类下智能体收进一个详情弹层(web 是独立路由,移动端不复制路由层级)。
 * 点智能体跳已注册的 AgentDetail 路由(参数 { id: agentId })。
 */
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { BrandHero } from '@ihui/rn-app'
import { resolveWebAssetUrl } from '../lib/web-asset-url'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { BottomPops } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { CreditCard, Sparkles, Tag } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { Button, badgeBox, cardSurface, AppImage, Loading, Tappable } from '@ihui/ui-native'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface Category {
  categoryId: string
  name: string
  description: string | null
  icon: string | null
  sort: number
  status: string
  isPaid: boolean
  createdAt: string
}

interface Agent {
  agentId: string
  name: string
  description: string | null
  avatar: string | null
  status: string
  price: number
  isFree: boolean
}

export default function AgentCategoriesScreen() {
  const { resolvedTheme } = useTheme()
  const { t, locale } = useI18n()
  const navigation = useNavigation<NavigationProp>()

  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [panel, setPanel] = useState<Category | null>(null)
  const [agents, setAgents] = useState<Agent[]>([])
  const [agentsLoading, setAgentsLoading] = useState(false)
  const [agentsFailed, setAgentsFailed] = useState(false)
  const reqRef = useRef(0)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const res = await fetchApi<{ list?: Category[] }>(
        '/api/categories/list?page=1&pageSize=100&status=1',
      )
      if (!res.success) throw new Error(res.error)
      setCategories(res.data?.list ?? [])
    } catch {
      setCategories([])
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openPanel = async (category: Category) => {
    const req = ++reqRef.current
    setPanel(category)
    setAgents([])
    setAgentsFailed(false)
    setAgentsLoading(true)
    try {
      const [detail, list] = await Promise.all([
        fetchApi<Category>(`/api/categories/${encodeURIComponent(category.categoryId)}`),
        fetchApi<{ list?: Agent[] }>(
          `/api/agents/list?categoryId=${encodeURIComponent(
            category.categoryId,
          )}&status=published&page=1&pageSize=100`,
        ),
      ])
      if (req !== reqRef.current) return
      if (detail.success && detail.data) setPanel(detail.data)
      if (list.success) setAgents(list.data?.list ?? [])
      else setAgentsFailed(true)
    } catch {
      if (req === reqRef.current) setAgentsFailed(true)
    } finally {
      if (req === reqRef.current) setAgentsLoading(false)
    }
  }

  const fmtDate = (iso: string): string => {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return '—'
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d)
  }

  const styles = makeStyles()

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('agentCategories.title')} onBack={() => navigation.goBack()} />
      </NavChrome>

      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('agentCategories.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />

        <Text style={styles.subtitle}>{t('agentCategories.subtitle')}</Text>

        {loading ? (
          <Loading size={ICON_SIZES.xl} style={styles.stateBox} color={tokens.text.secondary} />
        ) : failed ? (
          <View style={styles.stateBox}>
            <Text style={styles.errorText}>{t('agentCategories.loadFailed')}</Text>
            <Button variant="ghost" size="sm" onPress={() => void load()}>
              <Text style={styles.retry}>{t('common.retry')}</Text>
            </Button>
          </View>
        ) : categories.length === 0 ? (
          <View style={styles.stateBox}>
            <Tag size={ICON_SIZES['3xl']} color={tokens.text.secondary} />
            <Text style={styles.muted}>{t('agentCategories.empty')}</Text>
            <Text style={styles.hint}>{t('agentCategories.emptyHint')}</Text>
          </View>
        ) : (
          categories.map((cat) => (
            <Tappable key={cat.categoryId} style={styles.card} onPress={() => void openPanel(cat)}>
              <View style={styles.cardHead}>
                <View style={styles.iconBox}>
                  {cat.icon && (cat.icon.startsWith('http') || cat.icon.startsWith('/')) ? (
                    <AppImage
                      source={{ uri: cat.icon }}
                      style={styles.iconImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Tag size={ICON_SIZES.lg} color={tokens.text.secondary} />
                  )}
                </View>
                <View style={styles.cardMain}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {cat.name}
                  </Text>
                  <View style={styles.badgeRow}>
                    {cat.isPaid ? (
                      <View style={styles.paidBadge}>
                        <CreditCard size={ICON_SIZES.xs} color={tokens.warning.amberText} />
                        <Text style={styles.paidText}>{t('agentCategories.paid')}</Text>
                      </View>
                    ) : null}
                    <Text style={styles.meta}>{fmtDate(cat.createdAt)}</Text>
                  </View>
                </View>
              </View>
              {cat.description ? (
                <Text style={styles.desc} numberOfLines={2}>
                  {cat.description}
                </Text>
              ) : null}
            </Tappable>
          ))
        )}
      </ScrollView>

      <BottomPops
        visible={panel !== null}
        onClose={() => setPanel(null)}
        title={panel?.name ?? ''}
        heightRatio={DIALOG_HEIGHT_RATIOS.extraTall}
      >
        {panel ? (
          <View style={styles.sheetBody}>
            <View style={styles.badgeRow}>
              <View style={styles.statusBadge}>
                <Text style={styles.statusText}>
                  {panel.status === '1'
                    ? t('agentCategories.statusEnabled')
                    : t('agentCategories.statusDisabled')}
                </Text>
              </View>
              {panel.isPaid ? (
                <View style={styles.paidBadge}>
                  <CreditCard size={ICON_SIZES.xs} color={tokens.warning.amberText} />
                  <Text style={styles.paidText}>{t('agentCategories.paid')}</Text>
                </View>
              ) : null}
              <Text style={styles.meta}>
                {t('agentCategories.createdAt')}: {fmtDate(panel.createdAt)}
              </Text>
            </View>
            {panel.description ? <Text style={styles.muted}>{panel.description}</Text> : null}

            <View style={styles.sectionHead}>
              <Text style={styles.cardTitle}>{t('agentCategories.agentsTitle')}</Text>
              <Text style={styles.meta}>
                {t('agentsCategoriesPage.total', { count: agents.length })}
              </Text>
            </View>

            {agentsLoading ? (
              <Loading size={ICON_SIZES.xl} color={tokens.text.secondary} />
            ) : agentsFailed ? (
              <Text style={styles.errorText}>{t('agentCategories.agentsLoadFailed')}</Text>
            ) : agents.length === 0 ? (
              <View style={styles.agentsEmpty}>
                <Sparkles size={ICON_SIZES['2xl']} color={tokens.text.secondary} />
                <Text style={styles.hint}>{t('agentCategories.noAgents')}</Text>
              </View>
            ) : (
              agents.map((agent) => (
                <Tappable
                  key={agent.agentId}
                  style={styles.agentRow}
                  onPress={() => {
                    setPanel(null)
                    navigation.navigate('AgentDetail', { id: agent.agentId })
                  }}
                >
                  {agent.avatar ? (
                    <AppImage
                      source={{ uri: resolveWebAssetUrl(agent.avatar) ?? '' }}
                      style={styles.agentAvatar}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.agentAvatar}>
                      <Sparkles size={ICON_SIZES.md} color={tokens.text.secondary} />
                    </View>
                  )}
                  <View style={styles.agentMain}>
                    <Text style={styles.agentName} numberOfLines={1}>
                      {agent.name}
                    </Text>
                    <Text style={styles.desc} numberOfLines={2}>
                      {agent.description || t('agentCategories.noDescription')}
                    </Text>
                  </View>
                  <Text style={[styles.price, agent.isFree && styles.free]}>
                    {agent.isFree
                      ? t('agentCategories.free')
                      : t('agentCategories.price', { price: agent.price })}
                  </Text>
                </Tappable>
              ))
            )}
          </View>
        ) : null}
      </BottomPops>
    </View>
  )
}

function makeStyles() {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tokens.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingHorizontal: rnSpacingFor.pagePadX,
      gap: rnSpacing['sm-loose'],
      paddingBottom: rnSpacingFor.pageBottom,
    },
    subtitle: { fontSize: rnType.label.size, color: tokens.text.medium },
    card: {
      ...cardSurface(tokens),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['sm-loose'] },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tokens.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    iconImage: { width: 40, height: 40 },
    cardMain: { flex: 1, gap: rnSpacing.xs },
    itemName: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm, flexWrap: 'wrap' },
    paidBadge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      backgroundColor: tokens.warning.amberLight,
    },
    paidText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.warning.amberText,
    },
    desc: {
      fontSize: rnType.label.size,
      color: tokens.text.secondary,
      lineHeight: rnType.label.lineHeight,
    },
    meta: { fontSize: rnType.caption.size, color: tokens.text.medium },
    muted: {
      fontSize: rnType.bodySm.size,
      color: tokens.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    hint: {
      fontSize: rnType.caption.size,
      color: tokens.text.medium,
      lineHeight: rnType.label.lineHeight,
    },
    errorText: { fontSize: rnType.label.size, color: tokens.danger.deepText },
    retry: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    stateBox: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['5xl'],
    },
    sheetBody: { gap: rnSpacing.sm },
    statusBadge: {
      ...badgeBox,
      backgroundColor: tokens.surface.muted,
    },
    statusText: { fontSize: rnType.badge.size, color: tokens.text.secondary },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing['xs-loose'],
    },
    cardTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    agentsEmpty: {
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing.xl,
    },
    agentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
    },
    agentAvatar: {
      width: 36,
      height: 36,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tokens.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    agentMain: { flex: 1, gap: rnSpacing['2xs'] },
    agentName: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    price: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    free: { color: tokens.success.deepText },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
