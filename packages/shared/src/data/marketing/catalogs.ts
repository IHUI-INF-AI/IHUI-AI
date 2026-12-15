// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官网营销四页的「结构数据」单一真相源(2026-12-14 立)。
 *
 * 为什么下沉到这里:web 侧原本把卡片清单散写在四个 Content 组件里(带 lucide 组件),
 * RN(App)端要做同内容的原生屏,若各写一份必然漂移。这里只放与平台无关的部分 ——
 * 条目顺序、词包键、外链地址、图标名字符串;真正的图标组件由各端用 iconName 映射,
 * 文案由各端从 `@ihui/i18n` 的 products/services/sponsor/affiliates 命名空间取。
 */

/** 图标名字符串(id 与 lucide-react / lucide-react-native 同名),端内按名字映射组件。 */
export type MarketingIconName =
  | 'FileText'
  | 'Package'
  | 'BookOpen'
  | 'Code2'
  | 'GraduationCap'
  | 'Wrench'
  | 'Server'
  | 'Phone'
  | 'Heart'
  | 'Sparkles'
  | 'Users'
  | 'Rocket'
  | 'Code'
  | 'Medal'
  | 'Gem'
  | 'Trophy'
  | 'Bot'
  | 'Brain'
  | 'Cloud'
  | 'Database'
  | 'Boxes'
  | 'Activity'
  | 'MousePointerClick'

/** 数字产品商店 6 张卡:词包键为 `products.cards.<id>.*`。 */
export interface MarketingProduct {
  id: number
  iconName: MarketingIconName
  popular: boolean
}

export const MARKETING_PRODUCTS: readonly MarketingProduct[] = [
  { id: 1, iconName: 'FileText', popular: false },
  { id: 2, iconName: 'Package', popular: true },
  { id: 3, iconName: 'BookOpen', popular: false },
  { id: 4, iconName: 'Code2', popular: false },
  { id: 5, iconName: 'GraduationCap', popular: false },
  { id: 6, iconName: 'Wrench', popular: false },
]

/** 商务咨询/购买的联系邮箱(营销页所有「购买/赞助/咨询」入口的统一收件人)。 */
export const MARKETING_SALES_EMAIL = 'lizong@aizhs.top'

export interface MarketingServiceCard {
  key: string
  iconName: MarketingIconName
}

/** 专业服务 4 张卡:词包键为 `services.cards.<key>.*`。 */
export const MARKETING_SERVICE_CARDS: readonly MarketingServiceCard[] = [
  { key: 'deployment', iconName: 'Server' },
  { key: 'training', iconName: 'GraduationCap' },
  { key: 'custom', iconName: 'Code2' },
  { key: 'consulting', iconName: 'Phone' },
]

/** 专业服务页「已服务客户」三个数字(与 web 同源,改这里两端同动)。 */
export const MARKETING_SERVICE_PROOF: readonly {
  value: number
  suffix: string
  labelKey: string
}[] = [
  { value: 120, suffix: '+', labelKey: 'socialProof.clients' },
  { value: 86, suffix: '+', labelKey: 'socialProof.deployments' },
  { value: 98, suffix: '%', labelKey: 'socialProof.satisfaction' },
]

/** 常见问题条数上限:词包 `services.faq.items` 是按数组存的,两端都只渲染前 N 条。 */
export const MARKETING_SERVICE_FAQ_COUNT = 6

export interface MarketingSponsorReason {
  key: string
  iconName: MarketingIconName
}

/** 为什么赞助 4 条:词包键为 `sponsor.<key>Title` / `sponsor.<key>Desc`。 */
export const MARKETING_SPONSOR_REASONS: readonly MarketingSponsorReason[] = [
  { key: 'reasonOpen', iconName: 'Code' },
  { key: 'reasonFast', iconName: 'Rocket' },
  { key: 'reasonCommunity', iconName: 'Users' },
  { key: 'reasonIndependence', iconName: 'Sparkles' },
]

export interface MarketingSponsorTier {
  id: string
  iconName: MarketingIconName
  accent: boolean
}

/** 赞助等级 5 档:词包键为 `sponsor.tiers.<id>.{name,price,feature1..3}`。 */
export const MARKETING_SPONSOR_TIERS: readonly MarketingSponsorTier[] = [
  { id: 'bronze', iconName: 'Medal', accent: false },
  { id: 'silver', iconName: 'Medal', accent: false },
  { id: 'gold', iconName: 'Medal', accent: true },
  { id: 'platinum', iconName: 'Gem', accent: false },
  { id: 'diamond', iconName: 'Trophy', accent: false },
]

/**
 * 赞助页两个收捐入口。
 *
 * 原样照抄 web `apps/web/app/(main)/sponsor/SponsorContent.tsx` 的两个常量:
 * PayPal 的 business 参数是真实收款账号,只做搬家、不做「顺手统一邮箱」——
 * 改了等于把捐款打到另一个账号。
 */
export const MARKETING_KOFI_URL = 'https://ko-fi.com/ihuiai'
export const MARKETING_PAYPAL_URL =
  'https://www.paypal.com/donate/?business=ok502319984@gmail.com&item_name=IHUI+AI+Donation&currency_code=USD'

export interface MarketingAffiliate {
  id: number
  iconName: MarketingIconName
  url: string
}

/**
 * 推荐资源 10 条:只给各平台官方入口,不挂未获授权的返佣参数(ref=ihui-ai 之类)。
 * 词包键为 `affiliates.cards.<id>.{name,desc,reason}`。
 */
export const MARKETING_AFFILIATES: readonly MarketingAffiliate[] = [
  { id: 1, iconName: 'Bot', url: 'https://openai.com/' },
  { id: 2, iconName: 'Brain', url: 'https://anthropic.com/' },
  { id: 3, iconName: 'Sparkles', url: 'https://ai.google/' },
  { id: 4, iconName: 'Cloud', url: 'https://vercel.com/' },
  { id: 5, iconName: 'Server', url: 'https://railway.app/' },
  { id: 6, iconName: 'Database', url: 'https://supabase.com/' },
  { id: 7, iconName: 'Boxes', url: 'https://pinecone.io/' },
  { id: 8, iconName: 'Activity', url: 'https://smith.langchain.com/' },
  { id: 9, iconName: 'MousePointerClick', url: 'https://cursor.com/' },
  { id: 10, iconName: 'Code', url: 'https://github.com/features/copilot/' },
]

/** 生成 `mailto:` 购买链接(标题随语言,所以由调用方传入已翻译的标题)。 */
export function marketingMailto(subject: string): string {
  return `mailto:${MARKETING_SALES_EMAIL}?subject=${encodeURIComponent(subject)}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
