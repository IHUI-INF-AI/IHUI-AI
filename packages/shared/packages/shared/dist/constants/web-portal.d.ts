/**
 * WebView 功能门户配置(M4 方案,跨端单一真相源,2026-10-18 立)
 *
 * 背景:移动端 apps/mobile-rn 已有通用 WebViewScreen(M4 方案 2026-08-26 立),
 * 用法 navigation.navigate('WebView', { url, title });小程序对等物是
 * pages/webview 承载页 + pkg-about/web-portal 门户页。两端共用本配置,
 * 避免"同一功能域两份清单必然漂移"(AGENTS.md §0.6 单一真相源)。
 *
 * 约定:
 * - path 与 apps/web/app/(main) 下的真实路由一致((main) 为 Next.js 路由组,URL 不含它)
 * - titleKey 为 i18n key 名,统一置于 webViewPortal 命名空间;端内语言包未覆盖时
 *   由 fallbackLabel(中文)兜底,保证不裸 key 上屏
 * - key 全局唯一,采用 <domain>-<page> 连字符格式
 * - SEO/多语言获客页(compare/use-cases/en/ja/ko/blog)刻意不收:app 内无搜索引擎,
 *   这类页面对壳端(desktop/mobile-cap 即 web 本身)无意义;功能型缺口才进门户。
 */
export interface WebPortalEntry {
    /** 全局唯一标识(domain 前缀 + 页面,连字符分隔) */
    key: string;
    /** i18n key 名,端内语言包缺键时回落 fallbackLabel */
    titleKey: string;
    /** 相对路径,与 web 端 (main) 路由一致,不含 (main) */
    path: string;
    /** 功能域名,如 'edu-ai' */
    domain: string;
    /** 中文兜底标签(语言包未覆盖该键时显示) */
    fallbackLabel: string;
}
export interface WebPortalSection {
    /** 分组标题的 i18n key 名 */
    titleKey: string;
    /** 分组标题的中文兜底标签(语言包未覆盖该键时显示,与条目 fallbackLabel 同机制) */
    fallbackLabel: string;
    /** 该分组下的门户条目 */
    entries: readonly WebPortalEntry[];
}
/**
 * 门户分组配置:覆盖移动端未原生实现的全部复杂功能域
 */
