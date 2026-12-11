// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export const vueToNextRedirects = [
  // 2026-11-23 商店合规:vivo 后台登记的隐私政策地址 `https://aizhs.top/privacy` 实测 404,
  // 小米/OPPO/荣耀侧也普遍接受 /privacy、/terms 这类惯例短链 ⇒ 统一 308 到真正带正文的协议页。
  // 目的地 = 协议页(内容由 /api/agreements/current 拉取,正文已入库 v2026.11.1)。
  { source: '/privacy', destination: '/agreement/privacy-policy', permanent: true },
  { source: '/privacy-policy', destination: '/agreement/privacy-policy', permanent: true },
  { source: '/terms', destination: '/agreement/user-agreement', permanent: true },
  { source: '/user-agreement', destination: '/agreement/user-agreement', permanent: true },
  // 2026-12-03:社区页「充值返现活动」卡片指向 /recharge,而真页在 /wallet/recharge
  // (app/(main)/wallet/recharge/page.tsx),点进去 404。活动是运营可改的数据,
  // 短链归一到真页;用 307 不用 308 —— 活动换落地页时别被浏览器永久缓存钉死。
  { source: '/recharge', destination: '/wallet/recharge', permanent: false },
  // 2026-11-27 超级 App 入口收口:/start 已是真页(app/(main)/start),不再走重定向。
  { source: '/admin/user-management', destination: '/admin/users', permanent: true },
  { source: '/admin/refund-audit', destination: '/admin/refund', permanent: true },
  { source: '/admin/course-management', destination: '/admin/edu/course', permanent: true },
  { source: '/admin/agent-management', destination: '/admin/agents', permanent: true },
  // 2026-12-08:旧 Bot 控制台 8 页无导航入口、能力已由平台自有页面覆盖,
  // 页面下线并保留旧书签 308 到对应真页,不再维护第二套同质化管理界面。
  { source: '/admin/clawdbot', destination: '/admin/agents', permanent: true },
  { source: '/admin/clawdbot/bots', destination: '/admin/agents', permanent: true },
  { source: '/admin/clawdbot/sessions', destination: '/admin/agent-task', permanent: true },
  { source: '/admin/clawdbot/messages', destination: '/admin/message-overview', permanent: true },
  { source: '/admin/clawdbot/permissions', destination: '/admin/permissions', permanent: true },
  { source: '/admin/clawdbot/tools', destination: '/admin/tool/gen', permanent: true },
  { source: '/admin/clawdbot/health', destination: '/admin/backend-health', permanent: true },
  {
    source: '/admin/clawdbot/analytics',
    destination: '/admin/behavior-analytics',
    permanent: true,
  },
  { source: '/admin/payment-management', destination: '/admin/orders', permanent: true },
  { source: '/admin/feedback-management', destination: '/admin/feedbacks', permanent: true },
  { source: '/admin/faq-management', destination: '/admin/help', permanent: true },
  // 2026-12-08:后台财务 AI 只是用户页的兼容转发,不再保留第二份渲染入口。
  { source: '/admin/finance-ai', destination: '/finance-ai', permanent: true },
  { source: '/admin/fund-management', destination: '/admin/user-margin', permanent: true },
  { source: '/admin/errors', destination: '/admin/error-dashboard', permanent: true },
  // 目的地必须是有 page.tsx 的route:`/admin/monitor` 这一级只有 alerts/dashboard/funnel/wallboard
  // 四个子目录,没有页 ⇒ 旧链接 308 到一个 404。
  {
    source: '/admin/monitoring-dashboard',
    destination: '/admin/monitor/dashboard',
    permanent: true,
  },
  { source: '/admin/product-management', destination: '/admin/shop/products', permanent: true },
  { source: '/admin/activity-management', destination: '/admin/events', permanent: true },
  { source: '/agent-examine-management', destination: '/admin/agents/examine', permanent: true },
  { source: '/admin/home', destination: '/admin', permanent: true },
  { source: '/admin/notification', destination: '/admin/announcements', permanent: true },
  { source: '/admin/member/list', destination: '/admin/users', permanent: true },
  { source: '/admin/member/level', destination: '/admin/members/levels', permanent: true },
  { source: '/admin/member/post', destination: '/admin/post', permanent: true },
  { source: '/admin/member/tag', destination: '/admin/tags', permanent: true },
  { source: '/admin/org/user', destination: '/admin/users', permanent: true },
  { source: '/admin/org/department', destination: '/admin/auth-dept', permanent: true },
  { source: '/admin/learn/lesson', destination: '/admin/edu/learn', permanent: true },
  { source: '/admin/learn/signup', destination: '/admin/learn/signups', permanent: true },
  // 2026-12-11:课程分类/章节两套页面同调 /api/admin/learn/*,旧 /edu/course 一套只做兼容归并,
  // 统一落到 /admin/learn 下唯一实现;课程回收站是独立能力,保留并在课程管理页内提供入口。
  {
    source: '/admin/edu/course/categories',
    destination: '/admin/learn/categories',
    permanent: true,
  },
  { source: '/admin/edu/course/chapters', destination: '/admin/learn/chapters', permanent: true },
  // 2026-12-11 旧课程/证书入口直接落到真页,不再经过 /edu/courses、/certificate 两道跳转壳。
  { source: '/edu/learn', destination: '/learn', permanent: true },
  { source: '/edu/courses', destination: '/learn', permanent: true },
  { source: '/edu/certificates', destination: '/certificate/verify', permanent: true },
  { source: '/admin/exam/list', destination: '/admin/edu/exam', permanent: true },
  { source: '/admin/exam/question', destination: '/admin/edu/exam/questions', permanent: true },
  // 2026-12-06:后台旧前缀与教育/系统规范页一对一直达,去掉“旧地址→旧页→规范页”的二段跳。
  { source: '/admin/operlog', destination: '/admin/system/operation-logs', permanent: true },
  { source: '/admin/login-logs', destination: '/admin/system/login-logs', permanent: true },
  { source: '/admin/learn', destination: '/admin/edu/learn', permanent: true },
  { source: '/admin/certificate', destination: '/admin/edu/certificate', permanent: true },
  {
    source: '/admin/certificate/templates',
    destination: '/admin/edu/certificate/templates',
    permanent: true,
  },
  { source: '/admin/exam', destination: '/admin/edu/exam', permanent: true },
  { source: '/admin/exam/questions', destination: '/admin/edu/exam/questions', permanent: true },
  { source: '/admin/exam/records', destination: '/admin/edu/exam/records', permanent: true },
  { source: '/admin/exam/categories', destination: '/admin/edu/exam/categories', permanent: true },
  { source: '/admin/oauth-apps', destination: '/admin/oauth/apps', permanent: true },
  { source: '/admin/invoices', destination: '/admin/invoices/titles', permanent: true },
  { source: '/admin/edu/answer', destination: '/admin/edu/answer/online', permanent: true },
  { source: '/admin/live/channel', destination: '/admin/live', permanent: true },
  { source: '/admin/live/lecturer', destination: '/admin/live/lecturers', permanent: true },
  { source: '/admin/live/category', destination: '/admin/live/categories', permanent: true },
  { source: '/admin/ask/question', destination: '/admin/asks', permanent: true },
  { source: '/admin/circle/list', destination: '/admin/circles', permanent: true },
  { source: '/admin/comment/list', destination: '/admin/comment-logs', permanent: true },
  { source: '/admin/comment/sensitive', destination: '/admin/sensitive-word', permanent: true },
  // 2026-12-06:敏感词只保留一套实现。复数页缺搜索/分页且分类显示英文枚举,已并入单数页;
  // 旧地址永久归一,避免后台两个入口各维护一份增删改查。
  { source: '/admin/sensitive-words', destination: '/admin/sensitive-word', permanent: true },
  { source: '/admin/news/content', destination: '/admin/news', permanent: true },
  { source: '/admin/resource/list', destination: '/admin/resources', permanent: true },
  { source: '/admin/resource/tag', destination: '/admin/resources/tags', permanent: true },
  // 2026-12-08 同功能双页收敛：资源标签/资源商品/智能体规则各有一套新实现，
  // 旧地址一律 308 到新页；旧页含“规则参数”跳转到不存在的 /admin/agent-rule-param，
  // 新页 /admin/agent-rules 自带「规则/参数」双页签，功能不丢。
  { source: '/admin/resource-tag', destination: '/admin/resources/tags', permanent: true },
  { source: '/admin/resource-product', destination: '/admin/resources/products', permanent: true },
  { source: '/admin/agent-rule', destination: '/admin/agent-rules', permanent: true },
  { source: '/admin/agent-rule-param', destination: '/admin/agent-rules', permanent: true },
  { source: '/admin/point/list', destination: '/admin/point', permanent: true },
  { source: '/admin/point/record', destination: '/admin/point/records', permanent: true },
  {
    source: '/admin/certificate/template',
    destination: '/admin/edu/certificate/templates',
    permanent: true,
  },
  { source: '/admin/message/announcement', destination: '/admin/announcements', permanent: true },
  { source: '/admin/auth/role', destination: '/admin/auth-role', permanent: true },
  { source: '/admin/setting/carousel', destination: '/admin/carousel', permanent: true },
  { source: '/admin/setting/agreement', destination: '/admin/agreements', permanent: true },
  { source: '/admin/sms/template', destination: '/admin/sms', permanent: true },
  // 2026-12-11:消息模板页调 /api/admin/message-templates(仓库无此路由)且无导航入口,
  // 后台唯一在用的模板维护入口是 /admin/sms(真实 auth-sms-temp 接口);旧书签 308 到可用页。
  { source: '/admin/message-templates', destination: '/admin/sms', permanent: true },
  // 2026-12-11:支付订单页 GET /api/admin/shop/payments 在仓库无实现(实测 404),
  // 发货动作已并回 /admin/orders;旧书签 308 到唯一订单管理页。
  { source: '/admin/shop/payments', destination: '/admin/orders', permanent: true },
  // 2026-12-11:仪表板统计只覆盖 3 张图,BI 仪表板数据面更全;旧地址 308,只留一套数据概览。
  { source: '/admin/dashboard-stat', destination: '/admin/bi-dashboard', permanent: true },
  // 2026-12-11:工单回复页只是脱离工单上下文的只读回复表,不带 ticketId 时永远空态;
  // /admin/ticket 已内置回复表单与状态流转,旧地址 308 回工单管理。
  { source: '/admin/ticket-reply', destination: '/admin/ticket', permanent: true },
  // 2026-12-11:用户中心与用户管理同调 /api/admin/users,但只剩基础增删改,
  // 且“修改身份/分配用户”两个动作调用的 /identity、/assign 后端并不存在;
  // 统一收敛到功能完整的 /admin/users,旧地址 308。
  { source: '/admin/user-center', destination: '/admin/users', permanent: true },
  { source: '/edu/learn/detail/:courseId', destination: '/edu/courses/:courseId', permanent: true },
  { source: '/edu/learn/certificate', destination: '/certificate/verify', permanent: true },
  { source: '/edu/member', destination: '/student', permanent: true },
  { source: '/ai-world/detail/:id', destination: '/ai-world/:id', permanent: true },
  // /ai-news 页面已恢复开发(大模型排行榜 + AI 资讯聚合),不再重定向到 /ai-world
  { source: '/mcp-use-project', destination: '/mcp-projects', permanent: true },
  { source: '/models-management', destination: '/models', permanent: true },
  // 2026-12-06:云托管 Agent 只保留一套 CloudRunsView。规范页 /cloud-run(有独立 metadata),
  // /cloud-agent 旧地址永久归一,避免同一份 /api/cloud-runs 两个入口各占一条 URL。
  { source: '/cloud-agent', destination: '/cloud-run', permanent: true },
  { source: '/chat-history', destination: '/chat/history', permanent: true },
  { source: '/about/contact-us', destination: '/about', permanent: true },
  { source: '/about/news-center', destination: '/news', permanent: true },
  { source: '/courses', destination: '/learn', permanent: true },
  { source: '/courses/:id', destination: '/edu/courses/:id', permanent: true },
  { source: '/ask', destination: '/asks', permanent: true },
  { source: '/ask/:id', destination: '/asks/:id', permanent: true },
  { source: '/ask/edit', destination: '/asks/edit', permanent: true },
  { source: '/ask/edit/:id', destination: '/asks/edit/:id', permanent: true },
  { source: '/circle', destination: '/circles', permanent: true },
  { source: '/circle/:id', destination: '/circles/:id', permanent: true },
  { source: '/circle/post', destination: '/circles/post', permanent: true },
  { source: '/article', destination: '/articles', permanent: true },
  { source: '/article/:id', destination: '/articles/:id', permanent: true },
  { source: '/article/edit', destination: '/articles/edit', permanent: true },
  { source: '/article/hot', destination: '/articles/hot', permanent: true },
  { source: '/topic', destination: '/topics', permanent: true },
  { source: '/announcement', destination: '/announcements', permanent: true },
  { source: '/announcement/:id', destination: '/announcements/:id', permanent: true },
  // /login 不许再加回本表:它是 apps/web/app/login/ 的软路由(打开全局登录弹窗 + 回前一页,
  // 并承担 ?method=qr&embed=true 的 RN WebView 嵌二维码)。2026-08-25 接线时这条 D 盘老口径
  // 把该路由整页顶成 /sso/login 授权页(实测生产 /login → 308),普通用户被引导进"为 web 授权"
  // 的话术里;锁判据见 apps/web/tests/auth-login-route-redirect.test.ts。
  { source: '/register', destination: '/sso/register', permanent: true },
  // 2026-07-20 首页路由合并:`/` 是营销落地页(原 /landing 与 /home 工作台版合并)。
  // 外部老链接 /home /landing 走 301 永久重定向,避免 SEO 流量流失 + 404。
  { source: '/home', destination: '/', permanent: true },
  { source: '/landing', destination: '/', permanent: true },
  // 2026-12-07 无用功能清理:PDF 转换后端一直未实现,页面长期只显示「功能开发中」。
  // 入口已从 PDF 工具集移除,旧链接回工具首页,不再给用户一个点进去必然失望的死按钮。
  { source: '/tools/pdf/convert', destination: '/tools/pdf', permanent: true },
  // 2026-12-07 重复功能合并(模型域 → 开发者域,后者是真接口实现):
  // /models/keys 是写死的演示 Key(sk-ihui-prod-… 全部伪造,复制出去也调不通);
  // /models/api-docs 的示例还是 api.aizhs.top + gpt-4o 的旧口径,与现行 aizhs.top/v1 不符。
  // 两页都已被真实页取代 —— 前者对应 /developer/relay/keys(真建键/吊销/测连),
  // 后者对应 /developer/api-docs(与实际网关同步)。
  { source: '/models/keys', destination: '/developer/relay/keys', permanent: true },
  { source: '/models/api-docs', destination: '/developer/api-docs', permanent: true },
  // 2026-12-07 模型域假数据页下线:这 10 页都不发任何请求,数字与名单全是页面里写死的
  // (总览页的 ¥128.50 余额、1,284 次调用、users 页的 alice@example.com + Math.random() 余额)。
  // 假数据冒充用户自己的后台,比缺功能更坏 —— 页面统一 308 到同语义的真实现,不留 404。
  { source: '/models/overview', destination: '/models/usage', permanent: true },
  { source: '/models/logs', destination: '/developer/logs', permanent: true },
  { source: '/models/chats', destination: '/chat/history', permanent: true },
  { source: '/models/billing', destination: '/developer/billing', permanent: true },
  { source: '/models/users', destination: '/developer/relay', permanent: true },
  { source: '/models/groups', destination: '/developer/relay', permanent: true },
  // 兑换/返利两页的落点 2026-12-07 二次校正:兑换的真面是积分商城(/points/mall,
  // 后端 /points/mall/redeem 有库存/限购/订单与事务测试),返利的真面是 /invitations
  // (InvitationsScreen + 真实 useQuery);先前指去 /wallet/recharge、/wallet 是落点选低了。
  { source: '/models/redeem', destination: '/points/mall', permanent: true },
  { source: '/models/referral', destination: '/invitations', permanent: true },
  { source: '/models/skills', destination: '/skills/market', permanent: true },
  // 2026-12-08:纯跳转页不再各留一份 page.tsx 在服务端空跑一次 redirect。
  // 这些旧地址仍然可达,统一由 308 配置承接;只保留带参数插值的两条动态壳。
  // 2026-12-08 修正错误合并目标:处置清单原把 /models/usage 并到 /developer/usage,
  // 但后者在构建清单里从未存在(线上 404)。用量真页仍是 /models/usage,
  // 这里把旧目标反向接回真页,避免用户按清单跳转时直接撞死链。
  { source: '/developer/usage', destination: '/models/usage', permanent: true },
  { source: '/certificate', destination: '/certificate/verify', permanent: true },
  { source: '/developer/keys', destination: '/developer/relay/keys', permanent: true },
  { source: '/download', destination: '/download/desktop', permanent: true },
  { source: '/edu', destination: '/edu/dashboard', permanent: true },
  { source: '/edu-ai', destination: '/edu-ai/certification', permanent: true },
  // 2026-12-10:/hr 与 /domains 都只是分组前缀,没有 index 页;直接打开会 404。
  // 精确根路径回真实落点,子路由 /domains/edu、/domains/hr 等不受影响。
  { source: '/hr', destination: '/domains/hr', permanent: true },
  { source: '/domains', destination: '/company', permanent: true },
  { source: '/member', destination: '/member/dashboard', permanent: true },
  // 2026-12-10 会员订阅重复页收敛:旧 /member/subscription 接错社交流水接口,
  // 真实订阅(套餐/续费/自动续费/合同)统一到 /user/subscription,旧书签 308 归一。
  { source: '/member/subscription', destination: '/user/subscription', permanent: true },
  // 2026-12-10 学习地图与我的评论去重:
  // /learn/map 是 /learn/maps 的旧别名页,无导航入口,统一到功能更全的 /edu-ai/map;
  // /student/my-comments 与 /comments 同用 GET /api/comments/mine,统一到 /comments。
  { source: '/learn/map', destination: '/edu-ai/map', permanent: true },
  { source: '/student/my-comments', destination: '/comments', permanent: true },
  // 2026-12-11 个人中心同主题页收敛:旧 /user 个人页与 /student 学员中心同接口同能力,
  // 学员中心版本带中文状态、分页、删除二次确认,统一保留后者;旧书签 308 归一。
  { source: '/user/articles', destination: '/student/my-articles', permanent: true },
  { source: '/user/ask', destination: '/student/my-asks', permanent: true },
  { source: '/user/circle', destination: '/student/my-circles', permanent: true },
  { source: '/user/resource', destination: '/student/my-resources', permanent: true },
  // 2026-12-11 个人中心重复实现继续收敛:
  // 学习记录(最多 100 条、无分页)并入学员中心「我的课程」(同 lessonSignUps,带封面/分页/状态);
  // 考试记录(无总分/无详情)并入会员中心「考试记录」(同 getMyRecords,带分页与成绩详情)。
  { source: '/user/learn-record', destination: '/student/my-lessons', permanent: true },
  { source: '/user/exam', destination: '/member/exam/record', permanent: true },
  // 会员中心四个 404 墓碑改为 308 到全站真页,旧书签不再撞死链。
  { source: '/member/favorites', destination: '/favorites', permanent: true },
  { source: '/member/feedback', destination: '/feedback', permanent: true },
  { source: '/member/help', destination: '/help', permanent: true },
  { source: '/member/settings', destination: '/settings', permanent: true },
  // 2026-12-11 教育报表收敛:学习进度与课程学习报表同接口同数据,排行榜无任何后端接口。
  // 前者归一到真实课程报表,后者归一到真实学员报表。
  {
    source: '/admin/edu/learn/progress',
    destination: '/admin/edu/reports/lessonstudy',
    permanent: true,
  },
  {
    source: '/admin/edu/learn/ranking',
    destination: '/admin/edu/reports/memberstudy',
    permanent: true,
  },
  { source: '/messages', destination: '/messages/notice', permanent: true },
  { source: '/share', destination: '/', permanent: true },
  { source: '/skills', destination: '/skills/market', permanent: true },
  // 2026-12-09 技能市场双根页收敛：/skills-market 是旧薄壳根页（仅一层列表承载），
  // /skills/market 是带评分、发布、订阅通知的完整市场页。旧根 308 归一到完整页，
  // 只匹配精确根路径，/skills-market/earnings、/purchases、/[id] 子路由不受影响。
  { source: '/skills-market', destination: '/skills/market', permanent: true },
  { source: '/user', destination: '/user/profile', permanent: true },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
