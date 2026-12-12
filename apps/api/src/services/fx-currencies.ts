// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 参考汇率币种元数据（2026-12-12 立）。
 *
 * 背景：接口原先只回 `USD`/`CNY` 这类代码，前端要显示“美元/欧元/日元”只能各写一份映射；
 * 小数位也不统一（JPY/KRW 通常 0 位，IDR/VND 金额很大）。这里做成唯一真相源，
 * API、api-client、Web、移动端都从这里取，避免三端漂移。
 *
 * 纪律：这里只服务**展示与参考换算**，不构成交易报价，也不参与扣费。
 */

export interface FxCurrencyMeta {
  /** ISO 4217 代码；USDT 是稳定币代码，不是 ISO 法币 */
  code: string
  /** 中文名，界面直接可用 */
  nameZh: string
  /** 英文名，给非中文界面/日志用 */
  nameEn: string
  /** 展示符号；没有通用符号时回退代码 */
  symbol: string
  /** 展示小数位；仅影响格式化，不影响后端计算 */
  decimals: number
  /** true = 稳定币，不是法币 */
  stablecoin?: boolean
}

export const FX_CURRENCY_META: Record<string, FxCurrencyMeta> = {
  USD: { code: 'USD', nameZh: '美元', nameEn: 'US Dollar', symbol: '$', decimals: 2 },
  CNY: { code: 'CNY', nameZh: '人民币', nameEn: 'Chinese Yuan', symbol: '¥', decimals: 2 },
  EUR: { code: 'EUR', nameZh: '欧元', nameEn: 'Euro', symbol: '€', decimals: 2 },
  GBP: { code: 'GBP', nameZh: '英镑', nameEn: 'British Pound', symbol: '£', decimals: 2 },
  JPY: { code: 'JPY', nameZh: '日元', nameEn: 'Japanese Yen', symbol: '¥', decimals: 0 },
  HKD: { code: 'HKD', nameZh: '港币', nameEn: 'Hong Kong Dollar', symbol: 'HK$', decimals: 2 },
  KRW: { code: 'KRW', nameZh: '韩元', nameEn: 'South Korean Won', symbol: '₩', decimals: 0 },
  AUD: { code: 'AUD', nameZh: '澳元', nameEn: 'Australian Dollar', symbol: 'A$', decimals: 2 },
  CAD: { code: 'CAD', nameZh: '加元', nameEn: 'Canadian Dollar', symbol: 'C$', decimals: 2 },
  SGD: { code: 'SGD', nameZh: '新加坡元', nameEn: 'Singapore Dollar', symbol: 'S$', decimals: 2 },
  CHF: { code: 'CHF', nameZh: '瑞士法郎', nameEn: 'Swiss Franc', symbol: 'CHF', decimals: 2 },
  THB: { code: 'THB', nameZh: '泰铢', nameEn: 'Thai Baht', symbol: '฿', decimals: 2 },
  MYR: {
    code: 'MYR',
    nameZh: '马来西亚林吉特',
    nameEn: 'Malaysian Ringgit',
    symbol: 'RM',
    decimals: 2,
  },
  RUB: { code: 'RUB', nameZh: '俄罗斯卢布', nameEn: 'Russian Ruble', symbol: '₽', decimals: 2 },
  INR: { code: 'INR', nameZh: '印度卢比', nameEn: 'Indian Rupee', symbol: '₹', decimals: 2 },
  BRL: { code: 'BRL', nameZh: '巴西雷亚尔', nameEn: 'Brazilian Real', symbol: 'R$', decimals: 2 },
  ZAR: { code: 'ZAR', nameZh: '南非兰特', nameEn: 'South African Rand', symbol: 'R', decimals: 2 },
  AED: { code: 'AED', nameZh: '阿联酋迪拉姆', nameEn: 'UAE Dirham', symbol: 'د.إ', decimals: 2 },
  SAR: { code: 'SAR', nameZh: '沙特里亚尔', nameEn: 'Saudi Riyal', symbol: '﷼', decimals: 2 },
  TRY: { code: 'TRY', nameZh: '土耳其里拉', nameEn: 'Turkish Lira', symbol: '₺', decimals: 2 },
  MXN: { code: 'MXN', nameZh: '墨西哥比索', nameEn: 'Mexican Peso', symbol: 'Mex$', decimals: 2 },
  IDR: { code: 'IDR', nameZh: '印尼盾', nameEn: 'Indonesian Rupiah', symbol: 'Rp', decimals: 0 },
  PHP: { code: 'PHP', nameZh: '菲律宾比索', nameEn: 'Philippine Peso', symbol: '₱', decimals: 2 },
  VND: { code: 'VND', nameZh: '越南盾', nameEn: 'Vietnamese Dong', symbol: '₫', decimals: 0 },
  NZD: {
    code: 'NZD',
    nameZh: '新西兰元',
    nameEn: 'New Zealand Dollar',
    symbol: 'NZ$',
    decimals: 2,
  },
  USDT: {
    code: 'USDT',
    nameZh: '泰达币',
    nameEn: 'Tether USDt',
    symbol: '₮',
    decimals: 2,
    stablecoin: true,
  },
}

/** 主要法币（不含 USDT），顺序即前端下拉顺序 */
export const FX_FIAT_CURRENCIES = Object.keys(FX_CURRENCY_META).filter(
  (code) => code !== 'USDT',
) as readonly string[]

/** 全部参考币种（法币 + USDT） */
export const SUPPORTED_FX_CURRENCIES = Object.keys(FX_CURRENCY_META) as readonly string[]

/** 给接口/客户端复制的安全副本，避免调用方改到模块常量 */
export function listFxCurrencies(): FxCurrencyMeta[] {
  return SUPPORTED_FX_CURRENCIES.map((code) => {
    const meta = FX_CURRENCY_META[code]!
    return { ...meta, stablecoin: Boolean(meta.stablecoin) }
  })
}

/** 代码归一 + 合法性判断；不合法返回 null */
export function normalizeFxCode(value: string): string | null {
  const code = value.trim().toUpperCase()
  return SUPPORTED_FX_CURRENCIES.includes(code) ? code : null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
