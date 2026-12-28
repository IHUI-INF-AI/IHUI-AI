// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * submit-store-huawei.test.mjs — 华为 Connect API 客户端的行为锁(全离线,零真实出网)
 *
 * 判据一律 import 源脚本的 `__test__`(§22c:禁止在测试里复制判据)。
 * 网络由 stub fetch 替身承担;`main()` 不在射程内(它是唯一出网点,默认档还是 dry-run)。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createVerify, generateKeyPairSync, constants as cryptoConstants } from 'node:crypto'
import { join } from 'node:path'

import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { __test__ as H } from '../submit-store-huawei.mjs'

const SECRET = 'CLIENT-SECRET-DO-NOT-LEAK-0123456789'

function stubFetch(responses) {
  const calls = []
  const impl = async (url, opts = {}) => {
    const body = typeof opts.body === 'string' ? opts.body : Buffer.isBuffer(opts.body) ? `<binary ${opts.body.length}B>` : opts.body === null || opts.body === undefined ? '' : String(opts.body)
    calls.push({ url, method: opts.method ?? 'GET', headers: opts.headers ?? {}, body })
    const r = responses.find((x) => x.match(url, opts.method ?? 'GET')) ?? { status: 200, text: '{}' }
    return { status: r.status, text: async () => r.text }
  }
  return { impl, calls }
}

test('H1 凭据件三形态:connect-api / hms-legacy / none 必须分得开', () => {
  const connect = H.parseCredentialText(`client_id：1234567890\nclient_secret:${SECRET}\n应用ID:98765`)
  assert.equal(connect.kind, 'connect-api')
  assert.equal(connect.clientId, '1234567890')
  assert.equal(connect.appId, '98765')
  const legacy = H.parseCredentialText(`应用ID:100000\n密钥:${SECRET}`)
  assert.equal(legacy.kind, 'hms-legacy', 'Y-3 现场:能签 HMS token 的那一枚不是 Connect API 客户端')
  assert.equal(H.parseCredentialText('乱七八糟一行').kind, 'none')
})

test('H2 resolveCredentials:env 优先且脱敏;文件只有 HMS 枚 ⇒ MISSING 并点名缺哪一枚', () => {
  const env = H.resolveCredentials({ env: { HUAWEI_CONNECT_CLIENT_ID: 'cid', HUAWEI_CONNECT_CLIENT_SECRET: SECRET, HUAWEI_CONNECT_APP_ID: 'aid' } })
  assert.equal(env.status, 'found')
  assert.ok(!env.detail.includes(SECRET), '结论不得含凭据原文')
  assert.ok(env.detail.includes('sha8='), '只能出指纹')
  const dir = mkScratch('hw-cred')
  try {
    writeFileSync(join(dir, '华为appid 密钥.txt'), `应用ID:100000\n密钥:${SECRET}`, 'utf8')
    const legacy = H.resolveCredentials({ root: dir, env: {} })
    assert.equal(legacy.status, 'missing')
    assert.match(legacy.detail, /服务账号凭证|API客户端凭证/, '出路必须点名 AGC 服务账号凭证或 API 客户端凭证')
    assert.equal(legacy.value, null, '类型不对时不得把凭据递下去')
    assert.ok(!JSON.stringify(legacy).includes(SECRET), '脱敏:整条结论不含原文')
    const dir2 = mkScratch('hw-cred2')
    writeFileSync(join(dir2, '华为connect.txt'), `client_id:555\nclient_secret:${SECRET}`, 'utf8')
    const ok = H.resolveCredentials({ root: dir2, env: {} })
    assert.equal(ok.status, 'found')
    assert.equal(ok.value.clientSecret, SECRET, '值只在 value 里走,不进 detail')
    rmScratch(dir2)
  } finally {
    rmScratch(dir)
  }
})

test('H3 buildPaths:端点形态逐字钉住(404 是路径错,不是对方拒绝)', () => {
  const P = H.buildPaths({ clientId: 'cid-1' })
  assert.equal(P.token, 'https://connect-api.cloud.huawei.com/api/oauth2/v1/token')
  assert.equal(P.appInfo('100000'), 'https://connect-api.cloud.huawei.com/api/publish/v2/app-info?appId=100000')
  assert.match(P.uploadUrl({ appId: '1', fileName: 'a.apk', contentLength: '2048' }), /upload-url\/for-obs\?appId=1&fileName=a\.apk&contentLength=2048&releaseType=1$/)
  assert.deepEqual(P.authHeaders('tok'), { Authorization: 'Bearer tok', client_id: 'cid-1' })
  assert.equal(H.ENDPOINTS.submit.verified, true, '提交发布端点已核实才允许有路径')
  assert.equal(H.ENDPOINTS.submit.path, '/api/publish/v2/app-submit', '提交发布路径必须逐字钉住')
  assert.equal(H.ENDPOINTS.appFileInfo.path, '/api/publish/v2/app-file-info', '绑定软件包路径必须逐字钉住')
  assert.equal(P.appFileInfo({ appId: '1' }), 'https://connect-api.cloud.huawei.com/api/publish/v2/app-file-info?appId=1&releaseType=1')
})

