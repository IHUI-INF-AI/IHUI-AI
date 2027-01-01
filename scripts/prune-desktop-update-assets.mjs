#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * prune-desktop-update-assets.mjs — 清理生产机 `apps/web/updates` 里的历史桌面更新包(2027-01-01 立)。
 *
 * 背景: 桌面端每发一版就把 `ihui-<ver>-windows-x86_64.zip(.sig)` 传到生产机 updates 目录,
 * 但发布链从没人删旧版 —— 实测 1.49.6 / 1.49.7 / 1.49.8 三份共 781.5MB 全留着。
 * 桌面客户端自更新只读线上 `desktop-feed.json` 指向的当前版;其它版本都是历史安装包,必须自动回收。
 *
 * 规则(宁可不删,绝不误删):
 *   1. 只处理 `ihui-<x.y.z>-windows-x86_64.zip` 与同名 `.sig`;
 *   2. 必须先从线上 feed 读到当前版本,且该版本文件确实在目录里,否则判「未判定」一个不删;
 *   3. 当前版本永久保留;上传不足 graceMs(默认 30 分钟)的新文件保留,避免删掉正在灰度/切换中的下一版;
 *   4. 其余旧版本 zip 与 sig 成对删除。
 */
import fs from 'node:fs'
import path from 'node:path'

export const DESKTOP_UPDATE_FILE_RE = /^ihui-(\d+\.\d+\.\d+)-windows-x86_64\.zip(\.sig)?$/
export const DEFAULT_GRACE_MS = 30 * 60 * 1000
// 生产机实测(2027-01-01):裸域 aizhs.top 对 Node fetch 会 308/fetch failed,带 www 的正常 200;
// 另保留本机 Next 双槽端口兜底,全失败则判未判定一个不删。
export const DEFAULT_FEED_URLS = [
  'https://www.aizhs.top/desktop-feed.json',
  'http://127.0.0.1:8851/desktop-feed.json',
  'http://127.0.0.1:8852/desktop-feed.json',
]

export function extractFeedVersion(doc) {
  const candidates = [
    doc?.payload?.url,
    doc?.urls?.['windows-x86_64']?.url,
    doc?.url,
  ].filter((x) => typeof x === 'string')
  for (const url of candidates) {
    const m = /ihui-(\d+\.\d+\.\d+)-windows-x86_64\.zip/.exec(url)
    if (m) return m[1]
  }
  return ''
}

export function planDesktopUpdatePrune({ files, keepVersion, now = Date.now(), graceMs = DEFAULT_GRACE_MS }) {
  const valid = files.filter((f) => DESKTOP_UPDATE_FILE_RE.test(f.name))
  if (!valid.length) return { ok: true, keep: [], removed: [], undetermined: '' }
  if (!keepVersion) return { ok: false, keep: [], removed: [], undetermined: '线上 feed 未给出 Windows 更新包版本' }
  if (!valid.some((f) => DESKTOP_UPDATE_FILE_RE.exec(f.name)?.[1] === keepVersion)) {
    return { ok: false, keep: [], removed: [], undetermined: `线上版本 ${keepVersion} 的更新包不在目录里,拒绝删除` }
  }
  const keep = []
  const removed = []
  for (const f of valid) {
    const version = DESKTOP_UPDATE_FILE_RE.exec(f.name)?.[1]
    const fresh = now - f.mtimeMs < graceMs
    if (version === keepVersion || fresh) keep.push(f)
    else removed.push(f)
  }
  return { ok: true, keep, removed, undetermined: '' }
}

export async function sweepDesktopUpdateAssets({
  repoRoot,
  dryRun = false,
  out = () => {},
  feedUrl = '',
  fetchImpl = fetch,
  graceMs = DEFAULT_GRACE_MS,
  now = Date.now(),
} = {}) {
  const dir = path.join(repoRoot, 'apps', 'web', 'updates')
  try {
    if (!fs.existsSync(dir)) return { ok: true, keep: [], removed: [] }
    const entries = fs.readdirSync(dir).filter((name) => DESKTOP_UPDATE_FILE_RE.test(name))
    if (!entries.length) return { ok: true, keep: [], removed: [] }
    const files = entries.map((name) => {
      const st = fs.statSync(path.join(dir, name))
      return { name, mtimeMs: st.mtimeMs, size: st.size }
    })
    const urls = feedUrl ? [feedUrl] : DEFAULT_FEED_URLS
    let doc = null
    let lastErr = ''
    for (const u of urls) {
      try {
        const res = await fetchImpl(u, { signal: AbortSignal.timeout(15_000) })
        if (!res.ok) {
          lastErr = `${u} HTTP ${res.status}`
          continue
        }
        doc = await res.json()
        break
      } catch (e) {
        lastErr = `${u} ${String(e?.message ?? e).slice(0, 80)}`
      }
    }
    if (!doc) return { ok: false, removed: [], undetermined: `desktop-feed 取不到: ${lastErr}` }
    const keepVersion = extractFeedVersion(doc)
    const plan = planDesktopUpdatePrune({ files, keepVersion, now, graceMs })
    if (!plan.ok) {
      out(`[apk-relay] 桌面更新包回收未判定(一个文件都没删): ${plan.undetermined}`)
      return { ok: false, removed: [], undetermined: plan.undetermined }
    }
    if (dryRun || !plan.removed.length) return { ok: true, keep: plan.keep, removed: [] }
    let freed = 0
    for (const f of plan.removed) {
      fs.rmSync(path.join(dir, f.name), { force: true })
      freed += f.size
    }
    out(
      `[apk-relay] ✓ 顺手回收历史桌面更新包:删 ${plan.removed.length} 个 / 回收 ${(freed / 1048576).toFixed(1)} MB,` +
        `现留当前版 ${keepVersion} 与 ${Math.round(graceMs / 60000)} 分钟内新上传文件`,
    )
    return { ok: true, keep: plan.keep, removed: plan.removed, freedBytes: freed }
  } catch (e) {
    out(`[apk-relay] 桌面更新包回收异常(不阻断中继): ${String(e?.message ?? e).slice(0, 160)}`)
    return { ok: false, removed: [], undetermined: String(e?.message ?? e) }
  }
}
