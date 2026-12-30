#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * check-i18n-production-preflight.mjs — 生产构建前的 i18n 防兜底强预检(2026-12-22 立)。
 *
 * 立因:线上曾出现多页渲染「文案暂不可用」——缺键、五语缺词、路由命名空间切片缺失、
 * 共享常量/valueKey 动态键遗漏、限定命名空间翻译器误传给共享组件等。修完存量后,
 * 必须在每次生产构建前把全部已知防线一次跑完,任一项不绿就中止构建(exit 1),
 * 取不到输入则 exit 2 显式未判定,绝不带着可能显示兜底文案的构建上线。
 *
 * 覆盖(全部从仓库同一套单一真相源脚本调用,不复制判据):
 *   1. check-i18n-parity.mjs                 全 7 端 5 语言 key 集 parity
 *   2. check-i18n-keys.mjs --worktree         全 7 端源码字面量/状态键引用可解析
 *   3. check-i18n-namespace-passing.mjs       apps/web/src + apps/web/app 命名空间传递
 *   4. check-i18n-data-keys.mjs --worktree    数据表/共享常量动态键(五语)
 *   5. check-i18n-route-ns-coverage.mjs       路由/壳词库命名空间覆盖(页面取词 ⊆ 映射)
 *   6. check-i18n-placeholder-arity.mjs --worktree  模板拼接键防新增(差值棘轮,基线外即阻断)
 *
 * 说明:check-i18n-placeholder-arity.mjs 现有存量已收进 baseline,只拦本次新增的模板拼接键;
 * 任何新写 `t(\`${...}\`)` 动态键都会被本预检直接阻断,避免运行时缺词/缺占位符参数裸键上线。
 * 构建前静态预检通过后,部署切流后由 deploy/win/verify-deploy-facts.ps1 的 i18n_fallback 断言调用
 * scripts/check-i18n-live-fallback.mjs 抓取全部路由真实页面,确认可见文本里没有「文案暂不可用」兜底。
 *
 * 用法:node scripts/check-i18n-production-preflight.mjs [--self-test]
 * 退出码:0 全绿 / 1 有必过项失败 / 2 未判定(缺目录/缺脚本/参数不识别)
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEYS_TARGETS = ['web', 'mobile-rn', 'miniapp-taro', 'extension', 'shared', 'cli', 'api'];

/** 构造预检步骤(纯函数,供 --self-test 断言覆盖范围) */
function buildSteps(t) {
  return [
    { label: '全端五语 parity', script: 'check-i18n-parity.mjs', args: [] },
    ...t.map((target) => ({
      label: `[${target}] 源码键引用`,
      script: 'check-i18n-keys.mjs',
      args: [`--target=${target}`, '--worktree'],
    })),
    {
      label: '命名空间传递(web src+app)',
      script: 'check-i18n-namespace-passing.mjs',
      args: [],
    },
    { label: '数据/共享常量动态键(五语)', script: 'check-i18n-data-keys.mjs', args: ['--worktree'] },
    {
      label: '路由/壳词库命名空间覆盖',
      script: 'check-i18n-route-ns-coverage.mjs',
      args: [],
    },
    {
      label: '模板拼接键防新增(差值棘轮)',
      script: 'check-i18n-placeholder-arity.mjs',
      args: ['--worktree'],
    },
  ];
}

/** 生产构建净面必须存在的输入目录;缺一个就未判定,不得回落成"绿" */
const REQUIRED_DIRS = [
  'packages/i18n/messages',
  'apps/web',
  'apps/mobile-rn',
  'apps/miniapp-taro',
  'apps/extension',
  'apps/api',
];

