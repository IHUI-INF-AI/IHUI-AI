#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * publish-mobile-apk-npm.mjs — 把发布 APK 打成 npm 包 `@ihui-ai/mobile-apk@<version>` 并同步到
 * npmmirror 国内 CDN,确保客户端 npm 镜像加速腿有包可用(2026-12-23 立)。
 *
 * 为什么需要这一步(根治"下载慢"而不是临时补丁):
 *   客户端 1.35.2+ 的 APK 下载第一优先级 = npmmirror 国内 CDN 多路 Range 拉 npm tarball
 *   (~90MB/s,接近千兆宽带);若发布时漏发 npm 包,新版本 latest 虽然能查到,但镜像腿探测失败
 *   会退回慢速单文件旧腿 ⇒ 用户又回到"更新很慢"。所以把它做成发布链的前置闸:
 *   `build-mobile-rn-release.ps1` 在发布站点腿之前调用本脚本,失败即阻断发布（旧平台 已彻底弃用）。
 *
 * tarball 布局(与客户端 `apps/mobile-rn/src/lib/npm-mirror-download.ts` 强契约,改动必须两端同批):
 *   - 手写 gzip 存储块(level 0):gzip 头 10B + 每块 5B 头(BFINAL,LEN LE,NLEN LE)+ ≤65535B 原文;
 *   - tar 第一个条目 = `package/<apkName>`,内容从 tar 偏移 512 开始 ⇒ APK 字节到 tarball 偏移是纯算术;
 *   - 随后才放 `package/package.json`,客户端只拉 APK 区间,不读 package.json;
 *   - 末尾按 gzip 规范补 CRC32 + ISIZE,保证整包仍是合法 `.tgz`(npm 验包不报错)。
 *
 * 流程(全部幂等,可重复执行):
 *   1. 打包并写本地 manifest(`apkBytes/apkSha256/tgzBytes/tgzSha256`);
 *   2. 查 npm registry:同版本已存在 ⇒ 核对 shasum 一致后跳过上传;不存在 ⇒ `npm publish`;
 *      npm 暂存/校验有延迟(首次常返回 409 previously staged),轮询直到版本 live;
 *   3. 触发 npmmirror `/syncs`;轮询 CDN 直链直到返回 200/206、首个存储块头与 tar 大小字段正确;
 *   4. 默认整包下载 CDN tarball 做 SHA-256 对账(可用 --no-full-verify 关闭,仅排障用)。
 *
 * 用法:
 *   node scripts/publish-mobile-apk-npm.mjs --apk <path> --version 1.35.2 --version-code 103502000
 *   node scripts/publish-mobile-apk-npm.mjs ... --dry-run            # 只打包 + 查 registry,不上传不触发同步
 *   node scripts/publish-mobile-apk-npm.mjs ... --out-dir <dir> --timeout-sec 360
 *
 * 凭据:沿用本机 `~/.npmrc`(或 NPM_CONFIG_USERCONFIG)里的 npm token;脚本不打印、不入库。
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { clientHomeEnvs } from './lib/client-home.mjs'

const PACKAGE_NAME = '@ihui-ai/mobile-apk'
const NPM_REGISTRY_META = 'https://registry.npmjs.org/@ihui-ai%2fmobile-apk'
const NPMMIRROR_SYNC_URL = 'https://registry.npmmirror.com/-/package/@ihui-ai%2fmobile-apk/syncs'
/** 旧版本弃用标记文案(发新版后自动打到所有更老的版本上)。 */
const DEPRECATE_MESSAGE = '历史版本已弃用：这是历史安装包，不再维护；请安装最新版 @ihui-ai/mobile-apk@latest'
const BLOCK = 65535
const APK_TAR_OFFSET = 512
const GZIP_DATA_OFFSET = 10
const STORED_HEADER_BYTES = 5