test('H4 classifyRet:0/205524993/HTML/5xx 四态不并桶', () => {
  assert.equal(H.classifyRet(200, '{"ret":{"code":0,"msg":"success"}}').status, 'found')
  const wrong = H.classifyRet(200, '{"ret":{"code":205524993,"msg":"client token auth failed"}}')
  assert.equal(wrong.status, 'missing')
  assert.equal(wrong.verdict, 'endpoint-ok-wrong-credential-type', '通道可达 ≠ 凭据可用(Y-3 ① 的实测分界)')
  assert.equal(H.classifyRet(404, '<html>404</html>').verdict, 'non-json-response')
  assert.equal(H.classifyRet(404, '<html>404</html>').status, 'unjudged', '非 JSON 一律未判定,绝不读成对方拒绝')
  assert.equal(H.classifyRet(500, '{"ret":{"code":1,"msg":"boom"}}').status, 'unjudged')
})

test('H5 status 段行为:先 token 后 app-info,头带 Bearer+client_id,releaseState 读回来', async () => {
  const { impl, calls } = stubFetch([
    { match: (u) => /oauth2\/v1\/token$/.test(u), status: 200, text: '{"access_token":"AT","expires_in":3600}' },
    { match: (u) => /publish\/v2\/app-info/.test(u), status: 200, text: '{"ret":{"code":0},"appInfo":{"releaseState":4,"appGalleryAppInfo":{"packageName":"zh.ai.sq"}}}' },
    { match: (u) => /brief-info\/list/.test(u), status: 200, text: '{"ret":{"code":0},"versionList":[{"versionId":"1","state":0}]}' },
  ])
  const r = await H.phaseStatus({ fetchImpl: impl, creds: { clientId: 'cid', clientSecret: 'sec' }, appId: '100000' })
  assert.equal(r.status, 'found')
  assert.equal(r.releaseState, 4)
  assert.equal(r.versionCount, 1)
  assert.equal(calls.length, 3, '三段:token/app-info/versionList')
  assert.match(calls[0].body, /grant_type":"client_credentials/)
  assert.equal(calls[1].headers.Authorization, 'Bearer AT')
  assert.equal(calls[1].headers.client_id, 'cid')
})

test('H6 token 被拒 ⇒ 只发一次请求就收口,不拿假 token 继续打', async () => {
  const { impl, calls } = stubFetch([{ match: (u) => /token$/.test(u), status: 200, text: '{"ret":{"code":203890688,"msg":"client id or secret error"}}' }])
  const r = await H.phaseStatus({ fetchImpl: impl, creds: { clientId: 'cid', clientSecret: 'sec' }, appId: '100000' })
  assert.equal(r.status, 'missing')
  assert.equal(calls.length, 1, '拒了还继续打 = 把凭据类型问题洗成端点问题')
  assert.equal(r.token, null, 'token 未成立时不得把 token 递下去')
})

test('H7 上传申报单:MD5/字节数算得出;0 字节 MISSING;取不到 UNJUDGED', () => {
  const dir = mkScratch('hw-art')
  try {
    writeFileSync(join(dir, 'app-release.apk'), Buffer.alloc(2048, 7))
    const ok = H.planUpload({ filePath: join(dir, 'app-release.apk') })
    assert.equal(ok.status, 'found')
    assert.equal(ok.plan.contentLength, '2048')
    assert.match(ok.plan.fileMd5, /^[0-9a-f]{32}$/)
    writeFileSync(join(dir, 'empty.apk'), Buffer.alloc(0))
    assert.equal(H.planUpload({ filePath: join(dir, 'empty.apk') }).status, 'missing')
    assert.equal(H.planUpload({ filePath: join(dir, 'nope.apk') }).status, 'unjudged', '取不到 ⇒ 未判定,不冒充"没有产物"')
  } finally {
    rmScratch(dir)
  }
})

