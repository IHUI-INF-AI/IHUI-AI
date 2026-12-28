// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * APK 整包更新的判据取证(2026-11-04 立)。
 *
 * 钉六件事,每条都对应一个"看起来在跑、其实判反了"的高发点:
 *   ① 版本比较必须**读不懂就答 null**,不许把"看不懂"伪装成"一样新";
 *   ② 服务端 hasUpdate 有假阳性(当前版本未登记 ⇒ currentBuild 记 0 ⇒ 任何 latest 行都算新),
 *      客户端必须自己再比一次 —— 服务端说新、版本号却相等 ⇒ 不提示;
 *   ③ 非 Android 环境**不碰**服务端接口,直接 unsupported;
 *   ④ 没有任何原生模块时,点了更新要开浏览器,**且不许先在应用内白下 90MB**;
 *   ⑤ 有原生模块时才走"下载 → content:// → 系统安装器",且意图参数必须是 APK 的 mime type;
 *   ⑥ 用户关掉的一次性提示,在新一轮查到更新时必须复位。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { version as PKG_VERSION } from '../../../package.json'
// 只作类型锚点(import() 类型注解被 eslint consistent-type-imports 禁止,且会被 hoist 抹掉)
import type * as RangedDownloadModule from '../ranged-download'

/** 服务端"更新"版本:必须永远高于当前包版本,否则夹具会静默落到 up-to-date(1.28 统一后踩到)。 */
const LATEST_VERSION = (() => {
  const parts = PKG_VERSION.split('.').map((n) => Number.parseInt(n, 10) || 0)
  while (parts.length < 3) parts.push(0)
  parts[2] = (parts[2] ?? 0) + 1
  return parts.join('.')
})()

const h = vi.hoisted(() => ({
  checkAppVersion: vi.fn(),
  createDownloadResumable: vi.fn(),
  getContentUriAsync: vi.fn(),
  startActivity: vi.fn(),
  startActivityAsync: vi.fn(),
  downloadAsync: vi.fn(),
}))

/** 分片腿接管点:null ⇒ 默认判"服务端不支持 Range",让用例落到单流降级腿。 */
const ranged = vi.hoisted(() => ({
  impl: null as
    null | ((options: unknown) => Promise<{ uri: string; bytes: number; connections: number }>),
}))

/**
 * 选腿接管点:默认恒等(既有用例全部保持原 URL),个别用例改成返回国内腿,
 * 用来证明 applyApkUpdate 真的把选腿结果交给了下载器 —— 否则"选腿模块写了但没接上"
 * 这类同错(实现与夹具一起绿)测不出来。
 */
const legChoice = vi.hoisted(() => ({ url: null as string | null }))

/**
 * npm 镜像腿接管点:默认恒"镜像包不可用" ⇒ 既有用例继续验证回退到混合腿/快腿/Gitee。
 * 单独接管避免用例真发跨域 XHR 到 npm CDN(既慢又会随线上是否发版而漂)。
 */
const npmMirror = vi.hoisted(() => ({
  impl: null as null | (() => Promise<never>),
}))

vi.mock('../npm-mirror-download', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../npm-mirror-download')>()
  return {
    ...actual,
    fetchNpmLatestApkVersion: async () => null,
    downloadApkFromNpmMirror: () =>
      npmMirror.impl ? npmMirror.impl() : Promise.reject(new Error('测试:npm 镜像包不可用')),
  }
})

vi.mock('@ihui/api-client', () => ({
  checkAppVersion: h.checkAppVersion,
}))

/**
 * expo-file-system 的真身 import expo-modules-core(原生模块),vitest 下解析失败会让
 * **整个测试文件加载不进来**(一条断言都没跑)。父路径在 vitest.config.ts 已有替身,
 * 但本模块用的是 `expo-file-system/legacy` 子路径 ⇒ 必须在这里局部替身。
 */
vi.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  createDownloadResumable: h.createDownloadResumable,
  deleteAsync: vi.fn().mockResolvedValue(undefined),
  getContentUriAsync: h.getContentUriAsync,
}))

/**
 * 多分片腿接管点:默认恒"清单不可用" ⇒ 普通用例落到原来的单文件腿,
 * 与 2026-11-04 那组老断言(createDownloadResumable 被调用)保持同一口径。
 */
const parts = vi.hoisted(() => ({
  calls: 0,
  lastOptions: null as null | Record<string, unknown>,
  impl: null as
    null | ((options: unknown) => Promise<{ uri: string; bytes: number; connections: number }>),
}))

