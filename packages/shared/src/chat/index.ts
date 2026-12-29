// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 对话渲染模型 barrel(W6 立;web / extension / mobile-rn 共用纯函数出口)
export * from './render-model'
// 会话导出(标题清洗 / 消息投影 / Markdown 与 manifest 组装;web 与 api 共用)
export * from './conversation-export'
// 任务进度状态条派生层(跨端单一真相源:纯函数,无平台依赖)
export * from './task-status'
// 逐轮轨迹(每轮模型/耗时/token/工具数;Web 侧栏与 RN 轨迹面板共用同一份纯函数)
export * from './turn-trace'
// 工具码名 → i18n 键展示映射(界面禁止直显英文工具码名)
export * from './tool-display'
export * from './tool-activity'
// D83 MCP 工具活动的 server × tool × 是否带上下文 三层措辞层(回落链唯一实现,链尾交回 tool-activity)
export * from './mcp-tool-activity'
// D81 类目聚合双时态(文件/图片/搜索/思考/自定义)——与 tool-activity 共用 taskStatus 双时态词表,不另建
export * from './tool-category'
// 流式失败的跨端标记规则(error 词汇单一真相:标记 / 尾位定位 / 失败轮判定 / 重发目标)
export * from './stream-error'
// G-102(2026-10-18 接线):内容失败与传输失败分档 —— 三态判据 + flight 追踪 +
// 恢复决策 + 编排面便捷判定(shouldSkipResumeLadder)。此前它连本 index 都没导出,
// 端侧拿不到 ⇒ "判据全绿、消费者为 0"的那一型;挂载落齐由
// apps/web 侧 use-agent-stream.ts 的 tryReconnect 与 wiring 测试双向钉住。
export * from './stream-fault-tier'
// 工作区权限档展示(D111:档位行取词,web/extension/miniapp-taro/mobile-rn 共用)
export * from './permission-tier'
// D79 等待态文案池(分象限×分阶段轮换,seed 取模确定性,跨端共用)
export * from './waiting-pool'
// D55 步骤决策词汇表(19 个后端字面量的唯一映射,跨端共用;认不出不编造)
export * from './step-decision'
// D36 会话内输入历史栈(纯逻辑:push/去重/50 上限/游标导航;平台无关,web 接线在 use-prompt-history)
export * from './prompt-history'
// G-815941 IME 合成期 Enter 不得提交:三条腿(本地标志 ∪ 事件标志 ∪ 收尾闩锁)取或 + 空内容不提交;
//纯函数 + 闩锁 reducer,任何有物理键盘的端共用同一出口
export * from './enter-submit'
// D105 PR 检查状态与动作卡(六态 + 聚合三态/空态的唯一判定层;不取数,数据面复用既有 PR 通道)
export * from './pr-checks'
// D103 流内多智能体批量动作卡的动作矩阵(六动作 × 三态;相位与实例状态两个正交维度各只有一个定义处)
export * from './agent-actions'
// D99 消息串内富文本动作锚点(标签白名单 + 跨端唯一解析器;非白名单一律按文本,严禁打开裸 HTML)
export * from './rich-anchors'
// D72 Worktree 生命周期八态(创建中/已创建/初始化失败/超时/已清理/恢复中/已恢复/无法恢复;与 §12d
// 收编三阶段 cherry-pick→remove→prune 状态一致,含单写者守卫;不为卡片取数,onAction 注入)
export * from './worktree-lifecycle'
// D96 对话内写作块三动作(accept/acceptAll/revert)+ 失败态;撤销可逆,复用 artifact-canvas 版本栈
export * from './writing-block'
// D82 就地润色与失败保稿四相位(成功替换草稿 / 失败草稿字节级不变 / 二次可重试;不新建提示词栈)
export * from './prompt-polish'
// D129 用户气泡里"拍平附件"的 video 形态摘取:只认整行的确切形态 + URL 协议白名单;
// 判不出/不安全的一律**原样留在正文**(可见),绝不静默丢弃。与发送侧 doSend 的四种拍平形态同形,
// 由 apps/web 的 d129 用例钉住(那边改形态这边必须同改,否则用户又会看见源码)。
export * from './user-message-parts'
// D71 十态 turn 状态词汇表(排队中/准备中/思考中/使用工具/等待确认/后台执行中/正在停止/已完成/失败/已停止;
// 等待确认 waitsUser 与后台执行中 offTurn 十态各唯一,不得退化成思考中/运行中的别名)
export * from './turn-status'
// D71 errorCode → 中文标题 + 建议动作 映射表(104 条,分类复用 D92 ViewFailureKind 不另立第二套;
// 未收录返回 null,零「未知错误」兜底;覆盖率由 scripts/check-error-code-coverage.mjs 守)
export * from './error-catalog'
// D94 失败诊断脱敏交接包四段式(诊断方法/已尝试步骤/已脱敏证据/产品界面;脱敏走 shared/utils/redact.ts,
// 本地确定性规则优先,外部服务 down 仅作辅助信号;无网络时降级不阻断)
export * from './handoff-package'
// D75 侧边任务生命周期四态(running/completed/expired/cleaned,仅 cleaned 为终态)+ 临时性显式声明
// + 过期批量清理 + 并行运行位置 + 文件变更计数 + 关闭前确认判据;不触碰 /side 队列语义(W27 预备消息优先)
export * from './side-task-lifecycle'
// D100 计费自助状态机(开关四态/保存/确认门 —— 凡自动扣款必先说明性确认,跳过确认不得触发 enable/
// 逐字段校验 minimumDifference 等/价格三态/首充失败恢复两形状;不取数,onAction 注入)
export * from './auto-topup'
// D102 对话移交工作树(四条分支名校验固定顺序:required→trailingSlash→defaultBranch→alreadyExists/
// existing 目标免 alreadyExists/运行中禁止复用 D71 isActiveTurnState 不另立第二套)
export * from './move-to-worktree'
// D66 编辑并重新发送 = 文件回退组合操作(十相位/四组失败态逐一落名/部分回退警示
// 「部分修改未被检查点完整记录,回退结果可能不完整」/编排失败即停报告步骤;回退走既有 checkpoint 通道,不新建)
export * from './edit-resend-rollback'
// budget 额度分档告警的跨端措辞装配(三条硬规则:载荷没给的不说 / 无 detail 不留悬空冒号 /
// 未知档位不静默)。规则收在此处而非逐端复写 —— web 曾无条件播报"明日 0 点重置"(resetAt 可选)
// 并把 85300 印成「8.5 万」(该单位在 en/ja/ko 不成立),复写两份漂移即由此来
export * from './budget-note'
// D62 语音字幕与讨论纪要(麦克风四类错误/录音↔播报互斥/静音≠隐藏字幕/双视图;复用 voice 栈不新建录音栈)
export * from './voice-subtitles'
// D91 四类文档批注锚点分型(PDF/PPTX/DOCX/XLSX 坐标按行为规格原文;四类共用单一状态机,禁止各写一套)
export * from './annotation-anchors'
// D67 额度归属分型与折扣倒计时(四型归属 + 三动作族 + 「不充值可用心智」机器判据:免费档可用时判定层剔除付费动作;
// 与 D71 error-catalog 两道闸协同,映射不到不硬塞)
export * from './quota-ownership'
// D43 / D36 / D35 这三个模块(voice-note、prompt-drafts、history-projection)在全仓任何 ref 上
// 都不存在,而 `export * from` 一个解析不到的路径会让 @ihui/shared 的根出口整体不可用 —— 28 个
// 走 `from '@ihui/shared'` 根 barrel 的 web 文件因此整片无法构建(部署环卡在 next build)。
// 模块落地后逐行去掉注释即可恢复出口。
// D43 会话内快捷笔记(录音 12 phase 状态机按行为规格 外部实现 recordingNote;转写复用既有 voice 栈,归档纯逻辑)
export * from './voice-note'
// D36 会话内输入草稿(截断上限/安全读取;分桶 key 由调用方决定,形态对齐 prompt-history)
export * from './prompt-drafts'
// D35 长会话分页投影(turn 分片纯函数:keyset cursor 往返一致 + 流追加后旧页稳定=增量回放语义)
// 2026-09-26 落地并接线(消费点:packages/api-client getConversationHistory +
// apps/web/src/hooks/use-chat-history-projection.ts);此前这行是注释态而服务端端点已入库,
// 即"数据面在、投影层无人实现"。上方"三个模块都不存在"的说明对 voice-note / prompt-drafts
// 也已失真(两者文件在 HEAD 面存在),但那两行的归属不在本票,此处只动 history-projection。
export * from './history-projection'
// D35 metadata 九类摘要投影(2026-10-31):消息列表只回摘要,展开时走懒取出口取全文。
// 九类清单与投影判据的唯一实现;服务端 routes/chat.ts 与 web 懒取判定共用。
export * from './message-metadata-summary'
// D65 Hook 失败可见性(定档 C:hook_engine 失败信息内存有/SSE 通道无/DLQ 消费出口无 ⇒ 本票仅契约先行
// 六态词汇表含 resultNotRecorded 终态缺省;attachment stderr/command 过 shared/utils/redact;渲染位待 D34 补事件)
export * from './hook-failures'
// D155 下行告警的规范化记录与收帧判据(唯一实现):StreamAlertRecord 等符号此前只能深路径
// import chat/stream-alerts,根 barrel 缺席等于跨端出口没有登记;小程序端按 `@ihui/shared` 取类型。
export * from './stream-alerts'
// D69 输入区文案族(压缩不可用三类原因因/果成对 + 排队许可纯函数 canReorder/canUndo/canInterject +
// deniedNotice 组合矩阵非法组合 null;只读不写不碰 W27;交互本体归 D38)
export * from './input-notices'
// D89 输入源与队列小项(智能快照三态+首用引导+三源分流 / 队列命令化+Undo 三态与 W27 只读纪律 /
// 记忆引用计数空态 + goal 成就耗时复用 formatDurationHuman)
export * from './input-sources'
// D77 对话流业务表单卡(email/calendarEvent 两类 schema 与 form_request 事件形状对齐 + 判定层校验
// + 动作成对硬约束 approve↔reject 拒绝路径零副作用;复用 ui-react 表单件,不取数 onAction 注入)
export * from './business-forms'
// D97 云端聊天互操作活动卡(五动作 × active/completed/following 三态 = 15 格矩阵穷尽;
// 数据面复用 /api/task-messages + W2 abort,CloudChatOpEntry 为 D50 投递层唯一对接载荷,零新增传输)
export * from './cloud-chat-ops'
// D59 模型负载与排队条(负载三级 + 排队五态 + waitBucket 四档边界 + 排位插值;
// 与 D71 turn-status 正交(turn 阶段/负载等待两维度);isInducementRisk 对齐 D67 口径;
// 数据面 model_queue 帧归 D34 批次,帧落地前渲染件恒 null 不用假数据占位)
export * from './model-load'
// D64⑤ 元素包历史落库契约(子代理帧族随轮次持久化 + metadata.elementPack 读回守卫);
// 写侧收窄与读侧守卫的唯一实现,api 网关/worker 与三端回放共用,判据见 element-pack-history.ts
export * from './element-pack-history'
// D153b / D154 per-user 广播的跨端消费层(会话元数据账本 + MCP 连接状态账本 + 状态行取词):
// 小程序端与 App(RN)端共用这一份实现,端内只留平台 adapter(取 token / WS 工厂 / 提示出口)。
// 判据只吃 @ihui/types 的判别联合,本层不声明任何事件名清单 —— 名单抄进端内就是第二份真相。
export * from './user-broadcast-store'
// 票 B02 最后一格(2026-10-26)非 web 端 chat 消息面 store:`message:created` / `message:patched`
// 帧 → 每会话消息面(幂等/四态/todo resync 全引用 @ihui/types 契约,本层零复算);
// 小程序端 `stores/chat-sync.ts` 与 RN 端下一个 hook 包装共用这一份,端内不写第二套判据。
export * from './chat-sync-store'
// 票 B02 / 票71 跨端 resync 编排内核(零平台依赖:fetch/merge/drop 由端内注入);
// web / taro / RN / extension 共用同一份失败分类 / 退避重试 / 在飞去重,端内不写第二套。
export * from './chat-sync-resync'
// 票 B02 / 票71 phase 2:store 驱动的 resync 泵(调度层唯一实现)。
// web 用 React effect 驱动(既有 hook),taro / RN / extension 三端改用本泵,
// 端内只注入 fetchSnapshot —— 调度语义(微任务合并/失败不自动重跑/停止即让路)四端同源。
export * from './chat-sync-resync-pump'
// 票 B02 / 票71 phase 2:gap-resync 的传输面(端点路径 + ApiResult 失败分型唯一真相)。
// 四端只交 request 实现,不再各抄一份路径字符串(抄四份必然漂移)。
export * from './chat-sync-snapshot'
// 票 B02 / 票71 投影面:共享消息面 → 页面消息行的差异判据(同 id 覆盖 / 终态粘性 /
// 回声不追加 / 零变化 null)。RN、小程序、扩展共用这一份,端内只留字段映射。
export * from './chat-sync-surface'
// 设备执行器 → 会话执行面折叠器(tool_call/tool_result → 工具卡/终端卡;CLI 与用例共用)
export * from './device-execution'
// D76 产物归属 turn 派生层(分型判据 + originating turn 序列 + 轮次序号 + 产物锚点→轮下标;
// 纯函数零平台依赖,web 渲染层 artifact-turn-badge 原样 re-export,残余票 2026-09-25 自端内提取)
export * from './artifact-turn'
// 回合答案完整性(兜底补唯一答案 / 按内容幂等 / 空响应不伪造 agent 气泡 + 非"完成"呈现态);
// 判定与追加的唯一实现,端上只调用 shouldAppendTurnFallback / applyTurnFallbackAnswer
export * from './turn-answer-integrity'
// D20 会话组织纯逻辑层(chat/conversation-org.ts)刻意不从本 barrel 导出:根 barrel 已由
// utils/conversation-org(单一正主)导出同名符号,此处再导出会触发 TS2308 二义,使
// @ihui/shared 整体 typecheck 红。文件本体保留 —— conversation-pin.ts 深路径依赖其
// sortPinnedFirst;消费方一律走 @ihui/shared/chat/conversation-pin(RN 即此用法),
// org 组织函数的跨端出口统一为 utils 版,严禁两份同名符号同时漏到根 barrel。

