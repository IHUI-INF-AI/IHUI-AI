// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export { AboutScreen } from './features/about/AboutScreen'
export {
  ReferralCenterScreen,
  type ReferralCenterData,
  type ReferralCenterScreenProps,
  type ReferralCommissionItem,
  type ReferralSummaryView,
} from './features/referral-center/ReferralCenterScreen'
// AI 总管共享屏(2026-12-04):RN 与小程序同一个屏,数据由各宿主注入
export { MasterScreen } from './features/master/MasterScreen'
export { MasterTasksScreen } from './features/master/MasterTasksScreen'
export type { MasterTasksScreenProps } from './features/master/MasterTasksScreen'
// 任务列表的状态组预筛（2026-12-12）：右栏数字卡点进来只看那一组
export type { MasterTaskStatusGroup } from './features/master/use-master-tasks-model'
// 待你确认共享屏(2026-12-09):删除审批的逐字输名闸,RN 与小程序同一份
export { MasterApprovalsScreen } from './features/master/MasterApprovalsScreen'
export type {
  MasterApprovalSummary,
  MasterApprovalsScreenProps,
} from './features/master/MasterApprovalsScreen'
export { useMasterPulse } from './features/master/use-master-pulse'
export type { MasterPulseSource } from './features/master/use-master-pulse'
// 会话产物共享屏(2026-12-09):总管派活产出的文件,RN 与小程序同一个屏
export { MasterArtifactsScreen } from './features/master/MasterArtifactsScreen'
export type { MasterArtifactsScreenProps } from './features/master/MasterArtifactsScreen'
// 全员体检共享屏(2026-12-16):Web 驾驶舱体检结论的移动端原生承载
export { MasterHealthScreen } from './features/master/MasterHealthScreen'
export type { MasterHealthScreenProps } from './features/master/MasterHealthScreen'
// 一人公司 · 运营三屏(2026-12-17):经营账本 / 扩编 / 变现路径,与 Web 驾驶舱共用 @ihui/shared/master 判据
export { MasterLedgerScreen } from './features/master/MasterLedgerScreen'
export type { MasterLedgerScreenProps } from './features/master/MasterLedgerScreen'
export { MasterExpandScreen } from './features/master/MasterExpandScreen'
export type { MasterExpandScreenProps } from './features/master/MasterExpandScreen'
export { MasterMonetizeScreen } from './features/master/MasterMonetizeScreen'
export type { MasterMonetizeScreenProps } from './features/master/MasterMonetizeScreen'
export { useMasterLedger as useMasterLedgerRemote } from './features/master/use-master-ledger'
export type { UseMasterLedgerResult } from './features/master/use-master-ledger'
// 定时任务共享屏(2026-12-16):总管提醒/到点派活的移动端原生管理屏
export { MasterScheduleScreen } from './features/master/MasterScheduleScreen'
export type {
  MasterScheduleDraft,
  MasterScheduleItem,
  MasterScheduleKind,
  MasterSchedulePayload,
  MasterScheduleScreenProps,
  MasterScheduleTriggerKind,
} from './features/master/MasterScheduleScreen'
export {
  buildSchedulePayload,
  describeScheduleError,
  scheduleDraftOf,
  scheduleTriggerText,
  sortScheduleItems,
} from './features/master/master-schedule-meta'
export {
  parseMasterHealthPayload,
  sortMasterHealthRows,
  formatHealthRate,
} from './features/master/master-health-meta'
export type {
  MasterHealthCounts,
  MasterHealthPayload,
  MasterHealthRow,
  MasterHealthVerdict,
} from './features/master/master-health-meta'
// 组织视图与单只履历共享屏(2026-12-16):统一清单折成「体系→角色」,点开看最近运行
export { MasterOrgScreen } from './features/master/MasterOrgScreen'
export type { MasterOrgScreenProps } from './features/master/MasterOrgScreen'
export { buildMasterOrg, parseDefinitionRuns } from './features/master/master-org-meta'
export type {
  MasterDefinitionRun,
  MasterOrgRoleGroup,
  MasterOrgSourceGroup,
  MasterOrgTree,
} from './features/master/master-org-meta'
// 智能体协作团队: Web/RN 共用同一屏与同一状态层(2026-12-17 上收)
export { AgentTeamsScreen } from './features/agent-teams/AgentTeamsScreen'
export type {
  AgentTeamsCandidate,
  AgentTeamsDirection,
  AgentTeamsEntryRow,
  AgentTeamsMemberRow,
  AgentTeamsScreenProps,
  AgentTeamsTeamRow,
} from './features/agent-teams/AgentTeamsScreen'
export { useAgentTeams } from './features/agent-teams/use-agent-teams'
export type {
  AgentTeamsAgentOption,
  AgentTeamsApi,
  AgentTeamsScreenDataProps,
} from './features/agent-teams/use-agent-teams'
export { useMasterArtifacts, toMasterArtifactView } from './features/master/use-master-artifacts'
export type {
  MasterArtifactApiPayload,
  MasterArtifactView,
  RawMasterArtifactRow,
  UseMasterArtifactsOptions,
  UseMasterArtifactsResult,
} from './features/master/use-master-artifacts'
export type {
  MasterAgentSummary,
  MasterChatMessage,
  MasterComposerSlotState,
  MasterSessionSummary,
  SharedMasterScreenProps,
} from './features/master/MasterScreen'
// 会话状态层与屏体同源导出:RN 走包根,小程序走 deep path(免把整棵 app 图拉进主包)。
export { useMasterChat } from './features/master/use-master-chat'
// 智能体清单状态层(2026-12-06):总管抽屉的取数与删除,RN/小程序共用同一份。
export { useMasterAgents } from './features/master/use-master-agents'
export { useMasterReports } from './features/master/use-master-reports'
export type {
  MasterReportsState,
  UseMasterReportsOptions,
} from './features/master/use-master-reports'
export type {
  UseMasterAgentsOptions,
  UseMasterAgentsResult,
  MasterAgentDraft,
  MasterAgentDraftSnapshot,
} from './features/master/use-master-agents'
export type {
  MasterChatStorage,
  MasterRequest,
  MasterStreamRequest,
  MasterStreamStarter,
  UseMasterChatOptions,
  UseMasterChatResult,
} from './features/master/use-master-chat'
// SSE 帧解析是纯函数:两端 adapter 只负责搬字节,切帧逻辑三端共用这一份。
export { createSseParser } from './features/master/sse-parse'
export type { SseChunkConsumer, SseEvent } from './features/master/sse-parse'
export { StatusScreen } from './features/status/StatusScreen'
export type {
  StatusScreenProps,
  StatusScreenData,
  StatusOverview,
  StatusModelRow,
  StatusIncident,
  StatusServiceStatus,
  StatusSeverity,
} from './features/status/StatusScreen'
export { ProfileScreen } from './features/profile/ProfileScreen'
export {
  SettingsScreen,
  SettingsLanguageSection,
  SettingsThemeSection,
} from './features/settings/SettingsScreen'
export type {
  SettingsLanguageOption,
  SettingsLanguageSectionProps,
  SettingsThemeOption,
  SettingsThemeSectionProps,
} from './features/settings/SettingsScreen'
export { MemberSettingsScreen } from './features/member-settings/MemberSettingsScreen'
export type {
  MemberPrefs,
  MemberSettingsScreenProps,
} from './features/member-settings/MemberSettingsScreen'
export { MemberDashboardScreen } from './features/member-dashboard/MemberDashboardScreen'
export type {
  MemberCardKey,
  MemberDashboardScreenProps,
  MemberOrderRow,
} from './features/member-dashboard/MemberDashboardScreen'
export { MyAgentsScreen } from './features/my-agents/MyAgentsScreen'
export type { MyAgentRow, MyAgentsScreenProps } from './features/my-agents/MyAgentsScreen'
export { FeedbackScreen } from './features/feedback/FeedbackScreen'
export { FeedbackHistoryScreen } from './features/feedback/FeedbackHistoryScreen'
export { FeedbackDetailScreen } from './features/feedback-detail/FeedbackDetailScreen'
export { NotificationListScreen } from './features/notification/NotificationListScreen'
export { HistoryScreen } from './features/history/HistoryScreen'
export { CertificateScreen } from './features/certificate/CertificateScreen'
export { MessageCenterScreen } from './features/message-center/MessageCenterScreen'
/** 2026-11-27 三端统一:站内消息全文抽屉,RN 与小程序共用同一份(Taro 侧直渲本组件) */
export { NoticeDetailSheet } from './features/message-center/NoticeDetailSheet'
/** 2026-11-06 门 6 还账:会话历史共享屏此前只走深路径,barrel 补出口供 RN 薄壳直取 */
export { ConversationHistoryScreen } from './features/chat/ConversationHistoryScreen'
export type { ConversationHistoryGroup } from './features/chat/ConversationHistoryScreen'
export { PersonalHubScreen } from './features/personal-hub/PersonalHubScreen'
export type { PersonalHubScreenProps } from './features/personal-hub/PersonalHubScreen'
export { OrderScreen } from './features/order/OrderScreen'
export { CreditsHeatmapCard } from './features/billing/CreditsHeatmapCard'
export type { CreditsHeatmapCardProps } from './features/billing/CreditsHeatmapCard'
export { StudyPlanScreen } from './features/study-plan/StudyPlanScreen'
export { WalletScreen } from './features/wallet/WalletScreen'
export type { WalletOverview } from './features/wallet/WalletScreen'
export { CourseCatalogScreen } from './features/course-catalog/CourseCatalogScreen'
export { PointHistoryScreen } from './features/point-history/PointHistoryScreen'
export { NoteListScreen } from './features/note-list/NoteListScreen'
export { NoteDetailScreen } from './features/note-detail/NoteDetailScreen'
export { ArticleListScreen } from './features/article-list/ArticleListScreen'
export { CircleIndexScreen } from './features/circle-index/CircleIndexScreen'
export type {
  CircleListItem,
  CircleListScreenProps,
} from './features/circle-index/CircleIndexScreen'
export { AnnouncementScreen } from './features/announcement/AnnouncementScreen'
export { LivePlaybackListScreen } from './features/live-playback/LivePlaybackListScreen'
export { RefundHistoryScreen } from './features/refund-history/RefundHistoryScreen'
export { CourseQAListScreen } from './features/course-qa-list/CourseQAListScreen'
export { ArticleDetailScreen } from './features/article-detail/ArticleDetailScreen'
export { PrivacyScreen } from './features/privacy/PrivacyScreen'
export { AgreementScreen } from './features/agreement/AgreementScreen'
export { PointRuleScreen } from './features/point-rule/PointRuleScreen'
export { VipLevelScreen } from './features/vip-level/VipLevelScreen'
export { RefundDetailScreen } from './features/refund-detail/RefundDetailScreen'
export { OrderDetailScreen } from './features/order-detail/OrderDetailScreen'
export { CertDetailScreen } from './features/cert-detail/CertDetailScreen'
export { PostDetailScreen } from './features/post-detail/PostDetailScreen'
export { CartScreen, type CartItemView, type CartScreenProps } from './features/cart/CartScreen'
export {
  UserFansScreen,
  type UserFansRowView,
  type UserFansScreenProps,
} from './features/user-fans/UserFansScreen'
export {
  UserPublicScreen,
  type UserPublicView,
  type UserPublicStats,
  type UserPublicScreenProps,
} from './features/user-public/UserPublicScreen'
export {
  LlmSettingsScreen,
  type LlmProviderRowView,
  type ByokProviderOption,
  type ByokVerifyState,
  type LlmSettingsScreenProps,
} from './features/llm-settings/LlmSettingsScreen'
export {
  EduShopScreen,
  type EduShopCourseView,
  type EduShopOrderView,
  type EduShopScreenProps,
} from './features/edu-shop/EduShopScreen'
export {
  ConsoleTableScreen,
  type ConsoleColumn,
  type ConsoleRowView,
  type ConsoleBadgeTone,
  type ConsoleTableScreenProps,
} from './features/console-table/ConsoleTableScreen'
export {
  SwitchPrefsScreen,
  type SwitchPrefItem,
  type SwitchPrefsScreenProps,
} from './features/switch-prefs/SwitchPrefsScreen'
export {
  TopicDetailScreen,
  type TopicDetailPostView,
  type TopicDetailView,
  type TopicDetailScreenProps,
} from './features/topic-detail/TopicDetailScreen'
export { AnnouncementDetailScreen } from './features/announcement-detail/AnnouncementDetailScreen'
export { LegalDocScreen } from './features/legal-doc/LegalDocScreen'
export { HelpScreen } from './features/help/HelpScreen'
export { AgentDetailScreen } from './features/agent-detail/AgentDetailScreen'
export { AskDetailScreen } from './features/ask-detail/AskDetailScreen'
export { AskListScreen } from './features/ask-list/AskListScreen'
export { CertListScreen } from './features/cert-list/CertListScreen'
export { CertVerifyScreen } from './features/cert-verify/CertVerifyScreen'
export { WithdrawScreen } from './features/withdraw/WithdrawScreen'
export { VipCompareScreen } from './features/vip-compare/VipCompareScreen'
export { ShareScreen } from './features/share/ShareScreen'
export { SearchScreen } from './features/search/SearchScreen'
export { SearchHistoryScreen } from './features/community/SearchHistoryScreen'
export { OrderLogScreen } from './features/order-log/OrderLogScreen'
export { OrderTrackScreen } from './features/order-track/OrderTrackScreen'
export { CourseChapterScreen } from './features/course-chapter/CourseChapterScreen'
export { StudyProgressScreen } from './features/study-progress/StudyProgressScreen'
export { AskCreateScreen } from './features/ask-create/AskCreateScreen'
export { NoteCreateScreen } from './features/note-create/NoteCreateScreen'
export { QuickNotesScreen } from './features/notes/QuickNotesScreen'
export { CertApplyScreen } from './features/cert-apply/CertApplyScreen'
export { SettingsAccountScreen } from './features/settings-account/SettingsAccountScreen'
export { LiveListScreen } from './features/live-list/LiveListScreen'
export { CouponScreen } from './features/coupon/CouponScreen'
export { RankingScreen } from './features/ranking/RankingScreen'
export { ExamScreen } from './features/exam/ExamScreen'
export { VipScreen } from './features/vip/VipScreen'
export { LoginScreen } from './features/login/LoginScreen'
export { SignUpScreen } from './features/sign-up/SignUpScreen'
export { CloudRunsScreen } from './features/cloud-runs/CloudRunsScreen'
export type { CloudRunItem, CloudRunsScreenProps } from './features/cloud-runs/CloudRunsScreen'
export { RegisterScreen } from './features/register/RegisterScreen'
export { AvatarEditor, ProfileEditScreen } from './features/profile-edit/ProfileEditScreen'
export { ChangePhoneScreen } from './features/change-phone/ChangePhoneScreen'
/** 批次 14(P3-3.3):Agent 市场/Agent 评价/直播/活动/收藏/签到 */
export { AgentMarketScreen } from './features/agent-market/AgentMarketScreen'
export { AgentReviewListScreen } from './features/agent-review-list/AgentReviewListScreen'
export { LiveScreen } from './features/live/LiveScreen'
export { ActivityScreen } from './features/activity/ActivityScreen'
export { CheckInScreen } from './features/check-in/CheckInScreen'
/** 批次 15:消息/记录/关系类(私聊/群聊/系统/详情/积分/学习/收益/邀请/关注/收藏) */
export { MessageDirectScreen } from './features/message-direct/MessageDirectScreen'
export { MessageGroupScreen } from './features/message-group/MessageGroupScreen'
export { MessageSystemScreen } from './features/message-system/MessageSystemScreen'
export { MessageDetailScreen } from './features/message-detail/MessageDetailScreen'
export { PointsRecordScreen } from './features/points-record/PointsRecordScreen'
export { StudyRecordScreen } from './features/study-record/StudyRecordScreen'
export { IncomeScreen } from './features/income/IncomeScreen'
export { InviteScreen } from './features/invite/InviteScreen'
export { FollowScreen } from './features/follow/FollowScreen'
export { FavoriteScreen } from './features/favorite/FavoriteScreen'
/** 批次 18(2026-07-29):模型/AIGC 屏(模型广场/模型编辑/AIGC 作品列表) */
export { ModelPlazaScreen } from './features/model-plaza/ModelPlazaScreen'
export { ModelEditScreen } from './features/model-edit/ModelEditScreen'
export { AigcListScreen } from './features/aigc-list/AigcListScreen'
/** 批次 20(2026-07-29):AI/聊天屏(助手管理/AI 群组/AIGC 封面/AIGC 发布,4 屏迁移自 mobile-rn) */
export { AiGroupScreen } from './features/ai-group/AiGroupScreen'
export { AigcCoverScreen } from './features/aigc-cover/AigcCoverScreen'
export { AigcPublishScreen } from './features/aigc-publish/AigcPublishScreen'
/** 批次 22(2026-07-29):AI 相关屏(Agent 列表/AI 助手/AI 职业规划/AI 多模态,4 屏迁移自 mobile-rn) */
export { AgentScreen } from './features/agent-screen/AgentScreen'
/** 智汇AI 社区首页(小程序 pages/community ↔ web /community 的共享屏,2026-11-27) */
export { CommunityHomeScreen } from './features/community-home/CommunityHomeScreen'
export type {
  CommunityHomeAgent,
  CommunityHomeBanner,
  CommunityHomeCategory,
  CommunityHomeLabels,
  CommunityHomeScreenProps,
} from './features/community-home/CommunityHomeScreen'
export { AiAssistantScreen } from './features/ai-assistant/AiAssistantScreen'
/** AI 接力三件套(2026-12-06,O45):按钮 / 诊断卡 / 可执行计划卡,契约单一真相源 = @ihui/types/ai-assist */
export {
  AiAssistButton,
  AiDiagnosisCard,
  AiPlanCard,
  normalizeAssistLocale,
  useAiDiagnosis,
} from './features/ai-assist'
export type {
  AiAssistButtonProps,
  AiAssistButtonState,
  AiDiagnosisCardLabels,
  AiDiagnosisCardProps,
  AiDiagnosisCardState,
  AiDiagnoseFetcher,
  AiDiagnoseRequest,
  AiDiagnosisState,
  AiPlanCardLabels,
  AiPlanCardProps,
} from './features/ai-assist'
export { AiCareerScreen } from './features/ai-career/AiCareerScreen'
export { AI_CAREER_QUESTIONS, AI_CAREER_REQUIRED_FIELDS } from './features/ai-career/questions'
export { AIMultimodalScreen } from './features/ai-multimodal/AIMultimodalScreen'
/**
 * 跨端补屏批(2026-10-28):web→RN 功能缺口 10 条 + 小程序镜像待造的共享屏。
 * 每一屏都是「web 已上线、RN 零承载」的那一类(台账见 scripts/data/web-rn-parity* 与
 * check-web-rn-parity.mjs 的 gapRows);RN 宿主只取数/导航,渲染全在共享屏(AGENTS §3)。
 */
