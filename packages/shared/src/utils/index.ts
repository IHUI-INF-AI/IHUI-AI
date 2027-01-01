// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export * from './ai-skill-variables'
// 通用多关键词搜索匹配(Web/移动端「全部功能」与公司能力库共用一份口径)
export * from './keyword-search'
// 任务标题类型前缀剥离(卡片方块已表达类型,标题不再重复画一次;跨端唯一实现)
export * from './task-title'
// AI 操控桥的投递定址判定(五桥共用一份实现,端内只注入自身身份)
export * from './agent-action-addressing'
// 智能体统一身份（首字/状态环/底色序号）跨端唯一实现：Web 清单与 RN 抽屉共用
export * from './agent-avatar-identity'
export * from './app-control-intent'
export * from './async'
export * from './clamp'
// WebView 落点信任判定(跨端唯一实现:小程序与 RN 各自只注入自身信任域清单)
export * from './webview-trust'
export * from './base64'
// 上下文占用归因分解(按构成来源,而非只报总量)
export * from './context-attribution'
// 上下文窗口档位(聊天页档位选择条与请求 contextLimit 的单一真相源)
export * from './context-window-tiers'
// canonical JSON 序列化唯一出口(86F:审计链哈希与导出签名共用,生产面禁止第二份)
export * from './canonical-json'
// 流式感知 JSON 修复唯一实现(2026-11-05 立,遵循统一工程规范)
export * from './json-repair'
// 工具调用入参解析唯一出口(2026-11-05 立):归一化任意上游 args 形态 + 增量 function.arguments 流式解析(接 json-repair 的修复/流式能力)
export * from './tool-call-args'

