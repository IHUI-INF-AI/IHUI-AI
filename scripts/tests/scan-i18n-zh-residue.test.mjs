// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * @file scan-i18n-zh-residue.mjs 集成测试
 * @description 端到端覆盖 scripts/scan-i18n-zh-residue.mjs 的核心规则(AGENTS.md §19):
 *   - zh-TW (opencc 模式): 简→繁字形转换检测,简体字残留 → exit 1
 *   - ko (charRange 模式): 纯中文残留 → exit 1;半翻译(本地字符+汉字)→ warn exit 0
 *   - ja (2026-09-23 起 joyo 精确判据): 字形与繁体不同 ∧ 不在常用汉字表 2136 字内 → exit 1;
 *     日文新字体(写/台/気/会/図)与表外常用汉字(曖/昧)一律不报 —— 旧 warnOnly 把任何汉字都 warn,噪音 15132 处等于没判
 *   - 未配置 locale (如 vi): 无 localRe,任何汉字 → exit 1
 *   - 语言本名白名单(简体中文/日本語/繁體中文等)→ 跳过检测
 *   - --target=web|extension|shared 切换 JSON 路径
 *   - --readme 模式: 扫描 README.<locale>.md,跳过代码块/HTML 注释/图片/链接 URL/ICP 备案号
 *   - --staged 模式: 仅当 locale 文件在 git 暂存区时检查
 *
 *   测试用临时 fixture(scratch-dir 落点下创建项目结构 + spawnSync cwd 模拟项目根),
 *   不污染项目,符合 AGENTS.md §23(目录用 tests/)。
 *   用 Node.js 内置 test runner,无第三方依赖。路径推导用 import.meta.url(AGENTS.md §15)。
 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { execSync, spawnSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'

// ─── 路径推导(AGENTS.md §15:用 import.meta.url,不硬编码) ───
const __dirname = fileURLToPath(new URL('.', import.meta.url))
const SCRIPT_PATH = join(__dirname, '..', 'scan-i18n-zh-residue.mjs')

// ─── 辅助:创建临时项目根目录 ─────────────────────────────
function createTempProject() {
  return mkScratch('ihui-scan-zh-residue-')
}

// 辅助:写入 web 端 locale JSON(默认 target=web 路径)
function writeWebLocale(root, locale, obj) {
  const dir = join(root, 'packages', 'i18n', 'messages', 'web')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${locale}.json`), JSON.stringify(obj, null, 2))
}

// 辅助:写入 extension 端 locale JSON
function writeExtensionLocale(root, locale, obj) {
  const dir = join(root, 'packages', 'i18n', 'messages', 'extension')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${locale}.json`), JSON.stringify(obj, null, 2))
}

// 辅助:写入 README.<locale>.md
function writeReadme(root, locale, text) {
  writeFileSync(join(root, `README.${locale}.md`), text)
}

