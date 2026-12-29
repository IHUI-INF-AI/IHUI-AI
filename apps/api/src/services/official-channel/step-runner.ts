// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 步骤执行器(2026-12-14,2026-12-19 补全)。
 *
 * 官方页面每一步都写成数据(JSON),由执行器在用户已登录的那个窗口里跑:
 *   goto / 等文本 / 任选按钮 / 填值 / 按字段选下拉或日期 / 勾选参保行 /
 *   上传材料 / 取值 / 断言 / 取官方文件 / 页面确认截图。
 * 这样可以“校准一次、以后自动”,而不是把某个页面的 DOM 路径写死在代码里
 * —— 写死的路径在官网改版后必然点错,点错的就是缴款按钮。
 */
import { existsSync } from 'node:fs';




import { listCdpTargets, type CdpSession, type CdpTarget } from './cdp-client.js';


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
    | 'clickAnyText'
    | 'clickInGroup'
    | 'switchTab'
    | 'type'
    | 'typeByLabel'
    | 'typeOptionalByLabel'
    | 'selectByLabel'
    | 'selectOptionalByLabel'
    | 'checkRowByText'
    | 'uploadFile'
    | 'waitForAnyText'
    | 'assertAnyText'
    | 'extract'
    | 'assertText'
    | 'sleep'
    | 'fetchFile'
  url?: string
  expression?: string
  selector?: string
  text?: string
  texts?: string[]
  /** 定位于某一行/卡片/弹窗(锚文本)内再点目标按钮 */
  groupText?: string
  /** 切换到新打开的标签页(按地址片段匹配) */
  urlPattern?: string
  label?: string
  value?: string
  name?: string
  ms?: number
  timeoutMs?: number
  optional?: boolean
  index?: number
  uploadMode?: 'direct' | 'chooser'
  commit?: boolean
  expect?: string
}

interface StepFile {
  dataUrl: string
  sourceUrl: string
}

export interface StepRunResult {
  captured: Record<string, string>
  files: Record<string, StepFile>
  log: string[]
  /** 仅预检时出现:停在提交步骤之前 */
  stoppedBeforeCommit?: { index: number; text: string }
}

interface StepRunOptions {
  /** 预检模式:执行到第一个提交步骤之前就停住,绝不发送业务申请 */
  stopBeforeCommit?: boolean
}

export class StepError extends Error {
  constructor(
    message: string,
    readonly stepIndex: number,
    readonly stepType: string,
    readonly partialLog: string[] = [],
    /** 失败时是否已经进入提交步骤；进入后绝不自动重试，避免重复申报 */
    readonly committed = false,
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
  'clickAnyText',
  'clickInGroup',
  'switchTab',
  'type',
  'typeByLabel',
  'typeOptionalByLabel',
  'selectByLabel',
  'selectOptionalByLabel',
  'checkRowByText',
  'uploadFile',
  'waitForAnyText',
  'assertAnyText',
  'extract',
  'assertText',
  'sleep',
  'fetchFile',
])

