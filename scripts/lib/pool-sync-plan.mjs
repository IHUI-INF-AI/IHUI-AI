// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池跨环境同步的**决策核心**(2026-11-11 立,纯函数、零 IO、可单测)。
 *
 * 背景:号池有 18 条写入口(Web 加号 / 管理员导入 / Trae·Qoder·MiniMax 会话自动回灌 /
 * 签到侧凭证回写 / 巡检换票 / 个人池改名启停删除…),其中绝大多数只落**本进程连的那一个库**。
 * 逐个入口挂跨环境同步既漏又重 ⇒ 采用「两端快照 + 收敛式对账」:任何入口产生的净结果
 * 都会被下一轮同步收敛到两端,新增入口无需再改同步代码。
 *
 * 决策规则(全部可解释、无隐藏状态):
 *   1. 键 = `providerCode|uid` —— 同一上游账号全库唯一(数据库唯一索引 + 导入器跨池闸门),
 *      归属是跨环境各自的行属性,不参与配对;双端归属不一致时记入 ownershipDrift、不互推互拉
 *      (否则两端各按自己的归属键判「对侧缺失」,每轮都会生成被跨池闸门跳过的空推空拉);
 *   2. 仅一侧有 → 复制到另一侧(补缺,这是「我在任何一端加号,另一端自动有」的主路径);
 *   3. 两侧都有 + **凭证指纹相同** → 跳过(绝不空写:importAccounts 的覆盖分支会无条件
 *      bump credVersion,空写会污染签到侧 CAS 基准,见 relay-account-pool-service.ts);
 *   4. 两侧都有 + 指纹不同 → `updatedAt` 较新者胜;时间相等保留本地(方向优先级:
 *      本地是机主操作现场,平局时它的意图更可信);
 *   5. **自动清理删除走墓碑传播** —— 生产终端死号自动清理会在同一事务里写删除墓碑
 *      (只含 uid 摘要 + 凭据核心指纹);另一侧仍有旧镜像且凭据核心指纹一致 ⇒ 列入
 *      `toDeleteLocal`/`toDeleteProd` 由同步器删除该旧镜像。指纹不同(一侧已换新票)⇒
 *      绝不删,按正常补缺/竞争收敛。人工手工删号仍不传播(无墓碑)。
 *   6. **删除不复活** —— 「仅生产有、本地没有」有两种可能:另一端新加的号,或本端刚删掉的号。
 *      没有墓碑就无法区分 ⇒ 只把 `updatedAt` 落在拉回窗口(默认 7 天)内的行当"新增"拉回;
 *      更老的缺失一律记为 `staleMissingLocal` 只报告、不复活(否则删号永远删不掉)。
 *
 * 指纹只覆盖「会改变上游行为」的字段(token / refreshToken / enabled / tokenExpiresAt);
 * `name` 是展示名,两端可能各自更"好看"(手机号 vs uid),不纳入指纹以免每轮互相覆盖。
 */

import { createHash } from 'node:crypto'

/** 归属空值的稳定标记(不能直接用 '' 或 null 拼键,后者会与 'null' 字符串撞车)。 */
const OPS_OWNER = 'ops'
/** 「仅对端有」的行默认只在 7 天内视为新增;更老的缺失当作本端已删除,不复活。 */
const DEFAULT_PULL_WINDOW_DAYS = 7

/**
 * 归一化一条账号到同步比较用的最小充分形状。
 * 缺失/类型不符的字段一律降级为安全默认值,绝不 throw —— 同步器遇到脏行应继续处理其余行。
 *
 * 元数据优先从 `__sync` 命名空间取(导出器把 uid/owner/updatedAt/enabled 放这里,
 * 避免污染平台原生载荷);旧简化形状没有 __sync 时回退到顶层字段,向后兼容。
 */
