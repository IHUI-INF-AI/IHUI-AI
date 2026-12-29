// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端「AI 拍照批改」薄壳 —— 承载 web /edu-ai/marking。
 *
 * 分工:
 * - 画面全部委托共享屏 `packages/app/src/features/edu-ai/EduAiMarkingScreen.tsx`;
 * - 本文件只管平台侧:拍照/相册(expo-image-picker)、上传(/api/files/upload/form →公开 URL)、
 *   模型清单(/api/ai-marking/models)、批改请求(/api/ai-marking/grade,走 API 代理)。
 *
 * 输入条直接复用全端共用 AI 输入框 `components/InputArea`(Home/对话同款):
 * 图片缩略图、拍照/相册(AddPanel)、模型选择芯片全部由它承载,不另造第二套输入 UI。
 * 产品定案:分数只能由 AI 生成,页面不提供任何手工填分入口。
 */
import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Tappable, Button } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Camera, Check, Images, Sparkles } from 'lucide-react-native'
import { fetchApi, uploadFileBase64, uploadFileMultipart } from '@ihui/api-client'
import { resolveStoredFileUrl } from '../lib/api-asset-url'
import { ICON_SIZES, rnRadiusFor, rnType, rnSpacing } from '@ihui/design-tokens'
import {
  EduAiMarkingScreen as SharedEduAiMarkingScreen,
  type EduAiMarkingResult,
} from '@ihui/rn-app'
import { InputArea, type InputImageItem } from '../components/InputArea'
import { AddPanel } from '../components/AddPanel'
import { BottomPops } from '../components/BottomPops'
import { EduAiMarkingInsight } from '../components/EduAiMarkingInsight'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import type { RootStackParamList } from '../navigation/RootNavigator'
import * as ImagePicker from '@/platform/image-picker'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface VisionModel {
  id: string
  name: string
}

interface LocalPhoto {
  id: string
  localUri: string
  /**
   * picker 直接给出的 JPEG base64(2026-12-11 修):
   * expo SDK 57 的全局 fetch 是 expo/fetch,其 FormData 转换不支持 RN 旧的
   * `{uri,type,name}` 文件对象(抛 Unsupported FormDataPart implementation),
   * 因此 RN 端优先走 base64 上传通道(/api/files/upload/base64)。
   */
  base64?: string
  /** 上传后拿到的公开 URL;提交时如缺失则现场补传 */
  url?: string
}

const MAX_PHOTOS = 6
const GRADE_TIMEOUT_MS = 120_000

