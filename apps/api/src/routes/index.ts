// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { type FastifyInstance } from 'fastify'

import { healthRoutes } from './health.js'
import { authRoutes } from './auth.js'
import { usersRoutes } from './users.js'
import { workspaceRoutes } from './workspace.js'
import { workspaceCollabRoutes } from './workspace-collab.js'
import { workspaceAiRoutes } from './workspace-ai.js'
import { workspacePermissionRoutes } from './workspace-permissions.js'
// 行级归因读取面(2026-11-04):GET/PUT /api/workspace/attribution,判据住 @ihui/shared/attribution
import { workspaceAttributionRoutes } from './workspace-attribution.js'
import { fileRoutes } from './files.js'
import { fileMemberRoutes } from './file-members.js'
import { adminRoutes } from './admin.js'
import { i18nDashboardRoutes } from './i18n-dashboard.js'
import { notificationRoutes } from './notifications.js'
// 短信回调(腾讯云状态回执 + 上行退订)与后台短信管理(2026-10-26)
import { smsCallbackRoutes } from './sms-callback.js'
import { adminSmsRoutes } from './admin-sms.js'
// D43 会话内快捷笔记(第②格,2026-10-18):归属取令牌主体,整棵子树需登录
import { voiceNoteRoutes } from './voice-notes.js'
import { billingRoutes } from './billing.js'
import { searchRoutes } from './search.js'
import { auditRoutes } from './audit.js'
import { chatRoutes } from './chat.js'
import { chatModelCatalogRoutes } from './chat-model-catalog.js'
// 2026-11-27 I-03:会话输入草稿跨端共享(零迁移 user_preferences group=chat_draft)
import { chatDraftRoutes } from './chat-drafts.js'
import { chatModelRoutes } from './chat-models.js'
// D179(2026-09-30 用户拍板立项):会话 Issue 绑定/解绑 + Issue 搜索转发
import { chatIssueBindingRoutes } from './chat-issue-binding.js'
// D125(2026-10-23,owner 2026-09-27 拍板):多用户协作会话 —— 邀请(只读)+ 逐消息评论
import { chatCollabRoutes } from './chat-collab.js'
import { chatSkillsRoutes } from './chat-skills.js'
// 2026-12-07 补挂载:前端 apps/web/src/hooks/use-chat/send-message.ts:714 每轮发送前调
// POST /api/chat/cost-estimate 做「发送前知情」,此前未注册 ⇒ 恒 404 ⇒ CostEstimateBar 整体空转。
import { chatCostEstimateRoutes } from './chat-cost-estimate.js'
// 对话模板目录(2026-10-18 立服务端最小闭环):GET /api/chat/templates
import { chatTemplateRoutes } from './chat-templates.js'
import { teamRoutes } from './teams.js'
// 多 Agent 协作:团队实体 / 持久收件箱 / 产物转交(2026-11-04 立,agent_ 前缀表)
import { agentTeamRoutes } from './agent-team.js'
// 同一份团队的内部面(2026-12-08 立):只认内部服务票,给 ai-service 的 agent_teams 工具用
import { agentTeamsInternalRoutes } from './agent-teams-internal.js'
// 6 万席位专项 AT6-P1-02(2026-12-31):席位心跳表内部面,只认内部服务票(scope=agent-instances)
import { agentInstancesInternalRoutes } from './agent-instances-internal.js'
// 待你拍板统一队列(2027-01-01):审批单、总管确认与运行中待决策合并读取
import { masterDecisionsRoutes } from './master-decisions.js'
import { rbacRoutes } from './rbac.js'
import { workflowRoutes } from './workflows.js'
import { commentRoutes } from './comments.js'
import { communityRoutes } from './community.js'
import { socialRoutes } from './social.js'
import { interactionsRoutes } from './interactions.js'
import { promotionRoutes, adminPromotionRoutes } from './promotions.js'
import { gamificationRoutes } from './gamification.js'
import { freeTokensRoutes } from './free-tokens.js'
import accountPoolRoutes from './account-pool.js'
import { creditsUsageRoutes } from './credits-usage.js'
import { desktopPrefsRoutes } from './desktop-prefs.js'
import { pointsTasksRoutes } from './points-tasks.js'
import { pointsMallUserRoutes } from './points-mall-user.js'
import { userExtraRoutes } from './user-extras.js'
import { aiSkillsProxyRoutes } from './ai-skills-proxy.js'
import { aiToolsProxyRoutes } from './ai-tools-proxy.js'
import { contentRoutes, adminContentRoutes } from './content.js'
import { homeHighlightsRoutes } from './home-highlights.js'
import { homeOverviewRoutes } from './home-overview.js'
import { learnRoutes, adminLearnRoutes } from './learn.js'
import { deployDiagnosisRoutes } from './deploy-diagnosis.js'
import { systemRoutes, adminSystemRoutes } from './system.js'
import { examRoutes } from './exam.js'
import { orderRoutes, adminOrderRoutes } from './order.js'
import { liveRoutes, adminLiveRoutes } from './live.js'
import { teacherRoutes } from './teacher.js'
import { agentReviewRoutes } from './agent-reviews.js'
import { memberRoutes, adminMemberRoutes } from './member.js'
import { resourceRoutes, adminResourceRoutes } from './resource.js'
import { default as githubProjectRoutes } from './github-projects.js'
import { pointRoutes, adminPointRoutes } from './point.js'
import { usercenterRoutes } from './usercenter.js'
import { scheduleRoutes, adminScheduleRoutes } from './schedule.js'
import { statisticsRoutes, adminStatisticsRoutes } from './statistics.js'
import { messageRoutes, adminMessageRoutes } from './message.js'
import { topicRoutes, adminTopicRoutes } from './topic.js'
import { behaviorRoutes, adminBehaviorRoutes } from './behavior.js'
import { visitTrackingRoutes, adminVisitTrackingRoutes } from './visit-tracking.js'
import { analyticsRoutes, adminAnalyticsRoutes } from './analytics.js'
import { ossRoutes, adminOssRoutes } from './oss.js'
import { settingRoutes, adminSettingRoutes } from './setting.js'
import { carouselPublicRoutes } from './carousel.js'
import { newsRoutes, adminNewsRoutes } from './news.js'
import { newsMcpRoutes } from './news-mcp.js'
import { newsFeedsRoutes } from './news-feeds.js'
import { newsEngineRoutes } from './news-engine.js'
import { adminNewsPipelineRoutes } from './admin-news-pipeline.js'
import { adminNewsClustersRoutes } from './admin-news-clusters.js'
import { adminNewsIssuesRoutes } from './admin-news-issues.js'
import { adminNewsSourcesRoutes } from './admin-news-sources.js'
import { newsPipelineRoutes } from './news-pipeline.js'
import { newsIssuesRoutes } from './news-issues.js'
import { newsSearchRoutes } from './news-search.js'
import { newsAlertRoutes } from './news-alerts.js'
import { newsTopicsRoutes } from './news-topics.js'
import { newsResetsRoutes } from './news-resets.js'
import { newsFreeTokensRoutes } from './news-free-tokens.js'
import { newsAgentSkillRoutes } from './news-agent-skill.js'
import { certificateRoutes, adminCertificateRoutes } from './certificate.js'
import { paymentGatewayRoutes, adminPaymentGatewayRoutes } from './payment-gateway.js'
import paymentUsdtRoutes from './payment-usdt.js'
import { refundAuditRoutes, adminRefundAuditRoutes } from './refund-audit.js'
import { financeRoutes } from './finance.js'
import { authExtendedRoutes } from './auth-extended.js'
import authPasskeyRoutes from './auth-passkey.js'
import { authSsoRoutes } from './auth-sso.js'
import { authCarrierRoutes } from './auth-carrier.js'
import { vipRoutes, adminVipRoutes } from './vip.js'
// 盈利模式目录：公开价目表 + 管理员毛利看板（2026-12-09 补注册：此前文件存在但未接线，算力包页因此 404）
import { monetizationRoutes, adminMonetizationRoutes } from './monetization.js'
// P0-3a/b 配套:AI 模型定价公开查询(/api/ai-pricing, /api/ai-pricing/stats, /api/ai-pricing/:modelId)
import aiPricingRoutes from './ai-pricing.js'
import { developerPortalRoutes } from './developer-portal.js'
import { agentsRoutes } from './agents.js'
import { goodsRoutes } from './goods.js'
import { agentsKanbanRoutes } from './agents-kanban.js'
import { taskMessagesRoutes } from './task-messages.js'
import { oauthKeysRoutes } from './oauth-keys.js'
import { plazaRoutes } from './plaza.js'
import { shareFirstRoutes } from './share-first.js'
import { knowledgeRagRoutes } from './knowledge-rag.js'
import { crewRoutes } from './crew.js'
import { agenticServiceRoutes } from './agentic-service.js'
import { adminEduExtendedRoutes, adminCourseAuditRoutes } from './edu-extended.js'
import aiCallbackRoutes from './ai-callback.js'
import internalUserBroadcastRoutes from './internal-user-broadcast.js'
import internalRelayAccountPoolCredentialRoutes from './internal-relay-account-pool-credential.js'
import internalRelayUserPoolRoutes from './internal-relay-user-pool.js'
import internalToolInvocationLedgerRoutes from './internal-tool-invocation-ledger.js'
import { adminSysRoutes, menuRoutersRoutes } from './admin-sys.js'
import { dictPublicRoutes } from './dict.js'
import { eduPublicRoutes } from './edu-public.js'
import { aiVendorRoutes, adminAiVendorRoutes, aiVendorV2Routes } from './ai-vendors.js'
import { aiAudioRoutes } from './ai-audio.js'
import { customerServiceRoutes, adminCustomerServiceRoutes } from './customer-service.js'
import { gdprRoutes } from './gdpr.js'
import { clawdbotRoutes } from './clawdbot.js'
// 工作簿 agent 命令面(goal-b45 F 席,2026-11-02 立):open/read/write/save/close 五命令,
// 非破坏式保存 + 公式不回缓存值。注册面判据见 tests/workbook-routes-registered.test.ts。
import { workbookRoutes } from './workbook.js'
import { tenantRoutes } from './tenant.js'
import { tenantPlatformAppRoutes } from './tenant-platform-apps.js'
import canaryRoutes from './canary.js'
import tboxRoutes from './tbox.js'
// 2026-08-31 六组功能:ab-testing/ai-grading/certificate-serials/gen-table/live-gifts/tbox-points
import { abTestingRoutes } from './ab-testing.js'
import { aiGradingRoutes } from './ai-grading.js'
import { certificateSerialsRoutes } from './certificate-serials.js'
import { genTableRoutes } from './gen-table.js'
import { genDataRoutes } from './gen-data.js'
import { genUiGenerateRoutes } from './gen-ui.js'
import { genUiDriftRoutes } from './gen-ui-drift.js'
import { genUiSpecEventsRoutes } from './gen-ui-spec-events.js'
import { genUiSpecTokenRoutes } from './gen-ui-spec-token.js'
import { liveGiftsRoutes } from './live-gifts.js'
import { tboxPointsRoutes } from './tbox-points.js'
import stockRoutes from './stock.js'
import agentExtendedRoutes from './agent-extended.js'
import eduExtendedRoutes from './edu-extended.js'
import systemExtendedRoutes, { adminCategoryDictionaryRoutes } from './system-extended.js'
import aiExtendedRoutes from './ai-extended.js'
// D126 铺路:engine-voice 用户态代理(语音会话,上游 ai-service /api/engine/voice/*)
import engineVoiceRoutes from './engine-voice.js'
// 签到助手网关代理(2026-10-23 立):/api/checkin/* 透传 ai-service,移动端/桌面端共用
import checkinProxyRoutes from './checkin-proxy.js'
// 连接器用户 OAuth 回调代理(2026-11-24 立):/api/callback/connectors/oauth → ai-service
import connectorOAuthCallbackProxyRoutes from './connector-oauth-callback-proxy.js'
import { mcpExtendedRoutes } from './mcp-extended.js'
// 控制帧 get_context_usage / stop_task / seed_read_state 的引擎 RPC 代理(方法白名单)
import engineControlFrameRoutes from './engine-control-frames.js'
import miscExtendedRoutes from './misc-extended.js'
import aiGenerationRoutes from './ai-generation.js'
import { aiChatStreamRoutes } from './ai-chat-stream.js'
import { llmModelsRoutes } from './llm-models.js'
// M-20 补建：14 个 API 模块路由
import toolsRoutes from './tools.js'
import rankingRoutes from './ranking.js'
import { adminGamificationRoutes } from './gamification-admin.js'
import developerRoutes from './developer.js'
import appVersionRoutes from './app-version.js'
import monitorRoutes from './monitor.js'
import webhooksRoutes from './webhooks.js'
import webhookTriggerRoutes from './webhooks-trigger.js'
import packagesRoutes from './packages.js'
import zhihuiValueRoutes, { adminZhihuiValueRoutes } from './zhihui-value.js'
import { adminFiatAccountRoutes, fiatAccountRoutes } from './fiat-account.js'
import { paperTradingRoutes } from './paper-trading.js'
import traderRoutes from './trader.js'
import sdksRoutes from './sdks.js'
import miniprogramRoutes from './miniprogram.js'
import productIdentityRoutes from './product-identity.js'
import groupsRoutes from './groups.js'
// G-962 #72 补建：报名记录聚合路由
import signUpsRoutes from './sign-ups.js'
// M-23 补建：AI 定价引擎路由
import { pricingRoutes } from './pricing.js'
// M-22 补建：散点缺失路由
import { aiUserModelChatRoutes } from './ai-user-model-chat.js'
import { adminFaqRoutes } from './admin-faq.js'
// P3 深度层:AI 教育引擎(SRS 间隔复习)+ LangGraph 升级(interrupt HITL + streaming)
import { srsReviewRoutes } from './srs-review.js'
import { agentLanggraphRoutes } from './agent-langgraph.js'
// P0:Agent Canvas 整图 DAG 一次性执行(转发 ai-service /api/langgraph/canvas/run)
import { agentCanvasRoutes } from './agent-canvas.js'
import { adminZoneRoutes } from './admin-zone.js'
import { adminDemandSquareRoutes } from './admin-demand-square.js'
import { zhsLegacyRoutes } from './zhs-legacy.js'
import { zhsOrganizationRoutes, adminZhsOrganizationRoutes } from './zhs-organization.js'
// F-520(2026-11-13):organization.ts 此前是死文件,现补 requireAdmin 后正式注册
import { organizationRoutes } from './organization.js'
import { userAgentFreeTimesRoutes, adminUserAgentFreeTimesRoutes } from './user-agent-free-times.js'
import { masterProfileRoutes } from './master-profile.js'
import { masterRunsRoutes } from './master-runs.js'
import { masterScheduleRoutes } from './master-schedule.js'
import { masterProjectsRoutes } from './master-projects.js'
import { masterToolPackRoutes } from './master-tool-pack.js'
// 总管变现路径 · 上架草案（2026-12-17）：/api/master/monetize-draft，LLM 生成结构化上架草案
import { masterMonetizeRoutes } from './master-monetize.js'
import { serviceCatalogRoutes, adminServiceCatalogRoutes } from './service-catalog.js'
import { serviceInquiryRoutes } from './service-inquiry.js'
import { shareContentRoutes } from './share-content.js'
// 历史项目缺失端点补齐（从 legacy-completion.ts 拆分为 9 个业务模块文件,完整路径 /api/legacy/* 不变）
import { legacyExamRoutes } from './legacy-exam.js'
import { legacyLearnRoutes } from './legacy-learn.js'
import { legacyLiveRoutes } from './legacy-live.js'
import { legacyAskRoutes } from './legacy-ask.js'
import { legacyBatchRoutes } from './legacy-batch.js'
import { legacyOssRoutes } from './legacy-oss.js'
import { legacyCommunityRoutes } from './legacy-community.js'
import { legacyWorkWechatRoutes } from './legacy-work-wechat.js'
import { legacyStudyRoutes } from './legacy-study.js'
// R101 补建：WS live-chat 房间实时聊天（/ws/live-chat?roomId=xxx）
import { liveChatWsRoutes } from './ws/live-chat.js'
// R101 补建：课程/小节视频签名 URL 端点
import { learnVideoRoutes } from './learn/get-lesson-video.js'
// R101 补建：AdminContent 统一 CRUD（POST/PATCH/DELETE /api/admin/content/{type}/:id）
import { adminContentCrudRoutes } from './admin/content/crud.js'
// P0-3/P0-4 补建：AI 资讯聚合 + AI 教育模块
import aiFeedRoutes from './ai-feed.js'
import leaderboardRoutes from './leaderboard.js'
import aiEducationRoutes from './ai-education.js'
import eduAiManagementRoutes from './edu-ai-management.js'
import { hrAttendanceRoutes } from './hr-attendance.js'
import { capabilityAppsRoutes } from './capability-apps.js'
// 生成式应用平台(2026-11-29 补挂载):此前 7 个路由文件全在、API 未注册,
// 生产重启即 404;运行中的旧进程只是尚未重启才看着正常。
import { genAppRoutes } from './gen-apps.js'
import { genAppAiRoutes } from './gen-apps-ai.js'
import { genAppDataRoutes } from './gen-apps-data.js'
import { genAppAssetRoutes, publicGenAppAssetRoutes } from './gen-app-assets.js'
// 2026-12-07 补挂载:2026-11-29 那次「7 个路由文件全在、API 未注册」的收口漏了这个第 8 个。
// 前端 apps/web/src/gen-app/client.ts 已在调 /api/gen-apps/:id/code-blocks(保存/编译/列状态),
// 未注册即恒 404,自定义代码区块整体空转。
import { genAppCodeRoutes } from './gen-apps-code.js'
import { publicGenAppRoutes } from './public-gen-apps.js'
import { appSquareRoutes } from './app-square.js'
import { genAppAdminRoutes } from './gen-app-admin.js'
import { reasoningTranslationRoutes } from './reasoning-translation.js'
import { hrJobRoutes } from './hr-jobs.js'
import { hrDailyRoutes } from './hr-daily.js'
import { hrApprovalRoutes } from './hr-approval.js'
import { hrImportRoutes } from './hr-import.js'
import { hrSettleRoutes } from './hr-settle.js'
import { hrPayrollRoutes } from './hr-payroll.js'
import { hrPayoutRoutes } from './hr-payout.js'
import { hrLifecycleRoutes } from './hr-lifecycle.js'
// 薪资配置录入(2026-11-13 立):员工薪资/地区社保费率/个税专项 —— 算薪的前置数据入口。
// 之前只建了路由文件没挂载,导致算薪永远缺配置、只能绕过 HTTP 直接改库。
import { hrSalaryConfigRoutes } from './hr-salary-config.js'
import { socialInsuranceRoutes } from './social-insurance.js'
// 人事补口(2026-11-24 立):排班落点/社保增减员台账/年终奖单独计税/经济补偿/算薪复核留痕
import { hrShiftSocialRoutes } from './hr-shift-social.js'
import { hrExpenseRoutes } from './hr-expense.js'
import { hrGradeRoutes } from './hr-grade.js'
import { hrPerfRoutes } from './hr-perf.js'
import { hrTrainingRoutes } from './hr-training.js'
import { hrCompRoutes } from './hr-comp.js'
// 财务代账账套(RP-48,2026-11-23 立):客户/账套/科目/期初/凭证/余额/结账/报表。
// 与 AI 工具的分工:工具负责算,本路由负责把结果落成可跨期连续的账。
import { finAccountingRoutes } from './fin-accounting.js'
import { companyOpsRoutes } from './company-ops.js'
import { workflowTodoRoutes } from './workflow-todo.js'
import { aiTaskTemplatesRoutes } from './ai-task-templates.js'
// 教育食堂采购记账(2026-09-19 立):AI 小票三轮核对 + 台账/供应商/统计/导出
import eduCanteenRoutes from './edu-canteen.js'
// F3 真实缺口补齐(2026-08-15):技能分类管理 + 元学习闭环路由
import skillCategoriesRoutes from './skill-categories.js'
import metaLearnerRoutes from './meta-learner.js'
import { fileVersionRoutes } from './file-version.js'
import { callbackLogRoutes } from './callback-log.js'
// P1-6 断点续传(2026-09-13 立):独立路由文件,避免改动并行会话 WIP 中的 chat.ts
import { chatResumeRoutes } from './chat-resume.js'
import { chatSessionHandoffRoutes } from './chat-session-handoff.js'

