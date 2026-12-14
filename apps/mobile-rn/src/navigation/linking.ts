// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { LinkingOptions } from '@react-navigation/native'
import type { RootStackParamList } from './RootNavigator'
import { LINKING_SCREENS } from './linking.screens.generated'

/**
 * react-navigation linking 配置。
 * URL 路径 → screen 映射,支持 deep link。
 * 只配置关键路由,其他路由走 navigation.navigate 不受影响。
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    'ihui://',
    'https://aizhs.top',
    // 2026-12-04 QA: Expo web 本地开发时浏览器地址是 localhost，不在生产前缀里；
    // 补两条 loopback 前缀，十旅程截图运行可直接按 URL 深链，不改变生产/原生匹配。
    'http://localhost:8081',
    'http://127.0.0.1:8081',
  ],
  config: {
    screens: {
      // 首页容器(Main 是 Bottom Tabs,嵌套 5 个 *Main 子路由;登录跳转 navigate('Main',{screen:'HomeMain'})
      // 会写入 /HomeMain 路径,必须显式列出否则 react-navigation 认不出嵌套路由,渲染空白)
      Main: {
        screens: {
          AiMain: 'ai',
          HomeMain: '',
          CompanyMain: 'company',
          NewsMain: 'news',
          ProfileMain: 'profile',
        },
      },
      // 2026-12-09:广场降为社区内二级页，但 /plaza 深链与页面全保留。
      Plaza: 'plaza',
      Course: 'course',
      Live: 'live',
      // 共享组件 Demo(对齐 web 端 /shared-demo 路由,跨端 deep link 一致)
      SharedDemo: 'shared-demo',
      // 2026-11-26 三端互通补齐:以下路径与 web 端逐字一致,避免 RN 只能从 App 内部
      // 进页、外部深链/分享链接落到首页。全部指向本端已有 RootStack 屏,不新增页面。
      // 广场/动态已于 2026-11-27 收口为 MainTabs 的 PlazaMain/NewsMain,不再有根级副本。
      Addresses: 'member/addresses',
      Invoices: 'invoices',
      Purchase: 'purchase',
      DataRights: 'settings/data-rights',
      DeepResearch: 'deep-research',
      MyPapers: 'student/papers',
      Subagents: 'subagents',
      ModelsPrompts: 'models/prompts',
      // 2026-11-27 第二批:高频账户/资产/设置/协作路由。路径逐字取 Web `app/(main)` 目录,
      // 只映射已有 RootStack 屏;参数段名与屏的 param 字段同名,避免 linking 传参丢字段。
      Order: 'orders',
      Wallet: 'wallet',
      Settings: 'settings',
      Favorite: 'favorites',
      MessageCenter: 'messages',
      Vip: 'vip',
      Points: 'points',
      PointsMall: 'points/mall',
      CheckIn: 'checkin',
      TaskCenter: 'points/tasks',
      ProfileEdit: 'user/profile',
      NotificationSettings: 'settings/notifications',
      Devices: 'settings/devices',
      ApiKeys: 'settings/api-keys',
      Help: 'help',
      Feedback: 'feedback',
      About: 'about',
      Invitations: 'invitations',
      Letters: 'letters',
      Teams: 'teams',
      TeamWorkspace: 'teams/:teamId',
      WorkflowList: 'workflows',
      WorkflowDetail: 'workflows/:id',
      Artifacts: 'artifacts',
      Plan: 'plan',
      PlanDetail: 'plan/:id',
      Spec: 'spec',
      Student: 'student',
      UserPublic: 'user/:userId',
      // 2026-11-27 第三批:交易/凭证/榜单/分销四条高频深链。
      Coupon: 'member/coupons',
      Certificate: 'certificate',
      Ranking: 'ranking',
      Distribution: 'distribution',
      // 2026-11-27 第四批:静态功能页/工作台/开发者页,路径逐字取 Web `app/(main)` 同名路由。
      // 只收无参屏(参数形状已按 RootStackParamList 逐条核对),避免深链把缺参的屏打开成空页。
      ChatTemplates: 'chat/templates',
      Groups: 'groups',
      McpStore: 'mcp-store',
      AgentRuntime: 'agent-runtime',
      KnowledgeRag: 'knowledge-rag',
      Patrol: 'patrol',
      RepoWiki: 'repo-wiki',
      Resources: 'resources',
      SelfHealing: 'self-healing',
      TeamKnowledge: 'team-knowledge',
      TeamMemory: 'team-memory',
      VoiceStt: 'tools/voice-stt',
      Workspace: 'workspace',
      ArticleHot: 'articles/hot',
      LlmSettings: 'settings/llm',
      ModelPlaza: 'models',
      Usage: 'models/usage',
      ConversationImport: 'settings/import',
      AiCareer: 'ai-career',
      KnowledgePlanet: 'knowledge-planet',
      Support: 'support',
      Tags: 'tags',
      TokenValue: 'token-value',
      Tools: 'tools',
      SearchHistory: 'search/history',
      ChatWorkbench: 'chat/workbench',
      BusinessCard: 'business-card',
      SecurityAudit: 'security-audit',
      MemberDashboard: 'member/dashboard',
      MemberSettings: 'member/settings',
      // 2026-12-14：远程控制页补深链（路径与 web 端 /remote 一致），
      // 让「被接管这台手机」的入口能从外部/QA 一步直达，不用连点五层。
      Remote: 'remote',
      DeveloperConversations: 'developer/conversations',
      DeveloperLimits: 'developer/limits',
      DeveloperNotifications: 'developer/notifications',
      DeveloperSettings: 'developer/settings',
      // 2026-11-27 第五批:详情/编辑类动态路由。参数段名逐条取自 RootStackParamList,
      // 只收屏声明里真实存在的必填参数;静态段(articles/hot、live/host 等)由上一批占位,
      // react-navigation 的路径匹配按具体度优先,不会被 :id 抢走。
      CourseHomework: 'learn/:id/homework',
      ArticleDetail: 'articles/:id',
      AskEdit: 'asks/edit/:id',
      CircleDetail: 'circles/:id',
      LiveDetail: 'live/:id',
      NewsArticle: 'news/:id',
      NewsCategory: 'news/category/:id',
      OrderDetail: 'orders/:id',
      RefundDetail: 'refund/:id',
      TagDetail: 'tags/:slug',
      WorkflowInstanceDetail: 'workflows/instances/:id',
      AiWorkspaceProject: 'workspace/:id',
      AgentEdit: 'agents/edit/:id',
      AiWorldDetail: 'ai-world/:id',
      AiWorldEdit: 'ai-world/edit/:id',
      CertDetail: 'certificate/:id',
      FeedbackDetail: 'feedback/:id',
      KnowledgeEntryReading: 'knowledge-base/:id',
      LecturerProfile: 'lecturers/:id',
      EduGradeTrend: 'edu/edu-management/grades/trend/:studentId',
      AgreementByType: 'agreement/:type',
      EduChildSchedule: 'edu/parent/children/:childId/courses',
      EduChildAttendance: 'edu/parent/children/:childId/attendance',
      EduChildGrades: 'edu/parent/children/:childId/grades',
      EduChildMeals: 'edu/parent/children/:childId/meals',
      EduChildStudyPlans: 'edu/parent/children/:childId/study-plans',
      // 个人号池:路径与 web 端 /account-pool 逐字一致(三端同一组用户态端点,URL 也对齐)
      AccountPool: 'account-pool',
      // 登录/注册
      Login: 'login',
      Register: 'register',
      // P1(2026-09-04):社区链路(镜像 miniapp pages/topic/*、pages/circle/index;
      // web 端对应 /topics、/topics/[id])。TopicDetail 参数名与 route.params.id 一致。
      TopicList: 'topic/list',
      TopicDetail: 'topic/:id',
      // 2026-11-27 第六批:Web /community 智汇AI 社区首页;RN 薄壳消费共享屏 CommunityHomeScreen。
      Community: 'community',
      // 隔离渲染两屏的 deep link 入口
      ExamIntro: 'exam/:id',
      ShareLanding: 'h5/share/:code',
      // I-04(2026-11-27):契约内 239 个 RN 承载屏 + 60 条 alias 由脚本生成,
      // 放在手写段之后覆盖同名项,保证手写路径永远不丢参数段;生成器门禁见
      // scripts/generate-rn-linking.mjs --check + gate 330。
      ...LINKING_SCREENS,
      // 生成器把 SecuritySettings 写成 'settings'，与手写的 Settings: 'settings' 撞同一 pattern，
      // React Navigation 会报 "Found conflicting screens" 并影响 getPathFromState。登录安全页
      // 归手写的 /settings/login-security，生成值在此覆盖。
      SecuritySettings: 'settings/login-security',
      // 契约行 /plaza 的 RN 目标是 CircleIndexScreen，生成器因此产出 CircleIndex: 'plaza'，
      // 与根级 Plaza: 'plaza' 重复，React Navigation 会判定整份 linking 冲突并白屏。
      // /plaza 归社区内二级页 Plaza；CircleIndex 保持手写的 /circle，并把 /circles 并成 alias。
      CircleIndex: { path: 'circle', alias: ['circles'] },
      // 2026-12-15:生成器把 CheckinAssistant 写成 'checkin'，与手写的 CheckIn: 'checkin'
      // 撞同一 pattern（linking-patterns-unique 判红）。签到主语义归 CheckIn，
      // 签到助手让位为 /checkin-assistant。
      CheckinAssistant: 'checkin-assistant',
    },
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