test('H8 upload 段行为:取预签名地址 → PUT 文件流 → 回执 objectId', async () => {
  const dir = mkScratch('hw-up')
  try {
    writeFileSync(join(dir, 'a.apk'), Buffer.alloc(1024, 3))
    const plan = H.planUpload({ filePath: join(dir, 'a.apk') }).plan
    const { impl, calls } = stubFetch([
      { match: (u, _m) => /token$/.test(u), status: 200, text: '{"access_token":"AT"}' },
      { match: (u) => /upload-url\/for-obs/.test(u), status: 200, text: '{"ret":{"code":0},"urlInfo":{"objectId":"OBJ-9","url":"https://obs.example/put?sig=1","method":"PUT","headers":{"x-obs":"h"}}}' },
      { match: (u, m) => m === 'PUT', status: 200, text: '' },
    ])
    const r = await H.phaseUpload({ fetchImpl: impl, creds: { clientId: 'cid', clientSecret: 'sec' }, appId: '100000', plan, filePath: join(dir, 'a.apk') })
    assert.equal(r.objectId, 'OBJ-9')
    assert.equal(r.fileMd5, plan.fileMd5, 'MD5 必须随回执带走,verify 段要比对它')
    assert.equal(calls.length, 3)
    assert.equal(calls[2].method, 'PUT')
    assert.equal(calls[2].headers['x-obs'], 'h', 'OBS 预签名头必须原样透传')
    assert.match(calls[2].body, /binary 1024B/)
  } finally {
    rmScratch(dir)
  }
})

test('H9 verify 段:五格齐才绿;缺格点名;MD5 不一致 MISSING', () => {
  const plan = { fileName: 'a.apk', contentLength: '1024', fileMd5: 'm1' }
  const up = { status: 'found', objectId: 'OBJ', fileMd5: 'm1' }
  const bind = { status: 'found', packageId: 'P1' }
  const st = { status: 'found', releaseState: 4 }
  const sub = { status: 'found', detail: 'ok' }
  assert.equal(H.mergeVerify({ plan, upload: up, bind, status: st }).status, 'missing', '缺提审回执不得报 found')
  assert.equal(H.mergeVerify({ plan, upload: up, bind, status: st }).submit, 'not-submitted', '校验段缺提审回执必须点名')
  assert.equal(H.mergeVerify({ plan, upload: up, bind, status: st, submit: sub }).status, 'found')
  assert.equal(H.mergeVerify({ plan, upload: up, status: st, submit: sub }).status, 'missing', '缺绑定回执不得报 found')
  assert.deepEqual(H.mergeVerify({ plan, upload: { status: 'unjudged' }, status: null }).gaps, ['上传回执(objectId)', '软件包绑定回执(app-file-info)', '回读版本状态'])
  assert.equal(H.mergeVerify({ plan, upload: { status: 'found', objectId: 'O', fileMd5: 'other' }, bind, status: st, submit: sub }).status, 'missing')
})

test('H10 登记腿 argv:store=huawei 恒在,dry-run 不带 --apply', () => {
  const a = H.buildRegisterArgv({ version: '0.0.9', buildNumber: 26102816, downloadUrl: 'https://x/a.apk', apply: false })
  assert.match(a.join(' '), /--platform android --store huawei/)
  assert.ok(!a.includes('--apply'))
  assert.match(H.buildRegisterArgv({ version: '1', apply: true }).join(' '), /--apply$/)
})

test('H11 parseArgs 与 dry-run:未知参数抛错、phase 白名单、默认档零调用', () => {
  assert.throws(() => H.parseArgs(['--nope']), /未知参数/)
  assert.throws(() => H.parseArgs(['--phase', 'nope']), /status\|upload\|bind\|submit\|verify\|all/)
  assert.throws(() => H.parseArgs(['--parse-wait-sec', '999']), /0-300/)
  let touched = 0
  const orig = globalThis.fetch
  globalThis.fetch = async () => {
    touched++
    throw new Error('不该出网')
  }
  try {
    const d = H.dryRunPlan({ args: { phase: 'status', appId: '1' }, creds: { status: 'missing', detail: 'x', value: null }, plan: null })
    assert.equal(d.calls.length, 6)
    assert.match(d.calls[1], /app-info\?appId=1$/)
    assert.match(d.calls[4], /app-file-info\?appId=1&releaseType=1/)
    assert.match(d.calls[5], /app-submit\?appId=1&releaseType=1/)
    assert.match(d.calls[5], /不等于已上架/, 'dry-run 必须带提审边界,不得读成已上架')
  } finally {
    globalThis.fetch = orig
  }
  assert.equal(touched, 0, 'dry-run 结构上不发请求')
})

