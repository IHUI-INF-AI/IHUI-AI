// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * web 收编试点入口(2026-10-28)。
 *
 * 共享屏是 RN / 小程序的唯一渲染真相源;web 侧经 react-native-web 承载同一份源码。
 * 从包根 `@ihui/rn-app` 导入会把 249 屏的编译闭包整棵拉进 web 路由,故试点期只在此
 * 显式列出被试点的那几屏。收编面扩大时同步追加,不要绕开本入口从包根导入。
 */
export { IcpRecordScreen } from './features/icp-record/IcpRecordScreen'
export { AnnouncementDetailScreen } from './features/announcement-detail/AnnouncementDetailScreen'
export { AnnouncementScreen } from './features/announcement/AnnouncementScreen'
export { AgreementScreen } from './features/agreement/AgreementScreen'
// 分类详情页的两段(web 侧原先 inline 实现,2026-11-05 抽为单源后由 web 经本入口消费)
export { CategoryHeader } from './features/category-detail/CategoryHeader'
export { AgentAvatar } from './features/category-detail/AgentAvatar'
export type { CategoryHeaderProps, CategoryDetailScreenProps } from '@ihui/types'
// 考试结果页:整屏单源(骨架来自 feat/exam-result-single-source 59504bbbac,
// 三数/全量解析/rank/三操作一份实现,web 与小程序 RN 壳共消费同一屏;
// 主干另一套「两段抽块」(ExamResultStats.tsx / ReviewList.tsx)已被本屏覆盖,同批删除。
export type {
  ExamResultStatItem,
  ExamResultStatsProps,
  ExamReviewItem,
  ExamReviewListProps,
} from '@ihui/types'
// A2(2026-11-05):AI 会话历史共享屏 —— web 试点承载(react-native-web 同源)
export {
  ConversationHistoryScreen,
  orderHistoryRows,
} from './features/chat/ConversationHistoryScreen'
export type {
  ConversationHistoryGroup,
  ConversationHistoryRow,
} from './features/chat/ConversationHistoryScreen'
export {
  ExamResultStats,
  ExamResultReviewList,
  ExamResultActions,
  normalizeExamAnswer,
  deriveExamResultStats,
  type ExamResultStatsValue,
} from './features/exam-result/exam-result-sections'
export type { ExamResultReviewItem } from './types'
export type { AnnouncementDetailItem } from './types'
// web 收编规模化第一批(2026-11-07):安全审计 / Token 用量 / 应用权限三屏
export { SecurityAuditScreen, auditTypeOf } from './features/security-audit/SecurityAuditScreen'
export type {
  SecurityAuditItem,
  SecurityAuditScreenProps,
  SecurityAuditType,
} from './features/security-audit/SecurityAuditScreen'
export { UsageScreen, formatTokens, usageBarWidth } from './features/usage/UsageScreen'
export type {
  UsageBreakdownRow,
  UsageStats,
  UsageQuota,
  UsageScreenProps,
} from './features/usage/UsageScreen'
export { AppPermissionScreen } from './features/app-permission/AppPermissionScreen'
export type { AppPermissionScreenProps } from './features/app-permission/AppPermissionScreen'
// web 收编第二批(2026-11-07):ICP 备案 / 证书验证 —— 两屏各加"有值才渲染"的可选展示位后由 web 承载
export { CertVerifyScreen } from './features/cert-verify/CertVerifyScreen'
export type { CertVerifyResult, CertVerifyScreenProps } from '@ihui/types'
export type { IcpRecordScreenProps } from '@ihui/types'
// web 收编第三批(2026-12-06):法律文档四页 —— 正文早就扩了 subtitle/intro/groups/headerless
// 四个 Web 承载位(Wave1 2026-10-26),但 web 四页一直各写一份 Card 排版,共享能力没装车。
// 本批把 LegalDocScreen 放进 pilot 轻入口,web 端不再从主入口拉整包。
export { LegalDocScreen } from './features/legal-doc/LegalDocScreen'
export type { LegalDocTagGroup, LegalDocScreenPropsEx } from './features/legal-doc/LegalDocScreen'
export type { LegalDocSection, LegalDocScreenProps } from '@ihui/types'
// web 收编第四批(2026-12-06):知识星球 —— 共享屏先补齐真实封面图 / 可翻译标题 / 列表滚动
// (原实现三项都缺:封面只画纯色块、标题硬编码中文、列表无滚动容器),再由 web 承载。
export { KnowledgePlanetScreen } from './features/knowledge-planet/KnowledgePlanetScreen'
export type { KnowledgePlanetScreenProps } from '@ihui/types'
// web 收编第五批(2026-12-06):社群宣传卡 —— 四段构成与取词键早已在 @ihui/shared/constants 的
// CARTE_SEGMENTS 单源,web 页却一直各写一份渐变卡。本批把 CarteScreen 放进 pilot,
// web 端只注入 { uri } 图片源与取词器,段落顺序不再由端内决定。
export { CarteScreen } from './features/carte/CarteScreen'
export type { CarteScreenProps } from '@ihui/types'
// web 收编第六批(2026-12-06):浏览历史 —— 共享屏补 onClear 槽位(清空按钮)后,
// web 端只做取数/时间格式化/登录态门,列表结构不再由端内决定。
export { HistoryScreen } from './features/history/HistoryScreen'
export type { HistoryScreenProps, HistoryItem } from '@ihui/types'
// web 收编第七批(2026-12-06):帮助中心 —— 共享屏补 subtitle / showSummary / metaOf / footer 四槽
// (此前只有手风琴问题行,Web 的摘要/分类日期/联系客服无处可放),再由 web 承载。
export { HelpScreen } from './features/help/HelpScreen'
export type { HelpScreenProps, HelpListItem } from '@ihui/types'
// web 收编第八批(2026-12-06):我的订阅 —— 共享屏补 tabs/typeLabelOf/subtitle/askAi 槽位,
// Web 的 全部·用户·项目·标签 四个筛选与本地化类型名不再由端内自绘。
export { SubscriptionsScreen } from './features/subscriptions/SubscriptionsScreen'
export type { SubscriptionsScreenProps, SubscriptionsItem } from '@ihui/types'
// web 收编第九批(2026-12-06):推荐人 —— 共享屏补 ownCode/ownCodeLabel 槽位(我的邀请码),
// 其余字段与 Web 页一一对应,不再端内自绘卡片。
export { ReferrerScreen } from './features/referrer/ReferrerScreen'
export type { ReferrerScreenProps, ReferrerInfo } from '@ihui/types'
// web 收编第十批(2026-12-06):我的关注 —— 共享屏补 showTabs / metaOf / renderEmptyExtra 三槽
// (Web 是单列关注列表、无粉丝页签、日期按 locale 格式化、空态挂 AiAssistButton 两条腿),
// 端内不再自绘用户卡与取关按钮。
export { FollowScreen } from './features/follow/FollowScreen'
export type { FollowScreenProps, FollowTab, FollowUserItem } from '@ihui/types'
// web 收编第十一批(2026-12-06):已连接账号 —— 共享屏补 labels / platformLabelOf 覆盖槽,
// 因为 Web 的这页词条在 settings.connectedAccounts* 命名空间,移动端在顶层 connectedAccounts.*,
// 屏内硬取一套会让另一套显示键名;另把 onBindOnWeb 改成带 platform 参数,三平台才能各自跳授权。
export {
  ConnectedAccountsScreen,
  accountPlatformLabel,
  KNOWN_ACCOUNT_PLATFORMS,
} from './features/connected-accounts/ConnectedAccountsScreen'
export type {
  ConnectedAccountsScreenProps,
  ConnectedAccountBinding,
  ConnectedAccountsLabels,
} from './features/connected-accounts/ConnectedAccountsScreen'
// web 收编第十二批(2026-12-06):分销提现 —— 共享屏补 stats/statsTitle(累计提现·处理中·已完成三卡)
// 与 balanceText(Web 用 formatCnyCents 出千分位,toFixed 没有),其余 methods/bankCards 槽早已存在,
// Web 不注入即不渲染,不会多出并不存在的到账方式选择。
export { WithdrawScreen } from './features/withdraw/WithdrawScreen'
export type {
  WithdrawScreenProps,
  WithdrawScreenTexts,
  WithdrawStatsItem,
  WithdrawMethodOption,
  WithdrawBankCardOption,
} from '@ihui/types'
// web 收编第十三批(2026-12-06):关于页 —— 段落表本就来自 @ihui/shared/constants(两端同源),
// 收编只补两处:titleText(Web 词包无 menu.about,由承载器注入 about.title)、
// entries 空即整块不渲染(Web 没有合规入口表,不传就不该多出空标题)。
export { AboutScreen } from './features/about/AboutScreen'
export type { AboutEntry, SharedAboutScreenProps } from './features/about/AboutScreen'
// web 收编第十四批(2026-12-06):我的二维码 —— 共享屏补 titleText / tipText / codeLabel / renderQr 四槽,
// Web 用 scanHint+inviteCode 两键与自绘网格,移动端没有 DOM 走默认占位;原页的登录门与剪贴板分享留在承载器。
export { QrCodeScreen } from './features/qr-code/QrCodeScreen'
export type { QrCodeItem, QrCodeScreenProps } from '@ihui/types'
// web 收编第十五批(2026-12-06):标签广场 —— 渲染体(云 + 热门前 5)早已按 web 同口径实现,
// 只补 labels 覆盖槽解决词条归属分裂(Web 在 tags.*, 移动端在 tagsPage.*)。
export { TagsScreen } from './features/tags/TagsScreen'
export type { TagCloudItem, TagsScreenLabels, TagsScreenProps } from './features/tags/TagsScreen'
// web 收编第十八批(2026-12-08):标签详情 —— 屏的分组键(项目/文件/文档/帖子/评论/其他)与 web 原页
// 严格同口径,只补 onOpenResource 槽让资源行可点击(Web 跳 /workspace/:id 与 /docs,移动端不传保持纯展示)。
export { TagDetailScreen } from './features/tags/TagDetailScreen'
export type { TagDetailResourceItem, TagDetailScreenProps } from './features/tags/TagDetailScreen'
// web 收编第十六批(2026-12-06):我的报名 —— 屏注释本就写着「承载 web /user/sign-up」,
// 行模型逐字段对应;只补 labels 覆盖槽(Web 在 user.sign-up.*, 移动端在 signUpPage.*)。
export { SignUpScreen } from './features/sign-up/SignUpScreen'
export type {
  SignUpRowView,
  SignUpStatusView,
  SignUpScreenLabels,
  SignUpScreenProps,
} from './features/sign-up/SignUpScreen'
// web 收编第十七批(2026-12-06):教育域考试列表 —— 卡片指标本就同源,补 titleText / subtitleText
// 与三枚渲染槽(renderBadge 成绩徽章 / renderExtra 最佳成绩 / renderAction 详情链接),
// 并把次数字段的 undefined 判为「不限次数」(Web 数据面没有 attemptCount/maxAttempts)。
export { ExamScreen } from './features/exam/ExamScreen'
export type { ExamItem, ExamScreenProps, ExamStatus } from './features/exam/ExamScreen'
// web 收编第十八批(2026-12-06):我的考试记录 —— 共享屏 ExamHistoryScreen 同物,
// 补 titleText 与 renderBadge(四档状态)/renderMeta(分数+时间)/renderAction(继续考试)三槽;
// 后端没有 title 字段,标题由承载器退回 paperId 前 8 位。
export { ExamHistoryScreen } from './features/exam-history/ExamHistoryScreen'
export type {
  ExamHistoryItem,
  ExamHistoryScreenProps,
} from './features/exam-history/ExamHistoryScreen'
// web 收编第二十二批(2026-12-06):我的反馈页 — 列表段 + 提交段两屏拼一页。补 titleText / hideHeader /
// topSlot 三槽(承载器自画 tab 条插页头下方)、列表的 labels / replyLabel / emptyText / title / reply 字段、
// 提交段的 showTitleField + 标题词条(payload 带 title);此类 web 工单字段移动端简版表单不启用。
export { FeedbackHistoryScreen } from './features/feedback/FeedbackHistoryScreen'
export { FeedbackScreen } from './features/feedback/FeedbackScreen'
export type {
  FeedbackHistoryItem,
  FeedbackHistoryScreenProps,
  FeedbackScreenProps,
  FeedbackSubmitPayload,
  FeedbackStatus,
  FeedbackType,
} from '@ihui/types'
// web 收编第二十一批(2026-12-06):AI 生涯指导 —— 问卷/结果/导出一体,补 titleText / subtitleText /
// submitLabel / resultTitle / exportLabel 五槽(原屏页头与按钮写死中文)与 submitDisabled(必填未齐置灰,
// 对齐 web 原页 canSubmit);AiCareerFormData 并入 web 独有的 target 字段。
export { AiCareerScreen } from './features/ai-career/AiCareerScreen'
export type {
  AiCareerFieldKey,
  AiCareerFormData,
  AiCareerQuestion,
  AiCareerReportFormat,
  AiCareerScreenProps,
} from '@ihui/types'
// web 收编第二十批(2026-12-06):知识库列表 / 搜索结果两页共用一屏 —— 补 titleText /
// subtitleText / emptyText 三槽承载 Web 独立标题、副标题/结果摘要与「请输入关键词」空态;
// 形态从桌面左侧分类栏 + 底部分页统一为横滑 chips + 上拉加载(三端一份渲染)。
export { KnowledgeBaseListScreen } from './features/knowledge-base/KnowledgeBaseListScreen'
export type {
  KnowledgeBaseCategoryItem,
  KnowledgeBaseListItem,
  KnowledgeBaseListScreenProps,
} from '@ihui/types'
// 2026-12-08 补收编出口:Web 团队知识库页与错题本页已改用共享屏,但 pilot 门面漏导出
// TeamKnowledgeScreen / WrongQuestionsScreen,导致 Turbopack 静态导出校验直接断构建。
export { TeamKnowledgeScreen } from './features/team-knowledge/TeamKnowledgeScreen'
export type {
  TeamKnowledgeCreateItemValues,
  TeamKnowledgeCreateSpaceValues,
  TeamKnowledgeItemView,
  TeamKnowledgeMemberView,
  TeamKnowledgeScreenProps,
  TeamKnowledgeSpaceView,
} from './features/team-knowledge/TeamKnowledgeScreen'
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
// web 收编第十九批(2026-12-06):算法备案查询 —— 共享屏本就按 web 同口径实现(4 统计卡 + 搜索 +
// 类型/批次筛选 + 分页 + 复制),补 subtitle 槽(原副标题只取 shared 的 desc,Web 有独立文案);
// Web 无备案公示图片,images 不传即整块不渲染。形态从 7 列表格统一为卡片(三端一份渲染)。
export { ModelRecordScreen } from './features/model-record/ModelRecordScreen'
export type {
  ModelRecordItem,
  ModelRecordKindCount,
  ModelRecordQuery,
  ModelRecordQueryResult,
  ModelRecordScreenProps,
  ModelRecordStats,
} from '@ihui/types'
// web 收编第二十三批(2026-12-06):学生中心三页(我的资源 / 我的评论 / 我的课程)—— 三屏与 RN 同一份渲染,
// props 全注入式(items / page / totalPages / onPageChange / onDelete / onRefresh);词条走根翻译器
// (屏内用 myResourcesPage.* / myCommentsPage.* / myLessonsPage.* / studentPage.*,web 词包已同键补齐)。
export { MyResourcesScreen } from './features/student/MyResourcesScreen'
export { MyCommentsScreen } from './features/student/MyCommentsScreen'
export { MyLessonsScreen } from './features/student/MyLessonsScreen'
export type { MyResourceItem, MyResourcesScreenProps } from './features/student/MyResourcesScreen'
export type { MyCommentItem, MyCommentsScreenProps } from './features/student/MyCommentsScreen'
export type { MyLessonItem, MyLessonsScreenProps } from './features/student/MyLessonsScreen'

