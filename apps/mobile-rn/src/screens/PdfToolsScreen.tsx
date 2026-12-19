// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenan
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, ShareButton } from '@ihui/ui-native'
import { useShare } from '../share/share-service'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import * as DocumentPicker from '@/platform/document-picker'
import * as FileSystem from '@/platform/fs'
import { convertFileToMarkdown, uploadFileBase64 } from '@ihui/api-client'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { BrandHero, PageShell } from '@ihui/rn-app'
import {
  fileExtOf,
  mimeOfExt,
  toFriendlyOr,
  MARKDOWN_CONVERT_EXTS,
  UPLOADABLE_EXTS,
} from '@ihui/shared/utils'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 选择器只承诺“既能转 Markdown、又能过统一上传白名单”的交集;
 * xlsm 这类转换器支持但主上传白名单故意不收的档不得出现在选择器里。
 */
const CONVERT_UPLOAD_EXTS = [...MARKDOWN_CONVERT_EXTS].filter((ext) => UPLOADABLE_EXTS.has(ext))
const CONVERT_MIMES = CONVERT_UPLOAD_EXTS.map((ext) => mimeOfExt(ext)).filter(Boolean)

const MAX_SIZE = 10 * 1024 * 1024

/**
 * PDF/文档转 Markdown(M3 补齐:web 文件转换能力的移动端原生入口)。
 * 流程:系统文档选择器 → base64 读取 → POST /files/upload/base64(白名单+10MB)
 * → POST /files/:id/convert-markdown → 结果可分享/复制。
 */
export function PdfToolsScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const share = useShare()
  const navigation = useNavigation<NavigationProp>()
  const [fileName, setFileName] = useState('')
  const [converting, setConverting] = useState(false)
  const [markdown, setMarkdown] = useState('')
  const [outName, setOutName] = useState('')

  const onPick = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: CONVERT_MIMES,
      copyToCacheDirectory: true,
    })
    if (picked.canceled || picked.assets.length === 0) return
    const asset = picked.assets[0]
    if (!asset) return
    const ext = fileExtOf(asset.name)
    if (!CONVERT_UPLOAD_EXTS.includes(ext)) {
      appAlert(t('pdfTools.unsupportedType'))
      return
    }
    const mime = mimeOfExt(ext)
    if (asset.size !== undefined && asset.size > MAX_SIZE) {
      appAlert(t('pdfTools.tooLarge'))
      return
    }

    setFileName(asset.name)
    setMarkdown('')
    setConverting(true)
    try {
      // next-gen FS API:File.base64() 返回 Promise<string>
      const file = new FileSystem.File(asset.uri)
      const base64 = await file.base64()

      const upload = await uploadFileBase64({ base64, filename: asset.name, mime })
      if (!upload.success || !upload.data?.file?.id) {
        throw new Error(upload.error || t('pdfTools.uploadFailed'))
      }

      const converted = await convertFileToMarkdown(upload.data.file.id)
      if (!converted.success || !converted.data) {
        throw new Error(converted.error || t('pdfTools.convertFailed'))
      }
      setMarkdown(converted.data.markdown)
      setOutName(converted.data.fileName)
    } catch (e) {
      appAlert(toFriendlyOr(e, t('pdfTools.convertFailed')))
    } finally {
      setConverting(false)
    }
  }

  const onShare = () => {
    if (markdown) void share({ title: outName || undefined, text: markdown })
  }

  return (
    <PageShell
      style={{ flex: 1 }}
      title={t('pdfTools.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingBottom: rnSpacingFor.pageBottom,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('pdfTools.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text className="text-xs text-muted-foreground">{t('pdfTools.hint')}</Text>

        <Button onPress={() => void onPick()} disabled={converting} className="mt-3">
          {converting ? t('pdfTools.converting') : t('pdfTools.pick')}
        </Button>

        {fileName ? (
          <Text className="mt-2 text-center text-xs text-muted-foreground" numberOfLines={1}>
            {fileName}
          </Text>
        ) : null}

        {markdown ? (
          <View className="mt-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground" numberOfLines={1}>
                {outName}
              </Text>
              <ShareButton
                label={t('pdfTools.share')}
                variant="ghost"
                size="mini"
                onPress={onShare}
              />
            </View>
            <View className="mt-2 border-t border-line-divider pt-2">
              <Text selectable className="text-xs leading-4 text-foreground">
                {markdown}
              </Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
