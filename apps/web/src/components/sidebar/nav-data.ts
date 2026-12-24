// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  Activity,
  Award,
  HeartPulse,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Brain,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Cable,
  CircleIcon,
  ClipboardCheck,
  UserCheck,
  ClipboardList,
  Cloud,
  Code,
  Cpu,
  CreditCard,
  Database,
  Download,
  FileCheck,
  FileEdit,
  FileText,
  FlaskConical,
  FolderOpen,
  Gift,
  Globe,
  Gauge,
  GraduationCap,
  HelpCircle,
  History,
  ImageIcon,
  KeyRound,
  Landmark,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  Mail,
  MapIcon,
  MapPin,
  Megaphone,
  MessageSquare,
  Mic,
  Monitor,
  MonitorSmartphone,
  Moon,
  Network,
  Newspaper,
  NotebookPen,
  Package,
  PackagePlus,
  Paintbrush,
  Palette,
  PenTool,
  PhoneCall,
  PieChart,
  PlayCircle,
  Plug,
  Plus,
  RefreshCw,
  Receipt,
  Rocket,
  RotateCcw,
  Rss,
  ScrollText,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Terminal,
  Ticket,
  TrendingUp,
  Type,
  User,
  UserCircle,
  UserPlus,
  Users,
  UserX,
  UsersRound,
  Wallet,
  Webhook,
  Workflow,
  Wrench,
  Zap,
  GitBranch,
  UtensilsCrossed,
  Clapperboard,
  LineChart,
  Crown,
  Briefcase,
  Send,
} from "lucide-react";
import {
  ADMIN_NAV_GROUPS,
  type AdminNavGroup,
} from "@/components/layout/admin-nav-groups";
import { LOCALE_BADGES, LOCALE_NATIVE_NAMES, UI_LOCALES } from "@ihui/types";
import type { Language } from "@/stores/language";
import type { NavAdvancedTier, NavItem } from "./types";

/**
 * 将 AdminNavGroup(11 个运营域分组)转换为 NavItem(二级可展开项)。
 * 每个 group 的 items 作为三级子菜单。
 */
function adminGroupToNavItem(group: AdminNavGroup): NavItem {
  const GroupIcon = group.icon;
  return {
    href: group.items[0]?.href ?? "/admin",
    labelKey: `adminGroup.${group.groupKey}`,
    icon: GroupIcon,
    adminOnly: true,
    // 2026-10-19 修复:labelKey 原先被硬编码成 'adminDynamic'(= "动态路由"),
    // 把 item.labelKey 整个盖掉了。渲染侧取名规则是 `dynamicLabel ?? t(labelKey)`,
    // 于是**任何缺 dynamicLabel 的分组项都 fallback 到同一句"动态路由"** —— 现读 76 项里 22 项中招
    // (aiAgent 组 20 个 relay/backup/im 项 + saas 组 2 项),表现为一排同名按钮。
    // 那 22 项的 i18n 键本就存在(中转概览/中转模型/Key 池/…)或仅 2 个真缺词条,
    // 现在透传 item.labelKey 作 fallback:有 dynamicLabel 仍优先用它,否则走各自 i18n。
    children: group.items.map((item) => ({
      href: item.href,
      labelKey: item.labelKey,
      icon: item.icon,
      adminOnly: true,
      dynamicLabel: item.dynamicLabel,
    })),
  };
}

/** /admin/theme 9 项作为可展开子菜单(消除 /admin/theme/layout.tsx 双 aside 嵌套) */
const ADMIN_THEME_CHILDREN: NavItem[] = [
  {
    href: "/admin/theme",
    labelKey: "adminThemeList",
    icon: Palette,
    adminOnly: true,
  },
  {
    href: "/admin/theme/create",
    labelKey: "adminThemeCreate",
    icon: Plus,
    adminOnly: true,
  },
  {
    href: "/admin/theme/colors",
    labelKey: "adminThemeColors",
    icon: Paintbrush,
    adminOnly: true,
  },
  {
    href: "/admin/theme/fonts",
    labelKey: "adminThemeFonts",
    icon: Type,
    adminOnly: true,
  },
  {
    href: "/admin/theme/dark-mode",
    labelKey: "adminThemeDarkMode",
    icon: Moon,
    adminOnly: true,
  },
  {
    href: "/admin/theme/assets",
    labelKey: "adminThemeAssets",
    icon: ImageIcon,
    adminOnly: true,
  },
  {
    href: "/admin/theme/presets",
    labelKey: "adminThemePresets",
    icon: LayoutTemplate,
    adminOnly: true,
  },
  {
    href: "/admin/theme/export",
    labelKey: "adminThemeExport",
    icon: Download,
    adminOnly: true,
  },
];

/**
 * /models 15 项作为 /models 的三级子菜单
 *
 * 2026-10-20 简洁模式:18 项里 16 项标 `relayOps`(网关运营后台 —— 渠道/密钥/日志/计费/
 * 流派 group 等是**全站运营数据**,普通用户点开既看不懂又可能误以为自己数据泄露)。
 * 只留 overview(模型总览)+ usage(自己的用量)两项给普通用户,父项 /models 本身保留。
 * 父项也因此**不能**标 relayOps —— 标了会把 overview/usage 一起带走。
 */
const MODELS_CHILDREN: NavItem[] = [
  {
    href: "/models/channels",
    labelKey: "modelsChannels",
    icon: Cable,
    advancedOnly: "relayOps",
  },
  {
    href: "/available-channels",
    labelKey: "availableChannels",
    icon: Cable,
    advancedOnly: "relayOps",
  },
  // 2026-12-07 去假功能:/models/keys、/models/api-docs、/models/overview、/models/logs、
  // /models/chats、/models/users、/models/groups、/models/billing、/models/redeem、
  // /models/referral、/models/skills 这 12 页全都不发请求,数字与名单写死在
  // 页面里(总览页的 ¥128.50 余额、users 页的 alice@example.com 与 Math.random() 余额)。
  // 旧页已全部删除,菜单只保留真实入口(见 redirects.config.ts 与 UI_ROUTES)。
  { href: "/models/usage", labelKey: "modelsUsage", icon: BarChart3 },
  {
    href: "/models/trajectory",
    labelKey: "modelsTrajectory",
    icon: Activity,
    advancedOnly: "relayOps",
  },
  {
    href: "/models/prompts",
    labelKey: "modelsPrompts",
    icon: FileText,
    advancedOnly: "relayOps",
  },
  {
    href: "/models/eval",
    labelKey: "modelsEval",
    icon: FlaskConical,
    advancedOnly: "relayOps",
  },
];

/** /user 13 项作为 /user/profile 的三级子菜单 */
const USER_CHILDREN: NavItem[] = [
  { href: "/user/profile", labelKey: "userProfile", icon: User },
  { href: "/settings/login-security", labelKey: "userSecurity", icon: Shield },
  { href: "/notifications", labelKey: "userNotifications", icon: Bell },
  { href: "/user/realname", labelKey: "userRealname", icon: ShieldCheck },
  // 2026-08-30 注:学习进度聚合统计仪表盘(API /api/edu/progress,总学时/周时长/分类进度),与
  // /student/my-lessons(逐条报名课程,带封面/分页/状态)不同,两者均保留
  { href: "/student/my-lessons", labelKey: "userLearnRecord", icon: BookOpen },
  { href: "/comments", labelKey: "userComment", icon: MessageSquare },
  { href: "/following?tab=followers", labelKey: "userFans", icon: Users },
  { href: "/student/my-asks", labelKey: "userAsk", icon: HelpCircle },
  { href: "/student/my-circles", labelKey: "userCircle", icon: CircleIcon },
  { href: "/student/my-resources", labelKey: "userResource", icon: FolderOpen },
  { href: "/member/exam/record", labelKey: "userExam", icon: FileCheck },
  { href: "/user/sign-up", labelKey: "userSignUp", icon: ClipboardList },
];

/** /edu 8 项整合到 AI教育 组下 */
// 2026-10-19 P2 导出:教育入口页(/learn)复用本清单,
// 不另抄一份 —— 同一件事两个来源必然漂移(§0.6 单一真相源)。
const EDU_ITEMS: NavItem[] = [
  // 学习模块
  // 2026-12-15：/edu/dashboard、/edu/exam 与 /dashboard、/exam 是同一个东西两个门，已删除；
  // 教育域只保留一套入口（顶部分组里的 /dashboard、/exam），此处不再重复登记。
  // 2026-12-07 直达修正:/certificate 是 10 行跳转壳(→ /certificate/verify),
  // 入口直接指真页,用户点菜单不再先弹一层再落地。
  { href: "/certificate/verify", labelKey: "eduCertificates", icon: Award },
  // 课程表
  {
    href: "/edu/schedule",
    labelKey: "eduSchedule",
    icon: CalendarDays,
    quick: true,
  },
  // 管理功能(2026-08-30 教师角色 RBAC 接入):后端 edu-ai-management 守卫已从 requireAdmin
  // 换成 requirePermission('edu:manage'),admin 自动豁免、教师凭 RBAC 权限点放行。
  // 菜单同步用 permission 替代 adminOnly,教师可见,普通用户隐藏(避免点开只见 403)。
  {
    href: "/edu/edu-management/schedule",
    labelKey: "eduScheduleMgr",
    icon: CalendarCheck,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/attendance",
    labelKey: "eduAttendanceMgr",
    icon: ClipboardCheck,
    permission: "edu:manage",
  },
  // 学生本人会见页(我的考勤):所有人可见,不加 permission/adminOnly(数据源按登录者自身过滤)
  {
    href: "/edu/attendance",
    labelKey: "eduMyAttendance",
    icon: UserCheck,
    quick: true,
  },
  {
    href: "/edu/edu-management/grades",
    labelKey: "eduGradeMgr",
    icon: Award,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/homework",
    labelKey: "eduHomeworkMgr",
    icon: FileEdit,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/scheduling",
    labelKey: "eduSchedulingMgr",
    icon: CalendarRange,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/enrollment",
    labelKey: "eduEnrollmentMgr",
    icon: UserPlus,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/history",
    labelKey: "eduHistoryMgr",
    icon: Database,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/finance",
    labelKey: "eduFinanceMgr",
    icon: Landmark,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/meal",
    labelKey: "eduMealMgr",
    icon: UtensilsCrossed,
    permission: "edu:manage",
  },
  {
    href: "/edu/edu-management/study-plan",
    labelKey: "eduStudyPlanMgr",
    icon: ClipboardList,
    permission: "edu:manage",
  },
  // 2026-09-19 食堂采购记账(AI 拍照识别小票→三轮核对→台账/供应商/统计)
  {
    href: "/edu/edu-management/procurement",
    labelKey: "eduCanteenProcurement",
    icon: Receipt,
    permission: "edu:manage",
  },
  // 学习工具
  { href: "/student/notes", labelKey: "eduNotes", icon: NotebookPen },
  { href: "/edu/qa", labelKey: "eduQa", icon: HelpCircle },
  // 2026-08-30 注:学习进度聚合统计仪表盘(API /api/edu/progress,总学时/周时长/分类进度),与 /student/my-lessons(逐条报名课程)不同,两者均保留
  { href: "/edu/progress", labelKey: "eduProgress", icon: BarChart3 },
  // 2026-08-11 家长端入口(家长-学生绑定管理 + 孩子数据查看)
  {
    href: "/edu/parent",
    labelKey: "eduParentPortal",
    icon: UsersRound,
    quick: true,
  },
  // 2026-08-07 AI 教育特色板块 4 入口(政策库/教师认证/AIGC工具/AI课程)
  { href: "/edu-ai/policy", labelKey: "eduAiPolicy", icon: FileText },
  { href: "/edu-ai/certification", labelKey: "eduAiCert", icon: GraduationCap },
  { href: "/edu-ai/aigc-tools", labelKey: "eduAiAigc", icon: Sparkles },
  { href: "/edu-ai/courses", labelKey: "eduAiCourses", icon: Landmark },
  // 2026-08-07 P1/P2 4 入口(学习地图/课程商城/AI 批改)
  // 注:直播课堂 /live 已存在于 eduGroup 组,此处不再重复(避免 React key 冲突)
  { href: "/edu-ai/map", labelKey: "eduAiMap", icon: MapIcon },
  { href: "/edu/shop", labelKey: "eduAiShop", icon: ShoppingCart },
  { href: "/edu-ai/marking", labelKey: "eduAiMarking", icon: PenTool },
  // 2026-08-07 feature-connect:AI 视频编排(脚本→素材→合成→字幕 一键编排)
  { href: "/edu-ai/video-compose", labelKey: "eduAiVideo", icon: Clapperboard },
  // 2026-08-08 feature-final2:WebRTC 实时语音通话
  { href: "/edu-ai/voice", labelKey: "eduAiVoice", icon: PhoneCall },
];

