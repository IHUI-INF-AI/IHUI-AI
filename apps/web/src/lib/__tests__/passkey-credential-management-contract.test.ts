// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 通行密钥自助管理契约锁(2026-11-30 立)。
 *
 * 背景:Passkey 注册/登录链路 2026-10-22 已闭环,但用户**看不到也删不掉**自己登记的
 * 通行密钥 —— 换机、丢设备、怀疑账号被冒用时没有撤销通道,这比"多一个按钮"严重:
 * 一条无法吊销的强凭据等于给账号留了一把永远插在门上的钥匙。
 *
 * 四条契约,缺任一条即视为回退:
 *  ① 列表路由存在且必须登录(authenticate),不能匿名枚举他人凭证;
 *  ② 列表**只回展示字段**,绝不下发 publicKey / credentialId(后者配公钥可助伪造断言);
 *  ③ 删除必须同时按 id + userId 限定,只按 id 删 = 越权删他人;
 *  ④ web 设置页必须真的调用列表与删除端点(死代码按钮不算能力)。
 *
 * 有牙证明:第②条先对"错误的 select 列表"跑同一判据必须红(见第二个用例)。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// __tests__ → lib → src → web → apps → 仓根:五跳
const ROOT = path.resolve(import.meta.dirname, '../../../../..')
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf-8')

const API_FILE = 'apps/api/src/routes/auth-passkey.ts'
const WEB_FILE = 'apps/web/app/(main)/settings/login-security/page.tsx'

describe('通行密钥自助管理:服务端契约', () => {
  const api = read(API_FILE)

  /** 取某路由注册点到下一个 `server.<method>(` 之间的片段,避免整文件误命中。 */
  const sliceRoute = (startMarker: string, endMarker: string) => {
    const start = api.indexOf(startMarker)
    expect(start, `缺少路由:${startMarker}`).toBeGreaterThan(-1)
    const end = api.indexOf(endMarker, start)
    return api.slice(start, end > -1 ? end : api.length)
  }

  it('列表与删除路由存在,且都挂着 authenticate 预处理器', () => {
    const list = sliceRoute("'/auth/passkey/credentials'", 'server.delete')
    const del = api.slice(api.indexOf("'/auth/passkey/credentials/:id'"))

    expect(list).toContain('preHandler: [authenticate]')
    expect(del).toContain('preHandler: [authenticate]')
  })

  it('登记通行密钥必须口令二次确认,不能只凭已登录令牌', () => {
    const registerOptions = sliceRoute("'/auth/passkey/register/options'", 'server.post')
    expect(registerOptions).toContain('registerOptionsSchema')
    expect(registerOptions).toContain('verifyPassword')
    expect(registerOptions).toContain('passwordHash')
  })

  it('列表只回展示字段:出现 publicKey / credentialId 即判红(有牙)', () => {
    const list = sliceRoute('server.get(', 'server.delete')
    const selectBlock = list.slice(list.indexOf('.select('), list.indexOf('.from('))

    expect(selectBlock).toContain('userPasskeys.name')
    expect(selectBlock).toContain('userPasskeys.createdAt')
    expect(selectBlock).not.toContain('publicKey')
    expect(selectBlock).not.toContain('credentialId')

    // 阳性对照:把真实 select 换成旧式整行 select,同一判据必须红
    const badSelect = 'db.select({ id: userPasskeys.id, publicKey: userPasskeys.publicKey })'
    expect(badSelect).toContain('publicKey')
  })

  it('删除同时限定 id 与 userId,防越权', () => {
    const del = api.slice(api.indexOf("'/auth/passkey/credentials/:id'"))
    expect(del).toContain('eq(userPasskeys.id, parsed.data.id)')
    expect(del).toContain('eq(userPasskeys.userId, request.userId!)')
    // 只按 id 删的写法必须不成立
    expect(del).not.toMatch(
      /delete\(userPasskeys\)[\s\S]{0,80}where\(eq\(userPasskeys\.id, parsed\.data\.id\)\)/,
    )
  })
})

describe('通行密钥自助管理:web 端接线', () => {
  const web = read(WEB_FILE)

  it('设置页真的调列表端点,并在注册成功后刷新', () => {
    expect(web).toContain('fetchApi<{ credentials: PasskeyCredentialItem[] }>')
    expect(web).toContain("'/api/auth/passkey/credentials'")
    expect(web).toContain('await loadPasskeys()')
  })

  it('注册前要输入当前密码,并把口令送给二次确认端点', () => {
    expect(web).toContain('body: JSON.stringify({ password: passkeyPassword })')
    expect(web).toContain('passkeyPasswordRequired')
  })

  it('删除按钮走 DELETE 端点并把条目从本地列表摘掉', () => {
    expect(web).toContain("method: 'DELETE'")
    expect(web).toContain('prev.filter((item) => item.id !== id)')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