// web 收编第二十四批(2026-12-06):直播讲师列表 —— 屏按 web `/lecturers` 同口径实现(前端拼串搜索、
// 讲师卡、空态/错误态),props 零新增;词条走根翻译器(lecturer.* 与 common.*,web 词包同名键齐备)。
export { LiveLecturerListScreen } from './features/lecturer/LecturerListScreen'
export type { LiveLecturerListItem, LiveLecturerListScreenProps } from '@ihui/types'

// web 收编第二十五批(2026-12-06):四个「屏已在、页未收编」的存量屏 —— 直播讲师详情 /
// 资讯分类 / 知识库条目阅读 / AI 世界收藏。前三个屏注释本就写明「承载 web 对应对口页」,
// 但 Web 侧一直没接;知识库详情同时修一个真相 bug(后端只回 `{item}`,旧页按 `{article}` 读)。
export { LecturerProfileScreen } from './features/lecturer/LecturerProfileScreen'
export { NewsCategoryScreen } from './features/news/NewsCategoryScreen'
export { KnowledgeEntryReadingScreen } from './features/knowledge-base/KnowledgeEntryReadingScreen'
export { AiWorldCollectionScreen } from './features/ai-world/AiWorldCollectionScreen'
export type {
  LecturerProfileScreenProps,
  LiveLecturerChannelItem,
  NewsCategoryArticle,
  NewsCategoryScreenProps,
  KnowledgeEntryArticle,
  KnowledgeEntryNavItem,
  KnowledgeEntryReadingScreenProps,
} from '@ihui/types'
export type {
  AiWorldCollectionRow,
  AiWorldCollectionScreenProps,
} from './features/ai-world/AiWorldCollectionScreen'