test('H12 服务账号 JSON 三态:齐字段 service-account;缺字段/非 JSON none', () => {
  const sa = H.parseServiceAccountJson(JSON.stringify({ key_id: 'kid-1', private_key: 'PEM', sub_account: '100000001', token_uri: 'https://oauth-login.cloud.huawei.com/oauth2/v3/token' }))
  assert.equal(sa.kind, 'service-account')
  assert.equal(sa.keyId, 'kid-1')
  assert.equal(sa.subAccount, '100000001')
  assert.equal(H.parseServiceAccountJson('{"key_id":"k"}').kind, 'none', '缺 private_key/sub_account 不得冒充服务账号')
  assert.equal(H.parseServiceAccountJson('client_id:1').kind, 'none', '文本凭据不得被 JSON 解析器截走')
})

test('H13 服务账号优先于 HMS 文本件;JWT 为 PS256 且签名可验', () => {
  const kp = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const pem = kp.privateKey.export({ type: 'pkcs8', format: 'pem' })
  const dir = mkScratch('hw-sa')
  try {
    writeFileSync(join(dir, '华为appid 密钥.txt'), `应用ID:100000\n密钥:${SECRET}`, 'utf8')
    writeFileSync(join(dir, '华为服务账号.json'), JSON.stringify({ key_id: 'kid-1', private_key: pem, sub_account: '100000001' }), 'utf8')
    const r = H.resolveCredentials({ root: dir, env: {} })
    assert.equal(r.status, 'found')
    assert.equal(r.value.kind, 'service-account', '同目录有服务账号件时不得退回 HMS 文本件')
    assert.ok(!r.detail.includes(SECRET), '脱敏:不得含 HMS 原文')
    assert.ok(!r.detail.includes('PRIVATE KEY'), '脱敏:不得含私钥原文')
    const jwt = H.buildServiceAccountJwt(r.value, { now: 1700000000 })
    const [h, p, s] = jwt.split('.')
    const header = JSON.parse(Buffer.from(h, 'base64url'))
    const payload = JSON.parse(Buffer.from(p, 'base64url'))
    assert.equal(header.alg, 'PS256')
    assert.equal(header.kid, 'kid-1')
    assert.equal(payload.iss, '100000001')
    assert.equal(payload.exp, 1700003600)
    assert.equal(createVerify('sha256').update(`${h}.${p}`).verify({ key: kp.publicKey, padding: cryptoConstants.RSA_PKCS1_PSS_PADDING, saltLength: cryptoConstants.RSA_PSS_SALTLEN_DIGEST }, Buffer.from(s, 'base64url')), true)
  } finally {
    rmScratch(dir)
  }
})

test('H14 AGC 下载的 JSON 凭据件(键值带引号/行尾逗号)必须读成 connect-api', () => {
  // 2026-11-15 现场:控制台「下载认证凭证」导出的 JSON 与文本件同义,旧解析器读成 none
  const json = JSON.stringify({ type: 'project_client_id', project_id: '461323198430636223', client_id: '1798030717595177408', client_secret: SECRET, configuration_version: '3.0', region: 'CN' }, null, 2)
  const p = H.parseCredentialText(json)
  assert.equal(p.kind, 'connect-api', 'JSON 导出格式不得读成 none')
  assert.equal(p.clientId, '1798030717595177408')
  assert.equal(p.clientSecret, SECRET)
  assert.equal(p.fields.includes('client_id'), true, '字段名必须剥掉包裹引号')
})

test('H15 先扫到不可解析件(credentials.csv)不得吞掉后面的真凭据', () => {
  const dir = mkScratch('hw-cred-order')
  try {
    writeFileSync(join(dir, '华为0credentials.csv'), 'User Name,Access Key Id,Secret Access Key\nok,AK,SK', 'utf8')
    writeFileSync(join(dir, '华为AGC-ConnectAPI-credential.json'), JSON.stringify({ client_id: '1798030717595177408', client_secret: SECRET }), 'utf8')
    const r = H.resolveCredentials({ root: dir, env: {} })
    assert.equal(r.status, 'found', '首个件无字段不得把整目录判成 unjudged')
    assert.equal(r.value.kind, 'connect-api')
    assert.equal(r.value.clientId, '1798030717595177408')
    assert.ok(!r.detail.includes(SECRET), '脱敏:detail 只出 sha8')
  } finally {
    rmScratch(dir)
  }
})