export { AiWorkspaceProjectScreen } from './features/ai-workspace/AiWorkspaceProjectScreen'
export { buildWorkspaceUploadRetryPlan } from './features/ai-workspace/upload-retry-plan'
export type {
  WorkspaceUploadRetryDeps,
  WorkspaceUploadRetryLabels,
} from './features/ai-workspace/upload-retry-plan'
export type {
  AiWorkspaceConvertResult,
  AiWorkspaceFile,
  AiWorkspaceMember,
  AiWorkspaceProject,
  AiWorkspaceProjectScreenProps,
  AiWorkspaceTask,
} from './features/ai-workspace/AiWorkspaceProjectScreen'
export { CourseHomeworkScreen } from './features/learn-homework/CourseHomeworkScreen'
export type {
  CourseHomeworkItem,
  CourseHomeworkScreenProps,
} from './features/learn-homework/CourseHomeworkScreen'
export { EduGradeTrendScreen } from './features/edu-grade-trend/EduGradeTrendScreen'
export { EduLeaveScreen } from './features/edu/EduLeaveScreen'
export type { EduLeaveItem, EduLeaveScreenProps } from './features/edu/EduLeaveScreen'
export type {
  EduGradeTrendEntry,
  EduGradeTrendScreenProps,
  EduGradeWeaknessItem,
} from './features/edu-grade-trend/EduGradeTrendScreen'
export { EduTeacherStudyPlanScreen } from './features/edu-teacher-study-plan/EduTeacherStudyPlanScreen'
export type {
  EduTeacherClass,
  EduTeacherPlanForm,
  EduTeacherPlanItem,
  EduTeacherStudyPlan,
  EduTeacherStudyPlanScreenProps,
  EduTeacherTerm,
} from './features/edu-teacher-study-plan/EduTeacherStudyPlanScreen'
export { KnowledgeEntryReadingScreen } from './features/knowledge-base/KnowledgeEntryReadingScreen'
export type {
  KnowledgeEntryArticle,
  KnowledgeEntryNavItem,
  KnowledgeEntryReadingScreenProps,
  KnowledgeEntryTocItem,
} from './features/knowledge-base/KnowledgeEntryReadingScreen'
export { KnowledgeBaseListScreen } from './features/knowledge-base/KnowledgeBaseListScreen'
export type {
  KnowledgeBaseCategoryItem,
  KnowledgeBaseListItem,
  KnowledgeBaseListScreenProps,
} from './features/knowledge-base/KnowledgeBaseListScreen'
export { LiveLecturerListScreen } from './features/lecturer/LecturerListScreen'
export type {
  LiveLecturerListItem,
  LiveLecturerListScreenProps,
} from './features/lecturer/LecturerListScreen'
export { LecturerProfileScreen } from './features/lecturer/LecturerProfileScreen'
export type {
  LecturerProfileScreenProps,
  LiveLecturerChannelItem,
} from './features/lecturer/LecturerProfileScreen'
export { NewsArticleScreen } from './features/news/NewsArticleScreen'
export type { NewsArticleItem, NewsArticleScreenProps } from './features/news/NewsArticleScreen'
export { NewsCategoryScreen } from './features/news/NewsCategoryScreen'
export type {
  NewsCategoryArticle,
  NewsCategoryScreenProps,
} from './features/news/NewsCategoryScreen'
export { SkillMarketDetailScreen } from './features/skills-market/SkillMarketDetailScreen'
export type {
  SkillMarketDetailScreenProps,
  SkillMarketEntryView,
} from './features/skills-market/SkillMarketDetailScreen'
export { SkillMarketListScreen } from './features/skills-market/SkillMarketListScreen'
export type { SkillMarketListScreenProps } from './features/skills-market/SkillMarketListScreen'
export { SkillMarketPurchasesScreen } from './features/skills-market/SkillMarketPurchasesScreen'
export type {
  SkillMarketPurchasesScreenProps,
  SkillMyPurchaseView,
} from './features/skills-market/SkillMarketPurchasesScreen'
/** 批次 16(2026-07-29):考试历史/考试结果/模型收益/Token 价值 */
export { ExamHistoryScreen } from './features/exam-history/ExamHistoryScreen'
export { ExamResultScreen } from './features/exam-result/ExamResultScreen'
export { ModelIncomeScreen } from './features/model-income/ModelIncomeScreen'
export { TokenValueScreen } from './features/token-value/TokenValueScreen'
/** 批次 17(2026-07-29):直播详情/主播端/预告/回放(单条直播深 4 屏) */
export { LiveDetailScreen } from './features/live-detail/LiveDetailScreen'
export { LiveHostScreen } from './features/live-host/LiveHostScreen'
export { LivePreviewScreen } from './features/live-preview/LivePreviewScreen'
export { LivePlaybackScreen } from './features/live-playback-screen/LivePlaybackScreen'
/** 批次 16(2026-07-29):简单详情/表单/展示类(活动详情/Agent评价详情/银行卡/名片/课程报名/通知设置/发帖/二维码/实名认证/安全设置) */
export { ActivityDetailScreen } from './features/activity-detail/ActivityDetailScreen'
export { AgentReviewDetailScreen } from './features/agent-review-detail/AgentReviewDetailScreen'
export { BankCardScreen } from './features/bank-card/BankCardScreen'
export { BusinessCardScreen } from './features/business-card/BusinessCardScreen'
export { BusinessCardManageScreen } from './features/business-card/BusinessCardManageScreen'
export type {
  BusinessCardManageItem,
  BusinessCardManageScreenProps,
} from './features/business-card/BusinessCardManageScreen'
export { CourseEnrollScreen } from './features/course-enroll/CourseEnrollScreen'
export { NotificationSettingsScreen } from './features/notification-settings/NotificationSettingsScreen'
export { PostCreateScreen } from './features/post-create/PostCreateScreen'
export { QrCodeScreen } from './features/qr-code/QrCodeScreen'
export { RealNameAuthScreen } from './features/real-name-auth/RealNameAuthScreen'
export { SecuritySettingsScreen } from './features/security-settings/SecuritySettingsScreen'
/** 批次 17(2026-07-29):混合类屏(API 设置/创客名片/课程附件/课程问答/课程资源/客服/讲师详情/笔记/订阅/任务中心,10 屏迁移自 mobile-rn) */
export { ApiSettingsScreen } from './features/api-settings/ApiSettingsScreen'
export { CarteScreen } from './features/carte/CarteScreen'
export { CourseAnnexScreen } from './features/course-annex/CourseAnnexScreen'
export { CourseQAAskScreen } from './features/course-qa-ask/CourseQAAskScreen'
export { CourseResourceScreen } from './features/course-resource/CourseResourceScreen'
export { CustomerServiceScreen } from './features/customer-service/CustomerServiceScreen'
export { LecturerDetailScreen } from './features/lecturer-detail/LecturerDetailScreen'
export { NoteScreen } from './features/note/NoteScreen'
export { SubscriptionsScreen } from './features/subscriptions/SubscriptionsScreen'
export { TaskCenterScreen } from './features/task-center/TaskCenterScreen'
/** D28 多端同步(2026-09-21):外部会话导入共享屏(对应 web 端 /settings/import 的会话导入 Tab) */
export { ConversationImportScreen } from './features/conversation-import/ConversationImportScreen'
export type {
  ConversationImportScreenProps,
  ConversationImportSourceOption,
  ConversationImportTFunction,
  ConversationImportHistoryRow,
  ConversationImportHistoryStatus,
  ImportPreviewRow,
  ImportParseResult,
  ImportCommitResult,
  PickedImportFile,
  CommittedImportConversation,
} from './features/conversation-import/ConversationImportScreen'
/**
 * D28 补齐层(2026-10-03):导入会话「用场景分析」弹层。
 *
 * 导出它是因为**动态 import 的那一次仍需解析真实路径**(Metro/RN 的
 * `import('@ihui/rn-app')` 拿不到具名导出),故端内从本 barrel 取组件;
 * 弹层内部的场景目录则走 `@ihui/shared/import-analysis/scenarios` 动态加载,
 * 不经本 barrel —— 根 barrel 一旦挂上 492KB 投影,RN 每个 bundle 都得背着它。
 */