export * from './content-equal'
// G-11 a 格(2026-10-26 立)「一条正文是否就是控制命令」判定本体唯一实现:判据在这份、
// 名单由各端注入(同 app-control-intent 的工厂/DI 纪律)。端内不得再抄第二份形态判定。
// G-1113920(2026-10-11 立)在线/离线判据的唯一真相源:档位、阈值语义与横幅映射只许这一份,
// 各端只注入 adapter(怎么探)。端内再抄一份 `if (失败) 离线` 就是把"服务器没答"读成"设备没网"。
export * from './connectivity'
// D20 会话组织(文件夹/标签)的归一化、回收与筛选规则唯一实现(端内不得再建第二套)
export * from './conversation-org'
// 会话标题「纯文本安全化」唯一实现(2026-11-23 立):`**`/编号/`(think)`/`<think>` 一律不得
// 出现在标题栏。服务端落库前、端内显示兜底、按首条消息截断的客户端共用这一份。
export * from './conversation-title-text'
export * from './conversation-remark'
export * from './dangerous-command-detector'
// 命令风险的 AST 语义判定唯一出口(2026-11-04 立):先还原管道/子 shell/命令替换结构,
// 再在"可执行位置"上判危险;字符串里的危险字样不算命令(旧正则实现只作兜底)。
export * from './command-risk'
export * from './date-utils'
// G-854(2026-10-04 立)矢量图预览的视口数学唯一出口 —— 倍率域/适应视口/定点缩放/平移钳制,
// 内联渲染器与独立预览 Modal 共用一份;端内不得再写第二遍(§「两处算同一件事必漂移」)
export * from './diagram-viewport'
// G-704(2026-09-29 立)「值等价即不写」的等深比较器唯一实现(端内不得各写一份近似品)
export * from './deep-equal-records'
// G-816012(2026-10-13 立)错误归因的唯一出口:低基数 allowlist + 每条规则原子返回
// {errorSource, failureReason};未命中落 unknown 并在返回值里报名(attributed:false)。
// 端内不得再写 `.message.includes('…')` 自判成因 —— 对账门 check-error-attribution-single-source
export * from './error-attribution'
export * from './error-messages'
export * from './error-code'
export * from './file-helpers'
// MIME 唯一出口(2026-12-14 补回):`mimeOfFile`/`extOfMime` 曾被并发改动从索引摘掉,
// CLI 产物仓与知识库命令因此 import 失败;文件实现仍在,索引必须显式转出。
export * from './file-mime'
// 文档能力集合(AI 分析/转 Markdown/AI 修订/业务入口键集)唯一源,2026-12-14 收口。
export * from './document-capabilities'
// G-425 截断判定唯一实现(五端共用判据;端内差异只在"提示往哪放")
export * from './finish-reason'
export * from './form-styles'
export * from './format'
export * from './format-ext'
// 扩展名唯一解析(2026-12-13 立):`fileExtOf` 全仓只此一份,web 判型只做薄委托,端内禁再写 lastIndexOf('.')
export * from './file-ext'
// 移动端/小程序端通用格式工具(2026-07-30 立)
export * from './format-mobile'
// 跨端图片处理工具(2026-07-30 立,apps/mobile-rn + apps/miniapp-taro 共用)
export * from './image-helpers'
// 跨端 compact 数字格式化(2026-08-01 P3-4.2 批次5 立,从 apps/web/src/lib/number-format.ts 下沉)
export * from './number-format'
// 跨端存储抽象(2026-07-30 立,apps/mobile-rn + apps/miniapp-taro 共用)
export * from './storage'
export * from './jwt-utils'
export * from './llm-templates'
export * from './logger'
export * from './markdown-mermaid-code'
export * from './mcp-curated'
// 模型编辑计费提交逻辑(2026-11-03 上收自 packages/app:buildModelEditBillingPayload / submitModelEdit)
export * from './model-edit-billing'
export * from './message-search'
export * from './object'
// 脱敏(共享层唯一实现;D94 交接单 / 日志 / 出库边界共用;规则为 ai-service
// output_cleaning.py + cli/redact.ts 既有正则的并集,端内不得再建第二套)
export * from './redact'
export * from './role'
// URI 百分号解码的唯一容错出口(2026-10-25 移动端逻辑级扫描立:框架已自动解码一次的
// router params 二次 decodeURIComponent 会因孤立 % 抛 URIError 崩页;端内不得再包第二份 try/catch)
export * from './safe-decode-uri'
export * from './sanitize-url'
export * from './search-suggestions'
export * from './select-class'
export { parseSSEChunk, type SSEEvent as ParsedSSEEvent } from './sse-parse'
// 流式平滑批处理唯一实现(2026-11-12 立,自 apps/web/src/hooks/use-chat/smooth-delta-batcher.ts 上收):
// 打字机节拍 + 码点边界切批(D1:代理对不劈)+ 宿主调度探测三端同源;web 侧文件已降级为 re-export wrapper。
// 显式列举公共符号:本文件的 __test__ 与 chat/stream-error-disposition 的同名符号
// 经两条 export * 链在包根相撞(TS2308),测试专用符号不该上浮到包接口。
export { alignSliceToCodePointBoundary, createSmoothDeltaBatcher } from './smooth-delta-batcher'
export type { SmoothDeltaBatcherOptions, SmoothDeltaBatcher } from './smooth-delta-batcher'
// 纯文本气泡的行内 Markdown 去标记(无富文本渲染器的宿主共用:首页小窗 / 群聊 / 直播聊天)。
// 只剥行内符号、不做块级解析 —— 边界与理由见源文件头注。
export * from './strip-inline-markdown'
export * from './status-colors'
// VIP 权益行 → 条目投影(2026-11-22 立):摊平口径 + 译名键表跨端只许一份,
// miniapp 曾经的 TRANSLATED_BENEFITS 与 RN 端内自拼都收敛到这里。
export * from './vip-benefit-projection'
// 厂商 code → 展示名(用户可读)跨端唯一出口:内部 `_relay` 后缀永不外露
export * from './provider-display-name'
export * from './storage-migration'
// 跨端 Token 估算工具(2026-08-01 P3-4.2 批次5 立,从 apps/web/src/lib/token-estimate.ts 下沉)
export * from './token-estimate'
// 工具入参的两档摘要(结构指纹 + 形态类)唯一出口,86 审计链的输入格式层;不含任何原值
export * from './tool-args-digest'
// BUG-52 统一截断出口:按字素簇(Intl.Segmenter / code point)截断,绝不劈开代理对
export * from './truncate'
export * from './vip-utils'
// 客户端签名族(算法唯一源):服务端 apps/api 的薄壳按 @ihui/shared 取 verifyClientSignature,
// 缺这一行 barrel 转出会让该薄壳报 TS2305
export * from './client-sign'
// 头像首字兜底唯一出口(2026-12-12 立):跳过「[」「【」「(」等前缀符号取首个有效字符;
// AgentMyApps / AgentRecentUsed 等头像占位统一从此取,禁止端内再写一份 charAt(0)
export * from './avatar-initial'
// Record 守卫唯一出口(2026-12-13 立):全仓曾有 116 份手写 `function isRecord`,
// 其中 RN 内三份还漂出「排不排数组」的语义差(AigcList 那份不排 ⇒ 数组被当 record 放行)。
// 本出口取严格版:非 null 对象且非数组。新代码一律从这里取。
export * from './record-guard'
export * from './toggle-set'
// 上传分型与扩展名解析唯一出口(2026-12-14 补漏):340f9d681 已把判型收口到
// upload-policy.ts,但漏了这行 barrel 转出 ⇒ RN useChatInput 报 TS2305(isUploadVideoName)。
export * from './upload-policy'
// 榜单响应归一化唯一出口(2026-12-16 立):`/api/ranking` 回的是信封 `{ list }`,
// Web 与 RN 两端都当数组 `.map` ⇒ RN 抛错后 loading 永不落地、页面永久骨架屏,Web 静默空列表。
// 此后两端只许从这里取 readListEnvelope / toRankingRows,禁止再写第二份信封判型。
export * from './ranking-rows'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
export * from './xml-escape'
export * from './display-text'
export * from './master-approval'
export * from './master-pending'