/** 选腿的 IO 面在 apk-download-legs.test.ts 单独钉;这里只接管出口,避免用例真发探针。 */
vi.mock('../apk-download-legs', () => ({
  APK_CN_LEG_URL:
    'https://gitee.com/JLSLSSZWHYXGS_0/IHUI-AI/releases/download/mobile-apk-latest/ihui-ai-latest.apk',
  APK_MIN_BYTES: 52_428_800,
  APK_PARTS_MANIFEST_URL:
    'https://gitee.com/JLSLSSZWHYXGS_0/IHUI-AI/releases/download/mobile-apk-latest/ihui-ai-parts.json',
  buildSelfHostedApkUrl: (version: unknown, build?: unknown) => {
    const v = String(version ?? '').trim()
    const b = String(build ?? '').trim()
    return /^\d+\.\d+\.\d+$/.test(v) && /^[1-9]\d*$/.test(b)
      ? `https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-${v}-${b}.apk`
      : null
  },
  isSelfHostedApkUrl: (raw: string) => {
    try {
      const u = new URL(raw)
      return (
        u.protocol === 'https:' &&
        u.origin === 'https://fast.aizhs.top:8443' &&
        u.pathname.startsWith('/downloads/mobile/') &&
        u.pathname.endsWith('.apk')
      )
    } catch {
      return false
    }
  },
  isSelfHostedApkDownloadUrl: (raw: string) => {
    try {
      const u = new URL(raw)
      return (
        u.protocol === 'https:' &&
        u.origin === 'https://fast.aizhs.top:8443' &&
        ((u.pathname.startsWith('/downloads/mobile/') && u.pathname.endsWith('.apk')) ||
          u.pathname === '/api/app-version/download/latest')
      )
    } catch {
      return false
    }
  },
  resolveApkDownloadUrl: async (primary: string) => ({
    url: legChoice.url ?? primary,
    leg: legChoice.url ? 'cn' : 'site',
    reason: '测试夹具',
    probed: Boolean(legChoice.url),
  }),
}))

/** 多分片的调度细节在 multipart-download.test.ts 单独钉;这里只钉"失败必须回退单文件腿"。 */
vi.mock('../multipart-download', () => ({
  downloadApkParts: (options: unknown) => {
    parts.calls += 1
    parts.lastOptions = options as Record<string, unknown>
    return parts.impl
      ? parts.impl(options)
      : Promise.reject(new Error('测试:清单不可用,回退单文件腿'))
  },
}))

/**
 * 分片腿的调度细节在 `ranged-download.test.ts` 里单独钉。这一份只钉**选腿**:
 * 默认让分片腿回 RangeUnsupported ⇒ 落到单流,下面三个用例判的就是这条降级腿的老行为;
 * 需要验"分片腿成功"的用例用 `ranged.impl` 临时接管。
 * 用 importOriginal 保留真实的错误类:默认实现抛 `RangeUnsupportedError` 让普通用例
 * 落到单流腿;而选腿判据是「除取消外任何分片失败都降级」(2026-11-04 真机教训),
 * 所以下面另有 `it.each` 逐类证明普通 Error 也会退回单流,不再只认那一个类。
 */
vi.mock('../ranged-download', async (importOriginal) => {
  const actual = await importOriginal<typeof RangedDownloadModule>()
  return {
    ...actual,
    downloadRanged: (options: unknown) =>
      ranged.impl
        ? ranged.impl(options)
        : Promise.reject(new actual.RangeUnsupportedError('测试:分片腿默认关闭')),
  }
})

type ExpoGlobalShape = { expo?: { modules?: Record<string, unknown> } }

/** 装/拆原生意图模块的假注册表(探测读的就是 globalThis.expo.modules,见 apk-update 头注)。 */
function setNativeLauncher(present: boolean): void {
  const g = globalThis as unknown as ExpoGlobalShape
  if (!present) {
    delete g.expo
    return
  }
  g.expo = {
    modules: { ExpoIntentLauncher: { startActivity: h.startActivity } },
  }
}

async function setPlatform(os: 'android' | 'ios' | 'web'): Promise<void> {
  const rn = (await import('react-native')) as unknown as {
    Platform: { OS: string }
  }
  Object.defineProperty(rn.Platform, 'OS', { value: os, configurable: true })
}

/**
 * 每个用例拿一份全新模块(store 是模块级单例,不重置会串味)。
 * 与 ota-update.test.ts 同一条陷阱:resetModules 之后要**先重新 import react-native 再改 OS**,
 * 否则拿到旧实例,所有用例静默落到 wrong 分支。
 */