function parseArgs(argv) {
  const out = {
    apk: '',
    version: '',
    versionCode: '',
    outDir: '',
    timeoutSec: 600,
    dryRun: false,
    fullVerify: true,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--apk') out.apk = argv[++i] ?? ''
    else if (a === '--version') out.version = argv[++i] ?? ''
    else if (a === '--version-code') out.versionCode = argv[++i] ?? ''
    else if (a === '--out-dir') out.outDir = argv[++i] ?? ''
    else if (a === '--timeout-sec') out.timeoutSec = Number(argv[++i] ?? '600')
    else if (a === '--dry-run') out.dryRun = true
    else if (a === '--no-full-verify') out.fullVerify = false
    else if (a === '--help' || a === '-h') out.help = true
    else {
      throw new Error(`未知参数: ${a}`)
    }
  }
  return out
}

function usage() {
  console.log(
    '用法: node scripts/publish-mobile-apk-npm.mjs --apk <path> --version <semver> --version-code <int> ' +
      '[--out-dir <dir>] [--timeout-sec 360] [--dry-run] [--no-full-verify]',
  )
}

function pad512(n) {
  return (512 - (n % 512)) % 512
}

function octal(value, width) {
  return value.toString(8).padStart(width, '0')
}

function tarHeader(name, size, mtime = 0) {
  const h = Buffer.alloc(512, 0)
  Buffer.from(name, 'utf8').copy(h, 0, 0, 100)
  Buffer.from(`${octal(0o644, 7)}\0`).copy(h, 100)
  Buffer.from(`${octal(0, 7)}\0`).copy(h, 108)
  Buffer.from(`${octal(0, 7)}\0`).copy(h, 116)
  Buffer.from(`${octal(size, 11)}\0`).copy(h, 124)
  Buffer.from(`${octal(mtime, 11)}\0`).copy(h, 136)
  h.fill(0x20, 148, 156)
  h[156] = 0x30
  Buffer.from('ustar\0').copy(h, 257)
  Buffer.from('00').copy(h, 263)
  let sum = 0
  for (let i = 0; i < 512; i += 1) sum += h[i]
  Buffer.from(`${octal(sum, 6)}\0 `).copy(h, 148)
  return h
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex')
}

function sha1(buf) {
  return crypto.createHash('sha1').update(buf).digest('hex')
}

function storedBlockHeader(len, last) {
  const head = Buffer.alloc(STORED_HEADER_BYTES)
  head[0] = last ? 1 : 0
  head.writeUInt16LE(len, 1)
  head.writeUInt16LE((~len) & 0xffff, 3)
  return head
}