/**
 * 教育域条目全清单(2026-10-19 P2)
 *
 * P2 把侧边栏 eduGroup 由 49 项收敛为 1 个域入口(/learn),原 22 条顶层
 * + EDU_ITEMS 27 条移到这里,由域入口页消费。**清单一个不少**,只是不再在侧边栏平铺。
 * 页面与 URL 一个不改(A 方案),旧链接仍可直接访问。
 *
 * 位置说明:必须声明在 EDU_ITEMS **之后** —— 模块顶层 const 有 TDZ,
 * 展开 `...EDU_ITEMS` 时若 EDU_ITEMS 尚未初始化会 ReferenceError(2026-10-19 实测)。
 */
export const EDU_HUB_ITEMS: NavItem[] = [
  // 2026-12-23 页面治理:移除误挂在教育域的通用工作台 /dashboard(原「总览」)——
  // 它不属于教育域,会让用户在 /dashboard 时教育域入口误高亮,并在「全部功能」里重复出现。
  { href: "/learn", labelKey: "learn", icon: GraduationCap },
  { href: "/live", labelKey: "live", icon: PlayCircle },
  { href: "/exam", labelKey: "exam", icon: ScrollText },
  // 错题本/今日复习此前实现完整但全站无入口(只能手敲 URL,G-978073)
  // labelKey 用 nav 命名空间的扁平 key(nav.exam 是字符串,点分嵌套 key 解析不到)
  {
    href: "/exam/wrong-questions",
    labelKey: "examWrongQuestions",
    icon: NotebookPen,
  },
  { href: "/learn/review", labelKey: "learnDailyReview", icon: RefreshCw },
  { href: "/lecturers", labelKey: "lecturers", icon: Users },
  // 2026-12-23 页面治理:/schedule 实为定时任务管理页(非教育排课,学生课表在 /edu/schedule),
  // 已从教育域移入 AI 域,避免教育域误显示「教育」返回标签。
  // 2026-12-17 页面治理(零入口孤儿页补登记):家长绑定与学习专题两页原先全站 0 入口。
  { href: "/edu/parent/bind", labelKey: "parentBind", icon: UserPlus },
  { href: "/learn/topic", labelKey: "learnTopic", icon: Layers },
  // /edu 8 项整合(原 /edu/layout.tsx 页面级菜单栏)
  ...EDU_ITEMS,
];

/**
 * 内容域条目全清单(2026-10-19 P2)
 *
 * P2 把侧边栏 contentGroup 由 21 项收敛为 1 个域入口(/community/plaza),
 * 原条目移到这里由域入口页消费。
 * 2026-12-18 页面治理:站内消息 /messages/* 与通知中心 /notifications 读同一份通知,
 * 已真删合并到 /notifications;原消息 children 子菜单与顶层条目一并移除(旧地址 404)。
 */
export const CONTENT_HUB_ITEMS: NavItem[] = [
  {
    href: "/community/plaza",
    labelKey: "plaza",
    icon: LayoutGrid,
    quick: true,
  },
  // 2026-12-04 修报告 P1-25:资讯/公告/问答/圈子/资源属于内容域,
  // 此前挂在 EDU_HUB_ITEMS 里导致这些页面面包屑一律显示「教育」。
  // 入口本身随内容域归位,页面与 URL 不变。
  { href: "/news", labelKey: "news", icon: Newspaper, quick: true },
  // 2026-12-18 补登记：/news/articles 文章页此前只有站内跳转、内容域枢纽漏入口
  { href: "/news/articles", labelKey: "aiArticles", icon: FileText },
  { href: "/news/announcements", labelKey: "announcements", icon: Megaphone },
  { href: "/community/asks", labelKey: "asks", icon: MessageSquare },
  { href: "/community/circles", labelKey: "circles", icon: Users },
  { href: "/resources", labelKey: "resources", icon: Package, quick: true },
  { href: "/enterprise", labelKey: "enterprise", icon: Briefcase },
  { href: "/distribution", labelKey: "distribution", icon: Gift },
  { href: "/teams", labelKey: "teams", icon: Users },
  { href: "/feature-center/documents", labelKey: "docs", icon: FileText },
  { href: "/tags", labelKey: "tags", icon: Tag },
  { href: "/oauth/platform", labelKey: "oauthPlatform", icon: KeyRound },
  // 自媒体创作工具(2026-07-20 从独立分组整合到内容分组,内容创作归属内容大类)
  { href: "/publish/wechat", labelKey: "selfMediaWechat", icon: Newspaper },
  { href: "/publish/koubo", labelKey: "selfMediaKoubo", icon: Mic },
  // 2026-08-07 feature-connect2:AI 语音转写(上传音频转文字)
  { href: "/tools/voice-stt", labelKey: "eduAiStt", icon: Mic },
  // PDF 工具台(2026-10-29):/tools/pdf 三路由一直只有页面、没有入口 —— 侧栏与 /tools 都到不了
  // (/tools 的数据源 GET /api/tools 目前后端未实现 ⇒ 工具页恒空)。本条是它唯一的可达入口。
  { href: "/tools/pdf", labelKey: "pdfTools", icon: FileText },
  // 2026-08-07 feature-connect:私信(用户间 1对1 私密聊天)
  { href: "/letters", labelKey: "eduAiLetters", icon: Mail },
  // 2026-08-07 feature-connect:群组(用户自建群组与成员管理)
  { href: "/groups", labelKey: "eduAiGroups", icon: UsersRound },
  // 多平台一键发布平台(2026-07-20 新增,支持 md/docx/html/pdf/图片/视频 → 14 平台)
  {
    href: "/publish/history",
    labelKey: "publishPlatform",
    icon: Send,
    quick: true,
  },
  // 技术博客(2026-07-27 新增,docs/blog 10 篇技术文章对外曝光用)
  { href: "/news/blog", labelKey: "blog", icon: BookOpen },
  // 2026-12-23 页面治理(无站内入口页补登记):/carte、/newsletter、/products、/services、/sponsor
  // 此前仅在 /company/capabilities 能力目录可搜到,统一挂进内容域入口页;仅补入口,页面与 URL 一个不改。
  { href: "/carte", labelKey: "carte", icon: Ticket },
  { href: "/newsletter", labelKey: "newsletter", icon: Mail },
  { href: "/products", labelKey: "products", icon: ShoppingBag },
  { href: "/services", labelKey: "services", icon: Server },
  { href: "/sponsor", labelKey: "sponsor", icon: Star },
];

/**
 * 交易域条目全清单(2026-10-19 P2)—— 声明位置见下方 MEMBER_ITEMS 之后。
 *
 * P2 把侧边栏 tradeGroup 由 28 项收敛为 1 个域入口(/assets),
 * 原条目移到这里由域入口页消费。
 */

/** /member 入口整合到交易组下(2026-12-19 治理:原会员中心/会员权益已并入 /purchase 与 /vip) */
const MEMBER_ITEMS: NavItem[] = [
  { href: "/member/coupons", labelKey: "memberCoupons", icon: Ticket },
  { href: "/refund", labelKey: "memberRefunds", icon: RotateCcw },
  { href: "/member/addresses", labelKey: "memberAddresses", icon: MapPin },
  { href: "/member/history", labelKey: "memberHistory", icon: History },
  { href: "/invitations", labelKey: "memberInvitations", icon: Users },
  // 2026-12-17 页面治理(入口去重):收藏 / 反馈 / 帮助已归个人域单点挂载(PERSONAL_HUB_ITEMS),
  // 交易域不再重复登记,避免同一入口同时出现在交易域和个人域两张卡片网格里。
];

/**
 * 交易域条目全清单(2026-10-19 P2)
 *
 * P2 把侧边栏 tradeGroup 由 28 项收敛为 1 个域入口(/assets),
 * 原条目移到这里由域入口页消费。页面与 URL 一个不改(A 方案)。
 *
 * 位置说明:**必须声明在 MEMBER_ITEMS 之后** —— 末尾展开 `...MEMBER_ITEMS`,
 * 而模块顶层 const 有 TDZ。首版把本常量放在 MEMBER_ITEMS 之前,
 * import 该模块即 ReferenceError(整页白屏);已由
 * `__tests__/p2-domain-hub-nav.test.ts` 实跑钉住(读代码推断不出这一格)。
 */
export const TRADE_HUB_ITEMS: NavItem[] = [
  { href: "/earnings", labelKey: "earnings", icon: TrendingUp, quick: true },
  // 2026-08-07 feature-connect2:AI 股票分析(输入代码+问题,AI 智能分析)
  { href: "/stock", labelKey: "eduAiStock", icon: LineChart },
  // 2026-08-07 feature-final:交易员入驻(申请认证交易员)
  { href: "/traders", labelKey: "eduAiTraders", icon: TrendingUp },
  // 2026-08-08 feature-final2:外呼营销(批量外呼任务编排)
  { href: "/edu-ai/outbound", labelKey: "eduAiOutbound", icon: Megaphone },
  // 2026-08-09 moved from edu-ai/fund-data:基金数据(基金列表/详情/净值)
  { href: "/fund-data", labelKey: "fundData", icon: PieChart },
  { href: "/vip", labelKey: "vip", icon: Crown, quick: true },
  { href: "/assets", labelKey: "assets", icon: Wallet, quick: true },
  // 2026-12-17 页面治理:旧 /payment 三档价页与 /payment/checkout 结账页已删(与服务端会员价目脱节),
  // 统一走会员定价 → /vip/details 下单。
  { href: "/pricing", labelKey: "membershipPricing", icon: CreditCard },
  { href: "/orders", labelKey: "orders", icon: ShoppingBag, quick: true },
  { href: "/settings/billing", labelKey: "invoices", icon: Receipt },
  { href: "/activities", labelKey: "activities", icon: Gift },
  {
    href: "/oauth/my-authorized",
    labelKey: "oauthMyAuthorized",
    icon: KeyRound,
  },
  // 2026-12-17 页面治理(零入口孤儿页补登记):佣金计划页原先全站 0 入口。
  { href: "/commission/plan", labelKey: "commissionPlan", icon: TrendingUp },
  // /member 15 项整合(原 /member/layout.tsx 页面级菜单栏)
  ...MEMBER_ITEMS,
];

/** /developer 开发者工具子菜单(2026-08-30 瘦身):低频开发者工具收进可折叠子菜单
 * 2026-10-23 P2 收敛第一批:本清单不再挂在独立父项下,而是整体摊入开发者域入口
 * (见 DEVELOPER_HUB_CHILDREN 末尾展开)—— ExpandableNavItem 只渲染两级,
 * 三级 children 会在侧边栏静默消失,所以域子清单必须保持扁平(与 MODELS_CHILDREN 同型)。 */
