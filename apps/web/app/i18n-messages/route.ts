// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 切页补词接口(2026-12-14 立,替代"切页拉整本词库")。
 *
 * 旧行为:i18n-provider 在 pathname 变化时 `import('@ihui/i18n/messages/web/zh-CN.json')`,
 * 把 1.01MB 整本词库当客户端 chunk 下载(生产实测该 chunk 约 999KB,一次切页就付)。
 * 新行为:只向本接口要"目标路由的切片"(几十 KB),合并进已就位的词库;
 * 真缺键(MISSING_MESSAGE)才回落到整本兜底 —— 兜底逻辑在 provider 里没动。
 *
 * 切片口径与服务端首帧同源(@/i18n/route-messages):首帧用 sliceRouteMessages(含壳级 CORE),
 * 切页用 sliceNavMessages(只发本页新增的命名空间 —— 壳级词库客户端首帧已持有,重发纯浪费)。
 * 因此首帧能渲染的键,切页也一定拿得到。
 * 映射不到的路由返回 messages=null,由客户端沿用旧的整本加载(行为不退化)。
 *
 * 为什么挂在 `/i18n-messages` 而不是 `/api/i18n/slice`:
 * 生产的 `/api/*` 由边缘/nginx 直连 8802(api 进程),Next 的 route handler 根本收不到;
 * 换到不带 `/api` 前缀的独立路径才真正落到 web 进程。
 */

import { NextResponse, type NextRequest } from 'next/server'
import type { AbstractIntlMessages } from 'next-intl'
import { sliceNavMessages } from '@/i18n/route-messages'
import { loadLocaleMessages } from '@/i18n/locale-messages.server'
import { DEFAULT_LOCALE, isSupportedLocale, type LocaleCode } from '@/lib/locale-cookie'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams
  const rawLocale = params.get('locale') ?? DEFAULT_LOCALE
  const locale: LocaleCode = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const path = params.get('path') ?? '/'

  const bundle = await loadLocaleMessages(locale)
  if (!bundle) {
    return NextResponse.json({ messages: null }, { status: 404 })
  }

  // 2026-12-15 定向补丁：客户端命中 MISSING_MESSAGE 时只点名缺键的顶层命名空间，
  // 这里只回这几个命名空间（取自 shared+web 合并本），彻底替代"缺一个键就拉整本 1MB"。
  const nsParam = params.get('ns')
  if (nsParam) {
    // 延迟壳词库一次整批取回（当前 61 个命名空间），客户端只触发一次词库合并与重渲染；
    // 旧的 12 个/批会让首屏空闲期连续重渲染 6 次，实测吃掉约 2 秒主线程。
    const keys = Array.from(
      new Set(
        nsParam
          .split(',')
          .map((k) => k.trim())
          .filter((k) => /^[A-Za-z0-9_-]{1,64}$/.test(k)),
      ),
    ).slice(0, 80)
    const picked: AbstractIntlMessages = {}
    for (const key of keys) {
      const value = bundle.full[key]
      if (value !== undefined) picked[key] = value
    }
    return NextResponse.json(
      { messages: picked, complete: false },
      { headers: { 'cache-control': 'private, max-age=300' } },
    )
  }

  const sliced = sliceNavMessages(path, bundle.full, { includeCore: params.get('core') === '1' })
  if (!sliced) {
    return NextResponse.json({ messages: null, complete: false, mapped: false })
  }
  // mapped=true：路由在映射里（切片可能为空，如空 ns 路由）——客户端据此不回落整本词库
  return NextResponse.json(
    { messages: sliced.messages, complete: sliced.complete, mapped: sliced.mapped },
    {
      // 同一路由同一语言切片内容稳定;S-maxage 留给边缘,私缓 5 分钟足够覆盖往返切页
      headers: { 'cache-control': 'private, max-age=300' },
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
