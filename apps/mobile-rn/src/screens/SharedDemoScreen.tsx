// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { useEffect, useState } from 'react'
import { View, Text, StyleSheet, ScrollView } from 'react-native'
import {
  AboutScreen,
  ProfileScreen,
  SettingsScreen,
  VipCard,
  UserInfoCard,
  BusinessCard,
  AgentCard,
  CourseCard,
  SegmentedTabs,
  tokens,
  ErrorToast,
} from '@ihui/rn-app'
import type {
  SharedMenuSection,
  SharedLocaleOption,
  SharedThemeOption,
  SharedMenuItem,
} from '@ihui/rn-app'
import { BookOpen, Bot, Star } from 'lucide-react-native'
import { getProfile, getUserStatistics, type AuthUser, type UserStatistics } from '@ihui/api-client'
import { useI18n, t as tStatic } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { APP_VERSION } from '../lib/config'

import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { useHostPorts } from '../host/use-host-ports'
import { log } from '@ihui/ui-native'

type Tab = 'about' | 'profile' | 'settings' | 'cards'

/**
 * SharedDemoScreen — RN 端共享组件集成验证页。
 * 引用 packages/app 的 3 个生产级共享组件 + 5 个跨端卡片组件,注入 t 函数 + 真实 API 数据 + 回调。
 * cards tab 的卡片组件演示数据保留(组件长相展示,非业务 mock)。
 */