// 文件族「意图→工具集」策略**故意不进本 barrel**:它导出的 FILE_*_INTENT_TOOLS 与本 barrel
// 已有的 FILE_WRITE_TOOLS(task-status.ts 的文件变更识别白名单)是同词不同义的两个东西,
// `export *` 并置会产出 TS2308 歧义,而消费方按 `.has()` 用时是运行时崩溃。
// 消费方一律走子路径 @ihui/shared/chat/file-tool-intent。
// D64⑤ 元素包历史落库契约(子代理帧族随轮次持久化 + metadata.elementPack 读回守卫);
// 写侧收窄与读侧守卫的唯一实现,api 网关/worker 与三端回放共用,判据见 element-pack-history.ts
export * from './element-pack-history'
// G-274 对话投影水位协议(ACK 不构成可用基线 / 迟到重复静默丢弃 / 断档只重订阅不做本地补偿);
// 此前消费方只能深路径 import chat/projection-watermark,barrel 缺席等于跨端出口没有登记。
export * from './projection-watermark'
// 遵循统一工程规范):乐观上屏的每条消息带一个
// 稳定 inputId,服务端回执据此把 tentative 抬成 admitted;回执缺席恒为未确认,绝不冒充已收下。
// **服务端尚未产出该帧** —— 契约声明与接线前置见文件头注,不得读成已接线。
export * from './send-admission'
// 遵循统一工程规范):errorCode → 可执行下一步 + 能不能重试。
// 码表仍是 error-catalog.ts 那一份(§0.6 不建第二套),本层只补「动作」这一维。
// __test__ 只给单测用。本模块与 utils/smooth-delta-batcher 都有同名 __test__,
// 两条 export * 链在包根相撞(TS2308)。此处显式列举公共符号,把 __test__ 留在源文件里。
export {
  STREAM_ERRORS_NAMESPACE,
  STREAM_ERROR_ACTIONS,
  isStreamErrorAction,
  streamErrorActionLabelKey,
  isRetryableAction,
  resolveStreamErrorDisposition,
  isRetryableErrorCode,
  uncoveredErrorCodes,
} from './stream-error-disposition'
export type { StreamErrorAction, StreamErrorDisposition } from './stream-error-disposition'
// 流错误呈现层(纯函数拼装):errorCode → 标题/建议/动作按钮。上收自 web 独有层,
// 让 RN / 小程序错误卡也能出对应动作(换模型/查额度/联系管理员/重新登录),不再只有"重试"。
export {
  STREAM_ERRORS_NS,
  ERROR_CATALOG_NS,
  actionText,
  admissionPhaseText,
  buildStreamErrorLabelSet,
  buildStreamErrorView,
  presentStreamError,
  planStreamErrorToast,
  emitPlannedStreamErrorToast,
  assertLabelCoverage,
  __test__,
} from './stream-error-view'
export type {
  StreamErrorLabelSet,
  StreamErrorView,
  StreamErrorPresentation,
  StreamErrorToastPlan,
  PlannedToastSink,
} from './stream-error-view'
// 会话历史日期分桶(自然日/自然周(周一起)/自然月(1 号起)/更早 + 时间锚点回退链)的
// 唯一实现:web 侧栏与小程序历史页共用。此前两端各写一套,web 改好后小程序仍是滚动 7 天。
export * from './conversation-date-group'
// 流式无限画布纯逻辑(拆框/节点构建/引用复用):Web 与 RN 共用同一份判据,端内只写渲染层
export * from './flow-canvas-model'
// 持久会话回放：存储投影，不重放工具。游标、插话归属、回退边界与用量帧的唯一实现。
export * from './durable-session-replay'
// 流式工具参数：半截 JSON 先交出已闭合字段。空增量与非对象终帧的判据只在这一处。
export * from './tool-input-stream'
// 驱逐警告与恢复成对：只有警告不得渲染成完成，没有警告的恢复是未判定。
export * from './eviction-pair'
// 外部事件至少一次投递：同一 deliveryId 在途不重复处理，失败不记 ack。
export * from './delivery-ack'
// 输出风格只接纳已注册五档，未注册与空值都不回落默认档。
export * from './output-style'
// 冷启动分两半：列表没量到不显示成空，深链时刻没量到不恢复路径。
export * from './cold-start'
// 对话内提示留痕：去重/上限/编解码三端共用一份，存储适配器由各端注入。
export * from './notice-log'
// 流式跟底唯一判据源(RN / 小程序共用):回退即交还滚动权、触底即恢复、内容增长贴底。
// web 的完整滚动权账目另有一份(要处理 wheel/touch/keyboard 归因与布局撑高歧义),此处不复制它。
export * from './stream-follow'
// 跳顶/跳到最新的显隐判据(D3 阈值):三端共用一条数值与同一对严格不等,各端只折算自家滚动事件形状。
// 零平台 API 零文案 ⇒ 接它不需要新增词包条目(与 stream-follow 同族,标签由各端现有键承担)。
export * from './scroll-jump'
// 页面名与记录 ID 解析的三端单源(2026-12-05 自 web 下沉):web 侧栏、浏览器插件、
// 移动端 AI 总管说同一个页名;端内只负责取 pathname,解析规则不各写一份。
export * from './page-names'
// AI 回复风格指令编译器(2026-12-05 自 web 下沉):语言/语气/篇幅/格式/解释深度/
// 术语表/禁用词/额外要求 → 一段系统指令。此前只在 Web 发送链生效,同一账号换到
// 手机或小程序就失效;下沉后三端各调一次,词典与优先级说明只有这一份。
export * from './ai-style-directive'
// 流式中切换模型的纯判据(模型未变/无在途流不终止;本轮模型取最新非空档),
// 四端 model-switch 模块统一转出这里,平台终止动作仍留在各自端内。
export * from './model-switch'
