// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  smallint,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

import { users } from './users.js'

/**
 * 免费额度雷达（Token 羊毛）—— 五张表，对应「雷达 / 核实 / 巡查 / 领取 / 卡册」五层。
 *
 * 设计取舍（2026-11-30 立）：
 * 1. 线索与上架条目分离。线索(candidates)是抓到的原始噪声，一次抓取可能提出多条活动；
 *    上架条目(offers)是人工/规则确认后对外可见的正式条目，二者生命周期不同，
 *    混在一张表会让"被毙掉的噪声"长期污染对外查询。
 * 2. 原话快照(quoteSnapshot)是巡查的判据，不是装饰。上架时照抄厂商页面 1-3 句原话，
 *    每日两次比对；找不到连续两次才降级，避免厂商改版一次误杀。
 * 3. 卡牌等级是"用户的"不是"条目的"。同一份羊毛，新用户领一次是蓝卡、连领 30 天是闪卡，
 *    所以等级算在 free_token_cards 上；offers 只存一个 baseLevel 供未领状态展示。
 * 4. 金额一律用整数分(amountCents)存，禁止浮点。折价口径见 rules.ts 的 doc 注释，
 *    页面必须能把"怎么折的"讲清楚，否则用户会觉得数字是编的。
 */

/** 信源类型：官方活动页 / 官方账号 / 羊毛博主 / 社区合集。 */
export const FREE_TOKEN_SOURCE_TYPES = [
  'official_page',
  'official_account',
  'blogger',
  'community',
] as const
export type FreeTokenSourceType = (typeof FREE_TOKEN_SOURCE_TYPES)[number]

/**
 * 信源表。tier 决定这个源说的话算不算数：
 * - 1 官方：厂商自己的页面或账号，单独一条即可叫醒核实
 * - 2 交叉：垂类媒体/羊毛博主，需要第二个独立来源同向才进核实
 * - 3 线索：社区帖子，只当线索，永远不单独上架
 */
export const freeTokenSources = pgTable(
  'free_token_sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 展示名，例如「硅基流动 官方活动页」 */
    name: varchar('name', { length: 200 }).notNull(),
    /** 机器标识，唯一，便于种子脚本幂等 upsert */
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    sourceType: varchar('source_type', { length: 30 }).notNull(),
    /** 实际抓取的列表页/账号页 */
    url: text('url').notNull(),
    /** 厂商官网首页，核实溯源时用它校验域名归属 */
    homepageUrl: text('homepage_url'),
    vendorName: varchar('vendor_name', { length: 120 }),
    tier: smallint('tier').default(2).notNull(),
    enabled: boolean('enabled').default(true).notNull(),
    /** 轮询间隔（分钟），官方页可 60，社区源放宽到 180 降低打扰 */
    fetchIntervalMinutes: integer('fetch_interval_minutes').default(60).notNull(),
    lastFetchedAt: timestamp('last_fetched_at', { withTimezone: true }),
    /** ok / fail */
    lastStatus: varchar('last_status', { length: 20 }),
    failCount: integer('fail_count').default(0).notNull(),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    enabledIdx: index('ix_free_token_sources_enabled').on(t.enabled, t.lastFetchedAt),
    tierIdx: index('ix_free_token_sources_tier').on(t.tier),
  }),
)

/**
 * 线索表：一次抓取里的一个候选活动。
 * rawHash 对 (sourceId + 正文归一化) 做唯一，防止同一篇帖子被每小时重复灌入。
 */
export const freeTokenCandidates = pgTable(
  'free_token_candidates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceId: uuid('source_id').references(() => freeTokenSources.id, { onDelete: 'set null' }),
    sourceUrl: text('source_url').notNull(),
    rawTitle: varchar('raw_title', { length: 500 }),
    rawText: text('raw_text'),
    /** sha256(sourceId + 归一化正文)，唯一 */
    rawHash: varchar('raw_hash', { length: 64 }).notNull().unique(),
    /** 关键词网是否命中 */
    prefilterHit: boolean('prefilter_hit').default(false).notNull(),
    /** 命中的词，逗号分隔，排查误判时看它 */
    prefilterTerms: varchar('prefilter_terms', { length: 300 }),
    /** wool / not_wool / uncertain / pending / error */
    llmVerdict: varchar('llm_verdict', { length: 20 }).default('pending').notNull(),
    /** 模型给的判定理由；不算羊毛时必填（中转站/返利/仅付费用户…） */
    llmReason: text('llm_reason'),
    llmModel: varchar('llm_model', { length: 100 }),
    /** 模型原始结构化输出：一个帖子可能列出多个活动 */
    llmPayload: jsonb('llm_payload'),
    /** 模型在这个帖子里列出的活动条数 */
    offerCount: integer('offer_count').default(0).notNull(),
    /** pending / promoted / rejected / stale */
    status: varchar('status', { length: 20 }).default('pending').notNull(),
    discoveredAt: timestamp('discovered_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    verdictIdx: index('ix_free_token_candidates_verdict').on(t.llmVerdict, t.discoveredAt),
    statusIdx: index('ix_free_token_candidates_status').on(t.status, t.discoveredAt),
  }),
)

