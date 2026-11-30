// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「登出后自动登回」第三条径路的装车锁(2026-09-29 立,G-365 第三径)。
 *
 * 为什么要有这把锁:#29 把判据收进共享层之后,web 仍有一条**没走判据**的径路 ——
 * 共享包 `PasswordLoginForm` 的 mount effect 只读 localStorage 的持久标志就
 * `requestSubmit()`,于是用户点完退出落到登录页,300ms 后表单自己把账密提交上去又登回去了。
 * `use-auth-bootstrap` 与 `lib/api.ts` 两条已收口的径路全绿,而这一条无人看守 ——
 * 同一型缺陷的第二/三条径路正是本仓"修了一处、型还在"的最高频形态(守门 102 GA4、
 * 守门 134 扩布尔档键、守门 157 门体入库,同族)。
 *
 * 判据对象是"文件形态",所以按 §22c 的教训:输入逐字取自真实文件,不用自造夹具。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// __tests__ → lib → src → web → apps → 仓根:五跳,少一跳就会把 web 入口当成组件文件来读
const ROOT = path.resolve(import.meta.dirname, '../../../../..')
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf-8')

const webFunnel = 'apps/web/src/components/login/LoginFormContent.tsx'
const form = 'packages/ui-react/src/components/login-form/password-login-form.tsx'
const parentForm = 'packages/ui-react/src/components/login-form/login-form.tsx'
const typesFile = 'packages/ui-react/src/components/login-form/types.ts'

// 取材面自证:路径读歪时这把锁会"对着另一个文件的一切正常"判绿,所以先把身份验一遍
describe('夹具身份自证(路径读歪就等于锁空转)', () => {
  it('四个被锁的文件各自含有只有它自己才有的标识', () => {
    expect(read(webFunnel)).toMatch(/interface LoginFormContentProps/)
    expect(read(form)).toMatch(/function PasswordLoginForm/)
    expect(read(parentForm)).toMatch(/export function LoginForm/)
    expect(read(typesFile)).toMatch(/LoginFormProps/)
  })
})

describe('自动提交凭据这一径路必须过跨端判据', () => {
  it('web 登录入口把 canAutoSubmitCredentials 接到共享判据 + web 落盘实现', () => {
    const src = read(webFunnel)
    expect(src).toMatch(/canAutoSubmitCredentials=\{\(\)\s*=>\s*canSilentlyReLogin\(/)
    expect(src).toMatch(/sessionLoggedOut:\s*isSessionLoggedOut/)
    expect(src).toMatch(/from '@ihui\/shared\/auth\/auto-login-policy'/)
    expect(src).toMatch(/from '@\/lib\/session-marker'/)
  })

  it('web 入口不得用 () => true 应付必填项(那等于把这一径路重新放开)', () => {
    const src = read(webFunnel)
    expect(src).not.toMatch(/canAutoSubmitCredentials=\{\(\)\s*=>\s*true\}/)
  })

  it('自动提交这一径路必须保持拆除(记住密码只回填,不自动提交)', () => {
    const src = read(form)
    // 2026-11-30 起口令允许用户显式勾选后加密保存,但"打开登录页就自动 requestSubmit"
    // 仍必须为零:保存口令只用于回填输入框,不能替用户点登录。所以这里锁三件事:
    // ① 不消费判据;② 不留一次性哨兵;③ 任何 effect 都不得 requestSubmit。
    expect(src, '组件不得再消费自动提交判据').not.toMatch(/canAutoSubmitCredentials\(/)
    expect(src, '自动登录一次性哨兵必须删除').not.toMatch(/autoSubmittedRef/)
    const effects = src.match(/React\.useEffect\(\(\) => \{[\s\S]*?\}, \[[\s\S]*?\]\)/g) ?? []
    const submitter = effects.find((block) => block.includes('requestSubmit('))
    expect(submitter, '任何 effect 都不得自动 requestSubmit').toBeFalsy()
    // 新能力的存在性自证:独立勾选框 + 登录成功后写密文
    expect(src).toMatch(/data-testid="save-password-checkbox"/)
    expect(src).toMatch(/saveRememberedCredentialsWithPassword\(/)
  })

  it('类型保留必填项供旧调用方传参;组件侧不得消费、也不得给默认值', () => {
    // prop 仍留在接口上(web 入口按旧签名继续传),但组件不再解构它 ——
    // 一旦有人把 `canAutoSubmitCredentials,` 加回解构,说明自动提交径路又在长回来。
    expect(read(typesFile)).toMatch(/\n  canAutoSubmitCredentials: \(\) => boolean/)
    expect(read(typesFile)).not.toMatch(/canAutoSubmitCredentials\?:/)
    const codeFace = read(form)
      .split('\n')
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join('\n')
    expect(codeFace).not.toMatch(/canAutoSubmitCredentials\s*=/)
    expect(codeFace, '组件不得再解构自动提交判据').not.toMatch(/\n\s*canAutoSubmitCredentials,/)
  })

  it('父组件必须真的把它透传给 password tab(接了参数没下传=没接)', () => {
    const src = read(parentForm)
    expect(src).toMatch(/canAutoSubmitCredentials,/)
    expect(src).toMatch(/const formBaseProps = \{[\s\S]*canAutoSubmitCredentials[\s\S]*\}/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