// 辅助:运行 scan-i18n-zh-residue.mjs(cwd 设为临时项目根)
function runScript(args = [], opts = {}) {
  return spawnSync('node', [SCRIPT_PATH, ...args], {
    cwd: opts.cwd || process.cwd(),
    encoding: 'utf8',
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

// 辅助:初始化 git 仓库(用于 --staged 测试)
function initGitRepo(root) {
  // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
  execSync('git init -b main', { cwd: root, stdio: 'ignore' })
  // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
  execSync('git config user.email test@test.com', { cwd: root, stdio: 'ignore' })
  // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
  execSync('git config user.name test', { cwd: root, stdio: 'ignore' })
  // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
  execSync('git config commit.gpgsign false', { cwd: root, stdio: 'ignore' })
}

describe('scan-i18n-zh-residue.mjs 集成测试', () => {
  // ─── 1. 用法:无 locale → exit 2 ─────────────────────────
  test('用法: 无 locale 参数 → exit 2 (用法错误)', () => {
    const root = createTempProject()
    try {
      const r = runScript([], { cwd: root })
      assert.equal(r.status, 2, `无 locale 应 exit 2,实际 ${r.status}\nstderr: ${r.stderr}`)
      assert.match(r.stderr, /用法|<locale>/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 2. 文件不存在 → exit 1 ──────────────────────────────
  test('文件不存在: ko.json 未创建 → exit 1', () => {
    const root = createTempProject()
    try {
      const r = runScript(['ko'], { cwd: root })
      assert.equal(r.status, 1, `文件不存在应 exit 1,实际 ${r.status}`)
      assert.match(r.stderr, /文件不存在/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 3. ko (charRange): 纯韩文无中文 → exit 0 ─────────────
  test('ko: 纯韩文无中文 → exit 0', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ko', { common: { save: '저장', cancel: '취소' } })
      const r = runScript(['ko'], { cwd: root })
      assert.equal(r.status, 0, `纯韩文应 exit 0,实际 ${r.status}\nstdout: ${r.stdout}`)
      assert.match(r.stdout, /✅.*无中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 4. ko (charRange): 纯中文残留 → exit 1 ──────────────
  test('ko: 纯中文残留(无韩文)→ exit 1', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ko', { common: { save: '保存' } })
      const r = runScript(['ko'], { cwd: root })
      assert.equal(r.status, 1, `纯中文残留应 exit 1,实际 ${r.status}`)
      assert.match(r.stderr, /纯中文残留/)
      assert.match(r.stderr, /save/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 5. ko (charRange): 半翻译(韩文 + 中文)→ exit 0 (warn-only)
  test('ko: 半翻译(韩文 + 中文混合)→ exit 0 (warn-only)', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ko', { common: { save: '저장 保存' } })
      const r = runScript(['ko'], { cwd: root })
      assert.equal(r.status, 0, `半翻译应 exit 0 (warn-only),实际 ${r.status}`)
      assert.match(r.stderr, /半翻译|warn/)
    } finally {
      rmScratch(root)
    }
  })

  test('ko: 产品内置中文斜杠命令 /汇报 不算半翻译噪音', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ko', { common: { report: 'WeChat에서 /汇报 를 보내 확인' } })
      const r = runScript(['ko'], { cwd: root })
      assert.equal(r.status, 0, `斜杠命令不应影响 exit 0,实际 ${r.status}`)
      assert.doesNotMatch(`${r.stderr}${r.stdout}`, /半翻译|汉字残留/, '命令名不应再被当中文残留')
    } finally {
      rmScratch(root)
    }
  })

  // ─── 6. zh-TW (opencc): 全繁体无简体字残留 → exit 0 ───────
  test('zh-TW: 全繁体(時間/儲存)无简体字残留 → exit 0', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'zh-TW', { common: { time: '時間', save: '儲存' } })
      const r = runScript(['zh-TW'], { cwd: root })
      assert.equal(r.status, 0, `全繁体应 exit 0,实际 ${r.status}\nstdout: ${r.stdout}`)
      assert.match(r.stdout, /✅.*无中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 7. zh-TW (opencc): 含简体字 → exit 1 ────────────────
  test('zh-TW: 含简体字(时间 → 時間)→ exit 1 (简体字残留)', () => {
    const root = createTempProject()
    try {
      // "时间" 简体 → opencc 转 "時間" 繁体 → 字形变化 → 触发
      writeWebLocale(root, 'zh-TW', { common: { time: '时间' } })
      const r = runScript(['zh-TW'], { cwd: root })
      assert.equal(r.status, 1, `简体字残留应 exit 1,实际 ${r.status}`)
      assert.match(r.stderr, /简体字残留/)
      assert.match(r.stderr, /time/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 7b. zh-TW: 合法正体词(平台/上游/漏斗/佔)不被 OpenCC 误报 ──────
  test('zh-TW: 台灣通行字形与合法正体词(平台/上游/漏斗/佔位符)→ exit 0', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'zh-TW', {
        common: {
          platform: '開放平台',
          upstream: '平台閘道上游成本',
          funnel: '業務漏斗儀表板',
          only: '只影響此後新建的分享連結',
          panel: 'BI 儀表板',
          schema: '查看表結構巡檢',
          canvas: '請先在畫布下方選擇保留本機或採用雲端版本',
          placeholder: '佔位符替換',
        },
      })
      const r = runScript(['zh-TW'], { cwd: root })
      assert.equal(r.status, 0, `合法正體詞應 exit 0,实际 ${r.status}\n${r.stderr}`)
      assert.match(r.stdout, /✅.*无中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  test('zh-TW: 占位符仍视为简体残留(占→佔)→ exit 1', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'zh-TW', { common: { placeholder: '占位符替換' } })
      const r = runScript(['zh-TW'], { cwd: root })
      assert.equal(r.status, 1, `占位符應 exit 1,实际 ${r.status}\n${r.stderr}`)
      assert.match(r.stderr, /简体字残留/)
      assert.match(r.stderr, /佔位符替換/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 8. ja (joyo 精确判据): 日文汉字词不再刷 warn ─────────────
  // 本用例原断言是"ja warnOnly 会打印 汉字残留 warn"—— 那正是被修掉的盲区本身:
  // 旧实现把任何汉字都 warn(web/ja 实测 15132 处噪音,等于没有判据)。
  // 现在 登録(二字皆 2010 常用汉字表字种)必须**既 exit 0 又完全静默**。
  test('ja: 含日文汉字词(登録)→ exit 0 且不再刷 warn(旧 warnOnly 噪音面已收口)', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ja', { common: { register: '登録' } })
      const r = runScript(['ja'], { cwd: root })
      assert.equal(r.status, 0, `登録 二字均在常用汉字表内,应 exit 0,实际 ${r.status}\n${r.stderr}`)
      assert.doesNotMatch(
        `${r.stderr}${r.stdout}`,
        /汉字残留|warn-only/,
        '表内字种不得再进噪音输出',
      )
    } finally {
      rmScratch(root)
    }
  })

  // ─── 9. 默认 locale (未在 LOCALE_CONFIG): 无 localRe,任何汉字 → exit 1
  test('未配置 locale (vi): 含中文 → exit 1 (无 localRe,任何汉字视为纯残留)', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'vi', { common: { save: '保存' } })
      const r = runScript(['vi'], { cwd: root })
      assert.equal(r.status, 1, `未配置 locale 含汉字应 exit 1,实际 ${r.status}`)
      assert.match(r.stderr, /纯中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 10. 语言本名白名单:简体中文/日本語/繁體中文 → 跳过 ──
  test('白名单: 语言本名(简体中文/日本語/繁體中文)→ 跳过检测 exit 0', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ko', {
        languages: {
          zhCN: '简体中文',
          ja: '日本語',
          zhTW: '繁體中文',
        },
      })
      const r = runScript(['ko'], { cwd: root })
      assert.equal(r.status, 0, `语言本名应跳过 exit 0,实际 ${r.status}\nstdout: ${r.stdout}`)
      assert.match(r.stdout, /✅.*无中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 11. --target=extension 切换路径 ──────────────────────
  test('--target=extension: 切换到 extension/ko.json 路径(不扫 web/ko.json)', () => {
    const root = createTempProject()
    try {
      // extension/ko.json 含纯中文残留
      writeExtensionLocale(root, 'ko', { common: { save: '保存' } })
      // 同时写 web/ko.json 干净版本,验证不会被误扫
      writeWebLocale(root, 'ko', { common: { save: '저장' } })
      const r = runScript(['ko', '--target=extension'], { cwd: root })
      assert.equal(r.status, 1, `extension target 含中文应 exit 1,实际 ${r.status}`)
      assert.match(r.stderr, /纯中文残留/)
      assert.match(r.stderr, /extension\/ko\.json/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 11b. `--target <面>` 空格形态必须与 `--target=<面>` 同判 ───────
  // 立因(2026-11-05 实测):旧 parseArgs 是 `for (const arg of argv)`,拿不到后一个参数,
  // 于是空格形态整条落进"忽略未知 flag",目标静默留在 web 并打印「✅ web/…无中文残留」——
  // 同一条命令在 CI 报 shared 红、在本机被读成"扫过了且干净",这是假绿通道不是措辞问题。
  test('--target extension(空格形态):与等号形态同判,不得扫 web', () => {
    const root = createTempProject()
    try {
      writeExtensionLocale(root, 'ko', { common: { save: '保存' } })
      writeWebLocale(root, 'ko', { common: { save: '저장' } })
      const r = runScript(['ko', '--target', 'extension'], { cwd: root })
      assert.equal(r.status, 1, `空格形态应与 --target=extension 同判 exit 1,实际 ${r.status}`)
      assert.match(r.stderr, /extension\/ko\.json/)
      assert.doesNotMatch(r.stdout, /✅.*web\/ko\.json/, '误扫 web ⇒ 会把"没扫"渲染成"扫过且干净"')
    } finally {
      rmScratch(root)
    }
  })

  // ─── 11c. 面名缺失/坏值一律当场未判定,不回落 web(反向牙) ─────────
  test('--target 缺值或坏值:exit 2 点名,绝不打印"无残留"', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ko', { common: { save: '保存' } })
      const noValue = runScript(['ko', '--target'], { cwd: root })
      assert.equal(noValue.status, 2, `--target 后面没跟值应 exit 2,实际 ${noValue.status}`)
      assert.match(noValue.stderr, /没跟到面名/)
      const badFace = runScript(['ko', '--target', 'nosuchface'], { cwd: root })
      assert.equal(badFace.status, 2, `坏面名应 exit 2 而非回落到 web,实际 ${badFace.status}`)
      assert.match(badFace.stderr, /未知 --target=nosuchface/)
      assert.doesNotMatch(badFace.stdout, /✅/, '回落 web 并打印绿就是本牙要拦的那一型')
    } finally {
      rmScratch(root)
    }
  })

  // ─── 12. --readme: 代码块(``` fence)内中文跳过 ──────────
  test('--readme: 代码块(``` fence)内中文跳过', () => {
    const root = createTempProject()
    try {
      writeReadme(
        root,
        'ko',
        [
          '# README',
          '',
          '```js',
          'const x = "你好世界";', // 代码块内中文 → 跳过
          '```',
          '',
          'English text only.',
        ].join('\n'),
      )
      const r = runScript(['ko', '--readme'], { cwd: root })
      assert.equal(r.status, 0, `代码块内中文应跳过 exit 0,实际 ${r.status}\nstdout: ${r.stdout}`)
      assert.match(r.stdout, /✅.*无中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 13. --readme: ICP 备案号行级白名单跳过 ─────────────
  test('--readme: ICP 备案号行级白名单跳过', () => {
    const root = createTempProject()
    try {
      // ICP 备案号 "吉ICP备12345678号" 跨语言保留(简体/繁体均跳过)
      writeReadme(
        root,
        'ko',
        ['# README', '', '吉ICP备12345678号', '', 'English text only.'].join('\n'),
      )
      const r = runScript(['ko', '--readme'], { cwd: root })
      assert.equal(r.status, 0, `ICP 备案号应跳过 exit 0,实际 ${r.status}\nstdout: ${r.stdout}`)
      assert.match(r.stdout, /✅.*无中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 14. --staged: 无 git repo → 跳过 exit 0 ─────────────
  test('--staged: 无 git repo → 跳过 exit 0', () => {
    const root = createTempProject()
    try {
      writeWebLocale(root, 'ko', { common: { save: '保存' } }) // 含违规
      // 无 git init → isFileStaged 返回 false → 跳过
      const r = runScript(['ko', '--staged'], { cwd: root })
      assert.equal(r.status, 0, `--staged 无 git 应跳过 exit 0,实际 ${r.status}`)
      assert.match(r.stdout, /跳过|未在暂存区/)
    } finally {
      rmScratch(root)
    }
  })

  // ─── 15. --staged: 文件已 staged → 触发扫描 exit 1 ───────
  test('--staged: ko.json 已 staged → 触发扫描 exit 1', () => {
    const root = createTempProject()
    try {
      initGitRepo(root)
      writeWebLocale(root, 'ko', { common: { save: '保存' } }) // 纯中文残留
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      execSync('git add packages/i18n/messages/web/ko.json', { cwd: root, stdio: 'ignore' })
      const r = runScript(['ko', '--staged'], { cwd: root })
      assert.equal(r.status, 1, `staged ko.json 含违规应 exit 1,实际 ${r.status}`)
      assert.match(r.stderr, /纯中文残留/)
    } finally {
      rmScratch(root)
    }
  })

  // ── ja joyo 精确判据(2026-09-23)──
  // 正例必须红、三条反例必须绿:少一条反例就会把日文自身用字判成"中文残留"而满天假红。
  describe('ja joyo 模式:简化字特征 ∧ 不在常用汉字表', () => {
    const cases = [
      {
        name: '协作 混进日文 → exit 1',
        obj: { a: 'チーム协作と課金' },
        want: 1,
        re: /中文简体字残留/,
        chars: /协/,
      },
      {
        name: '发布/难题 混进日文 → exit 1',
        obj: { a: 'ワンクリックで全クライアントに发布' },
        want: 1,
        re: /发布|嫌疑字/,
      },
      {
        name: '日本新字体(与中文简化字同码位)→ exit 0',
        obj: { a: '写真・台風・会社・気・図・点' },
        want: 0,
      },
      { name: '表外常用汉字(字形与繁体相同)→ exit 0', obj: { a: '曖昧な表現です' }, want: 0 },
      { name: '纯假名/拉丁 → exit 0', obj: { a: 'こんにちは world' }, want: 0 },
      { name: 'Ext-B 官方字种 𠮟(非 BMP)→ exit 0', obj: { a: '𠮟責する' }, want: 0 },
      {
        name: '产品内置中文斜杠命令 /汇报 不判残留',
        obj: { a: 'WeChat で /汇报 を送って確認する' },
        want: 0,
      },
      {
        name: '斜杠命令之外仍有简体残留 → exit 1',
        obj: { a: 'WeChat で /汇报 を送る 全网' },
        want: 1,
        re: /中文简体字残留/,
      },
    ]
    for (const c of cases) {
      test(c.name, () => {
        const root = createTempProject()
        try {
          writeWebLocale(root, 'ja', c.obj)
          const r = runScript(['ja'], { cwd: root })
          assert.equal(
            r.status,
            c.want,
            `期望 exit ${c.want},实际 ${r.status}\n${r.stderr || r.stdout}`,
          )
          if (c.re) assert.match(`${r.stderr}${r.stdout}`, c.re)
        } finally {
          rmScratch(root)
        }
      })
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
