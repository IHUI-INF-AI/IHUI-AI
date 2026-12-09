// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 功能门户(M4 方案,2026-08-26)
 *
 * 背景:移动端无法原生实现的复杂功能域(edu-ai/教务家长/开发者平台/自媒体/知识图谱/模型管理)
 * 通过本门户按细分 URL 打开 WebViewScreen(替代此前"网页版"整站入口)。
 * 数据源:packages/shared/src/constants/web-portal.ts(经 lib/webview-portal-config.ts 绑底座,
 * 两端同源,清单只许那一份 —— 本端不得再抄第二份)。
 */
// 平台特有:依赖 RN react-native 原语(ScrollView/Pressable)与本端 WebView 路由容器,不适合共享。
import { rnSpacing, rnType } from '@ihui/design-tokens'
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { NavBar } from '../components/NavBar'
import { WEB_PORTAL_SECTIONS, buildWebUrl, type WebPortalEntry } from '../lib/webview-portal-config'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { NavChrome } from '../components/NavChrome'
import { tokens } from '../theme/active-tokens'
import { Tappable } from '@ihui/ui-native'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 展开的分组 titleKey 集合(默认全部展开,便于发现) */
const DEFAULT_EXPANDED: readonly string[] = WEB_PORTAL_SECTIONS.map((s) => s.titleKey)

export function WebPortalScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(DEFAULT_EXPANDED))

  /** 语言包未覆盖时回落中文兜底,避免把 titleKey 原样上屏(新增分组无需五语言同步) */
  const labelOrFallback = (titleKey: string, fallbackLabel: string) => {
    const label = t(titleKey)
    return !label || label === titleKey ? fallbackLabel : label
  }

  const toggleSection = (titleKey: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(titleKey)) next.delete(titleKey)
      else next.add(titleKey)
      return next
    })
  }

  const openEntry = (entry: WebPortalEntry) => {
    navigation.navigate('WebView', {
      url: buildWebUrl(entry),
      title: labelOrFallback(entry.titleKey, entry.fallbackLabel),
    })
  }

  const dark = resolvedTheme === 'dark'

  return (
    <View className={`flex-1 ${dark ? 'bg-neutral-900' : 'bg-white'}`}>
      <NavChrome>
        <NavBar title={t('webViewPortal.title')} onBack={() => navigation.goBack()} />
      </NavChrome>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: rnSpacing.md, paddingBottom: rnSpacing['3xl'] }}
      >
        <Text className={`mb-3 ${dark ? 'text-neutral-400' : 'text-gray-500'}`} style={{ fontSize: rnType.bodySm.size }}>
          {t('webViewPortal.hint')}
        </Text>
        {WEB_PORTAL_SECTIONS.map((section) => {
          const isOpen = expanded.has(section.titleKey)
          return (
            <View key={section.titleKey} className="mb-3">
              <Tappable
                onPress={() => toggleSection(section.titleKey)}
                accessibilityRole="button"
                className={`flex-row items-center justify-between rounded-lg px-4 py-3 ${
                  dark ? 'bg-neutral-800' : 'bg-gray-50'
                }`}
              >
                <Text
                  className={`font-semibold ${dark ? 'text-neutral-100' : 'text-gray-900'}`}
                  style={{ fontSize: rnType.strong.size }}
                >
                  {labelOrFallback(section.titleKey, section.fallbackLabel)}
                </Text>
                <View className="flex-row items-center">
                  <Text
                    className={`mr-1.5 ${dark ? 'text-neutral-500' : 'text-gray-400'}`}
                    style={{ fontSize: rnType.label.size }}
                  >
                    {section.entries.length}
                  </Text>
                  {isOpen ? (
                    <ChevronUp size={14} color={tokens.text.secondary} />
                  ) : (
                    <ChevronDown size={14} color={tokens.text.secondary} />
                  )}
                </View>
              </Tappable>
              {isOpen ? (
                <View className="mt-1 gap-1">
                  {section.entries.map((entry) => (
                    <Tappable
                      key={entry.key}
                      onPress={() => openEntry(entry)}
                      accessibilityRole="button"
                      className={`flex-row items-center justify-between rounded-lg px-4 py-2.5 ${
                        dark ? 'bg-neutral-800/60' : 'bg-white'
                      } border ${dark ? 'border-neutral-700' : 'border-gray-200'}`}
                    >
                      <Text
                        className={`flex-1 ${dark ? 'text-neutral-200' : 'text-gray-800'}`}
                        style={{ fontSize: rnType.body.size }}
                      >
                        {labelOrFallback(entry.titleKey, entry.fallbackLabel)}
                      </Text>
                      {/* 行尾与小程序端同形:chevron-right 矢量图标;path 只进跳转 URL,不上屏 */}
                      <ChevronRight size={16} color={tokens.text.secondary} />
                    </Tappable>
                  ))}
                </View>
              ) : null}
            </View>
          )
        })}
      </ScrollView>
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