export function EduAiMarkingScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()

  const [subject, setSubject] = useState('')
  const [maxScore, setMaxScore] = useState('100')
  const [text, setText] = useState('')
  const [photos, setPhotos] = useState<LocalPhoto[]>([])
  const [models, setModels] = useState<VisionModel[]>([])
  const [model, setModel] = useState<string | null>(null)
  const [modelSheet, setModelSheet] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [grading, setGrading] = useState(false)
  const [result, setResult] = useState<EduAiMarkingResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dockHeight, setDockHeight] = useState(0)
  // 2026-12-22 批改闭环:批改 / 批改记录 / 学情分析 / 学业报告(与 Web 页签同口径)
  const [tab, setTab] = useState<'grade' | 'history' | 'analysis' | 'report'>('grade')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await fetchApi<{ models?: VisionModel[]; default?: string | null }>(
        '/api/ai-marking/models',
      )
      if (cancelled || !res.success) return
      const payload = res.data as { models?: VisionModel[] } | undefined
      const list = Array.isArray(payload?.models) ? payload.models : []
      setModels(list.filter((m) => typeof m?.id === 'string' && m.id.length > 0))
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const pickPhoto = useCallback(
    async (source: 'camera' | 'album') => {
      if (photos.length >= MAX_PHOTOS) {
        setError(t('eduMarking.maxPhotos'))
        return
      }
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync()
        if (!permission.granted) {
          setError(t('eduMarking.cameraDenied'))
          return
        }
      }
      const picked =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.8,
              base64: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.8,
              base64: true,
            })
      if (picked.canceled) return
      const asset = picked.assets?.[0]
      if (!asset?.uri) return
      setError(null)
      setPhotos((prev) =>
        prev.length >= MAX_PHOTOS
          ? prev
          : [
              ...prev,
              {
                id: `${Date.now()}-${prev.length}`,
                localUri: asset.uri,
                base64: asset.base64 ?? undefined,
              },
            ],
      )
    },
    [photos.length, t],
  )

  /** 逐张补传,返回可用 URL 列表;任何一张失败即整体失败(不拿残缺图片去批改) */
  const ensureUploaded = useCallback(async (): Promise<string[] | null> => {
    const urls: string[] = []
    for (const photo of photos) {
      if (photo.url) {
        urls.push(photo.url)
        continue
      }
      // 2026-12-11 修:expo SDK 57 全局 fetch 的 FormData 不支持 RN 旧文件对象,
      // picker 给了 base64 时走 base64 通道;拿不到 base64 才回退 multipart(web 端仍走 multipart)。
      if (photo.base64) {
        const b64 = await uploadFileBase64({
          base64: photo.base64,
          filename: `homework_${photo.id}.jpg`,
          mime: 'image/jpeg',
        })
        if (!b64.success) {
          setError(`${t('eduMarking.uploadFailed')}: ${b64.error}`)
          return null
        }
        const path = b64.data.file.path
        const url = resolveStoredFileUrl(path)
        urls.push(url)
        setPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, url } : p)))
        continue
      }
      const uploaded = await uploadFileMultipart({
        uri: photo.localUri,
        type: 'image/jpeg',
        name: `homework_${photo.id}.jpg`,
      })
      if (!uploaded.success) {
        setError(`${t('eduMarking.uploadFailed')}: ${uploaded.error}`)
        return null
      }
      const url = resolveStoredFileUrl(uploaded.data.path)
      urls.push(url)
      setPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, url } : p)))
    }
    return urls
  }, [photos, t])

  const submit = useCallback(async () => {
    if (grading) return
    const note = text.trim()
    if (photos.length === 0 && !note) {
      setError(t('eduMarking.needInput'))
      return
    }
    setGrading(true)
    setError(null)
    setResult(null)
    const urls = await ensureUploaded()
    if (!urls) {
      setGrading(false)
      return
    }
    const body: Record<string, unknown> = {
      images: urls.length > 0 ? urls : undefined,
      // 图片承载作答,输入文字当“题目要求/补充说明”传给后端(question),不冒充学生答案
      question: note || undefined,
      subject: subject.trim() || undefined,
      maxScore: Number(maxScore) || undefined,
      model: model ?? undefined,
    }
    const res = await fetchApi<EduAiMarkingResult>('/api/ai-marking/grade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      timeoutMs: GRADE_TIMEOUT_MS,
    })
    setGrading(false)
    if (!res.success) {
      setError(res.error || t('eduMarking.failed'))
      return
    }
    setResult(res.data)
    setText('')
  }, [ensureUploaded, grading, maxScore, model, photos.length, subject, t, text])

  const modelActive = models.find((m) => m.id === model) ?? null
  const inputImages: InputImageItem[] = photos.map((p) => ({
    id: p.id,
    url: p.localUri,
    type: 'image',
  }))

  return (
    <View style={styles.root}>
      <SharedEduAiMarkingScreen
        t={t}
        colorScheme={resolvedTheme}
        onBack={() => navigation.goBack()}
        subject={subject}
        onSubjectChange={setSubject}
        maxScore={maxScore}
        onMaxScoreChange={setMaxScore}
        grading={grading}
        result={result}
        error={error}
        bottomInset={tab === 'grade' ? dockHeight : 0}
        tab={tab}
        onTabChange={setTab}
        extraContent={tab === 'grade' ? undefined : <EduAiMarkingInsight tab={tab} />}
        composer={
          tab === 'grade' ? (
            <View
              style={styles.dock}
              onLayout={(e) => {
                const height = Math.round(e.nativeEvent.layout.height)
                setDockHeight((prev) => (prev === height ? prev : height))
              }}
            >
              {/* 2026-12-11 真机改版:拍照/相册做成直达主按钮。
                此前只有输入条「+」里的 AddPanel 一条路 —— 批改页的核心动作被藏在二级
                面板里,而 AddPanel 在 Android 原生 Modal 内的触摸命中曾整体错位(已修),
                用户点三下才可能出图。Web 端批改页本就是「直接选文件」,RN 以此对齐。 */}
              <View style={styles.quickPickRow}>
                <Button
                  variant="tertiary"
                  size="default"
                  style={styles.quickPickBtn}
                  onPress={() => void pickPhoto('camera')}
                  accessibilityRole="button"
                  accessibilityLabel={t('eduMarking.camera')}
                >
                  <Camera size={ICON_SIZES.md} color={tokens.text.primary} />
                  <Text style={styles.quickPickLabel}>{t('eduMarking.camera')}</Text>
                </Button>
                <Button
                  variant="tertiary"
                  size="default"
                  style={styles.quickPickBtn}
                  onPress={() => void pickPhoto('album')}
                  accessibilityRole="button"
                  accessibilityLabel={t('eduMarking.album')}
                >
                  <Images size={ICON_SIZES.md} color={tokens.text.primary} />
                  <Text style={styles.quickPickLabel}>{t('eduMarking.album')}</Text>
                </Button>
              </View>
              <InputArea
                variant="ai-home"
                value={text}
                onChangeText={setText}
                placeholder={t('eduMarking.inputPlaceholder')}
                onSubmit={() => void submit()}
                loading={grading}
                sendLabel={t('eduMarking.gradeBtn')}
                images={inputImages}
                // 2026-12-11 真机缺陷修复:InputArea 的 canSend 默认要求文本非空,
                // 批改页「只选图不打字」是主用法 —— 少这一条时用户选完图点「批改」
                // 按钮完全无反应(按钮已被 disabled),真机上卡在最后一公里。
                extraCanSend={photos.length > 0}
                onImageRemove={(index) => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                onPlusToggle={() => setPanelOpen((prev) => !prev)}
                plusActive={panelOpen}
                onOpenModelSelect={() => setModelSheet(true)}
                selectedModelName={modelActive?.name ?? null}
                onClearModel={() => setModel(null)}
              />
            </View>
          ) : null
        }
      />

      <AddPanel
        visible={panelOpen}
        onClose={() => setPanelOpen(false)}
        items={[
          {
            key: 'camera',
            label: t('eduMarking.camera'),
            icon: <Camera size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
            onPress: () => void pickPhoto('camera'),
          },
          {
            key: 'album',
            label: t('eduMarking.album'),
            icon: <Images size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
            onPress: () => void pickPhoto('album'),
          },
        ]}
      />

      <BottomPops
        visible={modelSheet}
        onClose={() => setModelSheet(false)}
        title={t('eduMarking.modelPick')}
      >
        <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
          <ModelRow
            label={t('eduMarking.modelAuto')}
            selected={model === null}
            onPress={() => {
              setModel(null)
              setModelSheet(false)
            }}
            auto
          />
          {models.map((item) => (
            <ModelRow
              key={item.id}
              label={item.name || item.id}
              selected={model === item.id}
              onPress={() => {
                setModel(item.id)
                setModelSheet(false)
              }}
            />
          ))}
        </ScrollView>
      </BottomPops>
    </View>
  )
}