/** 领取节奏：每天 / 每周 / 每月 / 一次性。 */
export const FREE_TOKEN_CADENCES = ['daily', 'weekly', 'monthly', 'once'] as const
export type FreeTokenCadence = (typeof FREE_TOKEN_CADENCES)[number]

/** 一次性福利的再分类，用于"其他福利"分组下的细分筛选。 */
export const FREE_TOKEN_CATEGORIES = ['newcomer', 'limited_free', 'long_free', 'other'] as const
export type FreeTokenCategory = (typeof FREE_TOKEN_CATEGORIES)[number]

/**
 * 上架条目表：对外可见的一份免费额度。
 * status: active（在架）/ paused（厂商暂停）/ expired（活动结束）/ ended（下架并盖章绝版）
 */
export const freeTokenOffers = pgTable(
  'free_token_offers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 稳定标识 = provider + cadence + 标题摘要，跨抓取保持同一行不被重复插入 */
    slug: varchar('slug', { length: 160 }).notNull().unique(),
    provider: varchar('provider', { length: 120 }).notNull(),
    title: varchar('title', { length: 240 }).notNull(),
    cadence: varchar('cadence', { length: 20 }).notNull(),
    category: varchar('category', { length: 30 }).default('other').notNull(),
    /** 原文的额度过法，如「100 积分」「$5 赠金」 */
    amountText: varchar('amount_text', { length: 200 }),
    /** 折合人民币，整数分；0 表示暂无适用单价、不折价 */
    amountCents: integer('amount_cents').default(0).notNull(),
    /** 折价口径，必须能复述给用户，例如「按官方单独充值 10 元买 2000 积分折算」 */
    amountBasis: text('amount_basis'),
    howToClaim: text('how_to_claim').notNull(),
    whereUsable: text('where_usable'),
    /** 门槛：限产品内使用 / 需报名 / 仅新用户… */
    threshold: text('threshold'),
    /** 有效期说明（非时间型，如「奖励积分长期有效」） */
    validUntil: varchar('valid_until', { length: 200 }),
    /** 截止时间，有明确日期时必填，巡查按它自动过期 */
    deadline: timestamp('deadline', { withTimezone: true }),
    /** 核实来源页（厂商自己的活动页） */
    verifyUrl: text('verify_url'),
    verifySourceId: uuid('verify_source_id').references(() => freeTokenSources.id, {
      onDelete: 'set null',
    }),
    /** 去领链接 */
    claimUrl: text('claim_url'),
    /** web / client / app / mixed：决定按钮文案与唤起方式 */
    claimMode: varchar('claim_mode', { length: 20 }),
    /**
     * 客户端深链（如 workbuddy://）。有它才能「一键唤起本机客户端」；
     * 唤不起来时前端退到 downloadUrl 的下载页——不能直接把人扔到一个装不上的商店页。
     */
    deepLink: text('deep_link'),
    /** 官网下载页，深链唤不起时的兜底落点 */
    downloadUrl: text('download_url'),
    /** 上架时照抄的 1-3 句厂商原话，巡查的唯一判据 */
    quoteSnapshot: text('quote_snapshot'),
    /** 原话归一化后的 hash，比对时先比 hash 再比文本，省一次全文比较 */
    quoteHash: varchar('quote_hash', { length: 64 }),
    /** verified（官方页核实过）/ cross_only（仅双源交叉）/ unverified（未核实） */
    verifyStatus: varchar('verify_status', { length: 20 }).default('unverified').notNull(),
    status: varchar('status', { length: 20 }).default('active').notNull(),
    /** 原话连续找不到的次数，达到 2 才降级，防厂商改版误杀 */
    missCount: integer('miss_count').default(0).notNull(),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    /** 活动结束时间，绝版章上写这个 */
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** 未领状态的展示等级：once 按金额定级，其余按节奏定级 */
    baseLevel: varchar('base_level', { length: 12 }).default('paper').notNull(),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow().notNull(),
    /** 人工置顶权重，越大越靠前 */
    sortWeight: integer('sort_weight').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusCadenceIdx: index('ix_free_token_offers_status_cadence').on(t.status, t.cadence),
    amountIdx: index('ix_free_token_offers_amount').on(t.status, t.amountCents),
    deadlineIdx: index('ix_free_token_offers_deadline').on(t.deadline),
  }),
)

