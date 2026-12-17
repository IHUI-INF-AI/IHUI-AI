// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { log } from '@ihui/ui-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { type NavigatorScreenParams } from '@react-navigation/native'
import { tokens } from '../theme/active-tokens'
import { useAuth } from '../context/AuthContext'
import { fetchApi, setUnauthorizedHandler } from '@ihui/api-client'
import { expireAuth } from '../stores/auth-store'
// 2026-12-08 李总定案("登录态绝不允许再自己掉"):401 出口要能区分
// "续期链被打断(reuse)" 与 "本机凭据真的失效",判据单源住在 lib/token.ts。
import { isAccessTokenUsable, wasLastRefreshReuse } from '../lib/token'
import { navigateTo, navigationRef } from './navigation-ref'
import { API_BASE_URL } from '../lib/config'
import { authArrivalAction } from './auth-arrival'
import { useNotificationWebSocket } from '../hooks/use-websocket'
import { useUiControlBridge } from '../hooks/use-ui-control-bridge'
import { NotificationProvider, useNotificationStore } from '../stores/notification'
import {
  applyServerPreferences,
  createRingtoneDedupe,
  getStoredRingtoneIdSync,
  isSoundEnabled,
  isUserVisibleNotification,
  playRingtone,
} from '../lib/notification-ringtone'
import NotificationPanel, { PushBanner } from '../components/NotificationPanel'
import { LaunchScreen } from '../components/LaunchScreen'
import { useI18n } from '../i18n'
import { LoginScreen } from '../screens/LoginScreen'
import { HomeScreen } from '../screens/HomeScreen'
import CommunityMainScreen from '../screens/CommunityMainScreen'
import { ChatScreen } from '../screens/ChatScreen'
import { ChatWorkbenchScreen } from '../screens/ChatWorkbenchScreen'
import { ProfileScreen } from '../screens/ProfileScreen'
import { CourseScreen } from '../screens/CourseScreen'
import { LiveScreen } from '../screens/LiveScreen'
import { OrderRefundScreen } from '../screens/OrderRefundScreen'
import { AgentScreen } from '../screens/AgentScreen'
import { RegisterScreen } from '../screens/RegisterScreen'
import { PaymentScreen } from '../screens/PaymentScreen'
import { VipScreen } from '../screens/VipScreen'
import { ReferralCenterScreen } from '../screens/ReferralCenterScreen'
import { WalletScreen } from '../screens/WalletScreen'
import { AIMultimodalScreen } from '../screens/AIMultimodalScreen'
import { CourseEnrollScreen } from '../screens/CourseEnrollScreen'
import { LivePlaybackScreen } from '../screens/LivePlaybackScreen'
import { NoteScreen } from '../screens/NoteScreen'
import { StudyRecordScreen } from '../screens/StudyRecordScreen'
import { ExamScreen } from '../screens/ExamScreen'
// Finance(2026-09-04 收敛):FinanceScreen 并入 WalletScreen,wrapper 与路由已删除
import { WithdrawScreen } from '../screens/WithdrawScreen'
import { BankCardScreen } from '../screens/BankCardScreen'
import { RealNameAuthScreen } from '../screens/RealNameAuthScreen'
import { IdentityVerifyScreen } from '../screens/IdentityVerifyScreen'
import { SecuritySettingsScreen } from '../screens/SecuritySettingsScreen'
import { SettingsActivityScreen } from '../screens/SettingsActivityScreen'
import { MemberSettingsScreen } from '../screens/MemberSettingsScreen'
import { MemberDashboardScreen } from '../screens/MemberDashboardScreen'
import { MyAgentsScreen } from '../screens/MyAgentsScreen'
// AI 总管(2026-12-04):屏体在 @ihui/rn-app,本端只做宿主接线
import { MasterScreen } from '../screens/MasterScreen'
import { MasterTasksScreen } from '../screens/MasterTasksScreen'
import { MasterApprovalsScreen } from '../screens/MasterApprovalsScreen'
import { MasterArtifactsScreen } from '../screens/MasterArtifactsScreen'
import { MasterHealthScreen } from '../screens/MasterHealthScreen'
import { MasterOrgScreen } from '../screens/MasterOrgScreen'
import { MasterScheduleScreen } from '../screens/MasterScheduleScreen'
import { MasterLedgerScreen } from '../screens/MasterLedgerScreen'
import { MasterExpandScreen } from '../screens/MasterExpandScreen'
import { MasterMonetizeScreen } from '../screens/MasterMonetizeScreen'
import { MasterTeamsScreen } from '../screens/MasterTeamsScreen'
import { MasterAgentChatScreen } from '../screens/MasterAgentChatScreen'
import { PersonalHubScreen } from '../screens/PersonalHubScreen'
import SecurityCenterScreen from '../screens/SecurityCenterScreen'
import ApiKeysScreen from '../screens/ApiKeysScreen'
// G1 设备管理 + E1 待决策收件箱(2026-10-30 立,用户面两屏)
import DevicesScreen from '../screens/DevicesScreen'
import PendingDecisionsScreen from '../screens/PendingDecisionsScreen'
import DataRightsScreen from '../screens/DataRightsScreen'
import ConnectedAccountsScreen from '../screens/ConnectedAccountsScreen'
import UsageScreen from '../screens/UsageScreen'
import ChatTemplatesScreen from '../screens/ChatTemplatesScreen'
import ImageGenGalleryScreen from '../screens/ImageGenGalleryScreen'
import ImageGenTemplatesScreen from '../screens/ImageGenTemplatesScreen'
import KnowledgeRagManageScreen from '../screens/KnowledgeRagManageScreen'
import AddressesScreen from '../screens/AddressesScreen'
import WrongQuestionsScreen from '../screens/WrongQuestionsScreen'
import PointsScreen from '../screens/PointsScreen'
import GroupsScreen from '../screens/GroupsScreen'
import UserFansScreen from '../screens/UserFansScreen'
import UserPublicScreen from '../screens/UserPublicScreen'
import LlmSettingsScreen from '../screens/LlmSettingsScreen'
import EduShopScreen from '../screens/EduShopScreen'
import DeveloperLimitsScreen from '../screens/DeveloperLimitsScreen'
import DeveloperWebhooksScreen from '../screens/DeveloperWebhooksScreen'
import DeveloperNotificationsScreen from '../screens/DeveloperNotificationsScreen'
import DeveloperSettingsScreen from '../screens/DeveloperSettingsScreen'
import DeveloperConversationsScreen from '../screens/DeveloperConversationsScreen'
import ModelsPromptsScreen from '../screens/ModelsPromptsScreen'
import { ModelsPricingScreen } from '../screens/ModelsPricingScreen'
import { AssetsScreen } from '../screens/AssetsScreen'
import { MyAppsScreen } from '../screens/MyAppsScreen'
import { AppSquareScreen } from '../screens/AppSquareScreen'
import { GenAppViewScreen } from '../screens/GenAppViewScreen'
import { GenAppDataScreen } from '../screens/GenAppDataScreen'
import { GenAppSettingsScreen } from '../screens/GenAppSettingsScreen'
import { CapabilityMarketScreen } from '../screens/CapabilityMarketScreen'
import { RecruitmentDetailScreen } from '../screens/RecruitmentDetailScreen'
import { CapabilityAppViewScreen } from '../screens/CapabilityAppViewScreen'
import { ForbiddenScreen } from '../screens/ForbiddenScreen'
import { FeatureCenterScreen } from '../screens/FeatureCenterScreen'
import { FeatureCenterListScreen } from '../screens/FeatureCenterListScreen'
import { WithdrawalRecordsScreen } from '../screens/WithdrawalRecordsScreen'
import { ChatSettingsScreen } from '../screens/ChatSettingsScreen'
import { EduAiVoiceScreen } from '../screens/EduAiVoiceScreen'
import { ExamSignUpScreen } from '../screens/ExamSignUpScreen'
import { VideoTasksScreen } from '../screens/VideoTasksScreen'
import { KnowledgeGraphScreen } from '../screens/KnowledgeGraphScreen'
import { SubagentDispatchCreateScreen } from '../screens/SubagentDispatchCreateScreen'
import { PublishAiDraftScreen } from '../screens/PublishAiDraftScreen'
import { LearnTopicsScreen } from '../screens/LearnTopicsScreen'
import { EduHomeworkManagementScreen } from '../screens/EduHomeworkManagementScreen'
import { EduCanteenProcurementScreen } from '../screens/EduCanteenProcurementScreen'
import { EduHistoryScreen } from '../screens/EduHistoryScreen'
import { EarningsHubScreen } from '../screens/EarningsHubScreen'
import { A2AConsoleScreen } from '../screens/A2AConsoleScreen'
import { AiPersonasScreen } from '../screens/AiPersonasScreen'
import { AiOrchestrationScreen } from '../screens/AiOrchestrationScreen'
import { TenantAppsScreen } from '../screens/TenantAppsScreen'
import { McpProjectsScreen } from '../screens/McpProjectsScreen'
import { AgentTimelineScreen } from '../screens/AgentTimelineScreen'
import { ModelsEvalScreen } from '../screens/ModelsEvalScreen'
import { AgentKanbanScreen } from '../screens/AgentKanbanScreen'
import { AgentCanvasScreen } from '../screens/AgentCanvasScreen'
import { ReaCapabilitiesScreen } from '../screens/ReaCapabilitiesScreen'
import { PlaygroundScreen } from '../screens/PlaygroundScreen'
import { ComputerUseScreen } from '../screens/ComputerUseScreen'
import { AdminConsoleScreen, type AdminSection } from '../screens/AdminConsoleScreen'
import { DeveloperConsoleScreen, type DeveloperSection } from '../screens/DeveloperConsoleScreen'
import { EcosystemHubScreen } from '../screens/EcosystemHubScreen'
import { ForgeScreen } from '../screens/ForgeScreen'
import { FigmaImportScreen } from '../screens/FigmaImportScreen'
import { OauthPlatformScreen } from '../screens/OauthPlatformScreen'
import { DocsScreen } from '../screens/DocsScreen'
import { OnboardingScreen } from '../screens/OnboardingScreen'
import { AvailableChannelsScreen } from '../screens/AvailableChannelsScreen'
import { ChannelStatusScreen } from '../screens/ChannelStatusScreen'
import EduAttendanceScreen from '../screens/EduAttendanceScreen'
import EduMyAttendanceScreen from '../screens/EduMyAttendanceScreen'
import EduAttendanceQrScreen, { EduAttendanceScanScreen } from '../screens/EduAttendanceQrScreen'
import EduLeaveScreen from '../screens/EduLeaveScreen'
import EduGradesScreen from '../screens/EduGradesScreen'
import EduParentScreen from '../screens/EduParentScreen'
import EduParentBindScreen from '../screens/EduParentBindScreen'
import EduEnrollmentScreen from '../screens/EduEnrollmentScreen'
import EduChildScheduleScreen from '../screens/EduChildScheduleScreen'
import EduChildAttendanceScreen from '../screens/EduChildAttendanceScreen'
import EduChildGradesScreen from '../screens/EduChildGradesScreen'
import EduChildMealsScreen from '../screens/EduChildMealsScreen'
import EduChildBillsScreen from '../screens/EduChildBillsScreen'
import EduChildStudyPlansScreen from '../screens/EduChildStudyPlansScreen'
import EduFinanceScreen from '../screens/EduFinanceScreen'
import EduMealScreen from '../screens/EduMealScreen'
import EduScheduleScreen from '../screens/EduScheduleScreen'
import EduSchedulingScreen from '../screens/EduSchedulingScreen'
import UserArticlesScreen from '../screens/UserArticlesScreen'
import InvoicesScreen from '../screens/InvoicesScreen'
import PurchaseScreen from '../screens/PurchaseScreen'
import PublishAccountsScreen from '../screens/PublishAccountsScreen'
import PublishAnalyticsScreen from '../screens/PublishAnalyticsScreen'
import PublishCalendarScreen from '../screens/PublishCalendarScreen'
import PublishNewScreen from '../screens/PublishNewScreen'
import AgentCategoriesScreen from '../screens/AgentCategoriesScreen'
import LearnMapScreen from '../screens/LearnMapScreen'
import LearnReviewScreen from '../screens/LearnReviewScreen'
import KnowledgeBaseEditScreen from '../screens/KnowledgeBaseEditScreen'
import MemoryNewScreen from '../screens/MemoryNewScreen'
import VoiceSttScreen from '../screens/VoiceSttScreen'
/**
 * 跨端补屏批(2026-10-28):web→RN 功能缺口的承载屏。
 * 一律具名导入(这批宿主里两枚同时给了 default,具名是两边都成立的唯一写法)。
 */
