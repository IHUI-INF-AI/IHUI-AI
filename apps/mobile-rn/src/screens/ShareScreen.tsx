// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { t as tStatic } from '../i18n'
import { FONT_WEIGHTS, rnRadius, rnType, taroSpacing, rnControlHeight } from '@ihui/design-tokens'

/**
 * ShareScreen 分享页(mobile-rn 端)
 *
 * 对齐历史项目 pages/table/share/index.vue(AI 资讯 / 分享入口):
 * - Uniapp 原始页面是 AI 资讯内容页(NavigationBars + TitleSwitch + DrawerComponent + float-box)
 * - RN 复刻:从 Loading 占位跳转升级为完整分享页,
  接入 5 个"写了但没用"组件:
 *   ① AgentRuntimePanel — 展示 AI Agent 运行时内容(可分享的 AI 生成结果)
 *   ② VoiceInput — 语音输入分享描述(expo-audio 录音 + ai-service STT 转文字)
 *   ③ PrivacyPolicyModal — 分享前隐私政策弹窗(用户同意后才执行分享)
 *   ④ FloatBox — 分享结果悬浮提示(success / error / info)
 *   ⑤ Drawer — 侧滑抽屉(对齐 Uniapp share/index.vue DrawerComponentall,
  NavBar 菜单按钮触发)
 * - 分享功能:接 RN Share API(首次需同意隐私政策,
  同意后直接分享)
 * - 素材选择:expo-image-picker 选图作为分享素材
 * - NavBar(标题「分享」+ 返回)
 * - 浅色优雅风,
  getRnTokens 支持暗色模式;圆角守门(无 rounded-full);无分割线(gap 间距)
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useNavigation } from '@react-navigation/native'
import * as ImagePicker from '@/platform/image-picker'
import Clipboard from '@react-native-clipboard/clipboard'
import { deleteConversation, listConversations, type ConversationDetail } from '@ihui/api-client'
import { getRnTokens, type RnThemeTokens } from '@ihui/design-tokens'
import { ShareScreen as SharedShareScreen } from '@ihui/rn-app'
import { NavBar } from '../components/NavBar'
import { AgentRuntimePanel } from '../components/AgentRuntimePanel'
import { VoiceInput } from '../components/VoiceInput'
import { PrivacyPolicyModal } from '../components/PrivacyPolicyModal'
import { FloatBox, type FloatBoxType } from '../components/FloatBox'
// 对齐 Uniapp share/index.vue float-box:悬浮导航(赚米/客服/反馈),补齐 ShareScreen
import Drawer, {
  type DrawerConversationItem,
  type DrawerExtraMenu,
  type DrawerTab,
} from '../components/Drawer'
import { PanelLeftRounded } from '../components/PanelLeftRounded'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { navigateDrawerTab } from '../navigation/tab-utils'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rpx } from '../utils/rpx'
import { FREE_RESOURCE_URL } from '../constants/links'
import { NavChrome } from '../components/NavChrome'
import { buildSharePayload } from './share-payload'
import { AppImage, Loading, Tappable, shareContent } from '@ihui/ui-native'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface FloatBoxState {
  visible: boolean
  type: FloatBoxType
  message: string
}

const FLOAT_BOX_DEFAULT: FloatBoxState = { visible: false, type: 'info', message: '' }

export function ShareScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const { user } = useAuth()
  const navigation = useNavigation<NavigationProp>()
  const tk = getRnTokens(resolvedTheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [showPrivacy, setShowPrivacy] = useState(false)
  const [agreedPrivacy, setAgreedPrivacy] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [imageUri, setImageUri] = useState('')
  const [floatBox, setFloatBox] = useState<FloatBoxState>(FLOAT_BOX_DEFAULT)
  const [voiceText, setVoiceText] = useState('')
  /** 分享备注(对齐 Uniapp share remark 字段,用于分享内容附带说明) */
  const [remark, setRemark] = useState('')
  // Drawer 侧滑抽屉(对齐 Uniapp share/index.vue 行 5 DrawerComponentall,
  // 由 NavBar 菜单按钮触发;历史对话懒加载,对齐 ProfileScreen/AgentScreen drawerConversations 模式)
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [drawerConversations, setDrawerConversations] = useState<DrawerConversationItem[]>([])
  const [drawerConversationsLoaded, setDrawerConversationsLoaded] = useState(false)

  // ── Drawer 回调(对齐 AgentScreen 接入惯例) ──
  const closeDrawer = (): void => setDrawerVisible(false)

  /** 懒加载历史对话(对齐 ProfileScreen loadDrawerConversations,抽屉打开且未加载过才拉取) */
  const loadDrawerConversations = useCallback(async () => {
    if (!user) return
    try {
      const res = await listConversations({ page: 1, pageSize: 50 })
      if (res.success) {
        const list: DrawerConversationItem[] = res.data.conversations.map((c) =>
          mapConversationToDrawer(c, t),
        )
        setDrawerConversations(list)
      } else {
        setDrawerConversations([])
      }
    } catch {
      setDrawerConversations([])
    } finally {
      setDrawerConversationsLoaded(true)
    }
  }, [user, t])

  useEffect(() => {
    if (drawerVisible && !drawerConversationsLoaded && user) {
      void loadDrawerConversations()
    }
  }, [drawerVisible, drawerConversationsLoaded, user, loadDrawerConversations])
  const handleDrawerNavigate = (tab: DrawerTab): void => {
    setDrawerVisible(false)
    if (tab === 'square') {
      navigation.navigate('Plaza')
      return
    }
    if (tab === 'share') {
      navigation.navigate('Main', { screen: 'NewsMain' })
      return
    }
    navigateDrawerTab(navigation, tab)
  }
  const handleDrawerNavigateCompany = (): void => {
    setDrawerVisible(false)
    navigation.navigate('Distribution')
  }
  const handleDrawerClaimFree = (): void => {
    setDrawerVisible(false)
    try {
      Clipboard.setString(FREE_RESOURCE_URL)
      setFloatBox({ visible: true, type: 'success', message: t('aiAssistant.copyOkToast') })
    } catch {
      setFloatBox({ visible: true, type: 'error', message: t('profile.copyFailRetry') })
    }
  }
  const handleDrawerCreateNewChat = (): void => {
    setDrawerVisible(false)
    // 新建对话进入通用聊天页
    navigation.navigate('Chat', {})
  }
  const handleDrawerSelectConversation = (id: string): void => {
    setDrawerVisible(false)
    const conv = drawerConversations.find((c) => c.id === id)
    navigation.navigate('AgentChat', { agentId: id, name: conv?.title ?? '' })
  }
  const handleDrawerDeleteConversation = (id: string): void => {
    const snapshot = drawerConversations
    setDrawerConversations((prev) => prev.filter((c) => c.id !== id))
    void (async () => {
      const res = await deleteConversation(id)
      if (!res.success) {
        setDrawerConversations(snapshot)
        setFloatBox({ visible: true, type: 'warning', message: t('profile.delFailedRetry') })
      } else {
        setFloatBox({ visible: true, type: 'success', message: t('plaza.index.delOk') })
      }
    })()
  }
  const handleDrawerOpenSettings = (): void => {
    setDrawerVisible(false)
    navigation.navigate('Settings')
  }
  const handleDrawerOpenMessages = (): void => {
    setDrawerVisible(false)
    navigation.navigate('MessageCenter')
  }
  const handleDrawerGoHome = (): void => {
    setDrawerVisible(false)
    navigation.navigate('Main', { screen: 'HomeMain' })
  }
  const handleNavigateExtra = (menu: DrawerExtraMenu): void => {
    setDrawerVisible(false)
    switch (menu) {
      case 'aigc':
        navigation.navigate('AigcList')
        break
      case 'learn':
        navigation.navigate('Learn')
        break
      case 'modelPlaza':
        navigation.navigate('ModelPlaza')
        break
      case 'company':
        navigation.navigate('Distribution')
        break
      case 'assistant':
        navigation?.navigate('Assistant')

        break

      case 'tools':
        navigation.navigate('Settings')
        break
    }
  }

  const drawerUser = {
    avatar: user?.avatar,
    nickname: user?.nickname ?? user?.username ?? t('profile.notLoggedIn'),
    level: (user?.isVip === 1 ? 'vip' : 'normal') as 'vip' | 'normal',
  }

  const doShare = async (): Promise<void> => {
    // XUI-045:图片 URI 走 Share 的 url 字段,不再拼进文本消息。
    const payload = buildSharePayload({
      remark,
      voiceText,
      imageUri,
      fallback: t('share.contentDefault'),
    })
    setSharing(true)
    try {
      const outcome = await shareContent({ title: t('share.title'), ...payload })
      if (outcome === 'shared') {
        setFloatBox({ visible: true, type: 'success', message: t('share.okSent') })
      } else if (outcome === 'dismissed') {
        setFloatBox({ visible: true, type: 'info', message: t('share.cancelled') })
      } else {
        setFloatBox({ visible: true, type: 'error', message: t('share.fail') })
      }
    } catch (err) {
      setFloatBox({
        visible: true,
        type: 'error',
        message: err instanceof Error ? err.message : t('share.fail'),
      })
    } finally {
      setSharing(false)
    }
  }

  const handleShare = (): void => {
    if (sharing) return
    if (!agreedPrivacy) {
      setShowPrivacy(true)
      return
    }
    void doShare()
  }

  const handleAgreePrivacy = (): void => {
    setAgreedPrivacy(true)
    setShowPrivacy(false)
    void doShare()
  }

  const pickImage = async (): Promise<void> => {
    // 系统 Photo Picker 不需要相册全量权限,直接拉起即可(vivo 0.0.29 权限审核要求)
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    })
    if (!result.canceled) {
      const asset = result.assets[0]
      if (asset?.uri) {
        setImageUri(asset.uri)
      }
    }
  }

  const handleVoiceComplete = (text: string): void => {
    setVoiceText(text)
    if (text) {
      setFloatBox({ visible: true, type: 'info', message: t('voice.inputDone') })
    }
  }

  const handleFloatBoxHide = (): void => {
    setFloatBox((prev) => ({ ...prev, visible: false }))
  }

  return (
    <>
      <SharedShareScreen
        t={t}
        targetTitle=""
        remark={remark}
        result={null}
        loading={sharing}
        error=""
        onRemarkChange={setRemark}
        onCreate={handleShare}
        onShare={handleShare}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
        containerStyle={{
          paddingHorizontal: rpx(taroSpacing.none),
          paddingTop: rpx(0),
          paddingBottom: rpx(0),
        }}
        renderHeader={() => (
          <NavChrome>
            <NavBar
              title={t('share.title')}
              onBack={() => navigation.goBack()}
              leftActions={[
                {
                  icon: PanelLeftRounded,
                  a11yLabel: t('common.menu'),
                  onPress: () => setDrawerVisible(true),
                },
              ]}
            />
          </NavChrome>
        )}
        renderContent={() => (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {/* AgentRuntimePanel — AI Agent 运行时内容(可分享的 AI 生成结果) */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('share.aiContent')}</Text>
              <AgentRuntimePanel />
            </View>

            {/* VoiceInput — 语音输入分享描述 */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('share.voiceInput')}</Text>
              <VoiceInput
                onComplete={handleVoiceComplete}
                onChange={setVoiceText}
                placeholder={t('share.voicePlaceholder')}
              />
              {voiceText ? (
                <Text style={styles.voiceText} numberOfLines={3}>
                  {voiceText}
                </Text>
              ) : null}
            </View>

            {/* 分享素材 — expo-image-picker 选图 */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{tStatic('uiText.shareMaterial')}</Text>
              {imageUri ? (
                <View style={styles.previewWrap}>
                  <AppImage source={{ uri: imageUri }} style={styles.preview} resizeMode="cover" />
                  {/* 守门 131 改型:absolute 定位盒(position/top/right/24×24)是外层槽位,
                      底色圆角等可视档进满尺寸内层 face,pressed 淡出仍覆盖整颗圆钮。 */}
                  <Tappable
                    hitSlop={6}
                    style={styles.clearBtn}
                    onPress={() => setImageUri('')}
                    accessibilityRole="button"
                    accessibilityLabel={t('chat.imageDelete')}
                  >
                    {({ pressed }) => (
                      <View style={[styles.clearBtnFace, pressed ? styles.clearBtnPressed : null]}>
                        <Text style={styles.clearText}>×</Text>
                      </View>
                    )}
                  </Tappable>
                </View>
              ) : (
                // 守门 131 改型:pickerBox 定高无边距 ⇒ 外层不设 style,虚线盒 + pressed 落内层。
                <Tappable
                  onPress={pickImage}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.pubPermAlbumImage')}
                >
                  {({ pressed }) => (
                    <View style={[styles.pickerBox, pressed ? styles.pickerBoxPressed : null]}>
                      <Text style={styles.pickerIcon}>+</Text>
                      <Text style={styles.pickerHint}>{tStatic('uiText.tapToPickImage')}</Text>
                    </View>
                  )}
                </Tappable>
              )}
            </View>
          </ScrollView>
        )}
        renderFooter={() => (
          <View style={styles.bottomBar}>
            {/* 守门 131 改型:shareBtn 定高无边距 ⇒ 外层不设 style(父 bottomBar 默认拉伸,
                命中盒与原 Pressable 全等),品牌底 + pressed 淡出落内层。 */}
            <Tappable
              onPress={handleShare}
              disabled={sharing}
              accessibilityRole="button"
              accessibilityLabel={t('share.submit')}
            >
              {({ pressed }) => (
                <View style={[styles.shareBtn, pressed ? styles.shareBtnPressed : null]}>
                  {sharing ? (
                    <Loading size={20} color={tk.brand.ctaForeground} />
                  ) : (
                    <Text style={styles.shareBtnText}>{t('share.submit')}</Text>
                  )}
                </View>
              )}
            </Tappable>
          </View>
        )}
      />

      {/* PrivacyPolicyModal — 分享前隐私政策弹窗 */}
      <PrivacyPolicyModal visible={showPrivacy} onAgree={handleAgreePrivacy} />

      {/* FloatBox — 分享结果悬浮提示 */}
      <FloatBox
        visible={floatBox.visible}
        type={floatBox.type}
        message={floatBox.message}
        onHide={handleFloatBoxHide}
      />

      {/* 悬浮栏(赚米/客服/反馈)由 App.tsx 的 GlobalFloatBox 单点渲染;
          此处曾另挂一份,两份同屏叠出双栏,且这份的「反馈」错跳 Settings。 */}

      {/* Drawer 侧滑抽屉(对齐 Uniapp share/index.vue 行 5 DrawerComponentall:
          主菜单导航/一人公司/领取资料/创建新对话/历史对话/设置/消息/回主页) */}
      <Drawer
        visible={drawerVisible}
        onClose={closeDrawer}
        user={drawerUser}
        conversations={drawerConversations}
        onNavigate={handleDrawerNavigate}
        onNavigateExtra={handleNavigateExtra}
        onNavigateCompany={handleDrawerNavigateCompany}
        onClaimFree={handleDrawerClaimFree}
        onCreateNewChat={handleDrawerCreateNewChat}
        onSelectConversation={handleDrawerSelectConversation}
        onDeleteConversation={handleDrawerDeleteConversation}
        onOpenSettings={handleDrawerOpenSettings}
        onOpenMessages={handleDrawerOpenMessages}
        onGoHome={handleDrawerGoHome}
      />
    </>
  )
}

