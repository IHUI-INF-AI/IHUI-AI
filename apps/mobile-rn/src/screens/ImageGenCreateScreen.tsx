// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenan
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { rnRadius, rnSpacing } from '@ihui/design-tokens'

import { useState } from 'react'
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { appAlert } from '../components/BottomPops'
import { NavChrome } from '../components/NavChrome'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import * as FileSystem from '@/platform/fs'
import * as MediaLibrary from '@/platform/media-library'
import { generateImage, resolveFileUrl } from '@ihui/api-client'
import type { ImageGenResult } from '@ihui/types'
import { getRnTokens } from '@ihui/design-tokens'
import { useI18n } from '../i18n'
import { useUiTextField } from '../lib/use-ui-text-field'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { BackChevron, TextField } from '@ihui/rn-app'
import { toFriendlyOr } from '@ihui/shared/utils'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const SIZES: ReadonlyArray<{ value: string; labelKey: string }> = [
  { value: '1024x1024', labelKey: 'imageGen.sizeSquare' },
  { value: '1024x1792', labelKey: 'imageGen.sizePortrait' },
  { value: '1792x1024', labelKey: 'imageGen.sizeLandscape' },
]

/**
 * 文生图生成(M3 补齐:web /image-gen 生成页的移动端原生入口)。
 * 数据源:POST /api/image-gen/generate;保存走 FileSystem 下载 + MediaLibrary 入库。
 */
export function ImageGenCreateScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = getRnTokens(resolvedTheme)
  const navigation = useNavigation<NavigationProp>()
  const [prompt, setPrompt] = useState('')
  useUiTextField({
    label: t('imageGen.promptPlaceholder'),
    value: prompt,
    setValue: setPrompt,
    multiline: true,
  })
  const [size, setSize] = useState('1024x1024')
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<ImageGenResult | null>(null)
  const [saving, setSaving] = useState(false)

  const dark = resolvedTheme === 'dark'

  const onGenerate = async () => {
    if (!prompt.trim()) {
      appAlert(t('imageGen.promptRequired'))
      return
    }
    setGenerating(true)
    setResult(null)
    try {
      const res = await generateImage({ prompt: prompt.trim(), size })
      if (!res.success || !res.data?.imageUrl) throw new Error(res.error)
      setResult(res.data)
    } catch (e) {
      // 503「图像生成能力未接通」的服务端 message 经 fetchApi 取 body.message 优先透出,
      // 这里原样上屏(机主 2026-10-18 拍板「显式报未接通」);旧写法把原因静默吞成通用文案,
      // 用户分不清「参数错/未接通/网络断」。取不到才回退通用文案。
      appAlert(toFriendlyOr(e, t('imageGen.genFailed')))
    } finally {
      setGenerating(false)
    }
  }

  const onSave = async () => {
    if (!result?.imageUrl) return
    setSaving(true)
    try {
      const perm = await MediaLibrary.requestPermissionsAsync()
      if (!perm.granted) {
        appAlert(t('imageGen.needPermission'))
        return
      }
      const filename = `imagegen_${Date.now()}.png`
      const destFile = new FileSystem.File(FileSystem.Paths.cache, filename)
      const downloaded = await FileSystem.File.downloadFileAsync(
        resolveFileUrl(result.imageUrl),
        destFile,
        {
          idempotent: true,
        },
      )
      await MediaLibrary.saveToLibraryAsync(downloaded.uri)
      appAlert(t('imageGen.saveSuccess'))
    } catch {
      appAlert(t('imageGen.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <View className={`flex-1 ${dark ? 'bg-neutral-900' : 'bg-white'}`}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <NavChrome>
          <View className="flex-row items-center justify-between px-4 pb-2 pt-3">
            <BackChevron
              onPress={() => navigation.goBack()}
              label={t('common.back')}
              colorScheme={resolvedTheme}
            />
            <Text
              className="text-base font-medium"
              style={{ color: getRnTokens(resolvedTheme).text.primary }}
            >
              {t('imageGen.createTitle')}
            </Text>
            <View className="w-8" />
          </View>
        </NavChrome>

        <ScrollView
          contentContainerStyle={{ padding: rnSpacing.lg }}
          keyboardShouldPersistTaps="handled"
        >
          {/* G-978007:TextInput → 共享 TextField(聚焦墨档描边,亮纯黑/暗纯白);聚焦只换色
            不改描边宽度(变粗会压缩内容区令文字与换行位置跳动;同型位移 2026-10-20 在登录框真机实测) */}
          <TextField
            colorScheme={resolvedTheme}
            value={prompt}
            onChangeText={setPrompt}
            placeholder={t('imageGen.promptPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            className="min-h-[96px] rounded-md border border-gray-200 p-3 text-sm dark:border-neutral-700 dark:text-neutral-100"
          />

          {/* 尺寸 chips */}
          <View className="mt-3 flex-row gap-2">
            {SIZES.map((item) => {
              const active = size === item.value
              return (
                <TouchableOpacity
                  key={item.value}
                  onPress={() => setSize(item.value)}
                  className={`rounded-md px-3 py-1.5 ${active ? 'bg-orange-600' : 'bg-gray-100 dark:bg-neutral-800'}`}
                >
                  <Text
                    className={`text-xs ${active ? 'text-white' : 'text-gray-600 dark:text-neutral-300'}`}
                  >
                    {t(item.labelKey)}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          <TouchableOpacity
            onPress={() => void onGenerate()}
            disabled={generating}
            className={`mt-4 items-center rounded-md py-3 ${generating ? 'bg-orange-400' : 'bg-orange-600'}`}
          >
            <Text className="text-sm font-medium text-white">
              {generating ? t('imageGen.generating') : t('imageGen.generate')}
            </Text>
          </TouchableOpacity>

          {result?.imageUrl ? (
            <View className="mt-4">
              <Image
                source={{ uri: resolveFileUrl(result.imageUrl) }}
                style={{ width: '100%', aspectRatio: 1, borderRadius: rnRadius.lg }}
                resizeMode="cover"
              />
              {/* revisedPrompt 是死字段(后端零产出通路,见 @ihui/types 的 ImageGenResult 注记)
                ⇒ 死渲染腿于 2026-10-23 撤除,与 web /image-gen 同批;接通日两端一起改回。 */}
              <TouchableOpacity
                onPress={() => void onSave()}
                disabled={saving}
                className="mt-3 items-center rounded-md border border-gray-200 py-2.5 dark:border-neutral-600"
              >
                <Text className="text-sm text-gray-600 dark:text-neutral-300">
                  {saving ? t('common.loading') : t('imageGen.saveToAlbum')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
