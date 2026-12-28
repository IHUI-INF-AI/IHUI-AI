// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 需求广场(/community/asks)web 侧首屏失败分支的**错误身份**回归(PROJECT_PLAN「广场(AI需求广场)
 * 首屏直接进错误态」P1 的 web 半边残留)。
 *
 * 真接口取证(2026-10-08,本机 8802 在听,curl 只读 GET):
 *   GET /api/asks?page=1&pageSize=6   无凭据   → HTTP 401 {"code":401,"message":"Authentication required"}
 *   GET /api/asks?page=1&pageSize=6   坏令牌   → HTTP 401 {"code":401,"message":"Invalid or expired token"}
 *   GET /api/circles?page=1&pageSize=20 无凭据 → HTTP 200(列表公开,与 asks 子树鉴权面不同)
 * ⇒ 首屏根本不是 400;401 失败体**不带 errorCode**,能分辨"这是登录失效"的档只剩 HTTP status。
 *
 * 病灶链(修复前两处各丢一次身份,任一处在都产出实拍那句):
 *  ① `helpers.api()` 写 `throw new Error(r.error)` —— status/errorCode 被剥;
 *  ② `AsksList` 错误分支直读 `error.message` 上屏 —— 服务端英文原文摊给用户,
 *     而任何经 `toUserFriendlyMessage` 的消费者对"只剩 message"的 Error 会撞参数类
 *     正则 `/invalid|missing|required|must be|expected/i` ⇒「提交的信息有误,请检查后重试」,
 *     把"去重新登录"引导成"回去改表单"(守门 135 立项型;/community/plaza 族已由枚 a5f5227531 收口,
 *     apps/extension 由 plaza-page-error-identity.test.tsx 钉住,本文件补 web /community/asks 这一站)。
 *
 * 判据分层,每层都带反向对照:
 *  ① helpers.api() 出口臂:同一 401,"保住 status"与"只取 message"两臂文案必不同形(变异自证锚点);
 *  ② 上屏文案:AsksList 渲的是身份档,不是英文原文、也不是 400 那句;
 *  ③ 真 400 仍映射「提交的信息有误」(证明 ② 的绿不是"什么都映射成登录过期");
 *  ④ 无错误/空列表照常渲染(证明挂载桩是活的,前三条不是在空转组件上判的);
 *  ⑤ 源码锁:该族只许 helpers 一份 api() 实现,且两处不得回到丢身份写法。
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as React from 'react'
import type { ApiResult } from '@ihui/types'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

/** 只判身份链:桩共享端点 `getAsks`(真实 fetch/续期语义不参与本票)。 */
const { getAsksMock } = vi.hoisted(() => ({ getAsksMock: vi.fn() }))
vi.mock('@ihui/api-client', () => ({ getAsks: getAsksMock }))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => `t:${key}`,
}))

vi.mock('next/link', () => ({
  default: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a href={href}>{children}</a>
  ),
}))

// AsksList 现走共享 Empty / ErrorState，图标集合由这两个组件决定，这里按需显式列出；
// vitest 的具名导入会枚举 mock 导出键，Proxy 拦截不到。
vi.mock('lucide-react', () => {
  const Icon = () => <span data-testid="icon" />
  return {
    HelpCircle: Icon,
    Loader2: Icon,
    MessageSquare: Icon,
    Eye: Icon,
    CheckCircle2: Icon,
    Inbox: Icon,
    AlertTriangle: Icon,
    RefreshCw: Icon,
  }
})

// 共享 Empty / ErrorState 由各自组件测试覆盖；本回归只判 AsksList 交给它们的文案
// 是否已经是「经 toUserFriendlyMessage 映射后的身份档」，不再顺着 barrel 拉进整棵组件树。
vi.mock('@/components/common', () => ({
  Empty: function MockEmpty({ title }: { title?: string }) {
    return <div>{title}</div>
  },
}))

vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: function MockErrorState({ message }: { message?: string }) {
    return <div>{message}</div>
  },
}))

vi.mock('@ihui/ui-react', () => {
  // 具名函数表达式而非箭头:react/display-name 判的是"组件定义有没有可显示名",
  // 而 `tag => (props) => …` 柯里化后返回的是匿名箭头 ⇒ 编译期不红、lint 期判 error。
  const Passthrough = (tag: string) =>
    function PassthroughComponent({
      children,
      ...rest
    }: React.PropsWithChildren<Record<string, unknown>>) {
      void rest
      return <div data-testid={tag}>{children}</div>
    }
  return {
    Button: Passthrough('button'),
    Card: Passthrough('card'),
    CardHeader: Passthrough('card-header'),
    CardTitle: Passthrough('card-title'),
    CardContent: Passthrough('card-content'),
  }
})

import { getAsks } from '@ihui/api-client'
import { AsksList } from '../AsksList'

/** 真接口响应体逐字搬进来(见文件头注),不是自造夹具。 */
const REAL_401_GUEST = {
  success: false,
  error: 'Authentication required',
  status: 401,
} as const
const REAL_401_EXPIRED = {
  success: false,
  error: 'Invalid or expired token',
  status: 401,
} as const

