// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTheme } from '../context/ThemeContext'
import { useCallback, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Hash } from 'lucide-react-native'
import { createCommunityPost } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { PostCreateScreen as SharedPostCreateScreen } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

import { ICON_SIZES, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

type Route = RouteProp<RootStackParamList, 'PostCreate'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function PostCreateScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { circleId, topicName, onPickTopic } = route.params ?? {}
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState(topicName ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // P1(2026-09-04):选话题入口(镜像 miniapp from=create + TOPIC_EVENT 回传,RN 用函数 params)
  const pickTopic = useCallback(() => {
    navigation.navigate('TopicList', {
      from: 'create',
      onPickTopic: (name: string) => {
        onPickTopic?.(name)
        if (name) setTags((prev) => (prev.includes(name) ? prev : prev ? `${prev},${name}` : name))
      },
    })
  }, [navigation, onPickTopic])

  const onSubmit = useCallback(async () => {
    if (!title.trim() || !content.trim()) {
      setError(t('postCreate.required'))
      return
    }
    setSaving(true)
    setError('')
    const res = await createCommunityPost({
      title: title.trim(),
      content: content.trim(),
      circleId,
      tags: tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    })
    setSaving(false)
    if (res.success && res.data) navigation.replace('PostDetail', { id: res.data.id })
    else if (!res.success) setError(apiFailureToText(res, t('postCreate.saveFailed')))
  }, [title, content, tags, circleId, t, navigation])

  return (
    <View style={styles.pickWrap}>
      {/* 守门 131 改型:pickBtn 的「父槽位」属性(alignSelf:flex-start + margin,决定它不占满
          整行、且命中区止于 margin 外沿)留在外层 pickBtnSlot;胶囊可视盒(边框/底色/圆角/
          padding)原样进内层,pressed 淡出覆盖整颗胶囊 —— 与旧函数形态同形同感。 */}
      <Tappable style={styles.pickBtnSlot} onPress={pickTopic} accessibilityRole="button">
        {({ pressed }) => (
          <View style={[styles.pickBtn, pressed ? styles.pickBtnPressed : null]}>
            <Hash size={ICON_SIZES.sm} color={tokens.brand.DEFAULT} />
            <Text style={styles.pickBtnText}>{t('postCreate.pickTopic')}</Text>
          </View>
        )}
      </Tappable>
      <SharedPostCreateScreen
        t={t}
        title={title}
        content={content}
        tags={tags}
        saving={saving}
        error={error}
        onTitleChange={setTitle}
        onContentChange={setContent}
        onTagsChange={setTags}
        onSubmit={onSubmit}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  pickWrap: {
    flex: 1,
    backgroundColor: tokens.surface.bg,
  },
  // 守门 131 改型:槽位档(数值逐字从 pickBtn 搬来,未新增未改动任何数字)。
  pickBtnSlot: {
    alignSelf: 'flex-start',
    marginTop: rnSpacing.sm,
    marginHorizontal: rnSpacing.md,
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.strong,
    backgroundColor: tokens.surface.card,
  },
  pickBtnPressed: {
    opacity: 0.6,
  },
  pickBtnText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.brand.DEFAULT,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
