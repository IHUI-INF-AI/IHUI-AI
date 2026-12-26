// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { aizhsUrl } from '@/constants/icon-urls'
import EmptyState from '@/components/EmptyState'
import Button from '@/components/Button'
import { parseQrLoginTicket } from '@ihui/shared'
import { TAB_BAR_PAGE_RESERVE_CSS } from '@/constants/tab-bar-metrics'
import { useTt, useI18n, t } from '@/i18n'
import { View, Text, Image, Slider, CoverView } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import { useState, useMemo, useCallback, useRef, useEffect, type ReactNode } from 'react'
import { consumeLoginIntent, subscribeLoginIntent } from '@/stores/login-intent'
import { useUserStore } from '@/stores/user'
import {
  isLoggedIn,
  getUserInfo,
  clearAuth,
  setToken,
  setRefreshToken,
  setUserInfo as persistUserInfo,
  type UserInfo,
} from '@/utils/auth'
import { getShareInfo } from '@/utils/share'
import { getSystemInfoCompat, getTopBarMetrics } from '@/utils/system-info'
import * as api from '@/api'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'
import { icon } from '@/constants/remote-icons'
import NavBar from '@/components/NavBar'
import DrawerComponent, {
  type DrawerModelGroup,
  type DrawerChatItem,
} from '@/components/DrawerComponent'
import UserInfoCard from '@/components/UserInfoCard'
import LoginPopUp, { DEFAULT_AVATAR } from '@/components/LoginPopUp'
import { beginMiniappSso, getSsoLoginUrl, SSO_REDIRECT_URI } from '@/utils/sso'
// 2026-11-26 修回:此前从 `@/pages/webview/index` 取 named export,而 pages/webview 整个在
// subPackages 里 —— 微信分包规则下主包不能依赖分包,该导出解析为 undefined,
// 运行期一点网页功能就是「链接缺失 无法打开网页」。出口已抽到主包 utils。
import { navigateToWebView } from '@/utils/webview-nav'
import { openAuthedWebView } from '@/utils/webview-auth-nav'
import { WEB_BASE_URL } from '@/constants/web-portal'
import StudyBar from '@/components/StudyBar'
import { FloatBox, VideoPlayer } from '@/components'
import { rpx } from '@/utils/rpx'
import UserCard from './components/UserCard'
// 本地化远程 CDN 图标（原 cdn.bspapp.com / file.aizhs.top 在 H5 模式下加载失败）
import aiIconLocal from '@/assets/remote-images/ai-icon.svg'
import courseIconLocal from '@/assets/remote-images/course-icon.svg'
import vipActIconLocal from '@/assets/remote-images/user-vip-act.svg'

import {
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadius,
  getRnTokens,
  taroSpacing,
  taroType,
} from '@ihui/design-tokens'
const dingdanIcon = aizhsUrl('remote-images/dingdan.jpg')
const gerenIcon = aizhsUrl('remote-images/geren-icon.png')
const shezhiIcon = aizhsUrl('remote-images/shezhi.png')
const gonggaoIcon = aizhsUrl('remote-images/gonggao.png')
const downloadIcon = aizhsUrl('remote-images/download.png')
const yejiaoIcon = aizhsUrl('remote-images/yejiao.png')
import ThemeRoot from '@/components/ThemeRoot'
import { useAppTheme } from '@/lib/theme'
import LineIcon, { isIconName } from '@/components/LineIcon'
import './index.css'
import { onToast } from '@/host/on-toast'
import { openDrawerLabel, openDrawerMenu } from '@/utils/drawer-actions'

const defaultAvatar = DEFAULT_AVATAR

/**
 * bindUser 请求参数(对齐原项目 onLogin L587-624 接口字段)。
 * api.bindUser(data: unknown) 参数类型为 unknown,本地接口用于约束字段类型。
 * open_id/fileName 需微信登录后获取,此处不传。
 */
interface BindUserParams {
  nickname: string
  userId: string | number | undefined
  phone?: string
  avatar?: string
}

// 状态栏高度（对齐原项目 statusBarHeight，用于 DrawerComponent 顶部 padding）
const statusBarHeight = getTopBarMetrics().menuButton.top

// 判断 icon 是否为图片路径(http(s):// 远程 URL 或 / 开头本地路径),非图片视为 emoji
function isImagePath(icon: string): boolean {
  return /^(https?:)?\/\//.test(icon) || icon.startsWith('/')
}

// 统一渲染 icon:图片路径 → <Image>,LineIcon 键 → <LineIcon>,其它视为 emoji → <Text>
function renderIcon(iconStr: string, emojiClass: string, imgClass: string) {
  if (isImagePath(iconStr)) {
    return <Image src={iconStr} className={imgClass} mode="aspectFit" />
  }
  if (isIconName(iconStr)) {
    return <LineIcon name={iconStr} size={40} color="var(--color-muted-foreground)" />
  }
  return <Text className={emojiClass}>{iconStr}</Text>
}

const quickEntries = [
  { icon: dingdanIcon, key: 'order.list.title', path: '/pkg-user/user/orders' },
  { icon: icon('shoucang'), key: 'favorites.title', path: '/pkg-mirror/favorites/index' },
  { icon: gerenIcon, key: 'following.title', path: '/pkg-user/following/index' },
  { icon: gonggaoIcon, key: 'user.menu.subscriptions', path: '/pkg-user/subscriptions/index' },
]

