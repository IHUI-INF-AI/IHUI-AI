// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方个人网厅只读页面探针(2026-12-20,真实页面校准版)。
 *
 * 在用户已登录的内置浏览器官方页面里自动打开只读查询页并抓取真实缴费表格:
 *   · 吉林人社个人网厅:自动搜索“个人缴费信息查询”→在线办理→自动点“查询”→
 *     读取企业职工基本养老保险三个筛选状态(是否足额到账=是/否),失业/工伤页签不写入
 *     养老或医疗台账;同月正常缴费与基数调整补缴按官方“合计”列合并;
 *   · 吉林医保个人网厅:自动进入“参保缴费信息”→自动翻完全部页,按“险种类型”只取
 *     基本医疗保险与大额医疗费用补助;
 *   · 办件回查:人社进入“用户中心→我的办件”,医保进入“我要查→办件信息查询”。
 *
 * 只点击查询/进入/翻页/页签等只读动作,绝不点击提交、保存、缴费、停保申请等按钮。
 * 自动新开的临时查询标签页读完即关,用户原页面读完恢复。
 */
import { CdpSession, listCdpTargets, type CdpTarget } from './cdp-client.js'
import { startOfficialApiCapture } from './official-api-catalog.js'
import type { OfficialPaymentTableSnapshot } from './official-portal-ledger.js'
import {
  isOfficialChannelUrl,
  OFFICIAL_CHANNEL_LABELS,
  type OfficialChannel,
} from './official-domains.js'
import { ensureOfficialChannelTarget } from './official-session-vault.js'
import { saveOfficialSessionFromTargetSmart } from './hrss-server-client.js'
import { classifyOfficialLogin } from './profile-hints.js'

const HRSS_ORIGIN = 'https://ggfw.jlsi.jl.gov.cn'
const HRSS_PERSONAL_SERVICES_URL = `${HRSS_ORIGIN}/#/personalServices`
const HRSS_USER_CENTER_URL = `${HRSS_ORIGIN}/#/userCenter`
const HRSS_PAYMENT_SERVICE = '个人缴费信息查询'

const OFFICIAL_PAGE_SNAPSHOT_EXPRESSION = `(() => {
  const docs = [];
  const seenDocs = new Set();
  const collect = (doc) => {
    if (!doc || seenDocs.has(doc)) return;
    seenDocs.add(doc);
    docs.push(doc);
    try {
      Array.from(doc.querySelectorAll('iframe')).forEach((frame) => {
        try { collect(frame.contentDocument); } catch (e) {}
      });
    } catch (e) {}
  };
  collect(document);

  const chunks = [];
  for (const doc of docs) {
    try { if (doc.body) chunks.push(doc.body.innerText || ''); } catch (e) {}
  }

  const cellTexts = (tr) => Array.from(tr.querySelectorAll('th,td'))
    .filter((cell) => !cell.classList.contains('gutter') && !cell.classList.contains('col--gutter'))
    .map((cell) => String(cell.innerText || cell.textContent || '').replace(/\\s+/g, ' ').trim());

  const tables = [];
  for (const doc of docs) {
    try {
      let docText = '';
      try { docText = doc.body ? (doc.body.innerText || '') : ''; } catch (e) {}
      const tabs = Array.from(doc.querySelectorAll('.ant-tabs-tab'))
        .map((el) => String(el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim())
        .filter(Boolean);
      const panes = Array.from(doc.querySelectorAll('.ant-tabs-tabpane'));
      let filter = null;
      for (const item of Array.from(doc.querySelectorAll('.ant-form-item'))) {
        if (!/是否足额到账/.test(item.innerText || item.textContent || '')) continue;
        const selected = item.querySelector('.ant-select-selection-selected-value');
        if (selected) filter = String(selected.innerText || selected.textContent || '').trim();
      }
      for (let index = 0; index < panes.length; index += 1) {
        const pane = panes[index];
        const headerTable = pane.querySelector('table.vxe-table--header');
        const bodyTable = pane.querySelector('table.vxe-table--body');
        const footerTable = pane.querySelector('table.vxe-table--footer');
        if (!headerTable || !bodyTable) continue;
        const headerRow = headerTable.querySelector('tr');
        const headers = headerRow ? cellTexts(headerRow, false) : [];
        if (headers.indexOf('费款所属期') < 0) continue;
        const rows = Array.from(bodyTable.querySelectorAll('tbody tr'))
          .map((tr) => cellTexts(tr, false))
          .filter((row) => row.length > 0);
        const footerRow = footerTable ? footerTable.querySelector('tr') : null;
        tables.push({
          source: 'hrss',
          tableLabel: tabs[index] || '',
          headers,
          rows,
          footer: footerRow ? cellTexts(footerRow, false) : [],
          filter,
          url: location.href,
        });
      }

      for (const root of Array.from(doc.querySelectorAll('.el-table'))) {
        const head = root.querySelector('.el-table__header');
        const body = root.querySelector('.el-table__body');
        if (!head || !body) continue;
        const headRow = head.querySelector('thead tr') || head.querySelector('tr');
        if (!headRow) continue;
        const headers = cellTexts(headRow, true);
        const looksPaymentTable =
          headers.indexOf('险种类型') >= 0 ||
          (headers.indexOf('费款所属期') >= 0 && /缴费信息列表/.test(docText));
        if (!looksPaymentTable) continue;
        const rows = Array.from(body.querySelectorAll('tbody tr'))
          .map((tr) => cellTexts(tr, false))
          .filter((row) => row.length > 0);
        tables.push({
          source: 'medical',
          tableLabel: doc.title || '参保缴费信息',
          headers,
          rows,
          footer: [],
          filter: null,
          url: location.href,
        });
      }
    } catch (e) {}
  }

  return {
    url: location.href,
    title: document.title,
    text: chunks.join('\\n').slice(0, 60000),
    tables: tables.slice(0, 24),
  };
})()`

interface PageSnapshot {
  url: string
  title: string
  text: string
  tables: OfficialPaymentTableSnapshot[]
}

interface OfficialQueryPage {
  channel: OfficialChannel
  channelLabel: string
  url: string
  title: string
  text: string
  tables?: OfficialPaymentTableSnapshot[]
  matchedQuery: string | null
}

interface OfficialQueryReaderResult {
  available: boolean
  loggedIn: boolean
  pages: OfficialQueryPage[]
  sources: string[]
  screenshot: { buffer: Buffer; sourceUrl: string } | null
  message: string
}

interface OfficialQueryReaderOptions {
  queries: string[]
  /** 命中指定页面正文时抓取当前结果页截图留痕 */
  captureWhenText?: (text: string, url: string) => boolean
}

let portalQueue: Promise<unknown> = Promise.resolve()