export { ImportAnalysisSheet } from './features/conversation-import/ImportAnalysisSheet'
export type {
  ImportAnalysisSheetProps,
  ImportAnalysisTFunction,
} from './features/conversation-import/ImportAnalysisSheet'
/** 批次 23(2026-07-29):Agent 系深屏(统计/设置/创建/聊天)+ 课程系深屏(列表/详情/筛选/评论) */
export { AgentStatScreen } from './features/agent-stat/AgentStatScreen'
export { AgentSettingScreen } from './features/agent-setting/AgentSettingScreen'
export { AgentCreateScreen } from './features/agent-create/AgentCreateScreen'
export { AgentEditScreen } from './features/agent-edit/AgentEditScreen'
export { AgentChatScreen } from './features/agent-chat/AgentChatScreen'
export { CourseTabScreen } from './features/course-tab/CourseTabScreen'
export type { CourseTabScreenProps } from './features/course-tab/CourseTabScreen'
export { CourseFilterScreen } from './features/course-filter/CourseFilterScreen'
export { CourseDetailScreen } from './features/course-detail/CourseDetailScreen'
export { CourseCommentScreen } from './features/course-comment/CourseCommentScreen'
/** 批次 24(2026-07-29):Circle 系(圈子)4 屏 — 成员/详情/创建/聊天 */
export { CircleChatScreen } from './features/circle-chat/CircleChatScreen'
export { CircleCreateScreen } from './features/circle-create/CircleCreateScreen'
export { CircleDetailScreen } from './features/circle-detail/CircleDetailScreen'
export { CircleMemberScreen } from './features/circle-member/CircleMemberScreen'
/** 批次 26-28(2026-07-29):分销/考试/财务/首页/实名/推广/招募/推荐/团队/视频/权益(12 屏迁移自 mobile-rn) */
export { DistributionScreen } from './features/distribution/DistributionScreen'
export { ExamQuestionScreen } from './features/exam-question/ExamQuestionScreen'
export { HomeScreen } from './features/home/HomeScreen'
export { IdentityVerifyScreen } from './features/identity-verify/IdentityVerifyScreen'
export { PromoteScreen } from './features/promote/PromoteScreen'
export { PromotionScreen } from './features/promotion/PromotionScreen'
export { RecruitmentScreen } from './features/recruitment/RecruitmentScreen'
export { ReferrerScreen } from './features/referrer/ReferrerScreen'
export { TeamScreen } from './features/team/TeamScreen'
export { VideoPlayerScreen } from './features/video-player/VideoPlayerScreen'
export { VipBenefitScreen } from './features/vip-benefit/VipBenefitScreen'
/** 批次 25 剩余(2026-07-29):直播聊天/消息聊天/订单退款/支付 + VIP 操盘手 */
export { LiveChatScreen } from './features/live-chat/LiveChatScreen'
export { MessageChatScreen } from './features/message-chat/MessageChatScreen'
export { OrderRefundScreen } from './features/order-refund/OrderRefundScreen'
export { PaymentScreen } from './features/payment/PaymentScreen'
/** 2026-11-13 屏级共享:人事考勤屏(RN 端 HrAttendanceScreen 的 UI 下沉)。
 *  业务日口径留在 wrapper(上海日由 attendanceBizDay 送),共享层不自己取日 —— 否则三端同时错一天。 */
export { HrAttendanceScreen } from './features/hr-attendance/HrAttendanceScreen'
export {
  AccountPoolScreen,
  ACCOUNT_POOL_PROVIDERS,
} from './features/account-pool/AccountPoolScreen'
export { DomainHubScreen } from './features/domain-hub/DomainHubScreen'
/** G-921(2026-10-21)屏级共享第二批:连接器管理屏(RN 端 ConnectorsScreen 的 UI 下沉)。
 *  `canSyncConnector` 是"未配置不允许同步"的共享判据,随屏一起导出 —— 两端共用一枚,不各写一份。 */
export { ConnectorsScreen, canSyncConnector } from './features/connectors/ConnectorsScreen'
/** G-921(2026-10-21)屏级共享第三批:MCP 商店屏(RN 端 McpStoreScreen 的 UI 下沉)。
 *  `mcpInstallBlockedKey` 是"审核被拒不许安装"的共享判据(返回文案键,两端说同一句话)。 */
export { McpStoreScreen, mcpInstallBlockedKey } from './features/mcp-store/McpStoreScreen'
/** 2026-09-14:IM 聊天室(迁移自 mobile-rn AssistantScreen,历史 Uniapp pagesA/assistant) */
export { ChatRoomScreen, detectChatRoomMediaType } from './features/chat-room/ChatRoomScreen'
/** 2026-10-03 恢复:D137 判「ChatScreen 零消费方」已过时 —— apps/mobile-rn/src/screens/ChatScreen.tsx
 * 是壳消费方(透传本文件 features/chat/ChatScreen 的 SharedChatScreen),导出缺席使其解析为
 * error-any,连锁 TS2724 + TS7006 共 4 错(CI 实测 run 37105480849);文件本身从未删除,
 * 恢复 value 导出即根治。类型契约 ChatScreen* 仍自 ./types 导出。 */
export { ChatScreen } from './features/chat/ChatScreen'
export { ChatHeader, ChatCollapsibleCard, ChatCompactionBanner } from './features/chat/ChatHeader'
export type {
  ChatHeaderProps,
  ChatHeaderNavItem,
  ChatCollapsibleCardProps,
  ChatCompactionBannerProps,
} from './features/chat/ChatHeader'
export { ChatMessageList, ChatMessageBubble } from './features/chat/ChatMessageList'
export type { ChatMessageListProps, ChatMessageBubbleProps } from './features/chat/ChatMessageList'
/** G-403/G-225(2026-10-25):上下文占用归因面板单独导出 —— RN 主聊天屏自绘导航栏并传
 * `showModelBar={false}`,走不到 ChatScreen 内部那一处渲染位,缓存两维因此在 RN 无入口。
 * 导出的是**同一个组件**(不是第三份实现):web 用 ring、小程序用归因条、RN 用这块面板,
 * 三者共用 computeContextAttribution 与同一套三态口径(数字含 0=真回报,null=没采到)。 */