import { AiWorkspaceProjectScreen } from '../screens/AiWorkspaceProjectScreen'
import { CourseHomeworkScreen } from '../screens/CourseHomeworkScreen'
import { EduGradeTrendScreen } from '../screens/EduGradeTrendScreen'
import { EduTeacherStudyPlanScreen } from '../screens/EduTeacherStudyPlanScreen'
import { KnowledgeEntryReadingScreen } from '../screens/KnowledgeEntryReadingScreen'
import { KnowledgeBaseListScreen } from '../screens/KnowledgeBaseListScreen'
import { LecturerListScreen } from '../screens/LecturerListScreen'
import { LecturerProfileScreen } from '../screens/LecturerProfileScreen'
import { NewsArticleScreen } from '../screens/NewsArticleScreen'
import { NewsCategoryScreen } from '../screens/NewsCategoryScreen'
import { SkillMarketDetailScreen } from '../screens/SkillMarketDetailScreen'
import { SkillMarketListScreen } from '../screens/SkillMarketListScreen'
import { SkillMarketPurchasesScreen } from '../screens/SkillMarketPurchasesScreen'
import ArticleEditScreen from '../screens/ArticleEditScreen'
import ArticleHotScreen from '../screens/ArticleHotScreen'
import AskEditScreen from '../screens/AskEditScreen'
import PlazaNewScreen from '../screens/PlazaNewScreen'
import BusinessCardEditScreen from '../screens/BusinessCardEditScreen'
import AiWorldCreateScreen from '../screens/AiWorldCreateScreen'
import MyPapersScreen from '../screens/MyPapersScreen'
import DistributionCompanyScreen from '../screens/DistributionCompanyScreen'
import { PrivacyScreen } from '../screens/PrivacyScreen'
import { AgreementScreen } from '../screens/AgreementScreen'
import { AboutScreen } from '../screens/AboutScreen'
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen'
import { StatusScreen } from '../screens/StatusScreen'
import { SignUpScreen } from '../screens/SignUpScreen'
import { CirclePostScreen } from '../screens/CirclePostScreen'
import { InvitationsScreen } from '../screens/InvitationsScreen'
import { LettersScreen } from '../screens/LettersScreen'
import { LetterChatScreen } from '../screens/LetterChatScreen'
import { SearchHistoryScreen } from '../screens/SearchHistoryScreen'
import { AiWorldDetailScreen } from '../screens/AiWorldDetailScreen'
import { AiWorldEditScreen } from '../screens/AiWorldEditScreen'
import { AiWorldFavoritesScreen } from '../screens/AiWorldFavoritesScreen'
import { EduAiHubScreen } from '../screens/EduAiHubScreen'
import { EduOutboundScreen } from '../screens/EduOutboundScreen'
import { EduTboxScreen } from '../screens/EduTboxScreen'
import { FinanceAiHubScreen } from '../screens/FinanceAiHubScreen'
import { EduAiVideoComposeScreen } from '../screens/EduAiVideoComposeScreen'
import { EduAiMarkingScreen } from '../screens/EduAiMarkingScreen'
import { PlanScreen } from '../screens/PlanScreen'
import { PlanDetailScreen } from '../screens/PlanDetailScreen'
import { PlanNewScreen } from '../screens/PlanNewScreen'
import { StudentCenterScreen } from '../screens/StudentCenterScreen'
import { MyCommentsScreen } from '../screens/MyCommentsScreen'
import { MyLessonsScreen } from '../screens/MyLessonsScreen'
import { MyResourcesScreen } from '../screens/MyResourcesScreen'
import { ArtifactsScreen } from '../screens/ArtifactsScreen'
import { ArtifactPreviewScreen } from '../screens/ArtifactPreviewScreen'
import { CloudRunsScreen } from '../screens/CloudRunsScreen'
import { OfflineRecordsScreen } from '../screens/OfflineRecordsScreen'
import { ToolsScreen } from '../screens/ToolsScreen'
import { PdfToolsHubScreen } from '../screens/PdfToolsHubScreen'
import { CompareScreen } from '../screens/CompareScreen'
import { UseCaseScreen } from '../screens/UseCaseScreen'
import { CompanyCapabilitiesScreen } from '../screens/CompanyCapabilitiesScreen'
import { CompanyDepartmentScreen } from '../screens/CompanyDepartmentScreen'
import { ProductsScreen } from '../screens/ProductsScreen'
import { ServicesScreen } from '../screens/ServicesScreen'
import { SponsorScreen } from '../screens/SponsorScreen'
import { AffiliatesScreen } from '../screens/AffiliatesScreen'
import { FreeAiScreen } from '../screens/FreeAiScreen'
import { NewsletterScreen } from '../screens/NewsletterScreen'
import { ExpertPacksScreen } from '../screens/ExpertPacksScreen'
import { ExpertPackDetailScreen } from '../screens/ExpertPackDetailScreen'
import { DownloadHubScreen } from '../screens/DownloadHubScreen'
import { OpenClawScreen } from '../screens/OpenClawScreen'
import { ResourceEditScreen } from '../screens/ResourceEditScreen'
import { GenUiAuditVerifyScreen } from '../screens/GenUiAuditVerifyScreen'
import { FunctionCatalogScreen } from '../screens/FunctionCatalogScreen'
import { SiteCoverageScreen } from '../screens/SiteCoverageScreen'
import { AgreementByTypeScreen } from '../screens/AgreementByTypeScreen'
import { LegalDocScreen } from '../screens/LegalDocScreen'
import { SupportScreen } from '../screens/SupportScreen'
import { TagsScreen } from '../screens/TagsScreen'
import { TagDetailScreen } from '../screens/TagDetailScreen'
import { TeamsScreen } from '../screens/TeamsScreen'
import { TeamWorkspaceScreen } from '../screens/TeamWorkspaceScreen'
import { WorkflowListScreen } from '../screens/WorkflowListScreen'
import { WorkflowDetailScreen } from '../screens/WorkflowDetailScreen'
import { WorkflowInstanceDetailScreen } from '../screens/WorkflowInstanceDetailScreen'
import { HelpScreen } from '../screens/HelpScreen'
import { FeedbackScreen } from '../screens/FeedbackScreen'
import { CustomerServiceScreen } from '../screens/CustomerServiceScreen'
import { EnterpriseScreen } from '../screens/EnterpriseScreen'
import { AnnouncementScreen } from '../screens/AnnouncementScreen'
import { ActivityScreen } from '../screens/ActivityScreen'
import { PromotionScreen } from '../screens/PromotionScreen'
import { ReferrerScreen } from '../screens/ReferrerScreen'
import { InviteScreen } from '../screens/InviteScreen'
import { QrCodeScreen } from '../screens/QrCodeScreen'
import { NotificationSettingsScreen } from '../screens/NotificationSettingsScreen'
import { NotificationDiagnosticsScreen } from '../screens/NotificationDiagnosticsScreen'
import { CourseFilterScreen } from '../screens/CourseFilterScreen'
import { LiveListScreen } from '../screens/LiveListScreen'
import { WorkflowsScreen } from '../screens/WorkflowsScreen'
import { AutomationsScreen } from '../screens/AutomationsScreen'
import { DashboardScreen } from '../screens/DashboardScreen'
// 人事部 · 考勤(RN 员工自助骨架,2026-11-09 立)
import HrAttendanceScreen from '../screens/HrAttendanceScreen'
import { SkillEarningsScreen } from '../screens/SkillEarningsScreen'
import { ExchangeRatesScreen } from '../screens/ExchangeRatesScreen'
import { VipCreditsScreen, VipEnterpriseScreen, VipRefundScreen } from '../screens/VipServiceScreen'
import { VipLicenseScreen } from '../screens/VipLicenseScreen'
import { DouyinWorkspaceScreen } from '../screens/DouyinWorkspaceScreen'
import { PluginMarketScreen } from '../screens/PluginMarketScreen'
import { DramaScreen } from '../screens/DramaScreen'
import { FundDataScreen } from '../screens/FundDataScreen'
import { StockAnalysisScreen } from '../screens/StockAnalysisScreen'
import { VoiceLibraryScreen } from '../screens/VoiceLibraryScreen'
import { AgentPlanProgressScreen } from '../screens/AgentPlanProgressScreen'
import { ScheduleTasksScreen } from '../screens/ScheduleTasksScreen'
import { HrSelfServiceScreen } from '../screens/HrSelfServiceScreen'
import { CouponScreen } from '../screens/CouponScreen'
import { PointsRecordScreen } from '../screens/PointsRecordScreen'
import { TaskCenterScreen } from '../screens/TaskCenterScreen'
import { CheckInScreen } from '../screens/CheckInScreen'
import { ScanLoginScreen } from '../screens/ScanLoginScreen'
import CheckinAssistantScreen from '../screens/CheckinAssistantScreen'
import AccountPoolScreen from '../screens/AccountPoolScreen'
import { RankingScreen } from '../screens/RankingScreen'
import { PromoteScreen } from '../screens/PromoteScreen'
import { DistributionScreen } from '../screens/DistributionScreen'
import { TradersScreen } from '../screens/TradersScreen'
import { TeamScreen } from '../screens/TeamScreen'
import { AgentReviewListScreen } from '../screens/AgentReviewListScreen'
import { AgentReviewDetailScreen } from '../screens/AgentReviewDetailScreen'
import { AgentStatScreen } from '../screens/AgentStatScreen'
import { AgentSettingScreen } from '../screens/AgentSettingScreen'
import { ApiSettingsScreen } from '../screens/ApiSettingsScreen'
import ModelEditScreen from '../screens/ModelEditScreen'
import CarteScreen from '../screens/CarteScreen'
import { CourseAnnexScreen } from '../screens/CourseAnnexScreen'
import { CourseResourceScreen } from '../screens/CourseResourceScreen'
import { CourseQAListScreen } from '../screens/CourseQAListScreen'
import { CourseQAAskScreen } from '../screens/CourseQAAskScreen'
import { LivePreviewScreen } from '../screens/LivePreviewScreen'
import { LivePlaybackListScreen } from '../screens/LivePlaybackListScreen'
import { OrderLogScreen } from '../screens/OrderLogScreen'
import { OrderTrackScreen } from '../screens/OrderTrackScreen'
import { RefundDetailScreen } from '../screens/RefundDetailScreen'
import { RefundHistoryScreen } from '../screens/RefundHistoryScreen'
import { PointRuleScreen } from '../screens/PointRuleScreen'
import { PointHistoryScreen } from '../screens/PointHistoryScreen'
import { VipLevelScreen } from '../screens/VipLevelScreen'
import { VipBenefitScreen } from '../screens/VipBenefitScreen'
import { VipCompareScreen } from '../screens/VipCompareScreen'
import { CertListScreen } from '../screens/CertListScreen'
import { CertApplyScreen } from '../screens/CertApplyScreen'
import { MessageSystemScreen } from '../screens/MessageSystemScreen'
import { MessageDirectScreen } from '../screens/MessageDirectScreen'
import { MessageGroupScreen } from '../screens/MessageGroupScreen'
import { AnnouncementDetailScreen } from '../screens/AnnouncementDetailScreen'
import { ActivityDetailScreen } from '../screens/ActivityDetailScreen'
import { FeedbackHistoryScreen } from '../screens/FeedbackHistoryScreen'
import { FeedbackDetailScreen } from '../screens/FeedbackDetailScreen'
import { SettingsAccountScreen } from '../screens/SettingsAccountScreen'
import { OrderDetailScreen } from '../screens/OrderDetailScreen'
import { CourseChapterScreen } from '../screens/CourseChapterScreen'
import { CourseCommentScreen } from '../screens/CourseCommentScreen'
import { CourseCatalogScreen } from '../screens/CourseCatalogScreen'
import { LiveChatScreen } from '../screens/LiveChatScreen'
import { LiveHostScreen } from '../screens/LiveHostScreen'
import { ChangePhoneScreen } from '../screens/ChangePhoneScreen'
import IncomeScreen from '../screens/IncomeScreen'
import { AgentDetailScreen } from '../screens/AgentDetailScreen'
import { AgentChatScreen } from '../screens/AgentChatScreen'
import { AgentMarketScreen } from '../screens/AgentMarketScreen'
import { CommunityScreen } from '../screens/CommunityScreen'
import { AgentCreateScreen } from '../screens/AgentCreateScreen'
import { AgentEditScreen } from '../screens/AgentEditScreen'
import { ArticleDetailScreen } from '../screens/ArticleDetailScreen'
import { ExamIntroScreen } from '../screens/ExamIntroScreen'
import { ShareLandingScreen } from '../screens/ShareLandingScreen'
import { ArticleListScreen } from '../screens/ArticleListScreen'
import { PostDetailScreen } from '../screens/PostDetailScreen'
import { PostCreateScreen } from '../screens/PostCreateScreen'
import { CircleDetailScreen } from '../screens/CircleDetailScreen'
import { CircleCreateScreen } from '../screens/CircleCreateScreen'
import { CircleMemberScreen } from '../screens/CircleMemberScreen'
import { CircleChatScreen } from '../screens/CircleChatScreen'
import { AskDetailScreen } from '../screens/AskDetailScreen'
import { AskCreateScreen } from '../screens/AskCreateScreen'
import { AskListScreen } from '../screens/AskListScreen'
import { NoteDetailScreen } from '../screens/NoteDetailScreen'
import { NoteCreateScreen } from '../screens/NoteCreateScreen'
import { NoteListScreen } from '../screens/NoteListScreen'
import { StudyPlanScreen } from '../screens/StudyPlanScreen'
import { StudyProgressScreen } from '../screens/StudyProgressScreen'
import { ExamResultScreen } from '../screens/ExamResultScreen'
import { ExamHistoryScreen } from '../screens/ExamHistoryScreen'
import { ExamQuestionScreen } from '../screens/ExamQuestionScreen'
import { CertDetailScreen } from '../screens/CertDetailScreen'
import { CertVerifyScreen } from '../screens/CertVerifyScreen'
import { MessageDetailScreen } from '../screens/MessageDetailScreen'
import { MessageChatScreen } from '../screens/MessageChatScreen'
import { NotificationListScreen } from '../screens/NotificationListScreen'
import { SearchScreen } from '../screens/SearchScreen'
import { HistoryScreen } from '../screens/HistoryScreen'
import { BookmarkScreen } from '../screens/BookmarkScreen'
import { ShareScreen } from '../screens/ShareScreen'
import { SharedDemoScreen } from '../screens/SharedDemoScreen'
import AigcCoverScreen from '../screens/AigcCoverScreen'
import AigcPublishScreen from '../screens/AigcPublishScreen'
import { LearnScreen } from '../screens/LearnScreen'
// SAG2 词法多跳检索工作台(2026-11-13 立,web /sag2 跨端对齐,共享屏 + api-client 数据腿)
import { Sag2Screen } from '../screens/Sag2Screen'
import NewsScreen from '../screens/NewsScreen'
import { PlazaScreen } from '../screens/PlazaScreen'
import { CompanyMainScreen } from '../screens/CompanyMainScreen'
import { CoursePlanetScreen } from '../screens/CoursePlanetScreen'
import { LearnDevelopScreen } from '../screens/LearnDevelopScreen'
import StudyIndexScreen from '../screens/StudyIndexScreen'
import { KnowledgePlanetScreen } from '../screens/KnowledgePlanetScreen'
import AccountCancelScreen from '../screens/AccountCancelScreen'
import { BusinessLicenseScreen } from '../screens/BusinessLicenseScreen'
import { IcpRecordScreen } from '../screens/IcpRecordScreen'
import { ModelRecordScreen } from '../screens/ModelRecordScreen'
import { UsageRulesScreen } from '../screens/UsageRulesScreen'
import { AppPermissionScreen } from '../screens/AppPermissionScreen'
import TokenValueScreen from '../screens/TokenValueScreen'
import AiGroupScreen from '../screens/AiGroupScreen'
import AiAssistantScreen from '../screens/AiAssistantScreen'
import AigcListScreen from '../screens/AigcListScreen'
import ModelPlazaScreen from '../screens/ModelPlazaScreen'
import type { AgentReviewListItem, RankingItem } from '@ihui/types'
import DeveloperScreen from '../screens/DeveloperScreen'
import BusinessCardScreen from '../screens/BusinessCardScreen'
import RecruitmentScreen from '../screens/RecruitmentScreen'
import DevEnterScreen from '../screens/DevEnterScreen'
import ModelIncomeScreen from '../screens/ModelIncomeScreen'
import AiCareerScreen from '../screens/AiCareerScreen'
import AssistantScreen from '../screens/AssistantScreen'
import ChangePwdScreen from '../screens/ChangePwdScreen'
import TopupSuccessScreen from '../screens/TopupSuccessScreen'
import TopupFailScreen from '../screens/TopupFailScreen'
import CategoryDetailScreen from '../screens/CategoryDetailScreen'
import RankingDetailScreen from '../screens/RankingDetailScreen'
import TeamDetailScreen from '../screens/TeamDetailScreen'
import DistributionOrderListScreen from '../screens/DistributionOrderListScreen'
import EarnCommissionScreen from '../screens/EarnCommissionScreen'
import StudyPublishScreen from '../screens/StudyPublishScreen'
import { MoreCourseScreen } from '../screens/MoreCourseScreen'
// H20 补齐:类型已声明但未注册的路由对应 Screen(此前 navigate 即崩)
import { CourseDetailScreen } from '../screens/CourseDetailScreen'
import { TeacherListScreen } from '../screens/TeacherListScreen'
import { TeacherDetailScreen } from '../screens/TeacherDetailScreen'
// P0(2026-09-04):购物车/支付结果(镜像 miniapp pages/cart、pages/pay/result,交易闭环)
import { CartScreen } from '../screens/CartScreen'
import { PayResultScreen } from '../screens/PayResultScreen'
// P1(2026-09-04):话题列表/详情 + 圈子广场(镜像 miniapp pages/topic/*、pages/circle/index,社区链路)
import { TopicListScreen } from '../screens/TopicListScreen'
import { TopicDetailScreen } from '../screens/TopicDetailScreen'
import { CircleIndexScreen } from '../screens/CircleIndexScreen'
import { VideoPlayerScreen } from '../screens/VideoPlayerScreen'
import { LiveDetailScreen } from '../screens/LiveDetailScreen'
import { OrderScreen } from '../screens/OrderScreen'
import SettingsScreen from '../screens/SettingsScreen'
import OnDeviceModelScreen from '../screens/OnDeviceModelScreen'
import { FavoritesScreen } from '../screens/FavoritesScreen'
import { FavoriteScreen } from '../screens/FavoriteScreen'
import { FollowScreen } from '../screens/FollowScreen'
import { SubscriptionsScreen } from '../screens/SubscriptionsScreen'
import { CertificateScreen } from '../screens/CertificateScreen'
import { MessageCenterScreen } from '../screens/MessageCenterScreen'
import { ProfileEditScreen } from '../screens/ProfileEditScreen'
import { ProfileAllFunctionsScreen } from '../screens/ProfileAllFunctionsScreen'
import { DevEnterCoverScreen } from '../screens/DevEnterCoverScreen'
import { PlazaCoverScreen } from '../screens/PlazaCoverScreen'
import { SetNeedScreen } from '../screens/SetNeedScreen'
import { SubPackageIndexScreen } from '../screens/SubPackageIndexScreen'
import AppTopupScreen from '../screens/AppTopupScreen'
// M3 补齐(2026-08-26):web 核心用户功能 → 移动端原生
import { KnowledgeBaseScreen } from '../screens/KnowledgeBaseScreen'
import { KnowledgeCreateScreen } from '../screens/KnowledgeCreateScreen'
import { KnowledgeDocScreen } from '../screens/KnowledgeDocScreen'
import { AiSkillScreen } from '../screens/AiSkillScreen'
import { AiSkillDetailScreen } from '../screens/AiSkillDetailScreen'
// M3 并行批次(2026-08-26)
import { MemoryScreen } from '../screens/MemoryScreen'
import { MemoryDetailScreen } from '../screens/MemoryDetailScreen'
import { AiWorldScreen } from '../screens/AiWorldScreen'
import { PublishScreen } from '../screens/PublishScreen'
// 手机→电脑远程控制入口(2026-12-05)
import { RemoteScreen } from '../screens/RemoteScreen'
import { RemoteControlScreen } from '../screens/RemoteControlScreen'
import { ImageGenHistoryScreen } from '../screens/ImageGenHistoryScreen'
import { ImageGenCreateScreen } from '../screens/ImageGenCreateScreen'
// M3 第三批(2026-09-05):规范模板库 + 自媒体助手 + 上下文概览 + 文档转 Markdown
import { SpecScreen } from '../screens/SpecScreen'
import { SelfMediaScreen } from '../screens/SelfMediaScreen'
import { ContextScreen } from '../screens/ContextScreen'
import { PdfToolsScreen } from '../screens/PdfToolsScreen'
// M4.1(2026-08-26):Web 功能门户 + RAG 知识库 + 子智能体(双端功能矩阵 P0/P1 补齐)
import { KnowledgeRagScreen } from '../screens/KnowledgeRagScreen'
import { SubagentsScreen } from '../screens/SubagentsScreen'
// 派发详情屏在此前一直是"有屏未挂"：SubagentsScreen 点卡片会 navigate 到这里，
// 而 RootStack 没有这一格，运行时直接抛 "action NAVIGATE was not handled"。
import { SubagentDispatchDetailScreen } from '../screens/SubagentDispatchDetailScreen'
import { McpStoreScreen } from '../screens/McpStoreScreen'
import { ConnectorsScreen } from '../screens/ConnectorsScreen'
import { RepoWikiScreen } from '../screens/RepoWikiScreen'
import { TeamKnowledgeScreen } from '../screens/TeamKnowledgeScreen'
import { TeamMemoryScreen } from '../screens/TeamMemoryScreen'
import { AgentRuntimeScreen } from '../screens/AgentRuntimeScreen'
import { DeepResearchScreen } from '../screens/DeepResearchScreen'
import { ResourcesScreen } from '../screens/ResourcesScreen'
import { WorkspaceScreen } from '../screens/WorkspaceScreen'
// D28 多端同步(2026-09-21):外部会话导入(对应 web 端 /settings/import 会话导入 Tab)
import { ConversationImportScreen } from '../screens/ConversationImportScreen'
// A2(2026-11-05):AI 会话历史 —— RN 侧真消费共享屏
import { ConversationHistoryScreen } from '../screens/ConversationHistoryScreen'
// P3 侧边栏收敛:教育/交易/社区域入口二级屏
import DomainHubScreen from '../screens/DomainHubScreen'
import type { DomainKey } from './domain-hub'

