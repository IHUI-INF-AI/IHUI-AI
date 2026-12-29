// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { useEffect, useState } from 'react'
import { AppState, View } from 'react-native'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { SettingsScreen as SharedSettingsScreen } from '@ihui/rn-app'
import type {
  SharedLocaleOption,
  SharedThemeOption,
  SharedMenuItem,
  SharedMenuSection,
  SharedNotificationToggles,
} from '@ihui/rn-app'
import { fetchApi, updatePassword } from '@ihui/api-client'
import { NavBar } from '../components/NavBar'
import { AutoInstallConsentModal } from '../components/AutoInstallConsentModal'
import { NavChrome } from '../components/NavChrome'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { APP_VERSION } from '../lib/config'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { checkOtaUpdate, runningBundle } from '../lib/ota-update'
import { apkSnapshot, checkApkUpdate } from '../lib/apk-update'
import { probeApkDownloadSpeed } from '../lib/apk-speed-probe'
import { formatUpdateBytes, formatUpdateSpeed } from '@ihui/design-tokens'
import {
  getAutoInstallStatus,
  grantA11yConsent,
  hasA11yConsent,
  hasAutoInstallStatusModule,
  openAutoInstallSettingsSmart,
} from '../lib/auto-install'
import { getCachedAiLanguage, saveAiLanguage, warmAiStyleConfig } from '../lib/ai-style'
import { useI18n } from '../i18n'
import type { LocalePreference } from '@ihui/types'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Settings'>

/**
 * RN 端 Settings 包装器 — 注入 t + Alert/Confirm + 真实 updatePassword API + 导航,
 * 渲染共享 SettingsScreen(内置密码修改 Modal UI + 校验逻辑)。
 */