export function packApkAsNpmTarball({ apkPath, version, versionCode, outDir }) {
  const apk = fs.readFileSync(apkPath)
  if (apk.length < 1024) throw new Error(`APK 太小,拒绝打包: ${apkPath}`)
  const apkName = `ihui-ai-${version}-${versionCode}.apk`
  const pkg = {
    name: PACKAGE_NAME,
    version,
    description: 'IHUI AI Android APK mirror artifact for in-app updates (not a library).',
    files: [apkName],
    license: 'UNLICENSED',
    publishConfig: { access: 'public' },
  }
  const pkgBytes = Buffer.from(JSON.stringify(pkg))
  const chunks = [
    tarHeader(`package/${apkName}`, apk.length, 0),
    apk,
    Buffer.alloc(pad512(apk.length), 0),
    tarHeader('package/package.json', pkgBytes.length, 0),
    pkgBytes,
    Buffer.alloc(pad512(pkgBytes.length), 0),
    Buffer.alloc(1024, 0),
  ]
  const tar = Buffer.concat(chunks)
  const out = [Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0, 0, 0, 0, 0x00, 0xff])]
  for (let off = 0; off < tar.length; off += BLOCK) {
    const len = Math.min(BLOCK, tar.length - off)
    out.push(storedBlockHeader(len, off + len >= tar.length), tar.subarray(off, off + len))
  }
  const trailer = Buffer.alloc(8)
  trailer.writeUInt32LE(zlib.crc32(tar) >>> 0, 0)
  trailer.writeUInt32LE(tar.length >>> 0, 4)
  out.push(trailer)
  const tgz = Buffer.concat(out)
  fs.mkdirSync(outDir, { recursive: true })
  const tgzPath = path.join(outDir, `ihui-ai-mobile-apk-${version}.tgz`)
  fs.writeFileSync(tgzPath, tgz)
  const tarballBase = `mobile-apk-${version}.tgz`
  const encodedVersion = encodeURIComponent(version)
  const manifest = {
    schema: 'ihui-apk-npm-stored/v1',
    packageName: PACKAGE_NAME,
    version,
    versionCode: Number(versionCode),
    apkName,
    apkPath,
    apkBytes: apk.length,
    apkSha256: sha256(apk),
    tarBytes: tar.length,
    tgzBytes: tgz.length,
    tgzSha256: sha256(tgz),
    npmShasum: sha1(tgz),
    gzipDataOffset: GZIP_DATA_OFFSET,
    blockSize: BLOCK,
    storedBlockHeaderBytes: STORED_HEADER_BYTES,
    apkTarOffset: APK_TAR_OFFSET,
    tgzPath,
    urls: {
      npmMeta: NPM_REGISTRY_META,
      npmTarball: `https://registry.npmjs.org/@ihui-ai/mobile-apk/-/${tarballBase}`,
      npmmirrorTarball: `https://registry.npmmirror.com/@ihui-ai/mobile-apk/-/${tarballBase}`,
      cdnDirect: `https://cdn.npmmirror.com/packages/%40ihui-ai/mobile-apk/${encodedVersion}/${tarballBase}`,
    },
  }
  const manifestPath = path.join(outDir, `ihui-ai-mobile-apk-${version}.npm-mirror.json`)
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  return { manifest, manifestPath, tgzPath }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function resolveNpmUserConfig(baseEnv = process.env) {
  // 宿主环境可能把 NPM_CONFIG_USERCONFIG 指向沙箱自带的空 .npmrc(实测会导致 ENEEDAUTH);
  // 生产守护进程以 LocalSystem 运行时 os.homedir() 指向 systemprofile,也拿不到真实用户的
  // ~/.npmrc ⇒ 经单源 clientHomeEnvs 派生真实用户家目录候选,优先选带 _authToken 的那份。
  const candidates = []
  const push = (file) => {
    if (!file) return
    const key = path.resolve(file).toLowerCase()
    if (!candidates.some((x) => path.resolve(x).toLowerCase() === key)) candidates.push(file)
  }
  for (const homeEnv of clientHomeEnvs(baseEnv)) {
    const home = homeEnv.USERPROFILE || homeEnv.HOME || ''
    if (home) push(path.join(home, '.npmrc'))
  }
  push(path.join(os.homedir(), '.npmrc'))
  if (baseEnv.NPM_CONFIG_USERCONFIG) push(baseEnv.NPM_CONFIG_USERCONFIG)
  const existing = candidates.filter((file) => fs.existsSync(file))
  const hasAuth = (file) => {
    try {
      return /_authToken\s*=/.test(fs.readFileSync(file, 'utf8'))
    } catch {
      return false
    }
  }
  return existing.find(hasAuth) || existing[0] || ''
}