test('H17 bind 段行为:PUT app-file-info 带 fileType=5 与 objectId;绑定失败不放行', async () => {
  const plan = { fileName: 'ihui-ai-1.37.9-103709000.apk' }
  const upload = { status: 'found', objectId: 'CN/2026122319/x.apk', fileMd5: 'm1' }
  const { impl, calls } = stubFetch([
    { match: (u) => /token$/.test(u), status: 200, text: '{"access_token":"AT"}' },
    { match: (u) => /app-file-info/.test(u), status: 200, text: '{"ret":{"code":0,"msg":"success"},"pkgVersion":["2112103057276816768"]}' },
  ])
  const r = await H.phaseBind({ fetchImpl: impl, creds: { clientId: 'cid', clientSecret: 'sec' }, appId: '115751745', upload, plan })
  assert.equal(r.status, 'found')
  assert.equal(r.verdict, 'package-bound')
  assert.equal(r.packageId, '2112103057276816768')
  assert.equal(calls[1].method, 'PUT')
  assert.match(calls[1].url, /app-file-info\?appId=115751745&releaseType=1$/)
  assert.deepEqual(JSON.parse(calls[1].body), { fileType: 5, files: { fileName: 'ihui-ai-1.37.9-103709000.apk', fileDestUrl: 'CN/2026122319/x.apk' } })
  const blocked = await H.phaseBind({ fetchImpl: async () => { throw new Error('不应出网') }, creds: { clientId: 'cid', clientSecret: 'sec' }, appId: '1', upload: { status: 'missing' }, plan })
  assert.equal(blocked.status, 'missing')
})

test('H18 未绑定软件包 ⇒ 提审段 MISSING 且零出网', async () => {
  let n = 0
  const r = await H.phaseSubmit({ fetchImpl: async () => { n++; throw new Error('不应出网') }, creds: { clientId: 'I', clientSecret: 'S' }, appId: '1', upload: { status: 'found', objectId: 'OBJ' }, bind: null })
  assert.equal(n, 0)
  assert.equal(r.status, 'missing')
  assert.equal(r.verdict, 'package-not-bound')
})

test('H16 服务账号件与 Connect API 客户端同目录时,先交能换 token 的客户端', () => {
  const kp = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const pem = kp.privateKey.export({ type: 'pkcs8', format: 'pem' })
  const dir = mkScratch('hw-cred-priority')
  try {
    writeFileSync(join(dir, '华为服务账号.json'), JSON.stringify({ key_id: 'kid-1', private_key: pem, sub_account: '100000001' }), 'utf8')
    writeFileSync(join(dir, '华为AGC-ConnectAPI-credential.json'), JSON.stringify({ client_id: 'cid-9', client_secret: SECRET }), 'utf8')
    const r = H.resolveCredentials({ root: dir, env: {} })
    assert.equal(r.status, 'found')
    assert.equal(r.value.kind, 'connect-api', '服务账号 2026-11-15 实测 1101 不可换 token ⇒ 客户端优先')
    assert.ok(!r.detail.includes(SECRET), '脱敏:detail 只出 sha8')
    assert.ok(!r.detail.includes('PRIVATE KEY'), '脱敏:不得含私钥原文')
  } finally {
    rmScratch(dir)
  }
})

test('H19 同目录历史项目级客户端与新版开发者级客户端并存时，优先可发布且带 app_id 的那枚', () => {
  const dir = mkScratch('hw-cred-publishable')
  try {
    writeFileSync(join(dir, '华为AGC-ConnectAPI-credential.json'), JSON.stringify({
      project_id: '461323198430636223',
      client_id: '1798030717595177408',
      client_secret: `OLD-${SECRET}`,
      usableForPublishing: false,
      obtained_at: '11/14/2026 19:29:37',
    }), 'utf8')
    writeFileSync(join(dir, '华为AGC-ConnectAPI-credential_冲突文件_Administrator_20261226153505.json'), JSON.stringify({
      client_id: '2112101054001713728',
      client_secret: SECRET,
      app_id: '115751745',
      credential_level: 'developer',
      usableForPublishing: true,
      obtained_at: '2026-12-24',
    }), 'utf8')
    const r = H.resolveCredentials({ root: dir, env: {} })
    assert.equal(r.status, 'found')
    assert.equal(r.value.clientId, '2112101054001713728', '不得按目录枚举顺序选中旧的项目级客户端')
    assert.equal(r.value.appId, '115751745', '应自动带出凭据里的 app_id')
    assert.match(r.detail, /可发布/)
    assert.ok(!r.detail.includes(SECRET), '脱敏:detail 只出 sha8')
  } finally {
    rmScratch(dir)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