async function freshModule(os: 'android' | 'ios' | 'web' = 'android') {
  vi.resetModules()
  // 刻意**不** stub __DEV__:src/lib/config.ts 在 !IS_DEV_BUILD 且 API 基址是本机回环时
  // 直接抛错拒绝启动(测试环境 env 钉的就是 localhost:8802)。本模块也不按 dev/release 分叉
  // (整包更新在 dev 里同样要能查到),所以这里保持 vitest 默认(非 production ⇒ 视为开发档)。
  await setPlatform(os)
  return await import('../apk-update')
}

/**
 * 服务端"有更新"的标准响应;各用例只改必要的字段。
 * latestVersion 必须**高于** src/lib/config.ts 的 APP_VERSION(package.json 的 version):
 * 客户端会用自己的版本号再复核一次(见 decideHasUpdate),夹具一旦落后于当前版本,
 * 整组"查到更新 → 下载 → 安装"用例都会静默落到 up-to-date 而假红。
 */
function updateResponse(overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    data: {
      hasUpdate: true,
      latestVersion: LATEST_VERSION,
      downloadUrl: 'https://example.test/ihui-ai-latest.apk',
      releaseNotes: null,
      forceUpdate: false,
      ...overrides,
    },
  }
}

beforeEach(() => {
  h.checkAppVersion.mockReset()
  h.createDownloadResumable.mockReset()
  h.getContentUriAsync.mockReset()
  h.startActivity.mockReset()
  h.startActivityAsync.mockReset()
  h.downloadAsync.mockReset()
  ranged.impl = null
  npmMirror.impl = null
  parts.impl = null
  parts.calls = 0
  parts.lastOptions = null
  legChoice.url = null
  setNativeLauncher(false)
})

describe('版本比较:读不懂必须答 null', () => {
  it('按段比大小,段数不同按 0 补?不 —— 缺段视为 0', async () => {
    const { compareVersions } = await freshModule()
    expect(compareVersions('0.0.9', '0.0.5')).toBe(1)
    expect(compareVersions('0.0.5', '0.0.9')).toBe(-1)
    expect(compareVersions('0.0.5', '0.0.5.0')).toBe(0)
    // CI 派生的 `<base>.<UTC YYYYMMDD>` 与三段版号混比:0.0.5.20261104 仍低于 0.0.9
    expect(compareVersions('0.0.5.20261104', '0.0.9')).toBe(-1)
  })

  it('非 X.Y[.Z[.W]] 形态 ⇒ null(不冒充"一样新")', async () => {
    const { compareVersions } = await freshModule()
    expect(compareVersions('latest', '0.0.5')).toBeNull()
    expect(compareVersions('0.0.5', '')).toBeNull()
    expect(compareVersions('0.0.5-beta', '0.0.5')).toBeNull()
  })
})

describe('是否有更新:服务端结论 + 客户端复核', () => {
  it('服务端说新、但版本号相等 ⇒ 不提示(当前版本未登记造成的假阳性)', async () => {
    const { decideHasUpdate } = await freshModule()
    expect(
      decideHasUpdate({
        serverHasUpdate: true,
        latestVersion: '0.0.5',
        currentVersion: '0.0.5',
      }),
    ).toBe(false)
  })

  it('服务端说新、版本号也确实更新 ⇒ 提示', async () => {
    const { decideHasUpdate } = await freshModule()
    expect(
      decideHasUpdate({
        serverHasUpdate: true,
        latestVersion: '0.0.9',
        currentVersion: '0.0.5',
      }),
    ).toBe(true)
  })

  it('服务端 latest 的 build 不大于本机 build ⇒ 不提示(防降级硬闸)', async () => {
    const { decideHasUpdate } = await freshModule()
    // 2026-12-09 真机事故:版本字符串看起来更新(1.29.4 > 1.29.2),但本机实际是 26160139,
    // 服务端 latest 只有 26160134 ⇒ 这是降级包,必须拒绝。
    expect(
      decideHasUpdate({
        serverHasUpdate: true,
        latestVersion: '1.29.4',
        currentVersion: '1.29.2',
        latestBuildNumber: 26160134,
        currentBuildNumber: 26160139,
      }),
    ).toBe(false)
    // 正向对照:latest build 确实更大 ⇒ 允许提示
    expect(
      decideHasUpdate({
        serverHasUpdate: true,
        latestVersion: '1.29.4',
        currentVersion: '1.29.2',
        latestBuildNumber: 26160140,
        currentBuildNumber: 26160139,
      }),
    ).toBe(true)
  })

  it('服务端说没有 ⇒ 不提示(哪怕版本号看起来更新)', async () => {
    const { decideHasUpdate } = await freshModule()
    expect(
      decideHasUpdate({
        serverHasUpdate: false,
        latestVersion: '9.9.9',
        currentVersion: '0.0.5',
      }),
    ).toBe(false)
  })

  it('版本号读不懂 ⇒ 退回信任服务端,但不因"读不懂"自行判成有更新', async () => {
    const { decideHasUpdate } = await freshModule()
    expect(
      decideHasUpdate({
        serverHasUpdate: true,
        latestVersion: 'vNext',
        currentVersion: '0.0.5',
      }),
    ).toBe(true)
    expect(
      decideHasUpdate({
        serverHasUpdate: false,
        latestVersion: 'vNext',
        currentVersion: '0.0.5',
      }),
    ).toBe(false)
    expect(
      decideHasUpdate({
        serverHasUpdate: true,
        latestVersion: null,
        currentVersion: '0.0.5',
      }),
    ).toBe(false)
  })
})

