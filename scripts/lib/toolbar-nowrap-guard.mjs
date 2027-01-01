// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 底栏(模型选择栏那行)不换行不变量守护 —— 判据单一真相源(2027-01-01 立,李总「彻底根治 杜绝再发生」)。
//
// 立因:2027-01-01 17:20 修复提交 75f98b47ce 给 apps/web/app/globals.css 的 .ai-input-toolbar-actions
// 加 flex-wrap:nowrap,并让模型触发钮(.ai-input-toolbar-actions > *:has(.model-selector-text))成为
// 底栏唯一可压缩项(flex-shrink:1);17:25 另一条线用改前旧快照整文件写回 globals.css,规则被覆盖回
// flex-wrap:wrap,线上与桌面端立刻复发「实时对话被挤上第一行、模型钮掉第二行」的三基线错位(篡位)。
// 回归测试(composer-action-button-geometry.test.ts)拦不住不走 vitest 的整文件写回,所以把
// 「终态不变量」收敛到本模块一份判据,由下列强制通道共同消费(任何一条命中即拦):
//   1. scripts/lib/push-gate-check.mjs — 推送中继 pre-receive(--no-verify / commit-tree 绕不过)
//   2. scripts/lib/ui-redline-range.mjs — 生产净面构建前(web-prebuild)与统一红线 CLI
//   3. scripts/check-toolbar-nowrap.mjs --staged — pre-commit 钩子 + land-file 无条件硬门
//
// 判据(只看 globals.css 终态里这些选择器的最后一次声明,注释不算数):
//   A. .ai-input-toolbar-actions   → flex-wrap 终值必须是 nowrap(禁止 wrap)
//   B. .ai-input-toolbar-right      → flex-wrap 终值必须是 nowrap(禁止 wrap)
//   C. .ai-input-toolbar-actions > *:has(.model-selector-text) → flex-shrink 终值必须是 1(唯一可压缩项)
//   D. .ai-input-toolbar-actions > * / .ai-input-toolbar-left > * / .ai-input-toolbar-send > *
//      → flex-shrink 终值必须是 0(固定尺寸锚点不许被压扁)
// 退出语义:调用方拿 { scanned, violations, error };error 非空 = 未判定(不得记绿)。
// 取材面纪律:内容一律经 scripts/lib/face-reader.mjs(catBatch / readFace)读取,不散写 git show。
import { catBatch } from './face-reader.mjs'

export const TOOLBAR_GUARD_FILE = 'apps/web/app/globals.css'

const SEL = {
  actions: '.ai-input-toolbar-actions',
  right: '.ai-input-toolbar-right',
  modelBtn: '.ai-input-toolbar-actions>*:has(.model-selector-text)',
  actionsChild: '.ai-input-toolbar-actions>*',
  leftChild: '.ai-input-toolbar-left>*',
  sendChild: '.ai-input-toolbar-send>*',
}

function canonicalSelector(s) {
  return String(s || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([>+~])\s*/g, '$1')
    .trim()
    .toLowerCase()
}

function stripCommentsPreserveLines(css) {
  return String(css || '').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
}

/** 扁平扫描 []{} 规则块;at-rule 外壳(@container/@media)不会被当成选择器,其内部规则照常命中。 */
function parseRules(css) {
  const rules = []
  const re = /([^{}]+)\{([^{}]*)\}/g
  let m
  while ((m = re.exec(css))) {
    const selRaw = m[1].trim()
    if (!selRaw || selRaw.startsWith('@')) continue
    const selectors = selRaw.split(',').map(canonicalSelector).filter(Boolean)
    const decls = []
    for (const part of m[2].split(';')) {
      const i = part.indexOf(':')
      if (i < 0) continue
      const prop = part.slice(0, i).trim().toLowerCase()
      const value = part
        .slice(i + 1)
        .replace(/!important/gi, '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ')
      if (prop) decls.push({ prop, value })
    }
    rules.push({ selectors, decls, index: m.index })
  }
  return rules
}

