// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n-write-lock.mjs 回归测试:
 *   1) 活锁互斥:持有期间第二个获取者等到超时返回 ok:false,不改锁文件;
 *   2) 释放后可再获取,陈旧锁(pid 已死)可被接管;
 *   3) 并发两个读-改-写进程各自补一个键,两个键都必须保留(无锁时代必然丢一个);
 *   4) 官方写盘脚本都已接锁与原子写,防止有人把裸整文件覆盖改回来。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import {
  acquireI18nWriteLock,
  readI18nWriteLock,
  i18nWriteLockPath,
} from '../lib/i18n-write-lock.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SCRIPTS_DIR = path.resolve(HERE, '..')
const LOCK_LIB = path.join(SCRIPTS_DIR, 'lib', 'i18n-write-lock.mjs')

function withTempRoot(fn) {
  const root = mkScratch('ihui-i18n-lock-')
  try {
    return fn(root)
  } finally {
    rmScratch(root)
  }
}

test('活锁互斥:持有期间第二个获取者超时失败且锁文件不动', () => {
  withTempRoot((root) => {
    const first = acquireI18nWriteLock({ root, owner: 'first', waitMs: 1000 })
    assert.equal(first.ok, true)
    const before = fs.readFileSync(i18nWriteLockPath(root), 'utf8')
    const second = acquireI18nWriteLock({ root, owner: 'second', waitMs: 150, pollMs: 30 })
    assert.equal(second.ok, false)
    assert.match(second.why, /timeout/)
    assert.equal(fs.readFileSync(i18nWriteLockPath(root), 'utf8'), before)
    first.release()
    assert.equal(fs.existsSync(i18nWriteLockPath(root)), false)
    const third = acquireI18nWriteLock({ root, owner: 'third', waitMs: 200 })
    assert.equal(third.ok, true)
    third.release()
  })
})

test('陈旧锁:pid 已死的锁可以被接管', () => {
  withTempRoot((root) => {
    const lockPath = i18nWriteLockPath(root)
    fs.mkdirSync(path.dirname(lockPath), { recursive: true })
    fs.writeFileSync(lockPath, '999999\n1\ndead-writer\n', 'utf8')
    assert.equal(readI18nWriteLock({ root }).stale, true)
    const lock = acquireI18nWriteLock({ root, owner: 'taker', waitMs: 500 })
    assert.equal(lock.ok, true)
    assert.match(fs.readFileSync(lockPath, 'utf8'), /taker/)
    lock.release()
  })
})

test('并发读改写:两个进程各补一个键,最终两个键都在', async () => {
  const root = mkScratch('ihui-i18n-race-')
  try {
    const dataFile = path.join(root, 'zh-CN.json')
    fs.writeFileSync(dataFile, JSON.stringify({ existing: 'keep' }, null, 2) + '\n', 'utf8')
    const childCode = `
      const { acquireI18nWriteLock } = await import(process.env.LOCK_LIB)
      const { atomicWriteFileSync } = await import(process.env.ATOMIC_LIB)
      const fs = await import('node:fs')
      const [root, file, key, delay] = process.argv.slice(1)
      const lock = acquireI18nWriteLock({ root, owner: 'child-' + key, waitMs: 5000, pollMs: 20 })
      if (!lock.ok) { console.error(lock.why); process.exit(2) }
      process.once('exit', () => { try { lock.release() } catch {} })
      const obj = JSON.parse(fs.readFileSync(file, 'utf8'))
      await new Promise((r) => setTimeout(r, Number(delay)))
      obj[key] = key
      atomicWriteFileSync(file, JSON.stringify(obj, null, 2) + '\\n', { encoding: 'utf8' })
      lock.release()
    `
    const runChild = (key, delay) =>
      new Promise((resolve, reject) => {
        const child = spawn(
          process.execPath,
          ['--input-type=module', '-e', childCode, '--', root, dataFile, key, String(delay)],
          {
            env: {
              ...process.env,
              LOCK_LIB: pathToFileURL(LOCK_LIB).href,
              ATOMIC_LIB: pathToFileURL(path.join(SCRIPTS_DIR, 'lib', 'atomic-write.mjs')).href,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
          },
        )
        let err = ''
        child.stderr.on('data', (d) => (err += d))
        child.on('error', reject)
        child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(err || `exit ${code}`))))
      })
    await Promise.all([runChild('keyA', 120), runChild('keyB', 20)])
    const final = JSON.parse(fs.readFileSync(dataFile, 'utf8'))
    assert.deepEqual(final, { existing: 'keep', keyA: 'keyA', keyB: 'keyB' })
  } finally {
    rmScratch(root)
  }
})

test('官方写盘脚本都接入锁与原子写,不得回退成裸整文件覆盖', () => {
  const files = [
    'i18n-add-keys.mjs',
    'i18n-apply.mjs',
    'i18n-sync.mjs',
    'apply-brand-glossary.mjs',
    'apply-i18n-translations.mjs',
    'apply-translation-fallback.mjs',
    'clean-dead-i18n-keys.mjs',
    'fix-i18n-parity.mjs',
    'fix-icu-tags.mjs',
    'fix-test-and-i18n.mjs',
    'fix-zh-tw-residue.mjs',
    'sync-miniapp-message-keys.mjs',
  ]
  for (const name of files) {
    const src = fs.readFileSync(path.join(SCRIPTS_DIR, name), 'utf8')
    assert.match(src, /acquireI18nWriteLock\(/, `${name} 未接语言包写锁`)
    assert.match(src, /atomicWriteFileSync\(/, `${name} 未用原子写`)
  }
  const addKeys = fs.readFileSync(path.join(SCRIPTS_DIR, 'i18n-add-keys.mjs'), 'utf8')
  const apply = fs.readFileSync(path.join(SCRIPTS_DIR, 'i18n-apply.mjs'), 'utf8')
  assert.doesNotMatch(addKeys, /fs\.writeFileSync\(\s*p\.file/)
  assert.doesNotMatch(apply, /fs\.writeFileSync\(\s*file,\s*JSON\.stringify\(messages\[lang\]/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