function selfTest() {
  const steps = buildSteps(KEYS_TARGETS);
  const targets = steps
    .filter((s) => s.script === 'check-i18n-keys.mjs')
    .map((s) => s.args.find((a) => a.startsWith('--target=')));
  const checks = [
    ['parity 步骤在位', steps.some((s) => s.script === 'check-i18n-parity.mjs')],
    ['7 端源码键扫描齐备', KEYS_TARGETS.every((t) => targets.includes(`--target=${t}`))],
    ['命名空间传递步骤在位', steps.some((s) => s.script === 'check-i18n-namespace-passing.mjs')],
    ['数据动态键步骤在位', steps.some((s) => s.script === 'check-i18n-data-keys.mjs')],
    [
      '路由/壳词库覆盖步骤在位',
      steps.some((s) => s.script === 'check-i18n-route-ns-coverage.mjs'),
    ],
    [
      '模板拼接键防新增步骤在位',
      steps.some((s) => s.script === 'check-i18n-placeholder-arity.mjs'),
    ],
    ['关键输入目录清单非空', REQUIRED_DIRS.length >= 5],
  ];
  for (const [name, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${name}`);
  process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
}

function runStep(step) {
  const scriptPath = path.join(ROOT, 'scripts', step.script);
  if (!existsSync(scriptPath)) {
    console.error(`❌ 未判定:预检脚本缺失 ${step.script}`);
    return 2;
  }
  console.log(`\n[i18n-preflight] ▶ ${step.label} (${step.script} ${step.args.join(' ')})`.trim());
  const startedAt = Date.now();
  const r = spawnSync(process.execPath, [scriptPath, ...step.args], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, IHUI_I18N_PREFLIGHT: '1' },
  });
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(2);
  if (r.error) {
    console.error(`❌ 未判定:${step.label} 启动失败 ${r.error.message}`);
    return 2;
  }
  if (r.status !== 0) {
    console.error(`❌ 失败:${step.label} rc=${r.status} 耗时=${elapsed}s`);
    return r.status ?? 1;
  }
  console.log(`[i18n-preflight] ✓ ${step.label} 通过 耗时=${elapsed}s`);
  return 0;
}

function runStepCaptured(step) {
  const scriptPath = path.join(ROOT, 'scripts', step.script)
  if (!existsSync(scriptPath)) {
    return Promise.resolve({
      step,
      rc: 2,
      elapsed: 0,
      output: `❌ 未判定:预检脚本缺失 ${step.script}`,
    })
  }
  return new Promise((resolve) => {
    const startedAt = Date.now()
    const child = spawn(process.execPath, [scriptPath, ...step.args], {
      cwd: ROOT,
      env: { ...process.env, IHUI_I18N_PREFLIGHT: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let output = ''
    child.stdout.on('data', (d) => { output += d })
    child.stderr.on('data', (d) => { output += d })
    child.on('error', (err) => {
      resolve({
        step,
        rc: 2,
        elapsed: ((Date.now() - startedAt) / 1000).toFixed(2),
        output: `${output}❌ 未判定:${step.label} 启动失败 ${err.message}`,
      })
    })
    child.on('close', (code) => {
      resolve({
        step,
        rc: code === null ? 1 : code,
        elapsed: ((Date.now() - startedAt) / 1000).toFixed(2),
        output,
      })
    })
  })
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.every((a) => a === '--self-test')) {
    console.error(`[i18n-preflight] ❌ 未识别的参数: ${JSON.stringify(argv)}`);
    process.exit(2);
  }
  if (argv.includes('--self-test')) return selfTest();

  for (const rel of REQUIRED_DIRS) {
    const abs = path.join(ROOT, rel);
    if (!existsSync(abs) || !statSync(abs).isDirectory()) {
      console.error(`[i18n-preflight] ❌ 未判定:缺少构建输入目录 ${rel},拒绝把未检查当成通过`);
      process.exit(2);
    }
  }
  const messageTargets = readdirSync(path.join(ROOT, 'packages/i18n/messages')).filter((n) => {
    try {
      return statSync(path.join(ROOT, 'packages/i18n/messages', n)).isDirectory();
    } catch {
      return false;
    }
  });
  for (const t of KEYS_TARGETS) {
    if (!messageTargets.includes(t)) {
      console.error(`[i18n-preflight] ❌ 未判定:语言包目录缺少 ${t}(现有:${messageTargets.join(',')})`);
      process.exit(2);
    }
  }

  // 2026-12-24: 生产净面构建目录无 .git(Export-CleanBuildSource 去 git 化导出),
  // 提交面上的 route-ns-map/shell-ns 生成物会被并发 i18n 提交甩旧,导致构建反复在
  // 路由/壳词库命名空间覆盖腿失败。净面下先按当前源码用唯一生成器重生成映射(不动提交面;
  // 有 .git 的常规仓仍走原判据,要求提交面与生成物一致)。
  if (!existsSync(path.join(ROOT, '.git')) && process.env.IHUI_I18N_MAP_ALREADY_SYNCED !== '1') {
    const syncRc = runStep({ label: '净面路由词库映射自动同步', script: 'gen-route-i18n-map.mjs', args: [] });
    if (syncRc !== 0) {
      console.error(`[i18n-preflight] 净面路由词库映射重生成失败 rc=${syncRc}`);
      process.exit(syncRc);
    }
  }

  const steps = buildSteps(KEYS_TARGETS);
  const failed = [];
  // 12 项预检彼此只读且互不依赖：并行跑把串行 47s 压到最慢一项的墙钟，输出仍按固定顺序回放。
  const results = await Promise.all(steps.map((step) => runStepCaptured(step)));
  for (const res of results) {
    const { step, rc, elapsed, output } = res;
    console.log(`\n[i18n-preflight] ▶ ${step.label} (${step.script} ${step.args.join(' ')})`.trim());
    if (output) process.stdout.write(output.endsWith('\n') ? output : `${output}\n`);
    if (rc !== 0) {
      console.error(`❌ 失败:${step.label} rc=${rc} 耗时=${elapsed}s`);
      failed.push({ step, rc });
    } else {
      console.log(`[i18n-preflight] ✓ ${step.label} 通过 耗时=${elapsed}s`);
    }
  }
  if (failed.length) {
    console.error('\n[i18n-preflight] ❌ 预检未通过,已中止生产构建:');
    for (const { step, rc } of failed) {
      console.error(`   - ${step.label} (${step.script}) rc=${rc}`);
    }
    const undetermined = failed.some((f) => f.rc === 2);
    process.exit(undetermined ? 2 : 1);
  }
  console.log(`\n[i18n-preflight] ✅ 全部 ${steps.length} 项 i18n 预检通过,构建继续`);
  process.exit(0);
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) main();