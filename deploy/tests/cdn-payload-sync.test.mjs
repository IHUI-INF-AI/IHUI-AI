// =============================================================================
// 图片 CDN 源站静态载荷(remote-images / remote-locales)补齐与防再丢失回归锁(2027-01-01)
// =============================================================================
// 立因:2027-01-01 现读发现 deploy/server-root 只剩 downloads,remote-images 47 张图与
// remote-locales 4 个语言包全部缺失 ⇒ 公网 /remote-images/* 与 /remote-locales/* 全 404
// (小程序/前端图片裂、语言包拉不到),而 ops-watch 只测 HTTP 可达所以一直没发现。
// 根因:server-root 不入库,换机/清理后只有 downloads 被部署面同步;静态载荷仅写在注释里的
// "运维手工拷"。修复:恢复现场 + deploy 同点自动补齐 + 生成器补漏 literal URL/镜像真图/flag。
// 锁五条:
//   S1 生成器:--no-miniapp/--only-missing 幂等;literal 完整 URL 也扫描;web/public 真图镜像可用;
//      缺 staging 的 recruitment/bigtp@2x.png 改程序化 bg(不再失败留空)
//   S2 部署脚本:Publish-CdnStaticPayload 同步 remote-locales + 调生成器;两个发布调用点都接
//   S3 监控探针:公网图探针改为现存活路径 /remote-images/model.png(旧 setting_icon 已退场)
//   S4 现场:server-root 关键缺失文件已恢复且为真图(>512B)
// 跑法:node --test deploy/tests/cdn-payload-sync.test.mjs
// =============================================================================
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')