/**
 * Vip 弹窗分支类型(对齐 Uniapp vip_info/index.vue onLoad options.type 行 59-75):
 * - 'IntroducePopup'   会员权益介绍(index 变体)
 * - 'IntroducePopups'  操盘手权益介绍(indexs 变体,按 uuid 取价)
 * - 'IntroducePopups1' 操盘手权益介绍(indexs 变体,按 token 取价)
 * - 'PrivateAdvisory'  私事会(私董会)权益介绍
 * - 'levelPopup'       会员等级介绍(levelIndex 变体)
 */
export type VipPopupType =
  'IntroducePopup' | 'IntroducePopups' | 'IntroducePopups1' | 'PrivateAdvisory' | 'levelPopup'

export type RootStackParamList = {
  Login: undefined
  // PC 端 App 扫码登录的移动端确认屏(扫码 → /auth/qr/confirm)
  ScanLogin: undefined
  Main: NavigatorScreenParams<MainStackParamList>
  Home: undefined
  // P3 侧边栏收敛:教育/交易/社区域入口二级屏,params.domain 指定域单源(navigation/domain-hub)
  DomainHub: { domain: DomainKey }
  // 对齐 Uniapp 跳 chat 传参(conversationId/title/modelName/modelId/remark),其余 12 参数中关键项已覆盖;
  // 2026-12-03:modelId 已被 ChatScreen 消费为初始模型,首页选中的号池模型不再回落到平台默认。
  Chat: {
    conversationId?: string
    title?: string
    modelName?: string
    modelId?: string
    remark?: string
    /**
     * D28 补齐层(2026-10-03):进入后自动把这段文字作为**本会话的下一条用户消息**发出。
     *
     * 唯一用途是导入页「用场景分析」—— 分析指令必须落在**那个导入会话**里,
     * 历史里的导入记录才是本轮上下文(与 web 端 draftInput + draftAutoSend 同一判据)。
     * 走既有 `send(overrideText)` 出口(登录/VIP/流式校验齐全),不新造 LLM 调用链。
     */
    autoSendPrompt?: string
    /**
     * 2026-10-16 录音消息(HomeScreen 大输入框入口):进入后把这条已上传的录音
     * 作为**本会话首条用户消息**发出,渲染为可回听的语音气泡。
     * url = 上传后的公开地址;durationSec = 录音时长(秒,气泡显示用)。
     */
    autoSendVoice?: { url: string; durationSec: number }
  }
  /** 聊天工作台(web /chat/workbench 的移动端承载,2026-10-29 立) */
  ChatWorkbench: undefined
  Workflows: undefined
  Automations: { id?: string }
  Dashboard: undefined
  /** 人事部 · 考勤(RN 员工自助骨架,2026-11-09 立) */
  HrAttendance: { employeeId?: string; departmentId?: string } | undefined
  FundData: undefined
  Drama: undefined
  PluginMarket: undefined
  DouyinWorkspace: undefined
  VipCredits: undefined
  VipEnterprise: undefined
  VipRefund: undefined
  VipLicense: undefined
  ExchangeRates: undefined
  SkillEarnings: undefined
  StockAnalysis: undefined
  VoiceLibrary: undefined
  AgentPlanProgress: undefined
  ScheduleTasks: undefined
  HrSelfService: { tab?: 'payroll' | 'leave' | 'perf' | 'training' | 'expense' } | undefined
  CourseDetail: { id: string }
  VideoPlayer: {
    courseId: string
    lessonId: string
    title?: string
    videoUrl?: string
  }
  LiveDetail: { id: string }
  Order: undefined
  Wallet: undefined
  Settings: undefined
  OnDeviceModel: undefined
  Favorites: undefined
  // Following(2026-09-04 收敛):功能为 Follow 子集,路由删除,菜单入口并入 Follow
  Subscriptions: undefined
  Agent: undefined
  Register: undefined
  OrderRefund: undefined
  Payment: undefined
  /**
   * Vip 会员页(对齐 Uniapp vip_info/index.vue onLoad options.type 五分支):
   * params 可选 —— 无 type 时走默认进入行为;有 type 时直接打开对应介绍弹窗。
   * 五个 type 取值与历史 vip_info/index.vue 行 59-75 逐一对应。
   */
  Vip: { type?: VipPopupType } | undefined
  ReferralCenter: undefined
  Certificate: undefined
  Follow: undefined
  Favorite: undefined
  MessageCenter: { type?: string } | undefined
  ProfileEdit: undefined
  /** 「我的」页长尾入口收口页(首页九宫格只留高频,低频功能在此分组折叠 + 搜索) */
  ProfileAllFunctions: undefined
  AIMultimodal: undefined
  CourseEnroll: undefined
  LivePlayback: { id?: string } | undefined
  Note: undefined
  StudyRecord: undefined
  Exam: undefined
  CourseFilter: undefined
  LiveList: undefined
  Coupon: undefined
  PointsRecord: undefined
  TaskCenter: undefined
  CheckIn: undefined
  CheckinAssistant: undefined
  AccountPool: undefined
  Ranking: undefined
  Promote: undefined
  Distribution: undefined
  Traders: undefined
  Team: undefined
  // Finance(2026-09-04 收敛):仅 /wallet/balance 余额概览,与 Wallet 重叠,路由删除,入口并入 Wallet
  Withdraw: undefined
  BankCard: undefined
  RealNameAuth: undefined
  IdentityVerify: undefined
  SecuritySettings: undefined
  SettingsActivity: undefined
  MemberSettings: undefined
  MemberDashboard: undefined
  MyAgents: undefined
  /** AI 总管:整个应用里唯一的"总入口",能调度/新增/删除其余智能体 */
  Master: { prefill?: string; prefillToken?: number } | undefined
  /** 总管派出去的运行账本（只读列表，2026-12-09 立） */
  MasterTasks: undefined
  /** 总管要动你东西前的审批单（逐字输名批准，2026-12-09 立） */
  MasterApprovals: undefined
  /** 这次总管对话真正落盘的产物（2026-12-09 立） */
  MasterArtifacts: { sessionId: string }
  /** 全员体检（2026-12-16 立）：与 Web 驾驶舱同一份体检结论 */
  MasterHealth: undefined
  /** 组织视图与单只履历（2026-12-16 立）：统一清单按体系→角色分组，点开看最近运行 */
  MasterOrg: undefined
  /** 定时任务（2026-12-16 立）：总管提醒/到点派活的移动端管理屏 */
  MasterSchedule: undefined
  /** 一人公司 · 经营账本（2026-12-17 立）：与 Web 驾驶舱同一份账本判据 */
  MasterLedger: undefined
  /** 一人公司 · 扩编（2026-12-17 立）：现成班组补岗 + 一句话自动拆岗位 */
  MasterExpand: undefined
  /** 一人公司 · 变现路径（2026-12-17 立）：上架草案 / 检查清单 / 预填上架页 / 跟进提醒 */
  MasterMonetize: undefined
  /** 协作团队（2026-12-17 立）：建队 / 拉智能体 / 团队通讯与直接派单 */
  MasterTeams: undefined
  /** 子智能体单聊（2026-12-16 立）：直接问某只智能体，不派单不改配置 */
  MasterAgentChat: { agentId: string; name?: string }
  PersonalHub: undefined
  SecurityCenter: undefined
  ApiKeys: undefined
  /** G1 跨设备互联用户面:设备列表/配对码/委派会话/任务状态 */
  Devices: undefined
  /** E1 审批收件箱:「我的待决策」列表,条目深链回源会话 */
  PendingDecisions: undefined
  DataRights: undefined
  ConnectedAccounts: undefined
  Usage: undefined
  ChatTemplates: undefined
  ImageGenGallery: undefined
  ImageGenTemplates: undefined
  KnowledgeRagManage: undefined
  Addresses: undefined
  WrongQuestions: undefined
  Points: undefined
  Groups: undefined
  UserFans: undefined
  UserPublic: { userId: string }
  LlmSettings: undefined
  EduShop: undefined
  DeveloperLimits: undefined
  DeveloperWebhooks: undefined
  DeveloperNotifications: undefined
  DeveloperSettings: undefined
  ForgotPassword: undefined
  DeveloperConversations: undefined
  ModelsPrompts: undefined
  ModelsPricing: undefined
  Assets: undefined
  MyApps: undefined
  AppSquare: undefined
  GenAppView: {
    appId?: string
    code?: string
    title?: string
    pagePath?: string
  }
  GenAppData: {
    appId: string
    collectionKey: string
    title?: string
    collectionName?: string
  }
  GenAppSettings: { appId: string; title?: string }
  CapabilityMarket: undefined
  RecruitmentDetail: { id: string; title?: string }
  CapabilityAppView: { appId: string; title?: string }
  Forbidden: undefined
  FeatureCenter: undefined
  FeatureCenterList: { section: string; title?: string }
  WithdrawalRecords: { title?: string }
  ChatSettings: undefined
  EduAiVoice: undefined
  ExamSignUp: undefined
  VideoTasks: undefined
  KnowledgeGraph: undefined
  SubagentDispatchCreate: undefined
  PublishAiDraft: undefined
  LearnTopics: undefined
  EduHomeworkManagement: undefined
  EduCanteenProcurement: undefined
  EduHistory: undefined
  EarningsHub: undefined
  A2AConsole: undefined
  AiPersonas: undefined
  AiOrchestration: undefined
  TenantApps: undefined
  McpProjects: undefined
  AgentTimeline: undefined
  ModelsEval: undefined
  AgentKanban: undefined
  AgentCanvas: undefined
  ReaCapabilities: undefined
  Playground: undefined
  ComputerUse: undefined
  AdminConsole: { section?: AdminSection; route?: string } | undefined
  DeveloperConsole: { section?: DeveloperSection } | undefined
  EcosystemHub: undefined
  Forge: undefined
  FigmaImport: undefined
  OauthPlatform: undefined
  Docs: { slug?: string; blogSlug?: string } | undefined
  Onboarding: undefined
  AvailableChannels: undefined
  ChannelStatus: undefined
  EduAttendance: undefined
  EduMyAttendance: undefined
  EduAttendanceQr: undefined
  EduLeave: undefined
  EduAttendanceScan: undefined
  EduGrades: undefined
  EduParent: undefined
  EduParentBind: undefined
  EduEnrollment: undefined
  EduChildSchedule: { childId: string }
  EduChildAttendance: { childId: string }
  EduChildGrades: { childId: string }
  EduChildMeals: { childId: string }
  EduChildBills: { childId: string }
  EduChildStudyPlans: { childId: string }
  EduFinance: undefined
  EduMeal: undefined
  EduSchedule: undefined
  EduScheduling: undefined
  UserArticles: undefined
  Invoices: undefined
  Purchase: undefined
  PublishAccounts: undefined
  PublishAnalytics: undefined
  PublishCalendar: undefined
  PublishNew: undefined
  AgentCategories: undefined
  LearnMap: undefined
  LearnReview: undefined
  KnowledgeBaseEdit: { id?: string } | undefined
  MemoryNew: undefined
  VoiceStt: undefined
  ArticleEdit: { id?: string } | undefined
  ArticleHot: undefined
  AskEdit: { id?: string } | undefined
  /** 广场从一级 tab 降为社区内二级页；页面与 /plaza 路径保留。 */
  Plaza: undefined
  PlazaNew: undefined
  BusinessCardEdit: { id?: string } | undefined
  AiWorldCreate: undefined
  MyPapers: undefined
  DistributionCompany: undefined
  Privacy: undefined
  Agreement: undefined
  About: undefined
  Status: undefined
  SignUp: undefined
  CirclePost: { circleId?: string; circleName?: string } | undefined
  Invitations: undefined
  Letters: undefined
  LetterChat: { memberId: string; memberName: string }
  NewsCategory: { id: string }
  SearchHistory: undefined
  AiWorldDetail: { id: string }
  AiWorldEdit: { id: string }
  AiWorldFavorites: undefined
  EduAi: { tab?: 'aigc' | 'cert' | 'courses' | 'policy' } | undefined
  EduOutbound: undefined
  EduTbox: undefined
  /** 财务部板块(RP-46 镜像,2026-11-12):AI 一键代账/一键报税/平台自动化发起台。 */
  FinanceAi: undefined
  EduAiVideoCompose: undefined
  /** AI 拍照批改(web /edu-ai/marking):作业拍照 → 多模态批改,不提供手工打分。 */
  EduAiMarking: undefined
  Plan: undefined
  PlanDetail: { id: string }
  PlanNew: undefined
  Student: undefined
  MyComments: undefined
  MyLessons: undefined
  MyResources: undefined
  Artifacts: undefined
  ArtifactPreview: { artifactId: string; name: string }
  CloudRun: undefined
  OfflineRecords: undefined
  Tools: undefined
  PdfToolsHub: { tab?: 'merge' | 'split' | 'watermark' | 'convert' } | undefined
  /** 产品对比（对齐 web /compare 与 /compare/ihui-vs-* 35 条路由）。 */
  Compare: { competitor?: string } | undefined
  /** AI 用例（对齐 web /use-cases 索引与 4 个用例子页）。 */
  UseCase:
    | {
        useCaseId?: string
      }
    | undefined
  /** 全公司能力库（对齐 web /company/capabilities；`deptId` 用于从部门详情进来时预选）。 */
  CompanyCapabilities: { deptId?: string } | undefined
  /** 部门详情（对齐 web /company/departments/[dept]）。 */
  CompanyDepartment: { deptId?: string } | undefined
  /** 数字产品商店（对齐 web /products）。 */
  Products: undefined
  /** 专业服务（对齐 web /services；询价表单跳 web）。 */
  Services: undefined
  /** 赞助（对齐 web /sponsor）。 */
  Sponsor: undefined
  /** 推荐 AI 工具（对齐 web /resources/affiliates）。 */
  Affiliates: undefined
  /** 免费开始用 AI（对齐 web /free-ai）。 */
  FreeAi: undefined
  /** 订阅简报（对齐 web /newsletter；表单在端内真能提交）。 */
  Newsletter: undefined
  /** Beta 内测报名（对齐 web /play-beta）。 */
  /** 专家包列表（对齐 web /ecosystem/expert-packs）。 */
  ExpertPacks: undefined
  /** 专家包详情（对齐 web /ecosystem/expert-packs/[slug]；认不出的 slug 渲染"未找到"态）。 */
  ExpertPackDetail: { slug: string }
  /** 下载中心（对齐 web /download/[platform]；版本与安装包读 /downloads.json 运行期出口）。 */
  DownloadHub: undefined
  /** OpenClaw 网关介绍（对齐 web /models/openclaw）。 */
  OpenClaw: undefined
  /** 资源新建/编辑（对齐 web /resources/edit）；不传 id 即新建。 */
  ResourceEdit: { id?: string } | undefined
  /** 生成式 UI 审计导出包公开验签（对齐 web /gen-ui-audit-verify）。 */
  GenUiAuditVerify: undefined
  FunctionCatalog: undefined
  SiteCoverage: undefined
  AgreementByType: { type: string }
  LegalDoc:
    | {
        doc?: 'terms' | 'usagePolicy' | 'supportedRegions' | 'serviceSpecificTerms'
      }
    | undefined
  Support: undefined
  Tags: undefined
  TagDetail: { slug: string }
  Teams: undefined
  TeamWorkspace: { teamId: string }
  WorkflowList: undefined
  WorkflowDetail: { id: string }
  WorkflowInstanceDetail: { id: string }
  Help: undefined
  Feedback: undefined
  CustomerService: undefined
  Enterprise: undefined
  Announcement: undefined
  Activity: undefined
  Promotion: undefined
  Referrer: undefined
  Invite: undefined
  QrCode: undefined
  NotificationSettings: undefined
  NotificationDiagnostics: undefined
  AgentReviewList: undefined
  AgentReviewDetail: { item: AgentReviewListItem }
  AgentStat: undefined
  AgentSetting: undefined
  Carte: undefined
  ApiSettings: undefined
  ModelEdit: { agentId?: string } | undefined
  CourseAnnex: undefined
  CourseResource: undefined
  CourseQAList: undefined
  CourseQAAsk: undefined
  LivePreview: { id: string }
  LivePlaybackList: undefined
  OrderLog: undefined
  OrderTrack: undefined
  RefundDetail: { id: string }
  RefundHistory: undefined
  PointRule: undefined
  PointHistory: undefined
  VipLevel: { id: string }
  // nav-B:跨端逻辑名 pages/vip/upgrade 在 RN 的落点,复用 VipLevel 壳(同一屏,参数契约一致)
  VipUpgrade: { id: string }
  VipBenefit: undefined
  VipCompare: undefined
  CertList: undefined
  CertApply: undefined
  MessageSystem: undefined
  MessageDirect: undefined
  MessageGroup: undefined
  AnnouncementDetail: { id: string }
  // 后端活动详情是 GET /activities/:slug(按 slug 查)。id 保留为必填(路由表
  // ui-routes.generated 的 requiredParams 仍是 id),slug 由列表页一并带出;
  // 详情屏优先用 slug,老调用方只传 id 时回退 id —— 不至于直接跳出「活动不存在」。
  ActivityDetail: { id: string; slug?: string }
  FeedbackHistory: undefined
  FeedbackDetail: { id: string }
  SettingsAccount: undefined
  OrderDetail: { id: string }
  CourseChapter: { courseId: string }
  CourseComment: { courseId: string }
  CourseCatalog: { courseId: string }
  LiveChat: { liveId: string }
  LiveHost: undefined
  ChangePhone: { uuid: string }
  Income: undefined
  AgentDetail: { id: string }
  AgentChat: { agentId: string; name: string }
  AgentMarket: undefined
  Community: undefined
  AgentCreate:
    | {
        /** 带草案来上架：名称与简介直接填好，整份草案文案（备注）一并带入提示 */
        prefill?: { name?: string; description?: string; remark?: string }
      }
    | undefined
  AgentEdit: { id: string }
  ArticleDetail: { id: string }
  ArticleList: undefined
  PostDetail: { id: string }
  PostCreate: {
    circleId?: string
    topicId?: string
    topicName?: string
    onPickTopic?: (name: string) => void
  }
  CircleDetail: { id: string }
  CircleCreate: { topicId?: string; topicName?: string } | undefined
  CircleMember: { circleId: string }
  CircleChat: { circleId: string; name: string }
  AskDetail: { id: string }
  AskCreate: undefined
  AskList: undefined
  NoteDetail: { id: string }
  NoteCreate: { courseId?: string }
  NoteList: undefined
  StudyPlan: undefined
  StudyProgress: undefined
  ExamResult: { id: string }
  // nav-B:考试记录详情(ExamHistory 列表条目落点),复用 ExamResult 壳,参数为记录 id
  ExamDetail: { id: string }
  ExamHistory: undefined
  ExamQuestion: { examId: string }
  // 门 301 还账(2026-11-06):试卷介绍屏 RN 腿,入口由 ExamScreen「开始考试」进入
  ExamIntro: { id: string }
  CertDetail: { id: string }
  CertVerify: { certNo?: string }
  MessageDetail: { id: string }
  MessageChat: { peerId: string; name: string }
  NotificationList: undefined
  Search: { q?: string } | undefined
  History: undefined
  Bookmark: undefined
  Share: undefined
  // 门 301 还账(2026-11-06):分享落地页 RN 腿,入口为 web 分享链接 h5/share/:code deep link
  ShareLanding: { code: string }
  SharedDemo: undefined
  // 2026-12-06 去冗余:Recharge 合并进 AppTopup(两者同组件同参数,Recharge 原为钱包页占位名)。
  AigcCover: { id: string; title: string }
  AigcPublish: undefined
  // H10-H18 新增路由(复刻 Uniapp 缺失页面)
  Learn: undefined
  /** 课程列表（从 MainTabs 下移为 RootStack 屏，TabBar 无对应可见 tab） */
  Course: undefined
  /** 直播列表（从 MainTabs 下移为 RootStack 屏，TabBar 无对应可见 tab） */
  Live: undefined
  CoursePlanet: undefined
  LearnDevelop: undefined
  StudyIndex: undefined
  KnowledgePlanet: undefined
  AccountCancel: undefined
  BusinessLicense: undefined
  IcpRecord: undefined
  ModelRecord: undefined
  UsageRules: undefined
  AppPermission: undefined
  TokenValue: undefined
  AiGroup: undefined
  AiAssistant: { agentId?: string; title?: string } | undefined
  AigcList: undefined
  ModelPlaza: undefined
  Developer: { id: string }
  // 2026-12-11:补 | undefined —— BusinessCardScreen 自身按 route.params?.userId 分支
  // (无 id 走管理态),「全部功能→社交」的「我的名片」就是无参进入,原类型只允许带对象。
  BusinessCard: { userId?: string } | undefined
  Recruitment: undefined
  DevEnter: undefined
  ModelIncome: { agentId?: string }
  AiCareer: undefined
  // 2026-09-05:Assistant 重写为对齐 Uniapp pagesA/assistant/index.vue 的 IM 聊天室(列表/聊天两态),roomId 等参数可选兼容旧调用
  Assistant:
    | {
        roomId?: string
        roomName?: string
        receiverUuid?: string
        avatar?: string
      }
    | undefined
  ChangePwd: undefined
  TopupSuccess: { amount: number; orderId: string }
  TopupFail: { reason?: string }
  CategoryDetail: { categoryId: string; title: string }
  // 2026-08-21:列表页透传完整 RankingItem(对齐原版 onLoad options.data),item 可选兼容旧调用
  RankingDetail: { id: string; item?: RankingItem }
  TeamDetail: { memberId: string }
  DistributionOrderList: undefined
  EarnCommission: undefined
  StudyPublish: undefined
  // H19 新增路由(对齐 Uniapp pagesA 缺失页面)
  MoreCourse: undefined
  DevEnterCover: undefined
  PlazaCover: undefined
  SetNeed: undefined
  SubPackageIndex: undefined
  AppTopup: undefined
  // M3 补齐(2026-08-26)
  KnowledgeBase: undefined
  KnowledgeCreate: undefined
  KnowledgeDoc: { id: number; title: string }
  AiSkill: undefined
  AiSkillDetail: { id: string; name: string }
  /**
   * 跨端补屏批(2026-10-28)—— web 已有、RN 此前零承载的 10 条功能缺口。
   * 参数形状由宿主 `route.params` 的取用处反推(见各宿主头注),不猜。
   */
  AiWorkspaceProject: { id: string }
  CourseHomework: { id: string }
  EduGradeTrend: { studentId: string }
  EduTeacherStudyPlan: undefined
  KnowledgeEntryReading: { id: string }
  KnowledgeBaseList: undefined
  LecturerList: undefined
  LecturerProfile: { id: string }
  NewsArticle: { id: string }
  SkillMarketDetail: { name: string }
  SkillMarketList: undefined
  SkillMarketPurchases: undefined
  // M3 并行批次(2026-08-26)
  Memory: undefined
  MemoryDetail: { id: string }
  AiWorld:
    | {
        tab?: 'tools' | 'apps' | 'news' | 'papers' | 'projects' | 'rankings' | 'benchmark'
      }
    | undefined
  Publish: undefined
  ImageGenHistory: undefined
  ImageGenCreate: undefined
  // M3 第三批(2026-09-05):规范/自媒体/上下文/文档转 Markdown
  Spec: undefined
  SelfMedia: { tab?: string } | undefined
  Context: undefined
  PdfTools: undefined
  // 手机→电脑远控画面：只此一屏，通用 WebView 路由已摘除（禁止内嵌自有业务页）
  RemoteControl: { url: string; title?: string; immersive?: boolean }
  // 手机→电脑远程控制入口：原生设备列表，点进去用 WebView 承载 web /remote
  Remote: undefined
  // P2-4(2026-09-02):AI 对话 / 工具 WebView 承载屏(复用 web /chat,补齐工具能力)
  // M4.1(2026-08-26):Web 功能门户 + RAG 知识库 + 子智能体
  KnowledgeRag: undefined
  // SAG2 词法多跳检索工作台(2026-11-13 立,web /sag2 跨端对齐)
  Sag2: undefined
  Subagents: undefined
  /** 派发详情(SubagentsScreen 点卡片进入)。此前只存在于屏文件,未进参数表 ⇒ 三处 TS 报错 + 运行期导航未处理。 */
  SubagentDispatchDetail: { id: string }
  McpStore: undefined
  Connectors: undefined
  RepoWiki: undefined
  TeamKnowledge: undefined
  TeamMemory: undefined
  AgentRuntime: undefined
  DeepResearch: undefined
  Resources: undefined
  Workspace: undefined
  // P0(2026-09-04):讲师列表/详情(镜像 miniapp pages/teacher/*,课程交易链路)
  TeacherList: undefined
  TeacherDetail: { id: string }
  // P0(2026-09-04):购物车/支付结果(镜像 miniapp pages/cart、pages/pay/result,交易闭环)
  // PayResult 参数对齐小程序 ?orderNo=(getPaymentOrderDetail 轮询查询)
  Cart: undefined
  PayResult: { orderNo: string }
  // P1(2026-09-04):话题/圈子广场(镜像 miniapp pages/topic/*、pages/circle/index)。
  // TopicList from='create' 时经 onPickTopic 回调回传所选话题名(替代小程序 eventCenter)
  TopicList: { from?: string; onPickTopic?: (name: string) => void } | undefined
  TopicDetail: { id: string }
  CircleIndex: undefined
  // D28 多端同步(2026-09-21):外部会话导入入口(设置页 → 会话导入屏)
  ConversationImport: undefined
  // A2(2026-11-05):AI 会话历史共享屏的 RN 入口
  ConversationHistory: undefined
}

