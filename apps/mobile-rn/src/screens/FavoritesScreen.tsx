// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Favorites 路由(mobile-rn 端 wrapper):收藏列表 —— 全站唯一收藏页。
 *
 * 2026-10-28 跨端重复屏合并:本路由渲染共享层唯一一枚 FavoriteScreen、复用同一份模型
 * useFavoriteScreenModel,不再自带第二套取数与渲染。2026-12-17 起 Favorite 旧路由已并入
 * 本路由;旧 wrapper 上的 AiAskScope 同步迁到这里,保证「问 AI」入口不随路由合并丢失,
 * 也让分类筛选/删除/点击详情继续只走一份实现。
 */
import { useMemo } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { AiAskScope, FavoriteScreen as SharedFavoriteScreen } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useFavoriteScreenModel } from './useFavoriteScreenModel'

export function FavoritesScreen() {
  const model = useFavoriteScreenModel()
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const { t } = useI18n()
  const askScope = useMemo(
    () => ({
      label: t('common.askAi'),
      onAskAi: () =>
        navigation.navigate('Chat', {
          autoSendPrompt: '帮我梳理「我的收藏」里保存的内容，并给出下一步建议。',
        }),
    }),
    [navigation, t],
  )
  return (
    <AiAskScope value={askScope}>
      <SharedFavoriteScreen {...model} colorScheme={model.colorScheme} onRetry={model.onRetry} />
    </AiAskScope>
  )
}