// web 收编第二十六批(2026-12-06):邀请奖励 —— 屏要预格式化行视图(rewardText/expiresText/
// registeredText),由 web 承载器按原页同一套 Intl 参数拼好;词块 invitationsPage 已补进 web 词包。
export { InvitationsScreen } from './features/community/InvitationsScreen'
export type {
  InvitationStatus,
  InvitationRowView,
  InviteeRowView,
  InvitationsScreenProps,
} from './features/community/InvitationsScreen'

// web 收编第二十七批(2026-12-06):AI 世界条目编辑 —— 屏表单是 {name,description,categoryId,coverImage},
// 不提供 web 原页的 config 框(后端 zod 无此字段,提交即被 strip,填了也不生效)。
export { AiWorldEditScreen } from './features/ai-world/AiWorldEditScreen'
export type {
  AiWorldEditFormState,
  AiWorldEditCategoryOption,
  AiWorldEditScreenProps,
} from './features/ai-world/AiWorldEditScreen'

// web 收编第二十八批(2026-12-06):课程作业 —— 同时修真相 bug:后端 submit 的 zod 要求
// {url: 1..3000},旧 web 页裸发空 POST 恒 400;收编后作答链接是显式输入,提交带 {url}。
export { CourseHomeworkScreen } from './features/learn-homework/CourseHomeworkScreen'
export type {
  CourseHomeworkItem,
  CourseHomeworkScreenProps,
} from './features/learn-homework/CourseHomeworkScreen'