test('S1 生成器:幂等 flag + literal URL 扫描 + web/public 真图镜像 + bigtp 程序化兜底', () => {
  const src = read('scripts/generate-remote-images.mjs')
  assert.match(src, /argv\.has\('--no-miniapp'\)/, '缺 --no-miniapp(部署调用不得改仓内 miniapp 资产)')
  assert.match(src, /argv\.has\('--only-missing'\)/, '缺 --only-missing(部署轮不得重写已在位真图)')
  assert.match(src, /aizhs\\\.top\\\//, '缺硬编码完整 URL 的扫描正则')
  assert.match(src, /const webMirror = join\(WEB_PUBLIC, rel\)/, '缺 apps/web/public 真图镜像兜底')
  assert.match(src, /statSync\(webMirror\)\.size > 512/, 'web 镜像必须 >512B 护栏,挡掉 96B 空心占位图')
  assert.match(src, /if \(!NO_MINIAPP\) await fillMiniappAssets\(\)/, '--no-miniapp 未接线')
  assert.match(src, /spec\('recruitment\/bigtp@2x\.png', 'bg'/, 'bigtp 缺 staging 兜底,仍会失败留空')
  assert.match(src, /function extractLocalImagePaths\(\)/, '缺本地真图全集扫描(老包引用的旧键会漏)')
  assert.match(src, /\.\.\.extractLocalImagePaths\(\)\]/, '本地真图全集未并入生成路径')
  assert.match(src, /function sameFileContent\(a, b\)/, '缺逐字节内容比较(同长度内容变更会跳过)')
  assert.match(src, /sameFileContent\(out, local\)/, 'only-missing 必须按内容比较,不能只比长度')
})

test('S2 部署脚本:发布时自动同步 remote-locales 并幂等补齐 remote-images', () => {
  const src = read('deploy/win/ihui-deploy.ps1')
  assert.match(src, /function Publish-CdnStaticPayload\s*\{/, '部署脚本缺 Publish-CdnStaticPayload')
  const fn = src.slice(src.indexOf('function Publish-CdnStaticPayload'), src.indexOf('function Build-Web'))
  assert.match(fn, /remote-locales/, '未同步 remote-locales 语言包')
  assert.match(fn, /Get-FileHash -LiteralPath \$lf\.FullName -Algorithm SHA256/, '语言包同步不能只比长度,必须按内容哈希比较')
  assert.match(fn, /generate-remote-images\.mjs/, '未调用远程图生成器')
  assert.match(fn, /'--no-miniapp' '--only-missing'/, '生成器调用必须带幂等双 flag')
  const calls = src.match(/Publish-CdnStaticPayload -SourceWebDir/g) || []
  assert.ok(calls.length >= 2, `两个发布点都要接线(热路径+切流后补建),实得 ${calls.length} 处`)
})

test('S3 监控探针:公网图片探针改为现存真实路径 /remote-images/model.png 且覆盖语言包', () => {
  const src = read('deploy/win/ihui-monitor.ps1')
  assert.match(src, /https:\/\/aizhs\.top\/remote-images\/model\.png/, '探针未切到现存真图路径')
  assert.match(src, /https:\/\/aizhs\.top\/remote-locales\/en\.b64\.txt/, '公网探针未覆盖 remote-locales 语言包')
  assert.doesNotMatch(src, /\$u in @\([^)]*setting_icon\.png/, 'foreach URL 列表仍探测已退场的 setting_icon.png')
  // 2027-01-01 深挖:CDN 资源探针必须校验 Content-Type + 响应体大小,不能只看 HTTP<400
  assert.match(src, /function Get-CdnAssetProbeCode/, '缺 CDN 资源内容校验探针')
  assert.match(src, /function Get-MonitorUrlProbeCode/, '缺按资源类型分发的监控探针')
  assert.match(src, /\$code1 = Get-MonitorUrlProbeCode/, '首轮探针未接内容校验')
  assert.match(src, /\$code2 = Get-MonitorUrlProbeCode/, '二次确认探针未接内容校验')
  assert.match(src, /\$code3 = Get-MonitorUrlProbeCode/, '三次确认探针未接内容校验')
  assert.match(src, /image\/\*/, '图片资源探针缺 image/* 内容类型校验')
  assert.match(src, /\$size -lt 512/, '图片资源探针缺 ≥512B 响应体校验')
  assert.match(src, /\$size -lt 1024/, '语言包探针缺 ≥1024B 响应体校验')
  assert.match(src, /--ssl-no-revoke/, 'Windows curl 未跳过吊销检查,证书吊销服务抖动会误报公网不可达')
})

test('S4 现场载荷:此前缺失的关键图与语言包已恢复为真文件(>512B)', () => {
  const root = join(ROOT, 'deploy', 'server-root')
  if (!existsSync(join(root, 'remote-images'))) {
    // CI/无 server-root 机器跳过现场断言;源码锁 S1/S2 仍生效
    return
  }
  for (const rel of [
    'remote-images/model.png',
    'remote-images/geren-icon.png',
    'remote-images/daixaodiming.png',
    'remote-images/add/video.svg',
    // 老版小程序 / dist-alipay 仍在请求、但已不在当前登记表的本地真图
    'remote-images/dingdan.jpg',
    'remote-images/erweima.png',
    'remote-images/shezhi.png',
    'remote-images/default/mingpian.png',
    'tabbar/ai_agent/jiqiren-big.png',
    'tabbar/home/second/jiqiren.png',
    'recruitment/bigtp@2x.png',
    'remote-locales/en.b64.txt',
  ]) {
    const p = join(root, rel)
    assert.ok(existsSync(p), `server-root 缺文件: ${rel}`)
    assert.ok(statSync(p).size > 512, `server-root 文件不是真内容: ${rel} (${statSync(p).size}B)`)
  }
  // /recruitment/* 不经 /remote-images 重写,走 web public 静态;该同名镜像此前是 96B 空图
  const pubBigtp = join(ROOT, 'apps', 'web', 'public', 'recruitment', 'bigtp@2x.png')
  assert.ok(existsSync(pubBigtp) && statSync(pubBigtp).size > 512, 'web/public/recruitment/bigtp@2x.png 仍是空白占位')
  // 本地真图全集必须逐张同尺寸上位(老版小程序/dist-alipay 仍可能请求其中任一旧键)
  const localImgRoot = join(ROOT, 'apps', 'miniapp-taro', 'src', 'assets', 'remote', 'images')
  const localFiles = []
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.(png|jpe?g|gif|webp|svg)$/i.test(e.name)) localFiles.push(p)
    }
  }
  walk(localImgRoot)
  assert.ok(localFiles.length >= 40, `本地真图源数量异常: ${localFiles.length}`)
  for (const src of localFiles) {
    const rel = 'remote-images/' + relative(localImgRoot, src).replace(/\\/g, '/')
    const dst = join(root, rel)
    assert.ok(existsSync(dst), `本地真图未上 CDN: ${rel}`)
    assert.equal(statSync(dst).size, statSync(src).size, `CDN 与本地真图尺寸不一致: ${rel}`)
  }
})

test('S5 社群宣传卡 /carte 不得再引用已失效的 bspapp CDN,改用 web/public 本地真图', () => {
  const carte = read('apps/web/app/(main)/carte/page.tsx')
  assert.doesNotMatch(carte, /cdn\.bspapp\.com/, 'carte 页仍引用已失效的 bspapp CDN(外网图片必裂)')
  assert.match(carte, /\/recruitment\/xuancai@2x\.png/, 'carte 未指向本地创始人真图')
  assert.match(carte, /\/recruitment\/ewm@2x\.png/, 'carte 未指向本地二维码真图')
  for (const rel of ['recruitment/xuancai@2x.png', 'recruitment/ewm@2x.png']) {
    const p = join(ROOT, 'apps', 'web', 'public', rel)
    assert.ok(existsSync(p) && statSync(p).size > 512, `web/public 缺真图: ${rel}`)
  }
})

