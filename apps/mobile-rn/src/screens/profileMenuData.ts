// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { RootStackParamList } from '../navigation/RootNavigator'
import type { AppIcon } from '@ihui/types'
import {
  Award,
  Receipt,
  ScanLine,
  Undo2,
  CreditCard,
  ClipboardList,
  Package,
  RefreshCw,
  Wallet,
  BarChart3,
  Building2,
  Banknote,
  Landmark,
  Crown,
  Gift,
  Scale,
  Ticket,
  Tag,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  BookOpen,
  Files,
  CheckCircle2,
  Calendar,
  Trophy,
  Layers,
  Megaphone,
  Handshake,
  Users,
  User,
  Mail,
  QrCode,
  PartyPopper,
  FileText,
  CalendarCheck,
  Palette,
  Search,
  Brain,
  Globe,
  Image,
  Send,
  GraduationCap,
  PlayCircle,
  Pencil,
  ScrollText,
  PenLine,
  BadgeCheck,
  Star,
  MessageCircle,
  Bell,
  MailOpen,
  Speaker,
  Settings,
  IdCard,
  Bot,
  Puzzle,
  Store,
  Plus,
  Network,
  Newspaper,
  Circle,
  HelpCircle,
  Repeat,
  Earth,
  Compass,
  MessagesSquare,
  Mic,
  Phone,
  Hash,
  FileUp,
  Gem,
} from 'lucide-react-native'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

type ProfileRoute = keyof RootStackParamList
type RootRoute = keyof RootStackParamList

/** 特殊菜单 key:M4 WebView 承载入口(非路由名,onNavigate 内单独处理) */
export type MenuSpecialKey = 'CompanyHub'

export type MenuItem =
  | {
      key: ProfileRoute
      labelKey: string
      labelText?: string
      icon: AppIcon | string
      viaParent?: false
    }
  | {
      key: RootRoute | MenuSpecialKey
      labelKey: string
      labelText?: string
      icon: AppIcon | string
      viaParent: true
    }

export interface MenuSection {
  titleKey: string
  /** 语言包未覆盖时的中文兜底标题(新增分组无需同步五语言) */
  titleText?: string
  items: MenuItem[]
}