const DEVELOPER_TOOLS_CHILDREN: NavItem[] = [
  // P0 Playground 内置在线测试页(2026-07-31 立):用当前用户 API Key 走 /v1/chat/completions 在线测试
  {
    href: "/playground",
    labelKey: "playground",
    icon: FlaskConical,
    quick: true,
  },
  { href: "/developer/webhooks", labelKey: "developerWebhooks", icon: Webhook },
  {
    href: "/developer/sandbox",
    labelKey: "developerSandbox",
    icon: FlaskConical,
  },
  { href: "/developer/limits", labelKey: "developerLimits", icon: Gauge },
  {
    href: "/developer/logs",
    labelKey: "developerLogs",
    icon: FileText,
    quick: true,
  },
  {
    href: "/developer/versions",
    labelKey: "developerVersions",
    icon: GitBranch,
  },
  { href: "/purchase", labelKey: "purchase", icon: CreditCard },
  {
    href: "/developer/notifications",
    labelKey: "developerNotifications",
    icon: Bell,
  },
  { href: "/developer/team", labelKey: "developerTeam", icon: Users },
  {
    href: "/developer/billing",
    labelKey: "developerBilling",
    icon: Receipt,
    quick: true,
  },
  {
    href: "/developer/error-codes",
    labelKey: "developerErrorCodes",
    icon: FileText,
  },
  {
    href: "/developer/relay/benefits",
    labelKey: "developerBenefits",
    icon: Gift,
  },
  {
    href: "/developer/settings",
    labelKey: "developerSettings",
    icon: Settings,
  },
];

/**
 * 开发者域子清单 —— P2 六大域收敛第一批(2026-10-23,票 L7241)
 *
 * developerGroup 顶层由 7 项收敛为 1 个域入口父项「开发者工具」(/developer):
 * 工作台顶 / api-docs / 网关(+keys/usage)/ 订阅包 / 原「开发者工具」子菜单 14 项
 * 全部摊平为二级子项 —— ExpandableNavItem 只渲染两级(父+子),带 children 的
 * 三级项不会被渲染(网关原来挂的 keys/usage 会静默消失),故本清单必须扁平
 * (与 MODELS_CHILDREN「四组扁平化为三级子菜单」同型)。入口与 URL 一个不删(A 方案);
 * /developer 页本身就是开发者工作台顶,无需再建独立域入口页。
 *
 * labelKey 去向:父项沿用原折叠子菜单的 'developerTools' 档 —— 该键全仓只有这一处
 * 发射点,子菜单父项被摊平后若不接住,nav.developerTools 即成死键(门 70b
 * scan-dead-i18n-keys 为 blocking)。首个子项用 'developer' 承接原顶层入口
 * (父项与子项同 href 是 /knowledge-base、/admin/theme 既有的"父项+子菜单"设计,
 * 两者 labelKey 各不相同)。
 */
/**
 * 开发者域子页面清单(P2 六大域收敛第一批 2026-10-23 立;2026-11-16 用户规范:
 * 「除自定义/热门外,任何左侧按钮都不得有下拉」)
 *
 * 历史:developerGroup 顶层曾由 7 项收敛为 1 个域入口父项「开发者工具」(/developer),
 * 20 项二级子项挂在父项 children 上由 ExpandableNavItem 下拉渲染。
 *
 * 〔2026-11-16 用户规范〕侧边栏不再挂 children —— 本清单改为**域入口页 + 全局导航
 * 索引双消费**(DOMAIN_HUB_ITEM_GROUPS → FLAT_NAV_ITEMS → 面包屑/TagsView/收藏允许集;
 * /developer 页以卡片网格承载)。URL 一个不改,页面一个不删;
 * /developer 页自身仍用 CategoryShell 在右侧工作区展示分类导航。
 *
 * labelKey 去向:侧边栏入口沿用 'developerTools'(nav.developerTools 的唯一发射点,
 * 摘掉即死键 —— 门 70b scan-dead-i18n-keys 为 blocking);首个子项用 'developer'
 * 承接原顶层入口。
 */
export const DEVELOPER_HUB_ITEMS: NavItem[] = [
  { href: "/developer", labelKey: "developer", icon: Terminal, quick: true },
  {
    href: "/developer/api-docs",
    labelKey: "developerApiDocs",
    icon: Code,
    quick: true,
  },
  // 2026-09-13:原 /developer/keys 独立入口与「网关 → API 密钥」重复且旧页 API 不存在,
  // 统一收敛到 /developer/relay/keys(旧路由保留重定向,见 developer/keys/page.tsx);
  // 原"网关父项 + 2 子项"随本批收敛摊平为 3 个直接子项。
  { href: "/developer/relay", labelKey: "developerRelay", icon: Zap },
  {
    href: "/developer/relay/keys",
    labelKey: "developerRelayKeys",
    icon: KeyRound,
  },
  {
    href: "/developer/relay/usage",
    labelKey: "developerRelayUsage",
    icon: Activity,
  },
  // 2026-12-19 页面治理：原 /developer/relay/subscriptions 订阅页与 /purchase(订阅/充值双 Tab)重复，
  // 功能已合并到 /purchase?tab=subscribe，旧页直接删除、不再保留入口。
  // 低频开发者工具(原「开发者工具」折叠子菜单 14 项,收敛后摊平进本清单)
  ...DEVELOPER_TOOLS_CHILDREN,
  // 2026-12-17 页面治理(零入口孤儿页补登记):以下 3 个开发者域真实可用页面原先全站 0 入口。
  {
    href: "/developer/capabilities",
    labelKey: "developerCapabilities",
    icon: LayoutGrid,
  },
  {
    href: "/developer/conversations",
    labelKey: "developerConversations",
    icon: MessageSquare,
  },
  { href: "/remote-terminal", labelKey: "remoteTerminal", icon: Terminal },
];

/**
 * /developer 域项(2026-08-30 瘦身 → 2026-10-23 P2 收敛第一批)
 *
 * 2026-10-20 简洁模式:本域全部落 `developer` 档 ——
 * 整个域面向"来接 API 的外部开发者",与本站普通创作者/学习者毫无交集。
 * 档位与 adminOnly/permission 是三层独立判据,禁止合并成一个字段(AGENTS §4「侧边栏
 * 可见性三层分治」)。
 * 2026-11-21 归位:原挂在末尾的两枚 adminOnly 管理页(IoT TBox 设备后台 /
 * Meta-Learner 自进化管理)已迁入 ADMIN_ITEMS。判据是"给谁用"—— 两者都是 admin
 * 专属后台,与"接 API 的外部开发者"不是同一受众;留在本组会让侧边栏显出
 * 「一个域入口 + 两枚孤立管理页」的异形,与其它分类「单入口 → 域落地页」不一致。
 * 〔2026-11-16 用户规范〕父项 children 已摘(侧边栏不许下拉),20 项子页面清单改由
 * DEVELOPER_HUB_ITEMS 导出;入口 href 改指域页 /developer,与其他域同形态。
 */
const DEVELOPER_ITEMS: NavItem[] = [
  {
    href: "/developer",
    labelKey: "developerTools",
    icon: Terminal,
    advancedOnly: "developer",
  },
];

/** 知识库三合一(2026-08-30):知识库/RAG/图谱 三个入口概念重叠,收进"知识库"可展开子菜单 */
const KNOWLEDGE_CHILDREN: NavItem[] = [
  { href: "/knowledge-base", labelKey: "knowledgeBase", icon: BookOpen },
  { href: "/knowledge-rag", labelKey: "knowledgeRag", icon: Database },
  { href: "/knowledge-graph", labelKey: "knowledgeGraph", icon: Network },
  // 2026-11-08:SAG2 词法多跳检索工作台(零模型建库 / 查询时关联 / 引用直达)
  { href: "/sag2", labelKey: "sag2Lexical", icon: Database },
  // 2026-09-10 2-1a:Repo Wiki 页(2026-09-07 MVP)补挂侧边栏入口
  // 2026-10-20 简洁模式:`experimental` —— 代码仓库 Wiki,是研发资产不是用户内容
  {
    href: "/repo-wiki",
    labelKey: "repoWiki",
    icon: FileText,
    advancedOnly: "experimental",
  },
  // 2026-09-10 2-1b-fe:Knowledge Card 页(仓库级任务经验卡)
  // 2026-10-20 简洁模式:`experimental` —— 仓库级任务经验卡是研发内部沉淀工具,不是用户功能
  {
    href: "/knowledge-cards",
    labelKey: "knowledgeCards",
    icon: NotebookPen,
    advancedOnly: "experimental",
  },
  // D29 团队级知识引擎(G-35,2026-09-26 追加):空间/成员/条目/修订审计
  // 2026-10-20 简洁模式:`experimental` —— 同上,团队知识工程侧工具
  {
    href: "/team-knowledge",
    labelKey: "teamKnowledge",
    icon: Users,
    advancedOnly: "experimental",
  },
];

/**
 * 高级 AI 工具(2026-08-30 新增):原 AI 分组平铺的 9 个 AI 工作台 概念入口
 * (记忆/子智能体/上下文/规格/计划/资源更新中心/A2A/Personas/编排)对普通用户不可理解,
 * 收进单个可折叠子菜单降噪;入口保留,高级用户仍可展开使用。
 */
const ADVANCED_AI_TOOLS_CHILDREN: NavItem[] = [
  { href: "/memory", labelKey: "memory", icon: Brain },
  { href: "/subagents", labelKey: "subagents", icon: Bot },
  { href: "/context", labelKey: "context", icon: Layers },
  { href: "/spec", labelKey: "spec", icon: FileCheck },
  { href: "/plan", labelKey: "plan", icon: ClipboardList },
  { href: "/registry", labelKey: "registry", icon: RefreshCw },
  { href: "/a2a", labelKey: "eduAiA2a", icon: Network },
  {
    href: "/personas",
    labelKey: "eduAiPersonas",
    icon: UsersRound,
    adminOnly: true,
  },
  { href: "/orchestration", labelKey: "eduAiOrch", icon: Server },
  { href: "/deep-research", labelKey: "deepResearch", icon: Rocket },
  // 智能体团队管理 v1(读侧:团队运行列表 + 运行详情回看,2026-09-07 工作线 B)
  // 研发流水线（Forge：计划→设计→实现→测试→审查→合并，2026-12-03 立）
  { href: "/forge", labelKey: "forge", icon: Workflow },
  { href: "/cloud-run", labelKey: "cloudAgent", icon: Cloud },
  { href: "/computer-use", labelKey: "computerUse", icon: MonitorSmartphone },
];

/**
 * AI 域条目全清单 —— P2 六大域收敛第二批(2026-10-23,票 L7241)
 *
 * aiGroupLabel 分组顶层由 14 项收敛为 1 个域入口(/models),原 14 项(连同
 * /models 18 子项、/memory 14 子项、/knowledge-base 6 子项、/news/ai-world 1 子项,
 * flatten 共 53 条)整体移入本清单,由域入口页以卡片网格承载。
 * 页面一个不删、URL 一个不改(A 方案)—— 全部旧链接仍可直接访问。
 *
 * 档位归属原样带走:`advancedAi` 仍只标在 /memory 父项(14 子项由 filterNavItemsByTier
 * 的继承规则自动带档),`experimental` 仍逐子项标注,/models 父项**不得**标 relayOps
 * (标了会把 overview/usage 一起带走)—— 三层判据彼此独立,不随收敛合并(AGENTS §4)。
 *
 * 位置说明:必须声明在 MODELS_CHILDREN / ADVANCED_AI_TOOLS_CHILDREN / KNOWLEDGE_CHILDREN
 * 之后 —— 模块顶层 const 有 TDZ,展开时若尚未初始化会 ReferenceError(整页白屏,
 * 同 EDU_HUB_ITEMS / TRADE_HUB_ITEMS 首版的事故)。
 */
