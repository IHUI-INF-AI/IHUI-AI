// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Check, Ellipsis, Keyboard, Power, RotateCw, X } from 'lucide-react-native'
import { Button, Input, Loading, OptionChip, Tappable } from '@ihui/ui-native'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { tokens } from '../../theme/active-tokens'
import type { RemoteControlStats } from './NativeRemoteControlView'
import {
  NATIVE_QUALITY_ORDER,
  NATIVE_QUALITY_PRESETS,
  type NativeQualityKey,
} from '../../lib/remote-native-quality'
import {
  isRemoteClipboardTextAllowed,
  isRemoteClipboardTextTooLarge,
} from '@ihui/shared/constants/remote-clipboard'
import {
  HUD_BG,
  HUD_LINE,
  HUD_MUTED,
  HUD_SUCCESS,
  HUD_TEXT,
  HUD_WARNING,
  styles,
} from './native-remote-control-hud-styles'

export type NativeTouchMode = 'direct' | 'trackpad' | 'vpointer'
type PanelTab = 'ops' | 'view' | 'tools' | 'link'

interface HudProps {
  stats: RemoteControlStats
  quality: NativeQualityKey
  touchMode: NativeTouchMode
  panelOpen: boolean
  keyboardOpen: boolean
  onQualityChange: (key: NativeQualityKey) => void
  onTouchModeChange: (mode: NativeTouchMode) => void
  onOpenPanel: () => void
  onClosePanel: () => void
  onToggleKeyboard: () => void
  onBatch: (actions: Array<Record<string, unknown>>) => void
  onOpenWebFallback: () => void
  onExit: () => void
  onRetry: () => void
}

const TABS: Array<{ key: PanelTab; label: string }> = [
  { key: 'ops', label: '操作' },
  { key: 'view', label: '画面' },
  { key: 'tools', label: '工具' },
  { key: 'link', label: '连接' },
]

const inputAction = (event: Record<string, unknown>) => ({ type: 'input', event })