// MainStackParamList / MainTabKey / mainScreenForTab 已提取到 tab-utils.ts,
// 避免 RootNavigator ↔ screen 的 require cycle。此处 re-export 保持向后兼容。
import type { MainStackParamList } from './tab-utils'
export { mainScreenForTab, type MainTabKey } from './tab-utils'

const RootStack = createNativeStackNavigator<RootStackParamList>()
// Main 用隐藏 tab bar 的 Bottom Tabs 而非 Stack:
// Stack 不支持 navigate('Main', { screen: X }) 嵌套参数(state-based navigators 专属),
// 之前 29 处 Drawer/回主页跳转全部被静默忽略(LogBox 警告 "couldn't be applied to the navigator")。
// 历史项目 Uniapp customTabBar 本就是 v-if="false"(无底部栏,靠 Drawer reLaunch 切换),
// 此处 tabBarStyle 隐藏保持视觉一致,同时获得 Tab 的 state-based 嵌套跳转能力。
const MainTabs = createBottomTabNavigator<MainStackParamList>()

function MainNavigator() {
  return (
    <MainTabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
        // scene 背景兜底:悬浮 TabBar 留边处,根节点透明的屏(ProfileScreen 等 Fragment 根)
        // 原本会露出原生窗口黑底(#000000 splash);取浅色 surface.bg 与各页内容底色一致。
        // 主 tab 页均为静态浅色 token 渲染,暗色主题全量落地时再随主题切换。
        sceneStyle: { backgroundColor: tokens.surface.bg },
        // Tab 切换淡入(2026-12-12 全链路动效):bottom-tabs v7 原生支持,默认 none 是硬切。
        // 只做 fade 不做 shift —— 底栏是自绘悬浮条,横移会与条上指示器错位。
        animation: 'fade',
        lazy: false,
      }}
    >
      <MainTabs.Screen name="AiMain" component={AgentScreen} />
      <MainTabs.Screen name="HomeMain" component={CommunityMainScreen} />
      <MainTabs.Screen name="CompanyMain" component={CompanyMainScreen} />
      <MainTabs.Screen name="NewsMain" component={NewsScreen} />
      <MainTabs.Screen name="ProfileMain" component={ProfileScreen} />
    </MainTabs.Navigator>
  )
}