export function npmEnv(baseEnv = process.env) {
  const userConfig = resolveNpmUserConfig(baseEnv)
  const env = {
    ...baseEnv,
    NPM_CONFIG_REGISTRY: 'https://registry.npmjs.org/',
    // 72MB 大包经代理上传偶发 ECONNRESET(实测 1.38.3 首次 PUT 被重置后重试 125 秒才回 202);
    // 放宽重试次数与超时,降低单次连接失败导致上传残缺的概率。
    NPM_CONFIG_FETCH_RETRIES: '5',
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT: '20000',
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT: '120000',
    NPM_CONFIG_FETCH_TIMEOUT: '600000',
  }
  if (userConfig) env.NPM_CONFIG_USERCONFIG = userConfig
  return env
}
async function fetchNpmMeta() {
  // registry.npmjs.org 元数据带 Cache-Control: max-age=300 且经 CDN 缓存:new version 刚 live 时
  // 普通 GET 会读到旧副本,必须加时间戳 query 强制穿透缓存(实测否则白等 5 分钟)。
  const res = await fetch(`${NPM_REGISTRY_META}?t=${Date.now()}`, {
    headers: { 'cache-control': 'no-cache', pragma: 'no-cache' },
    signal: AbortSignal.timeout(20_000),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`查 npm registry 失败: HTTP ${res.status}`)
  return res.json()
}

async function publishToNpm(tgzPath) {
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const npmTgzArg = process.platform === 'win32' ? `"${tgzPath}"` : tgzPath
  const result = spawnSync(
    npmBin,
    ['publish', npmTgzArg, '--access', 'public', '--registry', 'https://registry.npmjs.org/'],
    {
      env: npmEnv(),
      encoding: 'utf8',
      timeout: 180_000,
      shell: process.platform === 'win32',
    },
  )
  const stdout = String(result.stdout ?? '')
  const stderr = String(result.stderr ?? '')
  if (result.status === 0) {
    console.log('[npm-mirror] npm publish 成功')
    return { staged: false, stdout, stderr }
  }
  const combined = `${stdout}\n${stderr}`
  if (/previously staged|E409|409 Conflict/i.test(combined)) {
    console.warn('[npm-mirror] npm 返回 409(该版本已在暂存/校验中),等待它自动转 live')
    return { staged: true, stdout, stderr }
  }
  throw new Error(
    `npm publish 失败(exit=${result.status ?? 'null'}): ${(stderr || stdout).trim().slice(-800)}`,
  )
}

/**
 * 发新版后顺手给 npm 上所有更老的版本打「已弃用」标记(2027-01-01 立,李总:别一点点留垃圾)。
 * 为什么不直接删:npm 规定绕过 2FA 的自动化发布令牌不得 unpublish(403),且超 72h 的版本还要
 * 满足「周下载 <300」才准撤(本包周下载 1700+,不符合) —— 官方给的替代就是 deprecate:
 * 谁安装旧版都会看到「历史版本已弃用,请安装最新版」的警告,最新版不标。
 * 失败只告警,不阻断发布(发布链本体此时已成功)。
 */
async function deprecateOlderVersions(currentVersion) {
  let meta = null
  try {
    meta = await fetchNpmMeta()
  } catch (e) {
    console.warn(
      `[npm-mirror] 取 npm 版本列表失败,跳过旧版本弃用标记(不阻断发布): ${e instanceof Error ? e.message : e}`,
    )
    return
  }
  // 实测 npm registry 不接受范围式 deprecate(422),只认单个版本号;逐版本处理,
  // 且只处理「比当前旧、还没打同一句标记」的版本,正常发新版只会有上一个 latest 需要补标。
  const stale = Object.keys(meta?.versions ?? {}).filter((v) => {
    if (v === currentVersion) return false
    return meta.versions[v]?.deprecated !== DEPRECATE_MESSAGE
  })
  if (!stale.length) {
    console.log(`[npm-mirror] npm 上历史版本均已带弃用标记,无需处理`)
    return
  }
  // 优先用 node 直接跑 npm-cli.js:Windows 下若经 cmd 壳传中文文案会被控制台代码页弄乱码,
  // 直连 node 无壳、无引号问题(生产机 node22-lts 自带 node_modules\npm\bin\npm-cli.js)。
  const cliJs = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
  const useNodeCli = fs.existsSync(cliJs)
  const cmd = useNodeCli ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const leading = useNodeCli ? [cliJs] : []
  let ok = 0
  let fail = 0
  for (const v of stale) {
    const result = spawnSync(
      cmd,
      [
        ...leading,
        'deprecate',
        `${PACKAGE_NAME}@${v}`,
        DEPRECATE_MESSAGE,
        '--registry',
        'https://registry.npmjs.org/',
      ],
      {
        env: npmEnv(),
        encoding: 'utf8',
        timeout: 60_000,
        shell: !useNodeCli && process.platform === 'win32',
      },
    )
    if (result.status === 0) ok += 1
    else {
      fail += 1
      console.warn(
        `[npm-mirror] 旧版本 ${v} 弃用标记失败: ${String(result.stderr || result.stdout || '')
          .trim()
          .slice(-200)}`,
      )
    }
  }
  if (ok > 0) console.log(`[npm-mirror] 已给 ${ok} 个 npm 历史版本打弃用标记(装旧版会提示换最新版)`)
  if (fail > 0) console.warn(`[npm-mirror] 仍有 ${fail} 个历史版本弃用标记失败(不阻断发布)`)
}

async function probeNpmTarball(versionMeta, expectedTgzBytes) {
  const url = versionMeta?.dist?.tarball
  if (!url) return { ok: false, reason: '版本元数据缺 dist.tarball' }
  try {
    const res = await fetch(url, {
      headers: { Range: 'bytes=0-99', 'cache-control': 'no-cache' },
      signal: AbortSignal.timeout(20_000),
    })
    const cr = res.headers.get('content-range') ?? ''
    const cl = res.headers.get('content-length') ?? ''
    const total = /\/\s*(\d+)\s*$/.exec(cr)?.[1] ?? (res.status === 200 ? cl : '')
    if (res.body && !res.bodyUsed) await res.body.cancel().catch(() => {})
    if (res.status !== 206 && res.status !== 200) {
      return { ok: false, reason: `tarball HTTP ${res.status}` }
    }
    if (Number(total) !== expectedTgzBytes) {
      return { ok: false, reason: `tarball 长度不符:期望 ${expectedTgzBytes},实为 ${total || '未知'}` }
    }
    return { ok: true, total: Number(total) }
  } catch (e) {
    return { ok: false, reason: `tarball 探测失败: ${e instanceof Error ? e.message : e}` }
  }
}

async function waitForRegistryVersion(version, expectedShasum, expectedTgzBytes, deadline) {
  let logged = false
  let tarballLogged = false
  while (Date.now() < deadline) {
    let meta = null
    try {
      meta = await fetchNpmMeta()
    } catch (e) {
      console.warn(`[npm-mirror] 查 registry 暂失败,继续等: ${e instanceof Error ? e.message : e}`)
    }
    const v = meta?.versions?.[version]
    if (v) {
      const shasum = v?.dist?.shasum
      if (shasum && shasum !== expectedShasum) {
        throw new Error(
          `npm registry 上 ${version} 的 shasum(${shasum}) 与本次 tarball(${expectedShasum}) 不一致,拒绝继续`,
        )
      }
      // npm PUT 返回 202 只代表"已收下处理中":必须等 tarball 真能下载且长度一致才能往下同步 npmmirror,
      // 否则会出现元数据有版本、tarball 404,CDN 同步上游 404 反复失败(2026-12-24 实测)。
      const probe = await probeNpmTarball(v, expectedTgzBytes)
      if (probe.ok) {
        console.log(`[npm-mirror] npm registry 版本与 tarball 均已 live: ${version} (${probe.total}B)`)
        return meta
      }
      if (!tarballLogged) {
        console.log(`[npm-mirror] 元数据已登记,等待 npm tarball 可下载(${probe.reason}) ...`)
        tarballLogged = true
      }
    } else if (!logged) {
      console.log(`[npm-mirror] 等待 npm registry 校验/上线 ${version} ...`)
      logged = true
    }
    await sleep(3000)
  }
  throw new Error(
    `等待 npm registry 上 ${version} 元数据与 tarball 均 live 超时;` +
      '若元数据已存在但 tarball 404,该版本无法覆盖,请递增版本号重新构建发布',
  )
}

async function triggerNpmmirrorSync() {
  const res = await fetch(NPMMIRROR_SYNC_URL, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(20_000),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`触发 npmmirror 同步失败: HTTP ${res.status} ${text.slice(0, 200)}`)
  console.log(`[npm-mirror] 已触发 npmmirror 同步: ${text.slice(0, 200)}`)
}

function verifyTarballHead(head, manifest) {
  if (head.length < GZIP_DATA_OFFSET + STORED_HEADER_BYTES + 512) {
    throw new Error('CDN 返回内容过短,不是有效 tarball 头部')
  }
  const at = GZIP_DATA_OFFSET
  const btype = (head[at] >> 1) & 0x03
  const len = head.readUInt16LE(at + 1)
  const nlen = head.readUInt16LE(at + 3)
  if (btype !== 0 || len !== BLOCK || (len ^ 0xffff) !== nlen) {
    throw new Error('CDN 返回的 tarball 首个 gzip 块不是零压缩存储块')
  }
  const tarAt = at + STORED_HEADER_BYTES
  const name = head
    .subarray(tarAt, tarAt + 100)
    .toString('utf8')
    .replace(/\0[\s\S]*$/, '')
    .trim()
  if (name !== `package/${manifest.apkName}`) {
    throw new Error(`CDN tarball 首条目名不符: 期望 package/${manifest.apkName}, 实为 ${name}`)
  }
  const sizeRaw = head
    .subarray(tarAt + 124, tarAt + 136)
    .toString('ascii')
    .replace(/\0/g, '')
    .trim()
  if (!/^[0-7]+$/.test(sizeRaw)) throw new Error(`CDN tarball tar 大小字段非法: ${sizeRaw}`)
  const apkBytes = parseInt(sizeRaw, 8)
  if (apkBytes !== manifest.apkBytes) {
    throw new Error(`CDN tarball APK 大小不符: 期望 ${manifest.apkBytes}, 实为 ${apkBytes}`)
  }
}

async function readAtMost(res, maxBytes) {
  if (!res.body) {
    const buf = Buffer.from(await res.arrayBuffer())
    return buf.subarray(0, maxBytes)
  }
  const reader = res.body.getReader()
  const parts = []
  let total = 0
  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read()
      if (done) break
      if (!value) continue
      const buf = Buffer.from(value)
      parts.push(buf)
      total += buf.length
      if (total >= maxBytes) break
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return Buffer.concat(parts).subarray(0, maxBytes)
}

async function verifyCdnOnce(manifest, fullVerify) {
  const url = manifest.urls.cdnDirect
  const headRes = await fetch(url, {
    headers: { Range: 'bytes=0-1023', 'cache-control': 'no-cache' },
    signal: AbortSignal.timeout(20_000),
  })
  try {
    if (headRes.status !== 206 && headRes.status !== 200) {
      throw new Error(`CDN 直链 HTTP ${headRes.status}`)
    }
    const contentRange = headRes.headers.get('content-range') ?? ''
    const contentLength = headRes.headers.get('content-length') ?? ''
    const total = /\/\s*(\d+)\s*$/.exec(contentRange)?.[1] ?? contentLength
    if (Number(total) !== manifest.tgzBytes) {
      throw new Error(`CDN 直链长度不符: 期望 ${manifest.tgzBytes}, 响应头 ${contentRange || contentLength}`)
    }
    const head = await readAtMost(headRes, 1024)
    verifyTarballHead(head, manifest)
  } finally {
    // 如果上面没读完(例如长度不符提前抛错),取消响应体,避免连接悬挂
    if (headRes.body && !headRes.bodyUsed) await headRes.body.cancel().catch(() => {})
  }
  if (!fullVerify) return
  const res = await fetch(url, {
    headers: { 'cache-control': 'no-cache' },
    signal: AbortSignal.timeout(120_000),
  })
  if (!res.ok) throw new Error(`CDN 整包下载 HTTP ${res.status}`)
  const hash = crypto.createHash('sha256')
  let bytes = 0
  if (!res.body) {
    const buf = Buffer.from(await res.arrayBuffer())
    bytes = buf.length
    hash.update(buf)
  } else {
    const reader = res.body.getReader()
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      if (!value) continue
      const buf = Buffer.from(value)
      bytes += buf.length
      hash.update(buf)
    }
  }
  if (bytes !== manifest.tgzBytes) {
    throw new Error(`CDN 整包长度不符: 期望 ${manifest.tgzBytes}, 实得 ${bytes}`)
  }
  const digest = hash.digest('hex')
  if (digest !== manifest.tgzSha256) {
    throw new Error(`CDN 整包 SHA-256 不符: 期望 ${manifest.tgzSha256}, 实得 ${digest}`)
  }
}