// web 收编第三十八批(2026-12-07):会员中心首页 —— 等级/积分/券/订单四卡 + 最近订单。
export { MemberDashboardScreen } from './features/member-dashboard/MemberDashboardScreen'
export type {
  MemberCardKey,
  MemberDashboardScreenProps,
  MemberOrderRow,
} from './features/member-dashboard/MemberDashboardScreen'

// web 收编第三十七批(2026-12-07):教育域笔记列表 —— 搜索 + 卡片网格 + 单条删除。
export { EduNotesScreen } from './features/edu-notes/EduNotesScreen'
export type { EduNoteItem, EduNotesScreenProps } from './features/edu-notes/EduNotesScreen'

// web 收编第三十六批(2026-12-07):会员通知/隐私偏好 —— 切换即保存的开关组。
export { MemberSettingsScreen } from './features/member-settings/MemberSettingsScreen'
export type {
  MemberPrefs,
  MemberSettingsScreenProps,
} from './features/member-settings/MemberSettingsScreen'

// web 收编第三十五批(2026-12-07):工作台首页 —— 问候/公告/学习进度三段屏内渲染,
// banner 会员卡与模块网格走 hero/modules 槽由端侧回填。
export { HomeDashboardScreen } from './features/home-dashboard/HomeDashboardScreen'
export type {
  HomeDashboardProgressItem,
  HomeDashboardScreenProps,
} from './features/home-dashboard/HomeDashboardScreen'

