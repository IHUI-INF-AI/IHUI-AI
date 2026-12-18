// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 步骤执行器(2026-12-14)。
 *
 * 官方页面每一步都写成数据(JSON),由执行器在用户已登录的那个窗口里跑:
 *   goto/等待出现/点击/填值/取值/断言/取官方文件。
 * 这样可以“校准一次、以后自动”,而不是把某个页面的 DOM 路径写死在代码里
 * —— 写死的路径在官网改版后必然点错,点错的就是缴款按钮。
 */
import type { CdpSession } from './cdp-client.js'

/**
 * 与 packages/database/src/schema/social-insurance-official-job.ts 的 OfficialStep 同构。
 * 当前 apps/api 的 @ihui/database 连接指向生产部署目录,新类型先从本地声明,
 * 避免“代码已写、类型解析不到”导致整包 typecheck 失败。
 */
export interface OfficialStep {
  type:
    | 'goto'
    | 'waitFor'
    | 'click'
    | 'clickText'
    | 'type'
    | 'typeByLabel'
    | 'extract'
    | 'assertText'
    | 'sleep'
    | 'fetchFile'
  url?: string
  expression?: string
  selector?: string
  text?: string
  label?: string
  value?: string
  name?: string
  ms?: number
  timeoutMs?: number
  expect?: string
}

export interface StepFile {
  dataUrl: string
  sourceUrl: string
}

export interface StepRunResult {
  captured: Record<string, string>
  files: Record<string, StepFile>
  log: string[]
}

export class StepError extends Error {
  constructor(
    message: string,
    readonly stepIndex: number,
    readonly stepType: string,
  ) {
    super(message)
    this.name = 'StepError'
  }
}

const ALLOWED_TYPES = new Set<OfficialStep['type']>([
  'goto',
  'waitFor',
  'click',
  'clickText',
  'type',
  'typeByLabel',
  'extract',
  'assertText',
  'sleep',
  'fetchFile',
])

/** 占位符替换:`${period}` / `${vars.x}` 之类,只支持一层,不做表达式求值 */
export function substitutePlaceholders(text: string, vars: Record<string, string>): string {
  return text.replace(/\$\{([a-zA-Z0-9_.]+)\}/g, (raw, key: string) => vars[key] ?? raw)
}

/** 结构校验:宁可拒绝执行,也不允许跑到一半发现脚本是坏的 */
export function validateSteps(steps: unknown): { ok: true } | { ok: false; reason: string } {
  if (!Array.isArray(steps) || steps.length === 0) {
    return { ok: false, reason: '步骤脚本为空' }
  }
  if (steps.length > 80) return { ok: false, reason: '步骤超过 80 步，拒绝执行' }
  for (const [index, raw] of steps.entries()) {
    if (!raw || typeof raw !== 'object') return { ok: false, reason: `第 ${index + 1} 步不是对象` }
    const step = raw as Partial<OfficialStep>
    if (!step.type || !ALLOWED_TYPES.has(step.type)) {
      return { ok: false, reason: `第 ${index + 1} 步类型不支持` }
    }
    if (step.type === 'goto' && !step.url) return { ok: false, reason: `第 ${index + 1} 步缺少地址` }
    if ((step.type === 'click' || step.type === 'type') && !step.selector) {
      return { ok: false, reason: `第 ${index + 1} 步缺少页面元素` }
    }
    if (step.type === 'clickText' && !step.text) {
      return { ok: false, reason: `第 ${index + 1} 步缺少按钮文字` }
    }
    if (step.type === 'typeByLabel' && (!step.label || typeof step.value !== 'string')) {
      return { ok: false, reason: `第 ${index + 1} 步缺少字段名或填写内容` }
    }
    if (step.type === 'type' && typeof step.value !== 'string') {
      return { ok: false, reason: `第 ${index + 1} 步缺少填写内容` }
    }
    if (
      (step.type === 'extract' || step.type === 'waitFor' || step.type === 'assertText') &&
      !step.expression
    ) {
      return { ok: false, reason: `第 ${index + 1} 步缺少表达式` }
    }
    if (step.type === 'fetchFile' && (!step.name || !step.url)) {
      return { ok: false, reason: `第 ${index + 1} 步缺少文件名或官方文件地址` }
    }
  }
  return { ok: true }
}

function buildFetchFileExpression(url: string): string {
  const literal = JSON.stringify(url)
  return `(async () => {
    const url = ${literal};
    const response = await fetch(url, { credentials: 'include' });
    if (!response.ok) return 'HTTP_' + response.status;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve('READ_ERROR');
      reader.readAsDataURL(blob);
    });
  })()`
}

/**
 * 电子税务局的业务页面几乎都嵌在 iframe 里(主文档只是外壳):
 * 只在顶层 document 上找按钮会一直 MISSING。每次求值前注入这段,
 * 递归收集同源 frame 的 document,并提供拼接后的整页正文。
 */