export const AI_HUB_ITEMS: NavItem[] = [
  // /chat 路由已废弃:AI 任务是全局 docked 面板(挂载于 MainShell,与 Sidebar 同级),
  // 顶部"+"按钮即 toggle 面板的入口,不再放可点击的 /chat 导航项。
  {
    href: "/chat/history",
    labelKey: "chatHistory",
    icon: MessageSquare,
    quick: true,
  },
  // /models 整合原 ModelsSidebar 15 项(主功能/业务/财务/资源四组扁平化为三级子菜单)
  {
    href: "/models",
    labelKey: "models",
    icon: Bot,
    children: MODELS_CHILDREN,
    quick: true,
  },
  // 2026-12-23 可达性修复:/models/openclaw 与 /openclaw 此前在站内无任何入口,
  // 补一张卡片挂到 AI 域与「全部功能」,控制台由该落地页的主按钮进入。
  { href: "/models/openclaw", labelKey: "openclawDeploy", icon: Rocket },
  // 2026-12-23 页面治理:/schedule 实为定时任务管理页(非教育排课,学生课表在 /edu/schedule),
  // 由教育域归位 AI 域。
  { href: "/schedule", labelKey: "schedule", icon: Calendar },
  { href: "/agents", labelKey: "aiApps", icon: Bot, quick: true },
  // 2026-11-28 用户定档:总管不是侧栏里的一个"控制台页",入口在顶部快捷区「新建任务」上方。
  // 工作区里的 /master 只承载智能体与待确认面板,不再作为一级导航项出现。
  // 2026-10-20 简洁模式:`experimental` —— Agent 运行时调试台,是开发期产物,不是用户功能
  {
    href: "/agent-workbench",
    labelKey: "agentWorkbench",
    icon: Activity,
    advancedOnly: "experimental",
  },
  // 2026-12-23 页面治理:不再挂 /agent-canvas 导航项 —— 无限画布只存在于 AI 面板内
  // (面板头部 ai-panel-canvas-toggle 可直达);旧 /agent-canvas 已下线，旧书签直接 404。
  {
    href: "/news/ai-world",
    labelKey: "aiWorld",
    icon: Globe,
    children: [
      {
        href: "/news/ai-world/favorites",
        labelKey: "aiWorldFavorites",
        icon: Star,
      },
    ],
  },
  // 2026-07-24 对齐 AI 工作台的能力入口(2026-08-30 收进"高级 AI 工具"折叠子菜单)
  // 2026-10-20 简洁模式:整组标 `advancedAi` —— Agent 框架内部概念,普通用户看名词不知道是什么。
  // 只标父项:14 个子项由 filterNavItemsByTier 的继承规则自动带上同一档,不逐个重复标注。
  {
    href: "/memory",
    labelKey: "advancedAiTools",
    icon: Brain,
    advancedOnly: "advancedAi",
    children: ADVANCED_AI_TOOLS_CHILDREN,
  },
  // 对话内媒体任务统一中心(2026-09-09 立):视频/音乐/语音/图片任务查看/播放/取消
  {
    href: "/media-tasks",
    labelKey: "mediaTasks",
    icon: Clapperboard,
    quick: true,
  },
  // 网页工具中心(2026-09-09 立):Firecrawl 四件套融合的只读网页抓取
  // 2026-10-20 简洁模式:`experimental` —— 面向抓取/采集场景的技术工具,普通用户无此诉求
  {
    href: "/web-tools",
    labelKey: "webTools",
    icon: Globe,
    advancedOnly: "experimental",
  },
  // D31 设计稿转码(2026-09-26 立):Figma Frame/组件 → 可运行前端代码(lucide 无 Figma 图标,用 Palette)
  // 2026-10-20 简洁模式:`experimental` —— 前端/设计师专用
  {
    href: "/figma-import",
    labelKey: "figmaImport",
    icon: Palette,
    advancedOnly: "experimental",
  },
  // 签到助手(2026-10-03 立):账号服务端化管理(ai-service /api/checkin)
  // 2026-10-20 简洁模式:`experimental` —— 服务端账号签到运维面板,与自己无关的账号状态
  {
    href: "/checkin",
    labelKey: "checkin",
    icon: CalendarCheck,
    advancedOnly: "experimental",
  },
  // 个人号池(2026-10-23 立):与签到助手同一批第三方账号,归属当前用户,可启停/立即签到/看同步态
  {
    href: "/account-pool",
    labelKey: "accountPool",
    icon: Wallet,
    advancedOnly: "experimental",
  },
  { href: "/workspace", labelKey: "workspace", icon: FolderOpen, quick: true },
  // 2026-11-16 财务部从 AI_HUB_ITEMS 移出,改为侧边栏独立入口(financeGroup)。
  // 页面零 admin API(纯前端 + MCP 工具 ai_bookkeeping/ai_tax_filing,白名单按会话
  // 自动并入,不按角色门),故所有登录用户可用;旧 URL /admin/finance-ai 已删除。
  // 知识库三合一(2026-08-30):知识库/RAG/图谱 三个入口概念重叠,收进"知识库"子清单
  {
    href: "/knowledge-base",
    labelKey: "knowledgeBase",
    icon: BookOpen,
    children: KNOWLEDGE_CHILDREN,
    quick: true,
  },
  // 2026-12-17 页面治理(零入口孤儿页补登记):以下 11 个 AI 域真实可用页面原先全站 0 入口,
  // 统一挂进 AI 域入口页。仅补入口,页面与 URL 一个不改。
  {
    href: "/agent-plan/progress",
    labelKey: "agentPlanProgress",
    icon: ClipboardList,
  },
  { href: "/agents/categories", labelKey: "agentCategories", icon: Tag },
  { href: "/agents/featured", labelKey: "agentFeatured", icon: Sparkles },
  { href: "/agents/stats", labelKey: "agentStats", icon: BarChart3 },
  {
    href: "/ai-generation/video-tasks",
    labelKey: "aiVideoTasks",
    icon: Clapperboard,
  },
  { href: "/news/ai-world/create", labelKey: "aiWorldCreate", icon: Plus },
  { href: "/chat/settings", labelKey: "chatSettings", icon: Settings },
  { href: "/chat/templates", labelKey: "chatTemplates", icon: LayoutTemplate },
  {
    href: "/knowledge-base/edit",
    labelKey: "knowledgeBaseEdit",
    icon: FileEdit,
  },
  {
    href: "/knowledge-base/search",
    labelKey: "knowledgeBaseSearch",
    icon: FileCheck,
  },
  {
    href: "/skills/market/purchases",
    labelKey: "skillPurchases",
    icon: Package,
  },
  // 2026-12-23 页面治理(无站内入口页补登记):/ai-career 与 /rea-capabilities 在 RN 抽屉已有入口,Web 侧此前仅在能力目录可搜到,补进 AI 域。
  { href: "/ai-career", labelKey: "aiCareer", icon: TrendingUp },
  { href: "/rea-capabilities", labelKey: "reaCapabilities", icon: ShieldCheck },
];

/**
 * 个人域条目全清单 —— P2 六大域收敛第二批(2026-10-23,票 L7241)
 *
 * personalGroup 顶层由 5 项收敛为 1 个域入口(/user/profile),原 5 项连同
 * 「我的学习」3 子项与 USER_CHILDREN 13 子项(flatten 共 21 条)整体移入本清单。
 * 本域一项 adminOnly / permission / advancedOnly 都没有 —— 三层判据在本域均不涉及,
 * 收敛不得顺手补标(补了就是给普通用户加门)。
 *
 * 位置说明:必须声明在 USER_CHILDREN 之后(TDZ,同上)。
 */
export const PERSONAL_HUB_ITEMS: NavItem[] = [
  {
    href: "/favorites",
    labelKey: "myFavorites",
    icon: BookOpen,
    quick: true,
    children: [
      { href: "/favorites", labelKey: "favorites", icon: Star },
      { href: "/following", labelKey: "following", icon: Users },
      // 「我的订阅」不是「我的关注」：订阅页承载会员订阅管理，避免与 /following 混淆。
      { href: "/subscriptions", labelKey: "subscriptionManage", icon: Rss },
      // 2026-08-30 曾把「会员收藏」收进本父项,但该 href 同期仍在 MEMBER_ITEMS(交易组)登记,
      // 两份逐字相同 ⇒ React key=href 双条目(2026-10-19 P1 复查时实测仍并存)。
      // 现保留 TRADE_HUB_ITEMS 里那一份(会员功能与交易同域),此处不重复登记。
    ],
  },
  // /user 13 项作为可展开子清单(原 UserNav.tsx 页面级菜单栏)
  {
    href: "/user/profile",
    labelKey: "user",
    icon: User,
    children: USER_CHILDREN,
    quick: true,
  },
  { href: "/student", labelKey: "student", icon: GraduationCap, quick: true },
  // 2026-12-14 归位:/settings 属账户能力,从交易域 MEMBER_ITEMS 移入个人域;
  // 交易域只保留消费/资产/会员相关项,避免「改密码要进财务入口」的语义错位。
  { href: "/settings", labelKey: "settings", icon: Settings, quick: true },
  { href: "/feedback", labelKey: "feedback", icon: MessageSquare, quick: true },
  { href: "/help", labelKey: "help", icon: HelpCircle, quick: true },
  // 2026-12-17 页面治理(零入口孤儿页补登记):以下 5 个个人域真实可用页面原先全站 0 入口。
  { href: "/app-permissions", labelKey: "appPermissions", icon: ShieldCheck },
  {
    href: "/mobile-dashboard",
    labelKey: "mobileDashboard",
    icon: MonitorSmartphone,
  },
  { href: "/onboarding", labelKey: "onboardingGuide", icon: Rocket },
  { href: "/rules", labelKey: "rulesCenter", icon: ScrollText },
  { href: "/search/history", labelKey: "searchHistory", icon: History },
];

/**
 * 人事域条目全清单 —— 2026-11-16 用户规范「除自定义/热门外,其他一级分类均为
 * 单入口 + 右侧工作区页」立(/hr/my-attendance 承载)。
 *
 * 员工自助六页(我的考勤/我的请假/我的工资条/我的绩效/我的培训/我的报销)所有登录用户可见;
 * 人事管理 / 人事数据中心两页 adminOnly(HR/管理员)。
 * 数据面:自助页走 /api/hr-attendance/me|my-records|my-leaves 的本人作用域,
 * 绑定仅认显式 user_id(HR 邀请 + 本人同意,见 routes/hr-attendance.ts 注释);
 * 管理面走 hr:attendance:* 权限点。前端隐藏不承担鉴权(AGENTS §5)。
 * 这两页与 ADMIN 域登记面允许跨清单重叠(用户从哪个域找都算入口在位)。
 */
export const HR_HUB_ITEMS: NavItem[] = [
  {
    href: "/hr/my-attendance",
    labelKey: "hrMyAttendance",
    icon: CalendarCheck,
  },
  { href: "/hr/my-leave", labelKey: "hrMyLeave", icon: CalendarDays },
  { href: "/hr/my-payroll", labelKey: "hrMyPayroll", icon: Wallet },
  // 2026-11-24 十一波补登记:绩效/培训两页十波已建、报销页十一波新建 —— 三页此前
  // 只有直达 URL 能到,人事域入口页看不见(页面在、入口不在 = 没装车)。此处按
  // "员工自助一屏收齐"登记,所有登录用户可见。
  { href: "/hr/my-perf", labelKey: "hrMyPerf", icon: Award },
  { href: "/hr/my-training", labelKey: "hrMyTraining", icon: GraduationCap },
  { href: "/hr/my-expense", labelKey: "hrMyExpense", icon: Receipt },
  {
    href: "/admin/hr-attendance",
    labelKey: "hrAdmin",
    icon: Users,
    adminOnly: true,
  },
  {
    href: "/admin/hr-approval",
    labelKey: "hrApproval",
    icon: ClipboardCheck,
    adminOnly: true,
  },
  {
    href: "/admin/hr-data",
    labelKey: "hrAdminData",
    icon: ClipboardCheck,
    adminOnly: true,
  },
  // 2026-11-23 新增:合同/试用/招聘/离职/发薪闭环一页(人事全周期)。
  {
    href: "/admin/hr-lifecycle",
    labelKey: "hrLifecycle",
    icon: UserCheck,
    adminOnly: true,
  },
];

/**
 * 各域入口页消费的条目清单 —— 定义在 NAV_GROUPS/ADMIN_HUB_ITEMS 之后(下方,TDZ),
 * 这里只留前指注释;八域清单的构成与消费者说明见那份定义的头注。
 */

/**
 * 管理域条目清单(2026-11-16 立):侧边栏收敛前的原静态管理入口。
 *
 * 用户反馈「管理分类没有跟其他分类一样有统一管理落地页」后,本清单不再平铺进侧边栏,
 * 改由 /admin 域入口页的卡片网格承载(ADMIN_HUB_ITEMS 与本数组同一引用,
 * 运行期再追加 useAdminRouters 动态路由)。页面一个不删、URL 一个不改(A 方案)。
 */
