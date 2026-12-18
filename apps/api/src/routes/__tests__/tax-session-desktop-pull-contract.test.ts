// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 桌面端从号池拉取税局会话：客户端路径与 API 注册前缀必须同源（2026-12-17 立）。
 *
 * 立因：桌面端曾把路径写成 /api/tax-session/pull，而路由实际挂在
 * /api/admin/tax-session，真实调用恒 404 —— 桌面端永远拉不到号池会话；
 * 两端各自硬编码字符串不会在编译期报错，所以这里用源码反向锁钉死。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '../../../../..')

describe('tax-session 桌面端拉取路径契约', () => {
  it('桌面端 pull 地址必须与 API 注册前缀一致', () => {
    const routesIndex = readFileSync(resolve(ROOT, 'apps/api/src/routes/index.ts'), 'utf8')
    const prefix = routesIndex.match(
      /server\.register\(taxSessionRoutes,\s*\{\s*prefix:\s*'([^']+)'\s*\}\)/,
    )?.[1]
    expect(prefix).toBe('/api/admin/tax-session')

    const rust = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/tax_session_keepalive.rs'),
      'utf8',
    )
    expect(rust).toContain('format!("{}/api/admin/tax-session/pull"')
    expect(rust).not.toContain('format!("{}/api/tax-session/pull"')
  })

  it('服务端保活必须独立于本地电脑：只走号池凭证探活，不读桌面快照/本机浏览器库', () => {
    const keepalive = readFileSync(
      resolve(ROOT, 'apps/api/src/jobs/tax-session-keepalive.ts'),
      'utf8',
    )
    expect(keepalive).not.toContain('importFromDesktopSnapshot')
    expect(keepalive).not.toContain('importFromBuiltinBrowser')
    expect(keepalive).toContain('probeTaxSession')
    const routes = readFileSync(resolve(ROOT, 'apps/api/src/routes/tax-session.ts'), 'utf8')
    const deviceTokenUtil = readFileSync(
      resolve(ROOT, 'apps/api/src/utils/tax-desktop-device-token.ts'),
      'utf8',
    )
    // 桌面端免 IHUI 登录从号池恢复：pull/push 接受设备级凭证，且固定落到 admin 号池
    expect(deviceTokenUtil).toContain('TAX_DESKTOP_POOL_TOKEN')
    expect(deviceTokenUtil).toContain('timingSafeEqual')
    expect(routes).toContain('preHandler: requireTaxPoolCaller')
    expect(routes).toContain('isTaxDesktopDeviceRequest')
    expect(routes).toContain('DEFAULT_ACCOUNT_KEY')
    // 号池导出必须跳过全局响应脱敏，否则 cookies / xwcj_tpass_token 会被打码成 "***"
    expect(routes).toContain('req.skipResponseSanitization = true')
    // 设备凭证不是 JWT，CSRF 钩子必须用同一验真出口豁免号池写请求
    const csrf = readFileSync(resolve(ROOT, 'apps/api/src/plugins/csrf.ts'), 'utf8')
    expect(csrf).toContain('isTaxDesktopDeviceBearer')
    expect(csrf).toContain('if (isTaxDesktopDeviceBearer(auth)) return')
    const rust = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/desktop_agent_bridge.rs'),
      'utf8',
    )
    expect(rust).toContain('IHUI_DESKTOP_AGENT_TOKEN')
  })

  it('桌面端回写号池地址必须与 API 注册前缀一致，且两端都只认已登录快照', () => {
    const routes = readFileSync(
      resolve(ROOT, 'apps/api/src/routes/tax-session.ts'),
      'utf8',
    )
    const vault = readFileSync(
      resolve(ROOT, 'apps/api/src/services/tax-session-vault.ts'),
      'utf8',
    )
    const rust = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/tax_session_keepalive.rs'),
      'utf8',
    )
    const dock = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/embedded_browser_dock.rs'),
      'utf8',
    )
    // 路径契约
    expect(routes).toContain("app.post('/push'")
    expect(rust).toContain('format!("{}/api/admin/tax-session/push"')
    // 服务端：缺税局登录令牌/只有空白字符的匿名快照必须拒绝，避免把号池有效快照冲掉
    expect(vault).toContain("typeof localStorage['xwcj_tpass_token'] !== 'string'")
    expect(vault).toContain("!localStorage['xwcj_tpass_token'].trim()")
    expect(vault).toContain('拒绝覆盖号池')
    // 桌面端：心跳与快照回写必须解析 9997 等业务失效码，不能把 HTTP 200 当已登录
    expect(rust).toContain('code === 9997')
    expect(rust).toContain('令牌无效')
    expect(rust).toContain('probe_tax_auth(wv).await')
    expect(rust).not.toContain('if (r.ok) { kb.ok++; } else { kb.fail++; }')
    // 桌面端：拉回号池快照保留原时间戳，不能把本地时间改成“现在”挡住后续新快照
    expect(rust).toContain('if vault_saved_at > 0 { vault_saved_at } else { now_secs }')
    // 桌面端：只在 etax 源写 localStorage，tpass 等其它源只种 Cookie 后回 etax 入口
    // 必须按 URL 主机名严格判断来源（tpass 登录页 redirect_uri 里也含 etax 字样）
    expect(dock).toContain('let on_etax_origin = crate::tax_session_keepalive::is_etax_url(current_url)')
    expect(dock).toContain('if on_etax_origin && ls_count > 0')
    expect(rust).toContain('fn is_etax_url')
    expect(rust).toContain('let on_etax = is_etax_url(url)')
    expect(rust).not.toContain('url.contains(ETAX_HOST_MARK)')
    // 页面加载回调到处理之间可能已跳转：必须以 webview 当下 URL 为准，且非 etax 源不跳转防死循环
    expect(rust).toContain('let actual_url = wv.url().map(|u| u.to_string()).unwrap_or_else(|_| url.to_string())')
    expect(rust).toContain('if !on_etax {')
  })

  it('税局会话补种与保活必须有防覆盖、防烧码与后台常驻闭环', () => {
    const dock = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/embedded_browser_dock.rs'),
      'utf8',
    )
    const rust = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/tax_session_keepalive.rs'),
      'utf8',
    )
    const store = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/store_browser.rs'),
      'utf8',
    )
    const lib = readFileSync(resolve(ROOT, 'apps/desktop/src-tauri/src/lib.rs'), 'utf8')
    // 当前 profile 已有效登录时保留现场，绝不用旧快照覆盖新登录
    expect(dock).toContain('当前 profile 已是有效税局登录态，保留现场不覆盖快照')
    expect(dock).toContain('probe_tax_auth(wv).await')
    // 实测未登录才覆盖：先清旧票再写新快照，并覆盖 localStorage（不再只补缺）
    expect(dock).toContain('overwrite_native_cookies_for_webview')
    expect(dock).toContain('build_seed_script_overwrite')
    expect(store).toContain('jar_delete_cookie')
    expect(store).toContain('build_seed_script_overwrite')
    // SSO 一次性 code 回调页不得补种/刷新（防烧码）
    expect(dock).toContain('is_sso_callback_url')
    expect(dock).toContain('SSO 回调页跳过补种')
    expect(rust).toContain('SSO 回调页跳过补种/刷新')
    // 隐藏保活窗：启动即常驻，不依赖用户开着内置浏览器标签
    expect(rust).toContain('KEEPER_WEBVIEW_LABEL')
    expect(rust).toContain('fn build_keeper')
    // 隐藏保活窗使用独立 WebView2 数据目录，禁止与可见停靠浏览器共用 dock-profile
    // （共用会撞 0x8007139F 导致可见内置浏览器建不起来），两边只共享快照文件。
    expect(rust).toContain('KEEPER_PROFILE_DIR')
    expect(rust).toContain('builtin-browser-profile/tax-keeper')
    expect(rust).toContain('kick_keeper')
    // 保活窗创建失败/旧孤儿占用 profile 自愈：以真实页面加载验真，定时重建
    expect(rust).toContain('KEEPER_LOADED')
    // 保活窗停在登录页时同一份快照只尝试回门户一次，新快照才再试，禁止跳转死循环
    expect(rust).toContain('KEEPER_TRIED_SAVED_AT')
    expect(rust).toContain('saved_at > *tried')
    expect(rust).toContain('判定创建失效并重建')
    // 同一 webview 一次页面加载多条 Finished 事件去重，禁止并发覆盖补种
    expect(rust).toContain('HANDLE_BUSY')
    expect(lib).toContain('crate::tax_session_keepalive::ensure_started(app.handle())')
  })
})