describe('检查:环境判定与状态落库', () => {
  it('web ⇒ unsupported,且不打服务端接口', async () => {
    const mod = await freshModule('web')
    await expect(mod.checkApkUpdate()).resolves.toBe('unsupported')
    expect(h.checkAppVersion).not.toHaveBeenCalled()
  })

  it('服务端说没有更新 ⇒ up-to-date', async () => {
    h.checkAppVersion.mockResolvedValue(
      updateResponse({ hasUpdate: false, latestVersion: '0.0.5' }),
    )
    const mod = await freshModule()
    await expect(mod.checkApkUpdate()).resolves.toBe('up-to-date')
    expect(h.checkAppVersion).toHaveBeenCalledTimes(1)
    expect(mod.apkSnapshot().latestVersion).toBe('0.0.5')
    expect(mod.apkSnapshot().downloadUrl).toBeNull()
  })

  it('查到真更新 ⇒ available,并把下载地址与说明落库', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ releaseNotes: '修复若干问题' }))
    const mod = await freshModule()
    await expect(mod.checkApkUpdate()).resolves.toBe('available')
    const snap = mod.apkSnapshot()
    expect(snap.latestVersion).toBe(LATEST_VERSION)
    expect(snap.downloadUrl).toBe('https://example.test/ihui-ai-latest.apk')
    expect(snap.releaseNotes).toBe('修复若干问题')
    expect(snap.dismissed).toBe(false)
    // 绝不静默下载:检查阶段一次下载都不许发起
    expect(h.createDownloadResumable).not.toHaveBeenCalled()
  })

  it('版本号与构建号齐全 ⇒ 优先改写为生产自建直出地址(零成本高速源)', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ latestBuildNumber: 103402000 }))
    const mod = await freshModule()
    await expect(mod.checkApkUpdate()).resolves.toBe('available')
    expect(mod.apkSnapshot().downloadUrl).toBe(
      `https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-${LATEST_VERSION}-103402000.apk`,
    )
  })

  it('服务端报错 ⇒ error,不抛异常', async () => {
    h.checkAppVersion.mockRejectedValue(new Error('boom'))
    const mod = await freshModule()
    await expect(mod.checkApkUpdate()).resolves.toBe('error')
    // 错误文案统一过共享层 toUserFriendlyMessage:未知英文错误不外泄,落通用中文兜底。
    expect(mod.apkSnapshot().lastError).toBe('操作失败,请稍后重试')
  })

  it('关掉的一次性提示,在新一轮查到更新时复位', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    const mod = await freshModule()
    await mod.checkApkUpdate()
    mod.dismissApkPrompt()
    expect(mod.apkSnapshot().dismissed).toBe(true)
    await mod.checkApkUpdate()
    expect(mod.apkSnapshot().dismissed).toBe(false)
  })
})

describe('安装能力探测', () => {
  it('没有原生意图模块 ⇒ canInstallInApp 为 false', async () => {
    const mod = await freshModule()
    expect(mod.canInstallInApp()).toBe(false)
  })

  it('注册表里有 ExpoIntentLauncher.startActivity ⇒ 可应用内直装', async () => {
    setNativeLauncher(true)
    const mod = await freshModule()
    expect(mod.canInstallInApp()).toBe(true)
  })

  it('非 Android 即便有模块也不走 APK 通道', async () => {
    setNativeLauncher(true)
    const mod = await freshModule('ios')
    expect(mod.canInstallInApp()).toBe(false)
  })
})