export { ContextUsagePanel } from './features/chat/ContextUsagePanel'
/** 批次 35(2026-08-15):账号注销/充值/分类详情/课程星球/开发者入口/分销订单/知识星球/学习中心/更多课程/需求广场(10 屏迁移自 mobile-rn) */
export { AccountCancelScreen } from './features/account-cancel/AccountCancelScreen'
export { AppTopupScreen } from './features/app-topup/AppTopupScreen'
export { CategoryDetailScreen } from './features/category-detail/CategoryDetailScreen'
export { CoursePlanetScreen } from './features/course-planet/CoursePlanetScreen'
export type { CoursePlanetMenuEntry } from './features/course-planet/CoursePlanetScreen'
export { DevEnterCoverScreen } from './features/dev-enter-cover/DevEnterCoverScreen'
export { DistributionOrderListScreen } from './features/distribution-order-list/DistributionOrderListScreen'
export { KnowledgePlanetScreen } from './features/knowledge-planet/KnowledgePlanetScreen'
export { LearnScreen } from './features/learn/LearnScreen'
// SAG2 词法多跳检索移动工作台(2026-11-13 立,web↔RN↔miniapp 三端共享屏)
export { Sag2Screen } from './features/sag2/Sag2Screen'
export { MoreCourseScreen } from './features/more-course/MoreCourseScreen'
export type {
  MoreCoursePlanetItem,
  MoreCoursePlanetSection,
} from './features/more-course/MoreCourseScreen'
export { PlazaScreen } from './features/plaza/PlazaScreen'
export type { PlazaScreenProps } from './features/plaza/PlazaScreen'
export type { ArticleItem } from './types'
export { SetNeedScreen } from './features/set-need/SetNeedScreen'
export { StudyPublishScreen } from './features/study-publish/StudyPublishScreen'
export type { StudyPublishScreenProps } from './features/study-publish/StudyPublishScreen'
export type { StudyCategory } from './features/study-publish/StudyPublishScreen'
export type { StageOption } from './features/study-publish/StudyPublishScreen'
/** 批次 3(2026-11-05):充值比例档位给 RN 端显式传参消费(共享屏条件渲染纯段同源) */
export { TOPUP_TIERS } from './features/app-topup/view-model'

/** 批次 38(2026-08-15):StudyIndex 学习视频 */
export { StudyIndexScreen } from './features/study-index/StudyIndexScreen'
export type { StudyIndexScreenProps } from './features/study-index/StudyIndexScreen'
export type { StudyTrackCategory } from './features/study-index/StudyIndexScreen'
export type { StudyVideoItem } from './features/study-index/StudyIndexScreen'
export type { StudyModelPreview } from './features/study-index/StudyIndexScreen'

/** 批次 39(2026-08-15):卡片与AI 助手基础组件 */

export { VipCard, UserInfoCard, BusinessCard, AgentCard, CourseCard } from './features/cards'
export type {
  VipCardProps,
  UserInfoCardProps,
  BusinessCardProps,
  AgentCardProps,
  CourseCardProps,
} from './features/cards'

/** 跨端共享小组件。两条死载体已先后摘除,依据与判据同形(全仓零具名消费者):
 *  · SectionHeader —— 2026-09-30 摘除,小程序端渲染腿在 apps/miniapp-taro/src/components/adapters/SectionHeader.taro.tsx,
 *    而 RN 侧区段头部至今**没有单一源**(9+ 屏各自自绘,见 packages/shared/src/ui/section-header-spec.ts)。
 *  · Selecter —— 2026-10-15 摘除(连同 packages/app 侧文件);小程序端腿是 adapters/Selecter.taro.tsx,
 *    RN 端用 apps/mobile-rn/src/components/ModelConfigDialog.tsx 自绘的 ModelSelecterDialog,本包那份无人取。
 *  历史同批:ColorfulLoader / PayButton 两条出口于 2026-09-26 摘除。 */
export { SearchInput } from './components'
export type { SearchInputProps } from './components'

/**
 * 带聚焦描边的输入框 —— RN/共享屏的唯一实现(§4"描边不得取墨档"的唯一例外位是聚焦态)。
 * 新增输入框不得在端内再手写一份 `useState(focused)`:那会让"两端取同一档"这件事退回散文约束。
 */
export { TextField, LabeledField } from './components'
export type { TextFieldProps, LabeledFieldProps } from './components'
export { FieldError } from './components'
export type { FieldErrorProps } from './components'

export { PasswordField } from './components'
export type { PasswordFieldProps } from './components'

/**
 * 容器级(WRAP)聚焦描边 —— 描边画在整行/整井容器上(搜索框、输入行)时的唯一状态与取值出口。
 * `TextField` 只覆盖描边在裸输入框身上的情形;容器级若各写一份 `useState(focused)` 再各挑一次
 * 墨档色值,「三端取同一档」就退回散文约束(票 G-42 ② 记的正是这一型)。
 */
export { useWrapFocus, wrapFocusBorder, wrapFocusInk } from './hooks/use-wrap-focus'
export type { WrapFocus, WrapFocusOptions } from './hooks/use-wrap-focus'
/** 文字按系统字号同比放大字号与行盒(配套 allowFontScaling={false} 用;机制与倍率唯一口都只这一份) */
export { scaleText } from './hooks/scaled-text'

/**
 * 回屏 / 回前台即重取 —— 共享层唯一实现(票 L30756),平台原语由 adapter 注入(§3 禁平台分支进共享层)。
 * RN 档 adapter 在 `apps/mobile-rn/src/hooks/screen-reappear-adapter.ts`;无原语平台用
 * `NOOP_SCREEN_REAPPEAR_ADAPTER`(行为与"只有挂载取数"一致,绝不伪造事件)。
 */
export { useScreenReappear, NOOP_SCREEN_REAPPEAR_ADAPTER } from './hooks/use-screen-reappear'
export type { ScreenReappearAdapter } from './hooks/use-screen-reappear'

/** 区块头「更多」入口:RN 端唯一实现,箭头走 lucide 矢量(勿在端内再用 `›` 字符自拼) */
export { MoreLink } from './components'
export type { MoreLinkProps } from './components'
/** 系统字号缩放唯一取数口:端内写了死 lineHeight 又要字号真的能放大,只能经它(上限 1.4 的来由见 MoreLink) */
export { useFontMultiplier } from './components'

export { BackChevron } from './components'
export type { BackChevronProps } from './components'
export { PageFrame } from './components'
export type { PageFrameProps } from './components'
export { PageShell } from './components'
export type { PageShellProps } from './components'
export { HEADER_HEIGHT_PX, HEADER_INSET_PX, PageHeader, HeaderSurface } from './components'
export type { PageHeaderProps, HeaderSurfaceProps } from './components'
/** 现成的边缘渐变遮罩(bottom-fade-spec 24px 停点),与左侧侧边栏同一份 */
export { EdgeFadeMask } from './components'
export type { EdgeFadeMaskProps } from './components'
/** 顶栏(PageFrame / NavChrome)与底栏(TabBar)四周遮罩:实底托住栏体 + EdgeFadeMask 24px 边缘渐隐 */
export { BarHaloMask } from './components'
export type { BarHaloMaskProps } from './components'
/** 底栏透明区真背景模糊取样件(2026-12-19):自绘页包一层正文,把 ref 交给底栏 */
export { BarHaloBlurTarget, BarHaloBlurLayer } from './components'
export type {
  BarHaloBlurLayerProps,
  BarHaloBlurTargetProps,
  BarHaloBlurTargetRef,
} from './components'

/** 滚动方向浮动按钮(返回顶部 / 跳到最新):RN 端唯一实现,几何与外观取自 @ihui/shared/ui 单一源 */
export { ScrollJumpButton } from './components'
export type { ScrollJumpButtonProps } from './components'

/** PayButton/TabBar 的共享层 DOM 副本已于 2026-12-13 连出口摘除(零消费者 + 端内各有现役实现 +
 * PayButton 的 web 版 lucide-react 曾致 Metro 打包报错)。不要再从本 barrel 出口第二份 DOM 形态的支付/导航组件;
 * 端内现役:apps/mobile-rn/src/components/{TabBar,PayButton}.tsx。
 */

/** 统一分类菜单(唯一组件 CategoryMenu、唯一呈现:收起触发按钮 + 锚定换行面板),两端共用;文案与图标一律由调用方 items 传入 */
export { CategoryMenu } from './components'
export type { CategoryMenuProps, CategoryItem } from './components'

/** 分段页签(全仓唯一「页面级切换」控件,与分类菜单分工:菜单管筛选、本组件管切换),两端共用 */
export { SegmentedTabs, computeTabDensity } from './components'
export type { SegmentedTabItem, SegmentedTabsProps } from './components'

export { tokens, lightTokens, darkTokens, getTokens } from './theme/tokens'
export type { AppTokens, AppThemeMode, AppThemeTokens } from './theme/tokens'
export {
  AppColorSchemeContext,
  AppColorSchemeProvider,
  useAppColorScheme,
} from './theme/color-scheme'