/** ConversationDetail → DrawerConversationItem 映射(对齐 NewsScreen/ProfileScreen 写法)
 *  tr 由调用方注入:模块顶层不调 t()(求值早于 I18nProvider 挂载,运行必炸) */
function mapConversationToDrawer(
  item: ConversationDetail,
  tr: (key: string) => string,
): DrawerConversationItem {
  const tsStr = item.lastMessageAt ?? item.updatedAt ?? item.createdAt
  const createdAt = tsStr ? new Date(tsStr).getTime() : Date.now()
  const model = item.model ?? ''
  return {
    id: item.id,
    title: item.title?.trim() || tr('plaza.index.untitledConv'),
    modelConfig: model ? { id: model, name: model, icon: undefined } : undefined,
    createdAt,
    favorited: item.favorite === true,
    source: item.source,
  }
}

function createStyles(tk: RnThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    } as ViewStyle,
    scroll: {
      flex: 1,
    } as ViewStyle,
    scrollContent: {
      padding: rpx(32),
      gap: rpx(32),
      paddingBottom: rpx(48),
    } as ViewStyle,
    section: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.xl,
      padding: rpx(24),
      gap: rpx(16),
    } as ViewStyle,
    sectionTitle: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    voiceText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.body.lineHeight,
      marginTop: rpx(8),
    } as TextStyle,
    pickerBox: {
      height: 100,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rpx(12),
      backgroundColor: 'transparent',
    } as ViewStyle,
    pickerBoxPressed: {
      opacity: 0.6,
    } as ViewStyle,
    pickerIcon: {
      fontSize: rnType.displayXl.size,
      color: tk.text.secondary,
    } as TextStyle,
    pickerHint: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    } as TextStyle,
    previewWrap: {
      position: 'relative',
      borderRadius: rnRadius.lg,
      overflow: 'hidden',
    } as ViewStyle,
    preview: {
      width: '100%',
      height: 160,
      borderRadius: rnRadius.lg,
    } as ImageStyle,
    // 守门 131 改型:定位/尺寸(外层槽位,决定命中区与绝对位)与可视盒拆开;
    // 底色/圆角/居中数值原样移入 clearBtnFace,由满尺寸内层承载 pressed 淡出。
    clearBtn: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: 24,
      height: rnControlHeight.mini,
    } as ViewStyle,
    clearBtnFace: {
      width: '100%',
      height: '100%',
      borderRadius: rnRadius.lg,
      backgroundColor: tk.overlay.modal,
      alignItems: 'center',
      justifyContent: 'center',
    } as ViewStyle,
    clearBtnPressed: {
      opacity: 0.6,
    } as ViewStyle,
    clearText: {
      fontSize: rnType.title.size,
      color: tk.surface.light,
      lineHeight: rnType.bodySm.lineHeight,
    } as TextStyle,
    bottomBar: {
      paddingHorizontal: rpx(taroSpacing.lg),
      paddingVertical: rpx(24),
      backgroundColor: tk.surface.bg,
    } as ViewStyle,
    shareBtn: {
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    } as ViewStyle,
    shareBtnPressed: {
      opacity: 0.6,
    } as ViewStyle,
    shareBtnText: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    } as TextStyle,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
