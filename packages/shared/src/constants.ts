// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// TOKEN_STORAGE_KEY / REFRESH_TOKEN_STORAGE_KEY 已迁移至 ./constants/storage-keys.ts
// 此处 re-export 保持向后兼容(已有大量代码从 'constants' 直接 import)
export { TOKEN_STORAGE_KEY, REFRESH_TOKEN_STORAGE_KEY } from './constants/storage-keys'
export const REFRESH_LEAD_MS = 5 * 60 * 1000

/**
 * Token 过期状态码(各端判断 HTTP 响应是否表示 token 过期,触发 refresh / 重登流程)。
 * 401 = 标准 Unauthorized;40101 = 业务层 token 过期约定码;499 = 客户端关闭连接前置码。
 */
export const TOKEN_EXPIRED_CODES = [401, 40101, 499] as const

/**
 * Web 端基址(各端跳转 web 端页面 / SSO 回跳 / 分享链接拼接用)。
 * 生产环境固定 https://www.aizhs.top(规范域名,裸域 308 兜底);开发环境各端可自行 fallback 到 localhost。
 */
export const WEB_BASE = 'https://www.aizhs.top'

/**
 * Error codes (business error enum, predicates, i18n key mapping) - shared across all apps.
 * @see ./constants/error-codes.ts
 */
export * from './constants/error-codes'

export * from './constants/theme'

// 统一 re-export constants/ 目录下所有常量
export * from './constants/index'

/**
 * 杀手锏常量跨端只读镜像(web / cli / miniapp 与 Python 之间必须逐值一致)。
 * 唯一真源(Py)在 apps/ai-service/app/core/tunables.py —— 改动真源时必须同步本段,
 * 否则 ai-service 的 tests/test_killer_parity.py 以"漂移即失败"拦截。
 */
export const MAX_STEPS_PER_RUN = 2000
export const DEFAULT_CHECKPOINT_TTL = 86400
export const FILE_VERSION_REDIS_TTL = 86400
export const DEFAULT_TRIGGER_RATIO = 0.88
export const DEFAULT_TARGET_RATIO = 0.6
/** 实时语音电平表平滑系数(AnalyserNode.smoothingTimeConstant);与压缩比率同值不同义,单独单源。 */
export const AUDIO_ANALYSER_SMOOTHING = 0.6
export const DEFAULT_KEEP_RECENT = 6
export const DEFAULT_MIN_MESSAGES = 2
export const DEFAULT_PROTOCOL_VERSION = '2025-03-26'
/**
 * MCP 2026-07-28 的无状态 HTTP 核心版本。
 *
 * 刻意不塞进 `SUPPORTED_PROTOCOL_VERSIONS`:那份清单是**状态式 initialize 协商**
 * 的兼容面,2026 版本不再走 initialize/Mcp-Session-Id,混进去会让旧运行时误以为
 * 可以用握手路径协商它。是否启用由 `mcpServers[].protocolVersion` 显式选择。
 */
export const MCP_STATELESS_PROTOCOL_VERSION = '2026-07-28'
export const SUPPORTED_PROTOCOL_VERSIONS = [
  '2024-11-05',
  '2025-03-26',
  '2025-06-18',
  '2025-11-25',
] as const
/**
 * P3-11 同构:压缩质量自证默认值镜像(真源 tunables.py 的 *_DEFAULT 标量;
 * env 解析值随环境变化,parity 断言以默认值为基线)。
 */
export const AGENT_COMPACTION_QUALITY_THRESHOLD_DEFAULT = 0.5
export const AGENT_COMPACTION_QUALITY_KEEP_RECENT_BONUS_DEFAULT = 4

/**
 * 旧工具结果回收(reclaim)与压缩有效性守卫的阈值镜像(真源 tunables.py 段 4b)。
 * 实现常量在 packages/context-compaction/src/{reclaim,validity-guards}.ts ——
 * 三处必须逐值相等,由 consistency-fixtures.json 的 strategy_constants 与
 * apps/ai-service/tests/test_killer_parity.py 双向对账。
 */
export const RECLAIM_KEEP_RECENT_ROUNDS = 3
export const RECLAIM_MIN_SAVED_TOKENS = 600
export const RECLAIM_WINDOW_RATIO_TRIGGER = 0.6
export const RECLAIM_IDLE_TRIGGER_MS = 120000
export const RECLAIM_MIN_RESULT_TOKENS = 120
export const REFILL_QUICK_WINDOW_ROUNDS = 2
export const REFILL_BREAKER_MAX_CONSECUTIVE = 3
export const OVERFLOW_DROP_MAX_ROUNDS = 6
export const NEXT_TURN_GROWTH_TOKENS = 1200

/**
 * W5:SSE 流式传输健壮性常量(跨端单一真源)。
 *
 * 取值与 @ihui/api-client 的 client.ts 内部实现保持一致(该文件因不依赖
 * @ihui/shared 而无法反向 import 本段,故此处为唯一可复用真源,各端引用本段,
 * 禁止再各自硬编码)。miniapp-taro 的 streamChat 读超时 / 指数退避重试直接复用。
 */
/** 单次读流超时(ms):超过则视为连接卡死并触发重试 */
export const STREAM_READ_TIMEOUT_MS = 30000
/**
 * 服务端 SSE 周期心跳间隔(ms):写 SSE 注释帧 `: ping`,不编号、不进回放缓冲。
 *
 * 与 STREAM_READ_TIMEOUT_MS 的约束是"2 拍":消费侧任一字节(含注释帧)都会重置
 * 空闲窗口,所以允许丢一拍不断流,连续两拍无字节才判死。改本值必须同步维持
 * `STREAM_READ_TIMEOUT_MS >= 2 × SSE_HEARTBEAT_INTERVAL_MS`(api-client 侧
 * 因依赖环无法 import 本文件,取值同值并有对应注释)。
 *
 * 取 10s 而非 15s:线上 EdgeOne 对 SSE 的空闲断流实测落在 15s,15s 周期会踩线
 * (首帧 ping 后第 15 秒的连接被掐),10s 留 5s 余量。
 */
export const SSE_HEARTBEAT_INTERVAL_MS = 10000
/** 最大重试次数(业务错误 401/403/429 不计入重试) */
export const STREAM_MAX_RETRIES = 3
/** 指数退避初始延迟(ms):delay = INITIAL * 2^attempt */
export const STREAM_INITIAL_RETRY_DELAY = 1000
/** 指数退避延迟上限(ms):同时约束 retry-after 头换算出的等待时长 */
export const STREAM_MAX_RETRY_DELAY = 30000

/**
 * goal 独立校验的收口阈值镜像(真源 tunables.py 段 6 同名常量)。
 *
 * 为什么 TS 侧要有一份:AGENTS.md §8 第 4 步"连续 N 轮 no → blocked"这条收口语义
 * **由执行侧(CLI 循环)计数**,不是服务端 —— 计数方没有档位值就只能把它写死在端内,
 * 而"端内写死数字"正是本仓 check-killer-parity-ends 拦的那一型。故取值只从本镜像来,
 * 缺省/非法时的保守兜底也指向它(不得回退成 Infinity 之类的"永不收口")。
 */
export const GOAL_VERIFICATION_MAX_CONSECUTIVE_FAILURES = 3

export * from './constants/company-departments'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
