// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Activity, Link2, Receipt, Settings, Shield, User } from 'lucide-react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurfaceRaised, Tappable } from '@ihui/ui-native'
/** 设置中心入口图标名(屏内映射到 lucide-react-native,端侧只传名字) */
export type SettingsHubIcon = 'user' | 'receipt' | 'link' | 'settings' | 'activity' | 'shield'

export interface SettingsHubEntry {
  /** 稳定键(web 传 href,RN 传路由名均可) */
  key: string
  title: string
  description: string
  icon: SettingsHubIcon
}

export interface SettingsHubScreenProps {
  t: TFunction
  colorScheme?: AppThemeMode
  onBack: () => void
  entries: SettingsHubEntry[]
  onPressEntry: (entry: SettingsHubEntry) => void
}

const ICONS = {
  user: User,
  receipt: Receipt,
  link: Link2,
  settings: Settings,
  activity: Activity,
  shield: Shield,
} as const

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    scroll: { paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing.md },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    card: {
      ...cardSurfaceRaised(tk),
      flexBasis: '100%',
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.md,
      padding: rnSpacingFor.cardPad,
    },
    iconBox: {
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    body: { flex: 1, gap: rnSpacing['2xs'] },
    entryTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    desc: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
  })
}

/**
 * 设置中心入口网格(共享屏)。
 *
 * 承载 web `/settings/dashboard`(6 张入口卡:个人资料 / 账单 / 关联账号 / 偏好 / 活动 / 安全)
 * 与任何同构的「设置入口网格」页。纯展示 + 点击回调,端侧注入文案与跳转;
 * 640px 以上桌面端由宿主容器控制列宽,屏本身按 100% 基宽自适应。
 */
export function SettingsHubScreen({
  t,
  colorScheme = 'light',
  onBack,
  entries,
  onPressEntry,
}: SettingsHubScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('settingsHub.title')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('settingsHub.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="settings-hub-hero"
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.row}>
          {entries.map((e) => {
            const Icon = ICONS[e.icon] ?? Settings
            return (
              <Tappable
                key={e.key}
                onPress={() => onPressEntry(e)}
                accessibilityRole="button"
                accessibilityLabel={e.title}
                style={styles.card}
              >
                <View style={styles.iconBox}>
                  <Icon size={ICON_SIZES.md} color={tk.text.primary} />
                </View>
                <View style={styles.body}>
                  <Text style={styles.entryTitle}>{e.title}</Text>
                  <Text style={styles.desc}>{e.description}</Text>
                </View>
              </Tappable>
            )
          })}
        </View>
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