// web 收编第三十四批(2026-12-07):设置中心入口网格 —— 6 张入口卡纯展示,
// 端侧注入文案与目的地,桌面/移动同一份渲染。
export { SettingsHubScreen } from './features/settings-hub/SettingsHubScreen'
export type {
  SettingsHubEntry,
  SettingsHubIcon,
  SettingsHubScreenProps,
} from './features/settings-hub/SettingsHubScreen'

// web 收编第三十一批(2026-12-06):AI 世界详情屏补 footer 槽
// (相关推荐 + 无正文时的 AI 助手入口),related 双端点与分类解析留在承载器。
export { AiWorldDetailScreen } from './features/ai-world/AiWorldDetailScreen'
export type {
  AiWorldDetailData,
  AiWorldDetailScreenProps,
} from './features/ai-world/AiWorldDetailScreen'

// web 收编第三十批(2026-12-06):圈子发帖 —— 屏侧早就有 onPickImage/uploading 槽,
// 承载器用隐藏 file input + 跨端同源 uploadFileMultipart 接住上传链路,
// 因此该页从 desktop-only 改判可收编。
export { CirclePostScreen } from './features/community/CirclePostScreen'
export type {
  CircleOption,
  CirclePostImage,
  CirclePostScreenProps,
} from './features/community/CirclePostScreen'

