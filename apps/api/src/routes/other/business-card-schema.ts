// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { BUSINESS_CARD_TEMPLATES } from '@ihui/types'
import { z } from 'zod'

// 名片写入口的唯一 schema：路由与单测共用，避免“前端有字段、后端悄悄 strip”。
// 手机号:支持 +86 11 位 / 国际格式 7-20 位数字
export const phoneRegex = /^\+?[0-9]{7,20}$/

// 空字符串/null 归一为 undefined,使 optional 校验生效(避免 '' 触发 email/phone 格式错误)
export const optionalNonEmpty = (schema: z.ZodString) =>
  z.transform((v) => (v === '' || v === null ? undefined : v)).pipe(schema.optional())

export const businessCardCreateSchema = z.object({
  name: z.string().min(1, '名称不能为空').max(100, '名称不超过 100 字符'),
  title: z.string().max(100).optional(),
  company: z.string().max(200).optional(),
  phone: optionalNonEmpty(z.string().max(20).regex(phoneRegex, '手机号格式不正确')),
  email: optionalNonEmpty(z.string().max(200).email({ message: '邮箱格式不正确' })),
  wechat: optionalNonEmpty(z.string().max(100)),
  address: optionalNonEmpty(z.string().max(300)),
  avatar: z.string().max(500).optional(),
  intro: z.string().max(2000).optional(),
  template: z.enum(BUSINESS_CARD_TEMPLATES).optional(),
  qrCode: z.string().max(500).optional(),
  isPublic: z.boolean().optional(),
})

export type BusinessCardCreateInput = z.infer<typeof businessCardCreateSchema>