function lineAt(css, index) {
  let line = 1
  const end = Math.min(index, css.length)
  for (let i = 0; i < end; i++) if (css[i] === '\n') line++
  return line
}

/**
 * 纯函数判据:给定 globals.css 文本,返回违规列表 [{ file, line, rule, detail }]。
 * 空数组 = 终态不变量成立(底栏任何宽度下都不换行,唯一可压缩项是模型触发钮)。
 */
export function evaluateToolbarNowrapCss(raw) {
  const css = stripCommentsPreserveLines(String(raw ?? ''))
  const rules = parseRules(css)
  const finalDecl = new Map() // `${selector}|${prop}` -> 最后一次声明的值(源码顺序后者生效)
  const firstIndex = new Map()
  for (const r of rules) {
    for (const sel of r.selectors) {
      if (!firstIndex.has(sel)) firstIndex.set(sel, r.index)
      for (const d of r.decls) {
        finalDecl.set(`${sel}|${d.prop}`, d.value)
      }
    }
  }
  const get = (sel, prop) => finalDecl.get(`${sel}|${prop}`) ?? null
  const violations = []
  const push = (sel, rule, detail) => {
    violations.push({
      file: TOOLBAR_GUARD_FILE,
      line: firstIndex.has(sel) ? lineAt(css, firstIndex.get(sel)) : 0,
      rule,
      detail,
    })
  }

  const actionsWrap = get(SEL.actions, 'flex-wrap')
  if (actionsWrap !== 'nowrap') {
    push(
      SEL.actions,
      'actions-nowrap',
      `「.ai-input-toolbar-actions」的 flex-wrap 终值必须为 nowrap(当前=${actionsWrap ?? '未声明'})——` +
        '回成 wrap 会把「实时对话」挤上第一行、模型钮掉到第二行,底栏三条基线错位(篡位复发)',
    )
  }
  const rightWrap = get(SEL.right, 'flex-wrap')
  if (rightWrap !== 'nowrap') {
    push(
      SEL.right,
      'right-nowrap',
      `「.ai-input-toolbar-right」的 flex-wrap 终值必须为 nowrap(当前=${rightWrap ?? '未声明'})——` +
        '缺这条右侧簇内部仍可换行,底栏高度会被撑成两行',
    )
  }
  const modelShrink = get(SEL.modelBtn, 'flex-shrink')
  if (modelShrink !== '1') {
    push(
      SEL.modelBtn,
      'model-anchor-shrinkable',
      '「.ai-input-toolbar-actions > *:has(.model-selector-text)」的 flex-shrink 终值必须为 1' +
        `(当前=${modelShrink ?? '未声明'})——模型触发钮是底栏唯一允许被压窄出省略号的项,锁死就只剩换行或溢出`,
    )
  }
  for (const [sel, name] of [
    [SEL.actionsChild, '.ai-input-toolbar-actions > *'],
    [SEL.leftChild, '.ai-input-toolbar-left > *'],
    [SEL.sendChild, '.ai-input-toolbar-send > *'],
  ]) {
    const v = get(sel, 'flex-shrink')
    if (v !== '0') {
      push(
        sel,
        'fixed-anchors-no-shrink',
        `「${name}」的 flex-shrink 终值必须为 0(当前=${v ?? '未声明'})——固定尺寸锚点按钮不得被压缩变形`,
      )
    }
  }
  return violations
}

/**
 * 对任意 git 对象面(HEAD / 索引 :path / 指定提交 rev:path)复核终态不变量。
 * requireFile=true(推送中继用,防删文件绕过)时读不到文件直接判未判定。
 */
