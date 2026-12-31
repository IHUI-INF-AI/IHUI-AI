// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import React from 'react'
import {
  Pressable as RNPressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
} from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Check, Ellipsis, Keyboard, Power, RotateCw, X } from 'lucide-react-native'
import { Input, Loading } from '@ihui/ui-native'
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
import { HUD_BG, HUD_MUTED, HUD_TEXT, styles } from './native-remote-control-hud-styles'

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

/**
 * 当前 RN 版本（0.86）真机上 Pressable 的 style 回调形态会被忽略（返回数组时样式整体不生效），
 * 这里统一改成状态驱动并压平成静态对象，保证页签/瓦片/退出按钮的描边与底色都能落地。
 */
function Pressable({ style, onPressIn, onPressOut, ...rest }: PressableProps) {
  const [pressed, setPressed] = React.useState(false)
  const resolved = typeof style === 'function' ? style({ pressed }) : style
  return (
    <RNPressable
      {...rest}
      onPressIn={(event) => {
        setPressed(true)
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        setPressed(false)
        onPressOut?.(event)
      }}
      style={StyleSheet.flatten(resolved)}
    />
  )
}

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
            <Pressable
              style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
              onPress={onRetry}
            >
              <RotateCw size={ICON_SIZES.sm} color={HUD_TEXT} />
              <Text style={styles.retryText}>立即重试</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {!panelOpen ? (
        <View style={[styles.topBar, { top: insets.top + 10 }]} pointerEvents="box-none">
          <Pressable
            accessibilityLabel="控制中心"
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            onPress={onOpenPanel}
          >
            <Ellipsis size={ICON_SIZES.lg} color={HUD_TEXT} />
          </Pressable>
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
        <Pressable
          accessibilityLabel="键盘"
          style={({ pressed }) => [
            styles.iconBtn,
            styles.keyboardBtn,
            keyboardOpen && styles.keyboardBtnActive,
            { right: Math.max(insets.right, 10) + 4 },
            pressed && styles.pressed,
          ]}
          onPress={onToggleKeyboard}
        >
          <Keyboard size={ICON_SIZES.lg} color={keyboardOpen ? HUD_BG : HUD_TEXT} />
        </Pressable>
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
          <Pressable
            style={({ pressed }) => [styles.keyBtn, pressed && styles.pressed]}
            onPress={() => sendKey('Enter')}
          >
            <Text style={styles.keyBtnText}>回车</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.keyBtn, pressed && styles.pressed]}
            onPress={() => sendKey('Backspace')}
          >
            <Text style={styles.keyBtnText}>退格</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.keyBtn, pressed && styles.pressed]}
            onPress={onToggleKeyboard}
          >
            <Text style={styles.keyBtnText}>收起</Text>
          </Pressable>
        </View>
      ) : null}

      {panelOpen ? (
        <View style={StyleSheet.absoluteFill}>
          <Pressable style={styles.backdrop} onPress={onClosePanel} />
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
                          ? tokens.success.DEFAULT
                          : tokens.warning.DEFAULT,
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
              <Pressable
                accessibilityLabel="收起控制中心"
                style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
                onPress={onClosePanel}
              >
                <X size={ICON_SIZES.md} color={HUD_TEXT} />
              </Pressable>
            </View>

            <View style={styles.tabs}>
              {TABS.map((item) => {
                const active = tab === item.key
                return (
                  <Pressable
                    key={item.key}
                    style={({ pressed }) => [
                      styles.tab,
                      active && styles.tabActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setTab(item.key)}
                  >
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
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
                  <Pressable
                    style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
                    onPress={togglePrivacy}
                  >
                    <Text style={styles.actionText}>隐私屏（被控电脑黑屏，远控仍可见）</Text>
                    <View style={[styles.pill, privacyOn && styles.pillActive]}>
                      <Text style={[styles.pillText, privacyOn && styles.pillTextActive]}>
                        {privacyOn ? '已开启' : '关闭'}
                      </Text>
                    </View>
                  </Pressable>
                  <Text style={styles.hintText}>
                    当前编码：{stats.width > 0 ? `${stats.width}×${stats.height}` : '等待画面参数'}{' '}
                    · {stats.fps} fps
                  </Text>
                </>
              ) : null}

              {tab === 'tools' ? (
                <>
                  <Text style={styles.sectionTitle}>输入</Text>
                  <Pressable
                    style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
                    onPress={onToggleKeyboard}
                  >
                    <Text style={styles.actionText}>键盘输入</Text>
                    <View style={[styles.pill, keyboardOpen && styles.pillActive]}>
                      <Text style={[styles.pillText, keyboardOpen && styles.pillTextActive]}>
                        {keyboardOpen ? '已展开' : '打开'}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
                    onPress={() => void pushClipboard()}
                  >
                    <Text style={styles.actionText}>粘贴本机剪贴板到电脑</Text>
                    <Text style={styles.actionMeta}>发送</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
                    onPress={toggleClipboardWatch}
                  >
                    <Text style={styles.actionText}>自动同步剪贴板</Text>
                    <View style={[styles.pill, clipboardWatch && styles.pillActive]}>
                      <Text style={[styles.pillText, clipboardWatch && styles.pillTextActive]}>
                        {clipboardWatch ? '已开启' : '关闭'}
                      </Text>
                    </View>
                  </Pressable>
                  <Text style={styles.sectionTitle}>声音</Text>
                  <View style={styles.grid3}>
                    <Tile label="音量 −" onPress={() => sendKey('AudioVolumeDown')} />
                    <Tile label="静音" onPress={() => sendKey('AudioVolumeMute')} />
                    <Tile label="音量 +" onPress={() => sendKey('AudioVolumeUp')} />
                  </View>
                  <Text style={styles.sectionTitle}>更多能力</Text>
                  <Pressable
                    style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
                    onPress={onOpenWebFallback}
                  >
                    <Text style={styles.actionText}>高级功能（网页版：文件传输 / 终端等）</Text>
                    <Text style={styles.actionMeta}>打开</Text>
                  </Pressable>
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

            <Pressable
              style={({ pressed }) => [
                styles.exitBtn,
                confirmExit && styles.exitBtnConfirm,
                pressed && styles.pressed,
              ]}
              onPress={handleExit}
            >
              <Power size={ICON_SIZES.md} color={HUD_TEXT} />
              <Text style={styles.exitText}>
                {confirmExit ? '再点一次确认退出远控' : '退出远控'}
              </Text>
            </Pressable>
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
    <Pressable
      style={({ pressed }) => [
        styles.tile,
        wide && styles.tileWide,
        active && styles.tileActive,
        pressed && styles.pressed,
      ]}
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
    </Pressable>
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