export type {
  TFunction,
  SharedUser,
  SharedUserStatistics,
  SharedMenuItem,
  SharedMenuSection,
  SharedLocaleOption,
  SharedThemeOption,
  SharedAppInfo,
  SharedNotificationToggles,
  AboutScreenProps,
  ProfileScreenProps,
  SettingsScreenProps,
  FeedbackScreenProps,
  FeedbackType,
  FeedbackSubmitPayload,
  FeedbackStatus,
  FeedbackHistoryItem,
  FeedbackHistoryScreenProps,
  FeedbackDetailItem,
  FeedbackDetailScreenProps,
  BookmarkTargetType,
  BookmarkItem,
  NotificationType,
  NotificationListItem,
  NotificationListScreenProps,
  NotificationRowStatus,
  HistoryTargetType,
  HistoryItem,
  HistoryScreenProps,
  CertificateStatus,
  CertificateItem,
  CertificateScreenProps,
  MessageTab,
  MessageCenterItem,
  MessageConversationItem,
  MessageCenterScreenProps,
  AppOrderStatus,
  OrderTab,
  OrderItem,
  OrderScreenProps,
  PlanStatus,
  StudyPlanItem,
  StudyPlanScreenProps,
  WalletBalance,
  WalletRecordType,
  WalletRecordItem,
  WalletFlowItem,
  WalletFlowsState,
  WalletScreenProps,
  CourseCatalogItem,
  CourseCatalogScreenProps,
  PointHistoryItem,
  PointHistoryScreenProps,
  NoteListItem,
  NoteListScreenProps,
  NoteDetailItem,
  NoteDetailScreenProps,
  ArticleListItem,
  ArticleListScreenProps,
  AnnouncementItem,
  AnnouncementScreenProps,
  LivePlaybackItem,
  LivePlaybackListScreenProps,
  AppRefundStatus,
  RefundHistoryItem,
  RefundHistoryScreenProps,
  CourseQAListItem,
  CourseQAListScreenProps,
  HelpDetailItem,
  HelpDetailScreenProps,
  ArticleDetailItem,
  ArticleDetailScreenProps,
  PrivacyScreenProps,
  AgreementScreenProps,
  PointRuleItem,
  PointRuleScreenProps,
  VipLevelItem,
  VipLevelScreenProps,
  RefundDetailItem,
  RefundDetailScreenProps,
  OrderDetailItem,
  OrderDetailScreenProps,
  CertDetailItem,
  CertDetailScreenProps,
  PostDetailItem,
  PostDetailScreenProps,
  AnnouncementDetailItem,
  AnnouncementDetailScreenProps,
  LegalDocSection,
  LegalDocScreenProps,
  HelpListItem,
  HelpScreenProps,
  SearchScreenItem,
  SearchScreenProps,
  /** 批次 9(2026-07-29):Agent/问答/证书/提现/VIP 对比/分享 */
  AgentDetailItem,
  AgentDetailScreenProps,
  AskAnswerItem,
  AskDetailItem,
  AskDetailScreenProps,
  AskListItem,
  AskListScreenProps,
  CertListItem,
  CertListScreenProps,
  CertVerifyResult,
  CertVerifyScreenProps,
  WithdrawScreenProps,
  VipCompareRow,
  VipCompareScreenProps,
  ShareResultItem,
  ShareScreenProps,
  /** 批次 10 */
  OrderLogItem,
  OrderLogScreenProps,
  OrderTrackItem,
  OrderTrackScreenProps,
  CourseChapterItem,
  CourseChapterScreenProps,
  StudyProgressCourse,
  StudyProgressData,
  StudyProgressScreenProps,
  /** 批次 11 */
  AskCreateScreenProps,
  NoteCreateScreenProps,
  CertApplyScreenProps,
  SettingsAccountItem,
  SettingsAccountScreenProps,
  /** 批次 12 */
  LiveStatus,
  LiveListTab,
  LiveListItem,
  LiveListScreenProps,
  CouponStatus,
  CouponItem,
  CouponScreenProps,
  FollowingItem,
  FollowingScreenProps,
  RankingRange,
  RankingItem,
  RankingScreenProps,
  ExamStatus,
  ExamItem,
  ExamScreenProps,
  VipLevelItem2,
  VipMembershipInfo,
  VipScreenProps,
  /** 批次 13 */
  LoginScreenProps,
  RegisterScreenProps,
  Gender,
  AvatarEditorProps,
  ProfileEditScreenProps,
  NationOption,
  ChangePhoneScreenProps,
  /** 批次 14(P3-3.3):Agent 市场/Agent 评价/活动/收藏/签到/直播 */
  AgentMarketItem,
  AgentMarketScreenProps,
  AgentReviewListItem,
  AgentReviewListScreenProps,
  ActivityStatus,
  ActivityItem,
  ActivityScreenProps,
  FavoritesItem,
  FavoritesScreenProps,
  CheckInDay,
  CheckInInfo,
  CheckInScreenProps,
  LiveScreenItem,
  LiveScreenProps,
  /** 批次 15(2026-07-29):消息/记录类(私聊/群聊/系统) */
  MessageDirectItem,
  MessageDirectScreenProps,
  MessageGroupItem,
  MessageGroupScreenProps,
  MessageSystemItem,
  MessageSystemScreenProps,
  /** 批次 16(2026-07-29):考试历史/考试结果/模型收益/Token 价值 */
  ExamHistoryItem,
  ExamHistoryScreenProps,
  ExamResultWrongQuestion,
  ExamResultReviewItem,
  ExamResultItem,
  ExamResultScreenProps,
  ModelIncomeTab,
  ModelIncomeItem,
  ModelIncomeSummary,
  ModelIncomeScreenProps,
  TokenRecordType,
  TokenValueBalance,
  TokenValueRecord,
  TokenValuePackage,
  TokenValueScreenProps,
  /** 批次 17(2026-07-29):直播详情/主播端/预告/回放(单条直播深 4 屏) */
  LiveDetailChatStatus,
  LiveDetailChatMessage,
  LiveDetailItem,
  LiveDetailScreenProps,
  LiveHostStatus,
  LiveHostStreamData,
  LiveHostProduct,
  LiveHostScreenProps,
  LivePreviewItem,
  LivePreviewScreenProps,
  LivePlaybackScreenItem,
  LivePlaybackScreenProps,
  /** 批次 18(2026-07-29):模型/AIGC 屏(模型广场/模型编辑/AIGC 作品列表) */
  ModelPlazaModelType,
  ModelPlazaTypeFilter,
  ModelPlazaProvider,
  ModelPlazaItem,
  ModelPlazaScreenProps,
  ModelEditSaleType,
  ModelEditPayCycle,
  ModelEditAudience,
  ModelEditOption,
  ModelEditValueOption,
  ModelEditCycleOption,
  ModelEditAudienceOption,
  ModelEditBaseInfo,
  ModelEditFieldValues,
  ModelEditScreenProps,
  AigcFileType,
  AigcCategory,
  AigcListItem,
  AigcCategoryOption,
  AigcListScreenProps,
  /** 批次 20(2026-07-29):AI/聊天屏(助手管理/AI 群组/AIGC 封面/AIGC 发布,4 屏迁移自 mobile-rn) */
  AssistantStatus,
  AssistantTab,
  AssistantSubTab,
  AssistantItem,
  AssistantScreenProps,
  AiGroupTab,
  AiGroupMember,
  AiGroupItem,
  AiGroupScreenProps,
  AigcCoverFilter,
  AigcCoverOption,
  AigcCoverScreenProps,
  AigcPublishWorkType,
  AigcPublishFile,
  AigcPublishScreenProps,
  /** 批次 22(2026-07-29):AI 相关屏(Agent 列表/AI 助手/AI 生涯问卷/AI 多模态) */
  AgentScreenItem,
  AgentScreenProps,
  AiAssistantCategory,
  AiAssistantItem,
  AiAssistantScreenProps,
  AiCareerFormData,
  AiCareerFieldKey,
  AiCareerSection,
  AiCareerQuestionType,
  AiCareerChoiceOption,
  AiCareerQuestion,
  AiCareerScreenProps,
  AiMultimodalMode,
  AiMultimodalMessage,
  AIMultimodalScreenProps,
  /** 批次 16(2026-07-29):简单详情/表单/展示类 */
  ActivityDetailItem,
  ActivityDetailScreenProps,
  AgentReviewDetailItem,
  AgentReviewDetailScreenProps,
  BankCardItem,
  BankCardInput,
  BankCardScreenProps,
  BusinessCardItem,
  BusinessCardScreenProps,
  CourseEnrollItem,
  CourseEnrollScreenProps,
  NotificationRingtoneConfig,
  NotificationSettingsItem,
  NotificationSettingsScreenProps,
  PostCreateScreenProps,
  QrCodeItem,
  QrCodeScreenProps,
  RealNameAuthStatus,
  RealNameAuthItem,
  RealNameAuthScreenProps,
  SecuritySettingsItem,
  SecuritySettingsRow,
  SecuritySettingsScreenProps,
  SecuritySettingsSection,
  /** 批次 23(2026-07-29):Agent 系深屏 + 课程系深屏 */
  AgentStatData,
  AgentStatScreenProps,
  AgentSettingData,
  AgentSettingScreenProps,
  AgentCreateScreenProps,
  AgentEditForm,
  AgentEditCategory,
  AgentEditScreenProps,
  AgentChatMessage,
  AgentChatScreenProps,
  CourseScreenItem,
  CourseScreenProps,
  CourseDetailItem,
  CourseDetailLesson,
  CourseDetailScreenProps,
  CourseFilterItem,
  CourseFilterScreenProps,
  CourseCommentItem,
  CourseCommentScreenProps,
  /** 批次 17(2026-07-29):混合类屏(API 设置/创客名片/课程附件/课程问答/课程资源/客服/讲师详情/笔记/订阅/任务中心) */
  ApiSettingsConfig,
  ApiSettingsTestState,
  ApiSettingsScreenProps,
  CarteCreator,
  CarteWork,
  CarteScreenProps,
  CourseAnnexItem,
  CourseAnnexScreenProps,
  CourseQAAskScreenProps,
  CourseResourceItem,
  CourseResourceScreenProps,
  CustomerServiceInfo,
  CustomerServiceScreenProps,
  LecturerDetailInfo,
  LecturerDetailCourse,
  LecturerDetailReview,
  LecturerDetailScreenProps,
  NoteItem,
  NoteScreenProps,
  SubscriptionsItem,
  SubscriptionsScreenProps,
  TaskCenterItem,
  TaskCenterTab,
  TaskCenterScreenProps,
  /** 批次 24(2026-07-29):Circle 系(圈子)4 屏 */
  CircleMemberItem,
  CircleMemberScreenProps,
  CirclePostItem,
  CircleDetailItem,
  CircleDetailScreenProps,
  CircleCreateScreenProps,
  CircleChatMessage,
  CircleChatScreenProps,
  /** 批次 26-28(2026-07-29):分销/考试/财务/首页/实名/推广/招募/推荐/团队/视频/权益(12 屏) */
  DistributionProduct,
  DistributionInfo,
  DistributionScreenProps,
  DistributionOverviewCard,
  DistributionEarningsTab,
  DistributionEarningsItem,
  DistributionEarningsCard,
  DistributionServiceFloat,
  DistributionFunctionBlock,
  DistributionQrSheet,
  ExamQuestionItem,
  ExamQuestionPaper,
  ExamQuestionScreenProps,
  FinanceSummary,
  FinanceScreenProps,
  HomeRecommendItem,
  HomeLiveItem,
  HomeProgressItem,
  HomeMenuItem,
  HomeScreenProps,
  IdentityVerifyStatus,
  IdentityVerifyScreenProps,
  PromoteStatus,
  PromoteInfo,
  PromoteInviteRecord,
  PromoteScreenProps,
  PromotionCouponStatus,
  PromotionCoupon,
  PromotionScreenProps,
  RecruitmentCategory,
  RecruitmentJob,
  RecruitmentScreenProps,
  ReferrerInfo,
  ReferrerScreenProps,
  TeamMemberStatus,
  TeamRelation,
  TeamTab,
  TeamStats,
  TeamMember,
  TeamTreeNode,
  TeamScreenProps,
  VideoPlayerProgress,
  VideoPlayerScreenProps,
  VipBenefitItem,
  VipBenefitScreenProps,
  ChatScreenMessage,
  ChatScreenModel,
  ChatScreenNavItem,
  ChatScreenProps,
  DeveloperPlanType,
  DeveloperPlan,
  DeveloperFeature,
  DeveloperScreenProps,
} from './types'

/** 批次 33-34(2026-08-15):营业执照/模型备案/修改密码/分佣计划/团队成员详情/排行榜详情(props 类型单一来源 @ihui/types) */
export type {
  BusinessLicenseScreenProps,
  ModelRecordScreenProps,
  ChangePwdScreenProps,
  EarnCommissionScreenProps,
  TeamDetailScreenProps,
  RankingDetailScreenProps,
} from './types'

