// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 回归:auto-evolve 的「会话非零退出,但已写合法清单 ⇒ 按成功交落账」(Q97)。
//
// 为什么需要这条锁:
//   Q96 首轮会话已经写出测试与 470B 清单,却以非零码收尾。旧逻辑只看退出码,
//   记 session-failed 并重派;第二班因文件已存在零写入,第三班继续排队,
//   已写好的产物一直没人落账。修复后必须保证:
//     ① 清单缺失 / 票键不符 / files 为空 ⇒ 仍然按失败走,不许拿别人的清单冒充;
//     ② 清单票键相符且 files>0 ⇒ action=session-ok,不重派;
//     ③ 原退出码只进 why 告警,不丢证据。
//
// 行为端到端要真起子进程,单测够不到;所以这里锁两层:
//   - 清单解析器本身用 lib/ticket-artifacts.mjs 的真实现跑三档输入;
//   - 调度的非零退出分支用源码结构断言锁住“先读清单、再决定 session-ok / 原失败分支”。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { parseArtifactManifest, manifestPathOf } from '../lib/ticket-artifacts.mjs'

const KEY = 'b8c77d98c22259e1'
const SOURCE = readFileSync(fileURLToPath(new URL('../auto-evolve.mjs', import.meta.url)), 'utf8')

test('① 清单缺失 / 票键不符 / files 为空 ⇒ 解析器判不可用', () => {
  assert.equal(parseArtifactManifest(null, KEY).state, 'missing')
  assert.equal(parseArtifactManifest('', KEY).state, 'missing')

  const wrongKey = parseArtifactManifest(
    JSON.stringify({ ticketKey: 'someone-else', files: ['scripts/tests/x.test.mjs'] }),
    KEY,
  )
  assert.equal(wrongKey.state, 'invalid')
  assert.match(wrongKey.why, /票键不匹配/)

  const emptyFiles = parseArtifactManifest(JSON.stringify({ ticketKey: KEY, files: [] }), KEY)
  assert.equal(emptyFiles.state, 'invalid')
  assert.match(emptyFiles.why, /空数组/)
})

test('② 票键相符且 files>0 ⇒ 解析器判 ok,文件去重', () => {
  const ok = parseArtifactManifest(
    JSON.stringify({
      ticketKey: KEY,
      files: [' scripts/tests/a.test.mjs ', 'scripts/tests/a.test.mjs', 'scripts/tests/b.test.mjs'],
      note: '仅静态自检',
    }),
    KEY,
  )
  assert.equal(ok.state, 'ok')
  assert.deepEqual(ok.files, ['scripts/tests/a.test.mjs', 'scripts/tests/b.test.mjs'])
  assert.equal(ok.note, '仅静态自检')
})

test('③ 调度分支:非零退出先读清单,合法则 session-ok;否则仍走原失败分支', () => {
  // 清单路径必须由 manifestPathOf(key) 现算,不能手拼 .ihui-agent 字面量。
  assert.ok(manifestPathOf(KEY).includes(KEY), '清单路径必须带票键')
  assert.match(SOURCE, /const manifestAbs = join\(ROOT, manifestPathOf\(key\)\)/)
  assert.match(
    SOURCE,
    /parseArtifactManifest\(\s*readFileSync\(\s*manifestAbs,\s*'utf8'\s*\),\s*key\s*\)/s,
    '非零退出分支必须先读本票清单',
  )
  assert.match(
    SOURCE,
    /rescued\.state === 'ok' && rescued\.files\.length > 0/s,
    '只有票键相符且 files>0 才走救援',
  )
  assert.match(SOURCE, /action = 'session-ok'/, '救援分支必须把 action 改成 session-ok')
  assert.match(SOURCE, /原退出码仅告警/, '原退出码必须保留在 why 里,不能静默吞掉')
  // 不合法/缺失时必须仍能落到原来的失败分类,不能被救援分支一锅端。
  assert.match(
    SOURCE,
    /action = kind\.kind === 'no-progress' \? 'session-no-progress' : 'session-failed'/s,
    '清单不合法时必须保留原 session-failed / no-progress 分支',
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
