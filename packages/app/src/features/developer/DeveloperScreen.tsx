// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { BrandHero } from '../../components/BrandHero'
import { ScrollView, Text, View } from 'react-native'
import { rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import type { TFunction } from '@ihui/types'
import {
  DEVELOPER_DEFAULT_LOGO_URL,
  DEVELOPER_SPACE_ENTRIES,
  DEVELOPER_SPACE_PROBLEMS,
} from '@ihui/shared/constants/developer-space'
import { getTokens } from '../../theme/tokens'
import type { DeveloperScreenProps, DeveloperSpaceInfo } from '../../types'
import { PressableCard } from '../../components/ScreenStates'
import { createDeveloperStyles } from './developer-styles'

import { Avatar, AppImage, Button, Tappable } from '@ihui/ui-native'
/**
 * DeveloperScreen 开发者空间页 —— 平台无关共享屏(RN 端与小程序端的唯一真相源)
 *
 * 对齐历史项目 pagesA/plaza/developer.vue(标题「开发者详情」),四段构成:
 * ① 头部用户卡(头像 + 昵称 + 「成为开发者 / 续费」CTA)
 * ② 开发者信息卡(申请信息 / 账号 / API 密钥 / 网址 / 到期时间 + 续费)—— 行的构成与顺序
 *    就是下面 `buildInfoRows()` 那张表;端侧只供原料,不得再各写一份版式
 * ③ 四个功能入口(构成/顺序/i18n 键在 `@ihui/shared/constants/developer-space`)
 * ④ 问题解答卡 + 咨询客服入口
 *
 * 纯 UI:不取数、不自绘导航栏、不用平台 API。取数与路由由端侧薄壳注入
 * (RN 壳:`apps/mobile-rn/src/screens/DeveloperScreen.tsx`;小程序端渲染层须逐元素同形本屏)。
 * 样式表住在 `./developer-styles.ts`(同 `features/about/about-styles.ts` 的分工)。
 */

/** 无值占位:排字符号而非文案,不占 i18n 键 */
const EMPTY_PLACEHOLDER = '—'

interface InfoAction {
  label: string
  onPress: () => void
}

interface InfoRowSpec {
  label: string
  value: string
  lines?: number
  danger?: boolean
  action?: InfoAction | null
}

function applicationStatusLabel(t: TFunction, status: number): string {
  if (status === 1) return t('developerInfo.statusApproved')
  if (status === 2) return t('developerInfo.statusRejected')
  return t('developerInfo.statusPending')
}

/** 信息卡行的单一来源:无申请记录 ⇒ 三行申请信息整块缺席;无可复制密钥 ⇒ 不出复制动作 */
function buildInfoRows(
  t: TFunction,
  info: DeveloperSpaceInfo,
  onCopyApiKey: (key: string) => void,
  onRenew: () => void,
  showApiKeyRow: boolean,
): InfoRowSpec[] {
  const rows: InfoRowSpec[] = []
  if (info.application) {
    const { name, description, status } = info.application
    rows.push({ label: t('developer.settings.infoName'), value: name || EMPTY_PLACEHOLDER })
    if (description) {
      rows.push({ label: t('developerInfo.descLabel'), value: description, lines: 2 })
    }
    rows.push({ label: t('developerInfo.statusLabel'), value: applicationStatusLabel(t, status) })
  }
  const copyableKey = info.copyableApiKey
  rows.push({ label: t('developerInfo.accountLabel'), value: info.account || EMPTY_PLACEHOLDER })
  if (showApiKeyRow) {
    rows.push({
      label: t('developerHomePage.statApiKeys'),
      value:
        info.apiKeyCount > 0
          ? t('developerInfo.apiKeyCount', { count: info.apiKeyCount })
          : t('developerInfo.apiKeyNone'),
      action: copyableKey
        ? { label: t('devSpace.copy'), onPress: () => onCopyApiKey(copyableKey) }
        : null,
    })
  }
  rows.push(
    { label: t('developerInfo.urlLabel'), value: info.website || EMPTY_PLACEHOLDER },
    {
      label: t('developerInfo.expiryLabel'),
      value: info.expiry || EMPTY_PLACEHOLDER,
      danger: true,
      action: { label: t('devSpace.renew'), onPress: onRenew },
    },
  )
  return rows
}

export function DeveloperScreen({
  t,
  avatarUrl,
  displayName,
  subscribed,
  info,
  statusText,
  entryIds,
  footerAction = null,
  showApiKeyRow = true,
  onBecomeDeveloper,
  onRenew,
  onCopyApiKey,
  onEntryPress,
  onProblemPress,
  onContactService,
  colorScheme = 'light',
}: DeveloperScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createDeveloperStyles(tk), [tk])
  const rows = info ? buildInfoRows(t, info, onCopyApiKey, onRenew, showApiKeyRow) : null
  const visibleEntries = entryIds
    ? DEVELOPER_SPACE_ENTRIES.filter((entry) => entryIds.includes(entry.id))
    : DEVELOPER_SPACE_ENTRIES

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.scrollContent, { paddingTop: rnSpacingFor.pagePadTop }]}
      showsVerticalScrollIndicator={false}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('devSpace.title')}
        style={{ marginBottom: rnSpacing.sm }}
      />

      {/* ① 头部用户卡 */}
      <View style={styles.headerCard}>
        <Avatar
          size={'xl'}
          name={displayName}
          source={{ uri: avatarUrl || DEVELOPER_DEFAULT_LOGO_URL }}
        />
        <Text style={styles.userName} numberOfLines={1}>
          {displayName}
        </Text>
        {statusText ? <Text style={styles.statusText}>{statusText}</Text> : null}
        <Button variant="default" style={styles.ctaBtn} onPress={onBecomeDeveloper}>
          <Text style={styles.ctaBtnText}>
            {t(subscribed ? 'devSpace.renew' : 'developer.becomeDeveloper')}
          </Text>
        </Button>
      </View>

      {/* ② 开发者信息卡(行表驱动) */}
      {rows ? (
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>{t('developer.settings.infoTitle')}</Text>
          {rows.map((row) => (
            <InfoRow key={row.label} styles={styles} {...row} />
          ))}
        </View>
      ) : null}

      {/* ③ 功能入口(顺序即跨端表顺序;可见集合由端侧数据源决定) */}
      <View style={styles.entryRow}>
        {visibleEntries.map((entry) => (
          <Tappable
            accessibilityRole="button"
            key={entry.id}
            style={styles.entryItem}
            onPress={() => onEntryPress(entry.id)}
          >
            <View style={styles.iconWell}>
              <AppImage
                source={{ uri: entry.iconUrl }}
                style={styles.entryIcon}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.entryText}>{t(entry.labelKey)}</Text>
          </Tappable>
        ))}
      </View>

      {/* ④ 问题解答卡 + 咨询客服 */}
      <View style={styles.faqSection}>
        <Text style={styles.faqHeading}>{t('devSpace.faqHeading')}</Text>
        {DEVELOPER_SPACE_PROBLEMS.map((problem) => (
          <PressableCard
            key={problem.id}
            style={styles.problemCard}
            onPress={() => onProblemPress(problem.url)}
            colorScheme={colorScheme}
          >
            <Text style={styles.problemTitle}>{t(problem.titleKey)}</Text>
            <Text style={styles.problemDesc}>{t(problem.descKey)}</Text>
            <Button
              variant="default"
              size="mini"
              style={styles.problemBtn}
              onPress={() => onProblemPress(problem.url)}
            >
              <Text style={styles.problemBtnText}>{t(problem.btnKey)}</Text>
            </Button>
          </PressableCard>
        ))}
        <PressableCard
          style={styles.contactCard}
          onPress={onContactService}
          colorScheme={colorScheme}
        >
          <Text style={styles.contactTitle}>{t('devSpace.contactHeading')}</Text>
          <Text style={styles.contactDesc}>{t('devSpace.contactDesc')}</Text>
        </PressableCard>
      </View>

      {/* ⑤ 屏底主操作(进入广场/继续接单,由端侧数据源决定文案与落点) */}
      {footerAction ? (
        <Button variant="default" style={styles.footerBtn} onPress={footerAction.onPress}>
          <Text style={styles.footerBtnText}>{footerAction.label}</Text>
        </Button>
      ) : null}
    </ScrollView>
  )
}

interface InfoRowProps extends InfoRowSpec {
  styles: ReturnType<typeof createDeveloperStyles>
}

function InfoRow({ styles, label, value, lines = 1, danger = false, action = null }: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, danger && styles.dangerText]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.infoValue, danger && styles.dangerText]} numberOfLines={lines}>
        {value}
      </Text>
      {action ? (
        <Tappable accessibilityRole="button" onPress={action.onPress} hitSlop={8}>
          <Text style={[styles.infoAction, danger && styles.dangerText]}>{action.label}</Text>
        </Tappable>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