/**
 * AI 对话操控本端的挂载点(2026-09-21 立,agent-control 端侧桥接)。
 *
 * 只挂在已登录分支:桥接的登录态就是它自己这一份 —— 登出即随分支卸载断连、停保活 timer,
 * 不留"store 已清但连接还在"的窗口。渲染 null,不参与任何布局。
 */
function UiControlBridgeLayer({ token }: { token: string | null }) {
  useUiControlBridge({ token })
  return null
}

/** PushBanner 自动收起时长(ms)。显式传入,不依赖组件的默认值。 */
const PUSH_BANNER_DURATION_MS = 5000

function RootNavigatorInner() {
  const { token, ready } = useAuth()
  const ws = useNotificationWebSocket(token)
  const { t } = useI18n()
  const insets = useSafeAreaInsets()
  const {
    setConnected,
    addFromWs,
    notifications,
    visible: panelVisible,
    setVisible,
  } = useNotificationStore()

  /**
   * 会话彻底失效的出口(2026-09-27 真机定案,VC49→VC52 四轮装机量出来的)。
   *
   * 注册点必须在这里而不是 `lib/token.ts` 的 initApi:`stores/auth-store.ts` 反向 import
   * 本模块的 tokenStore,在 token.ts 里 import 它就是模块环(理由另见 token.ts 顶部注释)。
   *
   * 两步动作,顺序**不能反**:
   * 1. **先跳** —— `Login` 现在两个分支都注册着,跳转同步可达,不依赖任何异步成功。
   * 2. **再尽力结束会话** —— `expireAuth()` 清 store + 持久化凭据,但**不落**登出标记
   *    (服务端判死 ≠ 用户主动退出;记住的账密要能在下一次冷启动自动登录)。它失败或被
   *    卡住都不该让用户回不到登录页,所以它的结果只影响日志,不影响第 1 步。给它一个有界等待:
   *    超时不报错也不重试,只喊出来(静默的"应该已经清了吧"正是本仓记过最多次的失效形态)。
   *
   * `!token` 时静默返回是幂等而非吞失败:未登录分支本来就挂着 Login。
   */
  useEffect(() => {
    setUnauthorizedHandler((ctx) => {
      if (!token) return
      // 后台心跳/能力上报的 401 只告警,不得由后台请求裁定整个会话失效。
      // 「我的」页统计接口 401 同理:它只影响该页数字,无权把整场会话判死
      // (2026-11-30 真机:该接口 401 触发 expireAuth,连带清 token,整页跳登录)。
      if (
        ctx.url.includes('/api/agent-control/') ||
        ctx.url.includes('/api/statistics/user-center')
      ) {
        log.warn(`[rn-auth] 非会话级 401 已隔离,不结束会话(来源 ${ctx.method} ${ctx.url})`)
        return
      }
      /**
       * 非本站(绝对外链/其它域名)的 401 无权裁定本机会话 —— 2026-12-10 真机取证。
       *
       * 病灶:`agent-registry` 用绝对地址打生产域 `https://aizhs.top/...`,而不走本机
       * `API_BASE_URL`;开发机签发的 token 在那边必然 401,这个 401 却走了同一个全局出口,
       * 结果是**整场会话被清、人直接被踢回登录页**(日志:`会话失效 → 打开登录页(来源 GET
       * https://aizhs.top/api/agent-registry/runs?...)`)。同一份凭据没被本站否定就不算失效;
       * 跨域请求自己失败自己报错,不许一票否决本机登录态。
       */
      if (/^https?:\/\//i.test(ctx.url) && !ctx.url.startsWith(API_BASE_URL)) {
        log.warn(`[rn-auth] 跨站请求 401 已隔离,不结束本机会话(来源 ${ctx.method} ${ctx.url})`)
        return
      }
      /**
       * 2026-12-08 机主定案(李总:"登录态绝不允许再自己掉")——reuse 不等于会话失效。
       *
       * 病灶:`/auth/refresh` 被服务端判 reuse(`REFRESH_TOKEN_REUSED`)时返回 401,
       * 旧逻辑立刻把整场会话判死并打开登录页。但 reuse 证明的只是"这条 refresh 链
       * 被别的上下文抢先轮转/被判泄漏",**本机 access token 仍在有效期内时业务请求
       * 照常能过**(access 30 天)。此时打开登录页 = 用着用着被莫名踢下线。
       * 判据(三条件同时成立才保留):
       *   ① 服务端明确给了 reuse 机器码;② 本机 access 仍在有效期内(留 60s 余量);
       *   ③ 会话没有被用户显式结束(这一条由 token 存在与否兜住,见函数首行)。
       * 反之(access 也过期 / 被拒原因不明 / 凭据被明确否定)照旧结束会话开登录页。
       */
      if (wasLastRefreshReuse() && isAccessTokenUsable()) {
        log.warn(
          `[rn-auth] 续期链被 reuse 拒绝,但 access 仍有效 ⇒ 保留会话,不打开登录页(来源 ${ctx.method} ${ctx.url})`,
        )
        return
      }
      log.warn(`[rn-auth] 会话失效 → 打开登录页(来源 ${ctx.method} ${ctx.url})`)
      navigateTo('Login')
      void Promise.race([
        expireAuth().then(() => 'done'),
        new Promise((r) => setTimeout(() => r('timeout'), 8000)),
      ])
        .then((outcome) => {
          if (outcome !== 'done') {
            log.warn(
              `[rn-auth] 结束本地会话未在 8s 内完成(${outcome})—— 登录页已打开,不受影响;` +
                '但"凭据有两个数据源"这一格需要单独修(auth-store 持久化 vs SecureStore 缓存)',
            )
          }
        })
        .catch((err: unknown) => {
          log.warn('[rn-auth] expireAuth failed (login screen already open)', err)
        })
    })
    return () => setUnauthorizedHandler(null)
  }, [token])

  /**
   * 令牌"无→有"那一次,如果人还停在 Login / Register,必须主动把他送出去(#31)。
   *
   * 为什么条件渲染不够:`Login` 自 2026-09-27 起在**两个分支都注册**(会话失效出口要它同步可达),
   * React Navigation 换树时按路由名对齐当前路由 ⇒ 树翻了、路由名仍是 `Login`、界面原地不动。
   * 真机实测:SSO 深链换到令牌并落库(冷启即已登录),而 +3s / +8s 两次采样都还停在登录页。
   * 判据只认"上一次没有、这一次有" —— 带着令牌被 401 出口送去 Login 的那条路不得赶走(锁 A 要求)。
   */
  const prevTokenRef = useRef<string | null>(token)
  useEffect(() => {
    const action = authArrivalAction({
      hadToken: Boolean(prevTokenRef.current),
      hasToken: Boolean(token),
      routeName: navigationRef.getCurrentRoute()?.name,
    })
    prevTokenRef.current = token
    if (action !== 'reset-to-main') return
    if (!navigationRef.isReady()) return
    navigationRef.reset({ index: 0, routes: [{ name: 'Main' }] })
  }, [token])

  useEffect(() => {
    setConnected(ws.connected)
  }, [ws.connected, setConnected])

  useEffect(() => {
    addFromWs(ws.lastMessage)
  }, [ws.lastMessage, addFromWs])

  // 新消息响铃(2026-11-26 立):已登录 + 用户可见帧 + 开关开启才响;按通知 id 去重,
  // ws.lastMessage 在多次渲染中重复出现不会重复响。不做 AppState / 页面可见性短路 ——
  // 切后台 / 失焦时收到通知照常响。铃声 id 与开关每次收帧现读,改完下一条即生效。
  const ringtoneDedupeRef = useRef<ReturnType<typeof createRingtoneDedupe> | null>(null)
  if (!ringtoneDedupeRef.current) ringtoneDedupeRef.current = createRingtoneDedupe()
  useEffect(() => {
    const msg = ws.lastMessage
    if (!token) return
    if (!isUserVisibleNotification(msg)) return
    if (!isSoundEnabled()) return
    const rawId = msg?.data?.id
    const entryId = typeof rawId === 'string' ? rawId : null
    const dedupe = ringtoneDedupeRef.current
    if (!dedupe || !dedupe.shouldRing(entryId)) return
    playRingtone(getStoredRingtoneIdSync())
  }, [ws.lastMessage, token])

  // 登录态"无→有"那一次,单次拉取后端通知偏好并回写本地(换设备跟随):
  // soundEnabled 归一 + ringtone 收敛。失败静默,不覆盖本地已有值;不轮询、不在每条通知里请求。
  const prefHydratedRef = useRef(false)
  useEffect(() => {
    if (!ready || !token) {
      prefHydratedRef.current = false
      return
    }
    if (prefHydratedRef.current) return
    prefHydratedRef.current = true
    void (async () => {
      try {
        const res = await fetchApi<{ settings?: Record<string, unknown> }>(
          '/settings/notifications',
        )
        if (res.success) applyServerPreferences(res.data?.settings)
      } catch {
        // 静默:本地保留现有值,不阻塞登录与通知链路
      }
    })()
  }, [ready, token])

  /* -------------------------------------------------------------------------- */
  /* PushBanner 装车(2026-09-25):顶部横幅推送,组件早已实现但全仓零挂载点          */
  /* -------------------------------------------------------------------------- */

  // 不新增第二份通知状态:横幅内容直接取 store 列表头部那条 —— 它正是上面
  // addFromWs(ws.lastMessage) 刚转出来的同一条(端内 wrapper 已把 agent.action
  // 指令帧挡在 addFromWs 之外,所以这里天然不会被 AI 操控帧触发)。只用 id 认身份。
  const bannerEntry = notifications.length > 0 ? notifications[0] : null
  const bannerHeadId = bannerEntry ? bannerEntry.id : null
  /** 已经弹过(自动收起 / 手动关闭 / 点进面板)的那条 id。初值 = 首帧头部 id,冷启动不把历史通知再弹一次。 */
  const [bannerSeenId, setBannerSeenId] = useState<string | null>(bannerHeadId)
  // 面板已开时不叠第二个 Modal(两个 Modal 同时挂是本轮刚清掉的那类缺陷)
  const bannerVisible = bannerEntry !== null && bannerHeadId !== bannerSeenId && !panelVisible

  // 面板开着时到达的通知:直接记为"已展示"。面板列表本就实时含它,关掉面板再补弹一条横幅属重复提示。
  useEffect(() => {
    if (panelVisible && bannerHeadId !== null && bannerHeadId !== bannerSeenId) {
      setBannerSeenId(bannerHeadId)
    }
  }, [panelVisible, bannerHeadId, bannerSeenId])

  // onClose / onClick 必须以 id 为依赖保持稳定:组件内自动关闭的 useEffect 依赖 onClose,
  // 每次渲染换新函数会把 5 秒计时反复重置,横幅就再也收不起来。
  const handleBannerClose = useCallback(() => {
    if (bannerHeadId !== null) setBannerSeenId(bannerHeadId)
  }, [bannerHeadId])

  const handleBannerPress = useCallback(() => {
    setVisible(true)
    if (bannerHeadId !== null) setBannerSeenId(bannerHeadId)
  }, [bannerHeadId, setVisible])

  if (!ready) {
    // 导航器自就绪前的启动态(2026-12-11 启动屏重构):与字体门、认证门共用同一个
    // <LaunchScreen />,三处形状一致;历史那套「转圈 + 加载中」已整体删除。
    return <LaunchScreen />
  }

  return (
    <>
      <RootStack.Navigator
        screenOptions={{
          headerShown: false,
          // 页面转场(2026-12-12 全链路动效):统一横向推入 + 220ms,向 iOS 原生 push 看齐。
          // 此前未配置 = 吃平台默认(Android 上常是淡入或系统默认),同一 App 内进二级页观感不一致。
          // 声明式:所有 Stack.Screen 默认继承;将来要做 modal/浮层屏,在那一枚 Screen 上单独覆盖即可。
          animation: 'slide_from_right',
          animationDuration: 220,
          // contentStyle 背景兜底(与 MainTabs 的 sceneStyle 同理):防止未来出现透明根节点的
          // 推入屏在留边/悬浮元素处露出原生窗口黑底(#000000 splash)。
          contentStyle: { backgroundColor: tokens.surface.bg },
        }}
      >
        {token ? (
          <>
            <RootStack.Screen name="Main" component={MainNavigator} />
            {/* 会话失效出口要求 `Login` 在**已登录分支也注册**(2026-09-27 真机定案)。
                它此前只存在于未登录分支,于是带着 token 时 `navigate('Login')` 是空操作 ——
                而"结束本地会话再让导航树翻过去"这条路依赖异步清理真的清成功(实测这条会卡),
                出路不能建在"异步一定成功"上。两边都挂着,跳转就是同步可达的。 */}
            <RootStack.Screen name="Login" component={LoginScreen} />
            <RootStack.Screen name="Home" component={HomeScreen} />
            <RootStack.Screen name="DomainHub" component={DomainHubScreen} />
            <RootStack.Screen name="Chat" component={ChatScreen} />
            <RootStack.Screen name="ChatWorkbench" component={ChatWorkbenchScreen} />
            <RootStack.Screen name="ConversationHistory" component={ConversationHistoryScreen} />
            <RootStack.Screen name="OrderRefund" component={OrderRefundScreen} />
            <RootStack.Screen name="Payment" component={PaymentScreen} />
            <RootStack.Screen name="Vip" component={VipScreen} />
            <RootStack.Screen name="ReferralCenter" component={ReferralCenterScreen} />
            <RootStack.Screen name="AIMultimodal" component={AIMultimodalScreen} />
            <RootStack.Screen name="CourseEnroll" component={CourseEnrollScreen} />
            <RootStack.Screen name="LivePlayback" component={LivePlaybackScreen} />
            <RootStack.Screen name="Note" component={NoteScreen} />
            <RootStack.Screen name="StudyRecord" component={StudyRecordScreen} />
            <RootStack.Screen name="Exam" component={ExamScreen} />
            <RootStack.Screen name="CourseFilter" component={CourseFilterScreen} />
            <RootStack.Screen name="LiveList" component={LiveListScreen} />
            <RootStack.Screen name="Coupon" component={CouponScreen} />
            <RootStack.Screen name="PointsRecord" component={PointsRecordScreen} />
            <RootStack.Screen name="TaskCenter" component={TaskCenterScreen} />
            <RootStack.Screen name="CheckIn" component={CheckInScreen} />
            <RootStack.Screen name="ScanLogin" component={ScanLoginScreen} />
            <RootStack.Screen name="CheckinAssistant" component={CheckinAssistantScreen} />
            <RootStack.Screen name="AccountPool" component={AccountPoolScreen} />
            <RootStack.Screen name="Ranking" component={RankingScreen} />
            <RootStack.Screen name="Promote" component={PromoteScreen} />
            <RootStack.Screen name="Distribution" component={DistributionScreen} />
            <RootStack.Screen name="Traders" component={TradersScreen} />
            <RootStack.Screen name="Team" component={TeamScreen} />
            <RootStack.Screen name="Withdraw" component={WithdrawScreen} />
            <RootStack.Screen name="BankCard" component={BankCardScreen} />
            <RootStack.Screen name="RealNameAuth" component={RealNameAuthScreen} />
            <RootStack.Screen name="IdentityVerify" component={IdentityVerifyScreen} />
            <RootStack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
            <RootStack.Screen name="SettingsActivity" component={SettingsActivityScreen} />
            <RootStack.Screen name="MemberSettings" component={MemberSettingsScreen} />
            <RootStack.Screen name="MemberDashboard" component={MemberDashboardScreen} />
            <RootStack.Screen name="PersonalHub" component={PersonalHubScreen} />
            <RootStack.Screen name="MyAgents" component={MyAgentsScreen} />
            <RootStack.Screen
              name="Master"
              component={MasterScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterTasks"
              component={MasterTasksScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterApprovals"
              component={MasterApprovalsScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterArtifacts"
              component={MasterArtifactsScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterHealth"
              component={MasterHealthScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterOrg"
              component={MasterOrgScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterSchedule"
              component={MasterScheduleScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterLedger"
              component={MasterLedgerScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterExpand"
              component={MasterExpandScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterMonetize"
              component={MasterMonetizeScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterTeams"
              component={MasterTeamsScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="MasterAgentChat"
              component={MasterAgentChatScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen name="SecurityCenter" component={SecurityCenterScreen} />
            <RootStack.Screen name="ApiKeys" component={ApiKeysScreen} />
            <RootStack.Screen name="Devices" component={DevicesScreen} />
            <RootStack.Screen name="PendingDecisions" component={PendingDecisionsScreen} />
            <RootStack.Screen name="DataRights" component={DataRightsScreen} />
            <RootStack.Screen name="ConnectedAccounts" component={ConnectedAccountsScreen} />
            <RootStack.Screen name="Usage" component={UsageScreen} />
            <RootStack.Screen name="ChatTemplates" component={ChatTemplatesScreen} />
            <RootStack.Screen name="ImageGenGallery" component={ImageGenGalleryScreen} />
            <RootStack.Screen name="ImageGenTemplates" component={ImageGenTemplatesScreen} />
            <RootStack.Screen name="KnowledgeRagManage" component={KnowledgeRagManageScreen} />
            <RootStack.Screen name="Addresses" component={AddressesScreen} />
            <RootStack.Screen name="WrongQuestions" component={WrongQuestionsScreen} />
            <RootStack.Screen name="Points" component={PointsScreen} />
            <RootStack.Screen name="Groups" component={GroupsScreen} />
            <RootStack.Screen name="UserFans" component={UserFansScreen} />
            <RootStack.Screen name="UserPublic" component={UserPublicScreen} />
            <RootStack.Screen name="LlmSettings" component={LlmSettingsScreen} />
            <RootStack.Screen name="EduShop" component={EduShopScreen} />
            <RootStack.Screen name="DeveloperLimits" component={DeveloperLimitsScreen} />
            <RootStack.Screen name="DeveloperWebhooks" component={DeveloperWebhooksScreen} />
            <RootStack.Screen
              name="DeveloperNotifications"
              component={DeveloperNotificationsScreen}
            />
            <RootStack.Screen name="DeveloperSettings" component={DeveloperSettingsScreen} />
            <RootStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <RootStack.Screen
              name="DeveloperConversations"
              component={DeveloperConversationsScreen}
            />
            <RootStack.Screen name="ModelsPrompts" component={ModelsPromptsScreen} />
            <RootStack.Screen name="ModelsPricing" component={ModelsPricingScreen} />
            <RootStack.Screen name="Assets" component={AssetsScreen} />
            <RootStack.Screen name="MyApps" component={MyAppsScreen} />
            <RootStack.Screen name="AppSquare" component={AppSquareScreen} />
            <RootStack.Screen name="GenAppView" component={GenAppViewScreen} />
            <RootStack.Screen name="GenAppData" component={GenAppDataScreen} />
            <RootStack.Screen name="GenAppSettings" component={GenAppSettingsScreen} />
            <RootStack.Screen name="CapabilityMarket" component={CapabilityMarketScreen} />
            <RootStack.Screen name="RecruitmentDetail" component={RecruitmentDetailScreen} />
            <RootStack.Screen name="CapabilityAppView" component={CapabilityAppViewScreen} />
            <RootStack.Screen name="Forbidden" component={ForbiddenScreen} />
            <RootStack.Screen name="FeatureCenter" component={FeatureCenterScreen} />
            <RootStack.Screen name="FeatureCenterList" component={FeatureCenterListScreen} />
            <RootStack.Screen name="WithdrawalRecords" component={WithdrawalRecordsScreen} />
            <RootStack.Screen name="ChatSettings" component={ChatSettingsScreen} />
            <RootStack.Screen name="EduAiVoice" component={EduAiVoiceScreen} />
            <RootStack.Screen name="ExamSignUp" component={ExamSignUpScreen} />
            <RootStack.Screen name="VideoTasks" component={VideoTasksScreen} />
            <RootStack.Screen name="KnowledgeGraph" component={KnowledgeGraphScreen} />
            <RootStack.Screen
              name="SubagentDispatchCreate"
              component={SubagentDispatchCreateScreen}
            />
            <RootStack.Screen name="PublishAiDraft" component={PublishAiDraftScreen} />
            <RootStack.Screen name="LearnTopics" component={LearnTopicsScreen} />
            <RootStack.Screen
              name="EduHomeworkManagement"
              component={EduHomeworkManagementScreen}
            />
            <RootStack.Screen
              name="EduCanteenProcurement"
              component={EduCanteenProcurementScreen}
            />
            <RootStack.Screen name="EduHistory" component={EduHistoryScreen} />
            <RootStack.Screen name="EarningsHub" component={EarningsHubScreen} />
            <RootStack.Screen name="A2AConsole" component={A2AConsoleScreen} />
            <RootStack.Screen name="AiPersonas" component={AiPersonasScreen} />
            <RootStack.Screen name="AiOrchestration" component={AiOrchestrationScreen} />
            <RootStack.Screen name="TenantApps" component={TenantAppsScreen} />
            <RootStack.Screen name="McpProjects" component={McpProjectsScreen} />
            <RootStack.Screen name="AgentTimeline" component={AgentTimelineScreen} />
            <RootStack.Screen name="ModelsEval" component={ModelsEvalScreen} />
            <RootStack.Screen name="AgentKanban" component={AgentKanbanScreen} />
            <RootStack.Screen name="AgentCanvas" component={AgentCanvasScreen} />
            <RootStack.Screen name="ReaCapabilities" component={ReaCapabilitiesScreen} />
            <RootStack.Screen name="Playground" component={PlaygroundScreen} />
            <RootStack.Screen name="ComputerUse" component={ComputerUseScreen} />
            <RootStack.Screen name="AdminConsole" component={AdminConsoleScreen} />
            <RootStack.Screen name="DeveloperConsole" component={DeveloperConsoleScreen} />
            <RootStack.Screen name="EcosystemHub" component={EcosystemHubScreen} />
            <RootStack.Screen name="Forge" component={ForgeScreen} />
            <RootStack.Screen name="FigmaImport" component={FigmaImportScreen} />
            <RootStack.Screen name="OauthPlatform" component={OauthPlatformScreen} />
            <RootStack.Screen name="Docs" component={DocsScreen} />
            <RootStack.Screen name="Onboarding" component={OnboardingScreen} />
            <RootStack.Screen name="AvailableChannels" component={AvailableChannelsScreen} />
            <RootStack.Screen name="ChannelStatus" component={ChannelStatusScreen} />
            <RootStack.Screen name="EduAttendance" component={EduAttendanceScreen} />
            <RootStack.Screen name="EduMyAttendance" component={EduMyAttendanceScreen} />
            <RootStack.Screen name="EduAttendanceQr" component={EduAttendanceQrScreen} />
            <RootStack.Screen name="EduLeave" component={EduLeaveScreen} />
            <RootStack.Screen name="EduAttendanceScan" component={EduAttendanceScanScreen} />
            <RootStack.Screen name="EduGrades" component={EduGradesScreen} />
            <RootStack.Screen name="EduParent" component={EduParentScreen} />
            <RootStack.Screen name="EduParentBind" component={EduParentBindScreen} />
            <RootStack.Screen name="EduEnrollment" component={EduEnrollmentScreen} />
            <RootStack.Screen name="EduChildSchedule" component={EduChildScheduleScreen} />
            <RootStack.Screen name="EduChildAttendance" component={EduChildAttendanceScreen} />
            <RootStack.Screen name="EduChildGrades" component={EduChildGradesScreen} />
            <RootStack.Screen name="EduChildMeals" component={EduChildMealsScreen} />
            <RootStack.Screen name="EduChildBills" component={EduChildBillsScreen} />
            <RootStack.Screen name="EduChildStudyPlans" component={EduChildStudyPlansScreen} />
            <RootStack.Screen name="EduFinance" component={EduFinanceScreen} />
            <RootStack.Screen name="EduMeal" component={EduMealScreen} />
            <RootStack.Screen name="EduSchedule" component={EduScheduleScreen} />
            <RootStack.Screen name="EduScheduling" component={EduSchedulingScreen} />
            <RootStack.Screen name="UserArticles" component={UserArticlesScreen} />
            <RootStack.Screen name="Invoices" component={InvoicesScreen} />
            <RootStack.Screen name="Purchase" component={PurchaseScreen} />
            <RootStack.Screen name="PublishAccounts" component={PublishAccountsScreen} />
            <RootStack.Screen name="PublishAnalytics" component={PublishAnalyticsScreen} />
            <RootStack.Screen name="PublishCalendar" component={PublishCalendarScreen} />
            <RootStack.Screen name="PublishNew" component={PublishNewScreen} />
            <RootStack.Screen name="AgentCategories" component={AgentCategoriesScreen} />
            <RootStack.Screen name="LearnMap" component={LearnMapScreen} />
            <RootStack.Screen name="LearnReview" component={LearnReviewScreen} />
            <RootStack.Screen name="KnowledgeBaseEdit" component={KnowledgeBaseEditScreen} />
            <RootStack.Screen name="MemoryNew" component={MemoryNewScreen} />
            <RootStack.Screen name="VoiceStt" component={VoiceSttScreen} />
            {/* 跨端补屏批(2026-10-28):web→RN 功能缺口承载屏 */}
            <RootStack.Screen name="AiWorkspaceProject" component={AiWorkspaceProjectScreen} />
            <RootStack.Screen name="CourseHomework" component={CourseHomeworkScreen} />
            <RootStack.Screen name="EduGradeTrend" component={EduGradeTrendScreen} />
            <RootStack.Screen name="EduTeacherStudyPlan" component={EduTeacherStudyPlanScreen} />
            <RootStack.Screen
              name="KnowledgeEntryReading"
              component={KnowledgeEntryReadingScreen}
            />
            <RootStack.Screen name="KnowledgeBaseList" component={KnowledgeBaseListScreen} />
            <RootStack.Screen name="LecturerList" component={LecturerListScreen} />
            <RootStack.Screen name="LecturerProfile" component={LecturerProfileScreen} />
            <RootStack.Screen name="NewsArticle" component={NewsArticleScreen} />
            <RootStack.Screen name="NewsCategory" component={NewsCategoryScreen} />
            <RootStack.Screen name="SkillMarketDetail" component={SkillMarketDetailScreen} />
            <RootStack.Screen name="SkillMarketList" component={SkillMarketListScreen} />
            <RootStack.Screen name="SkillMarketPurchases" component={SkillMarketPurchasesScreen} />
            <RootStack.Screen name="ArticleEdit" component={ArticleEditScreen} />
            <RootStack.Screen name="ArticleHot" component={ArticleHotScreen} />
            <RootStack.Screen name="AskEdit" component={AskEditScreen} />
            <RootStack.Screen name="Plaza" component={PlazaScreen} />
            <RootStack.Screen name="PlazaNew" component={PlazaNewScreen} />
            <RootStack.Screen name="BusinessCardEdit" component={BusinessCardEditScreen} />
            <RootStack.Screen name="AiWorldCreate" component={AiWorldCreateScreen} />
            <RootStack.Screen name="MyPapers" component={MyPapersScreen} />
            <RootStack.Screen name="DistributionCompany" component={DistributionCompanyScreen} />
            <RootStack.Screen name="Privacy" component={PrivacyScreen} />
            <RootStack.Screen name="Agreement" component={AgreementScreen} />
            <RootStack.Screen name="About" component={AboutScreen} />
            <RootStack.Screen name="Status" component={StatusScreen} />
            <RootStack.Screen name="SignUp" component={SignUpScreen} />
            <RootStack.Screen name="CirclePost" component={CirclePostScreen} />
            <RootStack.Screen name="Invitations" component={InvitationsScreen} />
            <RootStack.Screen name="Letters" component={LettersScreen} />
            <RootStack.Screen name="LetterChat" component={LetterChatScreen} />
            <RootStack.Screen name="SearchHistory" component={SearchHistoryScreen} />
            <RootStack.Screen name="AiWorldDetail" component={AiWorldDetailScreen} />
            <RootStack.Screen name="AiWorldEdit" component={AiWorldEditScreen} />
            <RootStack.Screen name="AiWorldFavorites" component={AiWorldFavoritesScreen} />
            <RootStack.Screen name="EduAi" component={EduAiHubScreen} />
            <RootStack.Screen name="EduOutbound" component={EduOutboundScreen} />
            <RootStack.Screen name="EduTbox" component={EduTboxScreen} />
            <RootStack.Screen name="FinanceAi" component={FinanceAiHubScreen} />
            <RootStack.Screen name="EduAiVideoCompose" component={EduAiVideoComposeScreen} />
            <RootStack.Screen name="EduAiMarking" component={EduAiMarkingScreen} />
            <RootStack.Screen name="Plan" component={PlanScreen} />
            <RootStack.Screen name="PlanDetail" component={PlanDetailScreen} />
            <RootStack.Screen name="PlanNew" component={PlanNewScreen} />
            <RootStack.Screen name="Student" component={StudentCenterScreen} />
            <RootStack.Screen name="MyComments" component={MyCommentsScreen} />
            <RootStack.Screen name="MyLessons" component={MyLessonsScreen} />
            <RootStack.Screen name="MyResources" component={MyResourcesScreen} />
            <RootStack.Screen name="Artifacts" component={ArtifactsScreen} />
            <RootStack.Screen name="ArtifactPreview" component={ArtifactPreviewScreen} />
            <RootStack.Screen name="CloudRun" component={CloudRunsScreen} />
            <RootStack.Screen name="OfflineRecords" component={OfflineRecordsScreen} />
            <RootStack.Screen name="Tools" component={ToolsScreen} />
            <RootStack.Screen name="PdfToolsHub" component={PdfToolsHubScreen} />
            <RootStack.Screen name="Compare" component={CompareScreen} />
            <RootStack.Screen name="UseCase" component={UseCaseScreen} />
            <RootStack.Screen name="CompanyCapabilities" component={CompanyCapabilitiesScreen} />
            <RootStack.Screen name="CompanyDepartment" component={CompanyDepartmentScreen} />
            <RootStack.Screen name="Products" component={ProductsScreen} />
            <RootStack.Screen name="Services" component={ServicesScreen} />
            <RootStack.Screen name="Sponsor" component={SponsorScreen} />
            <RootStack.Screen name="Affiliates" component={AffiliatesScreen} />
            <RootStack.Screen name="FreeAi" component={FreeAiScreen} />
            <RootStack.Screen name="Newsletter" component={NewsletterScreen} />
            <RootStack.Screen name="ExpertPacks" component={ExpertPacksScreen} />
            <RootStack.Screen name="ExpertPackDetail" component={ExpertPackDetailScreen} />
            <RootStack.Screen name="DownloadHub" component={DownloadHubScreen} />
            <RootStack.Screen name="OpenClaw" component={OpenClawScreen} />
            <RootStack.Screen name="ResourceEdit" component={ResourceEditScreen} />
            <RootStack.Screen name="GenUiAuditVerify" component={GenUiAuditVerifyScreen} />
            <RootStack.Screen name="FunctionCatalog" component={FunctionCatalogScreen} />
            <RootStack.Screen name="SiteCoverage" component={SiteCoverageScreen} />
            <RootStack.Screen name="AgreementByType" component={AgreementByTypeScreen} />
            <RootStack.Screen name="LegalDoc" component={LegalDocScreen} />
            <RootStack.Screen name="Support" component={SupportScreen} />
            <RootStack.Screen name="Tags" component={TagsScreen} />
            <RootStack.Screen name="TagDetail" component={TagDetailScreen} />
            <RootStack.Screen name="Teams" component={TeamsScreen} />
            <RootStack.Screen name="TeamWorkspace" component={TeamWorkspaceScreen} />
            <RootStack.Screen name="WorkflowList" component={WorkflowListScreen} />
            <RootStack.Screen name="WorkflowDetail" component={WorkflowDetailScreen} />
            <RootStack.Screen
              name="WorkflowInstanceDetail"
              component={WorkflowInstanceDetailScreen}
            />
            <RootStack.Screen name="Help" component={HelpScreen} />
            <RootStack.Screen name="Feedback" component={FeedbackScreen} />
            <RootStack.Screen name="CustomerService" component={CustomerServiceScreen} />
            <RootStack.Screen name="Enterprise" component={EnterpriseScreen} />
            <RootStack.Screen name="Announcement" component={AnnouncementScreen} />
            <RootStack.Screen name="Activity" component={ActivityScreen} />
            <RootStack.Screen name="Promotion" component={PromotionScreen} />
            <RootStack.Screen name="Referrer" component={ReferrerScreen} />
            <RootStack.Screen name="Invite" component={InviteScreen} />
            <RootStack.Screen name="QrCode" component={QrCodeScreen} />
            <RootStack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
            <RootStack.Screen
              name="NotificationDiagnostics"
              component={NotificationDiagnosticsScreen}
            />
            <RootStack.Screen name="AgentReviewList" component={AgentReviewListScreen} />
            <RootStack.Screen name="AgentReviewDetail" component={AgentReviewDetailScreen} />
            <RootStack.Screen name="AgentStat" component={AgentStatScreen} />
            <RootStack.Screen name="AgentSetting" component={AgentSettingScreen} />
            <RootStack.Screen name="Carte" component={CarteScreen} />
            <RootStack.Screen name="ApiSettings" component={ApiSettingsScreen} />
            <RootStack.Screen name="ModelEdit" component={ModelEditScreen} />
            <RootStack.Screen name="CourseAnnex" component={CourseAnnexScreen} />
            <RootStack.Screen name="CourseResource" component={CourseResourceScreen} />
            <RootStack.Screen name="CourseQAList" component={CourseQAListScreen} />
            <RootStack.Screen name="CourseQAAsk" component={CourseQAAskScreen} />
            <RootStack.Screen name="LivePreview" component={LivePreviewScreen} />
            <RootStack.Screen name="LivePlaybackList" component={LivePlaybackListScreen} />
            <RootStack.Screen name="OrderLog" component={OrderLogScreen} />
            <RootStack.Screen name="OrderTrack" component={OrderTrackScreen} />
            <RootStack.Screen name="RefundDetail" component={RefundDetailScreen} />
            <RootStack.Screen name="RefundHistory" component={RefundHistoryScreen} />
            <RootStack.Screen name="PointRule" component={PointRuleScreen} />
            <RootStack.Screen name="PointHistory" component={PointHistoryScreen} />
            <RootStack.Screen name="VipLevel" component={VipLevelScreen} />
            <RootStack.Screen name="VipUpgrade" component={VipLevelScreen} />
            <RootStack.Screen name="VipBenefit" component={VipBenefitScreen} />
            <RootStack.Screen name="VipCompare" component={VipCompareScreen} />
            <RootStack.Screen name="CertList" component={CertListScreen} />
            <RootStack.Screen name="CertApply" component={CertApplyScreen} />
            <RootStack.Screen name="MessageSystem" component={MessageSystemScreen} />
            <RootStack.Screen name="MessageDirect" component={MessageDirectScreen} />
            <RootStack.Screen name="MessageGroup" component={MessageGroupScreen} />
            <RootStack.Screen name="AnnouncementDetail" component={AnnouncementDetailScreen} />
            <RootStack.Screen name="ActivityDetail" component={ActivityDetailScreen} />
            <RootStack.Screen name="FeedbackHistory" component={FeedbackHistoryScreen} />
            <RootStack.Screen name="FeedbackDetail" component={FeedbackDetailScreen} />
            <RootStack.Screen name="SettingsAccount" component={SettingsAccountScreen} />
            <RootStack.Screen name="OrderDetail" component={OrderDetailScreen} />
            <RootStack.Screen name="CourseChapter" component={CourseChapterScreen} />
            <RootStack.Screen name="CourseComment" component={CourseCommentScreen} />
            <RootStack.Screen name="CourseCatalog" component={CourseCatalogScreen} />
            <RootStack.Screen name="LiveChat" component={LiveChatScreen} />
            <RootStack.Screen
              name="LiveHost"
              component={LiveHostScreen}
              options={{ title: '主播端' }}
            />
            <RootStack.Screen
              name="ChangePhone"
              component={ChangePhoneScreen}
              options={{ title: '修改手机号' }}
            />
            <RootStack.Screen
              name="Income"
              component={IncomeScreen}
              options={{ title: '我的收益' }}
            />
            <RootStack.Screen name="AgentDetail" component={AgentDetailScreen} />
            <RootStack.Screen name="AgentChat" component={AgentChatScreen} />
            <RootStack.Screen name="AgentMarket" component={AgentMarketScreen} />
            <RootStack.Screen name="Community" component={CommunityScreen} />
            <RootStack.Screen name="AgentCreate" component={AgentCreateScreen} />
            <RootStack.Screen name="AgentEdit" component={AgentEditScreen} />
            <RootStack.Screen name="ArticleDetail" component={ArticleDetailScreen} />
            <RootStack.Screen name="ArticleList" component={ArticleListScreen} />
            <RootStack.Screen name="PostDetail" component={PostDetailScreen} />
            <RootStack.Screen name="PostCreate" component={PostCreateScreen} />
            <RootStack.Screen name="CircleDetail" component={CircleDetailScreen} />
            <RootStack.Screen name="CircleCreate" component={CircleCreateScreen} />
            <RootStack.Screen name="CircleMember" component={CircleMemberScreen} />
            <RootStack.Screen name="CircleChat" component={CircleChatScreen} />
            <RootStack.Screen name="AskDetail" component={AskDetailScreen} />
            <RootStack.Screen name="AskCreate" component={AskCreateScreen} />
            <RootStack.Screen name="AskList" component={AskListScreen} />
            <RootStack.Screen name="NoteDetail" component={NoteDetailScreen} />
            <RootStack.Screen name="NoteCreate" component={NoteCreateScreen} />
            <RootStack.Screen name="NoteList" component={NoteListScreen} />
            <RootStack.Screen name="StudyPlan" component={StudyPlanScreen} />
            <RootStack.Screen name="StudyProgress" component={StudyProgressScreen} />
            <RootStack.Screen name="ExamResult" component={ExamResultScreen} />
            <RootStack.Screen name="ExamDetail" component={ExamResultScreen} />
            <RootStack.Screen name="ExamHistory" component={ExamHistoryScreen} />
            <RootStack.Screen name="ExamQuestion" component={ExamQuestionScreen} />
            <RootStack.Screen name="ExamIntro" component={ExamIntroScreen} />
            <RootStack.Screen name="CertDetail" component={CertDetailScreen} />
            <RootStack.Screen name="CertVerify" component={CertVerifyScreen} />
            <RootStack.Screen name="MessageDetail" component={MessageDetailScreen} />
            <RootStack.Screen name="MessageChat" component={MessageChatScreen} />
            <RootStack.Screen name="NotificationList" component={NotificationListScreen} />
            <RootStack.Screen name="Search" component={SearchScreen} />
            <RootStack.Screen name="History" component={HistoryScreen} />
            <RootStack.Screen name="Bookmark" component={BookmarkScreen} />
            <RootStack.Screen name="Share" component={ShareScreen} />
            <RootStack.Screen name="ShareLanding" component={ShareLandingScreen} />
            <RootStack.Screen name="SharedDemo" component={SharedDemoScreen} />
            {/* 2026-12-06 去冗余:Recharge 别名已删,统一走 AppTopup(同一屏/同参数,原别名是钱包页占位遗留)。 */}
            <RootStack.Screen name="AigcCover" component={AigcCoverScreen} />
            <RootStack.Screen name="AigcPublish" component={AigcPublishScreen} />
            {/* H10-H18 新增 Screen(复刻 Uniapp 缺失页面) */}
            <RootStack.Screen name="Learn" component={LearnScreen} />
            <RootStack.Screen name="Course" component={CourseScreen} />
            <RootStack.Screen name="Live" component={LiveScreen} />
            <RootStack.Screen name="CoursePlanet" component={CoursePlanetScreen} />
            <RootStack.Screen name="LearnDevelop" component={LearnDevelopScreen} />
            <RootStack.Screen name="StudyIndex" component={StudyIndexScreen} />
            <RootStack.Screen name="KnowledgePlanet" component={KnowledgePlanetScreen} />
            <RootStack.Screen name="AccountCancel" component={AccountCancelScreen} />
            <RootStack.Screen name="BusinessLicense" component={BusinessLicenseScreen} />
            <RootStack.Screen name="IcpRecord" component={IcpRecordScreen} />
            <RootStack.Screen name="ModelRecord" component={ModelRecordScreen} />
            <RootStack.Screen name="UsageRules" component={UsageRulesScreen} />
            <RootStack.Screen name="AppPermission" component={AppPermissionScreen} />
            <RootStack.Screen name="TokenValue" component={TokenValueScreen} />
            <RootStack.Screen name="AiGroup" component={AiGroupScreen} />
            <RootStack.Screen name="AiAssistant" component={AiAssistantScreen} />
            <RootStack.Screen name="AigcList" component={AigcListScreen} />
            <RootStack.Screen name="ModelPlaza" component={ModelPlazaScreen} />
            <RootStack.Screen name="Developer" component={DeveloperScreen} />
            <RootStack.Screen name="BusinessCard" component={BusinessCardScreen} />
            <RootStack.Screen name="Recruitment" component={RecruitmentScreen} />
            <RootStack.Screen name="DevEnter" component={DevEnterScreen} />
            <RootStack.Screen name="ModelIncome" component={ModelIncomeScreen} />
            <RootStack.Screen name="AiCareer" component={AiCareerScreen} />
            <RootStack.Screen name="Assistant" component={AssistantScreen} />
            <RootStack.Screen name="ChangePwd" component={ChangePwdScreen} />
            <RootStack.Screen name="TopupSuccess" component={TopupSuccessScreen} />
            <RootStack.Screen name="TopupFail" component={TopupFailScreen} />
            <RootStack.Screen name="CategoryDetail" component={CategoryDetailScreen} />
            <RootStack.Screen name="RankingDetail" component={RankingDetailScreen} />
            <RootStack.Screen name="TeamDetail" component={TeamDetailScreen} />
            <RootStack.Screen
              name="DistributionOrderList"
              component={DistributionOrderListScreen}
            />
            <RootStack.Screen name="EarnCommission" component={EarnCommissionScreen} />
            <RootStack.Screen name="StudyPublish" component={StudyPublishScreen} />
            {/* H19 新增 Screen(对齐 Uniapp pagesA 缺失页面) */}
            <RootStack.Screen name="MoreCourse" component={MoreCourseScreen} />
            <RootStack.Screen name="DevEnterCover" component={DevEnterCoverScreen} />
            <RootStack.Screen name="PlazaCover" component={PlazaCoverScreen} />
            <RootStack.Screen name="SetNeed" component={SetNeedScreen} />
            <RootStack.Screen name="SubPackageIndex" component={SubPackageIndexScreen} />
            <RootStack.Screen name="AppTopup" component={AppTopupScreen} />
            {/* M3 补齐(2026-08-26) */}
            <RootStack.Screen name="KnowledgeBase" component={KnowledgeBaseScreen} />
            <RootStack.Screen name="KnowledgeCreate" component={KnowledgeCreateScreen} />
            <RootStack.Screen name="KnowledgeDoc" component={KnowledgeDocScreen} />
            <RootStack.Screen name="AiSkill" component={AiSkillScreen} />
            <RootStack.Screen name="AiSkillDetail" component={AiSkillDetailScreen} />
            {/* M3 并行批次(2026-08-26) */}
            <RootStack.Screen name="Memory" component={MemoryScreen} />
            <RootStack.Screen name="MemoryDetail" component={MemoryDetailScreen} />
            <RootStack.Screen name="AiWorld" component={AiWorldScreen} />
            <RootStack.Screen name="Publish" component={PublishScreen} />
            <RootStack.Screen name="ImageGenHistory" component={ImageGenHistoryScreen} />
            <RootStack.Screen name="ImageGenCreate" component={ImageGenCreateScreen} />
            {/* M3 第三批(2026-09-05) */}
            <RootStack.Screen name="Spec" component={SpecScreen} />
            <RootStack.Screen name="SelfMedia" component={SelfMediaScreen} />
            <RootStack.Screen name="Context" component={ContextScreen} />
            <RootStack.Screen name="PdfTools" component={PdfToolsScreen} />
            {/* 手机→电脑远控画面：专用屏，通用 WebView 路由不再存在 */}
            <RootStack.Screen
              name="RemoteControl"
              component={RemoteControlScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="Remote"
              component={RemoteScreen}
              options={{ title: '远程控制' }}
            />
            {/* P2-4(2026-09-02):AI 对话 / 工具 WebView 承载屏 */}
            {/* M4.1(2026-08-26):Web 功能门户 + RAG 知识库 + 子智能体 */}
            <RootStack.Screen name="KnowledgeRag" component={KnowledgeRagScreen} />
            {/* SAG2 词法多跳检索工作台(2026-11-13 立,web /sag2 跨端对齐) */}
            <RootStack.Screen name="Sag2" component={Sag2Screen} />
            <RootStack.Screen name="Subagents" component={SubagentsScreen} />
            <RootStack.Screen
              name="SubagentDispatchDetail"
              component={SubagentDispatchDetailScreen}
            />
            <RootStack.Screen name="McpStore" component={McpStoreScreen} />
            <RootStack.Screen name="Connectors" component={ConnectorsScreen} />
            <RootStack.Screen name="RepoWiki" component={RepoWikiScreen} />
            <RootStack.Screen name="TeamKnowledge" component={TeamKnowledgeScreen} />
            <RootStack.Screen name="TeamMemory" component={TeamMemoryScreen} />
            <RootStack.Screen name="AgentRuntime" component={AgentRuntimeScreen} />
            <RootStack.Screen name="DeepResearch" component={DeepResearchScreen} />
            <RootStack.Screen name="Resources" component={ResourcesScreen} />
            <RootStack.Screen name="Workspace" component={WorkspaceScreen} />
            {/* D28 多端同步(2026-09-21):外部会话导入(设置页入口) */}
            <RootStack.Screen name="ConversationImport" component={ConversationImportScreen} />
            {/* H20 补齐:类型已声明但未注册的路由(此前 navigate 即崩) */}
            <RootStack.Screen name="CourseDetail" component={CourseDetailScreen} />
            <RootStack.Screen name="VideoPlayer" component={VideoPlayerScreen} />
            <RootStack.Screen name="LiveDetail" component={LiveDetailScreen} />
            <RootStack.Screen name="Order" component={OrderScreen} />
            <RootStack.Screen name="Wallet" component={WalletScreen} />
            <RootStack.Screen name="Settings" component={SettingsScreen} />
            <RootStack.Screen name="OnDeviceModel" component={OnDeviceModelScreen} />
            <RootStack.Screen name="Favorites" component={FavoritesScreen} />
            <RootStack.Screen name="Favorite" component={FavoriteScreen} />
            <RootStack.Screen name="Follow" component={FollowScreen} />
            <RootStack.Screen name="Subscriptions" component={SubscriptionsScreen} />
            <RootStack.Screen name="Certificate" component={CertificateScreen} />
            <RootStack.Screen name="MessageCenter" component={MessageCenterScreen} />
            <RootStack.Screen name="ProfileEdit" component={ProfileEditScreen} />
            <RootStack.Screen name="ProfileAllFunctions" component={ProfileAllFunctionsScreen} />
            <RootStack.Screen name="Agent" component={AgentScreen} />
            {/* P0(2026-09-04):讲师列表/详情(镜像 miniapp pages/teacher/*,课程交易链路) */}
            <RootStack.Screen name="TeacherList" component={TeacherListScreen} />
            <RootStack.Screen name="TeacherDetail" component={TeacherDetailScreen} />
            {/* P0(2026-09-04):购物车/支付结果(镜像 miniapp pages/cart、pages/pay/result,交易闭环) */}
            <RootStack.Screen name="Cart" component={CartScreen} />
            <RootStack.Screen name="PayResult" component={PayResultScreen} />
            {/* P1(2026-09-04):话题列表/详情 + 圈子广场(镜像 miniapp pages/topic/*、pages/circle/index) */}
            <RootStack.Screen name="TopicList" component={TopicListScreen} />
            <RootStack.Screen name="TopicDetail" component={TopicDetailScreen} />
            <RootStack.Screen name="CircleIndex" component={CircleIndexScreen} />
            {/* 工作流 / 自动化 / 数据看板(只读原生屏,对齐 web portal 12/13 区) */}
            <RootStack.Screen
              name="Workflows"
              component={WorkflowsScreen}
              options={{ title: t('workflows.title') }}
            />
            <RootStack.Screen
              name="Automations"
              component={AutomationsScreen}
              options={{ title: t('automations.title') }}
            />
            <RootStack.Screen
              name="Dashboard"
              component={DashboardScreen}
              options={{ title: t('dashboard.title') }}
            />
            <RootStack.Screen
              name="HrAttendance"
              component={HrAttendanceScreen}
              options={{ title: t('hrAttendance.title') }}
            />
            <RootStack.Screen
              name="FundData"
              component={FundDataScreen}
              options={{ title: t('webViewPortal.fundData') }}
            />
            <RootStack.Screen
              name="Drama"
              component={DramaScreen}
              options={{ title: t('webViewPortal.dramaStudio') }}
            />
            <RootStack.Screen
              name="PluginMarket"
              component={PluginMarketScreen}
              options={{ title: t('webViewPortal.pluginMarket') }}
            />
            <RootStack.Screen
              name="DouyinWorkspace"
              component={DouyinWorkspaceScreen}
              options={{ title: t('webViewPortal.publish.workspace') }}
            />
            <RootStack.Screen
              name="VipCredits"
              component={VipCreditsScreen}
              options={{ title: t('vipService.creditsTitle') }}
            />
            <RootStack.Screen
              name="VipEnterprise"
              component={VipEnterpriseScreen}
              options={{ title: t('vipService.enterpriseTitle') }}
            />
            <RootStack.Screen
              name="VipRefund"
              component={VipRefundScreen}
              options={{ title: t('vipService.refundTitle') }}
            />
            <RootStack.Screen
              name="VipLicense"
              component={VipLicenseScreen}
              options={{ title: '授权与使用范围' }}
            />

            <RootStack.Screen
              name="ExchangeRates"
              component={ExchangeRatesScreen}
              options={{ title: t('fxScreen.title') }}
            />
            <RootStack.Screen
              name="SkillEarnings"
              component={SkillEarningsScreen}
              options={{ title: t('earningsScreen.title') }}
            />
            <RootStack.Screen
              name="StockAnalysis"
              component={StockAnalysisScreen}
              options={{ title: t('webViewPortal.stock') }}
            />
            <RootStack.Screen
              name="VoiceLibrary"
              component={VoiceLibraryScreen}
              options={{ title: t('webViewPortal.voices') }}
            />
            <RootStack.Screen
              name="AgentPlanProgress"
              component={AgentPlanProgressScreen}
              options={{ title: t('webViewPortal.agentPlanProgress') }}
            />
            <RootStack.Screen
              name="ScheduleTasks"
              component={ScheduleTasksScreen}
              options={{ title: t('webViewPortal.workflows.schedule') }}
            />
            <RootStack.Screen
              name="HrSelfService"
              component={HrSelfServiceScreen}
              options={{ title: t('hrSelf.title') }}
            />
          </>
        ) : (
          <>
            <RootStack.Screen name="Login" component={LoginScreen} />
            <RootStack.Screen name="Register" component={RegisterScreen} />
            {/* XUI-004(2026-11-08):登录/注册页会跳转的法律与改密类路由,未登录分支必须同步注册,
                否则 navigate 到未注册路由直接崩。 */}
            <RootStack.Screen name="Privacy" component={PrivacyScreen} />
            <RootStack.Screen name="Agreement" component={AgreementScreen} />
            <RootStack.Screen
              name="ChangePhone"
              component={ChangePhoneScreen}
              options={{ title: '修改手机号' }}
            />
            <RootStack.Screen name="ChangePwd" component={ChangePwdScreen} />
            {/* XUI-068:忘记密码已改原生 ForgotPassword 屏,未登录分支也要能打开 */}
            <RootStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          </>
        )}
      </RootStack.Navigator>
      {/* agent-control 端侧桥接:仅登录态挂载一次(渲染 null,不影响布局)。
          必须挂在 Navigator 之外 —— React Navigation 只允许 Screen/Group/Fragment 作为直接子节点 */}
      {token ? <UiControlBridgeLayer token={token} /> : null}
      <NotificationPanel />
      {/* 横幅的 title 必须显式传:组件默认值是硬编码中文「新消息」,漏传即所有语言都渲染它。
          顶距用 insets.top —— 与 App.tsx 的 SafeAreaView 同一取值口(守门 97 单点) */}
      <PushBanner
        visible={bannerVisible}
        title={t('notification.pushBannerTitle')}
        content={bannerEntry ? bannerEntry.content : ''}
        timestamp={bannerEntry ? Date.parse(bannerEntry.createdAt) : undefined}
        duration={PUSH_BANNER_DURATION_MS}
        topOffset={insets.top}
        onClick={handleBannerPress}
        onClose={handleBannerClose}
      />
    </>
  )
}

export function RootNavigator() {
  return (
    <NotificationProvider>
      <RootNavigatorInner />
    </NotificationProvider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