export default function SettingsScreen() {
  const { t, localePreference, setLocale } = useI18n()
  const { user, logout } = useAuth()
  const navigation = useNavigation<NavigationProp>()
  const { themeMode, resolvedTheme, skin, setThemeWithSkin } = useTheme()
  const [notifications, setNotifications] = useState<SharedNotificationToggles>({
    push: true,
    message: true,
    email: false,
  })
  // 设置页「自动安装权限」行右侧读数(2026-11-23):常驻入口原本只负责跳系统页,
  // 用户从无障碍页回来仍不知道自己到底开没开 —— 右侧显示真实状态,读的是系统真实状态
  // (服务自报心跳)。读不到(null)时不渲染读数,不用"未开启"冒充"没读到"。
  const [a11yOn, setA11yOn] = useState<boolean | null>(null)
  // 2026-12-16:Android 13+ 的「受限制的设置」风险,决定用途说明弹窗里是否补一段解除受限的引导。
  const [a11yRestricted, setA11yRestricted] = useState(false)
  // 2026-12-16:首次打开不再自动弹自动安装引导卡,用途说明与明示同意只在用户主动点
  // 「设置 → 自动安装权限」时出现,由用户自己决定是否开启。
  const [autoInstallConsentOpen, setAutoInstallConsentOpen] = useState(false)

  // 进页回读真实偏好:原实现直接拿硬编码默认值渲染(push:true/message:true/email:false),
  // 用户看到的开关状态与后端里的实际配置无关。
  useEffect(() => {
    let cancelled = false
    void fetchApi<{ pushEnabled?: boolean; inAppEnabled?: boolean; emailEnabled?: boolean }>(
      '/notifications/preferences',
    )
      .then((r) => {
        // 已离开设置页就不再回填:用户看不到这组开关,也避免卸载后 setState
        if (cancelled) return
        if (!r.success || !r.data) return
        const p = r.data
        setNotifications({
          push: p.pushEnabled ?? true,
          message: p.inAppEnabled ?? true,
          email: p.emailEnabled ?? false,
        })
      })
      .catch(() => {
        // 偏好读取失败时保留默认开关态,不阻塞设置页
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 与通知偏好同一个进页回读时机;另监听回前台(AppState),覆盖"跳系统页开完再回来"这条路。
  useEffect(() => {
    if (!hasAutoInstallStatusModule()) return
    let cancelled = false
    const read = () => {
      void getAutoInstallStatus().then((s) => {
        if (cancelled) return
        setA11yOn(s.source === 'native' ? (s.enabled ?? null) : null)
        setA11yRestricted(s.restrictedRisk === true)
      })
    }
    read()
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') read()
    })
    return () => {
      cancelled = true
      sub.remove()
    }
  }, [])

  // AI 回答语言(2026-12-05):账号级偏好,与上面"界面语言"是两件事 ——
  // 界面决定看得懂的按钮,它决定读得懂的回答。云端与 Web 同一份 /settings/appearance。
  const [aiLanguage, setAiLanguage] = useState<string>('auto')
  useEffect(() => {
    void (async () => {
      // warm 内部有"只跑一次"闸;若聊天页已预热,这里直接读内存值
      await warmAiStyleConfig()
      const cached = getCachedAiLanguage()
      if (cached) setAiLanguage(cached)
    })()
  }, [])

  const onSelectAiLanguage = (v: string) => {
    if (v === aiLanguage) return
    const prev = aiLanguage
    setAiLanguage(v)
    void saveAiLanguage(v).then((ok) => {
      if (ok) {
        appAlert(t('settings.aiAnswerLanguageChanged'))
        return
      }
      // 失败必须回滚并说清楚:否则界面显示"已切英文"、服务端仍是中文,
      // 下一条回答照旧 —— 那是给用户一个假成功。
      setAiLanguage(prev)
      appAlert(t('settings.aiAnswerLanguageSaveFailed'))
    })
  }

  const localeOptions: SharedLocaleOption[] = [
    { value: 'system', label: t('settings.theme_system') },
    { value: 'zh-CN', label: t('settings.lang_zhCN') },
    { value: 'en', label: t('settings.lang_en') },
    { value: 'ja', label: t('settings.lang_ja') },
    { value: 'ko', label: t('settings.lang_ko') },
    { value: 'zh-TW', label: t('settings.lang_zhTW') },
  ]

  const themeOptions: SharedThemeOption[] = [
    { value: 'light', label: t('settings.theme_light') },
    { value: 'dark', label: t('settings.theme_dark') },
    { value: 'system', label: t('settings.theme_system') },
    // 整屏皮肤(2026-12-01):与 web「外观-主题皮肤-水墨山河」同一套色板
    { value: 'ink', label: t('settings.theme_ink') },
  ]

  // 菜单项分组:账号与安全 / 通用设置 / 帮助与反馈 / 隐私与权限 / 关于
  const menuItems: SharedMenuItem[] = [
    // 账号与安全
    { key: 'SettingsAccount', label: t('menu.accountManage') },
    { key: 'ChangePhone', label: t('menu.changePhone') },
    { key: 'ChangePwd', label: t('menu.changePwd') },
    // 安全设置 / 身份认证(孤儿路由修复:原注册无入口,补挂设置菜单)
    { key: 'SecurityCenter', label: t('securityCenter.title') },
    { key: 'SecuritySettings', label: t('securitySettings.title') },
    // 会员偏好(通知/隐私七开关):后端 /api/settings/notifications|privacy
    { key: 'MemberSettings', label: t('memberSettings.title') },
    { key: 'ApiKeys', label: t('apiKeys.title') },
    // 企业应用凭据(2026-12-14):对应 web /settings/tenant-apps,企业自建飞书/钉钉/企微/微信应用
    { key: 'TenantApps', label: t('tenantApps.title') },
    // API 设置(对齐原项目 pagesA/settings/api-settings.vue:Agent PAT/Base URL 配置;
    // 2026-12-12 从被删的第二套抽屉清单搬回本清单,保证入口不丢)
    { key: 'ApiSettings', label: t('menu.apiSettings') },
    // G1 跨设备互联用户面 + E1 审批收件箱(2026-10-30 立)
    { key: 'Devices', label: t('devices.title') },
    { key: 'PendingDecisions', label: t('pendingDecisions.title') },
    // 签到助手 / 个人号池(2026-10-23 立):与 Web /checkin 同一后端,移动端可管理
    { key: 'CheckinAssistant', label: t('checkinAssistant.title') },
    { key: 'AccountPool', label: t('accountPool.title') },
    { key: 'Usage', label: t('usage.title') },
    { key: 'ConnectedAccounts', label: t('connectedAccounts.title') },
    { key: 'DataRights', label: t('dataRights.title') },
    { key: 'IdentityVerify', label: t('identityVerify.title') },
    { key: 'AccountCancel', label: t('menu.accountCancel') },
    // 通用设置
    { key: 'CheckUpdate', label: t('menu.checkUpdate') },
    // 网络测速(2026-12-18):用与正式更新完全相同的那条原生单流通道拉固定一段,
    // 报"均速 + 源主机 + 用时"—— 用户对下载快慢的疑问自己就能当场量一遍。
    { key: 'NetworkSpeedTest', label: t('menu.networkSpeedTest') },
    // 自动安装权限常驻入口(2026-11-06):引导卡被确认后 7 天内不再出现,
    // 这里保证用户随时能回到系统无障碍页把「IHUI 自动安装」打开
    {
      key: 'AutoInstallPermission',
      label: t('menu.autoInstallPermission'),
      value:
        a11yOn === true ? t('common.enabled') : a11yOn === false ? t('common.disabled') : undefined,
    },
    // D28 多端同步(2026-09-21):外部会话导入(对应 web 端 /settings/import 会话导入 Tab)
    { key: 'ConversationImport', label: t('menu.conversationImport') },
    // 更多功能(子包功能入口集合页,对齐原项目 subpackage index)
    { key: 'SubPackageIndex', label: t('webViewPortal.sections.more') },
    // 全部功能目录(2026-12-14):按域分组列出 App 内所有可直达的原生屏,含搜索;
    // 解决「屏注册了但没入口、用户点不到」,单测把死屏集合与本目录逐条比对。
    { key: 'FunctionCatalog', label: t('functionCatalog.title') },
    // 帮助与反馈
    { key: 'Help', label: t('help.title') },
    { key: 'Feedback', label: t('menu.feedback') },
    // 隐私与权限
    { key: 'Agreement', label: t('menu.agreement') },
    { key: 'Privacy', label: t('menu.privacy') },
    { key: 'AppPermission', label: t('menu.appPermission') },
    { key: 'UsageRules', label: t('menu.usageRules') },
    // 关于
    { key: 'BusinessLicense', label: t('menu.businessLicense') },
    { key: 'IcpRecord', label: t('menu.icpRecord') },
    { key: 'ModelRecord', label: t('menu.modelRecord') },
    { key: 'OnDeviceModel', label: '端侧模型' },
    { key: 'Announcement', label: t('announcement.title') },
    { key: 'Status', label: t('statusPage.title') },
    { key: 'About', label: t('menu.about') },
  ]

  // 菜单分组(2026-12-15 真机 v210):35 项菜单原本全挤在一个「账号与安全」分组里,
  // 找「关于我们」要滚过五屏。key 集合显式列出、不靠数组下标 —— 增删菜单项时分组不会错位。
  const MENU_GROUPS: ReadonlyArray<{ titleKey: string; keys: readonly string[] }> = [
    {
      titleKey: 'settings.groupAccount',
      keys: [
        'SettingsAccount',
        'ChangePhone',
        'ChangePwd',
        'SecurityCenter',
        'SecuritySettings',
        'MemberSettings',
        'ApiKeys',
        'TenantApps',
        'ApiSettings',
        'Devices',
        'PendingDecisions',
        'CheckinAssistant',
        'AccountPool',
        'Usage',
        'ConnectedAccounts',
        'DataRights',
        'IdentityVerify',
        'AccountCancel',
      ],
    },
    {
      titleKey: 'settings.groupGeneral',
      keys: [
        'CheckUpdate',
        'NetworkSpeedTest',
        'AutoInstallPermission',
        'ConversationImport',
        'SubPackageIndex',
        'FunctionCatalog',
      ],
    },
    { titleKey: 'settings.groupHelp', keys: ['Help', 'Feedback'] },
    {
      titleKey: 'settings.groupPrivacy',
      keys: ['Agreement', 'Privacy', 'AppPermission', 'UsageRules'],
    },
    {
      titleKey: 'settings.groupAbout',
      keys: [
        'BusinessLicense',
        'IcpRecord',
        'ModelRecord',
        'OnDeviceModel',
        'Announcement',
        'Status',
        'About',
      ],
    },
  ]

  const menuSections: SharedMenuSection[] = MENU_GROUPS.map((group) => ({
    title: t(group.titleKey),
    items: menuItems.filter((item) => group.keys.includes(item.key)),
  })).filter((section) => section.items.length > 0)

  const onSelectLocale = (v: string) => {
    if (v === localePreference) return
    void setLocale(v as LocalePreference)
    appAlert(t('settings.languageChanged'))
  }

  const onSelectTheme = (v: string) => {
    // 皮肤行:整屏色板(与明暗档互斥),一次提交只重载一次(见 ThemeContext.setThemeWithSkin)
    if (v === 'ink') {
      setThemeWithSkin(themeMode, 'ink')
    } else {
      setThemeWithSkin(v as 'light' | 'dark' | 'system', null)
    }
    // 2026-12-13 去弹窗:切换本身已立即改色(commitRnTheme 同步应用),
    // 再弹"主题已切换/确认"等于让用户多点一次才生效,实测被当成"切了没用"。
    // 反馈交给画面本身;重启只在后台补 86 个 StyleSheet 的取色。
  }

  const onToggleNotification = async (key: keyof SharedNotificationToggles, value: boolean) => {
    // 原先只 setState:既不落库也不回读,离开再进就复位成硬编码的默认值,
    // 用户以为关了推送其实没关(同端 小程序 settings 也是同一型)。
    // 后端真接口是 GET/PUT /api/notifications/preferences(updatePreferencesSchema:
    // pushEnabled / inAppEnabled / emailEnabled),按 key 映射;失败回滚并与 web 通知页同口径。
    const field = key === 'push' ? 'pushEnabled' : key === 'email' ? 'emailEnabled' : 'inAppEnabled'
    const previous = notifications
    setNotifications((prev) => ({ ...prev, [key]: value }))
    try {
      const r = await fetchApi('/notifications/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      })
      if (!r.success) throw new Error(r.error)
    } catch {
      setNotifications(previous)
      appAlert(t('common.failed'))
    }
  }

  const onChangePassword = async (oldPwd: string, newPwd: string): Promise<boolean> => {
    const res = await updatePassword({ oldPassword: oldPwd, newPassword: newPwd })
    return res.success
  }

  const onAlert = (title: string, message?: string) => {
    appAlert(title, message)
  }

  const onConfirm = (title: string, message: string, onOk: () => void) => {
    appAlert(title, message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), style: 'destructive', onPress: onOk },
    ])
  }

  const onAutoInstallConsentCancel = () => {
    setAutoInstallConsentOpen(false)
  }

  const onAutoInstallConsentAgree = () => {
    setAutoInstallConsentOpen(false)
    void grantA11yConsent().then(() => openAutoInstallSettingsSmart())
  }

  const onMenuPress = (key: string) => {
    // 端侧模型管理(2026-11-28):下载/导入/删除 GGUF,不把 1.1GB 塞进安装包
    if (key === 'OnDeviceModel') {
      navigation.navigate('OnDeviceModel')
      return
    }
    // 自动安装权限(2026-11-06 常驻入口,2026-12-16 成为唯一入口):
    // 首次打开不再自动弹引导卡;用户点这里先看用途说明并明示同意,再跳系统页。
    // 2026-11-23 起受限风险时先送应用信息页(那里才有"允许受限制的设置")
    if (key === 'AutoInstallPermission') {
      void hasA11yConsent().then((ok) => {
        if (ok) {
          void openAutoInstallSettingsSmart()
          return
        }
        setAutoInstallConsentOpen(true)
      })
      return
    }
    // 检查更新(2026-10-27 修真):此前这里只弹一句「已是最新版本」—— 无论有没有更新、
    // 无论网络通不通,用户点到的永远是同一句话,那是假的。现在调 OTA 状态机的真实入口,
    // 结论按实际状态回话;查到更新时提示卡(components/UpdatePrompt)会自动出现,
    // 因为两边读的是同一份 store(lib/ota-update.ts)。
    if (key === 'CheckUpdate') {
      void (async () => {
        // 2026-11-04:两条通道一起查 —— OTA 换 JS、APK 换整包,只查一条必然漏报
        // (旧形态只查 OTA,于是「有新整包」在设置页永远显示成"已是最新",那是假的)。
        const [otaResult, apkResult] = await Promise.all([checkOtaUpdate(), checkApkUpdate()])
        // 当前包身份(内置/热更+短 id):让「生效没生效」有机器可查的对账凭据,
        // 更新前后各查一次,短 id 变了就是真的换到新代码了
        const rb = runningBundle()
        const bundle =
          rb.kind === 'ota' && rb.id
            ? `${t('appUpdate.bundleOta')} ${rb.id.slice(0, 8)}`
            : t('appUpdate.bundleEmbedded')
        const bundleLine = `\n${t('appUpdate.currentBundle', { bundle })}`
        const apk = apkSnapshot()
        // 整包更新最实:直接报版本跨度,主界面那张卡(components/ApkUpdatePrompt)会自动浮出,
        // 用户在这里点完就知道去哪按,不必再翻一遍设置
        if (apkResult === 'available') {
          const latest = apk.latestVersion ?? ''
          appAlert(
            t('settings.checkUpdateTitle'),
            `${t('appUpdate.apkTitle', { version: latest })}\n${t('appUpdate.apkBody', {
              current: apk.currentVersion,
              latest,
            })}${bundleLine}`,
          )
          return
        }
        if (otaResult === 'ready') {
          appAlert(t('settings.checkUpdateTitle'), `${t('appUpdate.ready')}${bundleLine}`)
          return
        }
        // 「没有新版本」的结论必须两条通道各自明确答过,才算数:
        // 一条答 up-to-date、另一条 error 时不能说"已是最新"(那是拿失败冒充结论)。
        const otaSettled = otaResult === 'up-to-date' || otaResult === 'unsupported'
        const apkSettled = apkResult === 'up-to-date' || apkResult === 'unsupported'
        if (otaSettled && apkSettled) {
          // 两条都 unsupported = 这个环境根本没有应用内更新通道(如 web)
          if (otaResult === 'unsupported' && apkResult === 'unsupported') {
            appAlert(t('settings.checkUpdateTitle'), t('settings.checkUpdateUnsupported'))
            return
          }
          appAlert(
            t('settings.checkUpdateTitle'),
            `${t('settings.checkUpdateLatest')}${bundleLine}`,
          )
          return
        }
        // 还有通道没答上来(网络/服务端失败):如实说失败,不冒充"已是最新"
        appAlert(t('appUpdate.error'), t('appUpdate.errorDesc'))
      })()
      return
    }
    // 网络测速(2026-12-18):报均速而不是瞬时速率。70MB 的包两三秒就下完,
    // 瞬时数字天然是斜坡;均速 = 落盘字节 ÷ 墙钟时间,才是能被复核的那个答案。
    if (key === 'NetworkSpeedTest') {
      void (async () => {
        try {
          const probe = await probeApkDownloadSpeed()
          appAlert(
            t('settings.speedTestTitle'),
            t('settings.speedTestResult', {
              host: probe.host,
              speed: formatUpdateSpeed(probe.bytesPerSecond),
              size: formatUpdateBytes(probe.bytes),
              seconds: (probe.elapsedMs / 1000).toFixed(1),
            }),
          )
        } catch (e) {
          appAlert(
            t('settings.speedTestTitle'),
            t('settings.speedTestFailed', {
              reason: toUserFriendlyMessage(e),
            }),
          )
        }
      })()
      return
    }
    // 更换手机号:ChangePhone 路由需要 { uuid } 参数(取 user.id)
    if (key === 'ChangePhone') {
      if (!user?.id) {
        appAlert(t('common.error'), t('settings.changePhoneMissingUser'))
        return
      }
      navigation.navigate('ChangePhone', { uuid: user.id })
      return
    }
    // Settings 为 RootStack 顶层 screen,navigation 即 RootStack 导航,
    // 直接 navigate 即可(此前 getParent() 在根栈上返回 undefined,菜单跳转被静默忽略)
    navigation.navigate(key as never)
  }

  return (
    <View style={{ flex: 1 }}>
      <NavChrome>
        <NavBar title={t('settings.title')} onBack={() => navigation.goBack()} />
      </NavChrome>
      <SharedSettingsScreen
        t={t}
        user={
          user
            ? {
                id: user.id,
                nickname: user.nickname,
                // 2026-12-06:兼容历史相对地址(/uploads/...)与 Web 端上传结果;
                // 不做归一化时 RN Image 只认绝对 URL,头像会空白。
                avatar: user.avatar ? (resolveContentCoverUrl(user.avatar) ?? null) : null,
                email: user.email,
                phone: user.phone,
              }
            : null
        }
        locale={localePreference}
        localeOptions={localeOptions}
        onSelectLocale={onSelectLocale}
        theme={skin === 'ink' ? 'ink' : themeMode}
        themeOptions={themeOptions}
        onSelectTheme={onSelectTheme}
        aiLanguage={aiLanguage}
        onSelectAiLanguage={onSelectAiLanguage}
        colorScheme={resolvedTheme}
        notifications={notifications}
        onToggleNotification={onToggleNotification}
        onEditProfile={() => navigation.navigate('ProfileEdit')}
        onChangePassword={onChangePassword}
        onAlert={onAlert}
        onConfirm={onConfirm}
        onLogout={() =>
          onConfirm(t('common.logout'), t('settings.logoutConfirmBody'), () => void logout())
        }
        menuItems={menuItems}
        menuSections={menuSections}
        onMenuPress={onMenuPress}
        appVersion={APP_VERSION}
        // 契约传值(SettingsScreenProps.onBack 必填,packages/types):共享组件已不渲染内置页头
        // (双层页头收敛 2026-09-27),本页页头 = 上方 NavBar(标题 + 返回)唯一一条;
        // 2026-12-12 收编:右上 ☰ → SideMenu 的第二套菜单已删,菜单只此一份(见 menuItems)。
        onBack={() => navigation.goBack()}
      />
      <AutoInstallConsentModal
        visible={autoInstallConsentOpen}
        restricted={a11yRestricted}
        onCancel={onAutoInstallConsentCancel}
        onAgree={onAutoInstallConsentAgree}
      />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