async function waitForCdn(manifest, fullVerify, timeoutSec) {
  const deadline = Date.now() + timeoutSec * 1000
  let attempt = 0
  let lastSyncAt = Date.now()
  let lastError = ''
  while (Date.now() < deadline) {
    attempt += 1
    try {
      await verifyCdnOnce(manifest, fullVerify)
      console.log(
        `[npm-mirror] npmmirror CDN 已可直出并校验通过(第 ${attempt} 次探测${fullVerify ? ',整包 SHA-256 一致' : ''})`,
      )
      return
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e)
      if (attempt === 1 || attempt % 5 === 0) {
        console.log(`[npm-mirror] CDN 尚未就绪(第 ${attempt} 次): ${lastError}`)
      }
      if (Date.now() - lastSyncAt > 45_000) {
        lastSyncAt = Date.now()
        await triggerNpmmirrorSync().catch((err) => {
          console.warn(`[npm-mirror] 重触发同步失败(忽略,继续等): ${err instanceof Error ? err.message : err}`)
        })
      }
    }
    await sleep(2000)
  }
  throw new Error(`等待 npmmirror CDN 就绪超时(${timeoutSec}s): ${lastError}`)
}

export function resolveScratchOutDir(explicitOutDir) {
  if (explicitOutDir) return { outDir: path.resolve(explicitOutDir), ephemeral: false }
  return { outDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-apk-npm-mirror-')), ephemeral: true }
}

export function cleanupScratchDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true })
  } catch {
    // 清理失败不影响发布结果
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    usage()
    return 0
  }
  if (!args.apk || !args.version || !args.versionCode) {
    usage()
    throw new Error('--apk / --version / --version-code 三者必填')
  }
  if (!/^\d+\.\d+\.\d+$/.test(args.version)) {
    throw new Error(`版本号必须是 X.Y.Z 两段点三段式: ${args.version}`)
  }
  if (!/^\d+$/.test(String(args.versionCode))) {
    throw new Error(`versionCode 必须是正整数: ${args.versionCode}`)
  }
  if (!fs.existsSync(args.apk)) throw new Error(`APK 不存在: ${args.apk}`)
  if (!Number.isFinite(args.timeoutSec) || args.timeoutSec < 10) {
    throw new Error(`timeout-sec 非法: ${args.timeoutSec}`)
  }
  // 未显式指定 --out-dir 时,打包产物只作本次上传用的临时草稿:每次给独立临时目录,进程退出即整目录删除,
  // 禁止再往 os.tmpdir()/ihui-apk-npm-mirror 这种固定目录累积历史 tgz(实测两台机堆了 1.2GB 旧包)。
  const scratch = resolveScratchOutDir(args.outDir)
  const outDir = scratch.outDir
  if (scratch.ephemeral) {
    process.on('exit', () => cleanupScratchDir(outDir))
  }
  const { manifest, manifestPath, tgzPath } = packApkAsNpmTarball({
    apkPath: path.resolve(args.apk),
    version: args.version,
    versionCode: args.versionCode,
    outDir: path.resolve(outDir),
  })
  console.log(
    `[npm-mirror] 已打包 ${PACKAGE_NAME}@${args.version}: apk=${manifest.apkBytes}B tgz=${manifest.tgzBytes}B ` +
      `apkSha256=${manifest.apkSha256.slice(0, 12)}… tgz=${tgzPath}`,
  )
  const deadline = Date.now() + args.timeoutSec * 1000
  let meta = await fetchNpmMeta()
  let existing = meta?.versions?.[args.version] ?? null
  if (existing) {
    const shasum = existing?.dist?.shasum
    if (shasum && shasum !== manifest.npmShasum) {
      throw new Error(
        `npm 上 ${args.version} 已存在且 shasum(${shasum}) 与本次(${manifest.npmShasum})不同;` +
          'npm 版本不可覆盖,请递增版本号后再发布',
      )
    }
    console.log(`[npm-mirror] npm 已存在 ${PACKAGE_NAME}@${args.version},核对 shasum 一致后检查 tarball`)
    const probe = await probeNpmTarball(existing, manifest.tgzBytes)
    if (!probe.ok) {
      throw new Error(
        `npm 上 ${args.version} 元数据存在但 tarball 不可用(${probe.reason});` +
          'npm 版本不可覆盖,请递增版本号重新构建发布',
      )
    }
    console.log(`[npm-mirror] 已存在版本 tarball 可下载(${probe.total}B),复用`)
  } else if (args.dryRun) {
    console.log('[npm-mirror] dry-run: 版本尚未在 npm,跳过上传与同步;本地打包校验通过')
    console.log(JSON.stringify({ ...manifest, dryRun: true }, null, 2))
    return 0
  } else {
    await publishToNpm(tgzPath)
    // npm PUT 返回 202 后服务端校验/上线实测可耗 5 分钟以上;上传耗时不能吃掉等待校验的预算,
    // 否则包已收下却因本地先超时误报失败(2026-12-24 实测 1.37.6 卡在超时后 20 秒才 live)。
    const registryDeadline = Date.now() + args.timeoutSec * 1000
    await waitForRegistryVersion(args.version, manifest.npmShasum, manifest.tgzBytes, registryDeadline)
  }
  if (args.dryRun) {
    console.log(JSON.stringify({ ...manifest, dryRun: true, npmExists: Boolean(existing) }, null, 2))
    return 0
  }
  const cdnDeadline = Math.max(deadline, Date.now() + Math.min(args.timeoutSec, 180) * 1000)
  const remainingSec = Math.max(10, Math.round((cdnDeadline - Date.now()) / 1000))
  await triggerNpmmirrorSync()
  await waitForCdn(manifest, args.fullVerify, remainingSec)
  const summary = {
    ok: true,
    package: PACKAGE_NAME,
    version: manifest.version,
    versionCode: manifest.versionCode,
    apkBytes: manifest.apkBytes,
    apkSha256: manifest.apkSha256,
    tgzBytes: manifest.tgzBytes,
    tgzSha256: manifest.tgzSha256,
    npmShasum: manifest.npmShasum,
    cdnDirect: manifest.urls.cdnDirect,
    manifestPath,
  }
  console.log(`[npm-mirror] 发布并验证完成:\n${JSON.stringify(summary, null, 2)}`)
  await deprecateOlderVersions(args.version)
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => process.exit(code ?? 0))
    .catch((err) => {
      console.error(`[npm-mirror] 失败: ${err instanceof Error ? err.message : err}`)
      process.exit(1)
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