// web 收编第二十九批(2026-12-06):成绩趋势 / 薄弱环节 —— 同时修三个假字段:
// 后端回 `{ weaknesses }`(旧页读 weakness 单数 ⇒ radar 恒空)、无 percentage(⇒ NaN)、
// 无 isWeak(⇒ 薄弱徽章恒不亮);归一逻辑在 web 承载器,屏按契约形状直取。
export { EduGradeTrendScreen } from './features/edu-grade-trend/EduGradeTrendScreen'
export type {
  EduGradeTrendEntry,
  EduGradeWeaknessItem,
  EduGradeTrendScreenProps,
} from '@ihui/types'

// 2026-12-08 补收编出口(构建门):以下 11 屏的 Web 承载页已经接入,但 pilot 门面漏导出,
// Turbopack 的静态导出校验会把「Export X doesn't exist」直接判死并阻断整次生产构建。
// 这里按屏所属 feature 一次性补齐组件 + 承载页实际引用的类型,不新增任何渲染逻辑。
export {
  AccountPoolScreen,
  ACCOUNT_POOL_PROVIDERS,
} from './features/account-pool/AccountPoolScreen'
export type {
  AccountPoolDraft,
  AccountPoolRow,
  AccountPoolScreenProps,
} from './features/account-pool/AccountPoolScreen'
export { ArtifactsScreen } from './features/artifacts/ArtifactsScreen'
export type { ArtifactItem, ArtifactsScreenProps } from './features/artifacts/ArtifactsScreen'
export { EduDashboardScreen } from './features/edu-dashboard/EduDashboardScreen'
export type {
  EduDashboardData,
  EduDashboardScreenProps,
} from './features/edu-dashboard/EduDashboardScreen'
export { EduNotesScreen } from './features/edu-notes/EduNotesScreen'
export type { EduNoteItem, EduNotesScreenProps } from './features/edu-notes/EduNotesScreen'
export { GroupsScreen } from './features/groups/GroupsScreen'
export type {
  GroupFormValues,
  GroupsScreenProps,
  GroupView,
} from './features/groups/GroupsScreen'
export { MemberDashboardScreen } from './features/member-dashboard/MemberDashboardScreen'
export type {
  MemberCardKey,
  MemberDashboardScreenProps,
  MemberOrderRow,
} from './features/member-dashboard/MemberDashboardScreen'
export { MemberSettingsScreen } from './features/member-settings/MemberSettingsScreen'
export type {
  MemberPrefs,
  MemberSettingsScreenProps,
} from './features/member-settings/MemberSettingsScreen'
export { MemoryScreen } from './features/memory/MemoryScreen'
export type { MemoryScreenProps } from './features/memory/MemoryScreen'
export { PatrolScreen } from './features/patrol/PatrolScreen'
export type {
  PatrolConfirmOptions,
  PatrolFormValues,
  PatrolRunView,
  PatrolScreenProps,
  PatrolTaskView,
} from './features/patrol/PatrolScreen'
export { RankingScreen } from './features/ranking/RankingScreen'
export type {
  RankingItem,
  RankingRange,
  RankingScreenProps,
} from './features/ranking/RankingScreen'
export { RepoWikiScreen } from './features/repo-wiki/RepoWikiScreen'
export type {
  RepoWikiDocView,
  RepoWikiScreenProps,
} from './features/repo-wiki/RepoWikiScreen'

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export { EduDashboardScreen } from './features/edu-dashboard/EduDashboardScreen'
export type {
  EduDashboardData,
  EduDashboardScreenProps,
} from './features/edu-dashboard/EduDashboardScreen'