export const MENU_SECTIONS: MenuSection[] = [
  // 2026-12-09:公司大板块(10 部门/能力库/部门详情)整站入口;移动端不重造原生树,
  // 统一经 WebView 打开 /company。section 标题用中文兜底,避免新增五语言词条。
  {
    titleKey: 'menu.sectionCompany',
    titleText: '公司',
    items: [
      {
        key: 'CompanyHub',
        labelKey: 'userCard.company',
        labelText: 'OPC 公司',
        icon: Building2,
        viaParent: true,
      },
    ],
  },
  {
    titleKey: 'menu.sectionOrder',
    items: [
      { key: 'Order', labelKey: 'menu.order', icon: Receipt },
      // P0(2026-09-04):购物车入口(镜像 miniapp pages/cart,交易闭环;「我的」页订单分区)
      { key: 'Cart', labelKey: 'menu.cart', icon: ShoppingCart, viaParent: true },
      { key: 'OrderRefund', labelKey: 'menu.orderRefund', icon: Undo2, viaParent: true },
      { key: 'Payment', labelKey: 'menu.payment', icon: CreditCard, viaParent: true },
      { key: 'OrderLog', labelKey: 'menu.orderLog', icon: ClipboardList, viaParent: true },
      { key: 'OrderTrack', labelKey: 'menu.orderTrack', icon: Package, viaParent: true },
      { key: 'RefundHistory', labelKey: 'menu.refundHistory', icon: RefreshCw, viaParent: true },
      { key: 'Addresses', labelKey: 'addresses.title', icon: Store, viaParent: true },
      { key: 'Invoices', labelKey: 'invoices.title', icon: Receipt, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionWallet',
    items: [
      { key: 'Wallet', labelKey: 'menu.wallet', icon: Wallet },
      // 我的智汇值:原 4 宫格第 4 格唯一目的地,宫格收敛后由钱包段承接
      { key: 'TokenValue', labelKey: 'tokenValue.title', icon: Gem },
      { key: 'Purchase', labelKey: 'purchase.title', icon: CreditCard, viaParent: true },
      // Finance(2026-09-04 收敛):余额概览并入 Wallet,菜单入口移除
      { key: 'Withdraw', labelKey: 'menu.withdraw', icon: Banknote, viaParent: true },
      { key: 'BankCard', labelKey: 'menu.bankCard', icon: Landmark, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionVip',
    items: [
      { key: 'Vip', labelKey: 'menu.vip', icon: Crown, viaParent: true },
      { key: 'VipBenefit', labelKey: 'menu.vipBenefit', icon: Gift, viaParent: true },
      { key: 'MemberDashboard', labelKey: 'memberDashboard.title', icon: Crown, viaParent: true },
      { key: 'VipCompare', labelKey: 'menu.vipCompare', icon: Scale, viaParent: true },
      { key: 'Coupon', labelKey: 'menu.coupon', icon: Ticket, viaParent: true },
      { key: 'Promotion', labelKey: 'menu.promotion', icon: Tag, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionPoints',
    items: [
      { key: 'Points', labelKey: 'points.title', icon: Trophy, viaParent: true },
      { key: 'PointsMall', labelKey: 'menu.pointsMall', icon: ShoppingBag, viaParent: true },
      { key: 'PointsRecord', labelKey: 'menu.pointsRecord', icon: TrendingUp, viaParent: true },
      { key: 'PointRule', labelKey: 'menu.pointRule', icon: BookOpen, viaParent: true },
      { key: 'PointHistory', labelKey: 'menu.pointHistory', icon: Files, viaParent: true },
      { key: 'TaskCenter', labelKey: 'menu.taskCenter', icon: CheckCircle2, viaParent: true },
      { key: 'CheckIn', labelKey: 'menu.checkIn', icon: Calendar, viaParent: true },
      { key: 'Ranking', labelKey: 'menu.ranking', icon: Trophy, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionPromote',
    items: [
      { key: 'Promote', labelKey: 'menu.promote', icon: Megaphone, viaParent: true },
      { key: 'Distribution', labelKey: 'menu.distribution', icon: Handshake, viaParent: true },
      { key: 'Team', labelKey: 'menu.team', icon: Users, viaParent: true },
      { key: 'Referrer', labelKey: 'menu.referrer', icon: User, viaParent: true },
      { key: 'Invite', labelKey: 'menu.invite', icon: Mail, viaParent: true },
      { key: 'QrCode', labelKey: 'menu.qrCode', icon: QrCode, viaParent: true },
      {
        key: 'DistributionCompany',
        labelKey: 'distributionCompany.title',
        icon: Users,
        viaParent: true,
      },
      { key: 'Activity', labelKey: 'menu.activity', icon: PartyPopper, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionStudy',
    items: [
      { key: 'Note', labelKey: 'menu.note', icon: FileText, viaParent: true },
      { key: 'StudyRecord', labelKey: 'menu.studyRecord', icon: BookOpen, viaParent: true },
      { key: 'StudyPlan', labelKey: 'menu.studyPlan', icon: CalendarCheck, viaParent: true },
      { key: 'StudyProgress', labelKey: 'menu.studyProgress', icon: TrendingUp, viaParent: true },
      { key: 'EduDashboard', labelKey: 'eduDashboard.title', icon: Award, viaParent: true },
      // 教育域笔记列表(2026-12-15):web `/edu/notes` 的原生承载屏 EduNotes 与它同渲染共享屏,
      // 此前 web 页已在、App 无屏无入口,本条把它挂进学习分区(死屏判据要求有屏必有点得到的入口)。
      { key: 'EduNotes', labelKey: 'eduNotesPage.title', icon: FileText, viaParent: true },
      // 成绩管理/趋势屏此前只有深链可达(2026-11-29 补入口):教育看板之外给一条 App 内稳定路径
      { key: 'EduGrades', labelKey: 'eduGrades.pageTitle', icon: ClipboardList, viaParent: true },
      { key: 'EduHomeworkManagement', labelKey: 'eduHomeworkManagement.title', labelText: '作业管理', icon: FileText },
      { key: 'AIMultimodal', labelKey: 'menu.aiMultimodal', icon: Palette, viaParent: true },
      { key: 'KnowledgeBase', labelKey: 'menu.knowledgeBase', icon: BookOpen, viaParent: true },
      // M4.1(2026-08-26):RAG 知识库增强(搜索/切片)
      { key: 'KnowledgeRag', labelKey: 'menu.knowledgeRag', icon: Search, viaParent: true },
      {
        key: 'KnowledgeRagManage',
        labelKey: 'knowledgeRagManage.title',
        icon: Files,
        viaParent: true,
      },
      {
        key: 'ChatTemplates',
        labelKey: 'chatTemplates.title',
        icon: MessagesSquare,
        viaParent: true,
      },
      { key: 'WrongQuestions', labelKey: 'wrongQuestions.title', icon: BookOpen, viaParent: true },
      { key: 'ImageGenGallery', labelKey: 'imageGenGallery.title', icon: Image, viaParent: true },
      {
        key: 'ImageGenTemplates',
        labelKey: 'imageGenTemplates.title',
        icon: Palette,
        viaParent: true,
      },
      { key: 'LearnMap', labelKey: 'learnMap.title', icon: Compass, viaParent: true },
      { key: 'LearnTopics', labelKey: 'learnTopics.title', labelText: '学习专题', icon: Layers },
      { key: 'LearnReview', labelKey: 'learnReview.title', icon: Repeat, viaParent: true },
      {
        key: 'KnowledgeBaseEdit',
        labelKey: 'knowledgeBaseEdit.titleEdit',
        icon: PenLine,
        viaParent: true,
      },
      { key: 'MemoryNew', labelKey: 'memoryNew.title', icon: Brain, viaParent: true },
      { key: 'VoiceStt', labelKey: 'voiceStt.title', icon: Mic, viaParent: true },
      { key: 'EduAiVoice', labelKey: 'eduAi.voice.title', labelText: '实时语音通话', icon: Phone },
      { key: 'MyPapers', labelKey: 'myPapers.title', icon: FileText, viaParent: true },
      {
        key: 'AiSkill',
        labelKey: 'menu.aiSkill',
        icon: semanticIconComponent('skill'),
        viaParent: true,
      },
      { key: 'Memory', labelKey: 'menu.memory', icon: Brain, viaParent: true },
      { key: 'AiWorld', labelKey: 'menu.aiWorld', icon: Globe, viaParent: true },
      { key: 'ImageGenHistory', labelKey: 'menu.imageGen', icon: Image, viaParent: true },
      { key: 'Publish', labelKey: 'menu.publish', icon: Send, viaParent: true },
      { key: 'PublishNew', labelKey: 'publishNew.title', icon: Plus, viaParent: true },
      { key: 'PublishAiDraft', labelKey: 'publishAiDraft.title', labelText: 'AI 出稿', icon: PenLine },
      { key: 'PublishAccounts', labelKey: 'publishAccounts.title', icon: Store, viaParent: true },
      {
        key: 'PublishCalendar',
        labelKey: 'publishCalendar.title',
        icon: Calendar,
        viaParent: true,
      },
      {
        key: 'PublishAnalytics',
        labelKey: 'publishAnalytics.title',
        icon: BarChart3,
        viaParent: true,
      },
      // M3 第三批(2026-09-05):规范/自媒体/上下文/文档转 Markdown
      { key: 'Spec', labelKey: 'menu.spec', icon: ScrollText, viaParent: true },
      { key: 'SelfMedia', labelKey: 'menu.selfMedia', icon: PenLine, viaParent: true },
      { key: 'Context', labelKey: 'menu.context', icon: Network, viaParent: true },
      { key: 'PdfTools', labelKey: 'menu.pdfTools', icon: Files, viaParent: true },
      { key: 'CourseEnroll', labelKey: 'menu.courseEnroll', icon: GraduationCap, viaParent: true },
      { key: 'LivePlayback', labelKey: 'menu.livePlayback', icon: PlayCircle, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionExam',
    items: [
      { key: 'Exam', labelKey: 'menu.exam', icon: Pencil, viaParent: true },
      { key: 'ExamHistory', labelKey: 'menu.examHistory', icon: Files, viaParent: true },
      { key: 'ExamSignUp', labelKey: 'menu.examSignUp', labelText: '我的报名', icon: ClipboardList },
      { key: 'Certificate', labelKey: 'menu.certificate', icon: ScrollText },
      { key: 'CertList', labelKey: 'menu.certList', icon: ClipboardList, viaParent: true },
      { key: 'CertApply', labelKey: 'menu.certApply', icon: PenLine, viaParent: true },
      { key: 'CertVerify', labelKey: 'menu.certVerify', icon: BadgeCheck, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionAi',
    items: [
      { key: 'MyAgents', labelKey: 'myAgentsPage.title', icon: Bot, viaParent: true },
      { key: 'KnowledgeGraph', labelKey: 'menu.knowledgeGraph', labelText: '知识图谱', icon: Network },
    ],
  },
  {
    titleKey: 'menu.sectionSocial',
    items: [
      { key: 'Favorites', labelKey: 'menu.favorites', icon: Star },
      // Following(2026-09-04 收敛):关注列表为 Follow(关注+粉丝双 Tab)子集,菜单入口并入 Follow
      { key: 'Follow', labelKey: 'menu.follow', icon: Handshake },
      // 2026-12-11:补「我的名片」—— BusinessCard 路由自注册起全仓无调用方(只有社区组里的
      // BusinessCardEdit 管编辑),名片查看/管理屏成了深链才能到的孤岛;i18n 复用已有
      // businessCardManage.title(五语言齐),不新增词条。
      { key: 'BusinessCard', labelKey: 'businessCardManage.title', icon: IdCard },
      // 「我的收藏」曾在此再挂一条 Favorite(单数):两条路由渲染同一枚共享屏、共用同一份
      // useFavoriteScreenModel(见 FavoriteScreen/FavoritesScreen 头注),菜单上就是同名的两条入口。
      // 抽屉侧只挂 Favorites(drawer-nav 的「我的学习」父项也指向它),故按抽屉口径保留
      // Favorites、删掉这一条;Favorite 路由本身保留(深层链接与既有指向不受影响)。
      { key: 'MessageCenter', labelKey: 'menu.messageCenter', icon: MessageCircle },
      { key: 'MessageSystem', labelKey: 'menu.messageSystem', icon: Bell, viaParent: true },
      { key: 'MessageDirect', labelKey: 'menu.messageDirect', icon: MailOpen, viaParent: true },
      { key: 'MessageGroup', labelKey: 'menu.messageGroup', icon: Users, viaParent: true },
      {
        key: 'NotificationList',
        labelKey: 'menu.notificationList',
        icon: Speaker,
        viaParent: true,
      },
      {
        key: 'NotificationSettings',
        labelKey: 'menu.notificationSettings',
        icon: Settings,
        viaParent: true,
      },
    ],
  },
  {
    titleKey: 'menu.sectionAuth',
    items: [
      { key: 'ProfileEdit', labelKey: 'menu.profileEdit', icon: Pencil },
      { key: 'RealNameAuth', labelKey: 'menu.realNameAuth', icon: IdCard, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionAgent',
    items: [
      { key: 'Agent', labelKey: 'menu.agent', icon: Bot },
      // 助手管理(对齐原项目 dev_enter pageType=index「我的智能体」:草稿/审核中/已发布管理)
      { key: 'Assistant', labelKey: 'menu.assistant', icon: Puzzle },
      { key: 'AgentMarket', labelKey: 'menu.agentMarket', icon: Store, viaParent: true },
      { key: 'AgentCreate', labelKey: 'menu.agentCreate', icon: Plus, viaParent: true },
      {
        key: 'AgentReviewList',
        labelKey: 'menu.agentReviewList',
        icon: MessageCircle,
        viaParent: true,
      },
      { key: 'AgentStat', labelKey: 'menu.agentStat', icon: BarChart3, viaParent: true },
      { key: 'AgentSetting', labelKey: 'menu.agentSetting', icon: Settings, viaParent: true },
      // M4.1(2026-08-26):子智能体调度(swarm)
      { key: 'Subagents', labelKey: 'menu.subagents', icon: Network, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionCommunity',
    items: [
      // P1(2026-09-04):圈子广场 + 话题列表(镜像 miniapp pages/circle/index、pages/topic/list)
      { key: 'CircleIndex', labelKey: 'menu.circleIndex', icon: Compass },
      { key: 'TopicList', labelKey: 'menu.topicList', icon: Hash },
      { key: 'ArticleList', labelKey: 'menu.articleList', icon: Newspaper, viaParent: true },
      { key: 'PostCreate', labelKey: 'menu.postCreate', icon: PenLine, viaParent: true },
      { key: 'CircleCreate', labelKey: 'menu.circleCreate', icon: Circle, viaParent: true },
      { key: 'AskList', labelKey: 'menu.askList', icon: HelpCircle, viaParent: true },
      { key: 'AskCreate', labelKey: 'menu.askCreate', icon: Plus, viaParent: true },
      { key: 'NoteList', labelKey: 'menu.noteList', icon: FileText, viaParent: true },
      { key: 'NoteCreate', labelKey: 'menu.noteCreate', icon: Pencil, viaParent: true },
      { key: 'Groups', labelKey: 'groups.title', icon: MessagesSquare, viaParent: true },
      { key: 'UserFans', labelKey: 'userFans.title', icon: Users, viaParent: true },
      { key: 'UserArticles', labelKey: 'userArticles.title', icon: Newspaper, viaParent: true },
      { key: 'AgentCategories', labelKey: 'agentCategories.title', icon: Bot, viaParent: true },
      { key: 'ArticleEdit', labelKey: 'articleEdit.title', icon: PenLine, viaParent: true },
      { key: 'ArticleHot', labelKey: 'articleHot.title', icon: Trophy, viaParent: true },
      { key: 'AskEdit', labelKey: 'askEdit.titleEdit', icon: HelpCircle, viaParent: true },
      { key: 'PlazaNew', labelKey: 'plazaNew.title', icon: Plus, viaParent: true },
      {
        key: 'BusinessCardEdit',
        labelKey: 'businessCardEdit.pageTitleEdit',
        icon: IdCard,
        viaParent: true,
      },
      { key: 'AiWorldCreate', labelKey: 'aiWorldCreate.title', icon: Earth, viaParent: true },
    ],
  },
  {
    titleKey: 'menu.sectionSettings',
    items: [
      { key: 'FeatureCenter', labelKey: 'menu.featureCenter', labelText: '功能中心', icon: Package, viaParent: true },
      { key: 'ChatSettings', labelKey: 'menu.chatSettings', labelText: '聊天参数', icon: Settings },
      { key: 'VideoTasks', labelKey: 'menu.videoTasks', labelText: '视频任务', icon: Settings },
      // PC 端「App 扫码登录」的移动端入口(扫 ticket → /auth/qr/confirm)
      { key: 'ScanLogin', labelKey: 'scanLogin.menuTitle', icon: ScanLine },
      { key: 'Subscriptions', labelKey: 'menu.subscriptions', icon: Repeat },
      { key: 'Settings', labelKey: 'menu.settings', icon: Settings },
      // D28 多端同步(2026-09-21):外部会话导入(对应 web 端 /settings/import 会话导入 Tab)
      { key: 'ConversationImport', labelKey: 'menu.conversationImport', icon: FileUp },
      // M4(2026-08-26):复杂后台/营销功能 WebView 承载入口
      // M4.1(2026-08-26):Web 功能门户(edu-ai/教务家长/开发者/自媒体等 37 条细分入口)
      // P2-4(2026-09-02):AI 对话 / 工具 WebView 承载屏(复用 web /chat,补齐工具能力)
    ],
  },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