describe('下载 + 安装', () => {
  it('无原生模块 ⇒ 开浏览器,且**不下载**(不白下 90MB)', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    const mod = await freshModule()
    // 顺序有讲究:必须**在 freshModule 之后**再取 react-native —— freshModule 内部
    // vi.resetModules() 会重建替身实例,先取再改等于改在旧对象上,断言永远是 0 次调用。
    const rn = (await import('react-native')) as unknown as {
      Linking: { openURL: (url: string) => Promise<void> }
    }
    const openURL = vi.fn(async () => undefined)
    rn.Linking.openURL = openURL
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')
    expect(openURL).toHaveBeenCalledWith('https://example.test/ihui-ai-latest.apk')
    expect(h.createDownloadResumable).not.toHaveBeenCalled()
    expect(mod.apkSnapshot().installMode).toBe('browser')
  })

  it('有原生模块 ⇒ 下载到缓存 → content:// → 系统安装器(APK mime)', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    h.downloadAsync.mockResolvedValue({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
    })
    h.createDownloadResumable.mockReturnValue({
      downloadAsync: h.downloadAsync,
    })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    // 下载参数:目标文件名带版本号(重试可复用、升级不会拿旧包)
    expect(h.createDownloadResumable).toHaveBeenCalledTimes(1)
    expect(h.createDownloadResumable).toHaveBeenCalledWith(
      'https://example.test/ihui-ai-latest.apk',
      `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
      expect.anything(),
      expect.any(Function),
    )
    expect(h.getContentUriAsync).toHaveBeenCalledWith(`file:///cache/ihui-ai-${LATEST_VERSION}.apk`)
    expect(h.startActivity).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://zh.ai.sq.FileSystemFileProvider/apk',
      flags: 1,
      type: 'application/vnd.android.package-archive',
    })
    expect(mod.apkSnapshot().installMode).toBe('in-app')
    expect(mod.apkSnapshot().progress).toBe(100)
  })

  it('npm 镜像腿内部取消(非用户点取消)⇒ 不许把状态晾在 0%,必须继续回退快腿并装成功', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    h.downloadAsync.mockResolvedValue({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
    })
    h.createDownloadResumable.mockReturnValue({ downloadAsync: h.downloadAsync })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    const { DownloadCancelledError } = await import('../ranged-download')
    npmMirror.impl = async () => {
      throw new DownloadCancelledError()
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')
    expect(h.createDownloadResumable).toHaveBeenCalledTimes(1)
    expect(mod.apkSnapshot().progress).toBe(100)
  })

  it('自建直出源优先 ⇒ 先走快腿+Gitee 混合加速;分片不可用立即退回原生单流直写盘', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ latestBuildNumber: 103402000 }))
    h.downloadAsync.mockResolvedValue({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
    })
    h.createDownloadResumable.mockReturnValue({
      downloadAsync: h.downloadAsync,
      pauseAsync: vi.fn().mockResolvedValue(undefined),
    })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    ranged.impl = async () => {
      throw new Error('自建源应走原生单流,不该走 JS Range')
    }
    parts.impl = async () => {
      throw new Error('自建源成功时不该再走 Gitee 分片')
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    // 第一次进入分片入口是混合加速(带 fastPrefix),它失败后才落回快腿原生单流整包
    expect(parts.calls).toBe(1)
    expect((parts.lastOptions as { hybrid?: unknown } | null)?.hybrid).toBeTruthy()
    expect(h.createDownloadResumable).toHaveBeenCalledTimes(1)
    expect(String(h.createDownloadResumable.mock.calls[0]?.[0])).toBe(
      `https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-${LATEST_VERSION}-103402000.apk`,
    )
    expect(mod.apkSnapshot().downloadLeg).toBe('site')
    expect(mod.apkSnapshot().connections).toBe(1)
  })

  it('分片可用且快腿可达 ⇒ 混合加速:快腿原生 Range 前缀 + Gitee 分片同时跑,记录双源均速', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ latestBuildNumber: 103402000 }))
    h.createDownloadResumable.mockImplementation(
      (
        _url: string,
        target: string,
        _opts: unknown,
        onProgress: (p: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void,
      ) => ({
        downloadAsync: async () => {
          onProgress({
            totalBytesWritten: 500_000,
            totalBytesExpectedToWrite: 1_000_000,
          })
          return { uri: target, status: 206 }
        },
        pauseAsync: vi.fn().mockResolvedValue(undefined),
      }),
    )
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    parts.impl = async (options) => {
      const opts = options as {
        uri: string
        hybrid?: {
          giteeParts: number
          downloadFastPrefix: (
            uri: string,
            bytes: number,
            onProgress: (written: number) => void,
            cancellation: unknown,
          ) => Promise<void>
        }
      }
      expect(opts.hybrid?.giteeParts).toBeGreaterThan(0)
      await opts.hybrid!.downloadFastPrefix(opts.uri, 1_000_000, () => {}, {
        isCancelled: false,
        onCancel: () => () => {},
      })
      return { uri: opts.uri, bytes: 5_000_000, connections: 17 }
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    expect(h.createDownloadResumable).toHaveBeenCalledTimes(1)
    const call = h.createDownloadResumable.mock.calls[0]
    expect(String(call?.[0])).toBe(
      `https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-${LATEST_VERSION}-103402000.apk`,
    )
    expect((call?.[2] as { headers?: Record<string, string> })?.headers?.Range).toBe(
      'bytes=0-999999',
    )
    const snap = mod.apkSnapshot()
    expect(snap.sourceHost).toBe('fast.aizhs.top + gitee.com')
    expect(snap.finalBytesPerSecond).toBeGreaterThan(0)
    expect(snap.progress).toBe(100)
  })

  it('混合腿不可用后快腿瞬时断连(边缘重启/网络抖动)⇒ 同一条 fast 直链自动重试成功,不掉进 Gitee 慢腿', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ latestBuildNumber: 103402000 }))
    h.downloadAsync.mockRejectedValueOnce(new Error('连接被重置')).mockResolvedValueOnce({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
    })
    h.createDownloadResumable.mockReturnValue({
      downloadAsync: h.downloadAsync,
      pauseAsync: vi.fn().mockResolvedValue(undefined),
    })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    parts.impl = async () => {
      throw new Error('混合腿不可用,退回快腿单流')
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    expect(parts.calls).toBe(1)
    expect(h.createDownloadResumable).toHaveBeenCalledTimes(2)
    expect(mod.apkSnapshot().downloadLeg).toBe('site')
  })

  it('下完写真实均速与源主机:均速按落盘字节÷墙钟算,不拿瞬时窗口冒充', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ latestBuildNumber: 103402000 }))
    const TOTAL = 5_000_000
    h.createDownloadResumable.mockImplementation(
      (
        _url: string,
        _target: string,
        _opts: unknown,
        onProgress: (p: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void,
      ) => ({
        downloadAsync: async () => {
          // 两个样本才报速率;这里先推一半再推满,收尾必须落 100%。
          onProgress({
            totalBytesWritten: TOTAL / 2,
            totalBytesExpectedToWrite: TOTAL,
          })
          onProgress({
            totalBytesWritten: TOTAL,
            totalBytesExpectedToWrite: TOTAL,
          })
          return { uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk` }
        },
        pauseAsync: vi.fn().mockResolvedValue(undefined),
      }),
    )
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    const snap = mod.apkSnapshot()
    expect(snap.sourceHost).toBe('fast.aizhs.top:8443')
    expect(snap.finalElapsedMs).toBeGreaterThan(0)
    // 5MB / 极短耗时 ⇒ 一定是个正数;关键是它来自"总字节÷总耗时",不是最后一个窗口样本
    expect(snap.finalBytesPerSecond).toBeGreaterThan(0)
    expect(snap.progress).toBe(100)
  })

  it('混合腿与快腿都不可达 ⇒ 先在快腿重试 3 次,再回退 Gitee 分片腿兜底', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ latestBuildNumber: 103402000 }))
    h.downloadAsync.mockRejectedValue(new Error('IPv6 不可达'))
    h.createDownloadResumable.mockReturnValue({
      downloadAsync: h.downloadAsync,
      pauseAsync: vi.fn().mockResolvedValue(undefined),
    })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    parts.impl = async (options) => {
      // 第一次带 hybrid 是「快腿前缀 + Gitee 分片」混合尝试;失败后第二次才是纯 Gitee 分片兜底
      if ((options as { hybrid?: unknown }).hybrid) throw new Error('混合腿不可用')
      return {
        uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
        bytes: 70_817_497,
        connections: 16,
      }
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    expect(parts.calls).toBe(2)
    // 2026-12-23 根治:瞬时断连先在同一条 fast 直链重试,最多 3 次仍不通才降级 Gitee
    expect(h.createDownloadResumable).toHaveBeenCalledTimes(3)
    expect(mod.apkSnapshot().downloadLeg).toBe('cn')
  })

  it('分片腿可用 ⇒ 直接装,不探单文件腿、不下单流', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    parts.impl = async () => ({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
      bytes: 83_310_445,
      connections: 16,
    })
    ranged.impl = async () => {
      throw new Error('分片腿成功后不该再走单文件 Range')
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    expect(parts.calls).toBe(1)
    expect(parts.lastOptions).toMatchObject({
      expectedVersion: LATEST_VERSION,
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
      concurrency: 16,
    })
    expect(String(parts.lastOptions?.['manifestUrl'])).toContain('ihui-ai-parts.json')
    // 分片腿在,就不该再回到单流:老腿一次都不许发。
    expect(h.createDownloadResumable).not.toHaveBeenCalled()
    expect(mod.apkSnapshot().downloadLeg).toBe('cn')
    expect(h.getContentUriAsync).toHaveBeenCalledWith(`file:///cache/ihui-ai-${LATEST_VERSION}.apk`)
  })

  it('多分片腿不可用 ⇒ 回退单文件腿(不许直接把用户堵死)', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    h.downloadAsync.mockResolvedValue({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
    })
    h.createDownloadResumable.mockReturnValue({
      downloadAsync: h.downloadAsync,
    })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    parts.impl = async () => {
      throw new Error('清单 404')
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')
    expect(h.createDownloadResumable).toHaveBeenCalledTimes(1)
    expect(mod.apkSnapshot().installMode).toBe('in-app')
  })

  it('分片清单不可用 ⇒ 单文件 Range 分片接管,不回到单流', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    ranged.impl = async () => ({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
      bytes: 84915649,
      connections: 16,
    })
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    expect(parts.calls).toBe(1)
    expect(h.createDownloadResumable).not.toHaveBeenCalled()
    expect(mod.apkSnapshot().downloadLeg).toBe('site')
    expect(h.getContentUriAsync).toHaveBeenCalledWith(`file:///cache/ihui-ai-${LATEST_VERSION}.apk`)
    expect(h.startActivity).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://zh.ai.sq.FileSystemFileProvider/apk',
      flags: 1,
      type: 'application/vnd.android.package-archive',
    })
    expect(mod.apkSnapshot().installMode).toBe('in-app')
    expect(mod.apkSnapshot().progress).toBe(100)
  })

  it('分片腿与主单文件腿都失败 ⇒ 最后一层兜底 Gitee 单文件也能装', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    h.downloadAsync.mockRejectedValueOnce(new Error('主腿超时')).mockResolvedValueOnce({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
    })
    h.createDownloadResumable.mockReturnValue({
      downloadAsync: h.downloadAsync,
    })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    expect(h.createDownloadResumable).toHaveBeenCalledTimes(2)
    expect(h.createDownloadResumable.mock.calls[0]?.[0]).toBe(
      'https://example.test/ihui-ai-latest.apk',
    )
    expect(String(h.createDownloadResumable.mock.calls[1]?.[0])).toContain('ihui-ai-latest.apk')
    expect(String(h.createDownloadResumable.mock.calls[1]?.[0])).toContain('gitee.com')
    expect(mod.apkSnapshot().downloadLeg).toBe('cn')
  })

  it.each([
    ['首片停滞', '分片腿 45s 内 0 字节到货'],
    ['普通网络错误', '网络错误'],
    ['落盘不完整', '下载不完整:期望 84915649 字节'],
  ])('分片腿 %s ⇒ 立刻退回原生单流,绝不把 0%% 伪装成下载中', async (_label, message) => {
    h.checkAppVersion.mockResolvedValue(updateResponse())
    h.downloadAsync.mockResolvedValue({
      uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
    })
    h.createDownloadResumable.mockReturnValue({
      downloadAsync: h.downloadAsync,
    })
    h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
    h.startActivity.mockResolvedValue(undefined)
    ranged.impl = async () => {
      throw new Error(message)
    }
    setNativeLauncher(true)

    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('installing')

    expect(h.createDownloadResumable).toHaveBeenCalledTimes(1)
    expect(h.getContentUriAsync).toHaveBeenCalledWith(`file:///cache/ihui-ai-${LATEST_VERSION}.apk`)
    expect(mod.apkSnapshot().installMode).toBe('in-app')
  })

  describe('下载腿接线:选腿结果必须真的流到下载器', () => {
    const CN =
      'https://gitee.com/JLSLSSZWHYXGS_0/IHUI-AI/releases/download/mobile-apk-latest/ihui-ai-latest.apk'

    async function arrange() {
      h.checkAppVersion.mockResolvedValue(updateResponse())
      h.downloadAsync.mockResolvedValue({
        uri: `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
      })
      h.createDownloadResumable.mockReturnValue({
        downloadAsync: h.downloadAsync,
      })
      h.getContentUriAsync.mockResolvedValue('content://zh.ai.sq.FileSystemFileProvider/apk')
      h.startActivity.mockResolvedValue(undefined)
      setNativeLauncher(true)
      const mod = await freshModule()
      await mod.checkApkUpdate()
      return mod
    }

    it('选腿返回国内腿 ⇒ 下载器收到的就是国内腿 URL,store 记 cn', async () => {
      legChoice.url = CN
      const mod = await arrange()
      await expect(mod.applyApkUpdate()).resolves.toBe('installing')
      expect(h.createDownloadResumable).toHaveBeenCalledWith(
        CN,
        `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
        expect.anything(),
        expect.any(Function),
      )
      expect(mod.apkSnapshot().downloadLeg).toBe('cn')
    })

    it('反向:选腿没换 URL ⇒ 仍是主腿,store 记 site', async () => {
      legChoice.url = null
      const mod = await arrange()
      await expect(mod.applyApkUpdate()).resolves.toBe('installing')
      expect(h.createDownloadResumable).toHaveBeenCalledWith(
        'https://example.test/ihui-ai-latest.apk',
        `file:///cache/ihui-ai-${LATEST_VERSION}.apk`,
        expect.anything(),
        expect.any(Function),
      )
      expect(mod.apkSnapshot().downloadLeg).toBe('site')
    })
  })

  it('服务端没给下载地址时点了也不炸,落 error', async () => {
    h.checkAppVersion.mockResolvedValue(updateResponse({ downloadUrl: null }))
    const mod = await freshModule()
    await mod.checkApkUpdate()
    await expect(mod.applyApkUpdate()).resolves.toBe('error')
    expect(mod.apkSnapshot().lastError).toBe('服务端没有下发安装包地址')
  })
})