/** 批次 35(2026-08-15):账号注销/充值/分类详情/课程星球/开发者入口/分销订单/知识星球/学习中心/更多课程/需求广场(props 类型单一来源 @ihui/types) */
export type {
  AccountCancelScreenProps,
  AppTopupScreenProps,
  CategoryDetailScreenProps,
  CoursePlanetScreenProps,
  DevEnterCoverScreenProps,
  DistributionOrderListScreenProps,
  KnowledgePlanetScreenProps,
  LearnCategory,
  LearnScreenProps,
  MoreCourseScreenProps,
  SetNeedScreenProps,
} from './types'

/** 批次 25-26 剩余:直播聊天/消息聊天/订单退款/支付 + VIP 操盘手类型(inline 定义在组件文件) */
export type { LiveChatMessage, LiveChatScreenProps } from './features/live-chat/LiveChatScreen'
export type {
  MessageChatMessage,
  MessageChatScreenProps,
} from './features/message-chat/MessageChatScreen'
export type {
  OrderRefundItem,
  OrderRefundScreenProps,
} from './features/order-refund/OrderRefundScreen'
export type {
  PaymentOrderStatus,
  PaymentOrderItem,
  PaymentScreenProps,
} from './features/payment/PaymentScreen'
export type {
  HrAttendanceRecord,
  HrAttendanceScreenProps,
} from './features/hr-attendance/HrAttendanceScreen'
export type {
  AccountPoolRow,
  AccountPoolDraft,
  AccountPoolScreenProps,
} from './features/account-pool/AccountPoolScreen'
export type { DomainHubItem, DomainHubScreenProps } from './features/domain-hub/DomainHubScreen'
export type {
  ConnectorItem,
  ConnectorsScreenProps,
  ManagedConnectorCandidate,
} from './features/connectors/ConnectorsScreen'
export type {
  McpStoreFilterKey,
  McpStoreItem,
  McpStoreScreenProps,
} from './features/mcp-store/McpStoreScreen'
/** 2026-09-14:IM 聊天室类型(内联定义在组件文件) */
export type {
  ChatRoomMediaType,
  ChatRoomIconType,
  ChatRoomMessageItem,
  ChatRoomItem,
  ChatRoomScreenProps,
} from './features/chat-room/ChatRoomScreen'
/** 批次 29(2026-07-29):开发者入口(原 2 屏迁移自 mobile-rn;AI 主聊天屏 ChatScreen 的导出于
 * 2026-10-03 按 D137 的过时前提恢复,见上方 ChatRoomScreen 导出后的恢复注 —— mobile-rn 壳屏
 * 是真实消费方;类型契约 ChatScreen* 在 @ihui/types 保留) */
export { DeveloperScreen } from './features/developer/DeveloperScreen'
/**
 * D78 连接器授权卡(G-107):对话流内渲染件。五态/四动词与
 * `apps/web/src/components/ai/connector-auth-card.tsx` 逐字同源,
 * 对账由 `packages/app/tests/connector-auth-card.test.tsx` 钉死,勿单端扩表。
 */
export {
  ConnectorAuthCard,
  CONNECTOR_AUTH_STATES,
  isConnectorAuthDecisionState,
} from './features/chat/ConnectorAuthCard'
export type {
  ConnectorAuthCardProps,
  ConnectorAuthState,
  ConnectorAuthAction,
} from './features/chat/ConnectorAuthCard'
/** 批次 31(2026-08-15):静态信息屏(ICP/权限/规范/学习开发,4 屏迁移自 mobile-rn) */
export { IcpRecordScreen } from './features/icp-record/IcpRecordScreen'
export { AppPermissionScreen } from './features/app-permission/AppPermissionScreen'
export { UsageRulesScreen } from './features/usage-rules/UsageRulesScreen'
export { LearnDevelopScreen } from './features/learn-develop/LearnDevelopScreen'
export {
  LEARN_DEVELOP_DATA_SOURCE,
  LEARN_DEVELOP_ENDPOINT,
  LEARN_DEVELOP_ENTRY_SPECS,
} from './features/learn-develop/learn-develop-data'
export type {
  LearnDevelopEntryId,
  LearnDevelopEntrySpec,
} from './features/learn-develop/learn-develop-data'
export type {
  IcpRecordScreenProps,
  AppPermissionScreenProps,
  UsageRulesScreenProps,
  LearnDevelopEntry,
  LearnDevelopScreenProps,
} from './types'
/** 批次 32(2026-08-15):静态状态/结果屏(充值失败/成功/广场封面/子包入口,4 屏迁移自 mobile-rn) */
export { TopupFailScreen } from './features/topup-fail/TopupFailScreen'
export { TopupSuccessScreen } from './features/topup-success/TopupSuccessScreen'
export { PlazaCoverScreen } from './features/plaza-cover/PlazaCoverScreen'
export { SubPackageIndexScreen } from './features/sub-package-index/SubPackageIndexScreen'
/** 批次 33(2026-08-15):图片显示 + 表单屏(营业执照/模型备案/修改密码/分佣计划,4 屏迁移自 mobile-rn) */
export { BusinessLicenseScreen } from './features/business-license/BusinessLicenseScreen'
export { ModelRecordScreen } from './features/model-record/ModelRecordScreen'
export { ChangePwdScreen } from './features/change-pwd/ChangePwdScreen'
export { EarnCommissionScreen } from './features/earn-commission/EarnCommissionScreen'
/** 批次 34(2026-08-15):Mock 数据屏(团队成员详情/排行榜详情,2 屏迁移自 mobile-rn) */
export { TeamDetailScreen } from './features/team-detail/TeamDetailScreen'
export { RankingDetailScreen } from './features/ranking-detail/RankingDetailScreen'

/** 2026-09-15:mobile-rn 迁移守门全量清零批(14 屏,props 类型 inline 定义在组件文件) */
export { LecturerListScreen } from './features/lecturer-list/LecturerListScreen'
export type {
  LecturerListItem,
  LecturerListScreenProps,
} from './features/lecturer-list/LecturerListScreen'
export { AiSkillScreen } from './features/ai-skill/AiSkillScreen'
export type { AiSkillListItem, AiSkillScreenProps } from './features/ai-skill/AiSkillScreen'
export { AiSkillDetailScreen } from './features/ai-skill/AiSkillDetailScreen'
export type {
  AiSkillDetailData,
  AiSkillDetailScreenProps,
  SkillInvokeResult,
  SkillRatingStats,
} from './features/ai-skill/AiSkillDetailScreen'
export { KnowledgeBaseScreen } from './features/knowledge-base/KnowledgeBaseScreen'
export type {
  KnowledgeDocListItem,
  KnowledgeBaseScreenProps,
} from './features/knowledge-base/KnowledgeBaseScreen'
export { KnowledgeCreateScreen } from './features/knowledge-base/KnowledgeCreateScreen'
export type { KnowledgeCreateScreenProps } from './features/knowledge-base/KnowledgeCreateScreen'
export { KnowledgeDocScreen } from './features/knowledge-base/KnowledgeDocScreen'
export type {
  KnowledgeDocDetailItem,
  KnowledgeChunkPreviewItem,
  KnowledgeDocScreenProps,
} from './features/knowledge-base/KnowledgeDocScreen'
export { ContextScreen } from './features/context/ContextScreen'
export type {
  ContextCompressionEventData,
  ContextCompressionStatsData,
  ContextMentionItem,
  ContextScreenProps,
} from './features/context/ContextScreen'
export { MemoryScreen } from './features/memory/MemoryScreen'
export type { MemoryScreenProps } from './features/memory/MemoryScreen'
export { MemoryDetailScreen } from './features/memory-detail/MemoryDetailScreen'
export type {
  MemoryDetailScreenProps,
  MemoryDetailRow,
  MemoryDetailSaveInput,
  MemoryTypeTone,
} from './features/memory-detail/MemoryDetailScreen'
export { PayResultScreen } from './features/pay-result/PayResultScreen'
export type { PayResultStatus, PayResultScreenProps } from './features/pay-result/PayResultScreen'
export { AiWorldScreen } from './features/ai-world/AiWorldScreen'
export type {
  AiWorldTab,
  AiWorldEntry,
  AiWorldRankingItem,
  AiWorldCategoryOption,
  AiWorldChipOption,
  AiWorldScreenProps,
} from './features/ai-world/AiWorldScreen'
export { PublishScreen } from './features/publish/PublishScreen'
export type { PublishTaskItem, PublishScreenProps } from './features/publish/PublishScreen'
export { SelfMediaScreen } from './features/self-media/SelfMediaScreen'
export type {
  SelfMediaTab,
  SelfMediaSkillItem,
  SelfMediaRecordItem,
  SelfMediaResultItem,
  SelfMediaChannelItem,
  SelfMediaScreenProps,
} from './features/self-media/SelfMediaScreen'
export { SpecScreen } from './features/spec/SpecScreen'
export type { SpecTemplateItem, SpecScreenProps } from './features/spec/SpecScreen'
export { ImageGenHistoryScreen } from './features/image-gen-history/ImageGenHistoryScreen'
/** 2026-10-19 迁移批(P3-3.3 独立 screen 实现清零的最后三屏):RN 端 Automations/Dashboard/Workflows
 *  的纯 UI 收进共享层,端内只留 API/导航/主题与数据映射(判据 = `check-rn-app-migration.mjs`)。 */
export { AutomationsScreen } from './features/automations/AutomationsScreen'
export type {
  AutomationItem,
  AutomationScheduleType,
} from './features/automations/AutomationsScreen'
export { DashboardScreen } from './features/dashboard/DashboardScreen'
export type { DashboardMetricItem } from './features/dashboard/DashboardScreen'
export { WorkflowsScreen } from './features/workflows/WorkflowsScreen'
export type { WorkflowItem, WorkflowStatus } from './features/workflows/WorkflowsScreen'
export type {
  ImageGenTaskStatus,
  ImageGenHistoryGridItem,
  ImageGenHistoryTab,
  ImageGenHistoryScreenProps,
} from './features/image-gen-history/ImageGenHistoryScreen'
/** 门 39 六屏共享化第一批(2026-10-22):用量统计/已连接账户/公开图库三屏的 UI 下沉。
 *  RN 端 UsageScreen / ConnectedAccountsScreen / ImageGenGalleryScreen 改为 wrapper,
 *  平台只注入数据、回调、i18n 与主题(判据 = `check-rn-app-migration.mjs` 的屏级共享维)。 */