// R65 补建：M-52 分片上传 + M-54 财务扩展 + M-56 支付扩展 + M-67 实名认证
import { chunkedUploadRoutes } from './chunked-upload.js'
import { financeExtendedRoutes } from './finance-extended.js'
import { paymentExtendedRoutes } from './payment-extended.js'
import { paymentRecurringRoutes } from './payment-recurring.js'
import { authIdentityRoutes } from './auth-identity.js'

// R67 补建：M-55 通知扩展 + M-66 教育平台 + M-72 支付状态 WS
import { educationPlatformRoutes } from './education-platform.js'
// 网信办「算法/模型备案」公开查询(2026-09-06 立,全网已备案模型/算法查询)
import algorithmRecordRoutes from './algorithm-record.js'

// R66 补建：M-44 remote + M-55 notification + M-57 content + M-60 org + M-61 AI图片编辑
import { remoteExtendedRoutes } from './remote-extended.js'
import { notificationExtendedRoutes } from './notification-extended.js'
import { contentExtendedRoutes } from './content-extended.js'
import { aiImageEditRoutes } from './ai-image-edit.js'

// R68 补建：M-21 开放平台 Feature Center 后端路由
import { featureCenterRoutes } from './feature-center.js'

// 旧版 Office / OpenDocument → PDF 预览转换(文档中心/项目文件/IDE 共用)
import { officePreviewRoutes } from './office-preview.js'
import { officeAiRoutes } from './office-ai.js'
import { officePrintRoutes } from './office-print.js'

// 插件市场后端路由(2026-07-22 立,复用 user_preferences 表,零迁移)
import { pluginsRoutes } from './plugins.js'

// AI 自动控制路由(2026-07-22 立,跨端:ai-service ↔ api ↔ extension/desktop)
import { agentControlRoutes } from './agent-control.js'

// 浏览器降级路由(2026-07-22 立,P1 WorkPanel iframe 降级:截图 + 探测)
import { browserRoutes } from './browser.js'
import { embedProxyRoutes } from './embed-proxy.js'
// 统一记忆读写路由(P0-3,cli/ai-service/api 三端记忆同步中枢)
import { memoryRoutes } from './memory.js'
// Skill 持久化路由(P0-2,管理自进化生成的 skill)
import { skillsRoutes } from './skills.js'
// Design 预览路由(P3 深度层,desktop 画布 + 预览:POST /design/preview + GET /design/previews)
import { designRoutes } from './design.js'
// 三端联动任务调度(P3 深度层,mobile-rn → api WS → desktop 执行:dispatch/result/list/devices)
import { tasksRoutes } from './tasks.js'
// IM 平台 gateway 路由(P1-1,对齐 Hermes Agent 25+ 平台 gateway:webhook 接收 + 出站发送 + 适配器配置)
import { imGatewayRoutes } from './im-gateway.js'
// 微信智联路由(2026-11-23 立,账号级扫码/长轮询/会话/消息/发送/AI 分析/MCP 工具)
import { wechatHubRoutes } from './wechat-hub.js'
import { wechatHubAutomationRoutes } from './wechat-hub-automation.js'
import { wechatHubOperationsRoutes } from './wechat-hub-operations.js'
import { wechatHubKnowledgeRoutes } from './wechat-hub-knowledge.js'

// R68 补建：M-64 ask 模块扩展端点
import { askExtendedRoutes } from './ask-extended.js'
// admin/asks 管理后台问答端点
import { adminAskRoutes } from './admin-asks.js'

// 死表激活：敏感词 / 协议 / 汇率 / 私信管理
import { adminSensitiveWordsRoutes } from './admin-sensitive-words.js'
// O29 维护公告邮件发信入口(renderMaintenanceNoticeEmail 装车)
import { adminMaintenanceNoticeRoutes } from './admin-maintenance-notice.js'
import { agreementPublicRoutes, adminAgreementsRoutes } from './admin-agreements.js'
import { exchangeRatePublicRoutes, adminExchangeRateRoutes } from './admin-exchange-rate.js'
import { adminPrivateLettersRoutes } from './admin-private-letters.js'

// P0-3 补建：M-81 管理后台页面后端 API（菜单管理 + 需求审核 + 在线用户）
import { adminExtendedRoutes } from './admin-extended.js'
// M-85/M-87 补建：SRS 媒体服务器 + 远程设备任务管理
import { srsRoutes } from './srs.js'
import { remoteDeviceRoutes } from './remote-device.js'
// 远程控制在线设备(内存房间表,与 /ws/remote 同进程同源;区别于上面的任务管理型设备)
import { remoteDevicesRoutes } from './remote-devices.js'

// 前端页面后端路由补齐
import { aiWorldRoutes } from './ai-world.js'
import { biDashboardRoutes } from './bi-dashboard.js'
import { dramaRoutes } from './drama.js'
import { distributionRoutes } from './distribution.js'
// 用户级 LLM 平台配置（每用户独立 API Key + 模板 + 测试连通 + 拉取模型）
import { userLlmConfigRoutes } from './user-llm-configs.js'
// 用户级 LLM 平台配置 v2(2026-07-22 立,1:N provider-model,与 v1 并存)
import { userLlmConfigV2Routes } from './user-llm-configs-v2.js'
import { cliImportRoutes } from './cli-import.js'
// 外部会话导入(D28:Claude Code/Codex/Cursor/Aider 会话迁入即用,2026-09-20 新增)
import { conversationImportRoutes } from './conversation-import.js'
// 导入会话 → 知识库(2026-10-03 新增:让导入的会话可被 RAG 检索到)
import { conversationKnowledgeRoutes } from './conversation-knowledge.js'
// 自媒体 skill(公众号文章 + 口播稿,2026-07-20 新增)
import { selfMediaRoutes } from './self-media-routes.js'
// 多平台发布代理(账号/任务/历史/统计,代理到 ai-service,2026-07-20 新增)
import { publishRoutes } from './publish-routes.js'
import { publishAnalyticsRoutes } from './publish-analytics.js'
// 抖音本人账号只读数据面(官方 CLI,2026-12-05 新增)
import { douyinWorkspaceRoutes } from './douyin-workspace.js'
import { adminGrayReleaseRoutes } from './admin-gray-release.js'
import { adminErrorDashboardRoutes } from './admin-error-dashboard.js'
import { adminApiPlatformRoutes } from './admin-api-platform.js'
// 前端管理端缺失路由补建（真实 CRUD + 空数据桩）
import { adminMissingRoutes } from './admin-missing-routes.js'
// 内容运营真实 CRUD（6 个端点，替代 admin-missing-routes 中的空桩）
import { adminContentOpsRoutes } from './admin-content-routes.js'
// 鉴权/教育/学习真实 CRUD（11 个端点，替代空桩）
import { adminAuthEduRoutes } from './admin-auth-edu-routes.js'
// 监控/统计路由（19 个真实聚合端点，替代空桩）
import { adminMonitoringRoutes } from './admin-monitoring-routes.js'
// 生产在线端监控大屏数据聚合（2026-10-16 新增）
import { adminOpsWallboardRoutes } from './admin-ops-wallboard.js'
import { adminDeployProgressRoutes } from './admin-deploy-progress.js'
import { adminAppReleaseWallboardRoutes } from './admin-app-release-wallboard.js'
// 监控面板原生查询代理（Prometheus/Loki，2026-10-18 新增）
import { adminMonitorPanelsRoutes } from './admin-monitor-panels.js'
// 服务器运维/恢复中心巡检（2026-12-16 新增）
import { adminServerRecoveryRoutes } from './admin-server-recovery.js'
// 插件市场统计(2026-07-22 新增,热度/安装量/点击量监测)
import { adminPluginStatsRoutes } from './admin-plugin-stats.js'
// 商城路由（10 个端点，替代空桩）
import { adminShopRoutes } from './admin-shop-routes.js'
// 发票抬头路由（4 个端点，替代空桩）
import { adminInvoicesRoutes } from './admin-invoices.js'
// 税局会话号池路由（/api/admin/tax-session/*，2026-12-15 新增）
import taxSessionRoutes from './tax-session.js'
// 应用上架平台（店铺）会话云端托管路由（/api/admin/store-session/*，2026-12-26 新增）
import storeSessionRoutes from './store-session.js'
// 前端用户端缺失路由补建（54 个路由：空数据桩）
import { missingUserRoutes } from './missing-user-routes.js'
import { miniappPublicFallbackRoutes } from './miniapp-public-fallback-routes.js'
import { miniappOpenRoutes } from './miniapp-open.js'
import { miniappCompatRoutes } from './miniapp-compat-routes.js'
// 小程序支付链后端契约（2026-10-30 立）：可用券列表 / 订单选券改价 / 余额支付
import { miniappPayRoutes } from './miniapp-pay-routes.js'
import { publicSocketRoutes } from './public-socket.js'
// OpenClaw 控制台 8 面板后端端点（memory/skills/automation/channels/tools/gateway/sessions/stats）
import { openclawRoutes } from './openclaw-routes.js'
// 补建：文章列表 / 用户签到 / 教育课程作业评分证书 / 学习记录上传
import { articleRoutes } from './articles.js'
import { userCheckinRoutes } from './user.js'
import { eduSupplementaryRoutes } from './edu-supplementary-routes.js'
// 前端补建路由（按模块分组，原 stub 命名已废弃）
import { frontendAdminRoutes } from './admin-extended/index.js'
import { aiFrontendRoutes } from './ai-frontend-routes.js'
import { eduFrontendRoutes } from './edu-frontend-routes.js'
import { courseMobileRoutes } from './course-mobile-routes.js'
import { circleMobileRoutes } from './circle-mobile-routes.js'
import { mobileChatRoutes } from './mobile-chat-routes.js'
import { userSecurityRoutes } from './user-security-routes.js'
import { userSecurityConfigRoutes } from './user/security-config-routes.js'
import { otherRoutes } from './other/index.js'

// 收款落地页(API 自包含 HTML,平台独占)
import { landingRoutes } from './landing.js'

// P1-2 补建：报表生成器（接线 excel/pdf 孤儿服务）
import { adminReportRoutes } from './report.js'

// 孤儿路由接线(2026-07-22 整合:5 个路由有完整 api-client 封装但 server.ts 漏挂载,前端调用 404)
import mailRoutes from './mail.js'
import wrongQuestionRoutes from './wrong-questions.js'
import examMarkingRoutes from './exam-marking.js'
import authCodeRoutes from './auth-codes.js'
import privateLetterRoutes from './private-letters.js'

// P2-2 补建：公告系统 CLI 专用端点（/api/cli/announcements/*）
import { announcementsRoutes } from './announcements.js'

// P3-2 补建：Telemetry 极简上报端点（/api/v1/telemetry/ingest）
import { telemetryRoutes } from './telemetry.js'

// P1-3 补建：推送服务（FCM + 个推 HTTP API，无 SDK 依赖）
import { pushRoutes, adminPushRoutes } from './push.js'

// 设备推送 token 注册表路由(2026-09-06 立):PUT/DELETE /api/devices/token
import { devicesRoutes } from './devices.js'

// G3 产物管线(2026-10-30 立):GET /api/artifacts/:id/download 按 id 直查+归属校验
import { artifactRoutes } from './artifacts.js'
// 用户态 Magpie 产物自助操作(2026-12-27 产物统一 P3)
import { artifactsMagpieUserRoutes } from './artifacts-magpie-user.js'

// G4 计费弹性(2026-10-30 立):GET /api/pricing-rules + /api/admin/pricing-rules CRUD
import { pricingRulesRoutes } from './pricing-rules.js'

// G6 企业治理(2026-10-30 立):/api/org/billing/summary + /api/org/policies(组织管理员守卫)
import { orgBillingRoutes } from './org-billing.js'

// P1-4 补建：文件转码服务（FFmpeg 子进程封装）
import { transcodeRoutes, adminTranscodeRoutes } from './transcode.js'

// P1-5 补建：迁移缺口补全（7 个后端缺失路由文件）
import { webrtcVoiceRoutes } from './webrtc-voice.js'
import { luyalaRoutes } from './ai-vendors/luyala.js'
import { outboundRoutes } from './outbound.js'
import { aiVideoComposeRoutes } from './ai-video-compose.js'
import { legacyLangchainRoutes } from './legacy-langchain.js'
import { rewardedVideoAdRoutes } from './rewarded-video-ad.js'
import { agentRuntimeRoutes } from './agent-runtime.js'
import { repoWikiRoutes } from './repo-wiki.js'
// 知识库 Wiki(2026-12-29 起 Web/RN 同批;路由/服务/api-client 三件都在库,唯独这里没注册 ⇒
// /api/wiki/* 生产 404。与 team-memory 同型教训:路由自身测试自己 app.register 挂载,查不出"没注册"。
import { wikiRoutes } from './wiki.js'
// Knowledge Card:仓库级任务经验卡(2026-09-10 新增,2-1 项目知识引擎)
import { knowledgeCardRoutes } from './knowledge-card.js'
// D29 团队记忆面(2026-09-25 接):路由/服务/api-client 端点/web 页四件早在库,
// 唯独这里没注册 ⇒ /api/team-memory 生产 404。注册面判据见 tests/team-memory-routes-registered.test.ts。
import { teamMemoryRoutes } from './team-memory.js'
// D29 团队级知识引擎(G-35,2026-09-26 立):空间/成员/条目/修订审计四表 + 12 条显式路径
import { knowledgeTeamRoutes } from './knowledge-team.js'
import automationsRoutes from './automations.js'
// 个人中枢(2026-11-30 立,个人智能体批次 0):工作项收件箱只读 + 面板投影(幂等)。
import { hubRoutes } from './hub.js'
// O37 页内 AI 诊断(2026-12-03 立):公开匿名面,失败页/空态「原因 + 下一步」。
// 公开登记同源三处:plugins/public-paths.ts(AUTH+TENANT)、plugins/csrf.ts、本文件注册。
import { aiAssistRoutes } from './ai-assist.js'
import patrolRoutes from './patrol.js'
import githubAppRoutes from './github-app.js'
// D30① 无人值守修复闭环的信源入口(2026-09-25 用户批准挂载)。
// 该 router 自带 HMAC 校验,不依赖 cookie 会话 ⇒ 无需 CSRF token(豁免见 plugins/csrf.ts 的同一条精确路径)。
import githubWebhookRoutes from './github-webhook.js'
import { createAgentRunRoutes } from './agent-runs.js'
import { createCommandAckRoutes } from './command-acks.js'
import { createKvFromRedis } from '../services/run-idempotency.js'

// R81 补建：D 盘 旧平台_zhs_py 代理类路由
import { tencentHunyuan3dRoutes } from './tencent-hunyuan-3d.js'

// P1-3/P1-4 补建：智能体分类字典缓存 + 分类同步 API（迁移自 旧平台_zhs_py/api/agent_category_cache_api.py + category_sync_api.py）
import { agentCategoriesCacheRoutes } from './agent-categories-cache.js'
import { categorySyncRoutes } from './category-sync.js'
// G-1058623③ 补建：智能体分类字典公开双键端点（api-client getAgentCategories 的精确路径）
import { agentCategoryDictRoutes } from './agent-category-dict.js'
// 对外公开 API(/v1/*,API Key 鉴权,2026-07-22 立)
import v1PublicRoutes from './v1-public.js'
import v1GeminiRoutes from './v1-gemini.js'
// 对外公开 API — AI 核心类路由(/v1/*,2026-07-22 立,20 个 AI 核心端点:chat/embeddings/models/agent 高级执行)
import v1AiCoreRoutes from './v1-ai-core.js'
// 对外公开 API — 多模态类路由(/v1/*,2026-07-22 立,21 个端点:audio/images/videos/3d/generation)
import v1MultimodalRoutes from './v1-multimodal.js'
// mcode 号池媒体生成(/api/minimax-mcode/*,OAuth 票 + agent 积分账本,2026-12-03 立)
import minimaxMcodeMediaRoutes from './minimax-mcode-media.js'
// 对外公开 API — 知识工具类路由(/v1/*,2026-07-22 立,57 个端点:knowledge/mcp/memory/messages/files/user/workflow)
import v1KnowledgeToolsRoutes from './v1-knowledge-tools.js'
// P3 深度层:Inline Diff Apply 后端入口(POST /api/v1/ai/apply-diff,2026-07-22 立)
import { aiApplyDiffRoutes } from './v1-apply-diff.js'
// P3 深度层:代码库语义搜索路由(POST /api/v1/codebase/search 等,2026-07-22 立)
import { codebaseSearchRoutes } from './v1-codebase-search.js'
// P3 深度层:DAP debug 代理路由(代理到 ai-service /api/v1/debug/*,2026-07-22 立)
import { debugRoutes } from './debug.js'