const ADMIN_ITEMS: NavItem[] = [
  {
    href: "/admin",
    labelKey: "admin",
    icon: Shield,
    adminOnly: true,
    quick: true,
  },
  {
    href: "/admin/statistics",
    labelKey: "adminStatistics",
    icon: BarChart3,
    adminOnly: true,
    quick: true,
  },
  {
    href: "/admin/users",
    labelKey: "userCenter",
    icon: UserCircle,
    adminOnly: true,
    quick: true,
  },
  {
    href: "/admin/workflows",
    labelKey: "adminWorkflows",
    icon: Workflow,
    adminOnly: true,
    quick: true,
  },
  { href: "/admin/tags", labelKey: "adminTags", icon: Tag, adminOnly: true },
  {
    href: "/admin/logs",
    labelKey: "adminLogs",
    icon: ScrollText,
    adminOnly: true,
  },
  // /admin/theme 9 项作为可展开子菜单(消除 /admin/theme/layout.tsx 双 aside 嵌套)
  {
    href: "/admin/theme",
    labelKey: "adminTheme",
    icon: Palette,
    adminOnly: true,
    children: ADMIN_THEME_CHILDREN,
  },
  // 2026-11-21 归位(开发者组迁入):这两枚一直是 admin 专属后台,留在侧边栏「开发者」
  // 分组末尾会把该组做成「一个单入口 + 两枚孤立管理页」的异形(且该两枚不带域入口形态,
  // 与其它分类「单入口 → 域落地页」不一致,用户实报"不像菜单按钮")。
  // 判据按受众:开发者域服务"来接 API 的外部开发者",这两页服务 admin 的运营后台。
  // 页面与 URL 一个不改,入口改由 /admin 卡片网格承载(本清单即其唯一数据源)。
  { href: "/edu-ai/tbox", labelKey: "eduAiTbox", icon: Cpu, adminOnly: true },
  {
    href: "/admin/meta-learner",
    labelKey: "eduAiMetaLearner",
    icon: Brain,
    adminOnly: true,
  },
  // 11 个 admin 运营域分组(运营/内容审核/财务/AI智能体/营销直播/课程考试/监控BI/客服工单/社区圈子/资源中心/开发者中心)
  ...ADMIN_NAV_GROUPS.map(adminGroupToNavItem),
];

export const NAV_GROUPS: {
  label: string;
  labelText?: string;
  items: NavItem[];
}[] = [
  // 主导航（2026-12-09 李总定稿，对齐 packages/shared/src/navigation/primary-nav.ts）：
  // 公司(/company) → AI应用(/agents) → 社区(/community) → 资讯(/news)。
  // 「我的」不占顶部行，由左侧账户行承载；「广场」降为社区内二级页签。
  // 2026-12-18 李总定稿：下方菜单栏第一位固定为「全部功能」(/all)，
  // 从热门组迁入；其余四枚主导航顺序不变。
  {
    label: "mainNav",
    items: [
      { href: "/all", labelKey: "allFeatures", icon: LayoutGrid },
      {
        href: "/company",
        // 五语言 nav.companyGroup 已是「我的公司 / My Company」，不再硬编码中文，
        // 否则英/日/韩界面会固定显示“我的公司”。
        labelKey: "companyGroup",
        icon: Building2,
      },
      // 一级入口名对齐三端统一口径(primary-nav.ts: AI应用 / 社区 / 公司 / 资讯 / 我的):
      // 手机端底栏与小程序都叫「AI应用」,Web 侧栏此前用 nav.market 显示成「智能体市场」。
      { href: "/agents", labelKey: "aiApps", icon: ShoppingBag },
      { href: "/community", labelKey: "aiHome", icon: Users },
      { href: "/news", labelKey: "news", icon: Newspaper },
    ],
  },
  // AI 健康独立一级板块(2026-12-20 立):侧栏一枚「AI 健康」(/hospital)入口,
  // 3D 全身解剖点选 → 健康智能体对话,并跟踪手动/设备同步的健康指标。
  {
    label: "healthGroup",
    items: [{ href: "/hospital", labelKey: "healthGroup", icon: HeartPulse }],
  },
  // 热门分组不再由 NAV_GROUPS 承载(2026-12-18 李总定稿):侧栏按「热门 → 自定义 → 菜单栏」渲染,
  // 「热门」由 SidebarQuickActions(AI总管/新建任务/插件市场/自动化任务/产物中心)组成;
  // 全部功能仍在主导航第一位,其余域入口默认收进「更多」。
  // 人事部分组(2026-11-15 立,2026-11-16 用户规范统一为域入口形态):
  // 侧边栏只留一枚「人事部」(/hr/my-attendance),点击后右侧工作区页展示员工自助三页
  // (我的考勤/我的请假/我的工资条,所有登录用户)与 HR 管理两页(adminOnly)。
  // 清单 = HR_HUB_ITEMS(单一真相源);页面一个不删、URL 一个不改(A 方案)。
  {
    label: "hrGroup",
    items: [
      { href: "/hr/my-attendance", labelKey: "hrGroup", icon: UsersRound },
    ],
  },
  // 财务部分组(2026-11-16 立):与人事部同形态,侧边栏留一枚「财务部」入口。
  // 2026-11-23 增页:原「仅 /finance-ai 单页」不再成立 —— 财务账套(客户/凭证复核/
  // 报表结账/税务申报)上线,与本组同列;两页都走 adminOnly,财务权限点仍由
  // 页面内 HasPermi + 后端 requirePermission 兜底(前端隐藏不承担鉴权,AGENTS §5)。
  // labelKey = nav.financeAi / nav.finAccounting。⚠️ 2026-11-22 核账:此处原写"复用既有 nav.financeAi 键(五语言齐备)",
  // 而该键在五份词库里当时一枚都不存在 —— 侧栏把 nav.financeAi 原样画给了用户。
  // 键已当日补齐;数据键一律由 check-i18n-data-keys.mjs 判活,新增 labelKey 必须先落词库。
  {
    label: "financeGroup",
    items: [
      { href: "/finance-ai", labelKey: "financeAi", icon: Wallet },
      {
        href: "/finance-accounting",
        labelKey: "finAccounting",
        icon: BookOpen,
      },
    ],
  },
  {
    // 2026-10-23 P2 收敛第二批:本组由 14 项收敛为 1 个域入口(/models)。
    // 原 14 条顶层(连同 /models 18、/memory 14、/knowledge-base 6、/news/ai-world 1 子项,
    // flatten 53 条)全部移入 AI_HUB_ITEMS,由域入口页以卡片网格承载;侧边栏不再平铺。
    // 页面一个不删、URL 一个不改(A 方案)—— 全部旧链接仍可直接访问。
    // 入口文案改用 nav.models(模型市场),与 /models 页面标题一致;原 labelKey=aiGroupLabel
    // 让侧栏入口显示成「AI 智能体」却跳到模型市场,和 /agents(AI应用)互相误导。
    // 分组键 label 仍保留 aiGroupLabel,自定义导航等按域浏览的消费方不受影响。
    // 档位不标在入口上:域内 /models 总览、/agents、
    // 知识库、媒体任务都是普通用户要用的功能,入口一旦被隐藏就把它们一起锁死。
    label: "aiGroupLabel",
    items: [{ href: "/models", labelKey: "models", icon: Sparkles }],
  },
  // 管理 分组(2026-07-20 重构;2026-11-16 用户反馈后收敛为单入口):
  // 与其他域同形态(单入口 → 右侧工作区页),侧边栏只留一枚「管理」(/admin);
  // 原静态 11+ 项移入 ADMIN_ITEMS,由域入口页承载;后台动态路由(useAdminRouters)
  // 也改由域页运行期追加,侧边栏不再拉取/平铺。仅 admin 用户可见,默认折叠。
  {
    label: "adminGroupLabel",
    items: [
      {
        href: "/admin",
        labelKey: "adminGroupLabel",
        icon: ShieldCheck,
        adminOnly: true,
      },
    ],
  },
  {
    // 2026-10-19 P2:本组由 49 项收敛为 1 个域入口。
    // 原 49 条(仪表盘/课程/直播/考试/错题本/讲师/课表/话题/问答/圈子/资源/新闻/
    // 公告 + EDU_ITEMS 27 条含 11 项 edu:manage 教师入口)全部移入域入口页
    // /learn,以卡片网格承载;侧边栏不再平铺。
    // 页面一个不删、URL 一个不改(A 方案)—— 全部旧链接仍可直接访问。
    label: "eduGroup",
    items: [{ href: "/learn", labelKey: "eduHubTitle", icon: GraduationCap }],
  },
  {
    // 2026-10-19 P2:本组由 21 项收敛为 1 个域入口(/community/plaza)。
    // 原条目(广场/企业/分销/团队/消息 6 子项/文档/标签/OAuth/自媒体 2 工具/
    // 语音转写/私信/群组/多平台发布/技术博客)全部移入 CONTENT_HUB_ITEMS,
    // 由域入口页以卡片网格承载;页面与 URL 一个不改。
    label: "contentGroup",
    items: [
      {
        href: "/community/plaza",
        labelKey: "contentHubTitle",
        icon: LayoutGrid,
      },
    ],
  },
  {
    // 2026-10-19 P2:本组由 28 项收敛为 1 个域入口(/assets)。
    // 原条目(收益/股票/交易员/外呼/基金/VIP/钱包/支付/订单/发票/活动/积分/
    // 教育积分/OAuth + MEMBER_ITEMS 12 条)全部移入 TRADE_HUB_ITEMS。
    label: "tradeGroup",
    items: [{ href: "/assets", labelKey: "tradeHubTitle", icon: Wallet }],
  },
  {
    // 2026-10-23 P2 收敛第二批:本组由 5 项收敛为 1 个域入口(/user/profile)。
    // 原 5 条顶层(我的学习 + 3 子项 / /user/profile + USER_CHILDREN 14 / 学员中心 /
    // 反馈 / 帮助,flatten 22 条)全部移入 PERSONAL_HUB_ITEMS,由域入口页承载。
    // labelKey = nav.user(「个人中心」/Account):该键真实存在,2026-11-22 复核仍成立。
    // (同组另外几枚 labelKey 当日被查出"假宣称复用既有键",说明这类断言只能由机器核,
    //  注释自证不算 —— 见 check-i18n-data-keys.mjs。)
    label: "personalGroup",
    items: [{ href: "/user/profile", labelKey: "user", icon: User }],
  },
  // 开发者分组(2026-07-20 新增):整合原 /developer/layout.tsx 14 项页面级菜单栏
  // 2026-11-16 用户规范:本组与其他域同为「单入口 → 右侧工作区页」形态 ——
  // 侧边栏入口 /developer(20 项子页面清单见 DEVELOPER_HUB_ITEMS,URL 全保留)。
  // 2026-11-21:原挂在组末尾的 2 枚 adminOnly 管理项(IoT TBox / Meta-Learner)迁入
  // ADMIN_ITEMS —— 它们服务 admin 运营后台,不是"接 API 的外部开发者",本组回归单入口。
  {
    label: "developerGroup",
    items: DEVELOPER_ITEMS,
  },
];

/**
 * 管理域条目清单(2026-11-16 立,配合 /admin 域入口页)。
 *
 * 与 ADMIN_ITEMS 共用**同一数组引用**(非第二份清单,§0.6);管理动态路由
 * (useAdminRouters)由域页侧运行期追加。侧边栏「管理」组已收敛为单入口
 * /admin(2026-11-16),本清单是它唯一的数据源。
 */
export const ADMIN_HUB_ITEMS: NavItem[] = ADMIN_ITEMS;