function isPlaceFilled(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0 && !/^\$\{[^}]+\}$/.test(value.trim())
}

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
    if (step.type === 'clickAnyText' && (!Array.isArray(step.texts) || step.texts.length === 0)) {
      return { ok: false, reason: `第 ${index + 1} 步缺少候选按钮文字` }
    }
    if (step.type === 'clickInGroup' && (!step.groupText || !step.text)) {
      return { ok: false, reason: `第 ${index + 1} 步缺少分组或按钮文字` }
    }
    if (step.type === 'switchTab' && !step.urlPattern) {
      return { ok: false, reason: `第 ${index + 1} 步缺少新页面地址特征` }
    }
    if (
      (step.type === 'waitForAnyText' || step.type === 'assertAnyText') &&
      (!Array.isArray(step.texts) || step.texts.length === 0)
    ) {
      return { ok: false, reason: `第 ${index + 1} 步缺少候选文本` }
    }
    if (step.type === 'typeByLabel' && (!step.label || typeof step.value !== 'string')) {
      return { ok: false, reason: `第 ${index + 1} 步缺少字段名或填写内容` }
    }
    if (
      (step.type === 'typeOptionalByLabel' ||
        step.type === 'selectOptionalByLabel' ||
        step.type === 'selectByLabel') &&
      (!step.label || typeof step.value !== 'string')
    ) {
      return { ok: false, reason: `第 ${index + 1} 步缺少字段名或填写内容` }
    }
    if (step.type === 'checkRowByText' && typeof step.text !== 'string') {
      return { ok: false, reason: `第 ${index + 1} 步缺少勾选对象` }
    }
    if (
      step.type === 'uploadFile' &&
      !step.optional &&
      !String(step.value ?? '').trim()
    ) {
      return { ok: false, reason: `第 ${index + 1} 步缺少要上传的材料` }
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

/** 识别“点了就会提交业务”的步骤;预检必须停在它前面 */
export function isCommitStep(step: OfficialStep): boolean {
  if (step.commit === true) return true
  // 显式 commit:false 表示非提交动作(如缴款流程里的“去缴款”导航按钮),不得让预检提前停住
  if (step.commit === false) return false
  const words = ['提交', '保存', '确认停保', '确认申请', '确认办理', '缴款', '扣款']
  const texts =
    step.type === 'clickText'
      ? [step.text ?? '']
      : step.type === 'clickAnyText'
        ? (step.texts ?? [])
        : []
  return texts.some((text) => words.some((word) => text.includes(word)))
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
  'const __ihuiQueryAll = (selector) => {',
  '  const out = [];',
  '  for (const d of __ihuiDocs) { try { out.push(...Array.from(d.querySelectorAll(selector))); } catch (e) {} }',
  '  return out;',
  '};',
  'const __ihuiQuery = (selector) => {',
  '  for (const d of __ihuiDocs) { try { const el = d.querySelector(selector); if (el) return el; } catch (e) {} }',
  '  return null;',
  '};',
].join('\n')

/** 在页面里复用的小工具:可见性、文本归一化、按字段名找输入控件、写值 */
const BROWSER_HELPERS = [
  FRAME_HELPER,
  'const __ihuiClean = (s) => String(s || "").replace(/[\\s\\u00a0]+/g, " ").trim().replace(/[：:*＊]/g, "").trim();',
  'const __ihuiVisible = (el) => {',
  '  if (!el || !el.getBoundingClientRect) return false;',
  '  try {',
  '    const win = (el.ownerDocument && el.ownerDocument.defaultView) || window;',
  '    const style = win.getComputedStyle(el);',
  '    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;',
  '    const rect = el.getBoundingClientRect();',
  '    return rect.width > 0 && rect.height > 0;',
  '  } catch (e) { return false; }',
  '};',
  'const __ihuiSetValue = (el, value) => {',
  '  try { el.scrollIntoView({ block: "center", inline: "nearest" }); } catch (e) {}',
  '  try { el.focus(); } catch (e) {}',
  '  const proto = Object.getPrototypeOf(el);',
  '  const desc = Object.getOwnPropertyDescriptor(proto, "value");',
  '  if (desc && desc.set) desc.set.call(el, value); else el.value = value;',
  '  el.dispatchEvent(new Event("input", { bubbles: true }));',
  '  el.dispatchEvent(new Event("change", { bubbles: true }));',
  '};',
  'const __ihuiFindField = (needle) => {',
  '  const target = __ihuiClean(needle);',
  '  if (!target) return null;',
  '  const fields = [];',
  '  for (const d of __ihuiDocs) {',
  '    try { fields.push(...Array.from(d.querySelectorAll("input:not([type=hidden]),textarea,select"))); } catch (e) {}',
  '  }',
  '  const usable = fields.filter((el) => !el.disabled && __ihuiVisible(el));',
  '  const metaHit = usable.find((el) => {',
  '    const meta = __ihuiClean([el.getAttribute("aria-label"), el.getAttribute("placeholder"), el.getAttribute("name"), el.id].join(" "));',
  '    if (meta.includes(target)) return true;',
  '    try {',
  '      const labels = el.labels ? Array.from(el.labels) : [];',
  '      if (labels.some((lab) => __ihuiClean(lab.innerText || lab.textContent || "").includes(target))) return true;',
  '    } catch (e) {}',
  '    return false;',
  '  });',
  '  if (metaHit) return metaHit;',
  '  const labelCandidates = [];',
  '  for (const d of __ihuiDocs) {',
  '    try { labelCandidates.push(...Array.from(d.querySelectorAll("label,span,div,th,td,p"))); } catch (e) {}',
  '  }',
  '  const labels = labelCandidates',
  '    .filter((el) => {',
  '      const t = __ihuiClean(el.innerText || el.textContent || "");',
  '      return t && t.includes(target) && t.length <= target.length + 14 && __ihuiVisible(el);',
  '    })',
  '    .sort((a, b) => __ihuiClean(a.innerText || a.textContent).length - __ihuiClean(b.innerText || b.textContent).length);',
  '  for (const lab of labels) {',
  '    const scopes = [lab.closest("label"), lab.closest(".el-form-item,.ant-form-item,.form-item,.van-field,tr,td,li"), lab.parentElement, lab.parentElement && lab.parentElement.parentElement];',
  '    for (const scope of scopes) {',
  '      if (!scope) continue;',
  '      const candidates = Array.from(scope.querySelectorAll("input:not([type=hidden]),textarea,select")).filter((el) => !el.disabled && __ihuiVisible(el));',
  '      if (candidates.length === 1) return candidates[0];',
  '    }',
  '  }',
  '  return null;',
  '};',
].join('\n')

/** 把常见的主文档取值改写成跨 frame 取值 */
function crossFrameExpression(expression: string): string {
  return expression
    .replace(/document\.querySelectorAll\(/g, '__ihuiQueryAll(')
    .replace(/document\.querySelector\(/g, '__ihuiQuery(')
    .replace(/document\.body\.innerText/g, '__ihuiText()')
    .replace(/document\.body\.textContent/g, '__ihuiText()')
}

async function waitUntil(
  session: CdpSession,
  expression: string,
  timeoutMs: number,
): Promise<boolean> {
  const wrapped = `(() => { ${BROWSER_HELPERS} return Boolean(${crossFrameExpression(expression)}); })()`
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

async function pageHasAnyText(
  session: CdpSession,
  texts: string[],
  timeoutMs: number,
): Promise<boolean> {
  const wants = JSON.stringify(texts)
  return waitUntil(session, `${wants}.some((t) => __ihuiText().includes(t))`, timeoutMs)
}

/**
 * 日期选择器专用:官方停保日期常见三种形态——
 *   1) 原生 input[type=date](上面的初始分支已直接写值);
 *   2) 只读输入框 + 手机端滚轮选择器(Vant:年/月/日三列 + 确定);
 *   3) 只读输入框 + 桌面端日历面板(Element/Ant:表头年月 + 日期格子)。
 * 通用下拉按“整段文字等于 2026-12-19”永远匹配不到 19 日,所以在通用分支之前先走这里。
 */
async function pickDateFromDialog(session: CdpSession, rawValue: string): Promise<string> {
  const value = rawValue.trim()
  if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(value)) return 'NOT_DATE'
  return session.evaluate<string>(
    `(async () => {
      ${BROWSER_HELPERS}
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const m = ${JSON.stringify(value)}.match(/^(\\d{4})-(\\d{1,2})-(\\d{1,2})$/);
      if (!m) return 'NOT_DATE';
      const year = Number(m[1]);
      const month = Number(m[2]);
      const day = Number(m[3]);
      const visibleAll = (selector) => {
        const out = [];
        for (const d of __ihuiDocs) {
          try {
            for (const el of Array.from(d.querySelectorAll(selector))) {
              if (__ihuiVisible(el)) out.push(el);
            }
          } catch (e) {}
        }
        return out;
      };
      const clickEl = async (el, ms) => {
        try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) {}
        try { el.click(); } catch (e) {}
        await wait(ms || 200);
      };

      // 优先认带完整日期属性的日期格子(Ant 的 title=2026-12-19 等),不依赖当前面板月份
      const exactAttr = visibleAll('td[title],td[data-date],td[aria-label],[role=gridcell][title],[role=gridcell][data-date],.ant-calendar-cell[title],.ant-picker-cell[title],.el-date-table td[aria-label]').find((el) => {
        const attrs = ['title', 'data-date', 'aria-label']
          .map((name) => __ihuiClean(el.getAttribute(name) || ''))
          .filter(Boolean);
        const cnDate = year + '年' + month + '月' + day + '日';
        return attrs.some((text) => text === ${JSON.stringify(value)} || text.includes(${JSON.stringify(value)}) || text === cnDate || text.includes(cnDate));
      });
      if (exactAttr) {
        const target = exactAttr.closest('td,button,[role=gridcell],[class*=cell],li') || exactAttr;
        await clickEl(target, 250);
        return 'OK';
      }

      // 形态一:Vant 滚轮选择器(年/月/日三列) + 底部“确定”
      const columns = visibleAll('.van-picker-column');
      if (columns.length >= 2) {
        const seen = [];
        let picked = 0;
        for (let ci = 0; ci < columns.length; ci += 1) {
          const col = columns[ci];
          const items = Array.from(col.querySelectorAll('.van-picker-column__item')).filter((el) => __ihuiVisible(el));
          const texts = items.map((el) => __ihuiClean(el.innerText || el.textContent || ''));
          texts.forEach((t) => { if (t && !seen.includes(t)) seen.push(t); });
          const sample = texts.join(' ');
          let role = '';
          if (sample.includes('年')) role = 'year';
          else if (sample.includes('月') && !sample.includes('日')) role = 'month';
          else if (sample.includes('日')) role = 'day';
          else if (items.length === 3) role = ['year', 'month', 'day'][ci] || '';
          let hit = -1;
          for (let i = 0; i < texts.length; i += 1) {
            const digits = (texts[i].match(/\\d+/) || [''])[0];
            if (!digits) continue;
            const num = Number(digits);
            if (role === 'year' && num === year && digits.length === 4) { hit = i; break; }
            if (role === 'month' && num === month) { hit = i; break; }
            if (role === 'day' && num === day) { hit = i; break; }
          }
          if (hit >= 0) {
            await clickEl(items[hit], 160);
            picked += 1;
          }
        }
        const confirm = visibleAll('.van-picker__confirm,.van-picker-confirm,.van-picker__finish').find((el) => /确定|完成|确认/.test(__ihuiClean(el.innerText || el.textContent || '')));
        if (picked >= 2) {
          if (confirm) await clickEl(confirm, 260);
          return 'OK';
        }
        return 'MISSING_OPTION:' + seen.slice(0, 24).join(' / ');
      }

      // 形态二:桌面端日历面板(Element / Ant / 通用日期面板)
      const panelSelectors = '.el-picker-panel,.el-date-picker,.ant-picker-dropdown,.ant-picker-panel,.ant-calendar-picker-container,.layui-laydate,[class*=date-picker][class*=panel]';
      let panel = visibleAll(panelSelectors).find((el) => el.querySelector('td,button,[role=gridcell],.ant-picker-cell,.el-date-table td'));
      if (!panel) {
        const table = visibleAll('.el-date-table,.el-picker-panel__content,.ant-picker-content,.ant-picker-body').find((el) => el.querySelector('td,[role=gridcell]'));
        if (table) panel = table.closest(panelSelectors) || table;
      }
      if (panel) {
        const readYearMonth = () => {
          const txt = __ihuiClean(panel.innerText || '');
          const hit = txt.match(/(\\d{4})\\s*年[\\s\\S]{0,16}?(\\d{1,2})\\s*月/);
          if (hit) return { year: Number(hit[1]), month: Number(hit[2]) };
          const head = Array.from(panel.querySelectorAll('.el-date-picker__header-label,.el-date-picker__header span,.ant-picker-header-view button,.ant-picker-header-view,[class*=picker-header]'))
            .map((el) => __ihuiClean(el.innerText || el.textContent || ''))
            .join(' ');
          const y = head.match(/(\\d{4})/);
          const mo = head.match(/(\\d{1,2})\\s*月/);
          if (y && mo) return { year: Number(y[1]), month: Number(mo[1]) };
          return null;
        };
        for (let tries = 0; tries < 48; tries += 1) {
          const cur = readYearMonth();
          if (!cur) break;
          const diff = (year - cur.year) * 12 + (month - cur.month);
          if (diff === 0) break;
          const navButtons = Array.from(panel.querySelectorAll('button,[role=button],.el-picker-panel__icon-btn,.ant-picker-header-next-btn,.ant-picker-header-prev-btn,.ant-calendar-next-month-btn,.ant-calendar-prev-month-btn,.ant-calendar-next-year-btn,.ant-calendar-prev-year-btn,.el-date-picker__next-btn,.el-date-picker__prev-btn'))
            .filter((el) => __ihuiVisible(el));
          const wantNext = diff > 0;
          const pickNav = (wantYear) => navButtons.find((el) => {
            const meta = ((el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || '') + ' ' + String(el.className || '')).toLowerCase();
            const isYearBtn = /year/.test(meta) || /年/.test(meta);
            if (wantYear !== isYearBtn) return false;
            if (wantNext) return /next|arrow-right|d-arrow-right|下一|后一/.test(meta);
            return /prev|arrow-left|d-arrow-left|上一|前一/.test(meta);
          });
          let nav = null;
          if (year !== cur.year) nav = pickNav(true);
          if (!nav) nav = pickNav(false);
          if (!nav) break;
          await clickEl(nav, 160);
        }
        await wait(350);
        const cur = readYearMonth();
        if (cur && cur.year === year && cur.month === month) {
          const allCells = Array.from(panel.querySelectorAll('td,[role=gridcell],.ant-picker-cell,.el-date-table td')).filter((el) => __ihuiVisible(el));
          const inView = allCells.filter((el) => {
            const cls = String(el.className || '');
            if (/disabled|prev-month|next-month|last-month|lastmonth|old|new/i.test(cls)) return false;
            if (panel.querySelector('.ant-picker-cell-in-view') && !/ant-picker-cell-in-view/.test(cls)) return false;
            return true;
          });
          const cnTarget = year + '年' + month + '月' + day + '日';
          const cell = inView.find((el) => {
            const title = el.getAttribute('title') || '';
            if (title && (title.includes(${JSON.stringify(value)}) || title.includes(cnTarget))) return true;
            const t = __ihuiClean(el.innerText || el.textContent || '');
            return t === String(day);
          });
          if (cell) {
            await clickEl(cell, 260);
            return 'OK';
          }
        }
        const seen = [];
        for (const el of Array.from(panel.querySelectorAll('td,th,button,[role=gridcell],.ant-picker-cell,[class*=header]'))) {
          if (!__ihuiVisible(el)) continue;
          const t = __ihuiClean(el.innerText || el.textContent || '');
          if (t && t.length <= 24 && !seen.includes(t)) seen.push(t);
        }
        return 'MISSING_OPTION:未能在日历中选到 ${value};面板可见：' + seen.slice(0, 24).join(' / ');
      }
      return 'NO_DIALOG';
    })()`,
    18000,
    { noEarlyRetry: true },
  )
}

async function runSelectByLabel(
  session: CdpSession,
  fieldLabel: string,
  value: string,
  index: number,
  stepType: string,
): Promise<'OK' | 'MISSING_FIELD' | { missingOption: string }> {
  const labelJs = JSON.stringify(fieldLabel)
  const valueJs = JSON.stringify(value)
  const initial = await session.evaluate<string>(
    `(() => {
      ${BROWSER_HELPERS}
      let field = __ihuiFindField(${labelJs});
      if (!field) {
        const targetText = __ihuiClean(${labelJs});
        const formItems = __ihuiQueryAll('.ant-form-item');
        for (const item of formItems) {
          const lab = item.querySelector('label');
          const labText = __ihuiClean((lab && (lab.innerText || lab.textContent)) || '');
          if (!labText || !(labText === targetText || labText.includes(targetText) || targetText.includes(labText))) continue;
          const select = item.querySelector('.ant-select');
          if (!select || !__ihuiVisible(select)) continue;
          if (select.classList.contains('ant-select-disabled')) return 'DISABLED_FIELD';
          const trigger = select.querySelector('.ant-select-selection') || select;
          try { trigger.scrollIntoView({ block: 'center' }); trigger.click(); } catch (e) {}
          return 'NEED_PICK';
        }
        return 'MISSING_FIELD';
      }
      const value = ${valueJs};
      const tag = (field.tagName || '').toLowerCase();
      if (tag === 'select') {
        const options = Array.from(field.options || []);
        const want = __ihuiClean(value);
        const exact = options.find((o) => __ihuiClean(o.textContent || '').length && __ihuiClean(o.textContent || '') === want);
        const partial = options.find((o) => __ihuiClean(o.textContent || '').includes(want) || want.includes(__ihuiClean(o.textContent || '')));
        const byValue = options.find((o) => String(o.value) === value);
        const hit = exact || partial || byValue;
        if (!hit) return 'MISSING_OPTION:' + options.map((o) => __ihuiClean(o.textContent || o.value)).filter(Boolean).join(' / ');
        field.value = hit.value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        return 'OK';
      }
      if (tag === 'input' || tag === 'textarea') {
        const type = String(field.type || 'text').toLowerCase();
        const meta = __ihuiClean([field.getAttribute('placeholder'), field.getAttribute('name'), field.getAttribute('aria-label'), ${labelJs}].join(' '));
        const isDate = type === 'date' || type === 'month' || /日期|时间|出生|date/i.test(meta);
        if (isDate) {
          if (!field.readOnly && !field.disabled) {
            __ihuiSetValue(field, value);
            field.dispatchEvent(new Event('blur', { bubbles: true }));
            return 'OK';
          }
          try { field.scrollIntoView({ block: 'center' }); field.focus(); field.click(); } catch (e) {}
          return 'NEED_PICK';
        }
        if (!field.readOnly && !field.disabled) {
          __ihuiSetValue(field, value);
          return 'OK';
        }
      }
      try { field.scrollIntoView({ block: 'center' }); field.focus(); field.click(); } catch (e) {}
      return 'NEED_PICK';
    })()`,
  )
  if (initial === 'OK') return 'OK'
  if (initial === 'MISSING_FIELD') return 'MISSING_FIELD'
  if (initial === 'DISABLED_FIELD') {
    throw new StepError(`“${fieldLabel}”下拉框当前不可用`, index, stepType)
  }
  if (initial.startsWith('MISSING_OPTION:')) {
    return { missingOption: initial.slice('MISSING_OPTION:'.length) }
  }
  if (initial !== 'NEED_PICK') {
    throw new StepError(`“${fieldLabel}”下拉框没有响应`, index, stepType)
  }
  await new Promise((resolve) => setTimeout(resolve, 450))
  // 日期值先按官方日期选择器处理;不是日期或没弹出日期面板时再走通用下拉
  const datePicked = await pickDateFromDialog(session, value)
  if (datePicked === 'OK') return 'OK'
  if (datePicked.startsWith('MISSING_OPTION:')) {
    return { missingOption: datePicked.slice('MISSING_OPTION:'.length) }
  }
  const picked = await session.evaluate<string>(
    `(() => {
      ${BROWSER_HELPERS}
      const value = ${valueJs};
      const want = __ihuiClean(value);
      const explicit = [];
      for (const d of __ihuiDocs) {
        try {
          explicit.push(...Array.from(d.querySelectorAll('.el-select-dropdown__item,[role=option],.ant-select-item-option,.ant-select-dropdown-menu-item,.van-picker-column__item,.el-picker-panel__content td,li')));
        } catch (e) {}
      }
      const visibleOpts = explicit.filter((el) => __ihuiVisible(el));
      const matchOptions = (options) => options
        .map((el) => ({ el, text: __ihuiClean(el.innerText || el.textContent || '') }))
        .filter((x) => x.text && (x.text === want || x.text.includes(want) || want.includes(x.text)))
        .sort((a, b) => (a.text === want ? -1 : 0) - (b.text === want ? -1 : 0) || a.text.length - b.text.length);
      // Element UI 的下拉在其他弹层/隐藏态时仍响应 Vue click；可见选项优先，找不到时允许命中隐藏态选项
      let hits = matchOptions(visibleOpts);
      if (!hits.length) hits = matchOptions(explicit);
      if (!hits.length) {
        const seen = [];
        for (const el of (visibleOpts.length ? visibleOpts : explicit)) {
          const t = __ihuiClean(el.innerText || el.textContent || '');
          if (t && t.length <= 40 && !seen.includes(t)) seen.push(t);
        }
        return 'MISSING_OPTION:' + seen.slice(0, 16).join(' / ');
      }
      const target = hits[0].el;
      try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
      target.click();
      // 手机端滚轮选择器点中后还需点“确定/完成”
      const confirmSelectors = '.van-picker__confirm,.el-picker-panel__footer .el-button--text,.ant-picker-ok button,[role=dialog] .ant-btn-primary';
      for (const d of __ihuiDocs) {
        const btn = Array.from(d.querySelectorAll(confirmSelectors)).find((el) => __ihuiVisible(el));
        if (btn) { try { btn.click(); } catch (e) {} break; }
      }
      return 'OK';
    })()`,
  )
  if (picked === 'OK') return 'OK'
  if (picked.startsWith('MISSING_OPTION:')) {
    return { missingOption: picked.slice('MISSING_OPTION:'.length) }
  }
  return { missingOption: '' }
}

/**
 * Element UI 等上传组件（.el-upload）不能直接给隐藏 input[type=file] 塞文件，
 * 必须点击可见的「上传」按钮触发系统文件选择器，再通过 CDP 把本机文件交给
 * Page.fileChooserOpened 返回的 backendNodeId。上传完成后等页面出现“已上传”。
 */
async function uploadByFileChooser(
  session: CdpSession,
  step: OfficialStep,
  value: string,
): Promise<'OK' | 'MISSING_BUTTON' | 'NO_CHOOSER' | 'NOT_UPLOADED'> {
  const label = step.label ?? ''
  const index = Number.isFinite(step.index) ? Number(step.index) : 0
  await session.send('Page.enable').catch(() => undefined)
  await session.send('DOM.enable').catch(() => undefined)
  await session.send('Page.setInterceptFileChooserDialog', { enabled: true }).catch(() => undefined)
  let off: (() => void) | null = null
  const chooserPromise = new Promise<{ backendNodeId?: number } | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), 6000)
    off = session.onEvent('Page.fileChooserOpened', (params) => {
      clearTimeout(timer)
      if (off) (off as unknown as () => void)()
      off = null
      resolve((params ?? {}) as { backendNodeId?: number })
    })
  })
  try {
    const clicked = await session.evaluate<string>(
      `(() => {
        ${BROWSER_HELPERS}
        const squeeze = (s) => String(s || '').replace(/\\s+/g, '');
        const buttons = [];
        for (const d of __ihuiDocs) {
          let nodes = [];
          try { nodes = Array.from(d.querySelectorAll('button,a,[role=button],.el-button,span,div')); } catch (e) {}
          for (const el of nodes) {
            if (!__ihuiVisible(el)) continue;
            const own = squeeze(el.innerText || el.textContent || '');
            if (own !== '上传' && own !== '继续上传') continue;
            if (el.querySelector && el.querySelector('button,a,[role=button],.el-button')) continue;
            const clickable = el.closest('button,a,[role=button],.el-button') || el;
            if (!buttons.includes(clickable)) buttons.push(clickable);
          }
        }
        const labelText = squeeze(${JSON.stringify(label)});
        let target = null;
        if (labelText) {
          let rows = [];
          for (const d of __ihuiDocs) {
            try { rows.push(...Array.from(d.querySelectorAll('tr,.el-table__row,li,.upload-item,div'))); } catch (e) {}
          }
          const rowHits = rows
            .filter((r) => {
              if (!__ihuiVisible(r)) return false;
              const t = squeeze(r.innerText || r.textContent || '');
              return t.includes(labelText) && t.length <= labelText.length + 300;
            })
            .sort((a, b) => squeeze(a.innerText || a.textContent).length - squeeze(b.innerText || b.textContent).length);
          for (const row of rowHits) {
            const hit = buttons.find((b) => row.contains(b));
            if (hit) { target = hit; break; }
          }
        }
        if (!target) target = buttons[${JSON.stringify(index)}] || null;
        if (!target) return 'MISSING_BUTTON';
        try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
        target.click();
        return 'OK';
      })()`,
      15000,
      { noEarlyRetry: true },
    )
    if (clicked !== 'OK') return 'MISSING_BUTTON'
    const chooser = await chooserPromise
    if (!chooser || typeof chooser.backendNodeId !== 'number') return 'NO_CHOOSER'
    await session.send('DOM.setFileInputFiles', {
      files: [value],
      backendNodeId: chooser.backendNodeId,
    })
    const deadline = Date.now() + 15000
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 400))
      const uploaded = await session
        .evaluate<boolean>(
          `(() => {
            ${BROWSER_HELPERS}
            const label = __ihuiClean(${JSON.stringify(label)});
            if (label) {
              const rows = __ihuiQueryAll('tr,.el-table__row,li,.upload-item,div');
              return rows.some((r) => {
                if (!__ihuiVisible(r)) return false;
                const t = __ihuiClean(r.innerText || r.textContent || '');
                return t.includes(label) && t.includes('已上传');
              });
            }
            return __ihuiText().includes('已上传');
          })()`,
          5000,
          { noEarlyRetry: true },
        )
        .catch(() => false)
      if (uploaded) return 'OK'
    }
    return 'NOT_UPLOADED'
  } finally {
    if (off) (off as unknown as () => void)()
    await (session.send as unknown as (method: string, params?: unknown) => Promise<void>)('Page.setInterceptFileChooserDialog', { enabled: false }).catch(() => undefined)
  }
}

