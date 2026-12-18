// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * APK 整包更新提示卡(2026-11-04 立,机主:「程序内推更新按钮 下载更新自动拉起安装」)。
 *
 * 与 OTA 提示卡(components/UpdatePrompt.tsx)的关系:同一处浮层位置、同一套版式语言,
 * 但**优先级更高** —— 整包能带新的原生能力,而热更只能改 JS。两卡互斥由 UpdatePrompt 决定
 * (见那边的渲染顺序),本文件只管 APK 这一档怎么画。
 *
 * 2026-11-30 第二版：卡片上半区改成「图标 + 标题行 + 说明/动作行」两段式，
 * 下载/安装/取消/重启这些动作和左侧提示都收进上半区，不再单独占一条 footer。
 * 进度、包体/速率读数、更新说明依次排在下方，整卡高度比旧版少一大截。
 */

import * as React from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { Download, X } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  ICON_SIZES,
  UPDATE_PROMPT,
  formatUpdateEta,
  formatUpdateSpeed,
  formatUpdateTransfer,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { Button, Loading, ProgressBar } from '@ihui/ui-native'
import {
  applyApkUpdate,
  cancelApkDownload,
  cancelApkInstall,
  canInstallInApp,
  dismissApkPrompt,
  type ApkStore,
} from '../lib/apk-update'
import { UPDATE_CARD_STYLES } from './update-card-styles'
import { UpdateCardGlow } from './update-card-glow'
import { appAlert } from './BottomPops'

/** 只有查到更新、或正在下载/安装时才该占住浮层;up-to-date/error 一律静默。 */
export function isApkPromptVisible(apk: ApkStore): boolean {
  if (apk.dismissed) return false
  return apk.state === 'available' || apk.state === 'downloading' || apk.state === 'installing'
}