/**
 * 八个域入口页消费的条目清单(2026-10-23 P2 收敛第二批登记;2026-11-16 补人事/开发者/管理)。
 *
 * 为什么要有这份常量:条目搬进 *_HUB_ITEMS 后可能**不在 NAV_GROUPS 里**,而
 * FLAT_NAV_ITEMS / ALL_NAV_HREFS 两个派生面原先只从 NAV_GROUPS 取源,于是
 * 这些 href 会同时从三处消费者眼里消失 —— ① path-labels 的 TagsView 取名退化成
 * 英文 Title Case 兜底;② use-custom-nav 的收藏允许集把它们当"已删除路由"剔除
 * (用户收藏的 /models 会在刷新后无声蒸发);③ isHrefActive 的精确匹配面变小。
 * 2026-10-19 那三域(教育/内容/交易)就漏了这一格且无人发现(现读 FLAT_NAV_ITEMS
 * 不含 /learn 即证)。本批把人事/开发者/管理三域带进来时一并补齐,
 * 单一真相源仍是各份清单本身。
 *
 * 位置说明:必须声明在 NAV_GROUPS 与 ADMIN_HUB_ITEMS 之后 —— ADMIN_HUB_ITEMS 引用
 * 管理组 items,模块顶层 const 有 TDZ,提前引用会 ReferenceError(整页白屏)。
 */
const DOMAIN_HUB_ITEM_GROUPS: NavItem[][] = [
  EDU_HUB_ITEMS,
  CONTENT_HUB_ITEMS,
  TRADE_HUB_ITEMS,
  AI_HUB_ITEMS,
  PERSONAL_HUB_ITEMS,
  HR_HUB_ITEMS,
  DEVELOPER_HUB_ITEMS,
  ADMIN_HUB_ITEMS,
];

/**
 * 域内功能按域分组(2026-11-16):域收敛后这些页面不在侧边栏平铺,但仍可被收藏
 * (侧栏渲染与 isHrefActive 都按 FLAT_NAV_ITEMS 全量解析)。自定义功能键面板
 * 需要一份「按域浏览」的候选源,否则收敛后用户再也无法把域内页面加进自定义栏。
 * labelKey 复用侧边栏各域入口同键,不新增词条。
 */
export const DOMAIN_HUB_GROUPS: { labelKey: string; items: NavItem[] }[] = [
  { labelKey: "hrGroup", items: HR_HUB_ITEMS },
  { labelKey: "aiGroupLabel", items: AI_HUB_ITEMS },
  { labelKey: "adminGroupLabel", items: ADMIN_HUB_ITEMS },
  { labelKey: "eduHubTitle", items: EDU_HUB_ITEMS },
  { labelKey: "contentHubTitle", items: CONTENT_HUB_ITEMS },
  { labelKey: "tradeHubTitle", items: TRADE_HUB_ITEMS },
  { labelKey: "user", items: PERSONAL_HUB_ITEMS },
  { labelKey: "developerTools", items: DEVELOPER_HUB_ITEMS },
];

/**
 * 「全部功能」补充收录的公开页面（2026-12-24 全站页面体检整改 · 第 1 批「目录归一」）。
 *
 * 立因：此前 `/all` 只读 NAV_GROUPS + DOMAIN_HUB_GROUPS，导致一批真实存在、用户能直接访问
 * 的功能页（插件、技能市场、MCP 商店、工作流、自动化、工具、短剧……）在「全部功能」里既搜不到
 * 也看不到 —— 同一站点两套口径（`/all` 只认侧栏清单，`/company/capabilities` 与 `/admin/site-map`
 * 认 UI_ROUTES 全量）。这里按主题补齐，只进 `/all` 与站内搜索，不改侧栏与域入口页。
 *
 * 单一真相源：名称取 `@ihui/shared/chat/page-names` 的 PAGE_NAMES（不另起名）；
 * labelKey 统一复用既有键 `allFeatures` 作占位（展示与搜索均读 dynamicLabel，不新增词条）；
 * 可见性仍走 `/all` 的 `useNavVisibilityFilter`（这里都是普通用户可访问的公开页，不标档位）。
 * 新增页面时一并在此登记；回归锁见 `sidebar/__tests__/all-extra-features.test.ts`
 * （断言每条都有展示名、不重复、且都存在于 UI_ROUTES）。
 */