// P3 深度层 Wave 11:6 大对齐能力(2026-07-22 立)
// 终端集成(遵循统一工程规范)
import { terminalRoutes } from './terminal.js'
// 远程终端控制面(2026-12-09):主机库/常用命令/隧道通道/真连探测。
// 单独拆文件而不是塞进 terminal.ts —— 这一层管"配置与通道",terminal.ts 管"跑起来的会话"。
import { remoteConsoleRoutes } from './remote-console.js'
import { wsTerminal } from '../plugins/terminal-ws.js'
import terminalCleanup from '../plugins/terminal-cleanup.js'
// Rules 引擎(文件存储 .ihui-agent/rules/*.md + 热加载 + 4 种匹配)
import { rulesRoutes } from './rules.js'
// Hook 服务(事件总线 + JSONLogic 条件 + 4 执行器)
import hooksRoutes from './hooks.js'
// 多通道消息总线(Wave 3 W3-2,飞书/钉钉/TG/Slack/Discord/微信 统一消息总线)
import { messageBusRoutes } from './message-bus.js'
// Plan/Spec 模式(spec 生成 + 模板)
import { specRoutes } from './spec.js'
// Context Engineering(遵循统一工程规范)
import { contextMentionRoutes } from './context-mentions.js'
// D166(承 V4 §9.4③):链接预览轻量探测(发送前"能不能读、读到什么标题")
import { urlPreviewRoutes } from './url-preview.js'
// Subagent 派单 UI(落地 AGENTS.md §11 派单格式)
import { subagentDispatchRoutes } from './subagent-dispatch.js'
import { superAgentRoutes } from './super-agent.js'
// RP-40:超级智能体 webhook 回调落账重放(挂载按 IHUI_SUPER_AGENT_PUMP 门控,见下方注册处)
import { superAgentWebhookRoutes } from './super-agent-webhook.js'
// 跨支柱编排中枢(2026-07-23 立,6 支柱协同 + LLM 预算 + 统一遥测)
import { orchestrationRoutes } from './orchestration.js'
// A 套壳:SaaS Admin API 代理(迁移自 web 端 app/api/admin-saas/[...path]/route.ts)
import { adminSaasProxyRoutes } from './admin-saas-proxy.js'
// A 套壳:SaaS 租户配额真实数据源(拦截 /customers/:slug/quota,基于 tenants/tenant_quotas/ai_cost_records)
import { adminSaasQuotaRoutes } from './admin-saas-quota.js'
// 资源上游自动同步中心(2026-07-24 立,CRUD + 同步触发 + webhook 接收 + BullMQ 每 6h 定时拉取)
import { registrySyncRoutes } from './registry-sync.js'

// 2026-07-24 国安级安全升级(E2-E5):MFA + 审计链 + 安全挑战
import mfaRoutes from './mfa.js'
import { auditLogRoutes } from './audit-log.js'
// 86C:审计证据导出的非对称签名出口(admin 只读 2 端点:signed/public-key)
import { auditEvidenceExportRoutes, auditEvidencePublicKeyRoutes } from './audit-evidence-export.js'
import { securityRoutes } from './security.js'

// P0-4 补建:智能体创作核心接口(迁移自旧项目 aiModels.js,4 类端点:我的创作/收费配置 CRUD/agent 配置查询/工作流搜索)
import agentCreationRoutes from './agent-creation.js'
// P0-5 模型 API 网关(2026-07-29 立,4 个 admin 路由 + 1 个公开路由 + 1 个 developer 路由)
import relayModelsRoutes from './admin/relay-models.js'
import relayArtifactsAdminRoutes from './admin/relay-artifacts.js'
import relayKeyPoolRoutes from './admin/relay-key-pool.js'
import relayAccountPoolRoutes from './admin/relay-account-pool.js'
import relayAccountPoolCapabilityRoutes from './admin/relay-account-pool-capability.js'
// 号池自助授权会话(2026-11-17 立:免客户端 OAuth 设备授权 / PAT 直贴入池)
import adminRelayAuthSessionRoutes from './admin/relay-auth-sessions.js'
import relayDiscoveryRoutes from './admin/relay-discovery.js'
import relayLogsRoutes from './admin/relay-logs.js'
import adminRelayStatsRoutes from './admin/relay-stats.js'
import { relayPublicRoutes } from './relay-public.js'
import developerRelayRoutes from './developer-relay.js'
// developer 用户侧:网关 Key 的 MCP 白名单用户自助(P14 批次 A1,2026-12-27)
import developerRelayGatewayMcpRoutes from './developer-relay-gateway-mcp.js'
// developer 用户侧:API Key 一键接入配置生成器(2026-09-16,对齐 Sub2API)
import developerRelayBootstrapRoutes from './developer-relay-bootstrap.js'
// developer 用户侧:Key 批量管理(2026-09-16,对齐 bulkEdit)
import developerRelayKeysAdminRoutes from './developer-relay-keys-admin.js'
// Usage 重度分析(2026-09-16,第三轮对齐补强 K)
import developerRelayUsageAnalyticsRoutes from './developer-relay-usage-analytics.js'
// 备份作业系统(2026-09-16,补强 V)
import adminBackupJobsRoutes from './admin/backup-jobs.js'
// 号池调度精细控制(2026-09-16,补强 Y)
import adminRelayKeySchedulingRoutes from './admin/relay-key-scheduling.js'
// 容量与趋势看板(2026-09-16,补强 X)
import adminRelayCapacityRoutes from './admin/relay-capacity.js'
// 运营控制台模块 CRUD(2026-09-17,4-4-12):lottery/points-mall/promotion-rules/tax
import { consoleModulesRoutes as adminConsoleModulesRoutes } from './admin/console-modules.js'
// 上游错误透传规则(2026-09-16,五轮补强)
import adminRelayErrorRulesRoutes from './admin/relay-error-rules.js'
// 提示词审计(2026-09-17,补强 54)
import adminRelayPromptAuditRoutes from './admin/relay-prompt-audit.js'
// 路由组管理(2026-12-20,对标 Magpie routing group)
import adminRelayRoutingGroupsRoutes from './admin/relay-routing-groups.js'
// 配额总览(2026-12-20,对标 Magpie quota)
import adminRelayQuotaRoutes from './admin/relay-quota.js'
// Insights › Masking 状态与 Try it(2026-12-20)
import adminRelayPrivacyRoutes from './admin/relay-privacy.js'
// 插件搜索 API 管理(2026-12-20)
import adminRelayPluginSearchRoutes from './admin/relay-plugin-search.js'
// 插件登录态管理(2026-12-20,对标 Magpie plugin login)
import adminRelayPluginAuthRoutes from './admin/relay-plugin-auth.js'
// 插件工具管理(2026-12-21,对标 Magpie 插件 tool 钩子)
import adminRelayPluginToolsRoutes from './admin/relay-plugin-tools.js'
// 插件市场发现(2026-12-20,对标 Magpie Discover)
import adminRelayPluginMarketRoutes from './admin/relay-plugin-market.js'
// 插件安装管理(2026-12-20,对标 Magpie 插件市场)
import adminRelayPluginInstallRoutes from './admin/relay-plugin-install.js'
// pi 包 registerProvider 运行时(2026-12-20,对标 Magpie pi package 插件)
import adminRelayPiProvidersRoutes from './admin/relay-pi-providers.js'
// models.dev 模型元数据(2026-12-20)
import adminRelayModelsDevRoutes from './admin/relay-modelsdev.js'
// Agent 网关接入管理(2026-12-20,对标 Magpie Web 管理页)
import adminRelayAgentConfigRoutes from './admin/relay-agent-config.js'
// Agent Library(2026-12-21,对标 Magpie Library:指令 / MCP / 技能统一写入各 Agent)
import adminRelayLibraryRoutes from './admin/relay-library.js'
// 网关 OTLP 导出(2026-12-21,对标 Magpie Settings → Observability)
import adminRelayObservabilityRoutes from './admin/relay-observability.js'
// Magpie 导入链接(2026-12-21,对标 magpie://import 与 magpie import)
import adminRelayImportRoutes from './admin/relay-import.js'
import adminRelayMagpieRemoteRoutes from './admin/relay-magpie-remote.js'
// Magpie 登录会话（内置浏览器 + 号池，2026-12-21 第 172 批）
import adminRelayMagpieSignInRoutes from './admin/relay-magpie-signin.js'
// Magpie 用量账本管理接口（2026-12-22 第 242 批）
import adminRelayMagpieUsageRoutes from './admin/relay-magpie-usage.js'
// Magpie 网关 Key MCP 白名单（浏览器管理员版，2026-12-23 第 340 批）
// Magpie 供应商搜索开关（浏览器管理员版，2026-12-23 第 339 批）
import adminRelayMagpieProvidersRoutes from './admin/relay-magpie-providers.js'
import adminRelayMagpieGatewayKeysRoutes from './admin/relay-magpie-gateway-keys.js'
// 模型上游名映射 model wire（对标 Magpie model wire，2026-12-21 第 176 批）
import adminRelayModelWireRoutes from './admin/relay-model-wire.js'
// Library MCP router(2026-12-21,对标 Magpie /mcp/magpie/hub)
import magpieLibraryHubRoutes from './magpie-library-hub.js'
// Library 专用 API(2026-12-21,对标 Magpie /v1/magpie/admin/library/*)
import v1MagpieLibraryRoutes from './v1-magpie-library.js'
// Management API(2026-12-21,对标 Magpie /v1/magpie/admin/*)
import v1MagpieAdminRoutes from './v1-magpie-admin.js'
// Magpie 远端只读接口（limit/accounts/quotas，2026-12-21 第 174 批）
import v1MagpieRemoteRoutes from './v1-magpie-remote.js'
// Magpie 原生接口透传（/v1/magpie/native/<provider>/<path>，2026-12-22 第 262 批）
import v1MagpieNativeRoutes from './v1-magpie-native.js'
// Codex web.run 搜索（/v1/alpha/search，2026-12-23 第 296 批）
import v1MagpieAlphaSearchRoutes from './v1-magpie-alpha-search.js'
// 自有 MCP 服务清单（/v1/magpie/mcp，2026-12-23 第 298 批）
import v1MagpieOwnMcpRoutes from './v1-magpie-own-mcp.js'
// Ollama 端点发现（2026-12-23 第 292 批，对标 Magpie /api/version|/api/tags|/api/show）
import v1MagpieOllamaRoutes from './v1-magpie-ollama.js'
import { v1SystemOneRoutes } from './v1-systemone.js'
// 用户自定义属性(2026-09-17,补强 55)
import adminRelayUserAttributesRoutes from './admin/relay-user-attributes.js'
// 运营洞察(2026-09-17,补强 62,差异化)
import adminRelayInsightsRoutes from './admin/relay-insights.js'
// 用量›上下文拆解(2026-12-21,对标 Magpie context breakdown)
import adminRelayContextBreakdownRoutes from './admin/relay-context-breakdown.js'
// 加密备份与多电脑同步(2026-12-21,对标 Magpie backup & sync)
import adminRelayBackupRoutes from './admin/relay-backup.js'
// auto 组隐藏/恢复(2026-12-21,对标 Magpie auto group)
import adminRelayAutoGroupsRoutes from './admin/relay-auto-groups.js'
// 数据管理(2026-09-17,补强 56)
import adminRelayDataManagementRoutes from './admin/relay-data-management.js'
// 企业合规闭环(2026-09-17,补强 61,差异化:认证/发票/合同/对公结算)
import adminRelayEnterpriseRoutes from './admin/relay-enterprise.js'
import relayEnterpriseRoutes from './relay-enterprise.js'
// 插件系统(2026-09-17,补强 59,声明式插件零代码执行)
import adminRelayPluginsRoutes from './admin/relay-plugins.js'
// 渠道公开监控(2026-09-16,第三轮对齐补强 O)
import relayMonitorPublicRoutes from './relay-monitor-public.js'
// 告警规则引擎管理(2026-09-16,补强 U)
import adminRelayAlertRulesRoutes from './admin/relay-alert-rules.js'
import developerApiKeyGroupsRoutes from './developer/api-key-groups.js'
// P0-7 API Key 安全粒度管理(2026-07-31 立,admin 侧管理用户/租户 API Key + 过期/IP白名单/模型白名单/token上限)
import relayApiKeysRoutes from './admin/relay-api-keys.js'
// P0 网关造血能力对齐批次(2026-07-31 立):Anthropic 原生格式 + 兑换码 + 模型映射
import adminModelMappingsRoutes from './admin/model-mappings.js'
import adminRedemptionCodesRoutes from './admin/redemption-codes.js'
import adminRelayCommissionRoutes from './admin/relay-commission.js'
import adminCouponsRoutes from './admin/coupons.js'
import adminRelayChannelsRoutes from './admin/relay-channels.js'
import adminTieredPricingRoutes from './admin/tiered-pricing.js'
import adminTopupConfigRoutes from './admin/topup-config.js'
import adminRelayPricingRoutes from './admin/relay-pricing.js'
// 分时(高峰/低谷)倍率规则管理(2026-09-16 立)
import adminRelayPeakPricingRoutes from './admin/relay-peak-pricing.js'
import adminUserBillingGroupsRoutes from './admin/user-billing-groups.js'
import v1MessagesRoutes from './v1-messages.js'
// P0 第二批次(2026-07-31 立):rerank/moderations + realtime + mcp-gateway + midjourney 4 个对外端点
import v1RerankModerationsRoutes from './v1-rerank-moderations.js'
import { v1RealtimeRoutes } from './v1-realtime.js'
import v1McpGatewayRoutes from './v1-mcp-gateway.js'
// Magpie 对齐的网关工具 MCP（/mcp/magpie/search 与 /mcp/magpie/image，2026-12-20）
import magpieToolsMcpRoutes from './magpie-tools-mcp.js'
// 设置 MCP（/mcp/magpie/settings，2026-12-22 第 263 批）
import magpieSettingsMcpRoutes from './magpie-settings-mcp.js'
// 会话 MCP（/mcp/magpie/sessions，2026-12-22 第 264 批）
import magpieSessionsMcpRoutes from './magpie-sessions-mcp.js'
// 本机 Agent 信箱 MCP（/mcp/magpie/mailbox，2026-12-23 第 299 批）
import magpieMailboxMcpRoutes from './magpie-mailbox-mcp.js'
// 跨 Agent 记忆 MCP（/mcp/magpie/memory，2026-12-23 第 300 批）
import magpieMemoryMcpRoutes from './magpie-memory-mcp.js'
// 本机产物页 Artifacts MCP 与沙箱页面读取（/mcp/magpie/artifacts、/a/*，2026-12-23 第 301 批）
import magpieArtifactsManageRoutes from './magpie-artifacts-manage.js'
import magpieArtifactsMcpRoutes from './magpie-artifacts-mcp.js'
import magpieArtifactsPageRoutes from './magpie-artifacts-page.js'
import v1MidjourneyRoutes from './v1-midjourney.js'
import v1ResponsesRoutes from './v1-responses.js'
import v1Assistants from './v1-assistants.js'
import v1ProtocolCompletenessRoutes from './v1-protocol-completeness.js'
// P0-18 Batch API(2026-08-01 立,OpenAI/Anthropic Batch 兼容,BullMQ 异步处理 + 50% 折扣计费)
import v1Batches from './v1-batches.js'
// O7(2026-09-21)OAuth 2.1 / OIDC 提供方:discovery + RFC 7591 DCR + introspect/revoke/rotation
// 三个插件路径写全、**不带 prefix**(discovery 规范要求 /.well-known/* 在根路径)
import { oauthAuthorizationServerRoutes } from './oauth-authorization-server.js'
import { oauthRegisterRoutes } from './oauth-register.js'
import { oauthTokensRoutes } from './oauth-tokens.js'
// G-100(2026-10-28)Apple AASA:根路径 / .well-known/ 匿名可读(file.aizhs.top 隧道转到本服务)
import { appleAppSiteAssociationRoutes } from './apple-app-site-association.js'
// P0-20b 参数覆盖规则管理(2026-08-01 立,admin CRUD + dry-run 预览)
import adminRelayParamOpsRoutes from './admin/relay-param-ops.js'
// Relay Webhook 订阅自助管理 + admin 调试面板(2026-08-01 立,relay 调用事件订阅 + 重试 + HMAC 签名)
import developerWebhooksRoutes from './developer/webhooks.js'
import adminWebhookDebugRoutes from './admin/webhook-debug.js'
// 资源上下文管理(7 端点:列表/创建/详情/更新/删除/绑定/按会话查询)+ 交易员流水统计(4 端点:流水/汇总/按日/排行)
import resourceContextRoutes from './resource-context.js'
import traderStatsRoutes from './trader-stats.js'
// Subagent 扩展路由(2026-07-24 立,补建前端调用但后端缺失的端点:/api/subagents/*)
import { subagentsExtendedRoutes } from './subagents-extended-routes.js'
// AI 助教路由代理(把 /api/ai-tutor/* 透传到 ai-service,避免前端直连 CORS)
import { aiTutorRoutes } from './ai-tutor-routes.js'
// AI 批改 thin 代理(只转发到 ai-service /api/ai-marking/grade,不落库)
import { aiMarkingProxyRoutes } from './ai-marking-proxy.js'
import internalAiMarkingPoolRoutes from './internal-ai-marking-pool.js'
// Newsletter 订阅路由(定价页转化率优化配套,lead capture)
import newsletterRoutes from './newsletter.js'
// Google Play 封闭测试招募名单(网页收集邮箱 + admin 导出 CSV)
import playTestersRoutes from './play-testers.js'
// 挣钱中心仪表盘后端(P0 挣钱核心,4 端点:overview/byok-trend/referral/funnel)
import { earningsRoutes } from './earnings-routes.js'
// P0 第四批次(2026-07-31 立):public-status + api-key-shares + export-csv + relay-conversations 4 个新路由
import publicStatusRoutes from './public-status.js'
import apiKeySharesRoutes from './api-key-shares.js'
import exportCsvRoutes from './admin/export-csv.js'
import relayConversationsRoutes from './relay-conversations.js'
// P0-28 配套(2026-08-01 立):渠道配额管理 admin 端点(GET/PATCH /api/admin/relay/channels)
import channelQuotaAdminRoutes from './admin/channel-quota.js'
// 移动端运营统计(2026-08-06 立):GET /api/admin/mobile-stats(真实聚合,requireAdmin)
import mobileStatsRoutes from './admin/mobile-stats.js'
// O6 能力开放登记表的运行期入口(根级 preHandler,详见 utils/open-capability-gate.ts)
import { openCapabilityGateway } from '../utils/open-capability-gate.js'
// 86A2(2026-09-28 立):CLI 工具证据流水摄入路由 POST /api/cli/audit/tool-invokes
import { cliToolInvokeAuditRoutes } from './cli-tool-invoke-audit.js'
// 86H(2026-09-28 立):CLI agent 审批决策摄入路由 POST /api/cli/audit/tool-approvals
import { cliToolApprovalAuditRoutes } from './cli-tool-approval-audit.js'

