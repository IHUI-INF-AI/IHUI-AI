// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 家长端首页(mobile-rn 端)。
 * 端点(与 web edu/parent/page.tsx 同源):
 *  - GET /api/edu-ai-management/parent/children ⇒ { children: ChildInfo[] }
 *
 * 两个 Tab(G-26 ③ 补齐"家长视角"):
 *  - 孩子:已绑定孩子列表(昵称/关系/状态徽章),点行选择要看的孩子子页;
 *  - 孩子账单:EduParentBillsView 的聚合视图 —— 一孩子一卡,直接回答
 *    "我几个孩子各欠多少、哪个最近到期"(单孩子明细仍走 EduChildBills)。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useNavigation, type NavigationProp } from '@react-navigation/native'
import { appAlert } from '../components/BottomPops'
import { eduParentChildren } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell, SegmentedTabs } from '@ihui/rn-app'
import { STROKE_WIDTH, ICON_SIZES, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { Loading, Tappable, Refreshable } from '@ihui/ui-native'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { EduParentBillsView } from './EduParentBillsView'
import { EduParentStateView, createParentStyles } from './EduParentUi'
import { toFriendlyOr } from '@ihui/shared/utils'

interface ChildInfo {
  bindingId: string
  studentId: string
  relationship: string
  status: string
  student: { id: string; username: string; nickname: string } | null
}

type ParentTab = 'children' | 'bills'

function EduParentScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp<RootStackParamList>>()
  const tk = getTokens(resolvedTheme)
  const styles = createParentStyles(tk)
  const [tab, setTab] = useState<ParentTab>('children')
  const [children, setChildren] = useState<ChildInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const statusLabel = useCallback(
    (s: string) => {
      const v = t(`eduParent.status.${s}`)
      return v === `eduParent.status.${s}` ? s : v
    },
    [t],
  )

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await eduParentChildren<{ children: ChildInfo[] }>()
      if (!res.success) throw new Error(res.error || 'load failed')
      setChildren(res.data?.children ?? [])
    } catch (e) {
      setError(toFriendlyOr(e, t('common.loadFailed')))
    }
  }, [t])

  const retry = useCallback(() => {
    setLoading(true)
    void load().finally(() => setLoading(false))
  }, [load])

  useEffect(() => {
    setLoading(true)
    void load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load().finally(() => setRefreshing(false))
  }, [load])

  /** 聚合视图只认 studentId 与展示名 —— 与孩子列表同口径(昵称优先,空则落 ID) */
  const childRefs = useMemo(
    () =>
      children.map((c) => ({
        studentId: c.studentId,
        name: c.student?.nickname || c.studentId,
      })),
    [children],
  )

  const openChildBills = useCallback(
    (studentId: string) => navigation.navigate('EduChildBills', { childId: studentId }),
    [navigation],
  )

  const onRowPress = useCallback(
    (child: ChildInfo) => {
      const nav = (
        screen:
          | 'EduChildSchedule'
          | 'EduChildAttendance'
          | 'EduChildGrades'
          | 'EduChildMeals'
          | 'EduChildBills'
          | 'EduChildStudyPlans',
      ) => navigation.navigate(screen, { childId: child.studentId })
      void appAlert(child.student?.nickname ?? child.studentId, t('eduParent.chooseView'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('eduSchedule.title'), onPress: () => nav('EduChildSchedule') },
        { text: t('eduChildAttendance.title'), onPress: () => nav('EduChildAttendance') },
        { text: t('eduChildGrades.title'), onPress: () => nav('EduChildGrades') },
        { text: t('eduChildMeals.title'), onPress: () => nav('EduChildMeals') },
        { text: t('eduChildBills.title'), onPress: () => nav('EduChildBills') },
        { text: t('parentPortal.child.studyPlans'), onPress: () => nav('EduChildStudyPlans') },
      ])
    },
    [navigation, t],
  )

  const tabs = useMemo(
    () => [
      { id: 'children', label: t('eduParent.child') },
      { id: 'bills', label: t('eduChildBills.title') },
    ],
    [t],
  )

  const renderChildren = () => {
    if (loading && children.length === 0) {
      return (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.brand.cta} />
        </View>
      )
    }
    if (children.length === 0) {
      return <EduParentStateView t={t} colorScheme={resolvedTheme} message={t('common.empty')} />
    }
    return (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('eduParent.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {children.map((child) => (
          <Tappable
            key={child.bindingId}
            onPress={() => onRowPress(child)}
            accessibilityRole="button"
            style={styles.card}
            pressedStyle={styles.pressed}
          >
            <View style={styles.row}>
              <Text style={styles.strong} numberOfLines={1}>
                {child.student?.nickname ?? child.studentId}
              </Text>
              <Text
                style={[
                  styles.strongValue,
                  {
                    color:
                      child.status === 'active' || child.status === 'confirmed'
                        ? tk.success.deep
                        : tk.text.secondary,
                  },
                ]}
              >
                {statusLabel(child.status)}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{t('eduParent.relationship')}</Text>
              <Text style={styles.rowValue}>{child.relationship}</Text>
            </View>
          </Tappable>
        ))}
      </ScrollView>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('eduParent.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
      actions={
        <Tappable
          onPress={() => navigation.navigate('EduMyAttendance')}
          accessibilityRole="button"
          style={{
            borderWidth: STROKE_WIDTH.base,
            borderColor: tk.stroke.strong,
            borderRadius: rnRadiusFor.control,
            paddingHorizontal: rnSpacing.md,
            paddingVertical: rnSpacing.xs,
          }}
        >
          <Text style={{ color: tk.text.secondary, fontSize: rnType.label.size }}>
            {t('eduMyAttendance.title')}
          </Text>
        </Tappable>
      }
    >
      <View style={styles.tabBar}>
        <SegmentedTabs
          testID="edu-parent-switch"
          colorScheme={resolvedTheme}
          value={tab}
          onChange={(id) => setTab(id === 'bills' ? 'bills' : 'children')}
          items={tabs}
        />
      </View>
      <View style={styles.flex}>
        {error ? (
          <EduParentStateView
            t={t}
            colorScheme={resolvedTheme}
            message={error}
            onRetry={retry}
            tone="danger"
          />
        ) : tab === 'bills' ? (
          <EduParentBillsView
            colorScheme={resolvedTheme}
            childRefs={childRefs}
            onOpenChild={openChildBills}
          />
        ) : (
          renderChildren()
        )}
      </View>
    </PageShell>
  )
}

export default EduParentScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