export const ALL_EXTRA_FEATURE_GROUPS: {
  label: string;
  /** 直接展示的分组名（中文单语，不走 nav 词库；/all 渲染时优先于 t(label)） */
  labelText: string;
  items: NavItem[];
}[] = [
  {
    label: "allExtraCapability",
    labelText: "AI 能力与扩展",
    items: [
      // 2026-12-24 体检整改(G1):本组只留主入口市场(插件/技能/MCP 工具扩展);
      // 自建应用、预置技能库、连接器、扩展工作台、能力管理等附属能力移到下一组
      // 「应用与工具扩展」,保留全部页面与入口,避免十几个页面挤在同一市场分组里。
      {
        href: "/plugins",
        labelKey: "allFeatures",
        icon: Package,
        dynamicLabel: "插件",
      },
      {
        href: "/skills/market",
        labelKey: "allFeatures",
        icon: Sparkles,
        dynamicLabel: "技能市场",
      },
      {
        href: "/mcp-store",
        labelKey: "allFeatures",
        icon: Cable,
        dynamicLabel: "MCP 商店",
      },
      // 2026-12-24 页面体检 9.22：资源中心两个入口 9.18 已补到 /resources 列表与详情，
      // 但「全部功能」仍搜不到；推荐工具页公开可见，发布资源仅管理员可见（与资源列表同口径）。
      {
        href: "/resources/affiliates",
        labelKey: "allFeatures",
        icon: Package,
        dynamicLabel: "推荐 AI 工具",
      },
      {
        href: "/resources/edit",
        labelKey: "allFeatures",
        icon: Package,
        dynamicLabel: "发布资源",
        adminOnly: true,
      },
    ],
  },
  {
    label: "allExtraAppsTools",
    labelText: "应用与工具扩展",
    items: [
      {
        href: "/apps",
        labelKey: "allFeatures",
        icon: LayoutGrid,
        dynamicLabel: "我的应用",
      },
      {
        href: "/app-square",
        labelKey: "allFeatures",
        icon: LayoutGrid,
        dynamicLabel: "生成应用广场",
      },
      {
        href: "/ai-skills",
        labelKey: "allFeatures",
        icon: Sparkles,
        dynamicLabel: "AI 技能库",
      },
      {
        href: "/capability-market",
        labelKey: "allFeatures",
        icon: LayoutGrid,
        dynamicLabel: "能力管理",
      },
      {
        href: "/feature-center",
        labelKey: "allFeatures",
        icon: LayoutGrid,
        dynamicLabel: "功能中心",
      },
      // 2026-12-24 体检整改(9.60):功能中心三个集市页仅在根页页签内出现，补录全部功能与搜索。
      {
        href: "/feature-center/agents",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "Agent 集市",
      },
      {
        href: "/feature-center/apis",
        labelKey: "allFeatures",
        icon: Code,
        dynamicLabel: "API 集市",
      },
      {
        href: "/feature-center/sdks",
        labelKey: "allFeatures",
        icon: Package,
        dynamicLabel: "SDK 集市",
      },
      // 2026-12-24 体检整改(9.62):云端 IDE 只能从开发者页内进入，补录为独立入口。
      {
        href: "/developer/ide",
        labelKey: "allFeatures",
        icon: Code,
        dynamicLabel: "云端 IDE",
      },
      // 2026-12-24 体检整改(9.64):开发者门户仅在开发者侧栏可达，补录到应用与工具扩展。
      {
        href: "/developers",
        labelKey: "allFeatures",
        icon: BookOpen,
        dynamicLabel: "开发者门户",
      },
      {
        href: "/mcp-projects",
        labelKey: "allFeatures",
        icon: Cable,
        dynamicLabel: "扩展工作台",
      },
      {
        href: "/connectors",
        labelKey: "allFeatures",
        icon: Plug,
        dynamicLabel: "连接器",
      },
    ],
  },
  {
    label: "allExtraLearning",
    labelText: "学习与成长",
    items: [
      // 2026-12-24 体检整改(G5+G7):教育模块总览与 4 个学员个人页此前不在全部功能清单里,
      // 只能从学员中心或教育页内间接进入;补齐后 /all 可搜可点,页面与 URL 均保持原样。
      {
        href: "/edu",
        labelKey: "allFeatures",
        icon: GraduationCap,
        dynamicLabel: "教育",
      },
      // 2026-12-24 体检整改(9.63):考试报名页只在会员页与导航栏出现，补录到学习与成长。
      {
        href: "/member/exam/sign-up",
        labelKey: "allFeatures",
        icon: ClipboardList,
        dynamicLabel: "考试报名",
      },
      {
        href: "/student/certificates",
        labelKey: "allFeatures",
        icon: Award,
        dynamicLabel: "我的证书",
      },
      // 2026-12-24 体检整改(9.64):证书下载打印页只能从证书详情进入，补录到学习与成长。
      {
        href: "/certificate/download",
        labelKey: "allFeatures",
        icon: Award,
        dynamicLabel: "证书下载",
      },
      {
        href: "/student/papers",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "我的试卷",
      },
      {
        href: "/student/my-articles",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "我的文章",
      },
      {
        href: "/student/offline-records",
        labelKey: "allFeatures",
        icon: NotebookPen,
        dynamicLabel: "线下记录",
      },
    ],
  },
  {
    label: "allExtraAutomation",
    labelText: "自动化与智能体",
    items: [
      {
        href: "/workflows",
        labelKey: "allFeatures",
        icon: Workflow,
        dynamicLabel: "工作流",
      },
      {
        href: "/automations",
        labelKey: "allFeatures",
        icon: Workflow,
        dynamicLabel: "自动化",
      },
      {
        href: "/hooks",
        labelKey: "allFeatures",
        icon: Webhook,
        dynamicLabel: "钩子",
      },
      {
        href: "/agent-plan",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "智能体计划",
      },
      {
        href: "/agent-timeline",
        labelKey: "allFeatures",
        icon: Activity,
        dynamicLabel: "活动时间线",
      },
      {
        href: "/team-memory",
        labelKey: "allFeatures",
        icon: Brain,
        dynamicLabel: "团队记忆",
      },
      {
        href: "/super-agent",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "超级智能体",
      },
      // 2026-12-24 体检整改(9.55):子智能体派单与协作拓扑仅能从 /subagents 页内进入，全部功能搜不到。
      {
        href: "/subagents/dispatch",
        labelKey: "allFeatures",
        icon: Send,
        dynamicLabel: "新建子代理派单",
      },
      {
        href: "/subagents/topology",
        labelKey: "allFeatures",
        icon: Network,
        dynamicLabel: "协作拓扑",
      },
      // 2026-12-24 体检整改(9.58):OpenClaw 工作台、智能体创建/我的智能体、规格生成/模板
      // 都藏在各自上级页或落地页按钮里，全部功能与站内搜索搜不到，补齐公开入口。
      {
        href: "/openclaw",
        labelKey: "allFeatures",
        icon: Rocket,
        dynamicLabel: "OpenClaw 工作台",
      },
      {
        href: "/agents/create",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "创建智能体",
      },
      {
        href: "/agents/my",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "我的智能体",
      },
      {
        href: "/spec/generate",
        labelKey: "allFeatures",
        icon: FileCheck,
        dynamicLabel: "生成规格",
      },
      {
        href: "/spec/templates",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "规格模板",
      },
      // 2026-12-24 体检整改(9.59):上下文工具与新建记忆藏在 /context、/memory 页内，
      // 全部功能与站内搜索没有入口，补录为公开入口。
      {
        href: "/context/compression",
        labelKey: "allFeatures",
        icon: PieChart,
        dynamicLabel: "压缩统计",
      },
      {
        href: "/context/mentions",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "@ 提及检索",
      },
      {
        href: "/context/visualization",
        labelKey: "allFeatures",
        icon: BarChart3,
        dynamicLabel: "Token 可视化",
      },
      {
        href: "/memory/new",
        labelKey: "allFeatures",
        icon: NotebookPen,
        dynamicLabel: "新建记忆",
      },
      // 2026-12-24 体检整改(9.61):新建计划只能从执行计划页内按钮进入，补录到自动化与智能体。
      {
        href: "/plan/new",
        labelKey: "allFeatures",
        icon: ClipboardList,
        dynamicLabel: "新建计划",
      },
      // 2026-12-24 体检整改(9.62):运行时可视化中心与知识库管理只能在页内进入，补齐入口。
      {
        href: "/agent-runtime",
        labelKey: "allFeatures",
        icon: Cpu,
        dynamicLabel: "运行时可视化中心",
      },
      {
        href: "/knowledge-rag/manage",
        labelKey: "allFeatures",
        icon: Database,
        dynamicLabel: "知识库管理",
      },
      // 2026-12-24 体检整改(9.64):AI 总管与待确认审批屏此前只能从顶部快捷区进入，补录到自动化与智能体。
      {
        href: "/master",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "AI 总管",
      },
      {
        href: "/master/approvals",
        labelKey: "allFeatures",
        icon: ShieldCheck,
        dynamicLabel: "待你确认",
      },
    ],
  },
  {
    label: "allExtraCreation",
    labelText: "内容与创作",
    items: [
      {
        href: "/drama",
        labelKey: "allFeatures",
        icon: Clapperboard,
        dynamicLabel: "短剧",
      },
      {
        href: "/ai-generation",
        labelKey: "allFeatures",
        icon: Sparkles,
        dynamicLabel: "AI 生成",
      },
      {
        href: "/image-gen",
        labelKey: "allFeatures",
        icon: ImageIcon,
        dynamicLabel: "图像生成",
      },
      {
        href: "/tools",
        labelKey: "allFeatures",
        icon: Wrench,
        dynamicLabel: "工具",
      },
      {
        href: "/design",
        labelKey: "allFeatures",
        icon: PenTool,
        dynamicLabel: "设计",
      },
      {
        href: "/artifacts",
        labelKey: "allFeatures",
        icon: FolderOpen,
        dynamicLabel: "交付物",
      },
      // 2026-12-24 体检整改(9.48):发布中台根总览页此前只能从子页返回，全部功能搜不到。
      {
        href: "/publish",
        labelKey: "allFeatures",
        icon: Rocket,
        dynamicLabel: "多平台一键发布",
      },
      // 2026-12-24 体检整改(9.60):AI 资讯桌藏在 /news 页内，全部功能与站内搜索补录入口。
      {
        href: "/news/ai-news",
        labelKey: "allFeatures",
        icon: Newspaper,
        dynamicLabel: "AI 资讯",
      },
      // 2026-12-24 体检整改(9.64):热门文章榜只在资讯侧栏可达，补录到内容与创作。
      {
        href: "/news/articles/hot",
        labelKey: "allFeatures",
        icon: Newspaper,
        dynamicLabel: "热门文章",
      },
      // 2026-12-24 体检整改(9.66):文章发布页只在资讯侧栏与我的文章页可达，补录到内容与创作。
      {
        href: "/news/articles/edit",
        labelKey: "allFeatures",
        icon: FileEdit,
        dynamicLabel: "发布文章",
      },
      // 2026-12-24 体检整改(9.61):主播中心只能从直播页内进入，补录到内容与创作。
      {
        href: "/live/host",
        labelKey: "allFeatures",
        icon: PlayCircle,
        dynamicLabel: "主播中心",
      },
    ],
  },
  {
    label: "allExtraMore",
    labelText: "更多入口",
    items: [
      // 2026-12-24 体检整改(9.48):9.43 补的人事/会员模块总览页未登记进全部功能目录，补齐入口。
      {
        href: "/hr",
        labelKey: "allFeatures",
        icon: Building2,
        dynamicLabel: "人事部",
      },
      {
        href: "/member",
        labelKey: "allFeatures",
        icon: Landmark,
        dynamicLabel: "会员中心",
      },
      {
        href: "/chat",
        labelKey: "allFeatures",
        icon: MessageSquare,
        dynamicLabel: "AI 对话",
      },
      {
        href: "/chat/workbench",
        labelKey: "allFeatures",
        icon: MessageSquare,
        dynamicLabel: "全屏对话工作台",
      },
      // 2026-12-24 体检整改(9.55):会话收藏页仅能从对话历史页内进入，全部功能与搜索搜不到。
      {
        href: "/chat/favorites",
        labelKey: "allFeatures",
        icon: Star,
        dynamicLabel: "会话收藏",
      },
      {
        href: "/dashboard",
        labelKey: "allFeatures",
        icon: Gauge,
        dynamicLabel: "工作台",
      },
      {
        href: "/remote",
        labelKey: "allFeatures",
        icon: MonitorSmartphone,
        dynamicLabel: "远程控制",
      },
      {
        href: "/ranking",
        labelKey: "allFeatures",
        icon: TrendingUp,
        dynamicLabel: "排行榜",
      },
      {
        href: "/use-cases",
        labelKey: "allFeatures",
        icon: BookOpen,
        dynamicLabel: "场景",
      },
      {
        href: "/free-ai",
        labelKey: "allFeatures",
        icon: Gift,
        dynamicLabel: "免费 AI",
      },
      {
        href: "/compare",
        labelKey: "allFeatures",
        icon: BarChart3,
        dynamicLabel: "对比",
      },
      // 2026-12-24 体检整改(9.57):模型定价与联系我们此前只能从模型域侧栏或页脚进入，
      // 全部功能与站内搜索搜不到，补录为公开入口。
      {
        href: "/models/pricing",
        labelKey: "allFeatures",
        icon: CreditCard,
        dynamicLabel: "模型定价",
      },
      {
        href: "/contact",
        labelKey: "allFeatures",
        icon: Mail,
        dynamicLabel: "联系我们",
      },
      // 2026-12-24 体检整改(9.65):关于、常见问题、服务状态与营业执照此前只挂在页脚或商务弹层，补录为可搜索公开页。
      {
        href: "/about",
        labelKey: "allFeatures",
        icon: BookOpen,
        dynamicLabel: "关于智汇 AI",
      },
      {
        href: "/faq",
        labelKey: "allFeatures",
        icon: HelpCircle,
        dynamicLabel: "常见问题",
      },
      {
        href: "/status",
        labelKey: "allFeatures",
        icon: Globe,
        dynamicLabel: "服务状态",
      },
      {
        href: "/business-license",
        labelKey: "allFeatures",
        icon: ShieldCheck,
        dynamicLabel: "营业执照公示",
      },
      // 2026-12-24 体检整改(9.67):四份法务文档仅挂在页脚，站内搜索无法命中，补录为公开信息入口。
      {
        href: "/legal/terms",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "服务条款",
      },
      {
        href: "/legal/usage-policy",
        labelKey: "allFeatures",
        icon: ShieldCheck,
        dynamicLabel: "使用政策",
      },
      {
        href: "/legal/supported-regions",
        labelKey: "allFeatures",
        icon: Globe,
        dynamicLabel: "支持地区",
      },
      {
        href: "/legal/service-specific-terms",
        labelKey: "allFeatures",
        icon: BookOpen,
        dynamicLabel: "服务特定条款",
      },
      // 2026-12-24 体检整改(9.68):全公司能力库与企业咨询表单页此前只能从公司页/专业服务页进入，补录到更多入口。
      {
        href: "/company/capabilities",
        labelKey: "allFeatures",
        icon: Building2,
        dynamicLabel: "全公司能力库",
      },
      {
        href: "/enterprise/inquiry",
        labelKey: "allFeatures",
        icon: PhoneCall,
        dynamicLabel: "企业咨询",
      },
      // 2026-12-24 体检整改(9.59):客服中心与电子名片族页只能从页内入口进入，
      // 全部功能与站内搜索搜不到，补齐三个公开子页。
      {
        href: "/support",
        labelKey: "allFeatures",
        icon: PhoneCall,
        dynamicLabel: "客服中心",
      },
      {
        href: "/business-card",
        labelKey: "allFeatures",
        icon: CreditCard,
        dynamicLabel: "电子名片",
      },
      {
        href: "/business-card/favorites",
        labelKey: "allFeatures",
        icon: Star,
        dynamicLabel: "收藏的名片",
      },
      // 2026-12-24 体检整改(9.61):创建名片与企业服务只能从名片页/开发者页内进入，补齐入口。
      {
        href: "/business-card/edit",
        labelKey: "allFeatures",
        icon: FileEdit,
        dynamicLabel: "创建名片",
      },
      {
        href: "/developer/enterprise",
        labelKey: "allFeatures",
        icon: Building2,
        dynamicLabel: "企业服务",
      },
      // 2026-12-24 体检整改(9.62):渠道状态、使用说明手册与社区发布子页只能从页内进入，补齐入口。
      {
        href: "/channel-status",
        labelKey: "allFeatures",
        icon: Globe,
        dynamicLabel: "渠道状态",
      },
      {
        href: "/docs",
        labelKey: "allFeatures",
        icon: BookOpen,
        dynamicLabel: "使用说明手册",
      },
      {
        href: "/community/circles/create",
        labelKey: "allFeatures",
        icon: Users,
        dynamicLabel: "创建圈子",
      },
      {
        href: "/community/plaza/new",
        labelKey: "allFeatures",
        icon: Megaphone,
        dynamicLabel: "发布需求",
      },
      // 2026-12-24 体检整改(9.64):圈子发帖、发布问题与招募计划为独立功能页，此前仅能从列表页内按钮进入。
      {
        href: "/community/circles/post",
        labelKey: "allFeatures",
        icon: MessageSquare,
        dynamicLabel: "发帖",
      },
      {
        href: "/community/asks/edit",
        labelKey: "allFeatures",
        icon: HelpCircle,
        dynamicLabel: "发布问题",
      },
      {
        href: "/recruitment",
        labelKey: "allFeatures",
        icon: UserPlus,
        dynamicLabel: "招募计划",
      },
    ],
  },
  {
    label: "allExtraSettings",
    labelText: "设置与账户",
    items: [
      // 2026-12-24 体检整改(9.51):设置中心 18 个子页此前不在全部功能与站内搜索清单里,
      // 用户只能先进入 /settings 再逐页找；此处补录既有设置页并复用 settings 命名空间展示名，
      // 不新增路由与语言包键。/settings/billing 与 /settings/login-security 已在既有导航中，不重复登记。
      {
        href: "/settings/preferences",
        labelKey: "allFeatures",
        icon: Settings,
        dynamicLabel: "偏好设置",
      },
      {
        href: "/settings/notifications",
        labelKey: "allFeatures",
        icon: Bell,
        dynamicLabel: "通知设置",
      },
      {
        href: "/settings/devices",
        labelKey: "allFeatures",
        icon: Monitor,
        dynamicLabel: "设备管理",
      },
      {
        href: "/settings/connected-accounts",
        labelKey: "allFeatures",
        icon: Link2,
        dynamicLabel: "关联账户",
      },
      {
        href: "/settings/account-deletion",
        labelKey: "allFeatures",
        icon: UserX,
        dynamicLabel: "账号注销",
      },
      {
        href: "/settings/authorizations",
        labelKey: "allFeatures",
        icon: KeyRound,
        dynamicLabel: "会话管理",
      },
      {
        href: "/settings/security-log",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "安全日志",
      },
      {
        href: "/settings/privacy",
        labelKey: "allFeatures",
        icon: Shield,
        dynamicLabel: "隐私设置",
      },
      {
        href: "/settings/data-rights",
        labelKey: "allFeatures",
        icon: ShieldCheck,
        dynamicLabel: "数据权利",
      },
      {
        href: "/settings/agent-security",
        labelKey: "allFeatures",
        icon: ShieldCheck,
        dynamicLabel: "AI 安全防护",
      },
      {
        href: "/settings/llm",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "LLM 配置",
      },
      {
        href: "/settings/gateway",
        labelKey: "allFeatures",
        icon: Network,
        dynamicLabel: "AI 网关",
      },
      {
        href: "/settings/api-keys",
        labelKey: "allFeatures",
        icon: KeyRound,
        dynamicLabel: "API 密钥",
      },
      {
        href: "/settings/model-record",
        labelKey: "allFeatures",
        icon: Bot,
        dynamicLabel: "模型备案信息",
      },
      {
        href: "/settings/import",
        labelKey: "allFeatures",
        icon: PackagePlus,
        dynamicLabel: "CLI 导入",
      },
      {
        href: "/settings/icp-record",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "ICP备案信息",
      },
      {
        href: "/settings/data-export",
        labelKey: "allFeatures",
        icon: Download,
        dynamicLabel: "数据导出",
      },
      {
        href: "/user/qr-code",
        labelKey: "allFeatures",
        icon: UserCircle,
        dynamicLabel: "我的二维码",
      },
      // 2026-12-24 体检整改(9.62):工作区权限管理页只能在成员页内进入，补录到设置与账户。
      {
        href: "/workspace/permissions",
        labelKey: "allFeatures",
        icon: KeyRound,
        dynamicLabel: "工作区权限管理",
      },
      // 2026-12-24 体检整改(9.60):银行卡管理页仅在资产页内可达，补录为账户设置入口。
      {
        href: "/assets/bank-cards",
        labelKey: "allFeatures",
        icon: CreditCard,
        dynamicLabel: "银行卡",
      },
      {
        href: "/settings/tenant-apps",
        labelKey: "allFeatures",
        icon: Building2,
        dynamicLabel: "企业应用凭据",
        adminOnly: true,
      },
    ],
  },
  {
    label: "allExtraToolsCreation",
    labelText: "工具与创作",
    items: [
      // 2026-12-24 体检整改(9.52):PDF 工具与图像生成子页此前只能先进入工具/图像生成首页再点页签，
      // 在全部功能与站内搜索里搜不到；补录既有公开子页，名称取页面既有中文标题，不新增词条与路由。
      {
        href: "/tools/pdf/merge",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "PDF 合并",
      },
      {
        href: "/tools/pdf/split",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "PDF 拆分",
      },
      {
        href: "/tools/pdf/watermark",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "PDF 水印",
      },
      {
        href: "/tools/exchange-rates",
        labelKey: "allFeatures",
        icon: Wallet,
        dynamicLabel: "汇率参考与换算",
      },
      {
        href: "/image-gen/templates",
        labelKey: "allFeatures",
        icon: LayoutTemplate,
        dynamicLabel: "提示词模板",
      },
      {
        href: "/image-gen/gallery",
        labelKey: "allFeatures",
        icon: ImageIcon,
        dynamicLabel: "公开画廊",
      },
      {
        href: "/image-gen/history",
        labelKey: "allFeatures",
        icon: History,
        dynamicLabel: "生成历史",
      },
      {
        href: "/image-gen/favorites",
        labelKey: "allFeatures",
        icon: Star,
        dynamicLabel: "收藏的图片",
      },
    ],
  },
  {
    label: "allExtraMembershipDistribution",
    labelText: "会员与分销",
    items: [
      // 2026-12-24 体检整改(9.53):VIP 权益与分销子页仅在各自页内族条可见，
      // 全部功能与站内搜索搜不到；补录既有公开子页，不新增词条与路由。
      {
        href: "/vip/referral",
        labelKey: "allFeatures",
        icon: Gift,
        dynamicLabel: "推广中心",
      },
      {
        href: "/vip/enterprise",
        labelKey: "allFeatures",
        icon: Building2,
        dynamicLabel: "企业版方案",
      },
      {
        href: "/vip/license",
        labelKey: "allFeatures",
        icon: FileText,
        dynamicLabel: "授权与使用范围说明",
      },
      {
        href: "/vip/refund",
        labelKey: "allFeatures",
        icon: Receipt,
        dynamicLabel: "退款与发票说明",
      },
      // 2026-12-24 体检整改(9.67):VIP 详情与续费页只能从会员页内按钮进入，补录到会员与分销。
      {
        href: "/vip/details",
        labelKey: "allFeatures",
        icon: Crown,
        dynamicLabel: "VIP 详情",
      },
      {
        href: "/distribution/orders",
        labelKey: "allFeatures",
        icon: Receipt,
        dynamicLabel: "分销订单",
      },
      {
        href: "/distribution/commission",
        labelKey: "allFeatures",
        icon: Wallet,
        dynamicLabel: "佣金",
      },
      {
        href: "/distribution/referrer",
        labelKey: "allFeatures",
        icon: Users,
        dynamicLabel: "推荐人",
      },
      {
        href: "/distribution/team",
        labelKey: "allFeatures",
        icon: Users,
        dynamicLabel: "分销团队",
      },
      {
        href: "/distribution/company",
        labelKey: "allFeatures",
        icon: Landmark,
        dynamicLabel: "公司主体",
      },
      // 2026-12-24 体检整改(9.59):技能收益页仅在技能市场页内皮可见，补录入全部功能。
      {
        href: "/skills/market/earnings",
        labelKey: "allFeatures",
        icon: Receipt,
        dynamicLabel: "技能收益",
      },
    ],
  },
  {
    label: "allExtraPublish",
    labelText: "发布中台",
    items: [
      // 2026-12-24 体检整改(9.54):发布中台 8 个子页只在 /publish 页签条内可见，
      // 全部功能与站内搜索搜不到；补录既有公开子页，展示名取 publish.tabs 中文现值，
      // 已在既有导航中的 /publish/history、/publish/wechat、/publish/koubo 不重复登记。
      {
        href: "/publish/accounts",
        labelKey: "allFeatures",
        icon: Users,
        dynamicLabel: "账号管理",
      },
      {
        href: "/publish/account-pool",
        labelKey: "allFeatures",
        icon: KeyRound,
        dynamicLabel: "账号池",
      },
      {
        href: "/publish/new",
        labelKey: "allFeatures",
        icon: Plus,
        dynamicLabel: "新建任务",
      },
      {
        href: "/publish/ai-draft",
        labelKey: "allFeatures",
        icon: Sparkles,
        dynamicLabel: "AI 一句话出稿",
      },
      {
        href: "/publish/calendar",
        labelKey: "allFeatures",
        icon: Calendar,
        dynamicLabel: "发布日历",
      },
      {
        href: "/publish/analytics",
        labelKey: "allFeatures",
        icon: BarChart3,
        dynamicLabel: "数据分析",
      },
      {
        href: "/publish/workspace",
        labelKey: "allFeatures",
        icon: LayoutTemplate,
        dynamicLabel: "作品库",
      },
      {
        href: "/publish/monitor",
        labelKey: "allFeatures",
        icon: Activity,
        dynamicLabel: "发布监测",
      },
    ],
  },
];