/** 官方网厅页面串行访问:多个只读查询/回查同时触发时依次进行,避免互相抢页面 */
function withOfficialPortalLock<T>(task: () => Promise<T>): Promise<T> {
  const run = portalQueue.then(task, task)
  portalQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

export function isLoggedInOfficialPage(info: {
  url?: string
  title?: string
  text?: string
}): boolean {
  const text = info.text ?? ''
  const url = info.url ?? ''
  // 人社个人网厅:未登录时门户页永远带“用户中心/参保信息查询”等导航字样,
  // 不能靠通用关键词判登录;只认登录后才会出现的“经办人：”或受保护查询页特征。
  if (/ggfw\.jlsi\.jl\.gov\.cn/i.test(url)) {
    if (/personLogin|\/login(?:[/?#]|$)/i.test(url)) return false
    if (/经办人\s*[:：]/.test(text)) return true
    if (
      /cxdyPortalPage/i.test(url) &&
      /个人缴费信息查询/.test(text) &&
      !/扫码登录|统一身份认证|请先登录/.test(text)
    ) {
      return true
    }
    if (/我的办件/.test(text) && /资料补正/.test(text)) return true
    return false
  }
  // 医保个人网厅:只有真正进入 hallPersonal 页面才算登录,大厅入口页要等待点“进入个人网厅”。
  if (/ybj\.jl\.gov\.cn/i.test(url)) {
    if (/personLogin|\/login(?:[/?#]|$)/i.test(url)) return false
    if (/hallPersonal\//i.test(url) && !/统一门户登录|请登录|扫码登录/.test(text)) return true
    return false
  }
  return classifyOfficialLogin(info) === true
}

/**
 * 医保单位网厅登录判断(与个人网厅互不冒充):
 * 已离开登录页/大厅欢迎页(还带“进入单位网厅”按钮的不算),且页面已出现单位业务菜单字样才算登录。
 */
export function isUnitMedicalHallLoggedIn(info: {
  url?: string
  title?: string
  text?: string
}): boolean {
  const url = info.url ?? ''
  const text = info.text ?? ''
  if (!/ybj\.jl\.gov\.cn/i.test(url)) return false
  if (/personLogin|unitLogin|\/login(?:[/?#]|$)/i.test(url)) return false
  if (/hallPersonal\//i.test(url)) return false
  if (/统一门户登录|请登录|扫码登录|进入单位网厅/.test(text)) return false
  return /(单位业务|职工暂停参保|参保人员暂停缴费|减员申报|经办人)/.test(text)
}

async function readPageSnapshot(session: CdpSession): Promise<PageSnapshot> {
  const result = await session.evaluate<Partial<PageSnapshot>>(OFFICIAL_PAGE_SNAPSHOT_EXPRESSION)
  return {
    url: result?.url ?? '',
    title: result?.title ?? '',
    text: result?.text ?? '',
    tables: Array.isArray(result?.tables) ? result.tables : [],
  }
}

async function clickExactVisibleText(session: CdpSession, text: string): Promise<boolean> {
  const result = await session
    .evaluate<string>(
      `(() => {
        const clean = (value) => String(value || '').replace(/\\s+/g, ' ').trim();
        const visible = (el) => {
          try {
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          } catch (e) { return false; }
        };
        const docs = [document];
        try {
          Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
            try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
          });
        } catch (e) {}
        const want = clean(${JSON.stringify(text)});
        let best = null;
        let bestScore = 1e9;
        for (const doc of docs) {
          let nodes = [];
          try { nodes = Array.from(doc.querySelectorAll('a,button,[role=menuitem],[role=tab],li,span,div,p')); } catch (e) {}
          for (const el of nodes) {
            if (!visible(el)) continue;
            const value = clean(el.innerText || el.textContent || '');
            if (value !== want) continue;
            const tag = (el.tagName || '').toLowerCase();
            const role = el.getAttribute('role') || '';
            let score = el.children.length * 20;
            if (tag === 'a' || tag === 'button' || role === 'menuitem' || role === 'tab') score -= 30;
            if (el.children.length === 0) score -= 10;
            if (score < bestScore) { best = el; bestScore = score; }
          }
        }
        if (!best) return 'MISSING';
        const target = best.closest('a,button,[role=menuitem],[role=tab],li') || best;
        try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
        target.click();
        return 'OK';
      })()`,
    )
    .catch(() => 'MISSING')
  return result === 'OK'
}

async function clickContainsVisibleText(
  session: CdpSession,
  keyword: string,
  maxLength = 30,
): Promise<boolean> {
  const result = await session
    .evaluate<string>(
      `(() => {
        const clean = (value) => String(value || '').replace(/\\s+/g, ' ').trim();
        const visible = (el) => {
          try {
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          } catch (e) { return false; }
        };
        const docs = [document];
        try {
          Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
            try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
          });
        } catch (e) {}
        const want = ${JSON.stringify(keyword)};
        let best = null;
        let bestScore = 1e9;
        for (const doc of docs) {
          let nodes = [];
          try { nodes = Array.from(doc.querySelectorAll('a,button,[role=menuitem],[role=tab],li,span,div,p')); } catch (e) {}
          for (const el of nodes) {
            if (!visible(el)) continue;
            const value = clean(el.innerText || el.textContent || '');
            if (!value || value.length > ${Number(maxLength)}) continue;
            if (value.indexOf(want) < 0) continue;
            const tag = (el.tagName || '').toLowerCase();
            const role = el.getAttribute('role') || '';
            let score = value.length + el.children.length * 8;
            if (tag === 'a' || tag === 'button' || role === 'menuitem' || role === 'tab') score -= 15;
            if (score < bestScore) { best = el; bestScore = score; }
          }
        }
        if (!best) return 'MISSING';
        const target = best.closest('a,button,[role=menuitem],[role=tab],li') || best;
        try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
        target.click();
        return 'OK';
      })()`,
    )
    .catch(() => 'MISSING')
  return result === 'OK'
}

async function hasVisibleLink(session: CdpSession, fragment: string): Promise<boolean> {
  return session
    .evaluate<boolean>(
      `(() => {
        const want = ${JSON.stringify(fragment)};
        return Array.from(document.querySelectorAll('a')).some((link) => {
          try {
            const href = String(link.getAttribute('href') || link.href || '');
            if (href.indexOf(want) < 0) return false;
            const style = getComputedStyle(link);
            const rect = link.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
          } catch (e) { return false; }
        });
      })()`,
    )
    .catch(() => false)
}

async function clickLinkByHref(session: CdpSession, fragment: string): Promise<boolean> {
  const result = await session
    .evaluate<string>(
      `(() => {
        const want = ${JSON.stringify(fragment)};
        const links = Array.from(document.querySelectorAll('a')).filter((link) =>
          String(link.getAttribute('href') || link.href || '').indexOf(want) >= 0,
        );
        if (links.length === 0) return 'MISSING';
        const visible = links.find((link) => {
          try {
            const style = getComputedStyle(link);
            const rect = link.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
          } catch (e) { return false; }
        });
        const target = visible || links[0];
        if (!target) return 'MISSING';
        target.click();
        return 'OK';
      })()`,
    )
    .catch(() => 'MISSING')
  return result === 'OK'
}

interface HrssPanePage {
  found: boolean
  tabLabel: string
  headers: string[]
  rows: string[][]
  footer: string[]
  totalText: string
  nextDisabled: boolean
  size: string
  filter: string | null
  url: string
}

async function readHrssPanePage(session: CdpSession, paneIndex: number): Promise<HrssPanePage> {
  const result = await session
    .evaluate<Partial<HrssPanePage>>(
      `(() => {
      const docs = [document];
      try {
        Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
          try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
        });
      } catch (e) {}
      const cellTexts = (tr) => Array.from(tr.querySelectorAll('th,td'))
        .filter((cell) => !cell.classList.contains('gutter') && !cell.classList.contains('col--gutter'))
        .map((cell) => String(cell.innerText || cell.textContent || '').replace(/\\s+/g, ' ').trim());
      for (const doc of docs) {
        const panes = Array.from(doc.querySelectorAll('.ant-tabs-tabpane'));
        const pane = panes[${Number(paneIndex)}];
        if (!pane) continue;
        const tabs = Array.from(doc.querySelectorAll('.ant-tabs-tab'))
          .map((el) => String(el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim())
          .filter(Boolean);
        let filter = null;
        for (const item of Array.from(doc.querySelectorAll('.ant-form-item'))) {
          if (!/是否足额到账/.test(item.innerText || item.textContent || '')) continue;
          const selected = item.querySelector('.ant-select-selection-selected-value');
          if (selected) filter = String(selected.innerText || selected.textContent || '').trim();
        }
        const headerTable = pane.querySelector('table.vxe-table--header');
        const bodyTable = pane.querySelector('table.vxe-table--body');
        const footerTable = pane.querySelector('table.vxe-table--footer');
        const headRow = headerTable ? headerTable.querySelector('tr') : null;
        const footRow = footerTable ? footerTable.querySelector('tr') : null;
        const rows = bodyTable
          ? Array.from(bodyTable.querySelectorAll('tbody tr')).map(cellTexts).filter((row) => row.length > 0)
          : [];
        const totalMatch = String(pane.textContent || '').match(/总数[:：]\\s*\\d+条/);
        const next = pane.querySelector('.ant-pagination-next');
        const nextDisabled =
          !next ||
          next.classList.contains('ant-pagination-disabled') ||
          next.getAttribute('aria-disabled') === 'true';
        const sizeEl = pane.querySelector('.ant-pagination-options .ant-select-selection-selected-value');
        return {
          found: true,
          tabLabel: tabs[${Number(paneIndex)}] || '',
          headers: headRow ? cellTexts(headRow) : [],
          rows,
          footer: footRow ? cellTexts(footRow) : [],
          totalText: totalMatch ? totalMatch[0] : '',
          nextDisabled,
          size: sizeEl ? String(sizeEl.innerText || sizeEl.textContent || '').trim() : '',
          filter,
          url: location.href,
        };
      }
      return { found: false };
    })()`,
    )
    .catch(() => null)
  return {
    found: result?.found === true,
    tabLabel: result?.tabLabel ?? '',
    headers: Array.isArray(result?.headers) ? result.headers : [],
    rows: Array.isArray(result?.rows) ? result.rows : [],
    footer: Array.isArray(result?.footer) ? result.footer : [],
    totalText: result?.totalText ?? '',
    nextDisabled: result?.nextDisabled !== false,
    size: result?.size ?? '',
    filter: result?.filter ?? null,
    url: result?.url ?? '',
  }
}

async function ensureHrssLargePageSize(session: CdpSession): Promise<void> {
  const preferred = ['1000 条/页', '500 条/页', '200 条/页', '100 条/页']
  for (let index = 0; index < 3; index += 1) {
    const pane = await readHrssPanePage(session, index)
    if (!pane.found) break
    if (preferred.some((value) => pane.size === value)) continue
    const opened = await session
      .evaluate<string>(
        `(() => {
          const docs = [document];
          try {
            Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
              try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
            });
          } catch (e) {}
          for (const doc of docs) {
            const pane = doc.querySelectorAll('.ant-tabs-tabpane')[${index}];
            if (!pane) continue;
            const selection = pane.querySelector('.ant-pagination-options .ant-select-selection');
            if (!selection) continue;
            selection.click();
            return 'OK';
          }
          return 'MISSING';
        })()`,
      )
      .catch(() => 'MISSING')
    if (opened !== 'OK') continue
    await wait(260)
    for (const optionText of preferred) {
      const selected = await session
        .evaluate<string>(
          `(() => {
            const docs = [document];
            try {
              Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
                try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
              });
            } catch (e) {}
            const want = ${JSON.stringify(optionText)};
            for (const doc of docs) {
              const options = Array.from(doc.querySelectorAll('.ant-select-dropdown li')).filter((item) => {
                try {
                  const rect = item.getBoundingClientRect();
                  return rect.width > 0 && rect.height > 0;
                } catch (e) { return false; }
              });
              const matched = options.find((item) => String(item.innerText || '').replace(/\\s+/g, ' ').trim() === want);
              if (matched) { matched.click(); return 'OK'; }
            }
            return 'MISSING';
          })()`,
        )
        .catch(() => 'MISSING')
      if (selected === 'OK') {
        await wait(700)
        break
      }
    }
  }
}

async function clickHrssFilterAndQuery(
  session: CdpSession,
  filterLabel: '是' | '否',
): Promise<boolean> {
  const opened = await session
    .evaluate<string>(
      `(() => {
        const docs = [document];
        try {
          Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
            try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
          });
        } catch (e) {}
        for (const doc of docs) {
          for (const item of Array.from(doc.querySelectorAll('.ant-form-item'))) {
            if (!/是否足额到账/.test(item.innerText || item.textContent || '')) continue;
            const selection = item.querySelector('.ant-select-selection');
            if (!selection) continue;
            selection.click();
            return 'OK';
          }
        }
        return 'MISSING';
      })()`,
    )
    .catch(() => 'MISSING')
  if (opened !== 'OK') return false
  await wait(320)
  const selected = await session
    .evaluate<string>(
      `(() => {
        const docs = [document];
        try {
          Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
            try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
          });
        } catch (e) {}
        const want = ${JSON.stringify(filterLabel)};
        for (const doc of docs) {
          const options = Array.from(doc.querySelectorAll('.ant-select-dropdown li')).filter((item) => {
            try {
              const rect = item.getBoundingClientRect();
              return rect.width > 0 && rect.height > 0;
            } catch (e) { return false; }
          });
          const matched = options.find((item) => String(item.innerText || '').replace(/\\s+/g, ' ').trim() === want);
          if (matched) { matched.click(); return 'OK'; }
        }
        return 'MISSING';
      })()`,
    )
    .catch(() => 'MISSING')
  if (selected !== 'OK') return false
  await wait(260)
  const queried = await session
    .evaluate<string>(
      `(() => {
        const docs = [document];
        try {
          Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
            try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
          });
        } catch (e) {}
        for (const doc of docs) {
          const button = Array.from(doc.querySelectorAll('button')).find(
            (item) => String(item.innerText || item.textContent || '').replace(/\\s+/g, '') === '查询',
          );
          if (button) { button.click(); return 'OK'; }
        }
        return 'MISSING';
      })()`,
    )
    .catch(() => 'MISSING')
  return queried === 'OK'
}

async function waitForHrssQueryIdle(session: CdpSession): Promise<void> {
  await wait(900)
  for (let i = 0; i < 16; i += 1) {
    const spinning = await session
      .evaluate<number>(
        `(() => {
          const docs = [document];
          try {
            Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
              try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
            });
          } catch (e) {}
          let count = 0;
          for (const doc of docs) count += doc.querySelectorAll('.ant-spin-spinning').length;
          return count;
        })()`,
      )
      .catch(() => 0)
    if (!spinning) return
    await wait(300)
  }
}

async function collectHrssPaymentTables(
  session: CdpSession,
): Promise<OfficialPaymentTableSnapshot[]> {
  const paneProbe = await readHrssPanePage(session, 0)
  if (!paneProbe.found) return []
  const paneCountResult = await session
    .evaluate<number>(
      `(() => {
        const docs = [document];
        try {
          Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
            try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
          });
        } catch (e) {}
        let max = 0;
        for (const doc of docs) max = Math.max(max, doc.querySelectorAll('.ant-tabs-tabpane').length);
        return max;
      })()`,
    )
    .catch(() => 0)
  const paneCount = Math.max(1, Math.min(6, paneCountResult ?? 1))
  const tables: OfficialPaymentTableSnapshot[] = []
  for (let index = 0; index < paneCount; index += 1) {
    let pageInfo = await readHrssPanePage(session, index)
    if (!pageInfo.found || !pageInfo.headers.includes('费款所属期')) continue
    const allRows: string[][] = []
    const seenRowKeys = new Set<string>()
    const appendRows = (rows: string[][]) => {
      for (const row of rows) {
        const key = row.join('|')
        if (seenRowKeys.has(key)) continue
        seenRowKeys.add(key)
        allRows.push(row)
      }
    }
    appendRows(pageInfo.rows)
    let pages = 1
    while (!pageInfo.nextDisabled && pages < 40) {
      const totalCount = Number((pageInfo.totalText.match(/\d+/) ?? [])[0] ?? 0)
      if (totalCount > 0 && allRows.length >= totalCount) break
      const previousFirst = pageInfo.rows[0]?.join('|') ?? ''
      const clicked = await session
        .evaluate<boolean>(
          `(() => {
            const docs = [document];
            try {
              Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
                try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
              });
            } catch (e) {}
            for (const doc of docs) {
              const pane = doc.querySelectorAll('.ant-tabs-tabpane')[${index}];
              if (!pane) continue;
              const next = pane.querySelector('.ant-pagination-next');
              if (!next || next.classList.contains('ant-pagination-disabled')) return false;
              next.click();
              return true;
            }
            return false;
          })()`,
        )
        .catch(() => false)
      if (!clicked) break
      await wait(650)
      const nextInfo = await readHrssPanePage(session, index)
      if (!nextInfo.found || nextInfo.rows.length === 0) break
      const nextFirst = nextInfo.rows[0]?.join('|') ?? ''
      if (nextFirst === previousFirst) {
        await wait(700)
        const retryInfo = await readHrssPanePage(session, index)
        if ((retryInfo.rows[0]?.join('|') ?? '') === previousFirst) break
        pageInfo = retryInfo
      } else {
        pageInfo = nextInfo
      }
      appendRows(pageInfo.rows)
      pages += 1
    }
    tables.push({
      source: 'hrss',
      tableLabel: pageInfo.tabLabel,
      headers: pageInfo.headers,
      rows: allRows,
      footer: pageInfo.footer,
      filter: pageInfo.filter,
      url: pageInfo.url,
    })
  }
  return tables
}

async function readAllHrssPaymentFilter(
  session: CdpSession,
  filterLabel: '是' | '否',
): Promise<OfficialPaymentTableSnapshot[]> {
  const clicked = await clickHrssFilterAndQuery(session, filterLabel)
  if (!clicked) return []
  await waitForHrssQueryIdle(session)
  await ensureHrssLargePageSize(session)
  return collectHrssPaymentTables(session)
}

async function openHrssPersonalServices(session: CdpSession): Promise<boolean> {
  const hasSearch = async () =>
    session
      .evaluate<boolean>(
        `(() => Boolean(Array.from(document.querySelectorAll('input')).find((input) => {
          const rect = input.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && /搜索/.test(input.placeholder || '');
        })))()`,
      )
      .catch(() => false)
  if (await hasSearch()) return true
  await clickExactVisibleText(session, '个人服务')
  await wait(1100)
  if (await hasSearch()) return true
  await session.send('Page.navigate', { url: HRSS_PERSONAL_SERVICES_URL }).catch(() => undefined)
  await wait(1400)
  return hasSearch()
}

async function searchHrssPaymentService(session: CdpSession): Promise<boolean> {
  const submitted = await session
    .evaluate<string>(
      `(() => {
        const visible = (el) => {
          try {
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          } catch (e) { return false; }
        };
        const inputs = Array.from(document.querySelectorAll('input')).filter(
          (input) => visible(input) && /搜索/.test(input.placeholder || ''),
        );
        const input = inputs[inputs.length - 1];
        if (!input) return 'MISSING';
        input.focus();
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        if (setter) setter.call(input, ${JSON.stringify(HRSS_PAYMENT_SERVICE)});
        else input.value = ${JSON.stringify(HRSS_PAYMENT_SERVICE)};
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        const keyEvent = (type) => new KeyboardEvent(type, {
          key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true,
        });
        input.dispatchEvent(keyEvent('keydown'));
        input.dispatchEvent(keyEvent('keyup'));
        return 'OK';
      })()`,
    )
    .catch(() => 'MISSING')
  if (submitted !== 'OK') return false
  for (let i = 0; i < 12; i += 1) {
    await wait(350)
    const ready = await session
      .evaluate<boolean>(
        `(() => {
          const clean = (value) => String(value || '').replace(/\\s+/g, ' ').trim();
          const visible = (el) => {
            try {
              const rect = el.getBoundingClientRect();
              const style = getComputedStyle(el);
              return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
            } catch (e) { return false; }
          };
          const titles = Array.from(document.querySelectorAll('*')).filter(
            (el) => el.children.length === 0 && clean(el.textContent) === ${JSON.stringify(HRSS_PAYMENT_SERVICE)} && visible(el),
          );
          return titles.some((title) => {
            let card = title.parentElement;
            for (let depth = 0; depth < 6 && card; depth += 1) {
              if (/在线办理/.test(card.innerText || card.textContent || '')) return true;
              card = card.parentElement;
            }
            return false;
          });
        })()`,
      )
      .catch(() => false)
    if (ready) return true
  }
  return false
}

async function clickHrssPaymentOnline(session: CdpSession): Promise<boolean> {
  const result = await session
    .evaluate<string>(
      `(() => {
        const clean = (value) => String(value || '').replace(/\\s+/g, ' ').trim();
        const visible = (el) => {
          try {
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          } catch (e) { return false; }
        };
        const titles = Array.from(document.querySelectorAll('*')).filter(
          (el) => el.children.length === 0 && clean(el.textContent) === ${JSON.stringify(HRSS_PAYMENT_SERVICE)} && visible(el),
        );
        for (const title of titles) {
          let card = title.parentElement;
          for (let depth = 0; depth < 6 && card; depth += 1) {
            if (!/在线办理/.test(card.innerText || card.textContent || '')) {
              card = card.parentElement;
              continue;
            }
            const action = Array.from(card.querySelectorAll('*')).find(
              (el) => el.children.length === 0 && clean(el.textContent) === '在线办理' && visible(el),
            );
            if (!action) continue;
            const clickable = action.closest('button,a') || action;
            clickable.click();
            return 'OK';
          }
        }
        return 'MISSING';
      })()`,
    )
    .catch(() => 'MISSING')
  return result === 'OK'
}

async function findNewHrssQueryTarget(knownIds: Set<string>): Promise<CdpTarget | null> {
  for (let i = 0; i < 18; i += 1) {
    await wait(320)
    const targets = await listCdpTargets().catch(() => [])
    const fresh = targets.find(
      (target) =>
        target.type === 'page' &&
        !knownIds.has(target.id) &&
        isOfficialChannelUrl('hrss', target.url) &&
        /cxdyPortalPage|ggfw\.jlsi/i.test(target.url),
    )
    if (fresh) return fresh
  }
  return null
}

async function readHrssPaymentsFromQuerySession(
  session: CdpSession,
  pushPage: (session: CdpSession, info: PageSnapshot, matchedQuery: string | null) => Promise<void>,
): Promise<boolean> {
  const initial = await readPageSnapshot(session)
  if (!isLoggedInOfficialPage({ url: initial.url, title: initial.title, text: initial.text })) {
    return false
  }
  const capture = await startOfficialApiCapture(session, 'hrss').catch(() => null)
  try {
    const paidTables = await readAllHrssPaymentFilter(session, '是')
    if (paidTables.length === 0) return false
    const arrearsTables = await readAllHrssPaymentFilter(session, '否')
    const finalInfo = await readPageSnapshot(session)
    await pushPage(
      session,
      { ...finalInfo, tables: [...paidTables, ...arrearsTables] },
      HRSS_PAYMENT_SERVICE,
    )
    // 用户原本就开着的查询页读完后恢复“是”视图,临时新开的标签页马上关闭无需恢复
    await clickHrssFilterAndQuery(session, '是').catch(() => false)
    return true
  } finally {
    await capture?.stop().catch(() => undefined)
  }
}

async function collectHrssJobPage(
  target: CdpTarget,
  pushPage: (
    session: CdpSession,
    info: PageSnapshot,
    matchedQuery: string | null,
    channel: OfficialChannel,
  ) => Promise<void>,
  markLoggedIn: (channel: OfficialChannel) => void,
): Promise<void> {
  let session: CdpSession | null = null
  let capture: Awaited<ReturnType<typeof startOfficialApiCapture>> | null = null
  try {
    session = await CdpSession.open(target)
    const original = await readPageSnapshot(session)
    if (
      !isLoggedInOfficialPage({
        url: original.url || target.url,
        title: original.title,
        text: original.text,
      })
    ) {
      return
    }
    markLoggedIn('hrss')
    capture = await startOfficialApiCapture(session, 'hrss').catch(() => null)
    const originalUrl = original.url || target.url
    let current = original
    if (!/我的办件记录/.test(current.text)) {
      await clickExactVisibleText(session, '用户中心')
      await wait(1100)
      current = await readPageSnapshot(session)
      if (!/我的办件记录/.test(current.text)) {
        await session.send('Page.navigate', { url: HRSS_USER_CENTER_URL }).catch(() => undefined)
        await wait(1400)
        current = await readPageSnapshot(session)
      }
      if (!/我的办件记录/.test(current.text)) {
        await clickExactVisibleText(session, '我的办件')
        await wait(900)
        current = await readPageSnapshot(session)
      }
    }
    const queried = await clickExactVisibleText(session, '查询')
    if (queried) await wait(800)
    const finalInfo = await readPageSnapshot(session)
    await pushPage(session, finalInfo, '我的办件', 'hrss')
    if (originalUrl && finalInfo.url && finalInfo.url !== originalUrl) {
      await session.send('Page.navigate', { url: originalUrl }).catch(() => undefined)
      await wait(500)
    }
  } catch {
    // 单个渠道读取失败不影响其他渠道
  } finally {
    await capture?.stop().catch(() => undefined)
    session?.close()
  }
}

interface MedicalTablePage {
  found: boolean
  headers: string[]
  rows: string[][]
  total: number
  pageText: string
  firstKey: string
  url: string
}

async function readMedicalTablePage(session: CdpSession): Promise<MedicalTablePage> {
  const result = await session
    .evaluate<Partial<MedicalTablePage>>(
      `(() => {
        const clean = (value) => String(value || '').replace(/\\s+/g, ' ').trim();
        const cellTexts = (tr) => Array.from(tr.querySelectorAll('th,td'))
          .filter((cell) => !cell.classList.contains('gutter'))
          .map((cell) => clean(cell.innerText || cell.textContent || ''));
        for (const root of Array.from(document.querySelectorAll('.el-table'))) {
          const head = root.querySelector('.el-table__header');
          const body = root.querySelector('.el-table__body');
          if (!head || !body) continue;
          const headRow = head.querySelector('thead tr') || head.querySelector('tr');
          if (!headRow) continue;
          const headers = cellTexts(headRow);
          if (headers.indexOf('险种类型') < 0) continue;
          const rows = Array.from(body.querySelectorAll('tbody tr'))
            .map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => clean(td.innerText || td.textContent || '')))
            .filter((row) => row.length > 0);
          const pagination = document.querySelector('.el-pagination');
          const pageText = pagination ? clean(pagination.innerText || pagination.textContent || '') : '';
          const matched = pageText.match(/总共\\s*(\\d+)\\s*条/);
          return {
            found: true,
            headers,
            rows,
            total: matched ? Number(matched[1]) : rows.length,
            pageText,
            firstKey: rows[0] ? rows[0].join('|') : '',
            url: location.href,
          };
        }
        return { found: false };
      })()`,
    )
    .catch(() => null)
  return {
    found: result?.found === true,
    headers: Array.isArray(result?.headers) ? result.headers : [],
    rows: Array.isArray(result?.rows) ? result.rows : [],
    total: typeof result?.total === 'number' ? result.total : 0,
    pageText: result?.pageText ?? '',
    firstKey: result?.firstKey ?? '',
    url: result?.url ?? '',
  }
}

async function collectMedicalPaymentTable(
  session: CdpSession,
): Promise<OfficialPaymentTableSnapshot | null> {
  const first = await readMedicalTablePage(session)
  if (!first.found) return null
  if (first.rows.length === 0 && first.total === 0) {
    return {
      source: 'medical',
      tableLabel: '参保缴费信息',
      headers: first.headers,
      rows: [],
      footer: [],
      filter: null,
      url: first.url,
    }
  }
  const allRows: string[][] = []
  const seenRows = new Set<string>()
  const appendRows = (rows: string[][]) => {
    for (const row of rows) {
      const key = row.join('|')
      if (seenRows.has(key)) continue
      seenRows.add(key)
      allRows.push(row)
    }
  }
  let current = first
  appendRows(current.rows)
  let pages = 1
  while (allRows.length < current.total && pages < 60) {
    const previousKey = current.firstKey
    const previousText = current.pageText
    const clicked = await session
      .evaluate<boolean>(
        `(() => {
          const button = document.querySelector('.el-pagination .btn-next');
          if (!button || button.disabled || button.classList.contains('is-disabled')) return false;
          button.click();
          return true;
        })()`,
      )
      .catch(() => false)
    if (!clicked) break
    let next: MedicalTablePage | null = null
    let changed = false
    for (let i = 0; i < 15; i += 1) {
      await wait(220)
      next = await readMedicalTablePage(session)
      if (!next.found || next.rows.length === 0) continue
      // 分页条文本先变、表格数据后刷新:必须页码与首行同时变化,避免重复读上一页
      if (next.firstKey !== previousKey && next.pageText !== previousText) {
        changed = true
        break
      }
    }
    if (!changed || !next) break
    current = next
    appendRows(current.rows)
    pages += 1
  }
  return {
    source: 'medical',
    tableLabel: '参保缴费信息',
    headers: first.headers,
    rows: allRows,
    footer: [],
    filter: null,
    url: current.url,
  }
}

/**
 * 医保扫码登录后会先停在 hallEnter/#/Index 欢迎页,必须点一次“进入个人网厅”才会换发
 * hallPersonal 业务会话并写入新 Cookie;保活服务在探活前也复用这一入口,避免把欢迎页
 * 误当未登录、又拿旧 Cookie 去刷新。
 */
export async function enterMedicalPersonalHallIfNeeded(session: CdpSession): Promise<PageSnapshot> {
  let snapshot = await readPageSnapshot(session)
  if (/进入个人网厅/.test(snapshot.text) && !/hallPersonal\//i.test(snapshot.url)) {
    await clickExactVisibleText(session, '进入个人网厅')
    await wait(1500)
    snapshot = await readPageSnapshot(session)
  }
  return snapshot
}

async function openMedicalInsuranceList(session: CdpSession): Promise<void> {
  let snapshot = await enterMedicalPersonalHallIfNeeded(session)
  if (!/InsuranceHisList/i.test(snapshot.url)) {
    if (!(await hasVisibleLink(session, 'InsuranceHisList'))) {
      await clickContainsVisibleText(session, '我要查', 20)
      await wait(450)
    }
    let opened = await clickLinkByHref(session, 'InsuranceHisList')
    if (!opened) {
      await clickContainsVisibleText(session, '我要查', 20)
      await wait(450)
      opened = await clickLinkByHref(session, 'InsuranceHisList')
    }
    if (!opened) await clickExactVisibleText(session, '参保缴费信息')
    for (let i = 0; i < 10; i += 1) {
      await wait(320)
      snapshot = await readPageSnapshot(session)
      if (/InsuranceHisList/i.test(snapshot.url)) break
    }
  }
  // 清空可能的日期/险种筛选,查询全部历史缴费
  if (await clickExactVisibleText(session, '重置')) await wait(450)
  await clickExactVisibleText(session, '查询')
  await wait(1000)
}

async function collectMedicalPaymentPage(
  target: CdpTarget,
  pushPage: (
    session: CdpSession,
    info: PageSnapshot,
    matchedQuery: string | null,
    channel: OfficialChannel,
  ) => Promise<void>,
  markLoggedIn: (channel: OfficialChannel) => void,
): Promise<void> {
  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(target)
    let initial = await readPageSnapshot(session)
    if (
      !isLoggedInOfficialPage({
        url: initial.url || target.url,
        title: initial.title,
        text: initial.text,
      }) &&
      /进入个人网厅/.test(initial.text)
    ) {
      await clickExactVisibleText(session, '进入个人网厅')
      await wait(1500)
      initial = await readPageSnapshot(session)
    }
    if (
      !isLoggedInOfficialPage({
        url: initial.url || target.url,
        title: initial.title,
        text: initial.text,
      })
    ) {
      return
    }
    markLoggedIn('medical')
    const originalUrl = initial.url || target.url
    const capture = await startOfficialApiCapture(session, 'medical').catch(() => null)
    try {
      await openMedicalInsuranceList(session)
      const table = await collectMedicalPaymentTable(session)
      const info = await readPageSnapshot(session)
      await pushPage(session, { ...info, tables: table ? [table] : [] }, '参保缴费信息', 'medical')
      if (originalUrl && info.url && info.url !== originalUrl) {
        await session.send('Page.navigate', { url: originalUrl }).catch(() => undefined)
        await wait(500)
      }
    } finally {
      await capture?.stop().catch(() => undefined)
    }
  } catch {
    // 单个渠道读取失败不影响其他渠道
  } finally {
    session?.close()
  }
}

async function collectMedicalJobPage(
  target: CdpTarget,
  pushPage: (
    session: CdpSession,
    info: PageSnapshot,
    matchedQuery: string | null,
    channel: OfficialChannel,
  ) => Promise<void>,
  markLoggedIn: (channel: OfficialChannel) => void,
): Promise<void> {
  let session: CdpSession | null = null
  let capture: Awaited<ReturnType<typeof startOfficialApiCapture>> | null = null
  try {
    session = await CdpSession.open(target)
    let initial = await readPageSnapshot(session)
    if (
      !isLoggedInOfficialPage({
        url: initial.url || target.url,
        title: initial.title,
        text: initial.text,
      }) &&
      /进入个人网厅/.test(initial.text)
    ) {
      await clickExactVisibleText(session, '进入个人网厅')
      await wait(1500)
      initial = await readPageSnapshot(session)
    }
    if (
      !isLoggedInOfficialPage({
        url: initial.url || target.url,
        title: initial.title,
        text: initial.text,
      })
    ) {
      return
    }
    markLoggedIn('medical')
    capture = await startOfficialApiCapture(session, 'medical').catch(() => null)
    const originalUrl = initial.url || target.url
    const initialNow = await readPageSnapshot(session)
    if (!/QueryServData/i.test(initialNow.url)) {
      if (!(await hasVisibleLink(session, 'QueryServData'))) {
        await clickContainsVisibleText(session, '我要查', 20)
        await wait(450)
      }
      let opened = await clickLinkByHref(session, 'QueryServData')
      if (!opened) {
        await clickContainsVisibleText(session, '我要查', 20)
        await wait(450)
        opened = await clickLinkByHref(session, 'QueryServData')
      }
      if (!opened) await clickExactVisibleText(session, '办件信息查询')
      await wait(1400)
    }
    await clickExactVisibleText(session, '查询')
    await wait(900)
    const info = await readPageSnapshot(session)
    await pushPage(session, info, '办件信息查询', 'medical')
    if (originalUrl && info.url && info.url !== originalUrl) {
      await session.send('Page.navigate', { url: originalUrl }).catch(() => undefined)
      await wait(500)
    }
  } catch {
    // 单个渠道读取失败不影响其他渠道
  } finally {
    await capture?.stop().catch(() => undefined)
    session?.close()
  }
}

/** 关闭临时查询标签:优先走页面 window.close(智汇内置浏览器会同步收掉标签栏),失败再调调试口关页。 */
async function closeTemporaryTab(session: CdpSession | null, targetId: string): Promise<void> {
  try {
    if (session) await session.evaluate('window.close()')
  } catch {
    // 页面已关闭或不支持时继续兜底
  }
  session?.close()
  await wait(350)
  const stillOpen = (await listCdpTargets().catch(() => [])).some(
    (target) => target.id === targetId,
  )
  if (!stillOpen) return
  try {
    await fetch(`http://127.0.0.1:${process.env.IHUI_CDP_PORT ?? 9333}/json/close/${targetId}`, {
      signal: AbortSignal.timeout(2000),
    })
  } catch {
    // 临时标签页关闭失败不影响读取结果
  }
}

/**
 * WebView2 在官网请求定位等权限时会弹出 `edge://permission-request-dialog/`。
 * 自动点“阻止”关闭,避免弹窗挡住页面和后续人工操作。
 */
async function dismissPermissionPrompts(): Promise<void> {
  const targets = await listCdpTargets().catch(() => [])
  for (const target of targets) {
    if (!/^(edge|chrome):\/\/permission-request-dialog/i.test(target.url)) continue
    let session: CdpSession | null = null
    try {
      session = await CdpSession.open(target)
      await session.evaluate(
        `(() => {
          const buttons = Array.from(document.querySelectorAll('button'));
          const block = buttons.find((b) => /阻止|Block|Deny/i.test(String(b.innerText || b.textContent || '')));
          if (block) { block.click(); return true; }
          const close = buttons.find((b) => /关闭|Close/i.test(String(b.innerText || b.textContent || '')));
          if (close) { close.click(); return true; }
          return false;
        })()`,
      )
    } catch {
      // 权限提示已自动关闭时忽略
    } finally {
      session?.close()
    }
  }
}

function isPaymentQueries(queries: string[]): boolean {
  return queries.some((query) => /缴费|欠费/.test(query))
}

function pickMedicalTarget(targets: CdpTarget[]): CdpTarget | undefined {
  return [...targets].sort((a, b) => {
    const score = (target: CdpTarget) => {
      if (/InsuranceHisList/i.test(target.url)) return 5
      if (/hallPersonal/i.test(target.url)) return 4
      if (/hallEnter/i.test(target.url)) return 3
      return 1
    }
    return score(b) - score(a)
  })[0]
}

/**
 * 在已登录的人社/医保个人网厅中自动打开只读查询页并读取真实表格与正文。
 * 自动新开的临时标签页读完即关,用户原页面读完恢复。
 */
export async function readOfficialQueryPages(
  options: OfficialQueryReaderOptions,
): Promise<OfficialQueryReaderResult> {
  return withOfficialPortalLock(async () => {
    await dismissPermissionPrompts()
    const paymentMode = isPaymentQueries(options.queries)
    const pages: OfficialQueryPage[] = []
    const sources: string[] = []
    let available = false
    let loggedIn = false
    let screenshot: { buffer: Buffer; sourceUrl: string } | null = null
    const seenKeys = new Set<string>()

    const markLoggedIn = (channel: OfficialChannel) => {
      loggedIn = true
      const label = OFFICIAL_CHANNEL_LABELS[channel]
      if (!sources.includes(label)) sources.push(label)
    }

    const pushPage = async (
      session: CdpSession,
      channel: OfficialChannel,
      info: PageSnapshot,
      matchedQuery: string | null,
    ) => {
      const url = info.url || ''
      const title = info.title || ''
      const text = info.text || ''
      const tables = info.tables ?? []
      if (text.trim().length < 20 && tables.length === 0) return
      await saveOfficialSessionFromTargetSmart(channel, session, { url, title, text }).catch(
        () => undefined,
      )
      if (options.captureWhenText && !screenshot && options.captureWhenText(text, url)) {
        try {
          const buffer = await session.captureScreenshot()
          if (!screenshot && buffer.length > 0) screenshot = { buffer, sourceUrl: url }
        } catch {
          // 截图失败不影响正文识别
        }
      }
      const pageKey = `${channel}:${url}:${text.slice(0, 120)}:${tables.reduce((sum, table) => sum + table.rows.length, 0)}`
      if (seenKeys.has(pageKey)) return
      seenKeys.add(pageKey)
      pages.push({
        channel,
        channelLabel: OFFICIAL_CHANNEL_LABELS[channel],
        url,
        title,
        text,
        tables: tables.length ? tables : undefined,
        matchedQuery,
      })
    }

    const pushForChannel =
      (channel: OfficialChannel) =>
      async (session: CdpSession, info: PageSnapshot, matchedQuery: string | null) => {
        await pushPage(session, channel, info, matchedQuery)
      }

    // ── 人社个人网厅 ─────────────────────────────────────────────
    let hrssTargets = (await listCdpTargets().catch(() => [])).filter(
      (target) => target.type === 'page' && isOfficialChannelUrl('hrss', target.url),
    )
    if (hrssTargets.length === 0) {
      const ensured = await ensureOfficialChannelTarget('hrss').catch(() => null)
      if (ensured) hrssTargets = [ensured]
    }
    if (hrssTargets.length > 0) available = true
    if (paymentMode) {
      // 1) 已有“个人缴费信息查询”结果页:直接读取(不新开标签)
      const existingQueryTargets = hrssTargets.filter((target) =>
        /cxdyPortalPage/i.test(target.url),
      )
      let handled = false
      for (const queryTarget of existingQueryTargets.slice(0, 2)) {
        let querySession: CdpSession | null = null
        try {
          querySession = await CdpSession.open(queryTarget)
          const info = await readPageSnapshot(querySession)
          if (!isLoggedInOfficialPage({ url: info.url, title: info.title, text: info.text }))
            continue
          if (
            !/个人缴费信息查询/.test(info.text) &&
            !info.tables.some((table) => table.source === 'hrss')
          )
            continue
          markLoggedIn('hrss')
          handled = await readHrssPaymentsFromQuerySession(querySession, pushForChannel('hrss'))
          if (handled) break
        } catch {
          // 换下一个入口
        } finally {
          querySession?.close()
        }
      }
      if (!handled) {
        const baseTarget =
          hrssTargets.find((target) => !/cxdyPortalPage/i.test(target.url)) ?? hrssTargets[0]
        if (baseTarget) {
          let baseSession: CdpSession | null = null
          try {
            baseSession = await CdpSession.open(baseTarget)
            const original = await readPageSnapshot(baseSession)
            if (
              isLoggedInOfficialPage({
                url: original.url || baseTarget.url,
                title: original.title,
                text: original.text,
              })
            ) {
              markLoggedIn('hrss')
              const originalUrl = original.url || baseTarget.url
              if (/cxdyPortalPage/i.test(originalUrl) && /个人缴费信息查询/.test(original.text)) {
                handled = await readHrssPaymentsFromQuerySession(
                  baseSession,
                  pushForChannel('hrss'),
                )
              } else if (await openHrssPersonalServices(baseSession)) {
                if (await searchHrssPaymentService(baseSession)) {
                  const knownIds = new Set(
                    (await listCdpTargets().catch(() => [])).map((target) => target.id),
                  )
                  if (await clickHrssPaymentOnline(baseSession)) {
                    const freshTarget = await findNewHrssQueryTarget(knownIds)
                    if (freshTarget) {
                      let querySession: CdpSession | null = null
                      try {
                        querySession = await CdpSession.open(freshTarget)
                        const queryInfo = await readPageSnapshot(querySession)
                        if (
                          isLoggedInOfficialPage({
                            url: queryInfo.url,
                            title: queryInfo.title,
                            text: queryInfo.text,
                          })
                        ) {
                          handled = await readHrssPaymentsFromQuerySession(
                            querySession,
                            pushForChannel('hrss'),
                          )
                        }
                      } finally {
                        await closeTemporaryTab(querySession, freshTarget.id)
                      }
                    } else {
                      const sameInfo = await readPageSnapshot(baseSession)
                      if (
                        /cxdyPortalPage/i.test(sameInfo.url) &&
                        /个人缴费信息查询/.test(sameInfo.text)
                      ) {
                        handled = await readHrssPaymentsFromQuerySession(
                          baseSession,
                          pushForChannel('hrss'),
                        )
                      }
                    }
                  }
                }
              }
              if (originalUrl) {
                await baseSession.send('Page.navigate', { url: originalUrl }).catch(() => undefined)
                await wait(500)
              }
            }
          } catch {
            // 忽略单个入口失败
          } finally {
            baseSession?.close()
          }
        }
      }
    } else if (hrssTargets.length > 0) {
      const baseTarget =
        hrssTargets.find((target) => !/cxdyPortalPage/i.test(target.url)) ?? hrssTargets[0]
      if (baseTarget) {
        await collectHrssJobPage(
          baseTarget,
          async (session, info, matched, channel) => pushPage(session, channel, info, matched),
          markLoggedIn,
        )
      }
    }

    // ── 医保个人网厅 ─────────────────────────────────────────────
    let medicalTargets = (await listCdpTargets().catch(() => [])).filter(
      (target) => target.type === 'page' && isOfficialChannelUrl('medical', target.url),
    )
    if (medicalTargets.length === 0) {
      const ensured = await ensureOfficialChannelTarget('medical').catch(() => null)
      if (ensured) medicalTargets = [ensured]
    }
    if (medicalTargets.length > 0) available = true
    const medicalTarget = pickMedicalTarget(medicalTargets)
    if (medicalTarget) {
      if (paymentMode) {
        await collectMedicalPaymentPage(
          medicalTarget,
          async (session, info, matched, channel) => pushPage(session, channel, info, matched),
          markLoggedIn,
        )
      } else {
        await collectMedicalJobPage(
          medicalTarget,
          async (session, info, matched, channel) => pushPage(session, channel, info, matched),
          markLoggedIn,
        )
      }
    }

    const message = !available
      ? '内置浏览器里还没有打开人社或医保官方个人网厅，请先在右侧工作区打开网厅并完成登录'
      : !loggedIn
        ? '已打开官方网厅页面，但尚未检测到已登录的个人网厅，请先完成扫码登录'
        : pages.length === 0
          ? '已检测到官方网厅登录，但暂未读取到可展示的查询表，请稍后重试'
          : pages.some((page) => page.matchedQuery)
            ? `已读取${sources.join('、')}官方查询页面`
            : `已读取${sources.join('、')}当前页面；如需更完整数据，请先在官方网厅打开对应查询页`
    await dismissPermissionPrompts()
    return { available, loggedIn, pages, sources, screenshot, message }
  })
}

export const PAYMENT_QUERY_MENUS = [
  '个人缴费信息查询',
  '参保缴费信息',
  '缴费记录',
  '缴费明细',
  '参保缴费查询',
  '缴费查询',
  '应缴实缴',
  '欠费查询',
  '欠费记录',
  '历史缴费',
]

export const JOB_RESULT_QUERY_MENUS = [
  '办件信息查询',
  '我的办件',
  '办件查询',
  '办理进度',
  '业务进度',
  '审核结果',
  '办件结果',
  '在办事项',
  '已办事项',
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