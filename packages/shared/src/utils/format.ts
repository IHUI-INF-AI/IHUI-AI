// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export type FileSizeUnit = 'B' | 'KB' | 'MB' | 'GB' | 'TB'

/** 文件大小展示选项：可锁定单位（表单/工具提示固定显示 KB）并注入各语言单位文案。 */
export interface FormatFileSizeOptions {
  fixedUnit?: FileSizeUnit
  unitLabels?: Partial<Record<FileSizeUnit, string>>
}

/**
 * 格式化文件大小（1024 进制，保留 1 位小数，单位 B/KB/MB/GB/TB）。
 * 固定单位与本地化单位串都经本出口，调用点不再手写 /1024 换算。
 */
export function formatFileSize(bytes: number, options?: FormatFileSizeOptions): string {
  const k = 1024
  const sizes: FileSizeUnit[] = ['B', 'KB', 'MB', 'GB', 'TB']
  const labelOf = (unit: FileSizeUnit) => options?.unitLabels?.[unit] ?? unit
  if (options?.fixedUnit) {
    const fixedIndex = sizes.indexOf(options.fixedUnit)
    return `${(bytes / Math.pow(k, fixedIndex)).toFixed(1)} ${labelOf(options.fixedUnit)}`
  }
  if (bytes < 1024) return `${bytes} ${labelOf('B')}`
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1)
  // noUncheckedIndexedAccess 下 sizes[i] 推断为 FileSizeUnit | undefined；i 已由 min 夹在 [0, length-1] 内，兜底 'B' 只为消类型
  const unit: FileSizeUnit = sizes[i] ?? 'B'
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${labelOf(unit)}`
}

/**
 * 格式化目标达成耗时（ms → 语言中立的紧凑时长，如 2h 5m / 3m 20s / 45s）。
 * Web 与移动端目标卡共用，避免两端各写一份。
 */
export function formatGoalDuration(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000))
  const min = Math.floor(sec / 60)
  const h = Math.floor(min / 60)
  if (h > 0) return `${h}h ${min % 60}m`
  if (min > 0) return `${min}m ${sec % 60}s`
  return `${sec}s`
}

/**
 * 格式化价格（分 → 元，保留 2 位小数）。
 */
export function formatPrice(cents: number): string {
  if (!cents || isNaN(cents)) return '0.00'
  return (Number(cents) / 100).toFixed(2)
}

/**
 * 格式化智汇值（1 元 = 100 智汇值，账内 1 单位整数即 1 智汇值）。
 * 智汇值账户字段名虽沿用 cents，但自 2026-12-21 起账内 1 分即 1 智汇值，展示不再除以 100；
 * 账内余额与流水都是整数，统一直接显示整数，不补 `.00`。
 */
export function formatZhihui(points: number | null | undefined): string {
  const v = Number(points ?? 0)
  if (!Number.isFinite(v)) return '0'
  return String(Math.round(v))
}

/** 带正负号的智汇值（流水用，账内整数，不补 `.00`）。 */
export function formatZhihuiSigned(points: number | null | undefined): string {
  const v = Number(points ?? 0)
  if (!Number.isFinite(v)) return '+0'
  const rounded = Math.round(v)
  return `${rounded >= 0 ? '+' : '-'}${Math.abs(rounded)}`
}

/**
 * 格式化金额（千分位 + 2 位小数）。
 */
export function formatMoney(amount: number): string {
  return Number(amount || 0)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/**
 * 格式化价格（分 → 元，千分位 + 2 位小数）。
 *
 * 立因（2026-12-11，守门 R15 补漏）：`(priceCents / 100).toLocaleString()` 是分转元的
 * 第二种写法，R15 的正则只抓 `.toFixed(2)` 那一支，这条后门能整块绕过"分转元只有一个出口"。
 * 它与 `.toFixed(2)` 的差别只在千分位（1,234.56 vs 1234.56），所以单列一个出口而不是
 * 强行并进 formatPrice（并进去会丢千分位，用户可读性反而变差）。
 *
 * 为什么不直接用 `toLocaleString()`：它随设备/系统 locale 变 —— 德语环境输出 `1.234,56`、
 * 法语环境输出 `1 234,56`，同一个 `¥` 金额在不同手机上长得不一样，三端对账永远对不齐。
 * 这里固定逗号千分位 + 点小数，全端同形。
 */
export function formatPriceGrouped(cents: number): string {
  if (!isFinite(cents)) return '0.00'
  return formatMoney(Number(cents) / 100)
}

/**
 * 手机号脱敏:13812345678 → 138****4567。
 * XUI-036:先归一化(+86 / 空格 / 短横线都剥掉)再脱敏;非 11 位本地号保持原串,
 * 不把 `+86 138...` 这种常见写法整串透出。
 */
export function formatPhone(phone: string): string {
  const raw = String(phone ?? '')
  const digits = raw.replace(/\D/g, '')
  const local =
    digits.length === 13 && digits.startsWith('86')
      ? digits.slice(2)
      : digits.length === 11
        ? digits
        : ''
  if (!local) return raw
  return `${local.slice(0, 3)}****${local.slice(7)}`
}

/**
 * 格式化 token 数为人类可读字符串(如 32K / 128K / 1M / 2M)。
 *
 * 单一来源:@ihui/shared/utils(2026-07-25 立,从 @ihui/api-client 迁入)。
 * api-client 的同名函数保留作为向后兼容 re-export,新代码应优先从 @ihui/shared/utils 导入。
 *
 * BUG-28④:K/M 两支统一「四舍五入到 1 位小数」口径 —— K 支旧用 toFixed(0) 会把
 * 1500 进成 "2K"、999999 进成 "1000K" 这类畸形值。单位切换按四舍五入后的 K 值判定,
 * 达到 1000K 就升到 M 单位,不产出 "1000K";M 支同样归一,999999 → "1M"。
 */
function formatUnitValue(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function formatTokenCount(tokens: number): string {
  const k = tokens / 1_000
  // 四舍五入后达到 1000K ⇒ 用 M 单位(避免 "1000K" 畸形值,与 M 支口径一致)
  if (Math.round(k * 10) / 10 >= 1_000) {
    return `${formatUnitValue(tokens / 1_000_000)}M`
  }
  if (tokens >= 1_000) {
    return `${formatUnitValue(k)}K`
  }
  return String(tokens)
}

/** 官方二进制上下文档(KiB):256K=262144、128K=131072、32K=32768 */
const BINARY_CONTEXT_K = new Set([8, 16, 32, 64, 128, 192, 256, 384, 512, 768])

/**
 * 上下文窗口标签(唯一出口):与模型选择器、状态栏、用量环共用。
 *
 * 不能直接用 `formatTokenCount`:262144 按十进制会写成 262.1K,而官方叫 256K;
 * 但 256000 这类十进制档又必须写成 256K。因此只有落在官方二进制档上才按 1024 换算。
 */
export function formatContextWindow(tokens: number | null | undefined): string {
  if (typeof tokens !== 'number' || !Number.isFinite(tokens) || tokens <= 0) return '—'
  if (tokens >= 1_000_000) {
    const millions = Math.floor((tokens / 1_000_000) * 10) / 10
    return `${millions.toFixed(1).replace(/\.0$/, '')}M`
  }
  const kib = tokens / 1024
  const roundedKib = Math.round(kib)
  if (BINARY_CONTEXT_K.has(roundedKib) && Math.abs(kib - roundedKib) < 0.5) return `${roundedKib}K`
  return `${Math.floor(tokens / 1000)}K`
}

/**
 * 格式化金额(空值返回 fallback,默认 '—';千分位 + 2 位小数)。
 * 跨端统一:mobile-rn 6 screens + UserInfoCard 共用。
 * IncomeScreen 等需空值返回 '0.00' 的场景,传 fallback = '0.00'。
 */
export function formatAmount(n: number | string | undefined | null, fallback = '—'): string {
  // XUI-036:空串不是 0。旧实现 `Number('') === 0` 会把"没有金额"渲染成 0.00,
  // 和"实付 0 元"混为一体;空值一律走 fallback。
  if (n === undefined || n === null) return fallback
  if (typeof n === 'string' && n.trim() === '') return fallback
  const num = typeof n === 'string' ? Number(n) : n
  if (typeof num !== 'number' || isNaN(num)) return fallback
  return num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * 中文金额格式化(≥10000→'X.XX万',≥100000000→'X.XX亿',其他→向下取整的数字字符串)。
 * 跨端统一:mobile-rn/UserInfoCard + miniapp-taro/time.ts 共用(采用 mobile-rn 版本,支持亿)。
 * 实现依据 mobile-rn/UserInfoCard.tsx 原始逻辑(parseFloat + Math.floor),miniapp-taro 旧版不支亿,统一升级。
 */
export function formatTokenValue(value: number | string | undefined): string {
  if (value === undefined || value === null || value === '') return '0'
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (isNaN(num)) return '0'
  if (num >= 100000000) return `${(num / 100000000).toFixed(2)}亿`
  if (num >= 10000) return `${(num / 10000).toFixed(2)}万`
  return String(Math.floor(num))
}

/**
 * 格式化时长(秒 → HH:MM:SS,跨端统一:mobile-rn/LiveHostScreen + miniapp-taro/live/host 共用)。
 */
export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}

/**
 * 倒计时秒数 → `m:ss`(不补小时位;配对码有效期、剩余时间一类短倒计时用)。
 *
 * 立因(2026-12-13):`packages/app` 与 `apps/mobile-rn` 两版 DevicesScreen
 * 各写一份 `mmss`,逐字相同。与 formatDuration 的分工:这边不补零到小时位、
 * 分钟位也不补零(`1:05`),用于 60 分钟以内的连续读秒;超过一小时的
 * 时长走 formatDuration。
 *
 * 非法值(负数 / NaN)钳到 `0:00`:倒计时算错不能把 `-1:-5` 印到界面上。
 */
export function formatMmSs(sec: number): string {
  const total = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * 人民币展示(分 → `¥12.00`),非法值与负数一律回落 `¥0.00`。
 *
 * 立因(2026-12-13):AgentCard / CourseCard / VipCard 三张卡片各抄了一份
 * `if (!Number.isFinite(cents) || cents < 0) return '¥0.00'; return `¥${formatPrice(cents)}``,
 * 一字不差三份。符号位置与非法值兜底属于展示口径,散在三处必然漂(一处忘了判负数,
 * 用户就会看到 `¥-0.01`)。分转元本身仍只走 formatPrice 一条出口。
 */
export function formatPriceCny(cents: number): string {
  if (!Number.isFinite(cents) || cents < 0) return '¥0.00'
  return `¥${formatPrice(cents)}`
}

/**
 * 课程/商品价签(元 → `¥199.00`),免费档交调用方文案。
 *
 * 立因(2026-12-13):CourseTabScreen 与 MoreCourseScreen 各写一份
 * `if (isFree || price <= 0) return '免费'; return `¥${price.toFixed(2)}``,逐字相同。
 * 两处都把中文「免费」写死 —— 两屏都收 `t`,英文用户会看到「¥0.00 / 免费」混排。
 * 本函数把免费文案交回调用方(`t('common.free')`),价格口径只留一条。
 *
 * 与 {@link formatPriceCny} 的分工:**那个收「分」(支付通道口径),本函数收「元」**
 * (课程表价签口径)。两者不能互换 —— 把元当分传会让 199 元的课显示成 `¥1.99`。
 *
 * 非法值(NaN/Infinity)与 0 一律按免费处理:宁可显示「免费」,也不把 `¥NaN` 印在价签上。
 */
export function formatYuanOrFree(price: number, isFree: boolean, freeLabel: string): string {
  if (isFree || !Number.isFinite(price) || price <= 0) return freeLabel
  return `¥${price.toFixed(2)}`
}

/**
 * 元金额「整元不补零」展示:`199` → `199`、`199.5` → `199.50`、非法 → `0`。
 *
 * 立因(2026-12-13):`ConfirmPurchasePopUp` 与 `HandPlatePops` 各写一份
 * `if (!Number.isFinite(price)) return '0'; return price % 1 === 0 ? String(price) : price.toFixed(2)`,
 * 一字不差。两处都是「价签里已经自带 ¥,不想再看到 199.00 那两位零」的口径。
 *
 * 与三个邻近出口的分工(容易混,测试里钉死):
 *   formatYuanCny     —— 收「元」,带 ¥ 与两位小数
 *   formatPriceCny    —— 收「分」,带 ¥ 与两位小数
 *   本函数            —— 收「元」,**不带 ¥**,整元省掉小数位
 *
 * 非法值回落 `'0'` 而不是 `'¥NaN'`:调用方会自己拼 ¥,给它一个纯数字串才安全。
 */
export function formatYuanAmount(yuan: number): string {
  if (!Number.isFinite(yuan)) return '0'
  return yuan % 1 === 0 ? String(yuan) : yuan.toFixed(2)
}

/**
 * 人民币展示(元 → `¥12.00`),非法值与负数一律回落 `¥0.00`。
 *
 * 与 {@link formatPriceCny} 是同一件事的两个入参口径:**本函数收「元」,
 * formatPriceCny 收「分」**。把元当分传会让 199 元的商品显示成 `¥1.99`;
 * 反过来把分当元传会放大 100 倍。测试里有一对照例钉住这条边界。
 *
 * 立因(2026-12-13):`ConfirmPurchasePopUp` 本地 `formatPrice(price)` 就是这一套
 * (`¥` + toFixed(2) + 非法兜底),它同时还需要一个「整元省零」的同族(见
 * {@link formatYuanAmount}) —— 两个函数收同一份元价,散在组件里迟早漂。
 */
export function formatYuanCny(yuan: number): string {
  if (!Number.isFinite(yuan) || yuan < 0) return '¥0.00'
  return `¥${yuan.toFixed(2)}`
}

/**
 * 窄空间数字缩写(12000 → `1.2w` / 1200 → `1.2k`),卡片角标专用。
 *
 * 立因(2026-12-13):AgentCard / CourseCard 各抄一份,一字不差。
 * 与 formatTokenValue 的 `1.20万 / 1.00亿` 是**两个口径**,不要互换 ——
 * 本函数服务卡片右上角那种只有几个字符宽的角标,`万` 字会把行撑开;
 * 正文/详情类的数字仍用 formatTokenValue 的中文口径。
 */
export function formatCompactCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0'
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