export function flattenNavItems(items: NavItem[]): NavItem[] {
  return items.flatMap((item) => [
    item,
    ...(item.children ? flattenNavItems(item.children) : []),
  ]);
}

/** 主侧边栏分组项 + 五个域入口页消费的条目(见 DOMAIN_HUB_ITEM_GROUPS 头注的三个消费者) */
const ALL_NAV_SOURCE_ITEMS: NavItem[] = (() => {
  const seen = new Set<string>();
  const out: NavItem[] = [];
  for (const item of flattenNavItems([
    ...NAV_GROUPS.flatMap((g) => g.items),
    ...DOMAIN_HUB_ITEM_GROUPS.flat(),
  ])) {
    if (seen.has(item.href)) continue;
    seen.add(item.href);
    out.push(item);
  }
  return out;
})();

export const ALL_NAV_HREFS = ALL_NAV_SOURCE_ITEMS.map((i) => i.href);

/**
 * href → 所属简洁模式档位(含父项继承档位)。
 * 供页内二级族导航等非侧栏导航复用同一份档位判据:简洁模式藏起来的入口,
 * 不能又从同族页面的标签条里冒出来(单一真相源,勿手写第二份)。
 */
const NAV_TIER_BY_HREF = (() => {
  const map = new Map<string, NavAdvancedTier>();
  const walk = (items: NavItem[], inherited?: NavAdvancedTier) => {
    for (const item of items) {
      const tier = item.advancedOnly ?? inherited;
      const key = item.href.split("?")[0] ?? item.href;
      if (tier && !map.has(key)) map.set(key, tier);
      if (item.children) walk(item.children, tier);
    }
  };
  walk([
    ...NAV_GROUPS.flatMap((g) => g.items),
    ...DOMAIN_HUB_ITEM_GROUPS.flat(),
  ]);
  return map;
})();

/** 取某页面地址的简洁模式档位;无档位或不在导航清单里返回 undefined */
export function getNavVisibilityTier(
  href: string,
): NavAdvancedTier | undefined {
  return NAV_TIER_BY_HREF.get(href.split("?")[0] ?? href);
}

/** 扁平化全部导航项(含域清单),供 TagsView 等复用 path -> labelKey 映射 */
export const FLAT_NAV_ITEMS = ALL_NAV_SOURCE_ITEMS;

/**
 * 域入口 → 该域清单全部 href(含 children)。
 *
 * 域收敛(2026-10-19/10-23/11-16)后侧边栏只剩各域首页入口,但页面与 URL 一个不改;
 * 若只按 href 前缀判定,进入旧页面(/edu/attendance、/models/chats、/admin/users…)
 * 时侧栏没有任何入口高亮 —— 与 2026-11-16 用户反馈的「管理选中态丢失」同型。
 * 别名表由各域清单自动派生(单一真相源):清单增删时高亮随之变化,不手写第二份。
 */
const DOMAIN_ENTRY_ITEM_HREFS: Record<string, string[]> = Object.fromEntries(
  (
    [
      ["/learn", EDU_HUB_ITEMS],
      ["/community/plaza", CONTENT_HUB_ITEMS],
      ["/assets", TRADE_HUB_ITEMS],
      ["/models", AI_HUB_ITEMS],
      ["/user/profile", PERSONAL_HUB_ITEMS],
      ["/hr/my-attendance", HR_HUB_ITEMS],
      ["/developer", DEVELOPER_HUB_ITEMS],
      ["/admin", ADMIN_HUB_ITEMS],
    ] as const
  ).map(
    ([entry, items]) =>
      [entry, flattenNavItems(items).map((item) => item.href)] as const,
  ),
);

/**
 * 纯函数判断给定 href 是否与当前 pathname 匹配为活跃路由。
 * 与 useCallback 相比:1) 不创建新函数引用,不破坏 React.memo;2) 纯函数,相同输入永远相同输出。
 * 逻辑:pathname 以 href 开头,且没有其他 nav item 的 href 更精确地匹配当前 pathname。
 */
export function isHrefActive(href: string, pathname: string): boolean {
  // 根路径必须精确匹配(2026-11-11 用户反馈「没在首页,首页却常驻高亮」):
  // '/' 是任意 pathname 的前缀,而「更精确 href」只在 ALL_NAV_HREFS 里找 ——
  // 未登记进导航表的真实路由(/plugins、/chat/:id、/login 等)一个都命中不了,
  // 于是首页被判为命中且无更精确项,导致只要不在 nav 表内路由上就高亮首页。
  if (href === "/") return pathname === "/";
  // 域入口别名(2026-11-16 深度审计):命中该域清单任一 href(含子项)即保持入口高亮。
  // 两个域登记同一页面时(如 HR 的 /admin/hr-*)两者同时高亮,与「用户从哪个域找
  // 都算入口在位」的既有约定一致(见 HR_HUB_ITEMS 头注)。
  const domainItemHrefs = DOMAIN_ENTRY_ITEM_HREFS[href];
  if (domainItemHrefs) {
    if (pathname === href || pathname.startsWith(`${href}/`)) return true;
    return domainItemHrefs.some(
      (h) => pathname === h || pathname.startsWith(`${h}/`),
    );
  }
  if (!pathname.startsWith(href)) return false;
  return !ALL_NAV_HREFS.some(
    (h) => h !== href && h.startsWith(href) && pathname.startsWith(h),
  );
}

/** 侧边栏语言切换菜单数据(8 端语言)。SidebarUserRow 用户菜单"语言"子菜单使用。 */
export const LANGUAGES: { code: Language; name: string; badge: string }[] =
  UI_LOCALES.map((code) => ({
    code,
    name: LOCALE_NATIVE_NAMES[code],
    badge: LOCALE_BADGES[code],
  }));
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