/**
 * 2026-11-11 真机事故:系统安装器报 (33) packageinfo is null,用户按返回键回 APP 后,
 * 旧进程仍停在 installing;UI 把关闭/取消/重试全藏了,shouldAutoRecheckApk 又永久跳过
 * ⇒ 首页「正在打开安装程序…」一直转圈。以下每例都是旧实现会红的行为锁。
 */
describe('installing 出口:绝不留一张关不掉的转圈卡', () => {
  /** 无原生模块 ⇒ 浏览器降级腿,不下载、不碰原生模块,稳定落到 installing。 */
  async function reachInstalling(mod: Awaited<ReturnType<typeof freshModule>>): Promise<void> {
    // 顺序同既有用例:必须在 freshModule 之后取 react-native,改到旧实例上等于没改
    const rn = (await import('react-native')) as unknown as {
      Linking: { openURL: (url: string) => Promise<void> }
    }
    rn.Linking.openURL = vi.fn(async () => undefined)
    h.checkAppVersion.mockResolvedValue(updateResponse())
    await mod.checkApkUpdate()
    await mod.applyApkUpdate()
    expect(mod.apkSnapshot().state).toBe('installing')
  }

  it('看门狗超时 ⇒ 复位成 available,可重试', async () => {
    vi.useFakeTimers()
    try {
      const mod = await freshModule()
      await reachInstalling(mod)
      expect(mod.shouldAutoRecheckApk(0)).toBe(false) // 刚交出去不打扰
      await vi.advanceTimersByTimeAsync(mod.APK_INSTALL_WATCHDOG_MS)
      expect(mod.apkSnapshot().state).toBe('available')
      expect(mod.apkSnapshot().installMode).toBe(null)
      expect(mod.apkSnapshot().lastError).toMatch(/未返回结果/)
    } finally {
      vi.useRealTimers()
    }
  })

  it('stalled 而看门狗未跑 ⇒ 不再永久跳过 installing', async () => {
    vi.useFakeTimers()
    try {
      const mod = await freshModule()
      await reachInstalling(mod)
      // 只推系统时间、不推 timer 队列:旧实现这里恒 false(状态被永久钉死)
      vi.setSystemTime(Date.now() + mod.APK_INSTALL_WATCHDOG_MS + 1)
      expect(mod.shouldAutoRecheckApk(0)).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('用户点取消 ⇒ 立即复位,不必等 90 秒;复位幂等', async () => {
    const mod = await freshModule()
    await reachInstalling(mod)
    mod.cancelApkInstall()
    expect(mod.apkSnapshot().state).toBe('available')
    expect(mod.settleApkInstall()).toBe(false)
  })

  it('用户点关闭 ⇒ 卡片隐藏且状态一并收口(旧实现只设 dismissed,看门狗仍在跑)', async () => {
    const mod = await freshModule()
    await reachInstalling(mod)
    mod.dismissApkPrompt()
    const snap = mod.apkSnapshot()
    expect(snap.dismissed).toBe(true)
    expect(snap.state).toBe('available')
  })

  it('回前台:未过 settle 窗口保持原状,过了才复位', async () => {
    vi.useFakeTimers()
    try {
      const mod = await freshModule()
      await reachInstalling(mod)
      mod.onApkAppForeground()
      // 刚拉起安装器那几秒的权限弹窗不该被误判成"安装失败"
      expect(mod.apkSnapshot().state).toBe('installing')
      vi.setSystemTime(Date.now() + mod.APK_FOREGROUND_SETTLE_MS)
      mod.onApkAppForeground()
      expect(mod.apkSnapshot().state).toBe('available')
    } finally {
      vi.useRealTimers()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