export declare const WEB_PORTAL_SECTIONS: readonly [{
    readonly titleKey: "webViewPortal.sections.company";
    readonly fallbackLabel: "OPC 公司";
    readonly entries: readonly [{
        readonly key: "company-opc";
        readonly titleKey: "webViewPortal.company";
        readonly path: "/company";
        readonly domain: "company";
        readonly fallbackLabel: "我的公司";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.master";
    readonly fallbackLabel: "AI 总管";
    readonly entries: readonly [{
        readonly key: "master-console";
        readonly titleKey: "webViewPortal.masterChat";
        readonly path: "/m/master";
        readonly domain: "master";
        readonly fallbackLabel: "AI 总管";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.eduAi";
    readonly fallbackLabel: "AI 教育";
    readonly entries: readonly [{
        readonly key: "edu-ai-policy";
        readonly titleKey: "webViewPortal.eduAi.policy";
        readonly path: "/edu-ai/policy";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "政策解读";
    }, {
        readonly key: "edu-ai-certification";
        readonly titleKey: "webViewPortal.eduAi.certification";
        readonly path: "/edu-ai/certification";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "认证中心";
    }, {
        readonly key: "edu-ai-courses";
        readonly titleKey: "webViewPortal.eduAi.courses";
        readonly path: "/edu-ai/courses";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "课程中心";
    }, {
        readonly key: "edu-ai-aigc-tools";
        readonly titleKey: "webViewPortal.eduAi.aigcTools";
        readonly path: "/edu-ai/aigc-tools";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "AIGC 工具";
    }, {
        readonly key: "edu-ai-map";
        readonly titleKey: "webViewPortal.eduAi.map";
        readonly path: "/edu-ai/map";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "学习地图";
    }, {
        readonly key: "edu-ai-marking";
        readonly titleKey: "webViewPortal.eduAi.marking";
        readonly path: "/edu-ai/marking";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "AI 批改";
    }, {
        readonly key: "edu-ai-outbound";
        readonly titleKey: "webViewPortal.eduAi.outbound";
        readonly path: "/edu-ai/outbound";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "智能外呼";
    }, {
        readonly key: "edu-ai-tbox";
        readonly titleKey: "webViewPortal.eduAi.tbox";
        readonly path: "/edu-ai/tbox";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "T-Box";
    }, {
        readonly key: "edu-ai-video-compose";
        readonly titleKey: "webViewPortal.eduAi.videoCompose";
        readonly path: "/edu-ai/video-compose";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "视频合成";
    }, {
        readonly key: "edu-ai-voice";
        readonly titleKey: "webViewPortal.eduAi.voice";
        readonly path: "/edu-ai/voice";
        readonly domain: "edu-ai";
        readonly fallbackLabel: "AI 语音";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.edu";
    readonly fallbackLabel: "教务管理";
    readonly entries: readonly [{
        readonly key: "edu-schedule-management";
        readonly titleKey: "webViewPortal.eduManagement.schedule";
        readonly path: "/edu/edu-management/schedule";
        readonly domain: "edu";
        readonly fallbackLabel: "排课管理";
    }, {
        readonly key: "edu-attendance";
        readonly titleKey: "webViewPortal.eduManagement.attendance";
        readonly path: "/edu/edu-management/attendance";
        readonly domain: "edu";
        readonly fallbackLabel: "考勤管理";
    }, {
        readonly key: "edu-grades";
        readonly titleKey: "webViewPortal.eduManagement.grades";
        readonly path: "/edu/edu-management/grades";
        readonly domain: "edu";
        readonly fallbackLabel: "成绩管理";
    }, {
        readonly key: "edu-homework";
        readonly titleKey: "webViewPortal.eduManagement.homework";
        readonly path: "/edu/edu-management/homework";
        readonly domain: "edu";
        readonly fallbackLabel: "作业管理";
    }, {
        readonly key: "edu-canteen-procurement";
        readonly titleKey: "webViewPortal.eduManagement.canteenProcurement";
        readonly path: "/edu/edu-management/procurement";
        readonly domain: "edu";
        readonly fallbackLabel: "食堂采购记账";
    }, {
        readonly key: "edu-parent";
        readonly titleKey: "webViewPortal.eduParent";
        readonly path: "/edu/parent";
        readonly domain: "edu";
        readonly fallbackLabel: "家长端";
    }, {
        readonly key: "edu-timetable";
        readonly titleKey: "webViewPortal.eduSchedule";
        readonly path: "/edu/schedule";
        readonly domain: "edu";
        readonly fallbackLabel: "课表";
    }, {
        readonly key: "edu-points";
        readonly titleKey: "webViewPortal.eduPoints";
        readonly path: "/edu-points";
        readonly domain: "edu";
        readonly fallbackLabel: "教育积分";
    }, {
        readonly key: "learnHome";
        readonly titleKey: "webViewPortal.learnHome";
        readonly path: "/learn";
        readonly domain: "learn";
        readonly fallbackLabel: "学习中心";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.developer";
    readonly fallbackLabel: "开发者平台";
    readonly entries: readonly [{
        readonly key: "developer-keys";
        readonly titleKey: "webViewPortal.developer.keys";
        readonly path: "/developer/relay/keys";
        readonly domain: "developer";
        readonly fallbackLabel: "API 密钥";
    }, {
        readonly key: "developer-api-docs";
        readonly titleKey: "webViewPortal.developer.apiDocs";
        readonly path: "/developer/api-docs";
        readonly domain: "developer";
        readonly fallbackLabel: "API 文档";
    }, {
        readonly key: "developer-webhooks";
        readonly titleKey: "webViewPortal.developer.webhooks";
        readonly path: "/developer/webhooks";
        readonly domain: "developer";
        readonly fallbackLabel: "Webhook";
    }, {
        readonly key: "developer-logs";
        readonly titleKey: "webViewPortal.developer.logs";
        readonly path: "/developer/logs";
        readonly domain: "developer";
        readonly fallbackLabel: "调用日志";
    }, {
        readonly key: "developer-billing";
        readonly titleKey: "webViewPortal.developer.billing";
        readonly path: "/developer/billing";
        readonly domain: "developer";
        readonly fallbackLabel: "账单";
    }, {
        readonly key: "developer-relay";
        readonly titleKey: "webViewPortal.developer.relay";
        readonly path: "/developer/relay";
        readonly domain: "developer";
        readonly fallbackLabel: "Relay 网关";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.selfMedia";
    readonly fallbackLabel: "自媒体运营";
    readonly entries: readonly [{
        readonly key: "self-media-koubo";
        readonly titleKey: "webViewPortal.selfMedia.koubo";
        readonly path: "/self-media/koubo";
        readonly domain: "self-media";
        readonly fallbackLabel: "口播稿";
    }, {
        readonly key: "self-media-wechat";
        readonly titleKey: "webViewPortal.selfMedia.wechat";
        readonly path: "/self-media/wechat";
        readonly domain: "self-media";
        readonly fallbackLabel: "公众号";
    }, {
        readonly key: "self-media-automation";
        readonly titleKey: "webViewPortal.selfMedia.automation";
        readonly path: "/self-media/automation";
        readonly domain: "self-media";
        readonly fallbackLabel: "自动化";
    }, {
        readonly key: "publish-analytics";
        readonly titleKey: "webViewPortal.publish.analytics";
        readonly path: "/publish/analytics";
        readonly domain: "self-media";
        readonly fallbackLabel: "发布分析";
    }, {
        readonly key: "publish-calendar";
        readonly titleKey: "webViewPortal.publish.calendar";
        readonly path: "/publish/calendar";
        readonly domain: "self-media";
        readonly fallbackLabel: "发布日历";
    }, {
        readonly key: "publish-account-pool";
        readonly titleKey: "webViewPortal.publishAccountPool";
        readonly path: "/publish/account-pool";
        readonly domain: "self-media";
        readonly fallbackLabel: "发布账号池";
    }, {
        readonly key: "publish-ai-draft";
        readonly titleKey: "webViewPortal.publishAiDraft";
        readonly path: "/publish/ai-draft";
        readonly domain: "self-media";
        readonly fallbackLabel: "AI 出稿";
    }, {
        readonly key: "publish-workspace";
        readonly titleKey: "webViewPortal.publish.workspace";
        readonly path: "/publish/workspace";
        readonly domain: "self-media";
        readonly fallbackLabel: "作品库";
    }, {
        readonly key: "self-media-tasks";
        readonly titleKey: "webViewPortal.mediaTasks";
        readonly path: "/media-tasks";
        readonly domain: "self-media";
        readonly fallbackLabel: "媒体任务";
    }, {
        readonly key: "self-voices";
        readonly titleKey: "webViewPortal.voices";
        readonly path: "/voices";
        readonly domain: "self-media";
        readonly fallbackLabel: "语音资源";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.knowledgeTools";
    readonly fallbackLabel: "知识与工具";
    readonly entries: readonly [{
        readonly key: "knowledge-graph";
        readonly titleKey: "webViewPortal.knowledgeGraph";
        readonly path: "/knowledge-graph";
        readonly domain: "knowledge-graph";
        readonly fallbackLabel: "知识图谱";
    }, {
        readonly key: "knowledge-base";
        readonly titleKey: "webViewPortal.knowledgeBase";
        readonly path: "/knowledge";
        readonly domain: "knowledge";
        readonly fallbackLabel: "知识库";
    }, {
        readonly key: "tools-voice-stt";
        readonly titleKey: "webViewPortal.tools.voiceStt";
        readonly path: "/tools/voice-stt";
        readonly domain: "tools";
        readonly fallbackLabel: "语音转文字";
    }, {
        readonly key: "resources";
        readonly titleKey: "webViewPortal.resources";
        readonly path: "/resources";
        readonly domain: "resources";
        readonly fallbackLabel: "资源库";
    }, {
        readonly key: "stock";
        readonly titleKey: "webViewPortal.stock";
        readonly path: "/stock";
        readonly domain: "stock";
        readonly fallbackLabel: "股票行情";
    }, {
        readonly key: "fund-data";
        readonly titleKey: "webViewPortal.fundData";
        readonly path: "/fund-data";
        readonly domain: "fund-data";
        readonly fallbackLabel: "基金行情";
    }, {
        readonly key: "knowledge-cards";
        readonly titleKey: "webViewPortal.knowledgeCards";
        readonly path: "/knowledge-cards";
        readonly domain: "knowledge-graph";
        readonly fallbackLabel: "知识卡片";
    }, {
        readonly key: "knowledge-planet";
        readonly titleKey: "webViewPortal.knowledgePlanet";
        readonly path: "/knowledge-planet";
        readonly domain: "knowledge-graph";
        readonly fallbackLabel: "知识星球";
    }, {
        readonly key: "web-tools";
        readonly titleKey: "webViewPortal.webTools";
        readonly path: "/web-tools";
        readonly domain: "knowledge-graph";
        readonly fallbackLabel: "网页工具";
    }, {
        readonly key: "learnTopic";
        readonly titleKey: "webViewPortal.learnTopic";
        readonly path: "/learn/topic";
        readonly domain: "learn";
        readonly fallbackLabel: "课程专题";
    }, {
        readonly key: "kbSearch";
        readonly titleKey: "webViewPortal.kbSearch";
        readonly path: "/knowledge-base/search";
        readonly domain: "knowledge-base";
        readonly fallbackLabel: "知识库检索";
    }, {
        readonly key: "skillsMarketHome";
        readonly titleKey: "webViewPortal.skillsMarketHome";
        readonly path: "/skills/market";
        readonly domain: "skills";
        readonly fallbackLabel: "技能广场";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.workspace";
    readonly fallbackLabel: "工作区";
    readonly entries: readonly [{
        readonly key: "workspace-dashboard";
        readonly titleKey: "webViewPortal.workspace";
        readonly path: "/workspace";
        readonly domain: "workspace";
        readonly fallbackLabel: "工作区";
    }, {
        readonly key: "workspace-permissions";
        readonly titleKey: "webViewPortal.workspacePermissions";
        readonly path: "/workspace/permissions";
        readonly domain: "workspace";
        readonly fallbackLabel: "工作区权限";
    }, {
        readonly key: "remote-console";
        readonly titleKey: "webViewPortal.remoteConsole";
        readonly path: "/remote";
        readonly domain: "workspace";
        readonly fallbackLabel: "远程控制";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.models";
    readonly fallbackLabel: "模型管理";
    readonly entries: readonly [{
        readonly key: "models-usage";
        readonly titleKey: "webViewPortal.models.usage";
        readonly path: "/models/usage";
        readonly domain: "models";
        readonly fallbackLabel: "用量统计";
    }, {
        readonly key: "models-prompts";
        readonly titleKey: "webViewPortal.models.prompts";
        readonly path: "/models/prompts";
        readonly domain: "models";
        readonly fallbackLabel: "Prompt 管理";
    }, {
        readonly key: "models-eval";
        readonly titleKey: "webViewPortal.models.eval";
        readonly path: "/models/eval";
        readonly domain: "models";
        readonly fallbackLabel: "模型评测";
    }, {
        readonly key: "aiGeneration";
        readonly titleKey: "webViewPortal.aiGeneration";
        readonly path: "/ai-generation";
        readonly domain: "ai-generation";
        readonly fallbackLabel: "AI 生成";
    }, {
        readonly key: "videoTasks";
        readonly titleKey: "webViewPortal.videoTasks";
        readonly path: "/ai-generation/video-tasks";
        readonly domain: "ai-generation";
        readonly fallbackLabel: "视频任务";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.more";
    readonly fallbackLabel: "更多功能";
    readonly entries: readonly [{
        readonly key: "tags";
        readonly titleKey: "webViewPortal.tags";
        readonly path: "/tags";
        readonly domain: "community";
        readonly fallbackLabel: "标签";
    }, {
        readonly key: "topics";
        readonly titleKey: "webViewPortal.topics";
        readonly path: "/topics";
        readonly domain: "community";
        readonly fallbackLabel: "话题";
    }, {
        readonly key: "context";
        readonly titleKey: "webViewPortal.context";
        readonly path: "/context";
        readonly domain: "ai";
        readonly fallbackLabel: "上下文管理";
    }, {
        readonly key: "traders";
        readonly titleKey: "webViewPortal.traders";
        readonly path: "/traders";
        readonly domain: "community";
        readonly fallbackLabel: "交易员";
    }, {
        readonly key: "members";
        readonly titleKey: "webViewPortal.members";
        readonly path: "/members";
        readonly domain: "community";
        readonly fallbackLabel: "会员列表";
    }, {
        readonly key: "lecturers";
        readonly titleKey: "webViewPortal.lecturers";
        readonly path: "/lecturers";
        readonly domain: "edu";
        readonly fallbackLabel: "讲师";
    }, {
        readonly key: "tools-pdf";
        readonly titleKey: "webViewPortal.tools.pdf";
        readonly path: "/tools/pdf";
        readonly domain: "tools";
        readonly fallbackLabel: "PDF 工具";
    }, {
        readonly key: "oauth-authorized";
        readonly titleKey: "webViewPortal.oauth.authorized";
        readonly path: "/oauth/my-authorized";
        readonly domain: "oauth";
        readonly fallbackLabel: "授权管理";
    }, {
        readonly key: "enterprise";
        readonly titleKey: "webViewPortal.enterprise";
        readonly path: "/enterprise";
        readonly domain: "enterprise";
        readonly fallbackLabel: "企业服务";
    }, {
        readonly key: "feature-center";
        readonly titleKey: "webViewPortal.featureCenter";
        readonly path: "/feature-center";
        readonly domain: "feature-center";
        readonly fallbackLabel: "能力中心";
    }, {
        readonly key: "settings-billing";
        readonly titleKey: "webViewPortal.settingsBilling";
        readonly path: "/settings/billing";
        readonly domain: "settings";
        readonly fallbackLabel: "账单管理";
    }, {
        readonly key: "letters";
        readonly titleKey: "webViewPortal.letters";
        readonly path: "/letters";
        readonly domain: "letters";
        readonly fallbackLabel: "站内信";
    }, {
        readonly key: "invitations";
        readonly titleKey: "webViewPortal.invitations";
        readonly path: "/invitations";
        readonly domain: "invitations";
        readonly fallbackLabel: "邀请管理";
    }, {
        readonly key: "artifacts";
        readonly titleKey: "webViewPortal.artifacts";
        readonly path: "/artifacts";
        readonly domain: "artifacts";
        readonly fallbackLabel: "产物中心";
    }, {
        readonly key: "pluginMarket";
        readonly titleKey: "webViewPortal.pluginMarket";
        readonly path: "plugins";
        readonly domain: "tools";
        readonly fallbackLabel: "插件市场";
    }, {
        readonly key: "memoryManager";
        readonly titleKey: "webViewPortal.memoryManager";
        readonly path: "memory-manager";
        readonly domain: "agent-plan";
        readonly fallbackLabel: "记忆管理台";
    }, {
        readonly key: "agentRules";
        readonly titleKey: "webViewPortal.agentRules";
        readonly path: "rules";
        readonly domain: "settings";
        readonly fallbackLabel: "运行规则";
    }, {
        readonly key: "publishMonitor";
        readonly titleKey: "webViewPortal.publishMonitor";
        readonly path: "publish/monitor";
        readonly domain: "monitor";
        readonly fallbackLabel: "发布监测";
    }, {
        readonly key: "dramaStudio";
        readonly titleKey: "webViewPortal.dramaStudio";
        readonly path: "drama";
        readonly domain: "ai-generation";
        readonly fallbackLabel: "短剧剧本";
    }, {
        readonly key: "myResources";
        readonly titleKey: "webViewPortal.myResources";
        readonly path: "user/resource";
        readonly domain: "resource";
        readonly fallbackLabel: "我的资源";
    }, {
        readonly key: "mySignUps";
        readonly titleKey: "webViewPortal.mySignUps";
        readonly path: "user/sign-up";
        readonly domain: "sign-up";
        readonly fallbackLabel: "我的报名";
    }, {
        readonly key: "certificateDownload";
        readonly titleKey: "webViewPortal.certificateDownload";
        readonly path: "certificate/download";
        readonly domain: "download";
        readonly fallbackLabel: "证书下载";
    }, {
        readonly key: "marginWallet";
        readonly titleKey: "webViewPortal.marginWallet";
        readonly path: "distribution/token";
        readonly domain: "token";
        readonly fallbackLabel: "保证金钱包";
    }, {
        readonly key: "withdrawRecords";
        readonly titleKey: "webViewPortal.withdrawRecords";
        readonly path: "wallet/withdraw/records";
        readonly domain: "withdraw";
        readonly fallbackLabel: "提现记录";
    }, {
        readonly key: "chatFavorites";
        readonly titleKey: "webViewPortal.chatFavorites";
        readonly path: "/chat/favorites";
        readonly domain: "chat";
        readonly fallbackLabel: "对话收藏";
    }, {
        readonly key: "cardFavorites";
        readonly titleKey: "webViewPortal.cardFavorites";
        readonly path: "/business-card/favorites";
        readonly domain: "business-card";
        readonly fallbackLabel: "名片收藏";
    }, {
        readonly key: "chatSettings";
        readonly titleKey: "webViewPortal.chatSettings";
        readonly path: "/chat/settings";
        readonly domain: "chat";
        readonly fallbackLabel: "对话参数";
    }, {
        readonly key: "searchHistory";
        readonly titleKey: "webViewPortal.searchHistory";
        readonly path: "/search/history";
        readonly domain: "search";
        readonly fallbackLabel: "搜索历史";
    }, {
        readonly key: "agentPlan";
        readonly titleKey: "webViewPortal.agentPlan";
        readonly path: "/agent-plan";
        readonly domain: "agent-plan";
        readonly fallbackLabel: "智能体计划";
    }, {
        readonly key: "agentPlanProgress";
        readonly titleKey: "webViewPortal.agentPlanProgress";
        readonly path: "/agent-plan/progress";
        readonly domain: "agent-plan";
        readonly fallbackLabel: "计划进度";
    }, {
        readonly key: "myAgents";
        readonly titleKey: "webViewPortal.myAgents";
        readonly path: "/agents/my";
        readonly domain: "agents";
        readonly fallbackLabel: "我的智能体";
    }, {
        readonly key: "subagentDetail";
        readonly titleKey: "webViewPortal.subagentDetail";
        readonly path: "/subagents/detail";
        readonly domain: "subagents";
        readonly fallbackLabel: "子智能体详情";
    }, {
        readonly key: "subagentDispatch";
        readonly titleKey: "webViewPortal.subagentDispatch";
        readonly path: "/subagents/dispatch";
        readonly domain: "subagents";
        readonly fallbackLabel: "新建派单";
    }, {
        readonly key: "agentSecurity";
        readonly titleKey: "webViewPortal.agentSecurity";
        readonly path: "/settings/agent-security";
        readonly domain: "settings";
        readonly fallbackLabel: "智能体安全策略";
    }, {
        readonly key: "modelRecord";
        readonly titleKey: "webViewPortal.modelRecord";
        readonly path: "/settings/model-record";
        readonly domain: "settings";
        readonly fallbackLabel: "模型备案";
    }, {
        readonly key: "examSignUps";
        readonly titleKey: "webViewPortal.examSignUps";
        readonly path: "/member/exam/sign-up";
        readonly domain: "member";
        readonly fallbackLabel: "我的考试报名";
    }, {
        readonly key: "buyConfirm";
        readonly titleKey: "webViewPortal.buyConfirm";
        readonly path: "/learn/buyconfirm";
        readonly domain: "learn";
        readonly fallbackLabel: "课程购买确认";
    }, {
        readonly key: "distributionWithdrawRecords";
        readonly titleKey: "webViewPortal.distributionWithdrawRecords";
        readonly path: "/distribution/withdraw/records";
        readonly domain: "distribution";
        readonly fallbackLabel: "分销提现记录";
    }, {
        readonly key: "news";
        readonly titleKey: "webViewPortal.news";
        readonly path: "/news";
        readonly domain: "news";
        readonly fallbackLabel: "资讯";
    }, {
        readonly key: "hr-attendance";
        readonly titleKey: "webViewPortal.hrAttendance";
        readonly path: "/hr/my-attendance";
        readonly domain: "hr";
        readonly fallbackLabel: "我的考勤";
    }, {
        readonly key: "hr-leave";
        readonly titleKey: "webViewPortal.hrLeave";
        readonly path: "/hr/my-leave";
        readonly domain: "hr";
        readonly fallbackLabel: "我的请假";
    }, {
        readonly key: "hr-payroll";
        readonly titleKey: "webViewPortal.hrPayroll";
        readonly path: "/hr/my-payroll";
        readonly domain: "hr";
        readonly fallbackLabel: "工资条";
    }, {
        readonly key: "settings-appearance";
        readonly titleKey: "webViewPortal.settingsAppearance";
        readonly path: "/settings/appearance";
        readonly domain: "settings";
        readonly fallbackLabel: "外观与排版";
    }, {
        readonly key: "apps-studio";
        readonly titleKey: "webViewPortal.appsStudio";
        readonly path: "/apps";
        readonly domain: "apps";
        readonly fallbackLabel: "AI 应用台";
    }, {
        readonly key: "hrMyPerf";
        readonly titleKey: "webViewPortal.hrMyPerf";
        readonly path: "/hr/my-perf";
        readonly domain: "hr";
        readonly fallbackLabel: "我的绩效";
    }, {
        readonly key: "hrMyTraining";
        readonly titleKey: "webViewPortal.hrMyTraining";
        readonly path: "/hr/my-training";
        readonly domain: "hr";
        readonly fallbackLabel: "我的培训";
    }, {
        readonly key: "hrMyExpense";
        readonly titleKey: "webViewPortal.hrMyExpense";
        readonly path: "/hr/my-expense";
        readonly domain: "hr";
        readonly fallbackLabel: "我的报销";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.admin";
    readonly fallbackLabel: "管理后台";
    readonly entries: readonly [{
        readonly key: "admin-home";
        readonly titleKey: "webViewPortal.admin.home";
        readonly path: "/admin";
        readonly domain: "admin";
        readonly fallbackLabel: "管理后台首页";
    }, {
        readonly key: "admin-dashboard-stat";
        readonly titleKey: "webViewPortal.admin.dashboardStat";
        readonly path: "/admin/dashboard-stat";
        readonly domain: "admin";
        readonly fallbackLabel: "数据概览";
    }, {
        readonly key: "admin-users";
        readonly titleKey: "webViewPortal.admin.users";
        readonly path: "/admin/users";
        readonly domain: "admin";
        readonly fallbackLabel: "用户管理";
    }, {
        readonly key: "admin-member-users";
        readonly titleKey: "webViewPortal.admin.memberUsers";
        readonly path: "/admin/users";
        readonly domain: "admin";
        readonly fallbackLabel: "会员管理";
    }, {
        readonly key: "admin-orders";
        readonly titleKey: "webViewPortal.admin.orders";
        readonly path: "/admin/orders";
        readonly domain: "admin";
        readonly fallbackLabel: "订单管理";
    }, {
        readonly key: "admin-refund";
        readonly titleKey: "webViewPortal.admin.refund";
        readonly path: "/admin/refund";
        readonly domain: "admin";
        readonly fallbackLabel: "退款管理";
    }, {
        readonly key: "admin-withdrawal";
        readonly titleKey: "webViewPortal.admin.withdrawal";
        readonly path: "/admin/shop/withdrawals";
        readonly domain: "admin";
        readonly fallbackLabel: "提现管理";
    }, {
        readonly key: "admin-articles";
        readonly titleKey: "webViewPortal.admin.articles";
        readonly path: "/admin/articles";
        readonly domain: "admin";
        readonly fallbackLabel: "文章审核";
    }, {
        readonly key: "admin-edu-course";
        readonly titleKey: "webViewPortal.admin.eduCourse";
        readonly path: "/admin/edu/course";
        readonly domain: "admin";
        readonly fallbackLabel: "课程审核";
    }, {
        readonly key: "admin-edu-exam";
        readonly titleKey: "webViewPortal.admin.eduExam";
        readonly path: "/admin/edu/exam";
        readonly domain: "admin";
        readonly fallbackLabel: "试卷审核";
    }, {
        readonly key: "admin-live";
        readonly titleKey: "webViewPortal.admin.live";
        readonly path: "/admin/live";
        readonly domain: "admin";
        readonly fallbackLabel: "直播管理";
    }, {
        readonly key: "admin-point";
        readonly titleKey: "webViewPortal.admin.point";
        readonly path: "/admin/point";
        readonly domain: "admin";
        readonly fallbackLabel: "积分管理";
    }, {
        readonly key: "admin-news";
        readonly titleKey: "webViewPortal.admin.news";
        readonly path: "/admin/news";
        readonly domain: "admin";
        readonly fallbackLabel: "资讯管理";
    }, {
        readonly key: "admin-agents";
        readonly titleKey: "webViewPortal.admin.agents";
        readonly path: "/admin/agents";
        readonly domain: "admin";
        readonly fallbackLabel: "智能体管理";
    }, {
        readonly key: "admin-feedbacks";
        readonly titleKey: "webViewPortal.admin.feedbacks";
        readonly path: "/admin/feedbacks";
        readonly domain: "admin";
        readonly fallbackLabel: "用户反馈";
    }, {
        readonly key: "admin-ticket";
        readonly titleKey: "webViewPortal.admin.ticket";
        readonly path: "/admin/ticket";
        readonly domain: "admin";
        readonly fallbackLabel: "工单管理";
    }, {
        readonly key: "admin-configs";
        readonly titleKey: "webViewPortal.admin.configs";
        readonly path: "/admin/configs";
        readonly domain: "admin";
        readonly fallbackLabel: "系统配置";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.docs";
    readonly fallbackLabel: "文档与帮助";
    readonly entries: readonly [{
        readonly key: "docs-home";
        readonly titleKey: "webViewPortal.docs.home";
        readonly path: "/docs";
        readonly domain: "docs";
        readonly fallbackLabel: "文档中心";
    }, {
        readonly key: "docs-quickstart";
        readonly titleKey: "webViewPortal.docs.quickstart";
        readonly path: "/docs/quickstart";
        readonly domain: "docs";
        readonly fallbackLabel: "快速上手";
    }, {
        readonly key: "docs-getting-started";
        readonly titleKey: "webViewPortal.docs.gettingStarted";
        readonly path: "/docs/manual/getting-started";
        readonly domain: "docs";
        readonly fallbackLabel: "新手指南";
    }, {
        readonly key: "docs-faq";
        readonly titleKey: "webViewPortal.docs.faq";
        readonly path: "/docs/manual/faq";
        readonly domain: "docs";
        readonly fallbackLabel: "常见问题";
    }, {
        readonly key: "help-home";
        readonly titleKey: "webViewPortal.docs.help";
        readonly path: "/help";
        readonly domain: "docs";
        readonly fallbackLabel: "帮助中心";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.workflows";
    readonly fallbackLabel: "工作流与自动化";
    readonly entries: readonly [{
        readonly key: "workflows-home";
        readonly titleKey: "webViewPortal.workflows.home";
        readonly path: "/workflows";
        readonly domain: "workflows";
        readonly fallbackLabel: "工作流";
    }, {
        readonly key: "automations-home";
        readonly titleKey: "webViewPortal.workflows.automations";
        readonly path: "/automations";
        readonly domain: "workflows";
        readonly fallbackLabel: "自动化任务";
    }, {
        readonly key: "orchestration-home";
        readonly titleKey: "webViewPortal.workflows.orchestration";
        readonly path: "/orchestration";
        readonly domain: "workflows";
        readonly fallbackLabel: "编排中心";
    }, {
        readonly key: "schedule-home";
        readonly titleKey: "webViewPortal.workflows.schedule";
        readonly path: "/schedule";
        readonly domain: "workflows";
        readonly fallbackLabel: "定时任务";
    }, {
        readonly key: "cloud-runs-home";
        readonly titleKey: "webViewPortal.cloudRuns";
        readonly path: "/cloud-run";
        readonly domain: "cloud-agent";
        readonly fallbackLabel: "云托管运行记录";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.analytics";
    readonly fallbackLabel: "数据看板";
    readonly entries: readonly [{
        readonly key: "analytics-dashboard";
        readonly titleKey: "webViewPortal.analytics.dashboard";
        readonly path: "/dashboard";
        readonly domain: "analytics";
        readonly fallbackLabel: "数据看板";
    }, {
        readonly key: "analytics-bi";
        readonly titleKey: "webViewPortal.analytics.bi";
        readonly path: "/bi-dashboard";
        readonly domain: "analytics";
        readonly fallbackLabel: "BI 看板";
    }, {
        readonly key: "analytics-cost";
        readonly titleKey: "webViewPortal.analytics.cost";
        readonly path: "/cost-dashboard";
        readonly domain: "analytics";
        readonly fallbackLabel: "成本看板";
    }];
}, {
    readonly titleKey: "webViewPortal.sections.openPlatform";
    readonly fallbackLabel: "开放平台";
    readonly entries: readonly [{
        readonly key: "open-mcp-store";
        readonly titleKey: "webViewPortal.openPlatform.mcpStore";
        readonly path: "/mcp-store";
        readonly domain: "open-platform";
        readonly fallbackLabel: "MCP 市场";
    }, {
        readonly key: "open-mcp-projects";
        readonly titleKey: "webViewPortal.openPlatform.mcpProjects";
        readonly path: "/mcp-projects";
        readonly domain: "open-platform";
        readonly fallbackLabel: "MCP 项目";
    }, {
        readonly key: "open-connectors";
        readonly titleKey: "webViewPortal.openPlatform.connectors";
        readonly path: "/connectors";
        readonly domain: "open-platform";
        readonly fallbackLabel: "连接器生态";
    }, {
        readonly key: "open-registry";
        readonly titleKey: "webViewPortal.openPlatform.registry";
        readonly path: "/registry";
        readonly domain: "open-platform";
        readonly fallbackLabel: "能力注册表";
    }, {
        readonly key: "open-api-test";
        readonly titleKey: "webViewPortal.openPlatform.apiTest";
        readonly path: "/api-test";
        readonly domain: "open-platform";
        readonly fallbackLabel: "API 调试";
    }, {
        readonly key: "open-capability-market";
        readonly titleKey: "webViewPortal.openPlatform.capabilityMarket";
        readonly path: "/capability-market";
        readonly domain: "open-platform";
        readonly fallbackLabel: "能力市场";
    }, {
        readonly key: "agentCreate";
        readonly titleKey: "webViewPortal.agentCreate";
        readonly path: "/agents/create";
        readonly domain: "agents";
        readonly fallbackLabel: "创建智能体";
    }];
}];
/**
 * 拼接门户条目的完整 URL。
 *
 * 2026-12-09:条目 path 历史上混用两种写法（`/company` 与 `plugins`），而本函数原先直接
 * `${webBase}${entry.path}`，后者会拼成 `https://aizhs.topplugins` 这种坏地址，三端
 * 插件市场/记忆管理/规则等 11 个入口点进去就是错页。这里统一归一：底座去掉尾部斜杠，
 * path 缺前导斜杠时补上；已有前导斜杠的原样保留（不重复加）。
 */
export declare function buildWebPortalUrl(webBase: string, entry: WebPortalEntry): string;
/**
 * 记忆详情页 URL(web `/memory/[id]`)—— 路径形状住在门户同源里,端内不许各拼一份。
 *
 * 为什么移动端要承它而不是自己再画一张屏:那张页带**编辑 + 保存**,而移动端原生记忆列表
 * 只有新建与删除(packages/app/src/features/memory/MemoryScreen.tsx 现读无 update 通道),
 * 补原生等于把 web 的一张页在两端各写一遍(§3 共享层优先 + §4 跨端同形)。
 */
export declare function buildMemoryDetailUrl(webBase: string, id: string): string;
/**
 * 把门户 URL 压成 SSO `redirectUri` 的合规形态(2026-10-13 真机实测立因,别删注释里的因)
 *
 * 真机取证(Redmi flame / Android 16 / 已登录态):App 内点开「AI 对话 / 工具」,
 * WebView 里 web 端仍弹登录框 ⇒ App→Web 会话打通是断的。根因:服务端对**绝对 URL**
 * 走 env 白名单 SSO_ALLOWED_ORIGINS,生产未配置 ⇒ 400 ⇒ 降级直开 ⇒ WebView 内没有
 * httpOnly 的 auth_token cookie。服务端**内置允许**的形态里本就有「站内相对路径」,
 * 比 origin 白名单更严格且不依赖 env ⇒ 同域一律压成相对路径是正解。
 */
export declare function toWebSsoRedirectUri(webBase: string, url: string): string;
/**
 * 构建 App→Web 免登录 URL:web 端 /sso/mobile-auth 消费页用一次性 code 换
 * httpOnly auth_token cookie 后跳往目标页。与 RN WebViewScreen 现网跑通的链路同形。
 */
export declare function buildWebSsoMobileAuthUrl(webBase: string, targetUrl: string, ssoCode: string): string;
//# sourceMappingURL=web-portal.d.ts.map