export function ApkUpdatePromptView({
  apk,
  onExited,
}: {
  apk: ApkStore
  /** 退场动画结束后回调,用于通知父组件解除挂载保持(与 OTA 卡的 render 对称) */
  onExited?: () => void
}): React.JSX.Element | null {
  const { t } = useI18n()
  // 2026-11-23:绝对定位浮层不吃父级 SafeAreaView 的 paddingTop,顶部横幅会压住状态栏。
  const insets = useSafeAreaInsets()

  // 顶部下滑入场(2026-11-13):与 OTA 卡一致,从屏幕外上方滑入挂住顶部。
  // 必须放在条件 return 之前,否则触发 rules-of-hooks(钩子调用顺序不一致)。
  const slideAnim = React.useRef(new Animated.Value(-320)).current
  const cardH = React.useRef(0)
  const shouldShow = isApkPromptVisible(apk)
  const [render, setRender] = React.useState(shouldShow)
  const [cardHeight, setCardHeight] = React.useState(0)
  const downloading = apk.state === 'downloading'
  const installing = apk.state === 'installing'
  React.useEffect(() => {
    if (shouldShow) setRender(true)
  }, [shouldShow])
  React.useEffect(() => {
    if (!render) return
    const off = -(cardH.current || 320)
    if (shouldShow) {
      slideAnim.setValue(off)
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
    } else {
      Animated.timing(slideAnim, { toValue: off, duration: 200, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) {
            setRender(false)
            onExited?.()
          }
        },
      )
    }
  }, [render, shouldShow, slideAnim, onExited])

  if (!render) return null

  // 能力探测每次都现读:原生模块有没有随包进来,决定按钮写「下载并安装」还是「前往下载」。
  const inApp = canInstallInApp()

  const title = apk.latestVersion
    ? t('appUpdate.apkTitle', { version: apk.latestVersion })
    : t('appUpdate.title')
  const body = downloading
    ? t('appUpdate.apkDownloading', { progress: String(apk.progress) })
    : installing
      ? apk.installMode === 'browser'
        ? t('appUpdate.apkBrowserOpening')
        : t('appUpdate.apkInstalling')
      : apk.latestVersion
        ? t('appUpdate.apkBody', {
            current: apk.currentVersion,
            latest: apk.latestVersion,
          })
        : t('appUpdate.readyBody')

  const speed = formatUpdateSpeed(apk.bytesPerSecond)
  const etaSeconds =
    apk.bytesPerSecond > 0 && apk.totalBytes > apk.downloadedBytes
      ? (apk.totalBytes - apk.downloadedBytes) / apk.bytesPerSecond
      : 0
  const eta = formatUpdateEta(etaSeconds)
  const stats = [
    formatUpdateTransfer(apk.downloadedBytes, apk.totalBytes),
    speed,
    eta ? t('appUpdate.apkEta', { eta }) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const hasStats = apk.downloadedBytes > 0 || apk.totalBytes > 0
  // 下完之后的「真话」:均速 = 落盘字节 ÷ 墙钟时间,带源主机与用时。
  // 瞬时速率在"两三秒下完"的场景里必然像斜坡,用户拿它会误判成"超不过 10MB/s"。
  const finalSpeed = formatUpdateSpeed(apk.finalBytesPerSecond)
  const finalLine =
    !downloading && finalSpeed
      ? [
          t('appUpdate.apkFinalSpeed', { speed: finalSpeed }),
          apk.finalElapsedMs > 0
            ? t('appUpdate.apkFinalElapsed', {
                seconds: (apk.finalElapsedMs / 1000).toFixed(1),
              })
            : '',
          apk.sourceHost ? t('appUpdate.apkFinalSource', { host: apk.sourceHost }) : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : ''

  return (
    <View pointerEvents="box-none" style={styles.layer}>
      {/* 辉光与卡片同一个 translateY：滑入时不能只先看到一圈光。 */}
      <Animated.View
        pointerEvents="box-none"
        style={[styles.slide, { transform: [{ translateY: slideAnim }] }]}
      >
        <UpdateCardGlow
          top={insets.top + UPDATE_PROMPT.mobile.top}
          height={cardHeight}
          active={downloading || installing}
        />
        <Animated.View
          style={[
            styles.card,
            UPDATE_CARD_STYLES.cardSurface,
            { top: insets.top + UPDATE_PROMPT.mobile.top },
          ]}
          onLayout={(e) => {
            const height = e.nativeEvent.layout.height
            cardH.current = height
            setCardHeight((prev) => (prev === height ? prev : height))
          }}
          accessibilityRole="alert"
          accessibilityLabel={title}
        >
          <View style={UPDATE_CARD_STYLES.header}>
            <View style={UPDATE_CARD_STYLES.iconBadge}>
              {installing ? (
                <Loading size={ICON_SIZES.xl} color={tokens.brandAccent.deep} />
              ) : (
                <Download size={ICON_SIZES.lg} color={tokens.brandAccent.deep} />
              )}
            </View>
            <View style={UPDATE_CARD_STYLES.headerMain}>
              <View style={UPDATE_CARD_STYLES.titleRow}>
                <Text style={UPDATE_CARD_STYLES.title} numberOfLines={1}>
                  {title}
                </Text>
                {/* 下载读条期间不给关闭;installing 必须给 —— 安装器无结果时必须留出口。 */}
                {downloading ? null : (
                  <Button
                    variant="ghost"
                    size="mini"
                    className="px-0"
                    onPress={dismissApkPrompt}
                    hitSlop={10}
                    style={UPDATE_CARD_STYLES.closeBtn}
                    accessibilityLabel={t('appUpdate.close')}
                  >
                    <X size={ICON_SIZES.sm} color={tokens.text.secondary} />
                  </Button>
                )}
              </View>
              <View style={UPDATE_CARD_STYLES.infoRow}>
                <View style={UPDATE_CARD_STYLES.infoCopy}>
                  <Text style={UPDATE_CARD_STYLES.body} numberOfLines={2}>
                    {body}
                  </Text>
                  {!downloading && !installing ? (
                    <Text style={UPDATE_CARD_STYLES.hint} numberOfLines={2}>
                      {t('appUpdate.apkHint')}
                    </Text>
                  ) : null}
                </View>
                {downloading ? (
                  <Button
                    variant="tertiary"
                    size="regular"
                    style={UPDATE_CARD_STYLES.laterSlot}
                    onPress={() => void cancelApkDownload()}
                    accessibilityLabel={t('appUpdate.apkCancel')}
                  >
                    <Text style={UPDATE_CARD_STYLES.ghostText}>{t('appUpdate.apkCancel')}</Text>
                  </Button>
                ) : installing ? (
                  <Button
                    variant="tertiary"
                    size="regular"
                    style={UPDATE_CARD_STYLES.laterSlot}
                    onPress={cancelApkInstall}
                    accessibilityLabel={t('appUpdate.apkCancel')}
                  >
                    <Text style={UPDATE_CARD_STYLES.ghostText}>{t('appUpdate.apkCancel')}</Text>
                  </Button>
                ) : (
                  <Button
                    variant="default"
                    size="regular"
                    style={UPDATE_CARD_STYLES.actionSlot}
                    onPress={() =>
                      // 二次确认(2026-12-10 真机验收 P1-3):点一下即下载约 147MB 安装包,
                      // 误触后弹系统安装器、甚至覆盖审核包。先确认再下,文案全用现有 i18n key。
                      appAlert(
                        t('appUpdate.apkTitle', { version: apk.latestVersion ?? '' }),
                        apk.latestVersion
                          ? t('appUpdate.apkBody', {
                              current: apk.currentVersion,
                              latest: apk.latestVersion,
                            })
                          : t('appUpdate.apkHint'),
                        [
                          { text: t('appUpdate.close'), style: 'cancel' },
                          {
                            text: inApp
                              ? t('appUpdate.apkAction')
                              : t('appUpdate.apkActionBrowser'),
                            onPress: () => void applyApkUpdate(),
                          },
                        ],
                      )
                    }
                    accessibilityLabel={
                      inApp ? t('appUpdate.apkAction') : t('appUpdate.apkActionBrowser')
                    }
                  >
                    <Text style={UPDATE_CARD_STYLES.actionText}>
                      {inApp ? t('appUpdate.apkAction') : t('appUpdate.apkActionBrowser')}
                    </Text>
                  </Button>
                )}
              </View>
            </View>
          </View>

          {downloading ? (
            <ProgressBar
              value={apk.progress}
              height={UPDATE_PROMPT.progress.height}
              radius={UPDATE_PROMPT.progress.radius}
              fillColor={tokens.brandAccent.deep}
            />
          ) : null}

          {/* 速率与剩余时间：慢也看得出还在下；首片到货前只显示包体。 */}
          {downloading && hasStats ? (
            <Text style={UPDATE_CARD_STYLES.stats} numberOfLines={1}>
              {stats}
            </Text>
          ) : null}

          {finalLine ? (
            <Text style={UPDATE_CARD_STYLES.stats} numberOfLines={1}>
              {finalLine}
            </Text>
          ) : null}

          {/* 更新说明：服务端有就贴出来，没有就不占高度。 */}
          {!downloading && !installing && apk.releaseNotes ? (
            <View style={UPDATE_CARD_STYLES.notesBox}>
              <Text style={UPDATE_CARD_STYLES.notesText} numberOfLines={3}>
                {apk.releaseNotes}
              </Text>
            </View>
          ) : null}
        </Animated.View>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // 辉光与卡片共用的滑动容器：同一 translateY，避免光圈先露出再等卡片。
  slide: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // 位置/层级与 OTA 卡完全一致(两者互斥,不会同屏出现):见 UpdatePrompt.tsx 的渲染顺序。
  // 卡片皮肤(圆角/内边距/间距/边框)统一取 UPDATE_CARD_STYLES.cardSurface。
  card: {
    position: 'absolute',
    top: UPDATE_PROMPT.mobile.top,
    left: UPDATE_PROMPT.mobile.side,
    right: UPDATE_PROMPT.mobile.side,
    zIndex: 2,
  },
})
