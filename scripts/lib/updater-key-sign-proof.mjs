// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 更新钥匙“配对”判据的第二道证据：让私钥**真签一个探针文件**，再用 tauri.conf.json 的
// 信任公钥验签（安全判据的单源是 scripts/desktop-updater-sig-verify.mjs，这里只做编排，不抄验签算法）。
//
// 立因（2026-12-30 实测）：官方加密 minisign 私钥（158 字节 EdScB2 blob）的密文段不是明文公钥——
// updater-key-pairing.mjs 的“内嵌公钥偏移”（blob 末 96..64 字节）对这把加密钥匙读到的是密文字节
// （1a504b9e…），与 conf 里钉死的 d67ea113…(keynum 6179…) 不等 → 被误报 orphan，本机一键发版
// 在签名前被卡死。实测把该私钥真签一个探针文件、用 conf 的公钥做 Ed25519 验签得到 true，签名
// keyId 也是 61799d76dd050ea4：钥匙本来就是配对的。失败方向不放松——只有真签真验通过才放行，
// 拿错钥匙/签不动/验不过一律 ok:false 并给具体原因。
//
// 可注入 runSigner 供单测用 node:crypto 伪造签名器，默认走 `pnpm exec tauri signer sign`。
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { __test__ as sigVerify } from '../desktop-updater-sig-verify.mjs'

/** 默认签名器：用仓库里已安装的 tauri CLI 签探针文件（tauri signer sign 会在探针旁写出 `<probe>.sig`）。 */
function defaultRunSigner(probePath, { keyText, password, cwd }) {
  const r = spawnSync('pnpm', ['exec', 'tauri', 'signer', 'sign', probePath], {
    cwd,
    shell: true,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      TAURI_SIGNING_PRIVATE_KEY: keyText,
      TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password,
    },
  })
  const stderr = r.stderr ? r.stderr.toString('utf8') : ''
  return { status: r.status, stderr: stderr.slice(-400) }
}

/**
 * 真签真验：私钥签探针 → conf 信任公钥验签。
 * @returns {{ok: boolean, detail?: string, reason?: string}}
 */
export function proveUpdaterKeyPairingBySign({ keyText, password, confPubkey, cwd, runSigner = defaultRunSigner }) {
  if (typeof keyText !== 'string' || keyText.trim() === '') return { ok: false, reason: '私钥内容为空,无法做真签真验' }
  if (typeof confPubkey !== 'string' || confPubkey.trim() === '') return { ok: false, reason: '配置里没有 updater.pubkey,无法做真签真验' }
  const dir = mkdtempSync(path.join(tmpdir(), 'ihui-updater-keyproof-'))
  const probePath = path.join(dir, 'probe.bin')
  try {
    writeFileSync(probePath, `ihui updater key pairing probe ${Date.now()}\n`)
    let r
    try {
      r = runSigner(probePath, { keyText, password, cwd })
    } catch (error) {
      return { ok: false, reason: `签名器调用失败:${error?.message ?? error}` }
    }
    if (!r || r.status !== 0) {
      return { ok: false, reason: `tauri signer sign 失败(status=${r?.status ?? 'null'})${r?.stderr ? `:${r.stderr}` : ''}` }
    }
    if (!existsSync(`${probePath}.sig`)) return { ok: false, reason: '签名器没有产出 .sig 文件' }
    const v = sigVerify.verifyUpdaterSignature({
      artifactBytes: readFileSync(probePath),
      sigText: readFileSync(`${probePath}.sig`, 'utf8'),
      pubkeyBase64: confPubkey,
    })
    if (!v.ok) return { ok: false, reason: `真签真验失败:${v.reason}` }
    return { ok: true, detail: `真签真验通过(alg=${v.algorithm}, keyId=${v.keyId})` }
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true })
    } catch {
      /* 临时目录清不掉不影响判定 */
    }
  }
}