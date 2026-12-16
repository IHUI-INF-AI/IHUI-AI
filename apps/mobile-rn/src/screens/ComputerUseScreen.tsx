// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ComputerUseScreen — 云端浏览器操作台(原生)。
 *
 * 对应 Web `/computer-use`:经 ai-service 的 `/api/computer-use/*` 驱动服务端无头浏览器,
 * 打开网址、看截图、列可点元素、点一下、抓正文、关掉。端点经 api 透传(RN 只认 8802)。
 */
import { useCallback, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import {
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { AppImage, Input, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Tone = 'primary' | 'ghost' | 'danger'

interface SnapshotElement {
  ref: number
  tag: string
  role: string
  name: string
  disabled?: boolean
}

interface OpenInfo {
  url: string
  title: string
  status: string
}

export function ComputerUseScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [url, setUrl] = useState('https://www.baidu.com')
  const [opened, setOpened] = useState<OpenInfo | null>(null)
  const [shot, setShot] = useState('')
  const [fullPage, setFullPage] = useState(false)
  const [elements, setElements] = useState<SnapshotElement[]>([])
  const [text, setText] = useState('')
  const [status, setStatus] = useState('浏览器未打开')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusy(false)
    }
  }, [])

  const openPage = useCallback(
    () =>
      run(async () => {
        const target = url.trim()
        if (!target) throw new Error('先填网址')
        const res = await fetchApi<OpenInfo>('/api/computer-use/open', {
          method: 'POST',
          body: JSON.stringify({ url: target }),
        })
        if (!res.success) throw new Error(res.error || '打开失败')
        setOpened(res.data)
        setShot('')
        setText('')
        setElements([])
        setStatus(`已打开：${res.data.title || res.data.url}`)
        const snap = await fetchApi<{ count: number; elements: SnapshotElement[] }>(
          '/api/computer-use/snapshot',
        )
        if (snap.success) setElements(snap.data?.elements ?? [])
      }),
    [run, url],
  )

  const takeScreenshot = useCallback(
    () =>
      run(async () => {
        const qs = fullPage ? '?full_page=true' : ''
        const res = await fetchApi<{ screenshot: string; full_page: boolean }>(
          `/api/computer-use/screenshot${qs}`,
        )
        if (!res.success || !res.data?.screenshot) throw new Error(res.error || '截图失败')
        setShot(`data:image/png;base64,${res.data.screenshot}`)
        setStatus(fullPage ? '已截整页' : '已截当前屏')
      }),
    [run, fullPage],
  )

  const extractText = useCallback(
    () =>
      run(async () => {
        const res = await fetchApi<{ text: string; length: number }>(
          '/api/computer-use/extract-text',
          {
            method: 'POST',
            body: JSON.stringify({}),
          },
        )
        if (!res.success || !res.data) throw new Error(res.error || '抓取失败')
        setText(res.data.text || '（页面没有可读正文）')
        setStatus(`已抓取正文 ${res.data.length} 字`)
      }),
    [run],
  )

  const clickElement = useCallback(
    (el: SnapshotElement) =>
      run(async () => {
        const res = await fetchApi<{ ok: boolean }>('/api/computer-use/click', {
          method: 'POST',
          body: JSON.stringify({ ref: el.ref }),
        })
        if (!res.success) throw new Error(res.error || '点击失败')
        setStatus(`已点击：${el.name || el.role || el.tag}`)
        setShot('')
      }),
    [run],
  )

  const closeBrowser = useCallback(
    () =>
      run(async () => {
        const res = await fetchApi<{ ok: boolean }>('/api/computer-use/close', {
          method: 'POST',
          body: JSON.stringify({}),
        })
        setOpened(null)
        setShot('')
        setElements([])
        setText('')
        setStatus(res.success ? '浏览器已关闭' : '关闭失败')
      }),
    [run],
  )

  const actionStyle = (tone: Tone) => {
    if (tone === 'primary')
      return [
        styles.action,
        // r3-cta-exempt: tone 助手与 actionText 同按 primary 成对(→ tk.brand.ctaForeground),函数式配色判据够不着 until 2027-02-14
        { borderWidth: 1, backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
      ]
    if (tone === 'danger')
      return [
        styles.action,
        { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.danger.DEFAULT },
      ]
    return [
      styles.action,
      { borderWidth: 1, backgroundColor: tk.surface.muted, borderColor: tk.stroke.default },
    ]
  }
  const actionText = (tone: Tone) =>
    tone === 'primary'
      ? tk.brand.ctaForeground
      : tone === 'danger'
        ? tk.danger.DEFAULT
        : tk.text.primary

  return (
    <PageShell
      title="云端浏览器"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          服务端开一个无头浏览器替你跑：打开网页、看截图、点元素、抓正文。手上没有电脑时也能查页面。
        </Text>

        <Input
          plain
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="https://…"
          placeholderTextColor={tk.text.tertiary}
          style={[
            styles.input,
            {
              borderWidth: 1,
              backgroundColor: tk.surface.inputBg,
              borderColor: tk.stroke.field,
              color: tk.text.primary,
            },
          ]}
        />

        <View style={styles.row}>
          <Tappable disabled={busy} onPress={() => void openPage()} style={actionStyle('primary')}>
            <Text style={{ color: actionText('primary') }}>{busy ? '处理中…' : '打开'}</Text>
          </Tappable>
          <Tappable
            disabled={busy}
            onPress={() => void takeScreenshot()}
            style={actionStyle('ghost')}
          >
            <Text style={{ color: actionText('ghost') }}>截图</Text>
          </Tappable>
          <Tappable
            disabled={busy}
            onPress={() => setFullPage((v) => !v)}
            style={actionStyle('ghost')}
          >
            <Text style={{ color: actionText('ghost') }}>{fullPage ? '整页 ✓' : '整页'}</Text>
          </Tappable>
        </View>

        <View style={styles.row}>
          <Tappable disabled={busy} onPress={() => void extractText()} style={actionStyle('ghost')}>
            <Text style={{ color: actionText('ghost') }}>抓正文</Text>
          </Tappable>
          <Tappable
            disabled={busy}
            onPress={() => void closeBrowser()}
            style={actionStyle('danger')}
          >
            <Text style={{ color: actionText('danger') }}>关闭</Text>
          </Tappable>
        </View>

        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>{status}</Text>

        {error ? (
          <View
            style={[
              styles.banner,
              { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.danger.DEFAULT },
            ]}
          >
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}

        {opened ? (
          <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
            {opened.title || '（无标题）'} · {opened.url}
          </Text>
        ) : null}

        {shot ? (
          <View
            style={[
              styles.card,
              { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
            ]}
          >
            <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>截图</Text>
            <AppImage
              source={{ uri: shot }}
              resizeMode="contain"
              style={[styles.shot, { borderWidth: 1, borderColor: tk.stroke.default }]}
            />
          </View>
        ) : null}

        {elements.length ? (
          <View
            style={[
              styles.card,
              { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
            ]}
          >
            <Text
              style={{
                color: tk.text.primary,
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
                fontWeight: FONT_WEIGHTS.semibold,
              }}
            >
              可点元素（{elements.length}）
            </Text>
            {elements.slice(0, 40).map((el) => (
              <Tappable
                key={el.ref}
                disabled={busy || el.disabled}
                onPress={() => void clickElement(el)}
                style={[styles.item, { borderWidth: 1, borderColor: tk.stroke.field }]}
              >
                <Text
                  style={{
                    color: el.disabled ? tk.text.tertiary : tk.text.primary,
                    flex: 1,
                    fontSize: rnType.caption.size,
                  }}
                >
                  {el.name || el.role || el.tag}
                </Text>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  #{el.ref}
                </Text>
              </Tappable>
            ))}
          </View>
        ) : null}

        {text ? (
          <View
            style={[
              styles.card,
              { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
            ]}
          >
            <Text
              style={{
                color: tk.text.primary,
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
                fontWeight: FONT_WEIGHTS.semibold,
              }}
            >
              页面正文
            </Text>
            <Text
              selectable
              style={{
                color: tk.text.secondary,
                fontSize: rnType.caption.size,
                lineHeight: rnType.caption.lineHeight,
              }}
            >
              {text}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  row: { flexDirection: 'row', gap: rnSpacing.sm },
  action: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    flex: 1,
    paddingVertical: rnSpacing.xs,
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  item: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.popover,
    flexDirection: 'row',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  shot: { borderRadius: rnRadius.md, height: 320, width: '100%' },
  banner: { borderRadius: rnRadiusFor.popover, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
