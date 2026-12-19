// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-20 部署提速护栏(两处 Build-Web 空转):
//  ① 独立 tsc 与 next build 并行。今晨 6 轮 tscExit=2 都把 7~9 分钟的 next build 空等到
//     编译/静态生成全部跑完才报类型错 —— 现在 tsc 非 0 退出(唯一例外 TS6053 增量缓存陈旧)
//     必须立即 taskkill 构建树并当轮抛类型检查失败。
//  ② next build 确定性失败(编译错/页面收集错/prebuild 错)同一份源码重试必然同样失败,
//     旧行为 4 次 try × 7~8 分钟(04:23 轮白烧到 4/4);现在首败即抛,只有命中已知偶发
//     lightningcss CSS 解析失败特征(Parsing CSS failed / Unexpected token Delim)才保留重试。
// 被测对象是生产部署脚本(真跑会重启线上服务),沿用本目录既有做法落静态结构断言。
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const HERE = dirname(fileURLToPath(import.meta.url))
const DEPLOY_PS1 = resolve(HERE, '../../deploy/win/ihui-deploy.ps1')
const src = readFileSync(DEPLOY_PS1, 'utf8')

function fnBody(source, name) {
  const start = source.indexOf(`function ${name}`)
  assert.notEqual(start, -1, `未找到 function ${name}`)
  const open = source.indexOf('{', start)
  let depth = 0
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++
    else if (source[i] === '}') {
      depth--
      if (depth === 0) return source.slice(open + 1, i)
    }
  }
  throw new Error(`function ${name} 的花括号未闭合`)
}

test('① 并行 tsc 提前失败 ⇒ 立即终止 next build 并当轮抛类型错(TS6053 除外)', () => {
  const body = fnBody(src, 'Build-Web')
  assert.match(body, /\$tscEarlyFail = \$false/, '缺 $tscEarlyFail 初值')
  assert.match(body, /\$tscProc\.HasExited/, '等待循环里必须轮询并行 tsc 是否已退出')
  assert.match(body, /taskkill \/PID \$bldProc\.Id \/T \/F/, 'tsc 提前失败必须 taskkill 构建树')
  assert.match(body, /TS6053/, '必须保留 TS6053(增量缓存引用已删文件)不早退的例外')
  assert.match(body, /\$tscEarlyFail = \$true/, '必须置位早退标记')
  assert.match(body, /\$tscFailGate = \$tscEarlyFail -or/, 'tscFailGate 必须纳入早退路径')
  const earlyIdx = body.indexOf('[TYPE-EARLY]')
  const waitIdx = body.indexOf('function Build-Web') === -1 ? body.indexOf('$bldProc.HasExited') : -1
  assert.ok(earlyIdx > 0, '缺少 [TYPE-EARLY] 诊断行')
  // 早退检查必须位于「bldProc 已退出结束等待」之前(否则永远轮不到)
  const firstExitIdx = body.indexOf('if ($bldProc.HasExited) {')
  assert.ok(firstExitIdx > 0 && earlyIdx < firstExitIdx, '[TYPE-EARLY] 早退检查必须在 bldProc.HasExited 判断之前')
})

test('② 确定性构建失败首败即抛,仅偶发 CSS 解析特征保留重试', () => {
  const body = fnBody(src, 'Build-Web')
  assert.match(body, /Parsing CSS failed\|Unexpected token Delim/, '必须保留已知偶发 CSS 解析失败特征白名单')
  assert.match(body, /\$isTransientCssErr/, '必须按特征分类,不得无条件首败即抛(会废掉 CSS 假失败重试兜底)')
  assert.match(body, /确定性错误,不重试/, '确定性失败 throw 文案须可识别')
  assert.match(body, /\[BUILD-RETRY\] 命中已知偶发 CSS 解析失败特征/, '命中白名单须留日志')
  // $bldAllText 必须在临时日志文件被删之前读取(否则永远读不到特征,白名单形同虚设)
  const readIdx = body.indexOf('$bldAllText = (@(Get-Content $bldOut, $bldErr')
  const rmIdx = body.lastIndexOf('Remove-Item -LiteralPath $bldOut, $bldErr, $tscOut, $tscErr')
  assert.ok(readIdx > 0 && rmIdx > 0 && readIdx < rmIdx, '$bldAllText 必须在删除临时日志前读取')
})