export function checkToolbarNowrapObject({
  root,
  objectSpec,
  env = process.env,
  requireFile = false,
}) {
  if (!objectSpec) return { scanned: 0, violations: [], error: '未给出 objectSpec' }
  let got
  try {
    got = catBatch(root, [objectSpec], { env, timeout: 60000 })
  } catch (e) {
    return { scanned: 0, violations: [], error: `取材失败(${objectSpec}): ${e?.message ?? e}` }
  }
  const text = got.get(objectSpec)
  if (text == null) {
    if (requireFile) {
      return { scanned: 0, violations: [], error: `读不到 ${objectSpec}` }
    }
    return { scanned: 0, violations: [], error: null, skipped: true }
  }
  return { scanned: 1, violations: evaluateToolbarNowrapCss(text), error: null }
}

/** 提交终态复核(推送中继 / 生产净面构建 / 统一红线审计共用)。 */
export function checkToolbarNowrapTarget({ root, target, env = process.env, requireFile = false }) {
  if (!target) return { scanned: 0, violations: [], error: '未给出 target 提交' }
  return checkToolbarNowrapObject({
    root,
    objectSpec: `${target}:${TOOLBAR_GUARD_FILE}`,
    env,
    requireFile,
  })
}

/** 自检夹具:正例 = 当前终态;反例 = 2027-01-01 被旧快照写回的 wrap 版本等。 */
export function runToolbarNowrapSelfTest() {
  const okCss = `
.ai-input-toolbar-left > *,
.ai-input-toolbar-actions > *,
.ai-input-toolbar-send > * {
  flex-shrink: 0;
}
.ai-input-toolbar-right {
  flex-wrap: nowrap;
}
.ai-input-toolbar-actions {
  flex-wrap: nowrap;
  max-width: calc(100% - 44px);
}
.ai-input-toolbar-actions > *:has(.model-selector-text) {
  flex-shrink: 1;
}
`
  const wrapCss = `
.ai-input-toolbar-left > *,
.ai-input-toolbar-actions > *,
.ai-input-toolbar-send > * {
  flex-shrink: 0;
}
.ai-input-toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  row-gap: 2px;
  max-width: calc(100% - 44px);
}
`
  const onlyRules = (css) => evaluateToolbarNowrapCss(css).map((v) => v.rule)
  const cases = [
    { name: '正例:当前终态(nowrap + 模型钮可压缩 + 固定锚点不缩)', got: onlyRules(okCss), expect: [] },
    {
      name: '反例:旧快照整文件写回(flex-wrap:wrap,无 :has 规则)',
      got: onlyRules(wrapCss),
      expect: ['actions-nowrap', 'right-nowrap', 'model-anchor-shrinkable'],
    },
    {
      name: '反例:注释里写 flex-wrap:wrap 不算数(注释先剥掉)',
      got: onlyRules(okCss.replace('  flex-wrap: nowrap;\n  max-width', '  /* flex-wrap: wrap */\n  flex-wrap: nowrap;\n  max-width')),
      expect: [],
    },
    {
      name: '反例:模型钮被锁死 flex-shrink:0',
      got: onlyRules(okCss.replace('flex-shrink: 1;', 'flex-shrink: 0;')),
      expect: ['model-anchor-shrinkable'],
    },
    {
      name: '反例:后置规则又写回 wrap(按级联终值判定)',
      got: onlyRules(okCss + '\n.ai-input-toolbar-actions { flex-wrap: wrap; }\n'),
      expect: ['actions-nowrap'],
    },
    {
      name: '反例:固定锚点 flex-shrink 被改成 1',
      got: onlyRules(okCss.replace('flex-shrink: 0;', 'flex-shrink: 1;')),
      expect: [
        'fixed-anchors-no-shrink',
        'fixed-anchors-no-shrink',
        'fixed-anchors-no-shrink',
      ],
    },
  ]
  const failed = cases.filter((c) => JSON.stringify(c.got) !== JSON.stringify(c.expect))
  return { total: cases.length, failed, ok: failed.length === 0 }
}