export { AccountPoolScreen } from './features/account-pool/AccountPoolScreen'
export type {
  AccountPoolRow,
  AccountPoolDraft,
  AccountPoolScreenProps,
} from './features/account-pool/AccountPoolScreen'

export { ArtifactsScreen } from './features/artifacts/ArtifactsScreen'
export type { ArtifactItem, ArtifactsScreenProps } from './features/artifacts/ArtifactsScreen'

export { WrongQuestionsScreen } from './features/wrong-questions/WrongQuestionsScreen'
export type {
  WrongQuestionItem,
  WrongQuestionStats,
  WrongQuestionFilter,
  WrongQuestionExplanation,
  WrongQuestionsScreenProps,
} from './features/wrong-questions/WrongQuestionsScreen'

export { PatrolScreen } from './features/patrol/PatrolScreen'
export type {
  PatrolTaskView,
  PatrolRunView,
  PatrolFormValues,
  PatrolConfirmOptions,
  PatrolScreenProps,
  PatrolType,
  PatrolStatus,
} from './features/patrol/PatrolScreen'

export { GroupsScreen } from './features/groups/GroupsScreen'
export type {
  GroupView,
  GroupFormValues,
  GroupConfirmOptions,
  GroupFilter,
  GroupsScreenProps,
} from './features/groups/GroupsScreen'

export { RankingScreen } from './features/ranking/RankingScreen'
export type { RankingItem, RankingRange, RankingScreenProps } from '@ihui/types'

export { RepoWikiScreen } from './features/repo-wiki/RepoWikiScreen'
export type {
  RepoWikiDocView,
  RepoWikiKind,
  RepoWikiConfirmOptions,
  RepoWikiScreenProps,
} from './features/repo-wiki/RepoWikiScreen'

export { MemoryScreen } from './features/memory/MemoryScreen'
export type { MemoryScreenProps } from './features/memory/MemoryScreen'

export { TeamKnowledgeScreen } from './features/team-knowledge/TeamKnowledgeScreen'
export type {
  TeamKnowledgeSpaceView,
  TeamKnowledgeMemberView,
  TeamKnowledgeItemView,
  TeamKnowledgeKind,
  TeamKnowledgeRole,
  TeamKnowledgeCreateSpaceValues,
  TeamKnowledgeCreateItemValues,
  TeamKnowledgeConfirmOptions,
  TeamKnowledgeScreenProps,
} from './features/team-knowledge/TeamKnowledgeScreen'

export { CommunityHomeScreen } from './features/community-home/CommunityHomeScreen'
export type {
  CommunityHomeLabels,
  CommunityHomeBanner,
  CommunityHomeCategory,
  CommunityHomeAgent,
  CommunityHomeScreenProps,
} from './features/community-home/CommunityHomeScreen'

export { SupportScreen } from './features/support/SupportScreen'
export type {
  SupportTicketRow,
  SupportCategoryRow,
  SupportTicketCreateInput,
  SupportTicketDetailData,
  SupportTicketCommentRow,
  SupportTicketRatingRow,
  SupportScreenProps,
} from './features/support/SupportScreen'

export { TeamsScreen } from './features/teams/TeamsScreen'
export type {
  TeamCreateForm,
  TeamCardItem,
  TeamsScreenProps,
} from './features/teams/TeamsScreen'

export { ToolsScreen } from './features/tools/ToolsScreen'
export type { ToolRow, ToolCategory, ToolsScreenProps } from './features/tools/ToolsScreen'

// 智能体协作团队(第四十批,2026-12-08):总管派活面的团队/通讯/派单三合一屏。
export { AgentTeamsScreen } from './features/agent-teams/AgentTeamsScreen'
export type {
  AgentTeamsCandidate,
  AgentTeamsDirection,
  AgentTeamsEntryRow,
  AgentTeamsMemberRow,
  AgentTeamsScreenProps,
  AgentTeamsTeamRow,
} from './features/agent-teams/AgentTeamsScreen'

export { SkillMarketListScreen } from './features/skills-market/SkillMarketListScreen'
export type {
  SkillMarketEntryView,
  SkillMarketListScreenProps,
} from './features/skills-market/SkillMarketListScreen'

export { GenericListScreen } from './components/GenericListScreen'
export type {
  GenericListScreenProps,
  GenericListColumn,
  GenericListAction,
} from './components/GenericListScreen'