function ModelRow({
  label,
  selected,
  onPress,
  auto = false,
}: {
  label: string
  selected: boolean
  onPress: () => void
  auto?: boolean
}) {
  return (
    <Tappable
      style={[styles.modelRow, selected ? styles.modelRowSelected : null]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Sparkles
        size={ICON_SIZES.sm}
        color={selected ? tokens.brand.ctaForeground : tokens.text.secondary}
      />
      <Text
        style={[
          styles.modelLabel,
          auto && !selected ? styles.modelLabelAuto : null,
          selected ? styles.modelLabelSelected : null,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {selected ? <Check size={ICON_SIZES.md} color={tokens.brand.ctaForeground} /> : null}
    </Tappable>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  dock: {
    position: 'absolute',
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
  },
  quickPickRow: {
    flexDirection: 'row',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.md,
    paddingBottom: rnSpacing.xs,
  },
  quickPickBtn: {
    flex: 1,
    gap: rnSpacing.xs,
  },
  quickPickLabel: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
  },
  sheetList: { flexGrow: 0 },
  sheetListContent: { gap: rnSpacing.xs },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing.md,
    borderRadius: rnRadiusFor.card,
  },
  modelRowSelected: { backgroundColor: tokens.brand.cta },
  modelLabel: {
    flex: 1,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
  },
  modelLabelAuto: { color: tokens.text.secondary },
  modelLabelSelected: { color: tokens.brand.ctaForeground },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