test('S6 RN 招募页本地轮播图不得是 96B 空图(与 web/public 同源真图)', () => {
  const dir = join(ROOT, 'apps', 'mobile-rn', 'assets', 'images', 'carousel')
  for (const name of ['bigtp@2x.png', 'xuancai@2x.png', 'ewm@2x.png']) {
    const p = join(dir, name)
    assert.ok(existsSync(p), `RN 缺本地图: ${name}`)
    assert.ok(statSync(p).size > 512, `RN 本地图仍是空占位: ${name} (${statSync(p).size}B)`)
  }
  const rnBig = join(dir, 'bigtp@2x.png')
  const webBig = join(ROOT, 'apps', 'web', 'public', 'recruitment', 'bigtp@2x.png')
  assert.ok(statSync(rnBig).size > 100_000, 'RN bigtp@2x.png 必须为真横幅')
  assert.ok(readFileSync(rnBig).equals(readFileSync(webBig)), 'RN bigtp@2x.png 应与 web/public 同源真图逐字节一致')
})

test('S7 模型厂商品牌图标:vendor-brand 映射的 /brands/models/* 必须全部在位(含 cloudflare.svg)', () => {
  const src = read('apps/web/src/lib/vendor-brand.ts')
  const paths = [...src.matchAll(/src:\s*'(\/brands\/models\/[^']+)'/g)].map((m) => m[1])
  assert.ok(paths.length >= 40, `vendor-brand 品牌图标数量异常: ${paths.length}`)
  assert.ok(paths.includes('/brands/models/cloudflare.svg'), 'Cloudflare 品牌未映射到 /brands/models/cloudflare.svg')
  for (const p of new Set(paths)) {
    const f = join(ROOT, 'apps', 'web', 'public', p.replace(/^\//, ''))
    assert.ok(existsSync(f), `品牌图标缺失: ${p}`)
    assert.ok(statSync(f).size > 50, `品牌图标为空: ${p}`)
  }
})

test('S8 全仓根相对图片引用守门:源码写到的 /...png|jpg|svg 必须能在 public 或 CDN server-root 找到', () => {
  const scanRoots = [
    'apps/web/app',
    'apps/web/src',
    'apps/mobile-rn/src',
    'apps/miniapp-taro/src',
    'packages/app/src',
    'packages/shared/src',
    'apps/api/src',
  ]
  const skip = /^(node_modules|\.next.*|dist.*|build|coverage|\.git|__tests__|tests?)$/
  const seen = new Set()
  const missing = []
  const isKnownDynamic = (p) =>
    p.startsWith('//') ||
    p.startsWith('/uploads/') ||
    p.startsWith('/wechat-hub/') ||
    p === '/agents/agent/x.webp' ||
    p === '/uploads/x.webp'
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.') || skip.test(e.name)) continue
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.(ts|tsx|js|jsx|vue|json)$/.test(e.name) && !/\.(test|spec)\.|\.stories\./.test(e.name)) {
        const s = readFileSync(p, 'utf8')
        for (const m of s.matchAll(/['"`](\/[A-Za-z0-9_@%./ -]+\.(?:png|jpe?g|gif|webp|svg|ico|avif))(?:\?[^'"`]*)?['"`]/g)) {
          const rp = m[1]
          if (isKnownDynamic(rp)) continue
          seen.add(rp)
          const rel = rp.replace(/^\/+/, '')
          const ok =
            existsSync(join(ROOT, 'apps', 'web', 'public', rel)) ||
            existsSync(join(ROOT, 'deploy', 'server-root', rel)) ||
            existsSync(join(ROOT, 'apps', 'miniapp-taro', 'src', 'assets', 'remote', rel)) ||
            existsSync(join(ROOT, 'apps', 'miniapp-taro', 'src', rel)) ||
            existsSync(join(ROOT, 'apps', 'mobile-rn', rel))
          if (!ok) missing.push(rp)
        }
      }
    }
  }
  for (const r of scanRoots) walk(join(ROOT, r))
  assert.ok(seen.size >= 300, `根相对图片引用数异常偏少: ${seen.size}`)
  assert.deepEqual(missing, [], `源码引用了不存在的站内图片: ${missing.slice(0, 10).join(', ')}`)
})

test('S9 运维指南与现架构一致:主站反代 + 服务入口 + 不再保留旧独立域名/DNS 指引', () => {
  const doc = read('deploy/README.md')
  assert.match(doc, /www\.aizhs\.top\/remote-images\/model\.png/, '缺主站反代验证地址')
  assert.match(doc, /install-image-cdn-service\.ps1/, '缺现役服务安装入口')
  assert.match(doc, /127\.0\.0\.1:80/, '缺仅环回监听说明')
  assert.ok(!doc.includes('img.aizhs.top'), '仍残留已退场的独立图片域名指引,会误导运维去改 DNS')
})