export function normalizeSyncAccount(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const sync = src.__sync && typeof src.__sync === 'object' ? src.__sync : {}
  const ownerRaw = sync.ownerUserId !== undefined ? sync.ownerUserId : src.ownerUserId
  const owner = typeof ownerRaw === 'string' && ownerRaw.trim() ? ownerRaw.trim() : null
  // 归属身份键(2026-11-12):两端 users.id 各自生成,同一人 email 相同 ⇒ email 才是跨环境身份。
  // 导出器补 __sync.ownerEmail;owner 在源库不存在 ⇒ null(保留 ownerUserId,由下游 fail-closed)。
  const emailRaw = sync.ownerEmail !== undefined ? sync.ownerEmail : src.ownerEmail
  const ownerEmail = typeof emailRaw === 'string' && emailRaw.trim() ? emailRaw.trim().toLowerCase() : null
  const identityRaw = sync.ownerIdentity !== undefined ? sync.ownerIdentity : src.ownerIdentity
  const ownerIdentity = typeof identityRaw === 'string' && identityRaw ? identityRaw : null
  const enabledRaw = sync.enabled !== undefined ? sync.enabled : src.enabled
  // 幂等:传进来的可能已经是本函数的产物(plan → groupForImport 链路),此时载荷在 .payload 里
  const payload =
    src.__normalized === true && src.payload && typeof src.payload === 'object' ? src.payload : src
  return {
    __normalized: true,
    ownerUserId: owner,
    ownerEmail,
    ownerIdentity,
    providerCode: String(sync.providerCode ?? src.providerCode ?? '').trim(),
    uid: String(sync.uid ?? src.uid ?? '').trim(),
    name: src.name === null || src.name === undefined ? '' : String(src.name),
    enabled: enabledRaw !== false,
    tokenExpiresAt: typeof src.tokenExpiresAt === 'string' ? src.tokenExpiresAt : '',
    updatedAt: String(sync.updatedAt ?? src.updatedAt ?? ''),
    /** 原始载荷(含平台原生字段),指纹与落库都以它为准。 */
    payload,
  }
}

