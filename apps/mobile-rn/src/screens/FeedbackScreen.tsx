// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端 Feedback 包装器 — 注入 t + onBack(navigation.goBack)+ onSubmit(fetchApi)+ onPickImages(选图上传)。
 * 渲染共享 FeedbackScreen(@ihui/rn-app),平台无关 UI 由共享层负责。
 *
 * 问题截图(对齐 Uniapp fankui「最多9张」):
 * - 选图:expo-image-picker 相册多选(剩余数量)
 * - 上传:uploadFileMultipart 拿 CDN URL(对齐原 fankui 选图后 request 上传)
 * - 提交:payload.filePath = images.join(',')(对齐原 submitData.filePath = filePaths.join(','))
 *   注:后端 POST /feedbacks 尚未接收 filePath 字段(schema 无 additionalProperties:false,
 *   未知字段被 fastify 忽略,不报错);后端 feedbacks 表加 file_path 字段后即可持久化。
 */
import { t as tStatic } from '../i18n'
import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import * as ImagePicker from '@/platform/image-picker'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { FeedbackScreen as SharedFeedbackScreen } from '@ihui/rn-app'
import { fetchApi, uploadFileMultipart } from '@ihui/api-client'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import type { FeedbackSubmitPayload } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 问题截图最多张数(对齐 Uniapp fankui「最多9张」) */
const MAX_IMAGES = 9

export function FeedbackScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const insets = useSafeAreaInsets()

  const handleSubmit = async (payload: FeedbackSubmitPayload): Promise<boolean> => {
    try {
      const body: Record<string, string | undefined> = {
        type: payload.type,
        content: payload.content,
        contact: payload.contact,
        // 对齐原 submitData.filePath = filePaths.join(',');后端加 file_path 字段后持久化
        filePath:
          payload.images && payload.images.length > 0 ? payload.images.join(',') : undefined,
      }
      const res = await fetchApi('/feedbacks', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      return res.success
    } catch {
      return false
    }
  }

  /** 选图并上传(对齐 Uniapp fankui uploadImage:chooseImage → request 上传 → push filePaths) */
  const handlePickImages = async (): Promise<string[]> => {
    // 系统 Photo Picker 不需要相册全量权限,直接拉起即可
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_IMAGES,
      quality: 0.8,
    })
    if (result.canceled) return []
    const urls: string[] = []
    for (const asset of result.assets) {
      try {
        const up = await uploadFileMultipart({
          uri: asset.uri,
          type: asset.mimeType ?? 'image/jpeg',
          name: asset.fileName ?? `feedback-${Date.now()}.jpg`,
        })
        if (up.success && up.data?.path) urls.push(up.data.path)
      } catch {
        // 单张上传失败跳过,不阻塞其余
      }
    }
    return urls
  }

  return (
    <View style={styles.container}>
      <SharedFeedbackScreen
        t={t}
        onSubmit={handleSubmit}
        onBack={() => navigation.goBack()}
        onPickImages={handlePickImages}
        colorScheme={resolvedTheme}
      />
      {/* 反馈记录入口(孤儿路由修复:FeedbackHistory 注册无入口,由反馈页补挂)
          守门 131 改型:historyBtn 无边距、内容自定高 ⇒ 外层不设 style(通栏宽/命中盒不变),
          行盒 + pressed 淡出落内层数组形态。
          2026-11-30 真机:这个入口整条落在 Android 手势导航条后面,文字能看见,
          点按被系统手势区拦掉,路由永远进不去 ⇒ 补 bottom safe-area inset。 */}
      <Pressable
        onPress={() => navigation.navigate('FeedbackHistory')}
        accessibilityRole="button"
        accessibilityLabel={t('feedbackHistory.title')}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.historyBtn,
              { paddingBottom: rnSpacing['md-loose'] + insets.bottom },
              pressed ? styles.historyBtnPressed : null,
            ]}
          >
            <Text style={styles.historyBtnText}>{tStatic('uiText.viewFeedbackHistory')}</Text>
          </View>
        )}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  historyBtn: {
    paddingVertical: rnSpacing['md-loose'],
    paddingHorizontal: rnSpacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyBtnPressed: {
    opacity: 0.7,
  },
  historyBtnText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brandAccent.deep,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