export { UsageScreen, formatTokens, usageBarWidth } from './features/usage/UsageScreen'
export type {
  UsageBreakdownRow,
  UsageQuota,
  UsageStats,
  UsageScreenProps,
} from './features/usage/UsageScreen'
export {
  ConnectedAccountsScreen,
  KNOWN_ACCOUNT_PLATFORMS,
  accountPlatformLabel,
} from './features/connected-accounts/ConnectedAccountsScreen'
export type {
  ConnectedAccountBinding,
  ConnectedAccountsScreenProps,
} from './features/connected-accounts/ConnectedAccountsScreen'
export {
  ImageGenGalleryScreen,
  previewableGalleryImages,
} from './features/image-gen-gallery/ImageGenGalleryScreen'
export type {
  GalleryImageItem,
  ImageGenGalleryScreenProps,
} from './features/image-gen-gallery/ImageGenGalleryScreen'
/** 门 39 六屏共享化第二批(2026-10-22):三枚 RN 屏的 UI 逐枚下沉到 features/。
 *  RN 端对应 screen 改为 wrapper,平台只注入数据、回调、i18n 与主题
 *  (判据 = `check-rn-app-migration.mjs` 的屏级共享维)。 */
export { PointsScreen, pointsExpToNext } from './features/points/PointsScreen'
export type {
  PointsAccountInfo,
  PointsLevelInfo,
  PointsLevelTier,
  PointsScreenProps,
  PointsSignInToday,
  PointsTransactionItem,
} from './features/points/PointsScreen'
export {
  WrongQuestionsScreen,
  WRONG_QUESTION_FILTERS,
  wrongQuestionFilterLabel,
} from './features/wrong-questions/WrongQuestionsScreen'
export type {
  WrongQuestionExplanation,
  WrongQuestionFilter,
  WrongQuestionItem,
  WrongQuestionsScreenProps,
  WrongQuestionStats,
} from './features/wrong-questions/WrongQuestionsScreen'
export { ImageGenTemplatesScreen } from './features/image-gen-templates/ImageGenTemplatesScreen'
export type {
  ImageGenTemplatesScreenProps,
  ImageTemplateItem,
} from './features/image-gen-templates/ImageGenTemplatesScreen'
export {
  normalizeAgreementType,
  agreementTitleKey,
  AGREEMENT_TYPE_MAP,
} from './features/agreement/agreement-type'
export type {
  AgreementContentView,
  AgreementCurrentScreenProps,
} from './features/agreement/AgreementScreen'
export { LegalDocsHubScreen } from './features/legal-doc/LegalDocsHubScreen'
export type { LegalDocKind, LegalDocsHubScreenProps } from './features/legal-doc/LegalDocsHubScreen'
export type { LegalDocTagGroup, LegalDocScreenPropsEx } from './features/legal-doc/LegalDocScreen'
export { SupportScreen } from './features/support/SupportScreen'
export type {
  SupportScreenProps,
  SupportTicketRow,
  SupportTicketStatus,
  SupportTicketPriority,
  SupportCategoryRow,
  SupportTicketCommentRow,
  SupportTicketRatingRow,
  SupportTicketDetailData,
  SupportTicketCreateInput,
} from './features/support/SupportScreen'
export { TagsScreen } from './features/tags/TagsScreen'
export { TagDetailScreen } from './features/tags/TagDetailScreen'
export type { TagCloudItem, TagsScreenProps } from './features/tags/TagsScreen'
export type { TagDetailResourceItem, TagDetailScreenProps } from './features/tags/TagDetailScreen'
export { TeamsScreen } from './features/teams/TeamsScreen'
export type { TeamsScreenProps, TeamCreateForm, TeamCardItem } from './features/teams/TeamsScreen'
export { TeamWorkspaceScreen } from './features/teams/TeamWorkspaceScreen'
export type {
  TeamWorkspaceScreenProps,
  TeamWorkspaceTab,
  TeamWorkspaceRole,
  TeamWorkspaceInvitationStatus,
  TeamWorkspaceInfo,
  TeamWorkspaceMember,
  TeamWorkspaceInvitation,
  TeamWorkspaceSettingsForm,
} from './features/teams/TeamWorkspaceScreen'
export { WorkflowListScreen } from './features/workflows/WorkflowListScreen'
export { WorkflowDetailScreen } from './features/workflows/WorkflowDetailScreen'
export { WorkflowInstanceDetailScreen } from './features/workflows/WorkflowInstanceDetailScreen'
export type {
  WorkflowListScreenProps,
  WorkflowListRow,
  WorkflowCreateInput,
  WfTriggerType,
} from './features/workflows/WorkflowListScreen'
export type {
  WorkflowDetailScreenProps,
  WorkflowInfoInput,
} from './features/workflows/WorkflowDetailScreen'
export type {
  WorkflowInstanceDetailScreenProps,
  WorkflowInstanceRow,
  WorkflowTaskRow,
  WorkflowLogRow,
  WfInstanceStatus,
  WfLogLevel,
} from './features/workflows/WorkflowInstanceDetailScreen'

export { AiWorldDetailScreen } from './features/ai-world/AiWorldDetailScreen'
export type {
  AiWorldDetailData,
  AiWorldDetailScreenProps,
} from './features/ai-world/AiWorldDetailScreen'
export { AiWorldEditScreen } from './features/ai-world/AiWorldEditScreen'
export type {
  AiWorldEditFormState,
  AiWorldEditCategoryOption,
  AiWorldEditScreenProps,
} from './features/ai-world/AiWorldEditScreen'
export { AiWorldCollectionScreen } from './features/ai-world/AiWorldCollectionScreen'
export type {
  AiWorldCollectionRow,
  AiWorldCollectionScreenProps,
} from './features/ai-world/AiWorldCollectionScreen'
export { EduAiHubScreen } from './features/edu-ai/EduAiHubScreen'
export type {
  EduAiTab,
  EduAiListState,
  EduAiAigcToolRow,
  EduAiCertRow,
  EduAiCourseRow,
  EduAiPolicyRow,
  EduAiHubScreenProps,
} from './features/edu-ai/EduAiHubScreen'
export { EduAiVideoComposeScreen } from './features/edu-ai/EduAiVideoComposeScreen'
export type {
  EduAiVideoStepName,
  EduAiVideoStepStatus,
  EduAiVideoStepRow,
  EduAiVideoTaskRow,
  EduAiVideoComposeScreenProps,
} from './features/edu-ai/EduAiVideoComposeScreen'
export { EduAiMarkingScreen } from './features/edu-ai/EduAiMarkingScreen'
export type {
  EduAiMarkingItem,
  EduAiMarkingResult,
  EduAiMarkingScreenProps,
} from './features/edu-ai/EduAiMarkingScreen'
export { PlanListScreen } from './features/plan/PlanListScreen'
export type {
  PlanListScreenProps,
  PlanListRow,
  PlanFilterValue,
} from './features/plan/PlanListScreen'
export { PlanFormScreen } from './features/plan/PlanFormScreen'
export type {
  PlanFormScreenProps,
  PlanFormValues,
  PlanStepDraft,
} from './features/plan/PlanFormScreen'
export { PlanDetailScreen } from './features/plan/PlanDetailScreen'
export type { PlanDetailScreenProps } from './features/plan/PlanDetailScreen'
export { createPlanLocalStore, generateId, computePlanStats } from './features/plan/plan-store-core'
export type {
  PlanStorage,
  PlanLocalStore,
  PlanLocalStoreOptions,
} from './features/plan/plan-store-core'
export {
  snapshotPlan,
  signatureOf,
  shouldRecordVersion,
  appendVersion,
  diffPlanVersions,
  planVersionStorageKey,
  isValidVersionSnapshot,
  PLAN_VERSION_STORAGE_PREFIX,
  PLAN_VERSION_MAX_KEPT,
} from './features/plan/plan-version-core'
export type {
  PlanVersionSnapshot,
  PlanVersionStepSnapshot,
  PlanStepChange,
  PlanStepChangeKind,
  PlanStepFieldKey,
  PlanVersionDiffResult,
  PlanVersionDiffSummary,
} from './features/plan/plan-version-core'
export { StudentCenterScreen } from './features/student/StudentCenterScreen'
export type {
  StudentCenterScreenProps,
  StudentReportData,
  StudentReportFormat,
  StudentQuickLinkKey,
} from './features/student/StudentCenterScreen'
export { MyCommentsScreen } from './features/student/MyCommentsScreen'
export type { MyCommentsScreenProps, MyCommentItem } from './features/student/MyCommentsScreen'
export { MyLessonsScreen } from './features/student/MyLessonsScreen'
export type { MyLessonsScreenProps, MyLessonItem } from './features/student/MyLessonsScreen'
export { MyResourcesScreen } from './features/student/MyResourcesScreen'
export type { MyResourcesScreenProps, MyResourceItem } from './features/student/MyResourcesScreen'
export {
  ArtifactsScreen,
  formatArtifactCreated,
  ARTIFACT_KIND_PALETTE,
} from './features/artifacts/ArtifactsScreen'
export type { ArtifactsScreenProps, ArtifactItem } from './features/artifacts/ArtifactsScreen'
export { OfflineRecordsScreen } from './features/student/OfflineRecordsScreen'
export type {
  OfflineRecordsScreenProps,
  OfflineRecordItem,
  OfflineRecordFormState,
  OfflineRecordAttachmentItem,
} from './features/student/OfflineRecordsScreen'
export { ToolsScreen } from './features/tools/ToolsScreen'
export type { ToolCategory, ToolRow, ToolsScreenProps } from './features/tools/ToolsScreen'
export { PdfToolsHubScreen } from './features/tools/pdf/PdfToolsHubScreen'
export type {
  PdfToolTab,
  PdfPickedFile,
  PdfProcessPayload,
  PdfProcessOutcome,
  PdfToolsHubScreenProps,
} from './features/tools/pdf/PdfToolsHubScreen'
// 2026-12-14：产品对比共享屏（对齐 web /compare 与 /compare/ihui-vs-* 35 条路由，数据读 @ihui/shared）
export { CompareScreen } from './features/compare/CompareScreen'
export type { CompareScreenProps } from './features/compare/CompareScreen'
// 2026-12-14：AI 用例共享屏（对齐 web /use-cases 索引与 4 个用例子页，数据读 @ihui/shared）
export { UseCaseScreen } from './features/use-cases/UseCaseScreen'
export type { UseCaseScreenProps } from './features/use-cases/UseCaseScreen'
// 2026-12-14：公司能力库 / 部门详情共享屏（对齐 web /company/capabilities 与 /company/departments/[dept]，
// 部门能力数据 2026-12-14 已下沉 @ihui/shared/data/company，web 与本屏同源）
export { CompanyCapabilitiesScreen } from './features/company/CompanyCapabilitiesScreen'
export type { CompanyCapabilitiesScreenProps } from './features/company/CompanyCapabilitiesScreen'
export { CompanyDepartmentScreen } from './features/company/CompanyDepartmentScreen'
export type { CompanyDepartmentScreenProps } from './features/company/CompanyDepartmentScreen'
// 2026-12-15：能力库/部门详情的「页面 chip」优先进原生屏（web 路径 → 路由名 + 参数；
// 表外回落系统浏览器）。判据在 apps/mobile-rn/src/lib/__tests__/company-native-routes.test.ts。
export {
  COMPANY_NATIVE_ROUTES,
  COMPANY_BROWSER_ONLY,
  companyNativeTargetOf,
  normalizeCompanyHref,
} from './features/company/company-native-routes'
export type { CompanyNativeTarget } from './features/company/company-native-routes'
export type { QuickNotesScreenProps, QuickNoteDraft } from './features/notes/QuickNotesScreen'
export { SectionHeader } from './components'
export type { SectionHeaderProps } from './components'
export { Section } from './components'
export type { SectionProps } from './components'
export { BrandHero } from './components'
export type { BrandHeroMetric, BrandHeroProps } from './components'
export { CirclePostScreen } from './features/community/CirclePostScreen'
export type {
  CircleOption,
  CirclePostImage,
  CirclePostScreenProps,
} from './features/community/CirclePostScreen'
export { InvitationsScreen } from './features/community/InvitationsScreen'
export type {
  InvitationStatus,
  InvitationRowView,
  InviteeRowView,
  InvitationsScreenProps,
} from './features/community/InvitationsScreen'
export { LettersScreen } from './features/community/LettersScreen'
export type { LetterConversationRow, LettersScreenProps } from './features/community/LettersScreen'
export { LetterChatScreen } from './features/community/LetterChatScreen'
export type {
  LetterChatMessageRow,
  LetterChatScreenProps,
} from './features/community/LetterChatScreen'
export type {
  SearchHistoryRowView,
  SearchHistoryScreenProps,
} from './features/community/SearchHistoryScreen'
export type {
  SignUpRowView,
  SignUpStatusView,
  SignUpScreenProps,
} from './features/sign-up/SignUpScreen'