/**
 * 领取记录表：一条 = 用户在某个周期内领了一次某一项。
 * cycleKey 让"今天已领"和"撤销"都变成幂等操作：
 *   daily   → 2026-11-30
 *   weekly  → 2026-W48
 *   monthly → 2026-11
 *   once    → once
 * 撤销不删行，写 revokedAt，保留审计痕迹。
 */
export const freeTokenClaims = pgTable(
  'free_token_claims',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => freeTokenOffers.id, { onDelete: 'cascade' }),
    cycleKey: varchar('cycle_key', { length: 24 }).notNull(),
    claimedAt: timestamp('claimed_at', { withTimezone: true }).defaultNow().notNull(),
    /** 领取当时的折算金额，之后厂商改价不回溯 */
    amountCents: integer('amount_cents').default(0).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userOfferCycleUq: uniqueIndex('uq_free_token_claims_user_offer_cycle').on(
      t.userId,
      t.offerId,
      t.cycleKey,
    ),
    userTimeIdx: index('ix_free_token_claims_user_time').on(t.userId, t.claimedAt),
  }),
)

/**
 * 卡牌表：一份羊毛在某个用户手里的收集状态。
 * level: paper（未点亮，不落库，查询时合成）/ blue / gold / rainbow
 * 升级规则在 rules.ts 的 levelFor() 里，纯函数便于单测。
 */
export const freeTokenCards = pgTable(
  'free_token_cards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => freeTokenOffers.id, { onDelete: 'cascade' }),
    level: varchar('level', { length: 12 }).default('blue').notNull(),
    /** 历史最高等级：活动绝版后等级保留，不能因为降级而丢失 */
    bestLevel: varchar('best_level', { length: 12 }).default('blue').notNull(),
    /** 累计有效领取次数（撤销会回退），升级判据 */
    streakCount: integer('streak_count').default(1).notNull(),
    firstLitAt: timestamp('first_lit_at', { withTimezone: true }).defaultNow().notNull(),
    lastLitAt: timestamp('last_lit_at', { withTimezone: true }).defaultNow().notNull(),
    /** 绝版时间：活动结束但卡还在，排到卡册最后 */
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userOfferUq: uniqueIndex('uq_free_token_cards_user_offer').on(t.userId, t.offerId),
    userLevelIdx: index('ix_free_token_cards_user_level').on(t.userId, t.bestLevel),
  }),
)

/**
 * 提报表：用户送进来的羊毛线索。
 *
 * 为什么不直接写 candidates：candidates 的 rawHash 是由信源正文算的，提报只有 URL 和一句话，
 * 硬塞进去会让「这条线索从哪来、抓取失败该怪谁」查不清。这里只记「谁报了哪条链接」，
 * 处理结果与驳回理由都留在本表，通过的那一条再由维护轮复制成 candidate，走同一条判定流水线。
 */
export const freeTokenReports = pgTable(
  'free_token_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 登录后提报才有值；匿名提报为 null */
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    /** 提报的链接，必须是厂商自己的页面 */
    url: text('url').notNull(),
    /** 一句话说明，可空 */
    note: varchar('note', { length: 300 }),
    /** 提报人自述的厂商名，只作判定提示，不当证据 */
    providerHint: varchar('provider_hint', { length: 120 }),
    /** pending / processing / accepted / rejected */
    status: varchar('status', { length: 20 }).default('pending').notNull(),
    /** 通过后复制出的候选 ID，用于追溯 */
    candidateId: uuid('candidate_id').references(() => freeTokenCandidates.id, {
      onDelete: 'set null',
    }),
    /** 驳回原因；用户在「我提报的」里能看到为什么没收录 */
    rejectReason: text('reject_reason'),
    /** 抓取尝试次数：临时故障不该立刻驳回，连试三次都打不开才收尾 */
    attemptCount: integer('attempt_count').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  },
  (t) => ({
    statusIdx: index('ix_free_token_reports_status').on(t.status, t.createdAt),
    userIdx: index('ix_free_token_reports_user').on(t.userId, t.createdAt),
  }),
)

/**
 * 代领任务的状态机（2026-12-01 立）。
 *
 * 这里刻意把「等人」和「进行中」分成两个状态，而不是塞一个 running 加一个布尔：
 * - `needs_login`：页面把我们挡在登录页。这不是失败，是流程的必经停点，
 *   前端要弹出「去那个窗口扫码」，而不是弹一个红叉让人重试。
 * - `needs_human`：撞上验证码 / 实名 / 绑卡。这类步骤只能人做，
 *   机器停在这里等，等不到就超时收尾——绝不试着绕过。
 * 两个停点都必须能被用户看见并继续，否则「一键代领」就变成了「一键卡住」。
 */
