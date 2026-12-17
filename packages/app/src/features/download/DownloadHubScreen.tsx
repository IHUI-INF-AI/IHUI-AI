// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import {
  Download as DownloadIcon,
  Globe,
  MessageCircle,
  Monitor,
  Puzzle,
  Smartphone,
  Terminal,
} from 'lucide-react-native'
import { StyleSheet, Text, View, ScrollView } from 'react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, cardSurface, Tappable } from '@ihui/ui-native'

import {
  DOWNLOAD_INSTALL_KEY,
  DOWNLOAD_PLATFORMS,
  DOWNLOAD_SYS_REQ_KEY,
  type DownloadIconName,
  type DownloadPlatformKey,
} from '@ihui/shared/data/download'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 与 web `/downloads.json` 出口同形的三态（live 取到真值 / snapshot 构建期底稿 / unavailable 该端无货） */
export type DownloadSourceKind = 'live' | 'snapshot' | 'unavailable'

export interface DownloadAssetView {
  href: string
  label?: string
  sizeBytes?: number
}

export interface DownloadPlatformView {
  platform: string
  source: DownloadSourceKind
  version?: string
  releaseDate?: string
  assets?: DownloadAssetView[]
}

export type DownloadInfoMap = Partial<Record<string, DownloadPlatformView>>

export interface DownloadHubScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 取数三态：loading 读取中 / ready 已有结果（含各端 unavailable）/ failed 取不到出口 */
  state: 'loading' | 'ready' | 'failed'
  info: DownloadInfoMap | null
  onRetry: () => void
  onOpenUrl: (url: string) => void
}

const ICONS: Record<DownloadIconName, typeof Globe> = {
  globe: Globe,
  monitor: Monitor,
  apple: Smartphone,
  android: DownloadIcon,
  smartphone: Smartphone,
  wechat: MessageCircle,
  puzzle: Puzzle,
  terminal: Terminal,
}

/**
 * 「下载中心」原生屏（对齐 web `/download/<platform>`，2026-12-14）。
 *
 * 与 web 的分工：
 * - 端清单与文案键来自 `@ihui/shared/data/download`（键集由 web `DOWNLOADS` 钉住）；
 * - 版本/日期/安装包直链来自 web 的 `/downloads.json` 运行期出口（live / snapshot /
 *   unavailable 三态原样透出），App 不另造版本号，也不把降级读成成功；
 * - 安装包/官网直链一律 `onOpenUrl`（系统浏览器下载），App 内不内嵌网页。
 */
export function DownloadHubScreen({
  t,
  colorScheme,
  onBack,
  state,
  info,
  onRetry,
  onOpenUrl,
}: DownloadHubScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createStyles(tk), [tk])
  const [openKey, setOpenKey] = useState<DownloadPlatformKey | null>('desktop')

  return (
    <PageShell
      style={styles.container}
      title={t('nav.downloadTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI DOWNLOAD"
          title={t('nav.downloadTitle')}
          subtitle={t('downloadHub.heroSubtitle')}
          metric={{
            value: String(DOWNLOAD_PLATFORMS.length),
            label: t('downloadHub.heroPlatformsLabel'),
          }}
          icon={<Monitor size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
          testID="download-hero"
        />

        {state === 'loading' ? (
          <ScreenSkeleton variant="list" count={3} colorScheme={colorScheme} />
        ) : null}
        {state === 'failed' ? (
          <Tappable accessibilityRole="button" style={styles.errorBar} onPress={onRetry}>
            <Text style={styles.errorText}>{t('downloadHub.loadFailed')}</Text>
            <Text style={styles.errorAction}>{t('downloadHub.retry')}</Text>
          </Tappable>
        ) : null}

        {DOWNLOAD_PLATFORMS.map((entry) => {
          const Icon = ICONS[entry.iconName]
          const view = info?.[entry.key]
          const assets = view?.assets ?? []
          const open = openKey === entry.key
          const hasAssets = assets.length > 0
          return (
            <View key={entry.key} style={styles.card} testID={`download-card-${entry.key}`}>
              <Tappable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                style={styles.cardHead}
                onPress={() => setOpenKey(open ? null : entry.key)}
              >
                <View style={styles.iconBox}>
                  <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                </View>
                <View style={styles.headText}>
                  <Text style={styles.cardTitle}>{t(entry.labelKey)}</Text>
                  <Text style={styles.cardDesc}>{t(entry.descKey)}</Text>
                </View>
                <View style={[styles.badge, hasAssets ? styles.badgeOn : styles.badgeOff]}>
                  <Text style={styles.badgeText}>
                    {hasAssets ? t('nav.downloadAvailable') : t('nav.downloadComingSoon')}
                  </Text>
                </View>
              </Tappable>

              {open ? (
                <View style={styles.detail}>
                  {view?.version ? <Text style={styles.meta}>{`v${view.version}`}</Text> : null}
                  {view?.releaseDate ? <Text style={styles.meta}>{view.releaseDate}</Text> : null}
                  <Text style={styles.sectionLabel}>{t('nav.downloadSystemRequirements')}</Text>
                  <Text style={styles.meta}>{t(DOWNLOAD_SYS_REQ_KEY[entry.key])}</Text>
                  <Text style={styles.sectionLabel}>{t('nav.downloadInstallGuide')}</Text>
                  <Text style={styles.meta}>{t(DOWNLOAD_INSTALL_KEY[entry.key])}</Text>

                  {hasAssets ? (
                    assets.map((asset) => (
                      <Tappable
                        key={asset.href}
                        accessibilityRole="link"
                        style={styles.assetRow}
                        onPress={() => onOpenUrl(asset.href)}
                        testID={`download-asset-${entry.key}-${assets.indexOf(asset)}`}
                      >
                        <DownloadIcon size={ICON_SIZES.sm} color={tk.brand.cta} />
                        <Text style={styles.assetText} numberOfLines={1}>
                          {asset.label ?? fileNameOf(asset.href)}
                        </Text>
                        <Text style={styles.assetHint}>{t('downloadHub.openLink')}</Text>
                      </Tappable>
                    ))
                  ) : (
                    <Text style={styles.meta}>
                      {view?.source === 'unavailable'
                        ? t('nav.downloadComingSoonHint').replace('{platform}', t(entry.labelKey))
                        : t('downloadHub.noAssets')}
                    </Text>
                  )}
                </View>
              ) : null}
            </View>
          )
        })}

        {state === 'ready' && info && Object.keys(info).length === 0 ? (
          <EmptyState dense title={t('downloadHub.empty')} colorScheme={colorScheme} />
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function fileNameOf(href: string): string {
  const noQuery = href.split('?')[0] ?? ''
  const tail = noQuery.split('/').pop()
  return tail && tail.length > 0 ? tail : href
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1 },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      gap: rnSpacing.sm,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    subtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    hint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      paddingVertical: rnSpacing.xs,
    },
    errorBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
      minHeight: 40,
    },
    errorText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    errorAction: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.cta,
    },

    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.xs,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    iconBox: {
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headText: { flex: 1, gap: rnSpacing['2xs'] },
    cardTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    badge: { ...badgeBox },
    badgeOn: { backgroundColor: tk.surface.muted },
    badgeOff: { backgroundColor: 'transparent' },
    badgeText: { ...badgeTextStyle, color: tk.text.secondary },

    detail: { gap: rnSpacing['2xs'], paddingTop: rnSpacing['2xs'] },
    sectionLabel: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginTop: rnSpacing['2xs'],
    },
    meta: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    assetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      minHeight: 36,
      paddingVertical: rnSpacing['2xs'],
    },
    assetText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
    assetHint: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