// 功能列表项:fallback 可选 — i18n key 尚未入库时用中文兜底(key 后补即自动切换,
// 与 membershipBenefits 同一模式)。学习中心/考试中心此前无任何入口(G-978071)。
const menus: ReadonlyArray<{
  icon: string
  key: string
  path?: string
  webPath?: string
  fallback?: string
}> = [
  // 2026-12-23 RN→小程序镜像补齐：全部功能目录作为统一索引入口，目录内跳转走
  // rn-compat 的 RN 路由名映射（route-map.generated.ts），补齐后的镜像页都可从目录直达。
  {
    icon: 'layout-grid',
    key: 'functionCatalog.title',
    fallback: '全部功能',
    path: '/pkg-user/function-catalog/index',
  },
  // 2026-12-09:公司大板块(10 部门/能力库/部门详情)整站入口;与 RN「全部功能」、
  // 共享 WebView 门户同源,统一打开 web /company,不在小程序重造部门原生树。
  {
    icon: 'layout-grid',
    key: 'menu.opcCompany',
    fallback: 'OPC 公司',
    webPath: '/company',
  },
  // 学习中心(pages/study,含学习计划/排行/考试入口)与考试列表此前只能手敲 URL 到达
  { icon: 'book-open', key: 'study.centerTitle', fallback: '学习中心', path: '/pages/study/index' },
  { icon: 'file-text', key: 'exam.title', path: '/pages/exam/list' },
  { icon: courseIconLocal, key: 'nav.courses', path: '/pkg-learn/course/list' },
  // 圈子广场:对齐 web /circles 与 RN CircleIndex;此前小程序只有无入口的
  // pages/circle/index 旧帖子流,圈子(group)共享壳链完全没有可达入口。
  {
    icon: 'users',
    key: 'circlePostPage.title',
    fallback: '圈子',
    path: '/pkg-user/circle-index/index',
  },
  { icon: aiIconLocal, key: 'toolbar.ai', path: '/pkg-ai/ai/chat' },
  // PDF 工具台(2026-10-29):web /tools/pdf 三路由的端内承载(壳承载页,渲染共享屏)。
  // 此前该页在小程序端**根本不存在**,而 RN 侧已有完整链路却也没有入口 ⇒ 两端都是死的。
  { icon: 'file-text', key: 'pdfToolsPage.title', path: '/pkg-user/pdf-tools-hub/index' },
  // 设备与派单(2026-11-26):手机端派单的唯一入口。此前这条链路只有 RN App 和 Web 有屏,
  // 微信里根本没有入口 —— 对"随手打开小程序派一单"的人等于不存在。
  {
    icon: 'layout-grid',
    key: 'devices.title',
    fallback: '设备与派单',
    path: '/pkg-user/devices/index',
  },
  { icon: shezhiIcon, key: 'settings.title', path: '/pkg-user/user/settings' },
  // P0 页面导航入口(复用 LineIcon 图标资产)
  {
    icon: 'calendar',
    key: 'checkIn.title',
    path: '/pkg-user/check-in/index',
  },
  {
    icon: 'gift',
    key: 'taskCenter.title',
    path: '/pkg-user/task-center/index',
  },
  // 2026-09-30 实锤(生产就绪确认):账单页 /pkg-user/bill/index 唯一入口此前埋在
  // 通知设置页(setting/notification.tsx)深处,家长几乎不可能发现 = 缴费触达断在最后一米。
  // 此处补"我的"页功能行;i18n 复用 setting.notification.myBills(5 语言已有,零 i18n 增量),
  // 主包增量仅此一个对象字面量(编译后 <200B)。
  {
    icon: 'wallet',
    key: 'setting.notification.myBills',
    path: '/pkg-user/bill/index',
  },
  // 我的粉丝:对齐 RN profileMenuData 的 UserFans 项(page 头注指向共享屏 features/user-fans)
  {
    icon: 'users',
    key: 'userFans.title',
    path: '/pkg-user/fans/index',
  },
  // 家长端(票 B72 移动端入口腿,2026-11-06):`pkg-user/edu-parent/index` 此前只在
  // app.config 注册、全端无任何跳转 ⇒ 页在、链断,而它内部那条指向
  // `pkg-user/edu-my-attendance/index`(学生自签页)的跳转因此也永远走不到。
  // 与 RN 侧同一条入口(RN 挂 navigation/domain-hub 教育域,对齐 web nav-data 的 /edu/parent);
  // 图标复用既有 LineIcon 'users'(web 同条用 UsersRound,本端图标集无该档,不新开素材),
  // 文案复用五语言已有的 eduParent.title ⇒ 零 i18n 增量。
  {
    icon: 'users',
    key: 'eduParent.title',
    path: '/pkg-user/edu-parent/index',
  },
  // 2026-11-26 三端一致性补齐:以下 9 页 Web/RN 均有独立屏,小程序此前零入口。
  // 2026-11-27 复核:地址/发票/数据权利/深度研究/子智能体/试卷/提示词 7 页已改为壳承载页
  // (渲染 RN 原生屏);Spec 已有原生壳 pkg-mirror3/spec,直接改指过去;
  // 购买页因 RN 屏依赖 react-native-qrcode-svg 且小程序支付走 JSAPI(平台差异真实存在),
  // 继续按 C 方案走已登录 WebView。
  {
    icon: 'file-text',
    key: 'addresses.title',
    path: '/pkg-user/addresses/index',
  },
  {
    icon: 'file-text',
    key: 'invoices.title',
    path: '/pkg-user/invoices/index',
  },
  {
    icon: 'wallet',
    key: 'purchase.title',
    webPath: '/purchase',
  },
  {
    icon: 'users',
    key: 'subagents.title',
    path: '/pkg-user/subagents/index',
  },
  {
    icon: 'book-open',
    key: 'deepResearch.title',
    path: '/pkg-ai/deep-research/index',
  },
  {
    icon: 'file-text',
    key: 'myPapersPage.title',
    path: '/pkg-user/my-papers/index',
  },
  {
    icon: 'settings',
    key: 'modelsPrompts.title',
    path: '/pkg-user/models-prompts/index',
  },
  // 规范模板库:小程序已有共享屏壳 pkg-mirror3/spec(渲染 RN SpecScreen),不再走 WebView。
  {
    icon: 'file-text',
    key: 'spec.title',
    path: '/pkg-mirror3/spec/index',
  },
  {
    icon: 'shield-check',
    key: 'dataRights.title',
    path: '/pkg-user/data-rights/index',
  },
  // 扫一扫:PC 端「App 扫码登录」的移动端一半(扫 ticket → /auth/qr/confirm)。
  // path 用伪协议 'scan-login' 走本页 handler,不新开页面;ticket 判据走 @ihui/shared。
  {
    icon: 'maximize',
    key: 'scanLogin.menuTitle',
    path: 'scan-login',
  },
]

// 会员权益项:对齐原项目 UserMembershipBenefits 3 项数据(原项目 index.vue:297-310)
// i18n key 不存在时用中文 fallback(后续补 key 后自动切换)
const membershipBenefits: ReadonlyArray<{ icon: string; key: string; fallback: string }> = [
  { icon: aiIconLocal, key: 'tail.21', fallback: t('tail.21') },
  { icon: courseIconLocal, key: 'tail.22', fallback: t('tail.22') },
  { icon: vipActIconLocal, key: 'tail.23', fallback: t('tail.23') },
]

// 格式化音频时间（秒 → mm:ss）
function formatAudioTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.floor(seconds % 60)
  return `${minutes}:${remainingSeconds < 10 ? '0' + remainingSeconds : remainingSeconds}`
}

// 视频首帧图生成(对齐原项目 getVideoPoster,L1355-1386)
function getVideoPoster(videoUrl: string): string {
  if (!videoUrl) return ''
  // 阿里云 OSS
  if (videoUrl.includes('aliyuncs.com') || videoUrl.includes('oss-cn-')) {
    return videoUrl + '?x-oss-process=video/snapshot,t_1000,m_fast'
  }
  // 腾讯云 COS
  if (videoUrl.includes('myqcloud.com') || videoUrl.includes('cos.')) {
    return videoUrl + '?ci-process=snapshot%2Fformat%3Djpg%2Ftime%3D1'
  }
  return ''
}