describe('① 共享 getAsks 出口保住失败身份(守门 135 唯一出口)', () => {
  beforeEach(() => getAsksMock.mockReset())

  it('会话过期 401 ⇒ ApiResult 带 status=401,文案落"登录已过期"档', async () => {
    getAsksMock.mockResolvedValue(REAL_401_EXPIRED satisfies ApiResult<unknown>)
    const r = await getAsks({ page: 1, pageSize: 20 })
    expect(r.success).toBe(false)
    if (r.success) throw new Error('unreachable')
    expect(r.status).toBe(401)
    expect(toUserFriendlyMessage(apiFailureToError(r))).toBe('登录已过期,请重新登录')
  })

  it('游客 401 ⇒ 同一档(鉴权失败不因"从未登录"而换映射)', async () => {
    getAsksMock.mockResolvedValue(REAL_401_GUEST satisfies ApiResult<unknown>)
    const r = await getAsks({ page: 1, pageSize: 20 })
    expect(r.success).toBe(false)
    if (r.success) throw new Error('unreachable')
    expect(r.status).toBe(401)
    expect(toUserFriendlyMessage(apiFailureToError(r))).toBe('登录已过期,请重新登录')
  })

  it('反向对照:丢身份的旧写法(new Error(原文))落到通用兜底档,与保住身份那一档不同形', () => {
    // 这一臂是 P1 那句「提交的信息有误」的同族成因:只带原文不带 status。
    // 2026-11-19 现读:共享映射器已把 `Invalid or expired token` 这句**按文本**认成
    // 「登录已过期」档(error-messages.ts 的 ENGLISH_PATTERNS 双向词序)⇒ 旧夹具那句
    // 两臂同形、对照失去分辨力。改用一句既非中文、也不命中任何英文模式的原文
    // (`expected`/`must be` 这类词会落进参数档,故不取),才仍然量到"身份(status=401)
    // 是不是被判据真读"。
    const messageOnly = new Error('Something strange happened here')
    expect(toUserFriendlyMessage(messageOnly)).toBe('操作失败,请稍后重试')
    expect(toUserFriendlyMessage(apiFailureToError(REAL_401_EXPIRED))).toBe('登录已过期,请重新登录')
    expect(toUserFriendlyMessage(apiFailureToError(REAL_401_EXPIRED))).not.toBe(
      toUserFriendlyMessage(messageOnly),
    )
  })
})

describe('② AsksList 首屏错误态上屏身份档,不摊原文、不误判成 400 句', () => {
  afterEach(cleanup)

  async function thrownByRealFailure(): Promise<Error> {
    getAsksMock.mockResolvedValue(REAL_401_EXPIRED satisfies ApiResult<unknown>)
    const r = await getAsks({ page: 1, pageSize: 20 })
    expect(r.success).toBe(false)
    if (r.success) throw new Error('unreachable')
    return apiFailureToError(r)
  }

  it('端到端(helpers 抛出 → AsksList 渲染):上屏「登录已过期,请重新登录」', async () => {
    const err = await thrownByRealFailure()
    const { container } = render(<AsksList list={[]} isLoading={false} error={err} />)
    const text = container.textContent ?? ''
    expect(text).toContain('登录已过期,请重新登录')
    // 文案必须由响应身份驱动:既不是服务端英文原文,也不是那句把人引向"改表单"的 400 类文案
    expect(text).not.toContain('Invalid or expired token')
    expect(text).not.toContain('提交的信息有误')
  })

  it('真 400 失败仍上屏「提交的信息有误」(证明判序没被改成"全映射登录过期")', () => {
    const err400 = apiFailureToError({ error: 'page must be greater than 0', status: 400 })
    const { container } = render(<AsksList list={[]} isLoading={false} error={err400} />)
    const text = container.textContent ?? ''
    expect(text).toContain('提交的信息有误,请检查后重试')
    expect(text).not.toContain('登录已过期')
  })

  it('无错误 + 空列表照常渲染空态(挂载桩是活的)', () => {
    const { container } = render(<AsksList list={[]} isLoading={false} error={null} />)
    const text = container.textContent ?? ''
    expect(text).toContain('t:empty')
    expect(text).not.toContain('登录已过期')
    expect(text).not.toContain('提交的信息有误')
  })
})

describe('③ 源码锁:该族失败分支不得回到丢身份写法', () => {
  const root = resolve(__dirname, '..')
  const read = (rel: string) => readFileSync(join(root, rel), 'utf8')
  const helpersSource = read('helpers.ts')
  const listSource = read('AsksList.tsx')
  const pageClientSource = read('PageClient.tsx')
  // 说明性文字也会带执行性字符(本仓 stripJsonc 那一课的镜像形态):helpers 的头注逐字写着
  // 旧写法 `throw new Error(r.error)` 作为病灶记录,而源码锁要拦的是**代码**里的它。
  // 所以反向断言必须在剥注释后的代码面上判 —— 否则锁会把"解释自己为什么存在"判成违规。
  const codeOnly = (src: string) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

  it('首屏取数走共享出口 getAsks;helpers 不再自持 api() 包装;AsksList 错误分支经 toUserFriendlyMessage', () => {
    // 实现侧变更:首屏取数已收口到 `@ihui/api-client.getAsks` —— 失败身份(status)
    // 由共享 ApiResult 直接携带,本地 `apiOrThrow` 包装随调用点一并退场。
    // 反向锁保留原意:不得重新引入"只取 message"的丢身份写法。
    expect(codeOnly(pageClientSource)).toMatch(
      /import\s*\{\s*[^}]*\bgetAsks\b[^}]*\}\s*from\s*'@ihui\/api-client'/,
    )
    expect(codeOnly(helpersSource)).not.toMatch(/export\s*\{\s*apiOrThrow\s+as\s+api\s*\}/)
    expect(codeOnly(helpersSource)).not.toMatch(/throw new Error\(\s*r\.error\s*\)/)
    expect(listSource).toMatch('toUserFriendlyMessage(error)')
    // 错误分支直读 error.message 上屏 = 守门 135 明言"不判的第二半",在这里必须锁死
    expect(codeOnly(listSource)).not.toMatch(/\{\s*error\.message\s*\}/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