export function NativeRemoteControlHud({
  stats,
  quality,
  touchMode,
  panelOpen,
  keyboardOpen,
  onQualityChange,
  onTouchModeChange,
  onOpenPanel,
  onClosePanel,
  onToggleKeyboard,
  onBatch,
  onOpenWebFallback,
  onExit,
  onRetry,
}: HudProps) {
  const insets = useSafeAreaInsets()
  const [tab, setTab] = React.useState<PanelTab>('ops')
  const [confirmExit, setConfirmExit] = React.useState(false)
  const [composer, setComposer] = React.useState('')
  const [privacyOn, setPrivacyOn] = React.useState(false)
  const [clipboardWatch, setClipboardWatch] = React.useState(false)
  const [toast, setToast] = React.useState('')
  const prevComposerRef = React.useRef('')
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const streaming = stats.state === 'streaming'
  const latency =
    typeof stats.latencyMs === 'number' && stats.latencyMs >= 0 ? `${stats.latencyMs} ms` : '—'

  const flash = React.useCallback((text: string) => {
    setToast(text)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(''), 1600)
  }, [])

  React.useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    },
    [],
  )

  React.useEffect(() => {
    if (!confirmExit) return
    const timer = setTimeout(() => setConfirmExit(false), 3000)
    return () => clearTimeout(timer)
  }, [confirmExit])

  const sendKey = React.useCallback(
    (code: string) => {
      onBatch([
        inputAction({ type: 'key', code, down: true }),
        inputAction({ type: 'key', code, down: false }),
      ])
    },
    [onBatch],
  )

  const sendCombo = React.useCallback(
    (code: string) => {
      onBatch([
        inputAction({ type: 'key', code: 'MetaLeft', down: true }),
        inputAction({ type: 'key', code, down: true }),
        inputAction({ type: 'key', code, down: false }),
        inputAction({ type: 'key', code: 'MetaLeft', down: false }),
      ])
    },
    [onBatch],
  )

  const sendText = React.useCallback(
    (text: string) => {
      if (!text) return
      onBatch([inputAction({ type: 'text', text })])
    },
    [onBatch],
  )

  const handleComposerChange = (text: string) => {
    const prev = prevComposerRef.current
    if (text.length > prev.length && text.startsWith(prev)) {
      sendText(text.slice(prev.length))
    } else if (text.length < prev.length && prev.startsWith(text)) {
      const actions: Array<Record<string, unknown>> = []
      for (let i = 0; i < prev.length - text.length; i += 1) {
        actions.push(inputAction({ type: 'key', code: 'Backspace', down: true }))
        actions.push(inputAction({ type: 'key', code: 'Backspace', down: false }))
      }
      onBatch(actions)
    } else if (text !== prev) {
      sendText(text)
    }
    prevComposerRef.current = text
    setComposer(text)
  }

  const handleSubmitComposer = () => {
    sendKey('Enter')
    prevComposerRef.current = ''
    setComposer('')
  }

  const handleComposerKey = (key: string) => {
    if (key === 'Backspace' && composer.length === 0) sendKey('Backspace')
  }

  const togglePrivacy = () => {
    const next = !privacyOn
    setPrivacyOn(next)
    onBatch([inputAction({ type: 'privacy', on: next })])
    flash(next ? '已开启隐私屏' : '已关闭隐私屏')
  }

  const pushClipboard = async () => {
    try {
      const text = await Clipboard.getString()
      if (!text) {
        flash('本机剪贴板为空')
        return
      }
      if (isRemoteClipboardTextTooLarge(text) || !isRemoteClipboardTextAllowed(text)) {
        flash('剪贴板内容过长或不支持同步')
        return
      }
      onBatch([{ type: 'send', message: { type: 'clipboard_set', text } }])
      flash('已发送到电脑剪贴板')
    } catch {
      flash('读取本机剪贴板失败')
    }
  }

  const toggleClipboardWatch = () => {
    const next = !clipboardWatch
    setClipboardWatch(next)
    onBatch([{ type: 'send', message: { type: 'clipboard_watch', on: next } }])
    flash(next ? '剪贴板同步已开启' : '剪贴板同步已关闭')
  }

  const handleExit = () => {
    if (!confirmExit) {
      setConfirmExit(true)
      return
    }
    setConfirmExit(false)
    onExit()
  }

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {!streaming ? (
        <View style={styles.loading}>
          <Loading size="md" color={HUD_TEXT} />
          <Text style={styles.loadingTitle}>
            {stats.state === 'error'
              ? '连接中断，正在重连…'
              : stats.state === 'waiting'
                ? '正在等待电脑画面…'
                : '正在连接电脑…'}
          </Text>
          <Text style={styles.loadingHint}>原生直连 · 不经过网页</Text>
          {stats.state === 'error' ? (
            <Tappable
              style={[styles.retryBtn]} pressedStyle={styles.pressed}
              onPress={onRetry}
            >
              <RotateCw size={ICON_SIZES.sm} color={HUD_TEXT} />
              <Text style={styles.retryText}>立即重试</Text>
            </Tappable>
          ) : null}
        </View>
      ) : null}

      {!panelOpen ? (
        <View style={[styles.topBar, { top: insets.top + 10 }]} pointerEvents="box-none">
          <Button
            variant="overlay"
            size="icon-lg"
            accessibilityLabel="控制中心"
            onPress={onOpenPanel}
          >
            <Ellipsis size={ICON_SIZES.md} color={HUD_TEXT} />
          </Button>
        </View>
      ) : null}

      {toast ? (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { top: insets.top + 10, left: Math.max(insets.left, 10) + 4 }]}
        >
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        </View>
      ) : null}

      {!panelOpen ? (
        <Button
          variant={keyboardOpen ? 'default' : 'overlay'}
          size="icon-lg"
          accessibilityLabel="键盘"
          style={[styles.keyboardBtn, { right: Math.max(insets.right, 10) + 4 }]}
          onPress={onToggleKeyboard}
        >
          <Keyboard
            size={ICON_SIZES.md}
            color={keyboardOpen ? tokens.brand.ctaForeground : HUD_TEXT}
          />
        </Button>
      ) : null}

      {keyboardOpen && streaming ? (
        <View
          style={[
            styles.keyboardDock,
            { left: insets.left + 12, right: insets.right + 60, bottom: insets.bottom + 10 },
          ]}
        >
          <Input
            plain
            style={styles.keyboardInput}
            value={composer}
            onChangeText={handleComposerChange}
            onKeyPress={(e) => handleComposerKey(e.nativeEvent.key)}
            onSubmitEditing={handleSubmitComposer}
            placeholder="在这里打字，直接输入到电脑"
            placeholderTextColor={HUD_MUTED}
            autoCapitalize="none"
            autoCorrect={false}
            blurOnSubmit={false}
          />
          <Tappable
            style={[styles.keyBtn]} pressedStyle={styles.pressed}
            onPress={() => sendKey('Enter')}
          >
            <Text style={styles.keyBtnText}>回车</Text>
          </Tappable>
          <Tappable
            style={[styles.keyBtn]} pressedStyle={styles.pressed}
            onPress={() => sendKey('Backspace')}
          >
            <Text style={styles.keyBtnText}>退格</Text>
          </Tappable>
          <Tappable
            style={[styles.keyBtn]} pressedStyle={styles.pressed}
            onPress={onToggleKeyboard}
          >
            <Text style={styles.keyBtnText}>收起</Text>
          </Tappable>
        </View>
      ) : null}

      {panelOpen ? (
        <View style={StyleSheet.absoluteFill}>
          <Tappable style={styles.backdrop} onPress={onClosePanel} />
          <View
            style={[
              styles.panel,
              {
                paddingTop: insets.top + rnSpacing.md,
                paddingBottom: insets.bottom + rnSpacing.md,
                paddingRight: Math.max(insets.right, 0),
              },
            ]}
          >
            <View style={styles.panelHeader}>
              <View style={styles.panelTitleWrap}>
                <Text style={styles.panelTitle}>控制中心</Text>
                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor: streaming
                          ? HUD_SUCCESS
                          : HUD_WARNING,
                      },
                    ]}
                  />
                  <Text style={styles.statusText}>
                    {streaming
                      ? `中继已连接 · 延迟 ${latency}`
                      : stats.state === 'error'
                        ? '连接中断'
                        : '连接中'}
                  </Text>
                </View>
              </View>
              <Button
                variant="overlay"
                size="icon"
                accessibilityLabel="收起控制中心"
                onPress={onClosePanel}
              >
                <X size={ICON_SIZES.md} color={HUD_TEXT} />
              </Button>
            </View>

            <View style={styles.tabs}>
              {TABS.map((item) => {
                const active = tab === item.key
                return (
                  <OptionChip
                    key={item.key}
                    role="tab"
                    selected={active}
                    onPress={() => setTab(item.key)}
                    label={item.label}
                    inactiveSurface="transparent"
                    palette={{
                      activeBg: HUD_TEXT,
                      activeBorder: HUD_TEXT,
                      activeText: HUD_BG,
                      activeWeight: '600',
                      inactiveBg: 'transparent',
                      inactiveBorder: HUD_LINE,
                      inactiveText: HUD_LINE,
                      inactiveWeight: '600',
                    }}
                    style={styles.tab}
                  />
                )
              })}
            </View>

            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
            >
              {tab === 'ops' ? (
                <>
                  <Text style={styles.sectionTitle}>鼠标操作</Text>
                  <View style={styles.grid3}>
                    {(
                      [
                        ['direct', '直接控制', '点哪点哪'],
                        ['trackpad', '触控板', '滑动移光标'],
                        ['vpointer', '鼠标模式', '相对移动'],
                      ] as Array<[NativeTouchMode, string, string]>
                    ).map(([mode, label, hint]) => (
                      <Tile
                        key={mode}
                        label={label}
                        hint={hint}
                        active={touchMode === mode}
                        onPress={() => onTouchModeChange(mode)}
                      />
                    ))}
                  </View>
                  <Text style={styles.sectionTitle}>快捷操作</Text>
                  <View style={styles.grid3}>
                    <Tile label="显示桌面" onPress={() => sendCombo('KeyD')} />
                    <Tile label="切换窗口" onPress={() => sendCombo('Tab')} />
                    <Tile label="Esc" onPress={() => sendKey('Escape')} />
                    <Tile label="回车" onPress={() => sendKey('Enter')} />
                    <Tile label="退格" onPress={() => sendKey('Backspace')} />
                    <Tile label="Tab" onPress={() => sendKey('Tab')} />
                  </View>
                  <Text style={styles.sectionTitle}>操作提示</Text>
                  <Text style={styles.hintText}>
                    {touchMode === 'direct'
                      ? '单指轻点 = 左键；长按 0.5 秒后拖动 = 按住左键拖选；单指滑动 = 滚轮；双指轻点 = 右键；双指滑动 = 滚轮。'
                      : '单指滑动 = 移动鼠标；单指轻点 = 左键；双指轻点 = 右键；双指滑动 = 滚轮。'}
                  </Text>
                  <Text style={styles.hintText}>三指轻点屏幕任意位置，可快速打开或收起键盘。</Text>
                </>
              ) : null}

              {tab === 'view' ? (
                <>
                  <Text style={styles.sectionTitle}>画质（全部 60 帧）</Text>
                  <View style={styles.grid2}>
                    {NATIVE_QUALITY_ORDER.map((key) => {
                      const preset = NATIVE_QUALITY_PRESETS[key]
                      return (
                        <Tile
                          key={key}
                          label={preset.label}
                          hint={preset.hint}
                          active={quality === key}
                          wide
                          onPress={() => onQualityChange(key)}
                        />
                      )
                    })}
                  </View>
                  <Text style={styles.sectionTitle}>显示</Text>
                  <Tappable
                    style={[styles.actionRow]} pressedStyle={styles.pressed}
                    onPress={togglePrivacy}
                  >
                    <Text style={styles.actionText}>隐私屏（被控电脑黑屏，远控仍可见）</Text>
                    <View style={[styles.pill, privacyOn && styles.pillActive]}>
                      <Text style={[styles.pillText, privacyOn && styles.pillTextActive]}>
                        {privacyOn ? '已开启' : '关闭'}
                      </Text>
                    </View>
                  </Tappable>
                  <Text style={styles.hintText}>
                    当前编码：{stats.width > 0 ? `${stats.width}×${stats.height}` : '等待画面参数'}{' '}
                    · {stats.fps} fps
                  </Text>
                </>
              ) : null}

              {tab === 'tools' ? (
                <>
                  <Text style={styles.sectionTitle}>输入</Text>
                  <Tappable
                    style={[styles.actionRow]} pressedStyle={styles.pressed}
                    onPress={onToggleKeyboard}
                  >
                    <Text style={styles.actionText}>键盘输入</Text>
                    <View style={[styles.pill, keyboardOpen && styles.pillActive]}>
                      <Text style={[styles.pillText, keyboardOpen && styles.pillTextActive]}>
                        {keyboardOpen ? '已展开' : '打开'}
                      </Text>
                    </View>
                  </Tappable>
                  <Tappable
                    style={[styles.actionRow]} pressedStyle={styles.pressed}
                    onPress={() => void pushClipboard()}
                  >
                    <Text style={styles.actionText}>粘贴本机剪贴板到电脑</Text>
                    <Text style={styles.actionMeta}>发送</Text>
                  </Tappable>
                  <Tappable
                    style={[styles.actionRow]} pressedStyle={styles.pressed}
                    onPress={toggleClipboardWatch}
                  >
                    <Text style={styles.actionText}>自动同步剪贴板</Text>
                    <View style={[styles.pill, clipboardWatch && styles.pillActive]}>
                      <Text style={[styles.pillText, clipboardWatch && styles.pillTextActive]}>
                        {clipboardWatch ? '已开启' : '关闭'}
                      </Text>
                    </View>
                  </Tappable>
                  <Text style={styles.sectionTitle}>声音</Text>
                  <View style={styles.grid3}>
                    <Tile label="音量 −" onPress={() => sendKey('AudioVolumeDown')} />
                    <Tile label="静音" onPress={() => sendKey('AudioVolumeMute')} />
                    <Tile label="音量 +" onPress={() => sendKey('AudioVolumeUp')} />
                  </View>
                  <Text style={styles.sectionTitle}>更多能力</Text>
                  <Tappable
                    style={[styles.actionRow]} pressedStyle={styles.pressed}
                    onPress={onOpenWebFallback}
                  >
                    <Text style={styles.actionText}>高级功能（网页版：文件传输 / 终端等）</Text>
                    <Text style={styles.actionMeta}>打开</Text>
                  </Tappable>
                </>
              ) : null}

              {tab === 'link' ? (
                <>
                  <Text style={styles.sectionTitle}>连接状态</Text>
                  <View style={styles.grid3}>
                    <Metric label="延迟" value={latency} />
                    <Metric label="帧率" value={streaming ? `${stats.fps} fps` : '—'} />
                    <Metric label="线路" value="中继" />
                  </View>
                  <View style={styles.infoCard}>
                    <InfoRow label="画质" value={NATIVE_QUALITY_PRESETS[quality].label} />
                    <InfoRow
                      label="分辨率"
                      value={stats.width > 0 ? `${stats.width} × ${stats.height}` : '等待画面'}
                    />
                    <InfoRow label="模式" value="原生直连" />
                    <InfoRow
                      label="触控"
                      value={
                        touchMode === 'direct'
                          ? '直接控制'
                          : touchMode === 'trackpad'
                            ? '触控板'
                            : '鼠标模式'
                      }
                    />
                  </View>
                  <Text style={styles.hintText}>
                    当前为手机原生远控画面，直接连接被控电脑，不经过网页界面。
                  </Text>
                </>
              ) : null}
            </ScrollView>

            <Tappable
              style={[styles.exitBtn,
                confirmExit && styles.exitBtnConfirm]} pressedStyle={styles.pressed}
              onPress={handleExit}
            >
              <Power size={ICON_SIZES.md} color={HUD_TEXT} />
              <Text style={styles.exitText}>
                {confirmExit ? '再点一次确认退出远控' : '退出远控'}
              </Text>
            </Tappable>
          </View>
        </View>
      ) : null}
    </View>
  )
}

function Tile({
  label,
  hint,
  active,
  wide,
  onPress,
}: {
  label: string
  hint?: string
  active?: boolean
  wide?: boolean
  onPress: () => void
}) {
  return (
    <Tappable
      style={[styles.tile,
        wide && styles.tileWide,
        active && styles.tileActive]} pressedStyle={styles.pressed}
      onPress={onPress}
    >
      <Text style={[styles.tileLabel, active && styles.tileLabelActive]} numberOfLines={1}>
        {label}
      </Text>
      {hint ? (
        <Text style={[styles.tileHint, active && styles.tileHintActive]} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
      {active ? <Check size={ICON_SIZES.xs} color={HUD_BG} style={styles.tileCheck} /> : null}
    </Tappable>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