// 简化版 Markdown 渲染(对齐原项目 formatContent,L805-842,只处理代码块/加粗/换行)
function renderMarkdown(content: string): ReactNode {
  if (!content) return null
  const lines = content.split('\n')
  return lines.map((line, idx) => {
    // 代码块 ```...```
    if (line.startsWith('```')) {
      return (
        <ThemeRoot key={idx}>
          <View
            key={idx}
            style={{
              background: 'var(--color-muted)',
              padding: rpx(taroSpacing['xs-loose']),
              borderRadius: rnRadius.md,
              marginTop: rpx(taroSpacing.xs),
              marginBottom: rpx(taroSpacing.xs),
            }}
          >
            <Text
              style={{
                fontSize: taroType.label.fontSize,
                fontFamily: RN_FONT_FAMILIES.mono,
                color: 'var(--color-foreground)',
              }}
            >
              {line.replace(/```/g, '')}
            </Text>
          </View>
        </ThemeRoot>
      )
    }
    // 加粗 **text**
    const boldParts = line.split(/\*\*(.+?)\*\*/)
    if (boldParts.length > 1) {
      return (
        <ThemeRoot key={idx}>
          <Text
            key={idx}
            style={{
              fontSize: taroType.bodySm.fontSize,
              color: 'var(--color-muted-foreground)',
              lineHeight: 1.6,
            }}
          >
            {boldParts.map((part, i) =>
              i % 2 === 1 ? (
                <Text key={i} style={{ fontWeight: FONT_WEIGHTS.bold }}>
                  {part}
                </Text>
              ) : (
                part
              ),
            )}
          </Text>
        </ThemeRoot>
      )
    }
    // 普通行
    return (
      <ThemeRoot key={idx}>
        <Text
          key={idx}
          style={{
            fontSize: taroType.bodySm.fontSize,
            color: 'var(--color-muted-foreground)',
            lineHeight: 1.6,
            display: 'block',
          }}
        >
          {line || ' '}
        </Text>
      </ThemeRoot>
    )
  })
}

export default function UserIndex() {
  const tt = useTt()
  const { t } = useI18n()
  /* 微信 slider 的 activeColor / backgroundColor / blockColor 都走 wxml 原生属性位
     (与 style 槽是两个位置),不解析 CSS 变量、也不报错,只会静默回落宿主默认色 ⇒ 必须给 JS
     派生色值。三处共用下面这一枚已解析的 token 集:进度条已激活段与滑块取墨档 brand.DEFAULT
     (原意主色,随主题明暗翻转),轨道底色取中性微亮档 surface.muted(原意 muted 底),
     与同端已修好的那批 Switch 开关墨色同一先例(见 subscribe.tsx)。 */
  const { resolved } = useAppTheme()
  const tk = getRnTokens(resolved)
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)
  const [showBenefits, setShowBenefits] = useState<boolean>(false)
  // isshow: 对齐原项目，iOS 设备标识（UserCard 和会员权益在非 iOS 设备上显示）
  const [isshow] = useState<boolean>(() => {
    try {
      const systemInfo = getSystemInfoCompat()
      return systemInfo.platform === 'ios'
    } catch {
      return false
    }
  })
  const [activeTab, setActiveTab] = useState<number>(1)
  const [textContentList, setTextContentList] = useState<
    Array<{ title: string; time: string; content: string }>
  >([])
  const [imageContentList, setImageContentList] = useState<
    Array<{ title: string; time: string; imageList: string[] }>
  >([])
  const [videoContentList, setVideoContentList] = useState<
    Array<{ title: string; time: string; videoUrl: string }>
  >([])
  const [audioContentList, setAudioContentList] = useState<
    Array<{ title: string; time: string; audioUrl: string }>
  >([])
  const [contentLoading, setContentLoading] = useState<boolean>(false)
  // 音频播放状态
  const [audioPlayStates, setAudioPlayStates] = useState<Record<number, boolean>>({})
  const [audioProgress, setAudioProgress] = useState<Record<number, number>>({})
  const [audioCurrentTime, setAudioCurrentTime] = useState<Record<number, number>>({})
  const audioContextsRef = useRef<Record<number, Taro.InnerAudioContext>>({})
  // 视频播放弹窗
  const [showVideoPlayer, setShowVideoPlayer] = useState<boolean>(false)
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string>('')
  // 登录弹窗
  const [showLoginPopup, setShowLoginPopup] = useState<boolean>(false)
  // 登录弹窗协议勾选态(受控回传 LoginPopUp,与 RN 端 agreeChecked 同槽)
  const [agreeChecked, setAgreeChecked] = useState<boolean>(false)
  // 侧边栏抽屉
  const [showDrawer, setShowDrawer] = useState<boolean>(false)
  // 历史对话分组数据（对齐原项目 groupedData，实际由 API 填充）
  const [groupedData, setGroupedData] = useState<DrawerModelGroup[]>([])
  // 分享弹窗
  const [showSharePopup, setShowSharePopup] = useState<boolean>(false)

  const isLogin = useMemo(() => !!userInfo, [userInfo])

  const refresh = useCallback(() => {
    setUserInfo(isLoggedIn() ? getUserInfo() : null)
  }, [])

  // 按日期分组(对齐原项目 groupDataByDate)
  const groupDataByDate = useCallback(
    (
      chats: Array<{ id: string; title: string; time: string; modelName?: string }>,
    ): DrawerModelGroup[] => {
      const modelMap = new Map<
        string,
        Array<{ id: string; title: string; time: string; modelName?: string }>
      >()
      for (const chat of chats) {
        const modelName = chat.modelName || t('tail.15')
        if (!modelMap.has(modelName)) modelMap.set(modelName, [])
        modelMap.get(modelName)!.push(chat)
      }
      return Array.from(modelMap.entries()).map(([modelName, modelChats]) => {
        const dateMap = new Map<
          string,
          Array<{ id: string | number; title: string; date: string }>
        >()
        for (const chat of modelChats) {
          const dateKey = chat.time ? chat.time.slice(0, 7) : tt('ai.agentList.tabRecent', '最近') // YYYY-MM 分组
          if (!dateMap.has(dateKey)) dateMap.set(dateKey, [])
          dateMap.get(dateKey)!.push({ id: chat.id, title: chat.title, date: chat.time })
        }
        return {
          modelName,
          dateGroups: Array.from(dateMap.entries()).map(([date, items]) => ({
            date,
            chats: items,
          })),
        }
      })
    },
    [t, tt],
  )

  // 加载历史对话(对齐原项目 loadHistoryChat)
  const loadHistoryChat = useCallback(async () => {
    // 游客态不发账号级鉴权接口:未登录时后端必回 401,没有历史可展示。
    if (!isLoggedIn()) {
      setGroupedData([])
      return
    }
    try {
      const res = (await api.getChatHistory({ page: 1, pageSize: 20 })) as {
        list?: Array<{ id: string; title: string; time: string; messages?: unknown[] }>
      }
      const rawList = Array.isArray(res?.list) ? res.list : []
      setGroupedData(
        groupDataByDate(rawList.map((c) => ({ id: c.id, title: c.title, time: c.time }))),
      )
    } catch {
      // 历史对话加载失败:清空态 + 明确提示(本支在鉴权就绪后调用,失败多为网络/服务端,
      // 静默会让用户误以为"确实没有历史",无重试线索)
      setGroupedData([])
      onToast(t('common.failed'), { kind: 'error' })
    }
  }, [groupDataByDate, t])

  // 加载内容数据(对齐原项目 loadContentByTab)
  const loadContentByTab = useCallback(async (tabId: number) => {
    // 游客态不发账号级鉴权接口(/ai/my-creation 必 401),直接展示空内容态。
    if (!isLoggedIn()) {
      if (tabId === 1) setTextContentList([])
      else if (tabId === 2) setImageContentList([])
      else if (tabId === 3) setVideoContentList([])
      else if (tabId === 4) setAudioContentList([])
      setContentLoading(false)
      return
    }
    setContentLoading(true)
    try {
      const res = (await api.getMyCreation({ type: tabId, page: 1, pageSize: 10 })) as {
        list?: unknown[]
      }
      const rawList = Array.isArray(res?.list) ? res.list : []
      if (tabId === 1) {
        setTextContentList(
          rawList.map((r) => {
            const item = r as Record<string, unknown>
            return {
              title: String(item['title'] ?? ''),
              time: String(item['time'] ?? item['createTime'] ?? ''),
              content: String(item['content'] ?? ''),
            }
          }),
        )
      } else if (tabId === 2) {
        setImageContentList(
          rawList.map((r) => {
            const item = r as Record<string, unknown>
            return {
              title: String(item['title'] ?? ''),
              time: String(item['time'] ?? item['createTime'] ?? ''),
              imageList: Array.isArray(item['imageList']) ? (item['imageList'] as string[]) : [],
            }
          }),
        )
      } else if (tabId === 3) {
        setVideoContentList(
          rawList.map((r) => {
            const item = r as Record<string, unknown>
            return {
              title: String(item['title'] ?? ''),
              time: String(item['time'] ?? item['createTime'] ?? ''),
              videoUrl: String(item['videoUrl'] ?? ''),
            }
          }),
        )
      } else if (tabId === 4) {
        setAudioContentList(
          rawList.map((r) => {
            const item = r as Record<string, unknown>
            return {
              title: String(item['title'] ?? ''),
              time: String(item['time'] ?? item['createTime'] ?? ''),
              audioUrl: String(item['audioUrl'] ?? ''),
            }
          }),
        )
      }
    } catch {
      if (tabId === 1) setTextContentList([])
      else if (tabId === 2) setImageContentList([])
      else if (tabId === 3) setVideoContentList([])
      else if (tabId === 4) setAudioContentList([])
    } finally {
      setContentLoading(false)
    }
  }, [])

  const maskPhone = useCallback((phone: string) => {
    return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
  }, [])

  const toggleBenefits = useCallback(() => setShowBenefits((v) => !v), [])

  // i18n key 不存在时(t 返回 key 本身)回退到中文文案
  const tf = useCallback(
    (key: string, fallback: string): string => {
      const v = t(key)
      return v === key ? fallback : v
    },
    [t],
  )

  function goLogin() {
    // 一键登录链路已接入 LoginPopUp(对齐原项目 getPhoneNumber L577-712):
    // Button openType="getPhoneNumber" → onOneClickLogin → api.openId + api.getPhoneNumber
    setShowLoginPopup(true)
  }

  /**
   * 扫一扫确认 PC 登录:扫到 ticket → POST /auth/qr/confirm。
   * 取消扫码属常态(用户点了返回),静默返回不弹错;判据与 RN 端共用 @ihui/shared。
   */
  async function handleScanLogin() {
    if (!isLoggedIn()) {
      onToast(t('scanLogin.needLogin'), { kind: 'info' })
      return
    }
    let raw = ''
    try {
      const res = await Taro.scanCode({ scanType: ['qrCode'] })
      raw = res.result
    } catch {
      return
    }
    const ticket = parseQrLoginTicket(raw)
    if (!ticket) {
      onToast(t('scanLogin.invalidCode'), { kind: 'error' })
      return
    }
    try {
      await api.confirmQrLogin(ticket)
      onToast(t('scanLogin.success'), { kind: 'success' })
    } catch {
      onToast(t('scanLogin.failed'), { kind: 'error' })
    }
  }

  function goPage(path: string) {
    if (path === 'scan-login') {
      void handleScanLogin()
      return
    }
    // 跳失败必须出声:原先无 fail 分支,目标路径不在册时用户点了毫无反应,
    // 连"这一跳没执行"都看不到(同源的一批死链就是这么长期活下来的)。
    Taro.navigateTo({
      url: path,
      fail: () => onToast(t('common.failed'), { kind: 'error' }),
    })
  }

  /** 菜单行:原生页走 goPage;Web 能力页走已登录 WebView(先取 sso_code)。 */
  function goMenu(item: { path?: string; webPath?: string; key: string; fallback?: string }) {
    if (item.webPath) {
      const title = item.fallback ? tt(item.key, item.fallback) : t(item.key)
      void openAuthedWebView(`${WEB_BASE_URL}${item.webPath}`, title)
      return
    }
    if (item.path) goPage(item.path)
  }

  function handleLogout() {
    Taro.showModal({
      title: t('common.hint'),
      content: t('user.logoutConfirm'),
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.logout()
          } catch {
            // 忽略退出接口错误
          }
          clearAuth()
          setUserInfo(null)
          onToast(t('user.loggedOut'), { kind: 'success' })
        }
      },
    })
  }

  // 图片预览（对齐原项目 previewImage）
  function previewImage(currentUrl: string, urlList: string[]) {
    Taro.previewImage({
      current: currentUrl,
      urls: urlList || [currentUrl],
    })
  }

  // 切换音频播放/暂停（对齐原项目 toggleAudioPlay）
  function toggleAudioPlay(index: number, audioUrl: string) {
    const isPlaying = !audioPlayStates[index]
    setAudioPlayStates((prev) => ({ ...prev, [index]: isPlaying }))

    if (isPlaying) {
      const audioContext = Taro.createInnerAudioContext()
      audioContext.src = audioUrl
      audioContext.volume = 1

      audioContextsRef.current[index] = audioContext

      audioContext.onTimeUpdate(() => {
        const duration = audioContext.duration || 0
        const currentTime = audioContext.currentTime || 0
        const progress = duration > 0 ? (currentTime / duration) * 100 : 0
        setAudioProgress((prev) => ({ ...prev, [index]: progress }))
        setAudioCurrentTime((prev) => ({ ...prev, [index]: currentTime }))
      })

      audioContext.onEnded(() => {
        setAudioPlayStates((prev) => ({ ...prev, [index]: false }))
        setAudioProgress((prev) => ({ ...prev, [index]: 100 }))
        setAudioCurrentTime((prev) => ({ ...prev, [index]: audioContext.duration || 0 }))
        cleanupAudioContext(index)
      })

      audioContext.onError(() => {
        setAudioPlayStates((prev) => ({ ...prev, [index]: false }))
        cleanupAudioContext(index)
      })

      audioContext.play()
    } else {
      const audioContext = audioContextsRef.current[index]
      if (audioContext) {
        audioContext.pause()
        cleanupAudioContext(index)
      }
    }
  }

  // 清理音频上下文（对齐原项目 cleanupAudioContext）
  function cleanupAudioContext(index: number) {
    const audioContext = audioContextsRef.current[index]
    if (audioContext) {
      audioContext.stop()
      audioContext.destroy()
      delete audioContextsRef.current[index]
    }
  }

  // 处理音频进度条变化（对齐原项目 onAudioProgressChange）
  function onAudioProgressChange(index: number, e: { detail: { value: number } }) {
    const progress = e.detail.value
    setAudioProgress((prev) => ({ ...prev, [index]: progress }))

    const audioContext = audioContextsRef.current[index]
    if (audioContext && audioContext.duration) {
      const seekTime = (progress / 100) * audioContext.duration
      audioContext.seek(seekTime)
      setAudioCurrentTime((prev) => ({ ...prev, [index]: seekTime }))
    }
  }

  // 下载音频（对齐原项目 downloadAudio）
  function downloadAudio(audioUrl: string) {
    if (!audioUrl) {
      onToast(tf('user.audio.invalidUrl', '音频地址无效'), { kind: 'error' })
      return
    }

    Taro.showLoading({
      title: tf('user.audio.preparing', '准备下载...'),
    })

    const downloadTask = Taro.downloadFile({
      url: audioUrl,
      success: (res) => {
        if (res.statusCode === 200) {
          Taro.showLoading({
            title: tf('user.audio.saving', '保存中...'),
          })

          Taro.saveFile({
            tempFilePath: res.tempFilePath,
            success: () => {
              Taro.hideLoading()
              onToast(tf('user.audio.downloadSuccess', '下载成功'), { kind: 'success' })
            },
            fail: () => {
              Taro.hideLoading()
              onToast(tf('user.audio.downloadFail', '保存失败'), { kind: 'error' })
            },
          })
        } else {
          Taro.hideLoading()
          onToast(tf('user.audio.downloadFail', '下载失败'), { kind: 'error' })
        }
      },
      fail: () => {
        Taro.hideLoading()
        onToast(tf('user.audio.downloadFail', '下载失败'), { kind: 'error' })
      },
    })

    downloadTask.onProgressUpdate((res) => {
      Taro.showLoading({
        title: `${tf('user.audio.downloading', '下载中...')} ${res.progress}%`,
      })
    })
  }

  // 打开视频播放器（对齐原项目 openVideoPlayer）
  function openVideoPlayer(videoUrl: string) {
    if (!videoUrl) {
      onToast(tf('user.video.invalidUrl', '视频地址无效'), { kind: 'error' })
      return
    }
    setCurrentVideoUrl(videoUrl)
    setShowVideoPlayer(true)
  }

  // 关闭视频播放器
  function closeVideoPlayer() {
    setShowVideoPlayer(false)
    setCurrentVideoUrl('')
  }

  // 处理反馈按钮点击（对齐原项目 @feedback-click → handleFeedbackClick）
  function handleFeedbackClick() {
    // 反馈页在 pkg-user 分包(user/feedback)。原写法 /pages/feedback/index 在主包从未存在过,
    // 且 fail 回退到同一条坏路径 ⇒ 三处悬浮按钮 + 本页反馈项点了全无反应。
    Taro.navigateTo({
      url: '/pkg-user/user/feedback?pageType=list',
      fail: () =>
        onToast(tt('toastFallback.feedbackOpenFailed', '反馈页打开失败,请稍后重试'), {
          kind: 'error',
        }),
    })
  }

  // 处理返回首页（对齐原项目 @pack → onPackClick）
  function onPackClick() {
    Taro.switchTab({ url: '/pages/index/index' })
  }

  // 复制官网链接（对齐原项目 copyWebsiteLink）
  function copyWebsiteLink() {
    const websiteUrl = 'https://www.aizhs.top'
    Taro.setClipboardData({
      data: websiteUrl,
      success: () => {
        onToast(tf('user.websiteLinkCopied', '已复制官网地址，请在浏览器打开'), {
          kind: 'info',
          duration: 2000,
        })
      },
      fail: () => {
        onToast(tf('user.websiteLinkFail', '复制失败，请重试'), { kind: 'error', duration: 2000 })
      },
    })
  }

  // 打开/关闭侧边栏抽屉
  const toggleDrawer = useCallback(() => {
    setShowDrawer((v) => !v)
  }, [])

  // 分享弹窗
  const openSharePopup = useCallback(() => {
    setShowSharePopup(true)
  }, [])

  const closeSharePopup = useCallback(() => {
    setShowSharePopup(false)
  }, [])

  // 历史对话项点击回调（对齐原项目 onChatItemClick）
  const handleChatItemClick = useCallback(
    (chat: DrawerChatItem) => {
      toggleDrawer()
      // 对齐原项目 handleShowFullList:携带 chatId + title 参数
      Taro.navigateTo({
        url: `/pkg-ai/ai/chat?chatId=${chat.id}&title=${encodeURIComponent(chat.title)}`,
        fail: () => onToast(tt('community.text11', '对话页未配置'), { kind: 'error' }),
      })
    },
    [toggleDrawer, tt],
  )

  // 会员权益点击跳转
  const goVipDetail = useCallback(() => {
    // 对齐原项目 openIntroduce/openIntroduces/openIntroduces2:按 isVip 分流
    const isVip = userInfo?.isVip ? 1 : 0
    const routeMap: Record<number, string> = {
      0: '/pkg-shop/vip/index?type=IntroducePopup', // 非会员:开通 VIP
      1: '/pkg-shop/vip/index?type=IntroducePopups', // 会员:成为操盘手
      2: '/pkg-shop/vip/index?type=PrivateAdvisory', // 操盘手:加入私董会
    }
    // noUncheckedIndexedAccess 下 routeMap[isVip] 为 string | undefined,用 ?? 兜底
    const url = routeMap[isVip] ?? '/pkg-shop/vip/index'
    Taro.navigateTo({ url, fail: () => Taro.navigateTo({ url: '/pkg-shop/vip/index' }) })
  }, [userInfo?.isVip])

  // 对齐原项目 tabList
  const tabList = useMemo(
    () => [
      { id: 1, name: tf('user.tab.text', '文本') },
      { id: 2, name: tf('user.tab.image', '图片') },
      { id: 3, name: tf('user.tab.video', '视频') },
      { id: 4, name: tf('user.tab.audio', '音频') },
    ],
    [tf],
  )

  // 对齐原项目 handleTabChange
  function handleTabChange(item: { id: number; name: string }) {
    setActiveTab(item.id)
    void loadContentByTab(item.id)
  }

  // 编辑个人资料(对齐原项目 handleEditProfile:已登录也弹 LoginPopUp 编辑资料)
  const goProfile = useCallback(() => {
    if (!isLogin) {
      goLogin()
      return
    }
    setShowLoginPopup(true)
  }, [isLogin])

  // G-933 冷启动门控：loadHistoryChat → GET /api/ai/history(ai-user-model-chat.ts:448 用
  // request.userId!，插件级 preHandler :246，前缀 /api/ai 见 routes/index.ts:828)需鉴权；
  // refresh() 读的是本机存储、loadContentByTab(1) 是公开内容 tab，两支**照发**，只延后历史那支。
  const { waitUntilReady } = useAuthReadyGate()

  // 登录页已删(2026-10-23)⇒ 本页那个弹窗是全端唯一的登录界面。
  // 别的页面(401、登出、注销完成、重置密码成功)不弹页面,只留一张条子 + 切到本页;
  // 这里既在挂载时读一次(覆盖"刚从别处切过来"),也订阅变化(覆盖"已经在本页时被要登录")。
  useEffect(() => {
    const openIfRequested = () => {
      if (consumeLoginIntent()) setShowLoginPopup(true)
    }
    openIfRequested()
    return subscribeLoginIntent(openIfRequested)
  }, [])

  useDidShow(() => {
    refresh()
    void loadContentByTab(1) // 默认加载文本 tab
    waitUntilReady(() => {
      void loadHistoryChat()
    })
  })

  // 对齐原项目 onShareAppMessage:用 getShareInfo 注入 inviteCode(从 storage 读取)
  useShareAppMessage(() =>
    getShareInfo(
      '/pages/index/index',
      t('share.appTitle'),
      aizhsUrl('remote-images/share_zhz.png'),
    ),
  )
  useShareTimeline(() => ({
    title: t('share.timelineTitle'),
    query: '',
  }))

  return (
    <ThemeRoot>
      {/* 底部留位取单一出处 `constants/tab-bar-metrics`:自定义 tabBar 是浮层
          (实测 windowHeight == screenHeight,不压缩页面视口)⇒ 页面根容器自己让位。
          原端内手写的 `pb-[calc(160rpx+env(safe-area-inset-bottom))]`(= 80px,同一名目的
          第二份量)已由该常量取代,不再留两个互相覆盖的 padding。 */}
      <View
        className="min-h-screen"
        style={{
          background: 'var(--color-background)',
          paddingBottom: TAB_BAR_PAGE_RESERVE_CSS,
        }}
      >
        {/* ===== DrawerComponent 侧边栏抽屉（对齐原项目结构：outContainer → DrawerComponent → FloatBox → navigation-bars） ===== */}
        <DrawerComponent
          visible={showDrawer}
          onClose={toggleDrawer}
          side="left"
          statusBarHeight={statusBarHeight}
          groupedData={groupedData}
          userinfo={
            userInfo
              ? { avatar: userInfo.avatar, nickname: userInfo.userName || userInfo.nickname }
              : undefined
          }
          onMenuItemClick={(item) => {
            toggleDrawer()
            // 分组菜单 key→路由走 utils/drawer-actions 单一源:
            // 旧表里的 /pages/demand|inspiration|dynamic 三个页早就不存在,点了无任何反馈
            openDrawerMenu(item.key, tt)
          }}
          onLabelItemClick={(item) => {
            toggleDrawer()
            // 旧表把 company/freebie 写死成 /pages/company|freebie/index(两个都不存在);
            // 正解与 AI 社区页同一出口:公司→分销页,领取资料→复制飞书链接
            openDrawerLabel(item.key, tt)
          }}
          onChatItemClick={handleChatItemClick}
          onCreateChat={() => {
            toggleDrawer()
            // /pages/index/index 不是 tabBar 页:原写法 switchTab 必失败,点了等于没反应
            Taro.navigateTo({
              url: '/pages/index/index',
              fail: () =>
                Taro.navigateTo({
                  url: '/pkg-ai/ai/chat',
                  fail: () => onToast(t('community.text8'), { kind: 'error' }),
                }),
            })
          }}
          onRemoveChat={(chat) => {
            Taro.showModal({
              title: t('common.hint'),
              content: t('community.confirm12'),
              success: async (res) => {
                if (res.confirm) {
                  try {
                    await api.removeModelChat(String(chat.id))
                    onToast(tt('message.deleted', '已删除'), { kind: 'success' })
                    void loadHistoryChat()
                  } catch {
                    onToast(tt('developer.index.deleteFail', '删除失败'), { kind: 'error' })
                  }
                }
              },
            })
          }}
        />

        {/* ===== FloatBox 浮动组件 ===== */}
        <FloatBox />

        {/* ===== 导航栏(对齐原项目 navigation-bars: showFeedback / @pack / @feedback-click / @menu-click) ===== */}
        <NavBar
          variant="ai-home"
          title={tf('user.title', '我的')}
          textColor="var(--color-foreground)"
          showFeedback
          onMenuClick={toggleDrawer}
          onFeedbackClick={handleFeedbackClick}
          onPack={onPackClick}
        />

        {/* ===== 用户信息头部 ===== */}
        <View
          className="pt-[120rpx] px-[20rpx] pb-[48rpx]"
          style={{ background: 'var(--color-background)' }}
        >
          {userInfo ? (
            <View className="flex items-center">
              {/* 使用 UserInfoCard 替换内联用户信息 */}
              <View className="flex-1">
                <UserInfoCard
                  avatar={userInfo.avatar}
                  nickname={userInfo.userName || userInfo.nickname || t('common.user')}
                  isVip={!!userInfo.isVip}
                  vipTitle={userInfo.isVip ? 'VIP' : undefined}
                  desc={userInfo.phone ? maskPhone(userInfo.phone) : undefined}
                  onClick={goProfile}
                  // ===== 9 项核心功能 props(对齐原项目 UserInfoCard.vue)=====
                  // growthValue/growthMax/tokenValue 暂未纳入 UserInfo 类型,用精确类型断言读取
                  growthValue={(userInfo as { growthValue?: number }).growthValue}
                  growthMax={(userInfo as { growthMax?: number }).growthMax}
                  tokenValue={(userInfo as { tokenValue?: number }).tokenValue}
                  identityType={userInfo.isVip ? 1 : 0}
                  onWallet={() =>
                    Taro.navigateTo({
                      url: '/pkg-shop/token/balance',
                      // 同型根因B:XUI-018 后 /pagesA/* 分包已不存在,备用入口改指在册的钱包页。
                      fail: () => Taro.navigateTo({ url: '/pkg-shop/wallet/index' }),
                    })
                  }
                  onUnsubscribe={() =>
                    Taro.showModal({
                      title: t('common.hint'),
                      content: t('user.confirm3'),
                      success: async (res) => {
                        if (!res.confirm || !userInfo) return
                        try {
                          // 对齐原项目 unsubscribe L933-972:优先取消微信支付订阅合约
                          const contractsRes = (await api.listRecurringContracts()) as {
                            list?: Array<{ id: number; status: string }>
                          }
                          const activeContract = contractsRes?.list?.find(
                            (c) => c.status === 'active',
                          )
                          if (activeContract) {
                            await api.cancelRecurringContract(activeContract.id, '用户主动退订')
                          } else {
                            // 无 active 订阅合约(可能是积分兑换 VIP),降级更新本地 isVip 标记
                            await api.updateProfile({ isVip: false })
                          }
                          setUserInfo({ ...userInfo, isVip: false })
                          onToast(tt('user.success4', '退订成功'), { kind: 'success' })
                        } catch {
                          onToast(tt('user.failed5', '退订失败，请联系客服'), { kind: 'error' })
                        }
                      },
                    })
                  }
                  onOpenVip={goVipDetail}
                  onOpenLevel={() =>
                    Taro.navigateTo({
                      url: '/pkg-shop/vip/index?type=levelPopup',
                      fail: () => onToast(tt('user.text6', '等级介绍页未配置'), { kind: 'error' }),
                    })
                  }
                  onLogin={goLogin}
                />
              </View>
              {/* 分享按钮 */}
              <Button variant="bare"
                ariaRole="button"
                ariaLabel={tt('share.title', '分享')}
                className="ml-[20rpx] flex-shrink-0 w-[72rpx] h-[72rpx] rounded-lg flex items-center justify-center border border-solid border-line-container"
                style={{ background: 'var(--color-card)' }}
                hoverClass="opacity-60"
                onClick={openSharePopup}
              >
                <LineIcon
                  className="text-title text-primary"
                  name="share-2"
                  size={32}
                  color="var(--color-muted-foreground)"
                />
              </Button>
            </View>
          ) : (
            <Button variant="bare" className="flex items-center justify-start" hoverClass="opacity-60" onClick={goLogin}>
              <Image
                className="w-[120rpx] h-[120rpx] rounded-md"
                src={defaultAvatar}
                mode="aspectFill"
              />
              <View className="ml-[24rpx]">
                <Text className="block text-foreground text-subtitle font-semibold">
                  {t('user.tapLogin')}
                </Text>
                <Text className="block mt-[8rpx] text-foreground text-label opacity-85">
                  {t('user.loginHint')}
                </Text>
              </View>
            </Button>
          )}
        </View>

        {/* ===== LoginPopUp 登录弹窗（对齐原项目 loginPopUp） ===== */}
        <LoginPopUp
          visible={showLoginPopup}
          defaultAvatar={defaultAvatar}
          userInfo={
            userInfo
              ? {
                  nickname: userInfo.nickname || userInfo.userName,
                  avatar: userInfo.avatar,
                  isVip: userInfo.isVip ? 1 : 0,
                  identityTypy: 0,
                }
              : undefined
          }
          onClose={() => setShowLoginPopup(false)}
          agreeChecked={agreeChecked}
          onAgreeChange={setAgreeChecked}
          onUpgrade={goVipDetail}
          onWebAuthLogin={() => {
            // 网页授权登录(G-957):打开 web 中转页 /sso/login(client_id=miniapp-taro),
            // web 端签发一次性 sso_code 后经 wx.miniProgram.postMessage 回传,由
            // pages/webview 的 onMessage 换登录态后 reLaunch 首页(回传腿已接管)。
            // 收弹窗再跳,避免返回时弹窗还挂在「我的」页上。
            setShowLoginPopup(false)
            // 2026-10-31 第 24 批:先生成并记下 state(随机源拿不到会抛),再带上它跳转;
            // 回传侧按同一份 state 比对,别人投的码不认。
            void beginMiniappSso()
              .then((state) => {
                navigateToWebView(
                  getSsoLoginUrl(SSO_REDIRECT_URI, state),
                  tf('login.webAuthLogin', '网页授权登录'),
                )
              })
              .catch(() => {
                onToast(tf('login.loginFailed', '登录失败'), { kind: 'error' })
              })
          }}
          onOneClickLogin={async ({ loginCode, phoneCode }) => {
            try {
              // 一键登录:两个 code 一次交给后端,手机号由微信侧验证后换回(客户端不自报字段)。
              //
              // 旧写法在这里做了两跳,而**两跳都是死的**:
              //  ① `api.openId(loginCode)` 后读 `openIdRes.token` —— 但 GET /auth/wechat/mini/login
              //     的响应里从来没有 `token` 这个字段(它回的是 accessToken),所以恒 undefined;
              //  ② 兜底那跳 `api.getPhoneNumber({code: phoneCode, phoneCode: loginCode})`
              //     把两个 code **传反**了,而后端 /mini/phone 从 query 取 code(客户端发的是 body)、
              //     还要求已登录、也不回 token。
              // 三重断裂叠在一起,这个按钮从上线起就没成功登录过任何人。
              const res = await api.oneTapLogin({ loginCode, phoneCode })
              if (!res?.accessToken) {
                onToast(tf('login.noToken', '登录失败,未获取到 token'), { kind: 'error' })
                return
              }
              setToken(res.accessToken)
              if (res.refreshToken) setRefreshToken(res.refreshToken)
              // 后端已随 token 一起回 user(形状对齐 /auth/login/sms),不必再打一次 profile
              if (res.user) persistUserInfo(res.user)
              // 登录态的唯一内存副本:store 模块在 App 启动时就读过 storage,
              // 此处只写 storage 不会让 useUserStore 的订阅者(聊天欢迎区等)刷新。
              useUserStore.setState({
                token: res.accessToken,
                refreshToken: res.refreshToken ?? '',
                user: (res.user as UserInfo | undefined) ?? getUserInfo(),
              })
              setShowLoginPopup(false)
              refresh()
              onToast(tf('login.loginSuccess', '登录成功'), { kind: 'success' })
            } catch {
              onToast(tf('login.loginFailed', '登录失败,请重试'), { kind: 'error' })
            }
          }}
          onPasswordLogin={async (account, password) => {
            // 账号密码是"微信手机号一键验证拿不到"时的退路(权限没开通 / 用户拒授权 / appid 无该能力)。
            // 失败一律抛回弹窗由它 toast 原因 —— 这里吞掉错误就等于让人对着一个没反应的按钮。
            const res = await api.loginByPassword(account, password)
            if (!res?.accessToken) {
              throw new Error(tf('login.loginFailed', '登录失败,请重试'))
            }
            setToken(res.accessToken)
            if (res.refreshToken) setRefreshToken(res.refreshToken)
            if (res.user) persistUserInfo(res.user)
            useUserStore.setState({
              token: res.accessToken,
              refreshToken: res.refreshToken ?? '',
              user: (res.user as UserInfo | undefined) ?? getUserInfo(),
            })
            setShowLoginPopup(false)
            refresh()
            onToast(tf('login.loginSuccess', '登录成功'), { kind: 'success' })
          }}
          onNicknameChange={async (nickname) => {
            if (!userInfo) return
            try {
              // 对齐原项目 onLogin L587-624:bindUser(open_id, nickname, phone, avatar, fileName)
              // open_id/fileName 需要微信登录后获取,此处仅传本地已有字段
              // bindUser API 参数类型为 unknown(api/index.ts),用本地接口约束字段
              const params: BindUserParams = {
                nickname,
                userId: userInfo.id ?? userInfo.uuid,
                phone: userInfo.phone,
                avatar: userInfo.avatar,
              }
              await api.bindUser(params)
              setUserInfo({ ...userInfo, nickname })
              onToast(tt('about.apiSettings.savedTip', '保存成功'), { kind: 'success' })
            } catch {
              onToast(tt('businessCardEditor.saveFailed', '保存失败'), { kind: 'error' })
            }
          }}
        />

        {/* ===== UserCard 功能卡片（对齐原项目 user_cards.vue，非 iOS 显示） ===== */}
        {!isshow ? (
          <View className="mx-[20rpx]">
            <UserCard onGoPage={goPage} />
          </View>
        ) : null}

        {/* ===== 会员权益卡片(对齐 RN ProfileScreen membershipHeader:标题 + chevron-down 旋转) ===== */}
        {!isshow ? (
          <View className="membership-benefits-container mx-[20rpx] mt-[16rpx] mb-none">
            {/* 折叠头:点击展开/收起(对齐 RN membershipHeaderText + membershipArrow) */}
            <Button variant="bare"
              className="membership-benefits-header"
              hoverClass="opacity-60"
              onClick={toggleBenefits}
            >
              <Text className="membership-benefits-title">
                {tf('user.membershipBenefits', '会员权益')}
              </Text>
              <View className={`membership-benefits-arrow ${showBenefits ? 'arrow-rotate' : ''}`}>
                <LineIcon
                  className="arrow-icon"
                  name="chevron-down"
                  size={48}
                  color="var(--color-muted-foreground)"
                />
              </View>
            </Button>
            {/* 会员权益内容（对齐原项目 membership-benefits-content v-show="showMembershipBenefits"） */}
            {showBenefits ? (
              <View className="membership-benefits-content">
                <View className="flex flex-wrap px-[8rpx] pb-[16rpx] bg-card rounded-lg">
                  {membershipBenefits.map((b) => (
                    <View key={b.key} className="w-1/3 flex flex-col items-center py-[16rpx]">
                      {renderIcon(
                        b.icon,
                        'text-[length:var(--text-headline)]',
                        'w-[44rpx] h-[44rpx]',
                      )}
                      <Text className="mt-[8rpx] text-label text-foreground text-center">
                        {tf(b.key, b.fallback)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ===== StudyBar + 内容展示区 ===== */}
        <View className="content-display-area">
          {/* StudyBar Tab 切换 — 对齐原项目 <StudyBar :barList="tabList" @change="handleTabChange" /> */}
          <StudyBar barList={tabList} onChange={handleTabChange} />

          {/* 内容展示区 */}
          <View className="content-list">
            {/* 加载状态(对齐原项目 contentLoading) */}
            {contentLoading ? (
              <View className="py-[96rpx] flex items-center justify-center">
                <Text
                  style={{
                    fontSize: taroType.body.fontSize,
                    color: 'var(--color-muted-foreground)',
                  }}
                >
                  {tf('common.loading', '加载中...')}
                </Text>
              </View>
            ) : null}
            {/* 文本内容 */}
            {activeTab === 1 && (
              <View>
                {textContentList.length === 0 ? (
                  <View className="py-[96rpx] flex items-center justify-center">
                    <EmptyState
                      text={tf('user.empty.text', '暂无文本内容')}
                      aiPrompt="还没有发过文本内容，帮我看看发什么内容比较受欢迎或者怎么开始创作"
                    />
                  </View>
                ) : (
                  textContentList.map((item, index) => (
                    <View key={index} className="bg-card rounded-lg p-[24rpx] user-content-text">
                      <View className="flex-row items-center justify-between mb-[12rpx]">
                        <Text className="text-title font-semibold text-foreground">
                          {item.title}
                        </Text>
                        <Text className="text-label text-muted-foreground">{item.time}</Text>
                      </View>
                      {renderMarkdown(item.content)}
                    </View>
                  ))
                )}
              </View>
            )}

            {/* 图片内容 */}
            {activeTab === 2 && (
              <View>
                {imageContentList.length === 0 ? (
                  <View className="py-[96rpx] flex items-center justify-center">
                    <EmptyState
                      text={tf('user.empty.image', '暂无图片内容')}
                      aiPrompt="还没有发过图片内容，帮我看看配什么图比较吸引人或者怎么开始创作"
                    />
                  </View>
                ) : (
                  imageContentList.map((item, index) => (
                    <View key={index} className="bg-card rounded-lg p-[24rpx] user-content-image">
                      <View className="flex-row items-center justify-between mb-[12rpx]">
                        <Text className="text-title font-semibold text-foreground">
                          {item.title}
                        </Text>
                        <Text className="text-label text-muted-foreground">{item.time}</Text>
                      </View>
                      {/* 纵向单列大图(对齐 RN imageColumn gap rpx(taroSpacing.sm) + imageColumnImg 高 200dp)*/}
                      <View className="flex flex-col" style={{ gap: rpx(taroSpacing.sm) }}>
                        {(item.imageList || []).map((imgUrl, imgIdx) => (
                          <Image
                            ariaLabel={tt('chat.imagePreviewA11y', '图片预览')}
                            key={imgIdx}
                            src={imgUrl}
                            mode="aspectFill"
                            style={{ width: '100%', height: rpx(400), borderRadius: rnRadius.lg }}
                            onClick={() => previewImage(imgUrl, item.imageList)}
                          />
                        ))}
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* 视频内容 */}
            {activeTab === 3 && (
              <View>
                {videoContentList.length === 0 ? (
                  <View className="py-[96rpx] flex items-center justify-center">
                    <EmptyState
                      text={tf('user.empty.video', '暂无视频内容')}
                      aiPrompt="还没有发过视频内容，帮我看看拍什么类型的视频比较合适或者怎么开始创作"
                    />
                  </View>
                ) : (
                  videoContentList.map((item, index) => (
                    <View
                      key={index}
                      className="bg-card rounded-lg overflow-hidden user-content-video"
                    >
                      <View className="flex-row items-center justify-between p-[24rpx] pb-[12rpx]">
                        <Text className="text-title font-semibold text-foreground">
                          {item.title}
                        </Text>
                        <Text className="text-label text-muted-foreground">{item.time}</Text>
                      </View>
                      <View
                        ariaRole="button"
                        ariaLabel={tt('livePlayback.play', '播放')}
                        className="relative mx-[24rpx] mb-[24rpx] rounded-lg overflow-hidden bg-muted"
                        style={{ height: rpx(400) }}
                        hoverClass="opacity-60"
                        onClick={() => openVideoPlayer(item.videoUrl)}
                      >
                        {/* 视频封面图(对齐原项目 getVideoPoster)*/}
                        {getVideoPoster(item.videoUrl) ? (
                          <Image
                            src={getVideoPoster(item.videoUrl)}
                            mode="aspectFill"
                            style={{ width: '100%', height: '100%' }}
                          />
                        ) : null}
                        <View className="absolute inset-none flex items-center justify-center">
                          <View className="w-[120rpx] h-[120rpx] rounded-2xl bg-[var(--color-black-50)] flex items-center justify-center">
                            <LineIcon
                              name="play"
                              size={60}
                              color="var(--color-white-98)"
                              className="w-[60rpx] h-[60rpx]"
                            />
                          </View>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* 音频内容 */}
            {activeTab === 4 && (
              <View>
                {audioContentList.length === 0 ? (
                  <View className="py-[96rpx] flex items-center justify-center">
                    <EmptyState
                      text={tf('user.empty.audio', '暂无音频内容')}
                      aiPrompt="还没有发过音频内容，帮我看看做什么样的音频内容比较合适或者怎么开始创作"
                    />
                  </View>
                ) : (
                  audioContentList.map((item, index) => (
                    <View key={index} className="bg-card rounded-lg p-[24rpx] user-content-audio">
                      <View className="flex-row items-center justify-between mb-[12rpx]">
                        <Text className="text-title font-semibold text-foreground">
                          {item.title}
                        </Text>
                        <Text className="text-label text-muted-foreground">{item.time}</Text>
                      </View>
                      <View className="flex-row items-center gap-[12rpx]">
                        {/* 播放/暂停按钮(对齐 RN audioPlayBtn 36dp→72rpx 圆角 16rpx) */}
                        <Button variant="bare"
                          ariaRole="button"
                          ariaLabel={audioPlayStates[index] ? t('ai.stop') : t('livePlayback.play')}
                          className="w-[72rpx] h-[72rpx] rounded-lg flex items-center justify-center"
                          style={{ background: 'var(--color-primary)', flexShrink: 0 }}
                          hoverClass="opacity-60"
                          onClick={() => toggleAudioPlay(index, item.audioUrl)}
                        >
                          <LineIcon
                            name={audioPlayStates[index] ? 'pause' : 'play'}
                            size={32}
                            color="var(--color-primary-foreground)"
                            className="w-[32rpx] h-[32rpx]"
                          />
                        </Button>
                        {/* 进度条 */}
                        <View className="flex-1" style={{ minWidth: 0 }}>
                          <Slider
                            value={audioProgress[index] || 0}
                            min={0}
                            max={100}
                            activeColor={tk.brand.DEFAULT}
                            backgroundColor={tk.surface.muted}
                            blockSize={12}
                            blockColor={tk.brand.DEFAULT}
                            onChange={(e) => onAudioProgressChange(index, e)}
                          />
                        </View>
                        {/* 当前时间(对齐 RN audioTime fontSize 12dp) */}
                        <Text
                          className="text-label text-muted-foreground"
                          style={{
                            flexShrink: 0,
                            width: rpx(taroSpacing['4xl']),
                            textAlign: 'right',
                          }}
                        >
                          {formatAudioTime(audioCurrentTime[index] || 0)}
                        </Text>
                        {/* 下载按钮 */}
                        <Image
                          ariaLabel={tt('common.download', '下载')}
                          src={downloadIcon}
                          mode="aspectFit"
                          className="w-[36rpx] h-[36rpx]"
                          style={{ flexShrink: 0 }}
                          onClick={() => downloadAudio(item.audioUrl)}
                        />
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </View>
        </View>

        {/* 快捷入口 */}
        <View className="mx-[20rpx] my-[24rpx] py-[28rpx]">
          <View className="flex">
            {quickEntries.map((entry) => (
              <Button variant="bare"
                key={entry.path}
                className="flex-1 flex flex-col items-center justify-start"
                hoverClass="opacity-60"
                onClick={() => goPage(entry.path)}
              >
                {renderIcon(
                  entry.icon,
                  'text-[length:var(--text-headline)]',
                  'w-[44rpx] h-[44rpx]',
                )}
                <Text className="mt-[6rpx] text-label text-foreground">{t(entry.key)}</Text>
              </Button>
            ))}
          </View>
        </View>

        {/* 功能列表 */}
        <View className="mx-[20rpx] my-[24rpx] overflow-hidden">
          {menus.map((item, idx) => (
            <Button variant="bare"
              key={item.path ?? item.webPath}
              className={`flex items-center px-[32rpx] py-[32rpx] ${
                idx < menus.length - 1 ? 'mb-[8rpx]' : ''
              }`}
              hoverClass="opacity-60"
              onClick={() => goMenu(item)}
            >
              {renderIcon(item.icon, 'text-[length:var(--text-heading)]', 'w-[40rpx] h-[40rpx]')}
              <Text className="flex-1 ml-[20rpx] text-strong text-foreground">
                {item.fallback ? tt(item.key, item.fallback) : t(item.key)}
              </Text>
              <Text className="text-body-sm leading-[normal] text-[var(--color-brand-accent-deep)]">
                {'>'}
              </Text>
            </Button>
          ))}
        </View>

        {/* 退出登录 */}
        {isLogin ? (
          <Button
            variant="ghost"
            className="mx-[20rpx] my-[48rpx] h-[96rpx] leading-[96rpx] text-center border border-line-selected text-primary rounded-lg text-strong"
            style={{ padding: 0 }}
            hoverClass="opacity-60"
            onClick={handleLogout}
          >
            <Text>{t('user.logout')}</Text>
          </Button>
        ) : null}

        {/* 官网链接 */}
        <View className="w-full flex items-center justify-center pb-[20rpx]">
          <Image
            ariaLabel={tt('promote.copyLink', '复制链接')}
            src={yejiaoIcon}
            mode="widthFix"
            className="w-[348rpx]"
            onClick={copyWebsiteLink}
          />
        </View>

        {/* ===== 视频播放弹窗(对齐 RN videoModalOverlay/videoModalClose) ===== */}
        {showVideoPlayer ? (
          <View className="fixed inset-none z-[2000] flex items-center justify-center">
            <View
              className="absolute inset-none"
              style={{ background: 'var(--color-black-90)' }}
              hoverClass="opacity-60"
              onClick={closeVideoPlayer}
            />
            <View className="relative w-[90%] rounded-lg overflow-hidden">
              <VideoPlayer src={currentVideoUrl} controls onError={closeVideoPlayer} />
              {/* 关闭按钮用 CoverView(对齐原项目 cover-view 层级兼容,小程序原生 video 层级最高) */}
              <CoverView
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  width: 'var(--spacing-4xl)',
                  height: 'var(--spacing-4xl)',
                  background: 'var(--color-white-18)',
                  borderTopRightRadius: rnRadius.xl,
                  borderBottomLeftRadius: rnRadius.xl,
                  zIndex: 10,
                }}
                onClick={closeVideoPlayer}
              >
                <CoverView
                  style={{
                    color: 'var(--color-white-98)',
                    fontSize: taroType.displayLg.fontSize,
                    fontWeight: FONT_WEIGHTS.bold,
                    lineHeight: '80rpx',
                    textAlign: 'center',
                  }}
                >
                  ×
                </CoverView>
              </CoverView>
            </View>
          </View>
        ) : null}

        {/* ===== 分享弹窗 ===== */}
        {showSharePopup ? (
          <View className="share-popup-mask" onClick={closeSharePopup}>
            <View
              className="share-popup-content"
              onClick={(e) => e.stopPropagation()}
              hoverClass="opacity-60"
            >
              {/* 关闭按钮(对齐 RN sharePopupCloseText) */}
              <Button variant="bare" className="share-popup-close" hoverClass="opacity-60" onClick={closeSharePopup}>
                <Text className="share-popup-close-text">×</Text>
              </Button>
              {/* 分享卡片预览 */}
              <View className="share-popup-image">
                <Text className="share-popup-title">
                  {tf('user.share.cardTitle', 'AI IHUI 智能平台')}
                </Text>
                <Text className="share-popup-subtitle">
                  {tf('user.share.cardDesc', '开启智能学习之旅，探索无限可能')}
                </Text>
              </View>
              {/* 分享提示 */}
              <Text className="block text-center text-body text-foreground font-semibold mb-[20rpx]">
                {tf('user.share.shareTo', '分享给好友')}
              </Text>
              {/* 分享按钮 */}
              <Button variant="bare"
                className="share-popup-btn"
                hoverClass="opacity-60"
                onClick={() => {
                  // 对齐原项目 handleAppShareClick:调起分享菜单
                  Taro.showShareMenu({
                    withShareTicket: true,
                    showShareItems: ['shareAppMessage', 'shareTimeline'],
                    success: () => {
                      // 对齐原项目 handleShareSuccess:分享成功后调 firstShare 接口领取智汇值
                      void api.firstShare({ source: 'user' }).catch(() => {
                        // 静默:接口失败不阻塞分享成功提示
                      })
                      onToast(tf('share.success', '分享成功'), { kind: 'success' })
                      closeSharePopup()
                    },
                    fail: () => {
                      // 部分平台不支持 showShareMenu,降级为复制链接
                      Taro.setClipboardData({
                        data: 'https://ihui.ai',
                        success: () =>
                          onToast(tf('user.share.linkCopied', '链接已复制'), { kind: 'success' }),
                      })
                      closeSharePopup()
                    },
                  })
                }}
              >
                {tf('share.shareNow', '立即分享')}
              </Button>
            </View>
          </View>
        ) : null}
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