export function SharedDemoScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [tab, setTab] = useState<Tab>('about')
  const [locale, setLocale] = useState('zh-CN')
  const [theme, setTheme] = useState('system')
  const [notifications, setNotifications] = useState({ push: true, message: true, email: false })
  const [user, setUser] = useState<AuthUser | null>(null)
  const [stats, setStats] = useState<UserStatistics | null>(null)
  const [loading, setLoading] = useState(true)
  const { onNavigate, onToast } = useHostPorts()

  useEffect(() => {
    if (!__DEV__) return
    let cancelled = false
    setLoading(true)
    Promise.all([getProfile(), getUserStatistics()])
      .then(([profileRes, statsRes]) => {
        if (cancelled) return
        if (profileRes.success) setUser(profileRes.data)
        if (statsRes.success) setStats(statsRes.data)
      })
      .catch(() => {
        // 静默处理:loading 置 false,user/stats 仍为 null,UI 走"加载失败"分支
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!__DEV__) return null

  const menuSections: SharedMenuSection[] = [
    {
      title: t('profile.myCourses'),
      items: [{ key: 'courses', label: t('profile.myCourses'), icon: BookOpen }],
    },
    {
      title: t('profile.myFavorites'),
      items: [{ key: 'favorites', label: t('profile.myFavorites'), icon: Star }],
    },
  ]
  const localeOptions: SharedLocaleOption[] = [
    { value: 'zh-CN', label: t('settings.language') },
    { value: 'en', label: 'English' },
    { value: 'ja', label: '日本語' },
    { value: 'ko', label: '한국어' },
    { value: 'zh-TW', label: '繁體中文' },
  ]
  const themeOptions: SharedThemeOption[] = [
    { value: 'light', label: t('settings.theme') },
    { value: 'dark', label: t('settings.theme') },
    { value: 'system', label: t('settings.theme') },
  ]
  const menuItems: SharedMenuItem[] = [
    { key: 'about', label: t('settings.about') },
    { key: 'feedback', label: t('profile.feedback') },
  ]

  return (
    <View style={styles.container}>
      {/* 集成验证页的四格也走全仓唯一分段页签(它是共享组件的活样板,不能自己另立一副脸) */}
      <SegmentedTabs
        testID="shared-demo-switch"
        colorScheme={resolvedTheme}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        style={styles.tabsSwitch}
        items={[
          { id: 'about', label: t('settings.about') },
          { id: 'profile', label: t('profile.title') },
          { id: 'settings', label: t('settings.title') },
          { id: 'cards', label: 'Cards' },
        ]}
      />
      {loading ? <Text style={styles.statusText}>{tStatic('about.loading')}</Text> : null}
      <ErrorToast message={!loading && !user ? tStatic('chat.notes.loadFailShort') : null} />
      {tab === 'about' && (
        <AboutScreen
          t={t}
          onBack={() => setTab('profile')}
          colorScheme={resolvedTheme}
          onNavigate={onNavigate}
          onToast={onToast}
        />
      )}
      {tab === 'profile' && (
        <ProfileScreen
          t={t}
          user={user ?? undefined}
          stats={stats ?? undefined}
          orderCount={5}
          colorScheme={resolvedTheme}
          menuSections={menuSections}
          onNavigate={(key) => log.info('nav:', key)}
          onLogout={() => log.info('logout')}
          onBack={() => setTab('about')}
        />
      )}
      {tab === 'settings' && (
        <SettingsScreen
          t={t}
          user={user ?? undefined}
          locale={locale}
          localeOptions={localeOptions}
          onSelectLocale={(l) => setLocale(l)}
          theme={theme}
          themeOptions={themeOptions}
          onSelectTheme={(th) => setTheme(th)}
          colorScheme={resolvedTheme}
          notifications={notifications}
          onToggleNotification={(k, v) => setNotifications((prev) => ({ ...prev, [k]: v }))}
          onChangePassword={async (o, n) => {
            log.info('pwd:', o, n)
            return true
          }}
          onAlert={(title, msg) => log.info('alert:', title, msg)}
          onConfirm={(_title, _msg, onOk) => onOk()}
          onLogout={() => log.info('logout')}
          menuItems={menuItems}
          onMenuPress={(key) => log.info('menu:', key)}
          appVersion={APP_VERSION}
          onBack={() => setTab('about')}
        />
      )}
      {tab === 'cards' && (
        <ScrollView style={styles.cardsScroll} contentContainerStyle={styles.cardsContent}>
          <Text style={styles.sectionTitle}>{tStatic('uiText.demoVipCard')}</Text>
          <VipCard
            t={tStatic}
            level={3}
            levelName="黄金会员"
            expireDate="2027-07-25T00:00:00.000Z"
            daysRemaining={365}
            benefits={['专属客服', '每日双倍智汇值', '课程 8 折', '会员专享', '生日礼遇']}
            price={29900}
            colorScheme={resolvedTheme}
            onPurchasePress={() => log.info('vip:purchase')}
            onPress={() => log.info('vip:press')}
          />

          <Text style={styles.sectionTitle}>{tStatic('uiText.demoUserInfoCard')}</Text>
          <UserInfoCard
            t={tStatic}
            avatar="https://aizhs.top/remote-images/daixaodiming.png"
            nickname="李思涵"
            bio="AI 产品经理 · 智能体创作者"
            followingCount={56}
            fansCount={1280}
            isFollowing={false}
            email="lisihan@example.com"
            phone="186****9808"
            colorScheme={resolvedTheme}
            onFollowPress={() => log.info('user:follow')}
            onPress={() => log.info('user:press')}
          />

          <Text style={styles.sectionTitle}>{tStatic('uiText.demoBusinessCard')}</Text>
          <BusinessCard
            t={tStatic}
            avatar="https://aizhs.top/remote-images/daixaodiming.png"
            name="张明"
            title="技术总监"
            company="智汇科技"
            phone="13800138000"
            email="zhangming@example.com"
            wechat="zm_ai_pro"
            location="深圳·南山"
            bio="专注 AI 智能体与企业智能化解决方案"
            colorScheme={resolvedTheme}
            onContactPress={() => log.info('biz:contact')}
            onPress={() => log.info('biz:press')}
          />

          <Text style={styles.sectionTitle}>{tStatic('uiText.demoAgentCard')}</Text>
          <AgentCard
            icon={Bot}
            name="文案润色助手"
            description="AI 自动优化文案,支持多语气多风格"
            usageCount={1280}
            creator="智汇官方"
            tags={['文案', '营销', '高效']}
            rating={4.8}
            isFree={false}
            price={9900}
            colorScheme={resolvedTheme}
            onPress={() => log.info('agent:press')}
          />

          <Text style={styles.sectionTitle}>{tStatic('uiText.demoCourseCard')}</Text>
          <CourseCard
            t={tStatic}
            cover="https://aizhs.top/remote-images/daixaodiming.png"
            title="AI 智能体开发实战"
            lecturer="王老师"
            price={19900}
            enrollCount={3420}
            description="从 0 到 1 构建企业级 AI Agent"
            level="intermediate"
            isFree={false}
            rating={4.9}
            tags={['LangGraph', 'MCP', '实战']}
            colorScheme={resolvedTheme}
            onPress={() => log.info('course:press')}
          />
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  // 切换条外观交给唯一分段页签,这里只留外边距
  tabsSwitch: { marginHorizontal: rnSpacing.sm, marginTop: rnSpacing.sm },
  statusText: {
    padding: rnSpacing.md,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.medium,
    textAlign: 'center',
  },
  cardsScroll: { flex: 1 },
  cardsContent: { padding: rnSpacing.lg, gap: rnSpacing.sm },
  sectionTitle: {
    // 2026-12-14 收口到唯一档 16/bold(原 13/semibold)。
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    marginTop: rnSpacing.md,
    marginBottom: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