const FRAME_HELPER = [
  'const __ihuiDocs = (() => {',
  '  const out = [];',
  '  const walk = (doc) => {',
  '    out.push(doc);',
  '    let frames = [];',
  "    try { frames = Array.from(doc.querySelectorAll('iframe,frame')); } catch (e) {}",
  '    for (const f of frames) {',
  '      try { if (f.contentDocument) walk(f.contentDocument); } catch (e) {}',
  '    }',
  '  };',
  '  walk(document);',
  '  return out;',
  '})();',
  "const __ihuiText = () => __ihuiDocs.map((d) => { try { return d.body ? d.body.innerText : '' } catch (e) { return '' } }).join('\\n');",
].join('\n')

/** 把常见的主文档取值改写成跨 frame 取值 */
function crossFrameExpression(expression: string): string {
  return expression
    .replace(/document\.body\.innerText/g, '__ihuiText()')
    .replace(/document\.body\.textContent/g, '__ihuiText()')
}

async function waitUntil(
  session: CdpSession,
  expression: string,
  timeoutMs: number,
): Promise<boolean> {
  const wrapped = `(() => { ${FRAME_HELPER} return Boolean(${crossFrameExpression(expression)}); })()`
  const deadline = Date.now() + timeoutMs
  let last = false
  while (Date.now() < deadline) {
    try {
      last = Boolean(await session.evaluate(wrapped, 8000))
    } catch {
      last = false
    }
    if (last) return true
    await new Promise((resolve) => setTimeout(resolve, 400))
  }
  return false
}

