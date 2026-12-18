// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

<<<<<<<< HEAD:apps/web/app/(main)/community/plaza/helpers.ts
import { apiOrThrow } from '@/lib/api'
========
'use client'
import type React from 'react'
import { useTranslations } from 'next-intl'
import {} from 'lucide-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DatePicker } from '@/components/form/DatePicker'
>>>>>>>> origin/main:apps/web/app/(main)/admin/agent-task/AgentTaskFilter.tsx

export const PREVIEW_SIZE = 6

/**
 * 广场首屏失败分支走单源出口 `apiOrThrow`(`@/lib/api`;守门 135 的唯一出口,
 * 本文件手抄壳已于 2026-10-22 批 2 收编进该单源,抛出 Error 仍带 `status`)。
 *
 * 旧写法 `throw new Error(r.error)` 只取 message,把 ApiResult 失败分支自带的
 * `status` / `errorCode` 丢掉 —— 而 `toUserFriendlyMessage` 的判序是
 * errorCode → HTTP status → 文案正则,前两档一丢,401 的 "Invalid or expired token"
 * 只能落到参数类正则 `/invalid|missing|required/`,用户看到「提交的信息有误,请检查后重试」
 * (即 PROJECT_PLAN 实拍「广场 tab 一进即弹错误框」那一型)。RN 侧同一处已按该出口收口
 * (`apps/mobile-rn/src/screens/PlazaScreen.tsx`),web 侧此前仍是被丢身份的形态。
 *
 * 2026-10-01 补:该出口同时承载 POST(发布页 `/community/plaza/new` 提交)。立因是本页族里曾另有一份
 * 手搓的 `api()`(见 `new/page.tsx` 旧第 25 行 `throw new Error(r.error)`),POST 与 GET 各走
 * 一份 ⇒ 修一处留一处;真机实测(本机 8801/8802 起服务后 Playwright 打 /community/plaza/new 提交)
 * 上屏的是服务端原文 "CSRF 令牌缺失或无效" / 会话过期时是英文 "Authentication required",
 * 而带 status 的身份在这一步被丢掉,再走文案判序就没有第二档可救。故 GET/POST 合并为本文件
 * 唯一一份 `api()`,调用方只传 options,不再各自手搓。
 */
export { apiOrThrow as api }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