export const FREE_TOKEN_CLAIM_RUN_STATUSES = [
  'queued',
  'running',
  'needs_login',
  'needs_human',
  'succeeded',
  'failed',
  'cancelled',
] as const
export type FreeTokenClaimRunStatus = (typeof FREE_TOKEN_CLAIM_RUN_STATUSES)[number]

/**
 * 代领运行表：一次「让 AI 帮我领」= 一行。
 *
 * 设计取舍：
 * 1. 存在服务端而不是只活在浏览器内存里。浏览器窗口由本机执行器拉起，页面刷新、
 *    用户切走、甚至关掉标签都不该让任务失联——否则用户会看到一个点过就消失的按钮。
 * 2. 步骤日志用 jsonb 按行追加，不建子表。它只服务于「卡住时能说清卡在哪一步」，
 *    没有跨任务的聚合查询需求，建子表只会多一次 join。
 * 3. heartbeatAt 是死任务判据：执行器进程被杀（用户强关浏览器、机器休眠）时没有任何
 *    回调，只能靠心跳停更来认定它已经死了，并把状态收尾，避免前端永远转圈。
 * 4. 同一用户同一 offer 的并发在应用层挡（见 claim-runner 的 ownActive 查询）：
 *    连点两下不该开两个浏览器；不建部分唯一索引，是因为「失败了想马上再试一次」
 *    要能立刻开新任务，索引挡不住这句话说不清。
 */
export const freeTokenClaimRuns = pgTable(
  'free_token_claim_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => freeTokenOffers.id, { onDelete: 'cascade' }),
    /** 命中的配方键，例如 siliconflow-console；配方内容在代码里，库里只留键便于追溯 */
    recipeKey: varchar('recipe_key', { length: 80 }).notNull(),
    status: varchar('status', { length: 20 }).default('queued').notNull(),
    /** 已执行到第几步（从 1 开始；0 表示还没开始） */
    stepIndex: integer('step_index').default(0).notNull(),
    /** 配方总步数，用于前端画「第 3/7 步」 */
    stepTotal: integer('step_total').default(0).notNull(),
    /** 当前这一步给人的一句话说明，直接展示，不用前端再翻译 */
    stepLabel: varchar('step_label', { length: 300 }),
    /** 停在 needs_human 时的原因（「需要短信验证码」这类原话） */
    needsHumanReason: text('needs_human_reason'),
    /** 失败原因；成功时为 null */
    error: text('error'),
    /** 步骤日志：[{at, step, label, ok, detail}]，上限由执行器裁剪 */
    log: jsonb('log'),
    /** 执行器用的浏览器 profile 目录，排查「为什么它没有登录态」时看它 */
    browserProfile: text('browser_profile'),
    /** 执行器心跳；停更超过阈值即判死 */
    heartbeatAt: timestamp('heartbeat_at', { withTimezone: true }),
    /**
     * 用户在「卡在这一步」面板点了「我已经处理好了」的时间。
     *
     * 光靠等页面上的字消失并不可靠：有些站的「实名认证」是一块常驻横幅，
     * 人做完了字还在，执行器会一直等到超时。这个字段是**人给机器的通行信号**——
     * 人确认已完成，执行器立刻往下走，不再猜。
     */
    resumeRequestedAt: timestamp('resume_requested_at', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userTimeIdx: index('ix_free_token_claim_runs_user').on(t.userId, t.createdAt),
    statusHeartbeatIdx: index('ix_free_token_claim_runs_status').on(t.status, t.heartbeatAt),
  }),
)

export type FreeTokenSource = typeof freeTokenSources.$inferSelect
export type FreeTokenSourceInsert = typeof freeTokenSources.$inferInsert
export type FreeTokenCandidate = typeof freeTokenCandidates.$inferSelect
export type FreeTokenCandidateInsert = typeof freeTokenCandidates.$inferInsert
export type FreeTokenOffer = typeof freeTokenOffers.$inferSelect
export type FreeTokenOfferInsert = typeof freeTokenOffers.$inferInsert
export type FreeTokenClaim = typeof freeTokenClaims.$inferSelect
export type FreeTokenClaimInsert = typeof freeTokenClaims.$inferInsert
export type FreeTokenCard = typeof freeTokenCards.$inferSelect
export type FreeTokenCardInsert = typeof freeTokenCards.$inferInsert
export type FreeTokenReport = typeof freeTokenReports.$inferSelect
export type FreeTokenReportInsert = typeof freeTokenReports.$inferInsert
export type FreeTokenClaimRun = typeof freeTokenClaimRuns.$inferSelect
export type FreeTokenClaimRunInsert = typeof freeTokenClaimRuns.$inferInsert
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