export async function runSteps(
  session: CdpSession,
  steps: readonly OfficialStep[],
  vars: Record<string, string>,
  options: StepRunOptions = {},
): Promise<StepRunResult> {
  const check = validateSteps(steps)
  if (!check.ok) throw new StepError(check.reason, -1, 'validate')

  const captured: Record<string, string> = {}
  const files: Record<string, StepFile> = {}
  const log: string[] = []
  let commitStarted = false
  const baselineTargetIds: Set<string> = new Set(
    steps.some((step) => step.type === 'switchTab')
      ? (await listCdpTargets().catch(() => [] as CdpTarget[])).map((target) => target.id)
      : [],
  )

  for (const [index, step] of steps.entries()) {
    if (options.stopBeforeCommit && isCommitStep(step)) {
      return {
        captured,
        files,
        log: [...log, `预检：到第${index + 1}步提交动作前停住，未发送业务申请`],
        stoppedBeforeCommit: {
          index,
          text:
            step.type === 'clickAnyText'
              ? (step.texts ?? []).join(' / ')
              : step.type === 'clickText'
                ? (step.text ?? '')
                : step.type,
        },
      }
    }
    // 正式执行时，一到提交步骤就记为“已进入提交阶段”；哪怕按钮没点到也不自动重试
    if (isCommitStep(step)) commitStarted = true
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
        case 'waitForAnyText': {
          const texts = (step.texts ?? [])
            .map((t) => substitutePlaceholders(t, vars))
            .filter(Boolean)
          if (!texts.length) throw new StepError('等待的页面文字为空', index, step.type)
          const ok = await pageHasAnyText(session, texts, step.timeoutMs ?? 20000)
          if (!ok) {
            throw new StepError(
              `等待的页面文字没有出现（任一项即可：${texts.join(' / ')}）`,
              index,
              step.type,
            )
          }
          log.push(`${label} 已出现（${texts[0]}）`)
          break
        }
        case 'clickText':
        case 'clickAnyText': {
          const rawTexts = step.type === 'clickAnyText' ? (step.texts ?? []) : [step.text ?? '']
          const texts = rawTexts.map((t) => substitutePlaceholders(t, vars)).filter(Boolean)
          const result = await session.evaluate<string>(
            `(() => {
              ${BROWSER_HELPERS}
              const needles = ${JSON.stringify(texts)};
              const squeeze = (s) => String(s || '').replace(/\\s+/g, '');
              const nodes = [];
              for (const d of __ihuiDocs) {
                try { nodes.push(...Array.from(d.querySelectorAll('a,button,[role=button],input[type=button],input[type=submit],li,span,div,label,td,p'))); } catch (e) {}
              }
              const visible = nodes.filter((el) => __ihuiVisible(el));
              let best = null;
              let bestScore = 1e9;
              for (const needle of needles) {
                const want = squeeze(__ihuiClean(needle));
                if (!want) continue;
                for (const el of visible) {
                  const raw = String(el.innerText || el.value || el.textContent || '');
                  const t = squeeze(__ihuiClean(raw));
                  if (!t || !t.includes(want)) continue;
                  if (t.length > want.length + 20) continue;
                  const tag = (el.tagName || '').toLowerCase();
                  const role = el.getAttribute('role') || '';
                  let score = t.length;
                  if (t === want) score -= 1000;
                  if (tag === 'button' || tag === 'a' || tag === 'input' || role === 'button') score -= 200;
                  if (el.closest('a,button,[role=button],label')) score -= 50;
                  if (score < bestScore) { best = el; bestScore = score; }
                }
              }
              if (!best) return 'MISSING';
              const target = best.closest('a,button,[role=button],label,li') || best;
              try { target.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) {}
              target.click();
              return 'OK';
            })()`,
          )
          if (result !== 'OK') {
            if (step.optional) {
              log.push(`${label} 页面没有可选按钮，已跳过`)
              break
            }
            if (step.type === 'clickText') {
              throw new StepError(`页面上没有“${step.text}”按钮`, index, step.type)
            }
            throw new StepError(`页面上没有“${texts.join(' / ')}”按钮`, index, step.type)
          }
          log.push(`${label} 已点击“${texts[0]}”`)
          await new Promise((resolve) => setTimeout(resolve, 500))
          break
        }
        case 'clickInGroup': {
          const group = substitutePlaceholders(step.groupText ?? '', vars)
          const target = substitutePlaceholders(step.text ?? '', vars)
          const result = await session.evaluate<string>(
            `(() => {
              ${BROWSER_HELPERS}
              const squeeze = (s) => String(s || '').replace(/\\s+/g, '');
              const anchorText = squeeze(${JSON.stringify(group)});
              const targetText = squeeze(${JSON.stringify(target)});
              if (!anchorText || !targetText) return 'NO_ANCHOR';
              const all = __ihuiQueryAll('a,button,span,p,div,td,li,label,h1,h2,h3,h4');
              const anchors = [];
              for (let i = 0; i < all.length; i += 1) {
                const el = all[i];
                if (!__ihuiVisible(el)) continue;
                const text = squeeze(el.innerText || el.textContent || '');
                if (!text || !text.includes(anchorText) || text.length > anchorText.length + 24) continue;
                anchors.push({ el, order: i, len: text.length });
              }
              anchors.sort((a, b) => a.len - b.len || b.order - a.order);
              const matchesTarget = (el) => {
                if (!__ihuiVisible(el)) return false;
                const text = squeeze(el.innerText || el.textContent || '');
                return Boolean(text) && (text === targetText || (text.includes(targetText) && text.length <= targetText.length + 8));
              };
              for (const anchor of anchors.slice(0, 30)) {
                let scope = anchor.el;
                for (let depth = 0; depth < 10 && scope; depth += 1) {
                  let nodes = [];
                  try { nodes = Array.from(scope.querySelectorAll('a,button,[role=button],span,p,li,div,label,td,h1,h2,h3,h4')); } catch (e) {}
                  const hits = nodes.filter((el) => el !== anchor.el && !anchor.el.contains(el) && !el.contains(anchor.el) && matchesTarget(el));
                  if (hits.length) {
                    const leaves = hits.filter((el) => !hits.some((o) => o !== el && el.contains(o)));
                    const preferred = leaves.find((el) => { const tag = (el.tagName || '').toLowerCase(); return tag === 'a' || tag === 'button' || el.getAttribute('role') === 'button'; }) || leaves[leaves.length - 1] || leaves[0];
                    const clickable = preferred.closest('a,button,[role=button]') || preferred;
                    try { clickable.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) {}
                    try { clickable.click(); } catch (e) {}
                    return 'OK';
                  }
                  scope = scope.parentElement;
                }
              }
              return anchors.length ? 'NO_TARGET' : 'NO_ANCHOR';
            })()`,
          )
          if (result !== 'OK') {
            if (step.optional) {
              log.push(`${label} 页面没有可点击的「${step.text}」，已跳过`)
              break
            }
            throw new StepError(
              result === 'NO_ANCHOR'
                ? `页面上找不到「${step.groupText}」所在行`
                : `在「${step.groupText}」所在行/卡片/弹窗内找不到「${step.text}」按钮`,
              index,
              step.type,
            )
          }
          log.push(`${label} 已在「${step.groupText}」内点击「${step.text}」`)
          await new Promise((resolve) => setTimeout(resolve, 500))
          break
        }
        case 'switchTab': {
          const pattern = substitutePlaceholders(step.urlPattern ?? '', vars)
          const deadline = Date.now() + (step.timeoutMs ?? 15000)
          let found: CdpTarget | null = null
          while (Date.now() < deadline) {
            const targets = await listCdpTargets().catch(() => [] as CdpTarget[])
            found =
              targets.find(
                (target) =>
                  target.type === 'page' &&
                  !baselineTargetIds.has(target.id) &&
                  target.url.includes(pattern),
              ) ?? null
            if (found) break
            await new Promise((resolve) => setTimeout(resolve, 400))
          }
          if (!found) {
            throw new StepError(
              `没有等到新打开的官方页面（地址应包含“${pattern}”）`,
              index,
              step.type,
            )
          }
          await session.reconnect(found)
          baselineTargetIds.add(found.id)
          log.push(`${label} 已切换到新标签页`)
          await new Promise((resolve) => setTimeout(resolve, 500))
          break
        }
        case 'typeByLabel':
        case 'typeOptionalByLabel': {
          const value = substitutePlaceholders(step.value ?? '', vars)
          if (step.type === 'typeOptionalByLabel' && !value.trim()) {
            log.push(`${label} 未填写“${step.label}”,已跳过`)
            break
          }
          const result = await session.evaluate<string>(
            `(() => {
              ${BROWSER_HELPERS}
              const field = __ihuiFindField(${JSON.stringify(step.label ?? '')});
              if (!field) return 'MISSING';
              __ihuiSetValue(field, ${JSON.stringify(value)});
              try { field.dispatchEvent(new Event('blur', { bubbles: true })); } catch (e) {}
              return 'OK';
            })()`,
          )
          if (result !== 'OK') {
            if (step.type === 'typeOptionalByLabel') {
              log.push(`${label} 页面没有“${step.label}”输入框,已跳过`)
              break
            }
            throw new StepError(`页面上找不到“${step.label}”输入框`, index, step.type)
          }
          log.push(`${label} 已填写“${step.label}”`)
          break
        }
        case 'selectByLabel':
        case 'selectOptionalByLabel': {
          const value = substitutePlaceholders(step.value ?? '', vars)
          if (step.type === 'selectOptionalByLabel' && !value.trim()) {
            log.push(`${label} 未选择“${step.label}”,已跳过`)
            break
          }
          const picked = await runSelectByLabel(session, step.label ?? '', value, index, step.type)
          if (picked === 'MISSING_FIELD') {
            if (step.type === 'selectOptionalByLabel') {
              log.push(`${label} 页面没有“${step.label}”选择框,已跳过`)
              break
            }
            throw new StepError(`页面上找不到“${step.label}”选择框`, index, step.type)
          }
          if (picked !== 'OK') {
            const seen = picked.missingOption ? `（页面选项：${picked.missingOption}）` : ''
            throw new StepError(
              `“${step.label}”下拉里没有“${value}”这个选项${seen}`,
              index,
              step.type,
            )
          }
          log.push(`${label} 已选择“${step.label}”为“${value}”`)
          await new Promise((resolve) => setTimeout(resolve, 350))
          break
        }
        case 'checkRowByText': {
          const needle = substitutePlaceholders(step.text ?? '', vars)
          const result = await session.evaluate<string>(
            `(() => {
              ${BROWSER_HELPERS}
              const needle = __ihuiClean(${JSON.stringify(needle)});
              const all = [];
              for (const d of __ihuiDocs) {
                try { all.push(...Array.from(d.querySelectorAll('input[type=checkbox],input[type=radio]'))); } catch (e) {}
              }
              const usable = all.filter((el) => !el.disabled);
              if (!usable.length) return 'MISSING_CHECK';
              let target = null;
              if (needle) {
                const rows = [];
                for (const d of __ihuiDocs) {
                  try { rows.push(...Array.from(d.querySelectorAll('tr,li,div.el-table__row,.van-cell,.list-item,label,div'))); } catch (e) {}
                }
                const rowHits = rows
                  .filter((el) => {
                    if (!__ihuiVisible(el)) return false;
                    const t = __ihuiClean(el.innerText || el.textContent || '');
                    return t.includes(needle) && t.length <= needle.length + 280;
                  })
                  .filter((el) => el.querySelector('input[type=checkbox],input[type=radio]'))
                  .sort((a, b) => __ihuiClean(a.innerText || a.textContent).length - __ihuiClean(b.innerText || b.textContent).length);
                if (!rowHits.length) return 'MISSING_ROW';
                const input = rowHits[0].querySelector('input[type=checkbox],input[type=radio]');
                if (!input || input.disabled) return 'MISSING_CHECK';
                target = input;
              } else {
                target = usable[0];
              }
              if (!target.checked) {
                try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
                target.click();
                if (!target.checked) {
                  const lab = target.closest('label') || target.parentElement;
                  if (lab) { try { lab.click(); } catch (e) {} }
                }
              }
              return target.checked ? 'OK' : 'NOT_CHECKED';
            })()`,
          )
          if (result !== 'OK') {
            if (step.optional) {
              log.push(`${label} 页面无需勾选参保行，已跳过`)
              break
            }
            const reasons: Record<string, string> = {
              MISSING_ROW: `页面上找不到包含“${needle}”的参保记录`,
              MISSING_CHECK: '参保记录里没有可勾选的复选框',
              NOT_CHECKED: '参保记录复选框没有勾上',
            }
            throw new StepError(reasons[result] ?? '参保记录勾选失败', index, step.type)
          }
          log.push(`${label} 已勾选参保记录“${needle || '首条'}”`)
          await new Promise((resolve) => setTimeout(resolve, 350))
          break
        }
        case 'uploadFile': {
          const value = substitutePlaceholders(step.value ?? '', vars)
          if (!isPlaceFilled(value)) {
            if (step.optional) {
              log.push(`${label} 未提供材料,已跳过上传`)
              break
            }
            throw new StepError('没有可上传的参保材料', index, step.type)
          }
          if (!existsSync(value)) {
            if (step.optional) {
              log.push(`${label} 材料文件不存在,已跳过上传`)
              break
            }
            throw new StepError('要上传的参保材料文件不存在', index, step.type)
          }
          if (step.uploadMode === 'chooser') {
            const uploaded = await uploadByFileChooser(session, step, value)
            if (uploaded !== 'OK') {
              if (step.optional && uploaded === 'MISSING_BUTTON') {
                log.push(`${label} 页面没有匹配的上传按钮,已跳过`)
                break
              }
              const reasons: Record<string, string> = {
                MISSING_BUTTON: step.label
                  ? `页面上找不到“${step.label}”所在行的上传按钮`
                  : '页面上找不到上传按钮',
                NO_CHOOSER: '点击上传按钮后没有弹出系统文件选择器',
                NOT_UPLOADED: '材料选择后官方页面没有显示“已上传”',
              }
              throw new StepError(reasons[uploaded] ?? '材料上传未完成', index, step.type)
            }
            log.push(`${label} 已点击上传按钮并完成材料上传`)
            await new Promise((resolve) => setTimeout(resolve, 400))
            break
          }
          const objectId = await session.evaluateObject(
            `(() => {
              ${BROWSER_HELPERS}
              const inputs = [];
              for (const d of __ihuiDocs) {
                try { inputs.push(...Array.from(d.querySelectorAll('input[type=file]'))); } catch (e) {}
              }
              if (!inputs.length) return null;
              const label = __ihuiClean(${JSON.stringify(step.label ?? '')});
              if (label) {
                const match = inputs.find((el) => {
                  const meta = __ihuiClean([el.getAttribute('aria-label'), el.getAttribute('name'), el.id].join(' '));
                  if (meta.includes(label)) return true;
                  const scope = el.closest('label,.el-form-item,.ant-form-item,.form-item,.van-field,tr,td,.upload-item,div');
                  return scope ? __ihuiClean(scope.innerText || scope.textContent || '').includes(label) : false;
                });
                if (!match) return null;
                return match;
              }
              const idx = ${Number.isFinite(step.index) ? Number(step.index) : 0};
              return inputs[idx] || inputs[0] || null;
            })()`,
          )
          if (!objectId) {
            if (step.optional) {
              log.push(`${label} 页面没有匹配的上传控件,已跳过`)
              break
            }
            throw new StepError(
              step.label ? `页面上找不到“${step.label}”上传控件` : '页面上找不到上传材料控件',
              index,
              step.type,
            )
          }
          await session.setFileInputFiles(objectId, [value])
          log.push(`${label} 已上传材料`)
          await new Promise((resolve) => setTimeout(resolve, 600))
          break
        }
        case 'click': {
          const selector = JSON.stringify(step.selector)
          const result = await session.evaluate<string>(
            `(() => { ${BROWSER_HELPERS} for (const d of __ihuiDocs) { const el = d.querySelector(${selector}); if (el) { try { el.scrollIntoView({ block: 'center' }); } catch (e) {} el.click(); return 'OK'; } } return 'MISSING'; })()`,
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
              ${BROWSER_HELPERS}
              let el = null;
              for (const d of __ihuiDocs) { el = d.querySelector(${selector}); if (el) break; }
              if (!el) return 'MISSING';
              __ihuiSetValue(el, ${value});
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
          const text = value === null || value === undefined ? '' : String(value).trim()
          if (!text && step.optional) {
            log.push(`${label} 页面没有官方编号，已跳过`)
            break
          }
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
        case 'assertAnyText': {
          const texts = (step.texts ?? [])
            .map((t) => substitutePlaceholders(t, vars))
            .filter(Boolean)
          const ok = await pageHasAnyText(session, texts, step.timeoutMs ?? 12000)
          if (!ok) {
            throw new StepError(`页面没有出现“${texts.join(' / ')}”`, index, step.type)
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
      if (err instanceof StepError) {
        throw new StepError(
          err.message,
          err.stepIndex,
          err.stepType,
          [...log],
          commitStarted || err.committed,
        )
      }
      throw new StepError(
        err instanceof Error ? err.message : '步骤执行失败',
        index,
        step.type,
        [...log],
        commitStarted,
      )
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