export function registerRoutes(server: FastifyInstance) {
  // O6(2026-09-21)`/api` 面机器凭据入口闸:仅放行 config/open-capability-registry.ts
  // 逐条登记过的 (方法, 路径)。未携带 API Key → 本钩子完全 no-op,存量人 JWT 行为不变;
  // 携带 API Key 但不在登记表 → 不放行,由端点自身 authenticate() 照旧判 401(默认拒绝)。
  server.addHook('preHandler', openCapabilityGateway)

  server.register(healthRoutes, { prefix: '/api' })
  server.register(authRoutes, { prefix: '/api/auth' })
  server.register(usersRoutes, { prefix: '/api/users' })
  server.register(workspaceRoutes, { prefix: '/api/workspace' })
  server.register(workspaceCollabRoutes, { prefix: '/api/workspace' })
  // Workspace AI 能力：swarm/subagents/agent_loop/sandbox/computer_use/codebase_index/permissions 等 15 个子模块
  server.register(workspaceAiRoutes, { prefix: '/api/workspace' })
  server.register(workspacePermissionRoutes, { prefix: '/api/workspace' })
  server.register(workspaceAttributionRoutes, { prefix: '/api/workspace' })
  // 文件管理增强 API：/api/files/*（/api/tags 已迁至 socialRoutes）
  server.register(fileRoutes, { prefix: '/api' })
  server.register(fileMemberRoutes, { prefix: '/api' })
  // mcode 号池媒体生成：/api/minimax-mcode/{pool,credits,images,videos}
  server.register(minimaxMcodeMediaRoutes, { prefix: '/api/minimax-mcode' })
  server.register(adminRoutes, { prefix: '/api/admin' })
  server.register(i18nDashboardRoutes, { prefix: '/api/admin' })
  server.register(notificationRoutes, { prefix: '/api' })
  // 短信回调不走登录态(厂商回调),鉴权由 SMS_CALLBACK_TOKEN / IP 白名单两道闸负责
  server.register(smsCallbackRoutes, { prefix: '/api/sms/callback' })
  server.register(adminSmsRoutes, { prefix: '/api/admin/sms' })
  server.register(voiceNoteRoutes, { prefix: '/api/voice-notes' })
  server.register(billingRoutes, { prefix: '/api' })
  server.register(searchRoutes, { prefix: '/api' })
  server.register(auditRoutes, { prefix: '/api/admin' })
  server.register(teamRoutes, { prefix: '/api/teams' })
  // 独立前缀与人类工作区团队隔离,避免 /api/teams/:id 的既有语义被覆盖
  server.register(agentTeamRoutes, { prefix: '/api' })
  // 内部面不用人类 JWT,只认内部服务票(scope=agent-teams);对外不可达
  server.register(agentTeamsInternalRoutes, { prefix: '/api/internal/agent-teams' })
  // 6 万席位心跳/检索内部面(scope=agent-instances),对外不可达
  server.register(agentInstancesInternalRoutes, { prefix: '/api/internal/agent-instances' })
  // 待你拍板统一队列:GET /api/master/pending-decisions + 工具确认/驳回代理
  server.register(masterDecisionsRoutes, { prefix: '/api/master' })
  server.register(chatRoutes, { prefix: '/api/chat' })
  // 2026-12-02 立:聊天模型统一目录(平台 + 号池一份清单,带 channel)
  server.register(chatModelCatalogRoutes, { prefix: '/api/chat' })
  // 草稿独立子树:GET/PUT/DELETE /api/chat/drafts + /presence
  server.register(chatDraftRoutes, { prefix: '/api/chat/drafts' })
  // D179(2026-09-30 用户拍板立项):POST/DELETE /api/chat/conversations/:id/issue + POST /api/chat/issues/search
  server.register(chatIssueBindingRoutes, { prefix: '/api/chat' })
  // D125:协作会话(邀请/评论)挂同一 /api/chat 前缀,与会话归属判定同域
  server.register(chatCollabRoutes, { prefix: '/api/chat' })
  // Chat 多模型直连:deepseek/deepseek_ws/kling/multi/qwen/qwen_omni/zhipu/history/旧平台
  server.register(chatModelRoutes, { prefix: '/api/chat' })
  // 用户自定义 AI 对话框技能(2026-07-21 新增,Skill 库统一面板支撑):GET/POST/PATCH/DELETE /api/chat/skills
  server.register(chatSkillsRoutes, { prefix: '/api/chat/skills' })
  server.register(chatCostEstimateRoutes, { prefix: '/api/chat' })
  // 对话模板目录(2026-10-18 立):GET /api/chat/templates —— web /chat/templates 页 + CLI `ihui chat templates`
  // + extension sidepanel 三侧消费者的共同数据源;需登录,只下发 status=published 的白名单投影。
  server.register(chatTemplateRoutes, { prefix: '/api/chat' })
  // RBAC: /api/roles /api/permissions /api/users/:id/roles /api/admin/rbac/check
  server.register(rbacRoutes, { prefix: '/api' })
  server.register(workflowRoutes, { prefix: '/api' })
  // 评论与反馈：/api/comments/* /api/feedbacks/* /api/admin/feedbacks/*
  server.register(commentRoutes, { prefix: '/api' })
  // 社区圈子与问答：/api/circles/* /api/asks/*
  server.register(communityRoutes, { prefix: '/api' })
  // 社交关系：/api/follows /api/favorites /api/subscriptions /api/tags
  server.register(socialRoutes, { prefix: '/api' })
  // 互动统一入口：/api/interactions/like /comment /follow(复用 comments + social query)
  server.register(interactionsRoutes, { prefix: '/api/interactions' })
  // 邀请码 / 活动 / 优惠券：/api/invitations /api/activities /api/coupons + /api/admin/activities /api/admin/coupons
  server.register(promotionRoutes, { prefix: '/api' })
  server.register(adminPromotionRoutes, { prefix: '/api/admin' })
  // 公告 / 帮助 / 文档：/api/announcements /api/help/* /api/docs + /api/admin/announcements /api/admin/help/articles /api/admin/docs
  server.register(contentRoutes, { prefix: '/api' })
  // 首页「最新动态」全自动播报源(应用版本 + 能力上新),与后台公告/活动并行供首页聚合
  server.register(homeHighlightsRoutes, { prefix: '/api' })
  // 首页各分页实时数据(大模型数 / 接口数 / 智能体数),60 秒缓存
  server.register(homeOverviewRoutes, { prefix: '/api' })
  server.register(adminContentRoutes, { prefix: '/api/admin' })
  // 学习模块：/api/learn/* + /api/admin/learn/*
  server.register(learnRoutes, { prefix: '/api' })
  server.register(adminLearnRoutes, { prefix: '/api/admin' })
  // 管理台 AI 部署诊断：POST /api/admin/deploy-diagnosis（整条子树走 requireAdmin，登录+roleId 门禁在 handler 内）
  server.register(deployDiagnosisRoutes, { prefix: '/api/admin' })
  // 智汇值等级 / 签到 / 排行榜：/api/zhihui-value/*
  server.register(gamificationRoutes, { prefix: '/api/zhihui-value' })
  // 免费额度雷达(2026-11-30):列表/汇总/标记领取/撤销/我的收集册
  server.register(freeTokensRoutes, { prefix: '/api/free-tokens' })
  server.register(accountPoolRoutes)
  // 按日智汇值消耗聚合（只读，需登录）：/api/zhihui-value/usage/daily
  server.register(creditsUsageRoutes, { prefix: '/api/zhihui-value' })
  // 桌面端偏好跨设备漫游（需登录，整棵子树强制鉴权）：/api/desktop/prefs
  server.register(desktopPrefsRoutes, { prefix: '/api' })
  server.register(pointsTasksRoutes, { prefix: '/api/zhihui-value' })
  // 智汇值商城用户端：GET/POST /api/zhihui-value/mall/redeem*(读 points_mall_products、写 points_mall_orders+智汇值流水)
  server.register(pointsMallUserRoutes, { prefix: '/api/zhihui-value' })
  server.register(userExtraRoutes, { prefix: '/api/user' })
  server.register(aiSkillsProxyRoutes, { prefix: '/api/ai-skills' })
  // A2A / Personas 透传移动端(2026-12-14 立):/api/a2a/*、/api/personas*(编排走既有 orchestrationRoutes)
  server.register(aiToolsProxyRoutes, { prefix: '/api' })
  // 系统配置 / 集成 / API 日志 / 系统事件：/api/configs + /api/admin/configs /api/admin/integrations /api/admin/logs /api/admin/events
  server.register(systemRoutes, { prefix: '/api' })
  server.register(adminSystemRoutes, { prefix: '/api/admin' })
  // 考试模块：/api/exam/papers /api/exam/records + /api/admin/exam/papers /api/admin/exam/questions
  server.register(examRoutes, { prefix: '/api' })
  // 教育订单：/api/orders/* + /api/admin/orders/*
  server.register(orderRoutes, { prefix: '/api' })
  server.register(adminOrderRoutes, { prefix: '/api/admin' })
  // 直播模块：/api/live/* + /api/admin/live/*
  server.register(liveRoutes, { prefix: '/api' })
  server.register(adminLiveRoutes, { prefix: '/api/admin' })
  // 讲师目录：/api/teacher/*(用户 × 已发布课程的真实聚合 + user_follows 关注)
  server.register(teacherRoutes, { prefix: '/api' })
  // 用户评价：/api/agent-reviews(本人名下智能体收到的评价，agent_reviews 真实表)
  server.register(agentReviewRoutes, { prefix: '/api' })
  // 会员模块：/api/members/* + /api/admin/members/*
  server.register(memberRoutes, { prefix: '/api' })
  server.register(adminMemberRoutes, { prefix: '/api/admin' })
  // 资源库：/api/resources/* + /api/admin/resources/*
  server.register(resourceRoutes, { prefix: '/api' })
  server.register(adminResourceRoutes, { prefix: '/api/admin' })
  // GitHub 开源项目库：/api/github-projects/*
  server.register(githubProjectRoutes, { prefix: '/api' })
  // 教育积分：/api/edu-points/* + /api/admin/edu-points/*
  server.register(pointRoutes, { prefix: '/api' })
  server.register(adminPointRoutes, { prefix: '/api/admin' })
  // 用户中心扩展：/api/admin/usercenter/*
  server.register(usercenterRoutes, { prefix: '/api/admin' })
  // 定时任务调度 + 浏览记录异步落库：/api/schedule/* + /api/admin/schedule/*
  server.register(scheduleRoutes, { prefix: '/api' })
  server.register(adminScheduleRoutes, { prefix: '/api/admin' })
  // 统计模块：/api/statistics/* + /api/admin/statistics/*
  server.register(statisticsRoutes, { prefix: '/api' })
  server.register(adminStatisticsRoutes, { prefix: '/api/admin' })
  // 站内消息：/api/messages/* + /api/admin/messages/*
  server.register(messageRoutes, { prefix: '/api' })
  server.register(adminMessageRoutes, { prefix: '/api/admin' })
  // 专题模块：/api/topics/* + /api/admin/topics/*
  server.register(topicRoutes, { prefix: '/api' })
  server.register(adminTopicRoutes, { prefix: '/api/admin' })
  // 行为追踪：/api/behavior/* + /api/admin/behavior/*
  server.register(behaviorRoutes, { prefix: '/api' })
  server.register(adminBehaviorRoutes, { prefix: '/api/admin' })
  // 访问追踪：/api/visit-tracking/* + /api/admin/visit-tracking/*
  server.register(visitTrackingRoutes, { prefix: '/api' })
  server.register(adminVisitTrackingRoutes, { prefix: '/api/admin' })
  server.register(analyticsRoutes, { prefix: '/api' })
  server.register(adminAnalyticsRoutes, { prefix: '/api/admin' })
  // O37 页内 AI 诊断:POST /api/ai-assist/diagnose(匿名,逐 IP 限流,模型不可达回落规则表)
  server.register(aiAssistRoutes, { prefix: '/api' })
  // 对象存储：/api/oss/* + /api/admin/oss/*
  server.register(ossRoutes, { prefix: '/api' })
  server.register(adminOssRoutes, { prefix: '/api/admin' })
  // 教育设置：/api/edu-settings/* + /api/admin/edu-settings/*
  server.register(settingRoutes, { prefix: '/api' })
  server.register(adminSettingRoutes, { prefix: '/api/admin' })
  // 公开轮播图：/api/carousels（无需登录，仅返回 status=1）
  server.register(carouselPublicRoutes, { prefix: '/api' })
  // 资讯模块：/api/news/* + /api/admin/news/*
  server.register(newsRoutes, { prefix: '/api' })
  server.register(newsMcpRoutes, { prefix: '/api' })
  server.register(newsFeedsRoutes, { prefix: '/api' })
  server.register(newsEngineRoutes, { prefix: '/api' })
  server.register(adminNewsPipelineRoutes, { prefix: '/api/admin' })
  server.register(adminNewsClustersRoutes, { prefix: '/api/admin' })
  server.register(adminNewsIssuesRoutes, { prefix: '/api/admin' })
  server.register(adminNewsSourcesRoutes, { prefix: '/api/admin' })
  server.register(newsPipelineRoutes, { prefix: '/api' })
  server.register(newsIssuesRoutes, { prefix: '/api' })
  server.register(newsSearchRoutes, { prefix: '/api' })
  server.register(newsAlertRoutes, { prefix: '/api' })
  server.register(newsTopicsRoutes, { prefix: '/api' })
  // 五家额度重置监控（codex / antigravity / claude / grok-bot / minimax）：/api/news/resets* + Agent Markdown + Atom 订阅源
  server.register(newsResetsRoutes, { prefix: '/api' })
  // Token 羊毛公开读取（网页 JSON + Agent Markdown）：/api/news/free-tokens、/api/news/agent/free-tokens
  server.register(newsFreeTokensRoutes, { prefix: '/api' })
  server.register(newsAgentSkillRoutes, { prefix: '/api' })
  server.register(adminNewsRoutes, { prefix: '/api/admin' })
  // 证书模块：/api/certificates/* + /api/admin/certificates/*
  server.register(certificateRoutes, { prefix: '/api' })
  server.register(adminCertificateRoutes, { prefix: '/api/admin' })
  // 教育扩展模块：/api/admin/edu/notes /api/admin/edu/offline-records /api/admin/edu/uploaded-certs /api/admin/edu/uploaded-papers
  server.register(adminEduExtendedRoutes, { prefix: '/api' })
  // 系统管理后端(迁移自 admin_panel.py):/api/admin/menu /api/admin/logininfor /api/admin/notice /api/admin/job /api/admin/online /api/admin/dept /api/admin/post /api/admin/config /api/admin/dict
  server.register(adminSysRoutes, { prefix: '/api/admin' })
  server.register(menuRoutersRoutes, { prefix: '/api/admin/menu' })
  // 公开字典查询(登录用户可用,无需 admin):/api/dict/data/type/:dictType
  server.register(dictPublicRoutes, { prefix: '/api/dict' })
  // 代理 / 广场 / 智能体服务
  server.register(agentsRoutes, { prefix: '/api' })
  // 商品目录:G-962 B8 /api/goods/select(购物车,公开在架商品)
  server.register(goodsRoutes, { prefix: '/api' })
  server.register(agentsKanbanRoutes, { prefix: '/api' })
  // D25 统一任务看板:任务消息(@任务引用跨任务发消息)
  server.register(taskMessagesRoutes, { prefix: '/api' })
  // OAuth 私钥管理(多租户 JWT/RS256 签名密钥轮转):/api/oauth-keys/generate|rotate|revoke|list|active
  server.register(oauthKeysRoutes, { prefix: '/api/oauth-keys' })
  server.register(plazaRoutes, { prefix: '/api/plaza' })
  server.register(shareFirstRoutes, { prefix: '/api' })
  // 知识库 RAG:/api/knowledge/health /ingest /search /rag-context /docs /docs/:id /docs/:id/chunks /docs/:id (DELETE) /docs/batch-delete
  server.register(knowledgeRagRoutes, { prefix: '/api/knowledge' })
  // 多智能体 Crew: 13 端点 (会话/任务/消息/Runs流式/Artifacts) + AgentRegistry 5 角色
  server.register(crewRoutes, { prefix: '/api/crew' })
  server.register(agenticServiceRoutes, { prefix: '/api/agent' })

  // AI 回调端点(由 AI service 推理完成后 POST 调用,入队 aiCallback)
  server.register(aiCallbackRoutes)
  // D154:MCP 连接状态的 per-user 下行入口(ai-service → apps/api → WS 常连)
  server.register(internalUserBroadcastRoutes)
  // O64:号池凭证回写内网端点(ai-service 签到引擎自刷新 → 号池 CAS 回流)
  server.register(internalRelayAccountPoolCredentialRoutes)
  server.register(internalRelayUserPoolRoutes)
  // 教育 AI 批改个人号池算力内网端点(ai-service → 只用发起人本人号池，2026-12-22)
  server.register(internalAiMarkingPoolRoutes)
  // B04:工具调用明细账内部摄入腿(ai-service agent 循环 → tool_invocation_ledger)
  server.register(internalToolInvocationLedgerRoutes)

  // 支付网关：微信/支付宝/基金/对账（R1 补完）
  server.register(paymentGatewayRoutes, { prefix: '/api' })
  server.register(adminPaymentGatewayRoutes, { prefix: '/api/admin' })
  // USDT 加密货币支付网关(P0-23):/api/payment/usdt/* + /api/admin/payment/usdt/*
  server.register(paymentUsdtRoutes, { prefix: '/api' })
  // 收款落地页(无 prefix,直接 /landing)
  server.register(landingRoutes)
  // 退款审核管理：退款列表/审核/驳回/详情/统计
  server.register(refundAuditRoutes, { prefix: '/api' })
  server.register(adminRefundAuditRoutes, { prefix: '/api/admin' })
  // 财务模块：佣金/分销/Token/提现（R1 补完）
  server.register(financeRoutes, { prefix: '/api' })
  // 多登录扩展：密码/邮箱/用户名/OAuth2/Google/微信/企微/验证码/绑定/SK（R1 补完）
  server.register(authExtendedRoutes, { prefix: '/api' })
  // Passkey WebAuthn 无密码登录(P0-22):/api/auth/passkey/register|auth/*
  server.register(authPasskeyRoutes, { prefix: '/api' })
  // SSO 统一登录：code 生成/交换/统一登出/token 验证（跨子项目共享登录态）
  server.register(authSsoRoutes, { prefix: '/api/auth' })
  // 运营商一键登录(闪验 Univerify 聚合):POST /api/auth/login/carrier
  server.register(authCarrierRoutes, { prefix: '/api/auth' })
  // VIP 会员：等级/购买/我的 + admin（R1 补完）
  server.register(vipRoutes, { prefix: '/api' })
  server.register(adminVipRoutes, { prefix: '/api/admin' })
  server.register(monetizationRoutes, { prefix: '/api' })
  server.register(adminMonetizationRoutes, { prefix: '/api/admin' })
  // AI 模型定价公开查询（P0-3a/b 配套,定价页用,/api/ai-pricing）
  server.register(aiPricingRoutes, { prefix: '/api' })
  // 开发者门户公开元信息（P0-4a/b 配套,开发者门户页用）
  server.register(developerPortalRoutes, { prefix: '/api' })
  // 网信办「算法/模型备案」公开查询（2026-09-06 立,全网已备案算法/模型查询）
  server.register(algorithmRecordRoutes, { prefix: '/api' })

  // 学员中心：我的课程/笔记/证书/报告/错题/线下记录/论文（R2 补完）
  server.register(eduPublicRoutes, { prefix: '/api' })

  // AI 厂商专属多模态：dashscope/doubao/gemini/suno/sora2/旧平台 + 通用工具（R4 补完）
  server.register(aiVendorRoutes, { prefix: '/api/ai' })
  server.register(adminAiVendorRoutes, { prefix: '/api/admin/ai' })
  // AI 厂商 v2 路由：基于 R4 重构的 callVendor(ctx, reply) 新签名（dashscope/doubao/gemini 部分端点）
  // 与原 /api/ai/* 共存，前端可逐步迁移到 /api/ai/v2/*
  server.register(aiVendorV2Routes, { prefix: '/api/ai' })
  // AI audio 子模块：TTS/ASR/声纹/实时语音 WebSocket（R4 补完）
  server.register(aiAudioRoutes, { prefix: '/api/ai' })

  // 客服系统：工单 + 实时会话（工单流程：提交→分配→处理→评级→关闭）
  server.register(customerServiceRoutes, { prefix: '/api/customer-service' })
  server.register(adminCustomerServiceRoutes, { prefix: '/api/admin/customer-service' })

  // GDPR 数据擦除：/api/gdpr/export /api/gdpr/erase /api/gdpr/portability
  server.register(gdprRoutes, { prefix: '/api/gdpr' })

  // Clawdbot AI Bot 服务：/api/admin/clawdbot/*
  server.register(clawdbotRoutes, { prefix: '/api/admin' })

  // 工作簿读写服务面:/api/workbook/{open,read,write,save,close}
  // 2026-11-01 补注册:路由与服务自 5dc42a3a28 就在库里,但**从未装车** ⇒ 线上这五条全 404,
  // 而 ai-service 的 `workbook_open/read_range/write_cells/close` 四枚 MCP 工具一直在等这条腿
  // (消费者在 apps/ai-service/app/services/workbook_agent.py,不在 web/CLI,所以泛用调用面尺
  // 看不见它)。归属不是新发明的:整棵子树 `addHook('preHandler', checkAuthOrInternalService)`,
  // 每条 handler 的主体取 `request.userId`,服务层 open 时比对文件属主
  // (`workbook-service.ts` 的 `owner !== subjectId ⇒ 拒`),句柄再按会话属主比
  // (`takeSession` 的 `s.subjectId !== subjectId ⇒ 拒`)⇒ 整棵子树零公开面。注册本身由
  // apps/api/tests/workbook-routes-registered.test.ts 钉住(缺这一行 = 生产 404 而单测全绿;
  // 这一行也不能有第二份:同 prefix 重复 register 会让 Fastify 起不来)。
  server.register(workbookRoutes, { prefix: '/api/workbook' })

  // 多租户管理：/api/tenants CRUD + 成员管理 + 配额管理
  server.register(tenantRoutes, { prefix: '/api/tenants' })
  server.register(tenantPlatformAppRoutes, { prefix: '/api/tenant-platform-apps' })

  // Canary 阶段化门控部署：/api/canary/configs /api/canary/audit /api/canary/traffic
  server.register(canaryRoutes, { prefix: '/api/canary' })

  // TBox IoT 设备管理：设备注册/查询/指令下发/事件通知接收
  server.register(tboxRoutes, { prefix: '/api/tbox' })

  // 2026-08-31 六组功能路由注册（commit 291cb36c9e 声称注册但实际缺失，此处补回）
  // A/B 测试引擎：/api/ab-testing/*
  server.register(abTestingRoutes, { prefix: '/api' })
  // AI 智能出题/批改：/api/ai-grading/*
  server.register(aiGradingRoutes, { prefix: '/api' })
  // 证书序列号：/api/certificate-serials/*
  server.register(certificateSerialsRoutes, { prefix: '/api' })
  // 代码生成器：/api/gen-table/*
  server.register(genTableRoutes, { prefix: '/api/gen-table' })
  // 通用数据接口（仅已导入 gen_table 的表）：/api/gen-data/*
  server.register(genDataRoutes, { prefix: '/api/gen-data' })
  // 生成式 UI 的模型出口（仅管理员）：/api/gen-ui/generate-spec
  server.register(genUiGenerateRoutes, { prefix: '/api/gen-ui' })
  // 生成式 UI 发布事件（仅管理员，追加式）：/api/gen-ui/spec-events
  server.register(genUiSpecEventsRoutes, { prefix: '/api/gen-ui' })
  // 生成式 UI 表结构漂移巡检（仅管理员）：/api/gen-ui/drift/patrol
  server.register(genUiDriftRoutes, { prefix: '/api/gen-ui' })
  // 生成式 UI 写页令牌（仅管理员）：/api/gen-ui/spec-token
  server.register(genUiSpecTokenRoutes, { prefix: '/api/gen-ui' })
  // 直播打赏：/api/live-gifts/*
  server.register(liveGiftsRoutes, { prefix: '/api' })
  // TBox 积分：/api/tbox-points/*
  // 注意:不挂 /api/tbox —— tbox.ts 已有 /events /devices 路由,同前缀会触发 FST_ERR_DUPLICATED_ROUTE
  server.register(tboxPointsRoutes, { prefix: '/api/tbox-points' })

  // Stock 股票分析：Token 余额/分析/历史记录（迁移自旧架构 stock_analyse_service）
  server.register(stockRoutes, { prefix: '/api/stock' })

  // 旧架构补建模块：Agent 扩展（need_task/upload/usedetail）
  server.register(agentExtendedRoutes, { prefix: '/api/agent-ext' })
  // 教育扩展（course_audit 课程审核）
  server.register(eduExtendedRoutes, { prefix: '/api/edu-ext' })
  // 管理员 course-audit 路由（前缀 /api/admin/course-audit）
  server.register(adminCourseAuditRoutes, { prefix: '/api/admin' })
  // 管理/系统扩展（category_dictionary/bot_sites/ws_admin/compat_routes）
  server.register(systemExtendedRoutes, { prefix: '/api/system-ext' })
  server.register(adminCategoryDictionaryRoutes, { prefix: '/api/admin' })
  // AI 扩展（capabilities/model_info/outbound_routes/video_routes/developer model_test）
  server.register(aiExtendedRoutes, { prefix: '/api/ai-ext' })
  // 语音会话用户态代理(上游 ai-service /engine/voice,requireAuth 后透传用户 JWT)
  server.register(engineVoiceRoutes, { prefix: '/api/engine/voice' })
  // 签到助手网关代理(2026-10-23 立):/api/checkin/* 透传 ai-service(8803),路由自带绝对前缀;
  // L7066:本层 checkAuth 先验会话,下游 401 ⇒ 502/UPSTREAM_AUTH_FAILED(不伪装会话死亡)
  server.register(checkinProxyRoutes)
  // 连接器用户 OAuth 回调代理(2026-11-24 立):精确路径、免登录免租户;
  // 身份由 ai-service 侧 state HMAC 自证,本层不注入身份(见该文件头注)。
  server.register(connectorOAuthCallbackProxyRoutes)
  // MCP 项目管理与集成扩展（projects/integrations）
  server.register(mcpExtendedRoutes, { prefix: '/api' })
  // 引擎控制帧代理（/api/engine/rpc，仅白名单方法透传 ai-service）
  server.register(engineControlFrameRoutes, { prefix: '/api' })
  // 其他扩展（remote/user_agent_context/docs）
  server.register(miscExtendedRoutes, { prefix: '/api/misc-ext' })
  // AI 生成队列：enqueue/status/cancel/list/stats
  server.register(aiGenerationRoutes, { prefix: '/api' })

  // ===== M-20 补建：14 个 API 模块路由 =====
  // 用户端工具目录：/api/tools/*
  server.register(toolsRoutes, { prefix: '/api/tools' })
  // 排行榜系统：/api/ranking/*
  server.register(rankingRoutes, { prefix: '/api/ranking' })
  // 签到体系(2026-08-08 重组):checkin.ts 已废弃,admin 规则 CRUD 迁移至 gamification-admin
  server.register(adminGamificationRoutes, { prefix: '/api/admin/zhihui-value' })
  // 开发者 API 密钥管理：/api/developer/*
  server.register(developerRoutes, { prefix: '/api/developer' })
  // 应用版本管理：/api/app-version/*
  server.register(appVersionRoutes, { prefix: '/api/app-version' })
  // 监控系统：/api/monitor/*
  server.register(monitorRoutes, { prefix: '/api/monitor' })
  // Webhook 管理：/api/developer/webhooks/*
  server.register(webhooksRoutes, { prefix: '/api/developer/webhooks' })
  // Webhook 触发器(Wave 3 W3-3):/api/webhooks/* — 外部系统 webhook 唤醒 agent
  server.register(webhookTriggerRoutes, { prefix: '/api/webhooks' })
  // 套餐管理：/api/packages/*
  server.register(packagesRoutes, { prefix: '/api/packages' })
  // 智汇值账户与流水：/api/zhihui-value/*
  server.register(zhihuiValueRoutes, { prefix: '/api/zhihui-value' })
  // 钱包管理后台(统计聚合 + 全量流水审计 + 管理员余额调整)
  server.register(adminZhihuiValueRoutes, { prefix: '/api/admin/zhihui-value' })
  // 真钱账户（与智汇值分账，先储值后手动 1:1 兑换）：/api/fiat-account/*
  server.register(fiatAccountRoutes, { prefix: '/api/fiat-account' })
  server.register(adminFiatAccountRoutes, { prefix: '/api/admin/fiat-account' })
  // AI 自动化模拟盘（与真钱隔离）：/api/paper-trading/*
  server.register(paperTradingRoutes, { prefix: '/api/paper-trading' })
  // 充值阶梯折扣配置(P0-21):/api/admin/topup/config + /api/admin/topup/preview
  server.register(adminTopupConfigRoutes, { prefix: '/api/admin' })
  // 交易员管理：/api/trader/*
  server.register(traderRoutes, { prefix: '/api/trader' })
  // SDK 管理：/api/sdks/*
  server.register(sdksRoutes, { prefix: '/api/sdks' })
  // 小程序后台管理：/api/miniprogram/*
  server.register(miniprogramRoutes, { prefix: '/api/miniprogram' })
  // 产品标识管理：/api/product-identity/*
  server.register(productIdentityRoutes, { prefix: '/api/product-identity' })
  // 用户组管理：/api/groups/*
  server.register(groupsRoutes, { prefix: '/api/groups' })
  // 报名记录聚合：/api/sign-ups(G-962 #72)
  server.register(signUpsRoutes, { prefix: '/api/sign-ups' })

  // ===== M-23 补建：AI 定价引擎 =====
  // 定价管理：/api/pricing/*
  server.register(pricingRoutes, { prefix: '/api' })

  // ===== M-22 补建：散点缺失路由 =====
  // 用户自定义模型对话：/api/ai/user-model-chat/*
  server.register(aiUserModelChatRoutes, { prefix: '/api/ai' })
  // AI 对话 SSE 流式代理（小程序端）：/api/ai/chat/stream
  server.register(aiChatStreamRoutes, { prefix: '/api/ai' })
  // LLM 模型列表代理：/api/llm/models（转发到 AI-service）
  server.register(llmModelsRoutes, { prefix: '/api/llm' })
  // FAQ 管理：/api/admin/faq/*
  server.register(adminFaqRoutes, { prefix: '/api/admin/faq' })
  // 区域/分区管理：/api/admin/zones/*
  server.register(adminZoneRoutes, { prefix: '/api/admin/zones' })
  // 需求广场管理：/api/admin/demand-square/*
  server.register(adminDemandSquareRoutes, { prefix: '/api/admin/demand-square' })

  // ZHS 历史遗留(2026-08-08 重组):zhs-course.ts 已废弃,admin 独有端点迁移至 zhs-legacy
  server.register(zhsLegacyRoutes, { prefix: '/api/admin/zhs-legacy' })
  // ZHS 组织机构管理：/api/organization/* + /api/admin/organization/*
  server.register(zhsOrganizationRoutes, { prefix: '/api/organization' })
  server.register(adminZhsOrganizationRoutes, { prefix: '/api/admin/organization' })
  // F-520(2026-11-13):/api/organizations/*(全部端点经 requireAdmin 收口)
  server.register(organizationRoutes, { prefix: '/api' })
  // 智能体免费试用次数：/api/agent-free-times/* + /api/admin/agent-free-times/*
  server.register(userAgentFreeTimesRoutes, { prefix: '/api/agent-free-times' })
  server.register(adminUserAgentFreeTimesRoutes, { prefix: '/api/admin/agent-free-times' })
  // 总管显示名：/api/master/profile（不触碰 /api/master/chat 的 AI 代理）
  server.register(masterProfileRoutes, { prefix: '/api/master' })
  // 总管运行控制转发：/api/master/runs/{runId}/{pause|resume|stop|talk}
  // 2026-12-09 补：三端控制按钮此前打到这条不存在的路由（实测 404），
  // 上游执行语义留在 ai-service master_runs.py，本层只透传身份与响应。
  server.register(masterRunsRoutes, { prefix: '/api/master' })
  // 总管定时任务转发：/api/master/schedule（列表）与 /api/master/schedule/:taskId（撤销）
  // 2026-12-11 补：调度器在 ai-service，本层只透传身份与响应，归属过滤在 MasterScheduleTool。
  server.register(masterScheduleRoutes, { prefix: '/api/master' })
  // 总管项目档案转发（2026-12-19）：/api/master/projects（白名单项目列表）与
  // /api/master/projects/brief（只读项目摘要）；白名单与摘要实现留在 ai-service master_tools/memory.py。
  server.register(masterProjectsRoutes, { prefix: '/api/master' })
  // 总管工具包转发（2027-01-02 Y1-Q4-01 补）：/api/master/tool-pack 白名单转发 list/search/schema/call。
  server.register(masterToolPackRoutes, { prefix: '/api/master' })
  // 总管变现路径 · 上架草案（2026-12-17）：/api/master/monetize-draft，失败回 { draft: null } 不阻塞前端
  server.register(masterMonetizeRoutes, { prefix: '/api/master' })
  // 服务注册发现：/api/service-catalog/* + /api/admin/service-catalog/*
  server.register(serviceCatalogRoutes, { prefix: '/api/service-catalog' })
  server.register(adminServiceCatalogRoutes, { prefix: '/api/admin/service-catalog' })
  // 商业化服务询价(AGENTS.md §24 配套):POST /api/service-inquiry + admin 管理端点
  server.register(serviceInquiryRoutes, { prefix: '/api/service-inquiry' })

  // 分享内容 H5：/api/share/content/:code（迁移自 share-h5 历史项目）
  server.register(shareContentRoutes, { prefix: '/api/share' })

  // ===== 历史项目缺失端点补齐（从 legacy-completion.ts 拆分为 9 个业务模块文件）=====
  // 完整路径保持 /api/legacy/* 不变(exam/learn/live/ask/batch/oss/community/work-wechat/study)
  server.register(legacyExamRoutes, { prefix: '/api/legacy' })
  server.register(legacyLearnRoutes, { prefix: '/api/legacy' })
  server.register(legacyLiveRoutes, { prefix: '/api/legacy' })
  server.register(legacyAskRoutes, { prefix: '/api/legacy' })
  server.register(legacyBatchRoutes, { prefix: '/api/legacy' })
  server.register(legacyOssRoutes, { prefix: '/api/legacy' })
  server.register(legacyCommunityRoutes, { prefix: '/api/legacy' })
  server.register(legacyWorkWechatRoutes, { prefix: '/api/legacy' })
  server.register(legacyStudyRoutes, { prefix: '/api/legacy' })

  // ===== R101 补建：WS live-chat + 视频签名 URL + AdminContent 统一 CRUD =====
  // WS live-chat:房间实时聊天,房间管理 + 历史消息(读 live_comment 表)
  server.register(liveChatWsRoutes)
  // 课程/小节视频签名 URL(HMAC-SHA256,默认 1 小时过期)
  server.register(learnVideoRoutes, { prefix: '/api/learn' })
  // AdminContent 统一 CRUD:补 desktop AdminContent 缺口的动态 {type} 端点
  server.register(adminContentCrudRoutes, { prefix: '/api/admin/content' })

  // ===== P0-3/P0-4 补建：AI 资讯聚合 + AI 教育模块 =====
  // AI 资讯聚合：/api/ai-feed/sources /items /trends /stats + collect/summarize/translate（管理）
  server.register(aiFeedRoutes, { prefix: '/api/ai-feed' })
  // 大模型排行榜(参考 arena.ai):/api/model-leaderboard?category=llm&subcategory=coding
  // 用 model-leaderboard 避免与 gamification 的 /api/leaderboard(积分排行榜)冲突
  server.register(leaderboardRoutes, { prefix: '/api' })
  // AI 教育模块：5 张表 CRUD（policy/teacher-certification/aigc-tool/k12-curriculum/university-course）
  server.register(aiEducationRoutes, { prefix: '/api/ai-education' })
  // AI 教育管理：学期/班级/课程表/菜谱/学习计划 7 表 CRUD（2026-08-11 立）
  server.register(eduAiManagementRoutes, { prefix: '/api/edu-ai-management' })
  // 人事部(独立板块,2026-11-09 立):考勤 + 部门/员工主数据 + 请假,复用 @ihui/attendance-core 判定内核
  server.register(hrAttendanceRoutes, { prefix: '/api/hr-attendance' })
  // 人事考勤第 1 期(HR-2,2026-11-11 立):日结/假期额度/补卡申请
  server.register(hrDailyRoutes, { prefix: '/api/hr-daily' })
  // 人事审批流(HR-3,2026-11-11 立):多级审批规则 + 审批实例 + 超时升级
  server.register(hrApprovalRoutes, { prefix: '/api/hr-approval' })
  // AI 编排层(HR-4,2026-11-11 立):任务模板 + 执行留痕
  server.register(aiTaskTemplatesRoutes, { prefix: '/api/ai-tasks' })
  // 人事定时任务(HR-1,2026-11-11 立):GET 清单 + POST 手动补跑 + GET 执行历史(均 manage 权限)
  server.register(hrJobRoutes, { prefix: '/api/hr-jobs' })
  // 人事考勤导入(HR-5 第 2 期,2026-11-12 立):飞书/钉钉打卡表上传 → 解析 → 人工裁决 → 写正式考勤
  server.register(hrImportRoutes, { prefix: '/api/hr-import' })
  // 人事考勤结算(HR-5 第 4 期,2026-11-12 立):四类导入数据 → 日结 → 月结
  server.register(hrSettleRoutes, { prefix: '/api/hr-settle' })
  // 人事薪资计算(HR-5 第 5 期,2026-11-12 立):月结考勤 → 工资单
  server.register(hrPayrollRoutes, { prefix: '/api/hr-payroll' })
  server.register(hrPayoutRoutes, { prefix: '/api/hr-payout' })
  // 人事生命周期(2026-11-23 立):合同/试用转正/离职/招聘(岗位·候选人·面试·录用)
  server.register(hrLifecycleRoutes, { prefix: '/api/hr-lifecycle' })
  // 薪资配置(2026-11-13 立):员工薪资 / 地区社保公积金费率 / 个税专项附加扣除
  server.register(hrSalaryConfigRoutes, { prefix: '/api/hr-salary-config' })
  // 社保医保台账(2026-12-12 立):参保档案 + 月度缴费 + 缺缴提醒 + 单位费率就绪度
  server.register(socialInsuranceRoutes, { prefix: '/api/social-insurance' })
  // 人事补口(2026-11-24):班次/排班月历 + 社保公积金增减员台账
  server.register(hrShiftSocialRoutes, { prefix: '/api/hr-shift' })
  server.register(hrExpenseRoutes, { prefix: '/api/hr-expense' })
  server.register(hrGradeRoutes, { prefix: '/api/hr-grade' })
  server.register(hrPerfRoutes, { prefix: '/api/hr-perf' })
  server.register(hrTrainingRoutes, { prefix: '/api/hr-training' })
  // 人事补口(2026-11-24):年终奖单独计税 / 经济补偿测算 / 算薪复核留痕
  server.register(hrCompRoutes, { prefix: '/api/hr-comp' })
  // 财务代账账套(RP-48,2026-11-23 立):账套骨架 + 凭证过账 + 余额/报表 + 结账
  server.register(finAccountingRoutes, { prefix: '/api/fin-accounting' })
  // 流程待办(HR-6 第 4 期,2026-11-13 立):需人工决策的点 → 可认领/可结清的条目
  server.register(workflowTodoRoutes, { prefix: '/api/workflow-todos' })
  // 一人公司总管运营入口(2026-12-26):只读复用财务/人事/待办服务,供公司页与总管统一调用。
  server.register(companyOpsRoutes, { prefix: '/api/company' })
  // 教育食堂采购记账：AI 小票三轮核对 + 台账/供应商/统计/导出（2026-09-19 立）
  server.register(eduCanteenRoutes, { prefix: '/api/edu-canteen' })

  // 文件版本管理：版本创建/列表/详情/回滚/删除/对比
  server.register(fileVersionRoutes, { prefix: '/api' })
  // 通用回调日志：外呼/短信/支付回调记录 + 列表/详情/删除
  server.register(callbackLogRoutes, { prefix: '/api/callback-log' })

  // P1-6 断点续传:GET /api/chat/resume/status + POST /api/chat/resume(SSE 续生成)
  server.register(chatResumeRoutes, { prefix: '/api/chat' })

  // 跨设备会话接力:POST /api/chat/session/handoff/create + /redeem（签名 token，不建表）
  server.register(chatSessionHandoffRoutes, { prefix: '/api/chat' })

  // ===== R65 补建：M-52/M-54/M-56/M-67 =====
  // M-52: 分片上传（大文件上传核心功能）: init/upload/merge/cancel/status
  server.register(chunkedUploadRoutes, { prefix: '/api' })
  // M-54: 财务扩展（分销统计/Agent提现/管理员工具）
  server.register(financeExtendedRoutes, { prefix: '/api' })
  // M-56: 支付扩展（提现回调/同步返回/连续订阅）
  server.register(paymentExtendedRoutes, { prefix: '/api' })
  // 周期扣款（连续包月）:签约/解约/查询/webhook/定时扣款
  server.register(paymentRecurringRoutes, { prefix: '/api' })
  // M-67: 实名认证（提交/查询/列表/审核）
  server.register(authIdentityRoutes, { prefix: '/api' })

  // ===== R66 补建：M-44/M-55/M-57/M-60/M-61 =====
  // M-44: 远程设备/三方请求模块（12端点）
  server.register(remoteExtendedRoutes, { prefix: '/api' })
  // M-55: 通知渠道管理扩展（7端点）
  server.register(notificationExtendedRoutes, { prefix: '/api' })
  // M-57: 内容管理扩展（12端点）
  server.register(contentExtendedRoutes, { prefix: '/api' })
  // M-61: AI图片编辑（8端点）
  server.register(aiImageEditRoutes, { prefix: '/api' })

  // ===== R68 补建：M-21 开放平台 Feature Center =====
  // M-21: Feature Center 后端路由（6端点）
  server.register(featureCenterRoutes, { prefix: '/api/feature-center' })

  // 旧版 Office / OpenDocument → PDF 预览转换(单端点:POST /api/office/preview)
  server.register(officePreviewRoutes, { prefix: '/api/office' })
  // AI 文档解读(单端点:POST /api/office/analyze)
  server.register(officeAiRoutes, { prefix: '/api/office' })
  // 统一办公打印(本机打印机枚举与直连:GET /api/office/printers + POST /api/office/print)
  server.register(officePrintRoutes, { prefix: '/api/office' })

  // 插件市场后端路由(2026-07-22 立,4端点:GET /installed + POST/DELETE /:id/install + PATCH /:id/preferences)
  server.register(pluginsRoutes, { prefix: '/api/plugins' })

  // AI 自动控制路由(2026-07-22 立,4端点:POST /capability + POST /execute + POST /result + GET /status)
  server.register(agentControlRoutes, { prefix: '/api/agent-control' })

  // 浏览器降级路由(2026-07-22 立,P1 WorkPanel iframe 降级:POST /screenshot + POST /probe)
  server.register(browserRoutes, { prefix: '/api/browser' })

  // 同源嵌入代理(2026-09-02 立,WorkPanel 真实内嵌:GET /raw?url= 剥 XFO/CSP 喂 iframe)
  server.register(embedProxyRoutes, { prefix: '/api/embed-proxy' })

  // 统一记忆读写(2026-07-22 立,P0-3:GET/POST/DELETE /api/memory)
  server.register(memoryRoutes, { prefix: '/api' })
  // Skill 持久化(2026-07-22 立,P0-2:GET/POST /api/skills + GET/DELETE /api/skills/:name + POST /api/skills/sync)
  server.register(skillsRoutes, { prefix: '/api' })
  // Design 预览(P3 深度层:POST /api/design/preview + GET /api/design/previews)
  server.register(designRoutes, { prefix: '/api' })
  // 三端联动任务调度(P3 深度层:POST /api/tasks/dispatch + POST /api/tasks/result + GET /api/tasks + GET /api/tasks/devices)
  server.register(tasksRoutes, { prefix: '/api' })
  // IM 平台 gateway(2026-07-22 立,P1-1:POST /api/im-gateway/webhook/:platform + /send + GET/POST /api/im-gateway/adapters + GET /api/im-gateway/status)
  server.register(imGatewayRoutes, { prefix: '/api' })
  // 微信智联(2026-11-23 立:GET /api/wechat-hub/capabilities + accounts/** + send/analyze + mcp/** + webhook/:accountId)
  server.register(wechatHubRoutes, { prefix: '/api' })
  server.register(wechatHubAutomationRoutes, { prefix: '/api' })
  server.register(wechatHubOperationsRoutes, { prefix: '/api' })
  server.register(wechatHubKnowledgeRoutes, { prefix: '/api' })

  // ===== R68 补建：M-64 ask 模块扩展端点 =====
  // M-64: ask 扩展（12端点：回答编辑/删除+点赞+收藏+评论+分类CRUD+树+统计）
  server.register(askExtendedRoutes, { prefix: '/api' })
  // admin/asks 管理后台问答端点（5端点：列表/创建/编辑/审核/删除）
  server.register(adminAskRoutes, { prefix: '/api/admin' })

  // ===== R67 补建：M-66 教育平台 + M-72 支付状态 WS =====
  // M-66: 教育平台同步管理（6端点）
  server.register(educationPlatformRoutes, { prefix: '/api/education-platform' })
  server.register(educationPlatformRoutes, { prefix: '/api/admin/education-platform' })

  // ===== 死表激活：敏感词 / 协议 / 汇率 / 私信管理 =====
  // 敏感词管理：/api/admin/sensitive-words CRUD + 内容过滤
  server.register(adminSensitiveWordsRoutes, { prefix: '/api/admin' })
  // O29 维护公告邮件：/api/admin/maintenance-notice/email(requireAdmin 群发)
  server.register(adminMaintenanceNoticeRoutes, { prefix: '/api/admin' })
  // 协议管理：/api/agreements/current（公共）+ /api/admin/agreements CRUD
  server.register(agreementPublicRoutes, { prefix: '/api' })
  server.register(adminAgreementsRoutes, { prefix: '/api/admin' })
  // 汇率管理：/api/exchange-rates/rate + convert（公共）+ /api/admin/exchange-rates CRUD
  server.register(exchangeRatePublicRoutes, { prefix: '/api' })
  server.register(adminExchangeRateRoutes, { prefix: '/api/admin' })
  // 私信管理：/api/admin/private-letters 列表
  server.register(adminPrivateLettersRoutes, { prefix: '/api/admin' })

  // ===== 孤儿路由接线(2026-07-22 整合:5 个路由有完整 api-client 封装但 server.ts 漏挂载) =====
  // 邮件发送:/api/mail/send + /api/mail/send/html
  server.register(mailRoutes, { prefix: '/api/mail' })
  // 错题本:/api/wrong-questions CRUD
  server.register(wrongQuestionRoutes, { prefix: '/api/wrong-questions' })
  // 阅卷:/api/exam-marking POST
  server.register(examMarkingRoutes, { prefix: '/api/exam-marking' })
  // 验证码:/api/auth-codes GET + /check
  server.register(authCodeRoutes, { prefix: '/api/auth-codes' })
  // 私信:/api/private-letters CRUD(前端 sidebar 已有页面入口)
  server.register(privateLetterRoutes, { prefix: '/api/private-letters' })

  // ===== P0-3 补建：M-81 管理后台页面后端 API =====
  // 菜单管理 + 需求审核 + 在线用户
  server.register(adminExtendedRoutes, { prefix: '/api/admin' })

  // ===== M-85 补建：SRS 媒体服务器管理 =====
  // RTMP 推流 / WebRTC 拉流 / HLS / FLV 流管理
  server.register(srsRoutes, { prefix: '/api/srs' })

  // ===== M-87 补建：远程设备任务管理 =====
  // IoT 设备注册 + 任务下发 + 心跳 + 状态管理
  server.register(remoteDeviceRoutes, { prefix: '/api' })

  // ===== 远程控制：手机/网页看这台机器，先问"此刻谁在线" =====
  server.register(remoteDevicesRoutes, { prefix: '/api' })

  // ===== 前端页面后端路由补齐 =====
  server.register(aiWorldRoutes, { prefix: '/api' })
  server.register(biDashboardRoutes, { prefix: '/api/admin' })
  server.register(dramaRoutes, { prefix: '/api' })
  server.register(distributionRoutes, { prefix: '/api' })
  // 用户级 LLM 平台配置：模板/CRUD/测试/拉取模型（/api/user/llm-configs/*）
  server.register(userLlmConfigRoutes, { prefix: '/api/user' })
  // 用户级 LLM 配置中心 v2（/api/v2/user/llm-providers/* + llm-groups/*）
  // 1:N provider-model + group 数据模型，与 v1 路由并存，不破坏现有接口
  server.register(userLlmConfigV2Routes, { prefix: '/api/v2/user' })
  // CLI 配置导入(cc-switch / codex++ / Claude / Codex / Gemini / Hermes)
  // 端点:/api/user/cli-import/{sources,parse-file,parse-payload,commit,preview/:id,history}
  server.register(cliImportRoutes, { prefix: '/api/user' })
  // 外部会话导入(D28:Claude Code/Codex/Cursor/Aider 会话迁入即用)
  // 端点:/api/user/conversation-import/{parse,commit,history}
  server.register(conversationImportRoutes, { prefix: '/api/user' })
  // 导入会话 → 知识库(2026-10-03:补"导入的会话进知识库、可被 RAG 检索"这一层)
  // 端点:/api/user/conversation-import/{to-knowledge,knowledge-status}
  server.register(conversationKnowledgeRoutes, { prefix: '/api/user' })
  // 自媒体 skill(公众号文章 + 口播稿,代理到 ai-service,2026-07-20 新增)
  server.register(selfMediaRoutes, { prefix: '/api' })
  // 多平台发布代理(账号/任务/历史/统计,代理到 ai-service,2026-07-20 新增)
  server.register(publishRoutes, { prefix: '/api' })
  server.register(publishAnalyticsRoutes, { prefix: '/api' })
  // 抖音本人账号只读数据面(官方 CLI,2026-12-05 新增)
  server.register(douyinWorkspaceRoutes, { prefix: '/api' })
  server.register(adminGrayReleaseRoutes, { prefix: '/api/admin' })
  server.register(adminErrorDashboardRoutes, { prefix: '/api/admin' })
  server.register(adminApiPlatformRoutes, { prefix: '/api/admin' })

  // ===== 前端管理端缺失路由补建（75 个路由）=====
  // 24 条有表路由（真实 CRUD）+ 51 条无表路由（空数据桩）
  // 覆盖：内容运营 / 鉴权 / 教务 / 平台 / 监控 / 商城 等模块
  server.register(adminMissingRoutes, { prefix: '/api/admin' })
  server.register(adminContentOpsRoutes, { prefix: '/api/admin' })
  server.register(adminAuthEduRoutes, { prefix: '/api/admin' })
  server.register(adminMonitoringRoutes, { prefix: '/api/admin' })
  server.register(adminOpsWallboardRoutes, { prefix: '/api/admin' })
  server.register(adminDeployProgressRoutes, { prefix: '/api/admin' })
  server.register(adminAppReleaseWallboardRoutes, { prefix: '/api/admin' })
  server.register(adminMonitorPanelsRoutes, { prefix: '/api/admin' })
  server.register(adminServerRecoveryRoutes, { prefix: '/api/admin' })
  server.register(adminPluginStatsRoutes, { prefix: '/api/admin/plugins' })
  server.register(adminShopRoutes, { prefix: '/api/admin' })
  server.register(adminInvoicesRoutes, { prefix: '/api/admin' })
  server.register(taxSessionRoutes, { prefix: '/api/admin/tax-session' })
  server.register(storeSessionRoutes, { prefix: '/api/admin/store-session' })

  // ===== 前端用户端缺失路由补建（54 个路由）=====
  // 全部空数据桩，覆盖：文章 / 内容生成 / 知识库 / 技能 / 学习记录 / MCP
  // 代理类 / 用户设置 / AI 补充 / 开发者扩展 / 分销 / VIP 权益 / 优惠券 / 通知详情 / 消息详情
  server.register(missingUserRoutes, { prefix: '/api' })
  // OpenClaw 控制台 8 面板后端端点（memory/skills/automation/channels/tools/gateway/sessions/stats）
  server.register(openclawRoutes, { prefix: '/api' })
  // 小程序端首页公开 fallback(未登录可访问,返回空数据,2026-07-22 立)
  server.register(miniappPublicFallbackRoutes, { prefix: '/api' })
  server.register(miniappOpenRoutes, { prefix: '/api/public/miniapp' })

  // 小程序兼容路由(49 个空桩端点,补建小程序调用但后端缺失的路径,避免 404,2026-07-24 立)
  server.register(miniappCompatRoutes, { prefix: '/api' })

  // 小程序支付链(2026-10-30):/api/pay/coupons/available、/api/orders/:no/apply-coupon、/api/pay/balance
  server.register(miniappPayRoutes, { prefix: '/api' })

  // public_socket 9 端点(迁移自 旧平台_zhs_py/api/public_socket.py:1-663,P0 补齐 2026-07-20)
  server.register(publicSocketRoutes, { prefix: '/api/admin' })

  // ===== 补桩：文章列表 / 用户签到 / 教育课程扩展 / 学习记录上传 =====
  server.register(articleRoutes, { prefix: '/api' })
  server.register(userCheckinRoutes, { prefix: '/api' })
  server.register(eduSupplementaryRoutes, { prefix: '/api' })

  // ===== 前端补建路由（按模块分组，兜底避免 404）=====
  server.register(frontendAdminRoutes, { prefix: '/api' })
  server.register(aiFrontendRoutes, { prefix: '/api' })
  server.register(eduFrontendRoutes, { prefix: '/api' })
  // 移动端课程目录/章节/评价(/api/courses/:id/*)
  server.register(courseMobileRoutes, { prefix: '/api' })
  // 移动端圈子推荐关注(/api/circles/users/recommend)与账号安全读数(/api/user/security)
  server.register(circleMobileRoutes, { prefix: '/api' })
  // 移动端聊天收发(/api/agents|live|circles/:id/messages,G-962 死端点簇模板串三族)
  server.register(mobileChatRoutes, { prefix: '/api' })
  server.register(userSecurityRoutes, { prefix: '/api' })
  // 账号级安全配置读写面(IP 白名单 / agent 护栏)：整条要登录，不开公开读面
  server.register(userSecurityConfigRoutes, { prefix: '/api' })
  server.register(otherRoutes, { prefix: '/api' })

  // ===== P1-2 补建：报表生成器（接线 excel/pdf 孤儿服务）=====
  server.register(adminReportRoutes, { prefix: '/api/admin' })

  // ===== P2-2 补建：公告系统 CLI 专用端点（/api/cli/announcements/*）=====
  server.register(announcementsRoutes, { prefix: '/api' })
  // 86A2(2026-09-28 立):CLI 工具证据流水摄入。路径必须逐字等于 CLI 侧
  // TOOL_LEDGER_AUDIT_INGEST_PATH('/api/cli/audit/tool-invokes');测试自 mount 路由,既有教训:
  // 路由测试绿从不覆盖"注册过"——这一行缺失时 CLI 上报 404、typecheck/lint/单测全绿。
  server.register(cliToolInvokeAuditRoutes, { prefix: '/api/cli' })

  // 86H(2026-09-28 立):CLI agent 审批决策摄入。路径必须逐字等于 CLI 侧
  // TOOL_APPROVAL_AUDIT_INGEST_PATH('/api/cli/audit/tool-approvals');教训同上——
  // 测试自 mount 路由从不覆盖"注册过",这一行缺失时 CLI 上报 404 而全链绿。
  server.register(cliToolApprovalAuditRoutes, { prefix: '/api/cli' })

  // ===== P3-2 补建：Telemetry 极简上报端点（/api/v1/telemetry/*）=====
  server.register(telemetryRoutes, { prefix: '/api' })

  // ===== P1-3 补建：推送服务（FCM + 个推 HTTP API）=====
  server.register(pushRoutes, { prefix: '/api' })
  server.register(adminPushRoutes, { prefix: '/api/admin' })
  // 设备推送 token 注册表(2026-09-06 立):PUT/DELETE /api/devices/token
  server.register(devicesRoutes, { prefix: '/api' })
  // G3 产物管线(2026-10-30 立):GET /api/artifacts/:id/download
  server.register(artifactRoutes, { prefix: '/api' })
  // 用户态 Magpie 产物自助操作(2026-12-27 产物统一 P3)
  server.register(artifactsMagpieUserRoutes, { prefix: '/api' })
  // G4 计费弹性(2026-10-30 立):GET /api/pricing-rules + admin CRUD
  server.register(pricingRulesRoutes, { prefix: '/api' })
  // G6 企业治理(2026-10-30 立):组织统账+策略读写
  server.register(orgBillingRoutes, { prefix: '/api' })

  // ===== P1-4 补建：文件转码服务（FFmpeg 子进程封装）=====
  server.register(transcodeRoutes, { prefix: '/api' })
  server.register(adminTranscodeRoutes, { prefix: '/api/admin' })

  // ===== P1-5 补建：迁移缺口补全（7 个后端缺失路由文件）=====
  // WebRTC 语音通话信令:/api/webrtc-voice/session|offer|ice-candidate|end
  server.register(webrtcVoiceRoutes, { prefix: '/api/webrtc-voice' })
  // 路亚拉(luyala)视频/语音代理:/api/ai-vendors/luyala/video|voice|tasks/:id
  server.register(luyalaRoutes, { prefix: '/api/ai-vendors/luyala' })
  // 外呼业务编排:/api/outbound/campaign + start/stop/stats
  server.register(outboundRoutes, { prefix: '/api/outbound' })
  // 一键视频编排(脚本→素材→合成→字幕):/api/ai-video-compose + /:id + /:id/regenerate
  server.register(aiVideoComposeRoutes, { prefix: '/api/ai-video-compose' })
  // LangChain API 兼容路由(旧客户端兼容):/api/langchain/chat|agent|models
  server.register(legacyLangchainRoutes, { prefix: '/api/langchain' })
  // 激励视频广告回调:/api/rewarded-video-ad/notify|config
  server.register(rewardedVideoAdRoutes, { prefix: '/api/rewarded-video-ad' })

  // Agent Runtime:PermissionGuard 5 mode + SessionManager 集成(/api/agent-runtime/*)
  server.register(agentRuntimeRoutes, { prefix: '/api/agent-runtime' })

  // ===== R81 补建: D 盘 旧平台_zhs_py 代理类路由 =====
  // 腾讯混元 3D(D 盘 旧平台_zhs_py/api/tencent_hunyuan_3d.py):submit/query/job/admin + video_generation_tasks 落库
  server.register(tencentHunyuan3dRoutes, { prefix: '/api' })

  // ===== R83 补建: 路径别名 redirect (前端兼容) =====
  // 旧前端调用路径 → 308 Permanent Redirect → 新规范化路径
  // 守门脚本 check-api-migration-completeness.mjs [5/7] + [7/7] 要求 5 个 redirect
  // 1. /api/agents — 已删除 redirect(2026-08-01):agents.ts:176 现在直接处理 GET /api/agents,
  //    redirect 到 /api/agents/list 已过时(冲突 FST_ERR_DUPLICATED_ROUTE)
  // 2. /api/agent-withdrawal-detail → /api/agent-ext/withdrawal/list (旧路由名 → agent-extended.ts)
  server.get('/api/agent-withdrawal-detail', async (_req, reply) =>
    reply.redirect('/api/agent-ext/withdrawal/list', 308),
  )
  // 3. /api/ai-model-info → /api/llm/models (旧 LLM 模型信息路径 → llm-models.ts)
  server.get('/api/ai-model-info', async (_req, reply) => reply.redirect('/api/llm/models', 308))
  // 4. /api/customer-service/faqs → /api/v1/customer_service/faqs (旧客服 FAQ → frontend-stub-other-routes.ts:1749)
  server.get('/api/customer-service/faqs', async (_req, reply) =>
    reply.redirect('/api/v1/customer_service/faqs', 308),
  )
  // 5. /api/ai-capabilities → /api/ai-ext/capabilities (旧 AI 能力路径 → ai-extended.ts:151)
  server.get('/api/ai-capabilities', async (_req, reply) =>
    reply.redirect('/api/ai-ext/capabilities', 308),
  )

  // ===== P1-3/P1-4 补建: 智能体分类字典缓存 + 分类同步 API =====
  // 5 端点: GET / POST refresh / DELETE / GET :key / POST sync（绝对路径字面量注册，见 routes/agent-categories-cache.ts）
  server.register(agentCategoriesCacheRoutes)
  // 5 端点: POST pull / POST push / GET status / POST resolve / GET history（绝对路径字面量注册，见 routes/category-sync.ts）
  server.register(categorySyncRoutes)
  // G-1058623③ 公开双键分类字典(机主拍板): GET /api/cache/agent-category-dict/categories
  // （api-client getAgentCategories 的精确路径;公开无 auth,数据复用 agent-categories-cache 的缓存推导,绝对路径字面量注册）
  server.register(agentCategoryDictRoutes)

  // 对外公开 API(/v1/*,API Key 鉴权,2026-07-22 立)
  server.register(v1PublicRoutes, { prefix: '/v1' })
  // 对外公开 API — Gemini 协议入站(/v1beta/*,generateContent/streamGenerateContent/ListModels,2026-09-13 立)
  server.register(v1GeminiRoutes, { prefix: '/v1beta' })
  // 对外公开 API — AI 核心类路由(/v1/*,20 个端点:chat/embeddings/models/agent 高级执行)
  server.register(v1AiCoreRoutes, { prefix: '/v1' })
  // 对外公开 API — 多模态类路由(/v1/*,21 个端点:audio/images/videos/3d/generation)
  server.register(v1MultimodalRoutes, { prefix: '/v1' })
  // 对外公开 API — 知识工具类路由(/v1/*,57 个端点:knowledge/mcp/memory/messages/files/user/workflow)
  server.register(v1KnowledgeToolsRoutes, { prefix: '/v1' })
  // P3 深度层:Inline Diff Apply 后端入口(POST /api/v1/ai/apply-diff,2026-07-22 立)
  server.register(aiApplyDiffRoutes, { prefix: '/api' })
  // P3 深度层:代码库语义搜索(POST /api/v1/codebase/search 等,2026-07-22 立)
  server.register(codebaseSearchRoutes, { prefix: '/api/v1/codebase' })
  // P3 深度层:DAP debug 代理(10 端点:launch/attach/sessions CRUD/breakpoints/continue/step/stack/variables/eval,2026-07-22 立)
  server.register(debugRoutes, { prefix: '/api/debug' })

  // P3 深度层 Wave 11:6 大对齐能力(2026-07-22 立)
  // 终端集成(REST CRUD + WebSocket 双向流 + 进程退出清理)
  server.register(terminalRoutes, { prefix: '/api' })
  server.register(remoteConsoleRoutes, { prefix: '/api' })
  server.register(wsTerminal)
  server.register(terminalCleanup)
  // Rules 引擎(CRUD + 测试,文件存储 .ihui-agent/rules/*.md)
  server.register(rulesRoutes, { prefix: '/api' })
  // Hook 服务(CRUD + 测试 + 日志,事件总线 + 4 执行器 webhook/script/log/notify)
  server.register(hooksRoutes, { prefix: '/api' })
  // 多通道消息总线(Wave 3 W3-2,6 渠道统一发送 + webhook 接收)
  server.register(messageBusRoutes, { prefix: '/api' })
  // Plan/Spec 模式(spec 生成 + 模板,tree-sitter AST 反向生成 spec markdown)
  server.register(specRoutes, { prefix: '/api' })
  // Context Engineering(多维 @ 提及 file/database/symbol/folder/web + LRU 缓存)
  server.register(contextMentionRoutes, { prefix: '/api/context' })
  // D166:链接预览轻量探测(三态封闭:ok/unavailable/undetermined,绝不缓存正文)
  server.register(urlPreviewRoutes, { prefix: '/api/url-preview' })
  // Subagent 派单 UI(AGENTS.md §11 派单格式 + mesh 拓扑可视化)
  server.register(subagentDispatchRoutes, { prefix: '/api' })
  server.register(superAgentRoutes, { prefix: '/api' })
  // 总管显示名(2026-11-28 立,2026-12-03 自 lost-commit 恢复):GET/PUT/DELETE /api/master/profile
  // RP-40 webhook 回调落账重放:与泵循环同一 IHUI_SUPER_AGENT_PUMP 门控。
  // 未开启 = 本插件不注册(回调端点 404、来源管理 404、零落账、零端口),零行为变化。
  if (process.env.IHUI_SUPER_AGENT_PUMP === 'true') {
    server.register(superAgentWebhookRoutes, { prefix: '/api' })
  }
  // 跨支柱编排中枢(2026-07-23 立,6 支柱协同 + LLM 预算 + 统一遥测)
  server.register(orchestrationRoutes, { prefix: '/api' })
  // P3 深度层:AI 教育引擎 SRS 间隔复习(SM-2 算法)+ LangGraph 升级(interrupt HITL + 5 模式 streaming + Time Travel)
  server.register(srsReviewRoutes, { prefix: '/api/srs-review' })
  server.register(agentLanggraphRoutes, { prefix: '/api/agent-langgraph' })
  // P0:Agent Canvas 整图执行(POST /api/agent-canvas/run,SSE 复用 /api/agent-langgraph/:runId/stream)
  server.register(agentCanvasRoutes, { prefix: '/api/agent-canvas' })

  // A 套壳:SaaS Admin API 代理(透传到 admin-api 8830,迁移自 web 端 API route)
  // 注意:配额真实数据源路由先注册,其更具体的 /customers/:slug/quota 优先于代理的 /* 通配
  server.register(adminSaasQuotaRoutes, { prefix: '/api/admin-saas' })
  server.register(adminSaasProxyRoutes, { prefix: '/api/admin-saas' })

  // 资源上游自动同步中心(8 端点:items/sync-logs/sync/webhooks/webhook/install/upgrade-all + BullMQ 每 6h 定时拉取)
  server.register(registrySyncRoutes, { prefix: '/api' })

  // ===== 2026-07-24 国安级安全升级(E2-E5)=====
  // MFA/2FA 路由(7 端点):setup/enable/disable/verify/recovery-codes/recovery/status
  server.register(mfaRoutes, { prefix: '/api/mfa' })
  // 审计日志链(admin 4 端点):list/export/verify/stats,HMAC 链式防篡改
  server.register(auditLogRoutes, { prefix: '/api/admin/audit-logs' })
  // 86C 证据级导出出口(admin 2 端点):signed(已签名信封)/ public-key(验签公钥)
  // 收件方不持任何对称密钥即可离线验签 —— 链内 HMAC 是对称的,不能拿来签交付物。
  server.register(auditEvidenceExportRoutes, { prefix: '/api/admin/audit-evidence' })
  // 86G-1 匿名公钥发布(单条路由、显式列举):外部审计方不持 admin 账号也要能自验签名信封。
  // 不挂在上方 /api/admin/* 前缀下 —— network-segment 对该前缀强制 allowExternal:false,
  // 公网到不了即"免鉴权等于没开"(注入点与后果见 server.ts 的 onRoute 注释)。
  server.register(auditEvidencePublicKeyRoutes, { prefix: '/api/audit-evidence' })
  // 安全挑战路由(7 端点):challenge/verify-challenge/ip-reputation/block-ip/anomalies/report
  server.register(securityRoutes, { prefix: '/api/security' })

  // P0-4 补建:智能体创作核心接口(绝对路径字面量注册,无 prefix,与旧前端 apiClient 路径直接对齐)
  server.register(agentCreationRoutes)
  // 资源上下文管理(7 端点,绝对路径字面量注册)
  server.register(resourceContextRoutes)
  // 交易员流水统计(4 端点,绝对路径字面量注册)
  server.register(traderStatsRoutes)

  // Subagent 扩展路由(/api/subagents/*:auto-plan + roles/custom CRUD + evolution + collaboration)
  server.register(subagentsExtendedRoutes, { prefix: '/api' })
  // AI 助教路由代理(/api/ai-tutor/*:explain/hint/quiz → 透传到 ai-service)
  server.register(aiTutorRoutes, { prefix: '/api' })
  // AI 批改 thin 代理(/api/ai-marking/grade → 透传到 ai-service,不落库)
  server.register(aiMarkingProxyRoutes, { prefix: '/api' })
  // Newsletter 订阅(定价页转化率优化配套:subscribe/unsubscribe + admin list/send)
  server.register(newsletterRoutes, { prefix: '/api/newsletter' })
  // Google Play 封闭测试招募名单(公开报名/状态查询 + admin 列表/导出 CSV)
  server.register(playTestersRoutes, { prefix: '/api/play-testers' })
  // 挣钱中心仪表盘后端(P0 挣钱核心,4 端点:overview/byok-trend/referral/funnel)
  server.register(earningsRoutes, { prefix: '/api/earnings' })

  // ===== P0-5 模型 API 网关(2026-07-29 立,对齐 OneAPI/NewAPI)=====
  // admin 管理后台:模型上下架/Key 池/动态发现/调用日志(4 个路由文件,绝对路径字面量注册)
  server.register(relayModelsRoutes, { prefix: '/api' })
  // 路由组 group/<slug> 管理面(2026-12-20,对标 Magpie routing group)
  server.register(adminRelayRoutingGroupsRoutes, { prefix: '/api' })
  // 配额总览(2026-12-20,对标 Magpie quota)
  server.register(adminRelayQuotaRoutes, { prefix: '/api' })
  server.register(adminRelayPrivacyRoutes, { prefix: '/api' })
  server.register(adminRelayPluginSearchRoutes, { prefix: '/api' })
  server.register(adminRelayPluginAuthRoutes, { prefix: '/api' })
  server.register(adminRelayPluginToolsRoutes, { prefix: '/api' })
  server.register(adminRelayPluginMarketRoutes, { prefix: '/api' })
  server.register(adminRelayPluginInstallRoutes, { prefix: '/api' })
  server.register(adminRelayPiProvidersRoutes, { prefix: '/api' })
  // models.dev 模型元数据(2026-12-20)
  server.register(adminRelayModelsDevRoutes, { prefix: '/api' })
  // Agent 网关接入管理(2026-12-20,对标 Magpie Web 管理页)
  server.register(adminRelayAgentConfigRoutes, { prefix: '/api' })
  server.register(relayKeyPoolRoutes, { prefix: '/api' })
  // 第三方 AI IDE 账号池 + 反代(2026-10-22 立,对齐码道网关)
  server.register(relayAccountPoolRoutes, { prefix: '/api' })
  // 号池平台续期能力位只读面(2026-10-29 立,面板据此标注"该平台无自动续期通道")
  server.register(relayAccountPoolCapabilityRoutes, { prefix: '/api' })
  // 号池自助授权会话管理面(7 端点,requireAdmin 全族)
  server.register(adminRelayAuthSessionRoutes, { prefix: '/api' })
  server.register(relayDiscoveryRoutes, { prefix: '/api' })
  server.register(relayLogsRoutes, { prefix: '/api' })
  // P0-7 admin 侧 API Key 安全粒度管理(列表/创建/详情/按租户统计/强制更新,含过期/IP白名单/模型白名单/token上限)
  server.register(relayApiKeysRoutes, { prefix: '/api' })
  // admin 实时监控 Dashboard 聚合端点(overview/model-distribution/trend/top-users)
  server.register(adminRelayStatsRoutes, { prefix: '/api/admin' })
  // 产物统一 P7：管理员全量治理接口（/api/admin/relay/artifacts/**，requireAdmin + 归属筛选/转移/审计）
  server.register(relayArtifactsAdminRoutes, { prefix: '/api/admin' })
  // 公开端点:GET /api/relay/models/public(无需鉴权,返回网关已上架模型清单 + 定价倍率)
  server.register(relayPublicRoutes, { prefix: '/api/relay' })
  // developer 用户侧端点:API Key 列表(含余额)/ 用量明细 / 调用日志 / 充值
  server.register(developerRelayRoutes, { prefix: '/api' })
  server.register(developerRelayGatewayMcpRoutes, { prefix: '/api' })
  // developer 用户侧:API Key 一键接入配置生成器(2026-09-16,对齐 Sub2API)
  server.register(developerRelayBootstrapRoutes, { prefix: '/api' })
  // developer 用户侧:Key 批量管理(2026-09-16,对齐 bulkEdit)
  server.register(developerRelayKeysAdminRoutes, { prefix: '/api' })
  // Usage 重度分析(2026-09-16,第三轮对齐补强 K):四维成本/缓存命中率/延迟分位/CSV 导出
  server.register(developerRelayUsageAnalyticsRoutes, { prefix: '/api' })
  // 渠道公开监控(2026-09-16,第三轮对齐补强 O):脱敏状态页,无鉴权
  server.register(relayMonitorPublicRoutes, { prefix: '/api' })
  // 告警规则引擎 CRUD + 立即评估(2026-09-16,补强 U)
  server.register(adminRelayAlertRulesRoutes, { prefix: '/api/admin' })
  // 备份作业系统(2026-09-16,补强 V)
  server.register(adminBackupJobsRoutes, { prefix: '/api/admin' })
  // 号池调度精细控制(2026-09-16,补强 Y)
  server.register(adminRelayKeySchedulingRoutes, { prefix: '/api/admin' })
  // 容量与趋势看板(2026-09-16,补强 X)
  server.register(adminRelayCapacityRoutes, { prefix: '/api/admin' })
  // 运营控制台模块 CRUD(2026-09-17,4-4-12)
  server.register(adminConsoleModulesRoutes, { prefix: '/api/admin' })
  // 上游错误透传规则(2026-09-16,五轮补强)
  server.register(adminRelayErrorRulesRoutes, { prefix: '/api/admin' })
  // 提示词审计(2026-09-17,补强 54)
  server.register(adminRelayPromptAuditRoutes, { prefix: '/api/admin' })
  // 用户自定义属性(2026-09-17,补强 55)
  server.register(adminRelayUserAttributesRoutes, { prefix: '/api/admin' })
  // 运营洞察(2026-09-17,补强 62,差异化)
  server.register(adminRelayInsightsRoutes, { prefix: '/api/admin' })
  // 用量›上下文拆解(2026-12-21,对标 Magpie context breakdown)
  server.register(adminRelayContextBreakdownRoutes, { prefix: '/api/admin' })
  // 加密备份与多电脑同步(2026-12-21,对标 Magpie backup & sync)
  server.register(adminRelayBackupRoutes, { prefix: '/api/admin' })
  // auto 组隐藏/恢复(2026-12-21,对标 Magpie auto group)
  server.register(adminRelayAutoGroupsRoutes, { prefix: '/api/admin' })
  // Agent Library(2026-12-21,对标 Magpie Library)
  server.register(adminRelayLibraryRoutes, { prefix: '/api/admin' })
  // 网关 OTLP 导出(2026-12-21,对标 Magpie Settings → Observability)
  server.register(adminRelayObservabilityRoutes, { prefix: '/api/admin' })
  // Magpie 导入链接(2026-12-21,对标 magpie://import 与 magpie import)
  server.register(adminRelayImportRoutes, { prefix: '/api/admin' })
  // Remote magpie 连接（2026-12-21，第 170 批）
  server.register(adminRelayMagpieRemoteRoutes, { prefix: '/api/admin' })
  // Magpie 登录会话（内置浏览器 + 号池，2026-12-21 第 172 批）
  server.register(adminRelayMagpieSignInRoutes, { prefix: '/api/admin' })
  // Magpie 用量账本管理接口（2026-12-22 第 242 批）
  server.register(adminRelayMagpieUsageRoutes, { prefix: '/api/admin' })
  // Magpie 供应商搜索开关（浏览器管理员版，2026-12-23 第 339 批）
  server.register(adminRelayMagpieProvidersRoutes, { prefix: '/api/admin' })
  server.register(adminRelayMagpieGatewayKeysRoutes, { prefix: '/api/admin' })
  // 模型上游名映射 model wire（2026-12-21 第 176 批）
  server.register(adminRelayModelWireRoutes, { prefix: '/api/admin' })
  // Library MCP router 与 Library 专用 API(2026-12-21,对标 Magpie)
  server.register(magpieLibraryHubRoutes)
  server.register(v1MagpieLibraryRoutes)
  server.register(v1MagpieAdminRoutes)
  server.register(v1MagpieRemoteRoutes)
  server.register(v1MagpieNativeRoutes)
  server.register(v1MagpieAlphaSearchRoutes, { prefix: '/v1' })
  server.register(v1MagpieOwnMcpRoutes)
  // Ollama 发现端点挂在 /ollama，避开已占用的 /api/tags 社区标签路由
  server.register(v1MagpieOllamaRoutes, { prefix: '/ollama' })
  server.register(v1SystemOneRoutes)
  // 数据管理(2026-09-17,补强 56)
  server.register(adminRelayDataManagementRoutes, { prefix: '/api/admin' })
  // 企业合规闭环(2026-09-17,补强 61,差异化:认证/发票/合同/对公结算)
  server.register(adminRelayEnterpriseRoutes, { prefix: '/api/admin' })
  server.register(relayEnterpriseRoutes, { prefix: '/api' })
  // 插件系统(2026-09-17,补强 59,声明式插件零代码执行)
  server.register(adminRelayPluginsRoutes, { prefix: '/api/admin' })
  // developer API Key 分组(2026-08-01 立,多 Key 共享额度池 + 子 Key 权限继承 + 组内用量排行)
  server.register(developerApiKeyGroupsRoutes, { prefix: '/api/developer' })

  // ===== P0 网关造血能力对齐批次(2026-07-31 立,8 subagent 并行)=====
  // admin 模型映射管理(CRUD + 优先级 + 启用/禁用):POST /api/admin/model-mappings 等
  server.register(adminModelMappingsRoutes, { prefix: '/api/admin' })
  // admin 兑换码管理(批量生成 + 查询 + 兑换记录):POST /api/admin/redemption-codes/batch 等
  server.register(adminRedemptionCodesRoutes, { prefix: '/api/admin' })
  // admin Relay 返佣管理(2026-07-31 立,把返佣绑到 relay 调用消费:记录/统计/释放/配置)
  server.register(adminRelayCommissionRoutes, { prefix: '/api/admin' })
  // admin 优惠券管理(2026-07-31 立,折扣券/满减券/裂变券三合一:CRUD + 统计 + 领券记录 + 批量生成)
  server.register(adminCouponsRoutes, { prefix: '/api/admin' })
  // admin 用户计费分组管理(分组 CRUD + 成员 + 模型倍率矩阵):/api/admin/user-billing-groups/*
  server.register(adminUserBillingGroupsRoutes, { prefix: '/api/admin' })
  // admin 网关渠道分组管理(分组 CRUD + 成员 + 组统计 + 一键测速):
  // GET/POST /api/admin/relay/channels/groups 等(8 端点,#4 #6 合并任务)
  // 该插件内部路径已自带 /admin 段(与 relay-account-pool 同款),前缀只能给 /api,
  // 否则实际落在 /api/admin/admin/relay/*,前端 /api/admin/relay/* 全部 404。
  server.register(adminRelayChannelsRoutes, { prefix: '/api' })
  // admin 阶梯计价规则管理(规则 CRUD + 按 model 筛选):/api/admin/tiered-pricing/rules 等
  server.register(adminTieredPricingRoutes, { prefix: '/api/admin' })
  // admin 价格历史 + 限时折扣调度 + 动态调价建议(7 端点):
  // GET/POST /api/admin/relay/pricing/history + GET/POST/PATCH/DELETE /api/admin/relay/pricing/discounts + GET /api/admin/relay/pricing/suggestions
  server.register(adminRelayPricingRoutes, { prefix: '/api/admin' })
  // 分时(高峰/低谷)倍率规则 CRUD + 命中预览(2026-09-16 立)
  server.register(adminRelayPeakPricingRoutes, { prefix: '/api/admin' })
  // Anthropic Messages 原生格式端点(POST /v1/anthropic/messages,内部转 OpenAI 格式走 relay 链路)
  // 注:用 /v1/anthropic 前缀而非 /v1,因 v1-knowledge-tools.ts:2380 已注册 POST /v1/messages(发布消息),
  // 同 method+path 会触发 FST_ERR_DUPLICATED_ROUTE 崩溃。Anthropic SDK 用户设
  // ANTHROPIC_BASE_URL=https://<本服务域名>/v1/anthropic 即可走 /v1/anthropic/messages。
  server.register(v1MessagesRoutes, { prefix: '/v1/anthropic' })

  // ===== P0 第二批次对外端点(2026-07-31 立,8 subagent 并行)=====
  // /v1/rerank + /v1/moderations(Cohere/Jina rerank + OpenAI moderations 兼容,API Key 鉴权)
  server.register(v1RerankModerationsRoutes, { prefix: '/v1' })
  // /v1/realtime(OpenAI Realtime API 兼容 WebSocket,绝对路径字面量注册)
  server.register(v1RealtimeRoutes)
  // /v1/mcp/tools + /v1/mcp/tools/call + /v1/mcp/resources/read(MCP 网关对外暴露,绝对路径字面量注册)
  server.register(v1McpGatewayRoutes)
  server.register(magpieToolsMcpRoutes)
  server.register(magpieSettingsMcpRoutes)
  server.register(magpieSessionsMcpRoutes)
  server.register(magpieMailboxMcpRoutes)
  server.register(magpieMemoryMcpRoutes)
  server.register(magpieArtifactsMcpRoutes)
  // 产物页公开只读沙箱地址 /a/<id>/ 与 /a/<id>@<n>/
  server.register(magpieArtifactsPageRoutes)
  // 本机制品管理 API /api/magpie/artifacts（列表/元信息/复制/清空；不占用 G3 项目制品 /api/artifacts）
  server.register(magpieArtifactsManageRoutes)
  // /v1/midjourney/*(Midjourney-Proxy 标准接口:imagine/tasks/:taskId/action/upscale,绝对路径字面量注册)
  server.register(v1MidjourneyRoutes)
  // ===== P0 第三批次对外端点(2026-07-31 立,3 个 OpenAI 协议兼容路由)=====
  // /v1/responses(OpenAI Responses API 兼容,Cursor/Codex 客户端,支持 stream)
  server.register(v1ResponsesRoutes, { prefix: '/v1' })
  // /v1/assistants + /v1/threads + /v1/messages + /v1/runs(OpenAI Assistants API v2 兼容,17 个端点)
  server.register(v1Assistants, { prefix: '/v1' })
  // /v1/midjourney/{describe,shorten,blend} + /v1/audio/translations + /v1/images/variations + /v1/fine_tuning/jobs
  server.register(v1ProtocolCompletenessRoutes, { prefix: '/v1' })
  // P0-18 Batch API(2026-08-01 立):/v1/batch + /v1/batches + /v1/messages/batches(OpenAI/Anthropic 兼容,BullMQ 异步)
  server.register(v1Batches, { prefix: '/v1' })
  // ===== O7 OAuth 2.1 / OIDC 提供方(2026-09-21 立)=====
  // 根路径挂载:/.well-known/oauth-authorization-server(RFC 8414)、
  // /.well-known/openid-configuration(OIDC)、/oauth/{jwks,register,authorize,token,
  // introspect,revoke}。不挂载则这三个插件等于死代码。
  server.register(oauthAuthorizationServerRoutes)
  server.register(oauthRegisterRoutes)
  server.register(oauthTokensRoutes)
  // 根路径挂载:/.well-known/apple-app-site-association(iOS/微信 Universal Link 校验;
  // 公网 file.aizhs.top 隧道转发到本服务,内容与 web 8801 同源,见 @ihui/shared 常量件)
  server.register(appleAppSiteAssociationRoutes)
  // P0-20b 参数覆盖规则管理(2026-08-01 立):/api/admin/relay-param-ops(CRUD + dry-run)
  server.register(adminRelayParamOpsRoutes, { prefix: '/api/admin' })

  // ===== Relay Webhook 系统(2026-08-01 立,relay 调用事件订阅 + 重试 + HMAC 签名)=====
  // developer 用户自助管理订阅(7 端点):/api/developer/webhooks/subscriptions/*
  // 注:用 /webhooks/subscriptions 子路径,避免与现有 /api/developer/webhooks(/) 及 /:id 路由冲突
  server.register(developerWebhooksRoutes, { prefix: '/api/developer' })
  // admin 调试面板(4 端点):/api/admin/webhook-debug/subscriptions | /logs | /retry-all | /stats
  server.register(adminWebhookDebugRoutes, { prefix: '/api/admin' })

  // ===== P0 第四批次对外端点(2026-07-31 立,8 subagent 并行)=====
  // /api/public/status/*(公开状态页,无需鉴权,展示模型可用性 + 系统总览 + 事件列表)
  server.register(publicStatusRoutes, { prefix: '/api/public' })
  // /api/developer/api-keys/:id/shares + /api/developer/shares(API Key 临时分享/限时 token)
  server.register(apiKeySharesRoutes, { prefix: '/api/developer' })
  // /api/admin/export/orders.csv + /api/admin/export/relay-logs.csv(充值订单 + 调用日志 CSV 导出)
  server.register(exportCsvRoutes, { prefix: '/api/admin' })
  // /api/developer/conversations(网关用户会话历史保存,B 端协作场景)
  server.register(relayConversationsRoutes, { prefix: '/api' })
  // P0-28 配套:渠道配额管理 admin 端点(GET/PATCH /api/admin/relay/channels)
  server.register(channelQuotaAdminRoutes, { prefix: '/api/admin' })
  // 移动端运营统计(GET /api/admin/mobile-stats,真实聚合,requireAdmin)
  server.register(mobileStatsRoutes, { prefix: '/api/admin' })

  // F3 真实缺口补齐(2026-08-15):技能分类管理路由(GET/POST/PUT/DELETE /api/skill-categories)
  server.register(skillCategoriesRoutes, { prefix: '/api' })
  // F3 真实缺口补齐(2026-08-15):元学习闭环路由(GET/POST /api/admin/meta-learner/*)
  server.register(metaLearnerRoutes, { prefix: '/api/admin/meta-learner' })

  // Repo Wiki:代码仓库→架构/模块知识库(遵循统一工程规范)
  server.register(repoWikiRoutes, { prefix: '/api/repo-wiki' })

  // 知识库 Wiki(2026-12-29 第一刀,2027-01-02 补注册):路由内是 /spaces、/pages/:pageId 等,
  // 挂此前缀后逐字等于 packages/api-client/src/endpoints/wiki.ts 的 fetchApi('/api/wiki/…') 路径。
  server.register(wikiRoutes, { prefix: '/api/wiki' })

  // Knowledge Card:仓库级任务经验卡 CRUD + 检索(2026-09-10 立,2-1 项目知识引擎)
  server.register(knowledgeCardRoutes, { prefix: '/api/knowledge-cards' })

  // D29 团队记忆 CRUD(2026-09-25 补注册):路由内是 `/` 与 `/:id`,挂此前缀后逐字等于
  // packages/api-client/src/endpoints/team-memory.ts 里 fetchApi('/api/team-memory…') 的路径。
  // 缺这一行时,apps/web/app/(main)/team-memory/page.tsx 的每次调用都是 404,而 typecheck/lint/单测全绿
  // —— 该路由的既有测试自己 `app.register(teamMemoryRoutes)` 挂载,所以"测试绿"从不覆盖"注册过"。
  server.register(teamMemoryRoutes, { prefix: '/api/team-memory' })

  // D29 团队级知识引擎(2026-09-26 立,G-35):12 条显式路径 + 零公开面。
  // 同上一条的教训:路由自身测试会 app.register 挂载,注册缺失时"测试全绿而生产 404"。
  server.register(knowledgeTeamRoutes, { prefix: '/api/knowledge-team' })

  // 用户侧 Agent 定时自动化(遵循统一工程规范)
  server.register(automationsRoutes, { prefix: '/api/automations' })

  // 个人中枢收件箱(2026-11-30 立,个人智能体批次 0):GET 只读 + POST 幂等投影。
  // 决议入口(POST /api/hub/turn)与云机、事件源在批次 1/2/3 才接,本批不挂假端点。
  server.register(hubRoutes, { prefix: '/api/hub' })

  // 主动巡逻 Agent(P3 #40,2026-09-17 立)
  server.register(patrolRoutes, { prefix: '/api/patrol' })

  // D15 GitHub App:webhook 自动 PR review + @机器人触发(G-20,2026-09-24 立)
  // 必须带 prefix 注册 —— 该插件作用域内装了保留原始字节的 JSON body parser(签名校验要用),
  // 挂到根实例会把全站 JSON 解析改成返回字符串。
  server.register(githubAppRoutes, { prefix: '/api/github-app' })
  // D30① 信源入口:CI 失败/守门失败投递到 POST /api/webhooks/github(路由内部 HMAC 验签 +
  // delivery 幂等 + IntakeStormGuard 窗口去重)。路径**显式固定**,不走参数段/通配(见注册测试的
  // 零参数段断言)—— O19 那次就是"一条参数化前缀把整个 router 连带静态子路由一起放开"。
  server.register(githubWebhookRoutes, { prefix: '/api/webhooks' })

  // O10 对外 run 语义:幂等 run 创建 + 外部 run 句柄 + 游标分页(G-14/O10,2026-09-24 立)
  // 同带 prefix:插件内装了 preHandler 鉴权钩子,挂根实例会全站强制登录。
  // 路径形态注意:插件声明的是 `POST '/'`,而本服未开 `ignoreTrailingSlash`,
  // 因此对外真实可达路径是 `/api/agent-runs/`(带尾斜杠)。要收成无斜杠形态,
  // 应改插件内的路由声明并同步 api-client 与文档,不要动全局 routerOption(影响所有面)。
  // 密钥缺失时**跳过挂载并告警**,而不是让工厂抛错把整个 API 启动带崩(本机即生产机)。
  const agentRunHandleSecret = process.env.AGENT_RUN_HANDLE_SECRET ?? process.env.JWT_SECRET
  if (agentRunHandleSecret) {
    server.register(
      createAgentRunRoutes({
        kv: createKvFromRedis(server.redis),
        handleSecret: agentRunHandleSecret,
      }),
      { prefix: '/api/agent-runs' },
    )
  } else {
    server.log.warn(
      'O10 agent-runs 面未挂载:缺 AGENT_RUN_HANDLE_SECRET / JWT_SECRET,句柄无签名根可取',
    )
  }

  // G-40 A/E:跨会话 ack 事实的写侧端点(POST /api/command-acks + GET /alive/*,全部 authenticated,零公开面)。
  server.register(createCommandAckRoutes({ kv: createKvFromRedis(server.redis) }), {
    prefix: '/api/command-acks',
  })

  // 补齐"路由写好却没挂载"的两条(2026-11-17):此前都是孤儿文件 —— 文件在、鉴权在、服务在,
  // 唯独没进这张挂载表 ⇒ 前端调过去全是 404(门 8 报的 BP 腿新增死调用即由此而来)。
  // 生成式应用平台:工作区、AI、数据、资产、公开页、广场、管理员审核。
  // 2026-11-29 收口:此前报告宣称的 GEN_APP_PLATFORM_ENABLED 开关在代码里并不存在,
  // 这里补成真实路由级开关；默认开启,只有显式 "false"/"0" 才整体不挂载,用于上线止血。
  const genAppPlatformEnabled = !['false', '0'].includes(
    (process.env.GEN_APP_PLATFORM_ENABLED ?? 'true').trim().toLowerCase(),
  )
  if (genAppPlatformEnabled) {
    server.register(genAppRoutes, { prefix: '/api/gen-apps' })
    server.register(genAppAiRoutes, { prefix: '/api/gen-apps' })
    server.register(genAppDataRoutes, { prefix: '/api/gen-apps' })
    server.register(genAppAssetRoutes, { prefix: '/api/gen-apps' })
    server.register(genAppCodeRoutes, { prefix: '/api/gen-apps' })
    server.register(publicGenAppRoutes, { prefix: '/api/public/gen-apps' })
    server.register(publicGenAppAssetRoutes, { prefix: '/api/public/gen-app-assets' })
    server.register(appSquareRoutes, { prefix: '/api/app-square' })
    server.register(genAppAdminRoutes, { prefix: '/api/admin/gen-apps' })
  } else {
    server.log.warn('[gen-app] GEN_APP_PLATFORM_ENABLED=false，生成式应用路由整体未挂载')
  }

  server.register(capabilityAppsRoutes, { prefix: '/api/capability-apps' })
  server.register(reasoningTranslationRoutes, { prefix: '/api/ai/reasoning' })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