/** 稳定序列化:键排序,保证同一份内容在任何键序下得到同一哈希。 */
function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const keys = Object.keys(value).sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`
}

/**
 * 剥掉"展示类 / 易变"字段:这些键不参与指纹。
 *
 * 立因(2026-11-11 实测教训):第一版用整载荷哈希,结果两端 name 不同(name 是展示名,
 * 导入器有"只接受权威名"的保护,不会无条件覆盖)⇒ 每轮都判定"内容不同"→ 无限乒乓。
 * 同步只该传播**凭证与业务状态**,展示名各自保留更合适。
 */
function stripVolatile(value) {
  if (Array.isArray(value)) return value.map(stripVolatile)
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      // 展示名(导入器有"只接受权威名"保护,不会无条件覆盖,纳入必然乒乓)
      // + 同步元数据(时间/归属/平台已在键里,纳入会让每轮都判"不同")
      if (/^(name|displayName|nickname|label|remark|note|updatedAt|ownerUserId|providerCode|__sync)$/i.test(k)) continue
      out[k] = stripVolatile(v)
    }
    return out
  }
  return value
}

/**
 * 凭证指纹 =
 *   ① 有 `__sync.core`(2026-11-11 起的导出)⇒ 业务核心四元组哈希:
 *      token / refreshToken / tokenExpiresAt / enabled;
 *   ② 没有 core(旧简化形状)⇒ 整载荷稳定哈希(剥掉展示名与同步元数据)兜底。
 *
 * 为什么不用整载荷哈希:平台原生载荷含 sourcePath / region / rawCredentials 这类
 * **本机环境字段**,两端天然不同 ⇒ 会把"其实一致"判成冲突(2026-11-11 实测一致数归零,
 * 每轮全量互推)。号池的实质是"凭证能不能用",四元组就是它的最小充分表示。
 *
 * 已知取舍:secrets 里非凭证类的附属材料(设备密钥、会话模板)变更不参与指纹,
 * 因此不会被自动同步;需要时人工重导覆盖(见 docs/engineering/account-pool-cross-env-sync.md)。
 */
/**
 * 到期时刻归一化到秒:PostgreSQL timestamp 精度与 JS Date/导入落库互相截断毫秒,
 * 同一枚票 12:34:00.179 和 12:34:00.000 不能再被算成两次凭据变更(否则每轮判冲突,
 * 导入覆盖又会把健康态重置成 unknown —— 2026-12-28 复活号实测)。
 */
function normalizeExpiryForFingerprint(value) {
  const raw = String(value ?? '')
  if (!raw) return ''
  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? new Date(Math.floor(ms / 1000) * 1000).toISOString() : raw
}

function fingerprintOf(account, includeEnabled, includeRefreshExpiry = true) {
  const raw =
    account && typeof account === 'object' && account.payload ? account.payload : account
  const src = raw && typeof raw === 'object' ? raw : {}
  const meta = src.__sync && typeof src.__sync === 'object' ? src.__sync : {}
  const enabledBit = (meta.enabled !== undefined ? meta.enabled : src.enabled) !== false ? 1 : 0
  const core = meta.core && typeof meta.core === 'object' ? meta.core : null
  if (core) {
    const parts = [
      String(core.token ?? ''),
      String(core.refreshToken ?? ''),
      normalizeExpiryForFingerprint(core.tokenExpiresAt),
      String(core.cookiesFingerprint ?? ''),
    ]
    if (includeRefreshExpiry) parts.push(normalizeExpiryForFingerprint(core.refreshExpiresAt))
    if (includeEnabled) parts.push(enabledBit)
    return createHash('sha256').update(stableStringify(parts)).digest('hex').slice(0, 16)
  }
  const { __sync: _ignored, enabled: _ignoredEnabled, ...rest } = src
  void _ignored
  void _ignoredEnabled
  return createHash('sha256')
    .update(`${stableStringify(stripVolatile(rest))}${includeEnabled ? `|enabled:${enabledBit}` : ''}`)
    .digest('hex')
    .slice(0, 16)
}

export function credentialFingerprint(account) {
  return fingerprintOf(account, true)
}

/** 只比凭证本身(忽略启用态):用于识别「同一份凭证、两端启停不一致」而不误判成新票。 */
export function credentialOnlyFingerprint(account) {
  return fingerprintOf(account, false)
}

/**
 * 只比「票本身」(token / refreshToken / token 到期),忽略启停态与 refreshToken 到期时间:
 * 用于识别「两端同一枚票,只差启停或刷新令牌到期时间的补全」,避免后补的字段互相覆盖。
 */
export function credentialCoreFingerprint(account) {
  return fingerprintOf(account, false, false)
}

/** 墓碑 uid 摘要算法(与 apps/api/src/services/relay-account-pool-tombstones.ts 同算法) */
export function poolTombstoneUidHash(uid) {
  return createHash('sha256').update(String(uid ?? '')).digest('hex').slice(0, 32)
}

/** 校验一条墓碑形状;坏数据丢弃(不参与删除决策) */
export function normalizePoolTombstone(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const providerCode = typeof raw.providerCode === 'string' ? raw.providerCode.trim() : ''
  const uidHash = typeof raw.uidHash === 'string' ? raw.uidHash.trim() : ''
  const credFingerprint = typeof raw.credFingerprint === 'string' ? raw.credFingerprint.trim() : ''
  const deletedAt = typeof raw.deletedAt === 'string' ? raw.deletedAt.trim() : ''
  if (!providerCode || !/^[0-9a-f]{32}$/i.test(uidHash)) return null
  if (!/^[0-9a-f]{16}$/i.test(credFingerprint)) return null
  if (!deletedAt || !Number.isFinite(Date.parse(deletedAt))) return null
  return { providerCode, uidHash, credFingerprint, deletedAt }
}

function tombstoneIndex(list) {
  const map = new Map()
  for (const raw of Array.isArray(list) ? list : []) {
    const t = normalizePoolTombstone(raw)
    if (!t) continue
    map.set(`${t.providerCode}|${t.uidHash}`, t)
  }
  return map
}

/** 墓碑是否正好指向这枚账号的同一份凭据(指纹一致才允许删除,换新票绝不删) */
function tombstoneMatchesAccount(t, account) {
  if (!t) return false
  if (t.providerCode !== account.providerCode) return false
  if (t.uidHash !== poolTombstoneUidHash(account.uid)) return false
  return t.credFingerprint === credentialCoreFingerprint(account)
}

/** 取 core.refreshExpiresAt 的归一化值(老形状没有 core 时返回空串,保持既有行为)。 */
function coreRefreshExpiryOf(account) {
  const raw = account && typeof account === 'object' && account.payload ? account.payload : account
  const src = raw && typeof raw === 'object' ? raw : {}
  const meta = src.__sync && typeof src.__sync === 'object' ? src.__sync : {}
  const core = meta.core && typeof meta.core === 'object' ? meta.core : null
  return core ? normalizeExpiryForFingerprint(core.refreshExpiresAt) : ''
}

/**
 * 同步键:归属身份 + 平台 + uid 三元组。
 * ownerIdentity 缺省时退化为 ownerUserId 原值(向后兼容:不传 maps 且无 ownerEmail
 * 的旧导出形状,键与 2026-11-12 之前逐字相同)。
 */
export function accountSyncKey(account, ownerIdentity = null) {
  const a = normalizeSyncAccount(account)
  const owner = ownerIdentity || a.ownerIdentity || a.ownerEmail || a.ownerUserId || OPS_OWNER
  return `${owner}|${a.providerCode}|${a.uid}`
}

/**
 * 同步配对键 = 平台 + 上游 uid(归属不参与)。
 *
 * 数据库唯一索引 `(provider_code, uid)` 与导入器跨池闸门共同保证「同一上游账号全环境只养
 * 一条续期链」;旧键把归属拼进前缀会把同一条链在双端归属不同时拆成两条,导致每轮都报
 * 对侧缺失、推拉被跨池闸门静默 skipped,永远收敛不了(2026-12-28 实测 3 条每 2 分钟互推)。
 */
export function upstreamAccountKey(account) {
  const a = normalizeSyncAccount(account)
  return `${a.providerCode}|${a.uid}`
}

/**
 * 有效归属身份(2026-11-12 email 身份键收口):
 *   运营池(ownerUserId=null)⇒ 常量 'ops';
 *   优先 ownerEmail(导出器 LEFT JOIN users 取得);
 *   否则用本侧 ownerMap(id→email)翻译 ownerUserId;
 *   都翻译不出 ⇒ 原样 ownerUserId(旧行为,如 dev-anonymous 这类非 uuid 历史归属)。
 */
function ownerIdentityOf(a, sideMap) {
  if (!a.ownerUserId) return OPS_OWNER
  if (a.ownerEmail) return a.ownerEmail
  const mapped = sideMap && sideMap[a.ownerUserId]
  const email = typeof mapped === 'string' && mapped.trim() ? mapped.trim().toLowerCase() : null
  return email ?? a.ownerUserId
}

function parseTime(text) {
  if (!text) return 0
  const ms = Date.parse(text)
  return Number.isFinite(ms) ? ms : 0
}

/**
 * 计算两端差异,产出待推送/待拉回两份清单。
 *
 * @param {{local?: unknown[], prod?: unknown[], providers?: string[]|null,
 *          pullWindowDays?: number, nowMs?: number,
 *          ownerMaps?: {local?: Record<string,string>, prod?: Record<string,string>}|null}} input
 *   local/prod = 已归一化或原始形状的账号数组(每项须自带 providerCode),
 *   providers = 限定只同步这些平台(null/空 = 全部),
 *   pullWindowDays = 「仅生产有」视为新增的时效窗口(缺省 7 天),
 *   nowMs = 当前时刻(测试注入,缺省 Date.now()),
 *   ownerMaps = 各侧 users.id→email 对照表(2026-11-12 email 身份键):同一人两端 id 不同,
 *   键改用有效归属身份(优先 ownerEmail,其次 map 翻译)⇒ 不再判"仅一侧有"反复互推。
 * @returns {{
 *   toPush: Array<{account: object, key: string, reason: string}>,
 *   toPull: Array<{account: object, key: string, reason: string}>,
 *   toDeleteLocal: Array<{account: object, key: string, reason: string, tombstone: object}>,
 *   toDeleteProd: Array<{account: object, key: string, reason: string, tombstone: object}>,
 *   unchanged: Array<{key: string, providerCode: string, uid: string}>,
 *   conflicts: Array<{key: string, providerCode: string, uid: string, winner: 'local'|'prod', deltaMs: number}>,
 *   ownershipDrift: Array<{key: string, providerCode: string, uid: string, localOwner: string|null,
 *     prodOwner: string|null, localUpdatedAt: string, prodUpdatedAt: string}>,
 *   staleMissingLocal: Array<{key: string, providerCode: string, uid: string, updatedAt: string}>,
 *   stats: {localTotal: number, prodTotal: number, toPush: number, toPull: number,
 *           toDeleteLocal: number, toDeleteProd: number, unchanged: number, conflicts: number,
 *           ownershipDrift: number, staleMissingLocal: number, blockedPush: number},
 * }}
 */
export function planPoolSync({
  local = [],
  prod = [],
  providers = null,
  pullWindowDays = DEFAULT_PULL_WINDOW_DAYS,
  nowMs = Date.now(),
  ownerMaps = null,
  prodAuthoritativeProviders = [],
  localTombstones = [],
  prodTombstones = [],
} = {}) {
  const allow = Array.isArray(providers) && providers.length > 0 ? new Set(providers) : null
  const prodAuthoritative = new Set(
    Array.isArray(prodAuthoritativeProviders) ? prodAuthoritativeProviders : [],
  )
  const localSideMap = ownerMaps && ownerMaps.local ? ownerMaps.local : null
  const prodSideMap = ownerMaps && ownerMaps.prod ? ownerMaps.prod : null
  const mapLocal = new Map()
  const mapProd = new Map()

  const index = (list, map, sideMap) => {
    for (const raw of list) {
      const a = normalizeSyncAccount(raw)
      if (!a.uid || !a.providerCode) continue
      if (allow && !allow.has(a.providerCode)) continue
      // 配对键只看上游账号;归属写回账号对象,供双端比对与 groupForImport 落库翻译复用
      a.ownerIdentity = ownerIdentityOf(a, sideMap)
      map.set(upstreamAccountKey(a), a)
    }
  }
  index(local, mapLocal, localSideMap)
  index(prod, mapProd, prodSideMap)

  const toPush = []
  const toPull = []
  const toDeleteLocal = []
  const toDeleteProd = []
  const blockedPush = []
  const unchanged = []
  const conflicts = []
  const ownershipDrift = []
  const staleMissingLocal = []
  const prodTombIndex = tombstoneIndex(prodTombstones)
  const localTombIndex = tombstoneIndex(localTombstones)
  const windowMs = Math.max(0, Number(pullWindowDays) || 0) * 86_400_000
  const keys = new Set([...mapLocal.keys(), ...mapProd.keys()])

  for (const key of keys) {
    const l = mapLocal.get(key)
    const p = mapProd.get(key)
    const providerCode = (l ?? p).providerCode
    const uid = (l ?? p).uid

    const brokerManaged = (x) => {
      if (!x || x.providerCode !== 'minimax') return false
      const payload = x.payload && typeof x.payload === 'object' ? x.payload : x
      const sync = payload.__sync && typeof payload.__sync === 'object' ? payload.__sync : {}
      return sync.brokerManaged === true || payload.minimaxBrokerManaged === true
    }

    if (l && !p) {
      // 生产终端死号自动清理留下的删除墓碑:本地旧镜像与墓碑凭据核心指纹一致 ⇒ 清理本地;
      // 指纹不一致(本地已换新票)⇒ 不走墓碑,按正常补缺/生产权威规则处理,绝不误删新票。
      const pt = prodTombIndex.get(`${providerCode}|${poolTombstoneUidHash(l.uid)}`)
      if (tombstoneMatchesAccount(pt, l)) {
        toDeleteLocal.push({ account: l, key, reason: 'prod-tombstone', tombstone: pt })
        continue
      }
      // 生产侧 MiniMax 令牌代理（broker）托管的行只允许生产单写：本地镜像缺行时不得拿旧票复活推回生产。
      if (brokerManaged(l)) {
        blockedPush.push({ account: l, key, reason: 'broker-managed-missing-in-prod' })
      } else if (prodAuthoritative.has(providerCode)) {
        blockedPush.push({ account: l, key, reason: 'prod-authoritative-missing-in-prod' })
      } else {
        toPush.push({ account: l, key, reason: 'missing-in-prod' })
      }
      continue
    }
    if (!l && p) {
      // 本地终端死号墓碑(对称支持):生产仍有同一枚死票 ⇒ 清理生产旧镜像;新票不删。
      const lt = localTombIndex.get(`${providerCode}|${poolTombstoneUidHash(p.uid)}`)
      if (tombstoneMatchesAccount(lt, p)) {
        toDeleteProd.push({ account: p, key, reason: 'local-tombstone', tombstone: lt })
        continue
      }
      // 没有墓碑就无法区分「生产新增」与「本地已删」:只把窗口内的当新增拉回,
      // 更老的缺失一律记 stale(报告可见、不复活),否则删号会被另一端永久拉回来。
      const tp = parseTime(p.updatedAt)
      const isFresh = tp === 0 || nowMs - tp <= windowMs
      if (isFresh) {
        toPull.push({ account: p, key, reason: 'missing-in-local' })
      } else {
        staleMissingLocal.push({ key, providerCode, uid, updatedAt: p.updatedAt })
      }
      continue
    }

    // 同一上游账号双端归属不同:不互推不拉(跨池闸门会跳过,硬推只会每轮空转)。
    // 凭证需人工归并归属后由下一轮正常同步;先在此点名,避免静默丢同步。
    if (l.ownerIdentity !== p.ownerIdentity) {
      ownershipDrift.push({
        key,
        providerCode,
        uid,
        localOwner: l.ownerIdentity ?? null,
        prodOwner: p.ownerIdentity ?? null,
        localUpdatedAt: l.updatedAt,
        prodUpdatedAt: p.updatedAt,
      })
      continue
    }

    // MiniMax 令牌由生产侧代理单写并每分钟轮换：只要任一侧带 broker 托管标记，
    // 两侧有差异就一律以生产为准，绝不允许本地旧票覆盖生产新票（会消费掉轮换中的 refreshToken）。
    if (brokerManaged(l) || brokerManaged(p)) {
      if (credentialFingerprint(l) === credentialFingerprint(p) && l.enabled === p.enabled) {
        unchanged.push({ key, providerCode, uid })
      } else {
        toPull.push({ account: p, key, reason: 'broker-managed-prod-authoritative' })
      }
      continue
    }

    // 生产权威平台:两侧有差异一律以生产为准,禁止本地旧票/坏票推回生产。
    if (prodAuthoritative.has(providerCode)) {
      if (credentialFingerprint(l) === credentialFingerprint(p) && l.enabled === p.enabled) {
        unchanged.push({ key, providerCode, uid })
      } else {
        toPull.push({ account: p, key, reason: 'prod-authoritative' })
      }
      continue
    }

    // 两侧都存在:先比凭证指纹,相同即跳过(这是防止同步风暴的关键)
    if (credentialFingerprint(l) === credentialFingerprint(p)) {
      unchanged.push({ key, providerCode, uid })
      continue
    }

    // 同一枚票(同 token / refreshToken / token 到期)只差启停态或刷新令牌到期时间时:
    //   ① 启停不一致 → 停用优先,不受 updatedAt 新旧影响。立因(2026-12-28 实测):生产把已判死
    //      的豆包号停用后,本地旧行仍 enabled=true 且被本地请求刷新了 updatedAt ⇒ 每轮把生产
    //      重新启用、下一轮再拉回,72/71 来回翻烧饼。
    //   ② 启停一致但一端 refreshExpiresAt 缺失 → 用有的那一端补全,绝不让缺失值靠 updatedAt
    //      覆盖已有值(2026-12-28 实测:本地 API 处理请求只 bump updatedAt 不带该列,若按时间
    //      判胜会把生产的 refresh_expires_at 冲成 NULL;反向也会让本地永远学不到刷新到期时间)。
    // 只有「票变化」(新 token / 新 refreshToken / 新 token 到期)才允许按 updatedAt 竞争复活。
    if (credentialCoreFingerprint(l) === credentialCoreFingerprint(p)) {
      if (l.enabled !== p.enabled) {
        if (!l.enabled) {
          toPush.push({ account: l, key, reason: 'disabled-wins-local' })
        } else {
          toPull.push({ account: p, key, reason: 'disabled-wins-prod' })
        }
        continue
      }
      const lr = coreRefreshExpiryOf(l)
      const pr = coreRefreshExpiryOf(p)
      if (lr !== pr) {
        if (lr && !pr) {
          toPush.push({ account: l, key, reason: 'refresh-expiry-from-local' })
          continue
        }
        if (!lr && pr) {
          toPull.push({ account: p, key, reason: 'refresh-expiry-from-prod' })
          continue
        }
        // 两端都有且不同 → 落到下面按 updatedAt 新者胜(新刷新通常伴随新票或更新时间)
      }
    }

    const tl = parseTime(l.updatedAt)
    const tp = parseTime(p.updatedAt)
    if (tl > tp) {
      toPush.push({ account: l, key, reason: 'newer-local' })
      conflicts.push({ key, providerCode, uid, winner: 'local', deltaMs: tl - tp })
    } else if (tp > tl) {
      toPull.push({ account: p, key, reason: 'newer-prod' })
      conflicts.push({ key, providerCode, uid, winner: 'prod', deltaMs: tp - tl })
    } else {
      // 时间相等(含两端都没有 updatedAt 的旧数据):保留本地,不来回翻烧饼
      toPush.push({ account: l, key, reason: 'tie-keep-local' })
      conflicts.push({ key, providerCode, uid, winner: 'local', deltaMs: 0 })
    }
  }

  return {
    toPush,
    toPull,
    toDeleteLocal,
    toDeleteProd,
    blockedPush,
    unchanged,
    conflicts,
    ownershipDrift,
    staleMissingLocal,
    stats: {
      localTotal: mapLocal.size,
      prodTotal: mapProd.size,
      toPush: toPush.length,
      toPull: toPull.length,
      toDeleteLocal: toDeleteLocal.length,
      toDeleteProd: toDeleteProd.length,
      unchanged: unchanged.length,
      conflicts: conflicts.length,
      ownershipDrift: ownershipDrift.length,
      staleMissingLocal: staleMissingLocal.length,
      blockedPush: blockedPush.length,
    },
  }
}

/**
 * 把待落库清单按「归属 → 平台」两级分组,产出导入器能直接吃的批次。
 * 分组原因:导入器一次只接受一个 owner + 一个 providerCode,混批会把归属串台。
 *
 * 落库归属翻译(2026-11-12 email 身份键):两端 users.id 不同、email 相同 ⇒
 * 批次 owner 必须用**目标环境**的 id。传 targetMaps(email→目标环境 users.id)时:
 *   运营池(identity='ops')⇒ owner=null;
 *   个人池 ⇒ 用有效归属身份(email)反查目标 id;反查不到 ⇒ 该行**不进批次**,
 *   记入返回数组的 .skipped 由编排器点名(fail-closed:绝不静默落运营池/悬空归属)。
 * 不传 targetMaps ⇒ 保持旧行为(ownerUserId 原样透传,无 skipped)。
 *
 * @param {Array<{account: object}>} items
 * @param {Record<string,string>|null} [targetMaps] 目标环境 email→users.id 反查表
 * @returns {Array<{ownerUserId: string|null, providerCode: string, accounts: object[]}>
 *          & {skipped?: Array<{providerCode: string, uid: string, reason: string}>}}
 */
export function groupForImport(items, targetMaps = null) {
  const buckets = new Map()
  const skipped = []
  const emailToTargetId =
    targetMaps && typeof targetMaps === 'object'
      ? new Map(
          Object.entries(targetMaps)
            .filter(([, id]) => typeof id === 'string' && id)
            .map(([email, id]) => [String(email).trim().toLowerCase(), id]),
        )
      : null
  for (const item of items) {
    const raw = item && typeof item === 'object' && item.account ? item.account : item
    const a = normalizeSyncAccount(raw)
    const identity = a.ownerIdentity || a.ownerEmail || a.ownerUserId || OPS_OWNER
    let targetOwner
    if (identity === OPS_OWNER) {
      targetOwner = null
    } else if (!emailToTargetId) {
      targetOwner = a.ownerUserId
    } else {
      const translated = emailToTargetId.get(String(identity).toLowerCase())
      if (!translated) {
        skipped.push({ providerCode: a.providerCode, uid: a.uid, reason: 'owner 无法在目标环境解析' })
        continue
      }
      targetOwner = translated
    }
    const bucketKey = `${targetOwner ?? OPS_OWNER}|${a.providerCode}`
    if (!buckets.has(bucketKey)) {
      buckets.set(bucketKey, { ownerUserId: targetOwner, providerCode: a.providerCode, accounts: [] })
    }
    // 落库载荷必须是**平台原生载荷**(normalize 把它保在 payload 里),不能是归一化后的
    // 元数据对象 —— 否则导入器会看到 {uid,name,payload:{accessToken}} 而报"缺少 accessToken"
    // (2026-11-11 实测:minimax/doubao/codearts/zcode/loomy 八条因此全被拒收)。
    const src = a.payload && typeof a.payload === 'object' ? a.payload : raw
    const {
      __sync: _dropSync,
      __normalized: _dropMarker,
      updatedAt: _dropUpdatedAt,
      ownerUserId: _dropOwner,
      providerCode: _dropProvider,
      ...native
    } = src && typeof src === 'object' ? src : {}
    void _dropSync
    void _dropMarker
    void _dropUpdatedAt
    void _dropOwner
    void _dropProvider
    // 会话条目型平台(豆包/loomy)的导入映射不产 expiresAt,但导出 core 里带着到期时刻;
    // 不把 core 到期时间带进原生载荷,导入落库会写成 NULL ⇒ 双端指纹永远差一个到期字段,
    // 每轮互相覆盖(2026-12-28 实测 Doubao 行 2 分钟一次推拉)。原生已有时不覆盖。
    const coreExpiry = src?.__sync?.core?.tokenExpiresAt
    if (native.expiresAt === undefined && typeof coreExpiry === 'string' && coreExpiry) {
      native.expiresAt = coreExpiry
    }
    const coreRefreshExpiry = src?.__sync?.core?.refreshExpiresAt
    if (
      native.refreshTokenExpiresAt === undefined &&
      typeof coreRefreshExpiry === 'string' &&
      coreRefreshExpiry
    ) {
      native.refreshTokenExpiresAt = coreRefreshExpiry
    }
    // 停用态只存在于 __sync.enabled,原生载荷本身不带该字段;剥掉 __sync 后若不回填,
    // 导入器会按缺省 true 重新启用 —— 生产停用的死号每轮同步都被拉回本地并来回翻烧饼。
    native.enabled = a.enabled
    buckets.get(bucketKey).accounts.push(native)
  }
  const out = [...buckets.values()]
  out.skipped = skipped
  return out
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