export async function runSteps(
  session: CdpSession,
  steps: readonly OfficialStep[],
  vars: Record<string, string>,
): Promise<StepRunResult> {
  const check = validateSteps(steps)
  if (!check.ok) throw new StepError(check.reason, -1, 'validate')

  const captured: Record<string, string> = {}
  const files: Record<string, StepFile> = {}
  const log: string[] = []

  for (const [index, raw] of steps.entries()) {
    const step = raw
    const label = `第${index + 1}步 ${step.type}`
    try {
      switch (step.type) {
        case 'goto': {
          const url = substitutePlaceholders(step.url ?? '', vars)
          await session.send('Page.navigate', { url })
          log.push(`${label} 打开 ${url}`)
          await new Promise((resolve) => setTimeout(resolve, 800))
          break
        }
        case 'waitFor': {
          const expression = substitutePlaceholders(step.expression ?? '', vars)
          const ok = await waitUntil(session, expression, step.timeoutMs ?? 20000)
          if (!ok) throw new StepError('等待的页面状态没有出现', index, step.type)
          log.push(`${label} 已出现`)
          break
        }
        case 'clickText': {
          // 按钮文字里可带占位符(如停保名单里的职工姓名 ${subjectName})
          const text = JSON.stringify(substitutePlaceholders(step.text ?? '', vars))
          const result = await session.evaluate<string>(
            `(() => {
              ${FRAME_HELPER}
              const needle = ${text};
              const nodes = [];
              for (const d of __ihuiDocs) {
                nodes.push(...Array.from(d.querySelectorAll('a,button,[role=button],li,span,div,label')));
              }
              const hits = nodes
                .filter((el) => (el.innerText || '').trim().includes(needle))
                .filter((el) => (el.innerText || '').trim().length <= needle.length + 12)
                .sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
              const el = hits[0];
              if (!el) return 'MISSING';
              el.click();
              return 'OK';
            })()`,
          )
          if (result !== 'OK') throw new StepError(`页面上没有“${step.text}”按钮`, index, step.type)
          log.push(`${label} 已点击“${step.text}”`)
          await new Promise((resolve) => setTimeout(resolve, 500))
          break
        }
        case 'typeByLabel': {
          const labelText = JSON.stringify(step.label ?? '')
          const value = JSON.stringify(substitutePlaceholders(step.value ?? '', vars))
          const result = await session.evaluate<string>(
            `(() => {
              ${FRAME_HELPER}
              const needle = ${labelText};
              const value = ${value};
              const fields = [];
              for (const d of __ihuiDocs) fields.push(...Array.from(d.querySelectorAll('input,textarea,select')));
              const byMeta = fields.find((el) => {
                const meta = (el.getAttribute('aria-label') || '') + (el.getAttribute('placeholder') || '') + (el.getAttribute('name') || '');
                return meta.includes(needle);
              });
              if (byMeta) {
                const proto = Object.getPrototypeOf(byMeta);
                const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
                if (setter) setter.call(byMeta, value); else byMeta.value = value;
                byMeta.dispatchEvent(new Event('input', { bubbles: true }));
                byMeta.dispatchEvent(new Event('change', { bubbles: true }));
                return 'OK';
              }
              const labels = __ihuiDocs.flatMap((d) => Array.from(d.querySelectorAll('label,span,div,th,td')))
                .filter((el) => {
                  const t = (el.innerText || '').trim();
                  return t.includes(needle) && t.length <= needle.length + 10;
                })
                .sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
              for (const el of labels) {
                const scope = el.closest('label, .form-item, .el-form-item, tr, td') || el.parentElement;
                const field = scope && scope.querySelector('input,textarea,select');
                if (field) {
                  const proto = Object.getPrototypeOf(field);
                  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
                  if (setter) setter.call(field, value); else field.value = value;
                  field.dispatchEvent(new Event('input', { bubbles: true }));
                  field.dispatchEvent(new Event('change', { bubbles: true }));
                  return 'OK';
                }
              }
              return 'MISSING';
            })()`,
          )
          if (result !== 'OK') {
            throw new StepError(`页面上找不到“${step.label}”输入框`, index, step.type)
          }
          log.push(`${label} 已填写“${step.label}”`)
          break
        }
        case 'click': {
          const selector = JSON.stringify(step.selector)
          const result = await session.evaluate<string>(
            `(() => { ${FRAME_HELPER} for (const d of __ihuiDocs) { const el = d.querySelector(${selector}); if (el) { el.click(); return 'OK'; } } return 'MISSING'; })()`,
          )
          if (result !== 'OK') throw new StepError('页面上找不到要点击的元素', index, step.type)
          log.push(`${label} 已点击`)
          await new Promise((resolve) => setTimeout(resolve, 400))
          break
        }
        case 'type': {
          const selector = JSON.stringify(step.selector)
          const value = JSON.stringify(substitutePlaceholders(step.value ?? '', vars))
          const result = await session.evaluate<string>(
            `(() => {
              ${FRAME_HELPER}
              let el = null;
              for (const d of __ihuiDocs) { el = d.querySelector(${selector}); if (el) break; }
              if (!el) return 'MISSING';
              const proto = Object.getPrototypeOf(el);
              const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
              if (setter) setter.call(el, ${value}); else el.value = ${value};
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
              return 'OK';
            })()`,
          )
          if (result !== 'OK') throw new StepError('页面上找不到要填写的输入框', index, step.type)
          log.push(`${label} 已填写`)
          break
        }
        case 'extract': {
          const expression = substitutePlaceholders(step.expression ?? '', vars)
          const value = await session.evaluate<unknown>(
            `(() => { ${FRAME_HELPER} return (${crossFrameExpression(expression)}); })()`,
          )
          const text = value == null ? '' : String(value).trim()
          if (!text) throw new StepError('没有取到值', index, step.type)
          if (step.expect) {
            const regex = new RegExp(step.expect)
            if (!regex.test(text)) throw new StepError('取到的值不符合预期格式', index, step.type)
          }
          captured[step.name ?? `extract_${index}`] = text
          // 同步进 vars:后续步骤可以直接用 ${officialRef} 这类占位符
          vars[step.name ?? `extract_${index}`] = text
          log.push(`${label} 取到 ${step.name ?? `extract_${index}`}`)
          break
        }
        case 'assertText': {
          const expression = substitutePlaceholders(step.expression ?? '', vars)
          const text = await session.evaluate<string>(
            `(() => { ${FRAME_HELPER} return String((${crossFrameExpression(expression)}) ?? ''); })()`,
          )
          if (step.expect && !String(text ?? '').includes(step.expect)) {
            throw new StepError(`页面没有出现“${step.expect}”`, index, step.type)
          }
          log.push(`${label} 通过`)
          break
        }
        case 'sleep': {
          await new Promise((resolve) => setTimeout(resolve, Math.min(step.ms ?? 1000, 30000)))
          log.push(`${label} 等待 ${step.ms ?? 1000}ms`)
          break
        }
        case 'fetchFile': {
          const sourceUrl = substitutePlaceholders(step.url ?? '', vars)
          if (!sourceUrl) throw new StepError('没有可下载的官方文件地址', index, step.type)
          const dataUrl = await session.evaluate<string>(buildFetchFileExpression(sourceUrl), 60000)
          if (!dataUrl || !dataUrl.startsWith('data:')) {
            throw new StepError(`官方文件取回失败(${String(dataUrl ?? '').slice(0, 40)})`, index, step.type)
          }
          files[step.name ?? `file_${index}`] = { dataUrl, sourceUrl }
          log.push(`${label} 取回官方文件`)
          break
        }
        default:
          throw new StepError('未知步骤', index, String(step.type))
      }
    } catch (err) {
      if (err instanceof StepError) throw err
      throw new StepError(err instanceof Error ? err.message : '步骤执行失败', index, step.type)
    }
  }

  return { captured, files, log }
}

/** 把 data URL 还原成字节 */
export function decodeDataUrl(dataUrl: string): { bytes: Buffer; mime: string } {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) throw new Error('官方文件格式不正确')
  const header = dataUrl.slice(0, comma)
  const mime = header.slice(5, header.indexOf(';')) || 'application/octet-stream'
  const payload = dataUrl.slice(comma + 1)
  return { bytes: Buffer.from(payload, 'base64'), mime }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