// 聊天工作台(2026-10-29 自 web /chat/workbench 提进共享层;RN 薄壳同名承载 + 小程序造页腿入口)
export { ChatWorkbenchScreen } from './features/chat-workbench/ChatWorkbenchScreen'
export type { ChatWorkbenchScreenProps } from './features/chat-workbench/ChatWorkbenchScreen'
export type { ChatWorkbenchConversationItem } from './features/chat-workbench/chat-workbench-types'

// 门 301 还账(2026-11-06):「试卷介绍」「分享落地页」两共享屏补 RN 腿,barrel 供 RN 壳直接 import
export { ExamIntroScreen } from './features/exam-intro/ExamIntroScreen'
export type {
  ExamIntroScreenProps,
  ExamIntroStat,
  ExamIntroHistoryRow,
} from './features/exam-intro/ExamIntroScreen'
export { ShareLandingScreen, formatShareTime } from './features/share-landing/ShareLandingScreen'
export type {
  ShareLandingScreenProps,
  ShareLandingContent,
  ShareLandingAnswer,
  ShareLandingVideo,
  ShareLandingAudio,
  ShareLandingListItem,
  ShareLandingState,
} from './features/share-landing/ShareLandingScreen'
export { LiveQuickActions } from './features/live-list/LiveQuickActions'
// 财务部板块共享屏(RP-46 miniapp-taro/RN 镜像,2026-11-12):barrel 供 RN 壳直接 import
export {
  FinanceAiHubScreen,
  AUTOMATION_TARGETS,
  AUTOMATION_DEFAULT_SELECTED,
} from './features/finance-ai/FinanceAiHubScreen'
export type {
  FinanceAiHubScreenProps,
  FinanceAiBookkeepingDraft,
  FinanceAiTaxDraft,
  FinanceAiAutomationDraft,
  FinanceAiProgressStep,
  AutomationTargetId,
} from './features/finance-ai/FinanceAiHubScreen'

// 屏幕状态四件套(骨架 / 空态 / 错误重试 / 按压卡):此前**没有从包出口导出**,
// `exports` 通配也只有 `./features/*`,所以端内 `import ... from '@ihui/rn-app'` 取不到它们
// —— 实测 apps/mobile-rn 全目录对该文件零消费方,空态于是各屏各写一行灰字(2026-11-26)。
export {
  AiAskScope,
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from './components/ScreenStates'
// 「问 AI」全局打开器桥(2026-12-08):三端启动各注册一次,共享屏空态自动获得出口。
// 门 337 存量 19 屏的根因就是这一层此前缺位。
export {
  AI_ASK_FALLBACK_LABEL,
  hasAiAskOpener,
  openAiAsk,
  registerAiAskOpener,
  subscribeAiAsk,
} from './components/ai-ask-bridge'
export type { AiAskOpener } from './components/ai-ask-bridge'
export { useAiAskAvailable } from './components/use-ai-ask'
export { InlineAiAsk } from './components/InlineAiAsk'
export type { InlineAiAskProps } from './components/InlineAiAsk'
export { MoneyCtaButton } from './components/MoneyCtaButton'
export type { MoneyCtaButtonProps, MoneyCtaTone } from './components/MoneyCtaButton'
export type {
  AiAskScopeValue,
  EmptyStateProps,
  ErrorStateProps,
  PressableCardProps,
  ScreenSkeletonProps,
} from './components/ScreenStates'
export { ErrorToast } from './components/ErrorToast'

// API 密钥屏(2026-11-26 接线):此屏此前**从未从包出口导出**,`exports` 通配的
// `./features/*` 又只覆盖一层目录,所以 RN 与小程序的 `@ihui/rn-app` 都取不到它 ——
// RN 只能自建 605 行、小程序跟 RN 壳,共享层这 617 行成了第三种实现。
// 现由 RN 壳薄化后直接消费,三端首次同源。
export { ApiKeysScreen } from './features/api-keys/ApiKeysScreen'
export type {
  ApiKeysScreenProps,
  CreateApiKeyInput,
  ApiKeyInfo,
  ApiKeyPermission,
  ApiKeyPermissionOption,
  ApiKeyUsage,
} from '@ihui/types'

// 群组屏(2026-11-26 接线):与 ApiKeys 同因 —— 此屏从未从包出口导出,RN 自建 464 行、
// 小程序跟壳,共享层 613 行零渲染。现由 RN 壳薄化后消费,三端同源。
export { GroupsScreen } from './features/groups/GroupsScreen'
export type {
  GroupsScreenProps,
  GroupFilter,
  GroupView,
  GroupFormValues,
  GroupConfirmOptions,
} from './features/groups/GroupsScreen'

// 官网营销四页(2026-12-14):web /products /services /sponsor /resources/affiliates 的原生承载。
// 结构数据在 @ihui/shared/data/marketing,文案在 @ihui/i18n 的 shared 词包(本次从 web 词包下沉)。
export { ProductsScreen } from './features/marketing/ProductsScreen'
export type { ProductsScreenProps } from './features/marketing/ProductsScreen'
export { ServicesScreen } from './features/marketing/ServicesScreen'
export type { ServicesScreenProps } from './features/marketing/ServicesScreen'
export { SponsorScreen } from './features/marketing/SponsorScreen'
export type { SponsorScreenProps } from './features/marketing/SponsorScreen'
export { AffiliatesScreen } from './features/marketing/AffiliatesScreen'
export type { AffiliatesScreenProps } from './features/marketing/AffiliatesScreen'

// 官网增长两页(2026-12-14;play-beta 已于 2026-12-15 随 web 页下线):web /free-ai /newsletter 的原生承载。
// 结构数据在 @ihui/shared/data/free-ai,文案在 shared 词包的 freeAi/newsletter 命名空间。
export { FreeAiScreen } from './features/growth/FreeAiScreen'
export type { FreeAiScreenProps } from './features/growth/FreeAiScreen'
export {
  NewsletterScreen,
  NEWSLETTER_INTERESTS,
  NEWSLETTER_RECOMMENDED,
} from './features/growth/NewsletterScreen'
export type {
  NewsletterInterest,
  NewsletterScreenProps,
  NewsletterSubscribeInput,
} from './features/growth/NewsletterScreen'

// 生态专家包两屏(2026-12-14):web /ecosystem/expert-packs 与 /[slug] 的原生承载。
// 结构数据在 @ihui/shared/data/ecosystem,文案在 shared 词包的 ecosystem 命名空间。
export { ExpertPacksScreen, marketCountText } from './features/ecosystem/ExpertPacksScreen'
export type {
  ExpertPacksScreenProps,
  MarketCount,
  MarketCountMap,
  MarketCountState,
} from './features/ecosystem/ExpertPacksScreen'
export { ExpertPackDetailScreen } from './features/ecosystem/ExpertPackDetailScreen'
export type { ExpertPackDetailScreenProps } from './features/ecosystem/ExpertPackDetailScreen'

// 下载中心(2026-12-14):web /download/[platform] 的原生承载。
// 端清单与文案键在 @ihui/shared/data/download;版本/资产读 web 的 /downloads.json 运行期出口。
export { DownloadHubScreen } from './features/download/DownloadHubScreen'
export type {
  DownloadAssetView,
  DownloadHubScreenProps,
  DownloadInfoMap,
  DownloadPlatformView,
  DownloadSourceKind,
} from './features/download/DownloadHubScreen'

// OpenClaw 网关(2026-12-14):web /models/openclaw 的原生承载。
// 结构在 @ihui/shared/data/models,文案在 shared 词包的 models.openclaw 命名空间。
export { OpenClawScreen } from './features/models/OpenClawScreen'
export type { OpenClawScreenProps } from './features/models/OpenClawScreen'

// 资源编辑(2026-12-14):web /resources/edit 的原生承载。
// 契约同 web PageClient:分类 /api/resources/categories、回填 /api/resources/{id}、
// 文件 /api/oss/resource/file、保存 /api/admin/resources(POST/PUT)。
export { ResourceEditScreen, RESOURCE_TYPE_OPTIONS } from './features/resources/ResourceEditScreen'
export type {
  PickedResourceFile,
  ResourceEditScreenProps,
} from './features/resources/ResourceEditScreen'

// 生成式 UI 审计导出包公开验签(2026-12-14):web /gen-ui-audit-verify 的原生承载。
export {
  GenUiAuditVerifyScreen,
  GEN_UI_VERIFY_REASONS,
  GEN_UI_OFFLINE_CMD,
} from './features/gen-ui-audit/GenUiAuditVerifyScreen'
export type {
  GenUiAuditVerifyScreenProps,
  PickedAuditJson,
} from './features/gen-ui-audit/GenUiAuditVerifyScreen'

// 站点承载说明(2026-12-14):逐条说明哪些网页有原生屏、哪些不在 App 承载及原因。
// 数据在 @ihui/shared/data/site-coverage(镜像台账 excluded 行),单测两侧比对。
export { SiteCoverageScreen, webPathOf } from './features/site-coverage/SiteCoverageScreen'
export type { SiteCoverageScreenProps } from './features/site-coverage/SiteCoverageScreen'
// 交易员(2026-12-15):申请表单 + 已审核交易员列表 + 详情,对齐 web /traders。
export { TraderScreen } from './features/traders/TraderScreen'
export type {
  TraderApplyForm,
  TraderItem,
  TraderScreenProps,
} from './features/traders/TraderScreen'
// 全部功能目录(2026-12-14):把「有原生屏但没入口」的功能统一挂到可见列表,数据在 @ihui/shared/data/function-catalog。
export { FunctionCatalogScreen } from './features/function-catalog/FunctionCatalogScreen'
export type { FunctionCatalogScreenProps } from './features/function-catalog/FunctionCatalogScreen'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
