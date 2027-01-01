// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用规划器：把一句自然语言需求落成可渲染、可存数据、可发布的 AppSpec。
// 这里是确定性规划层（不依赖外部模型）；AI 侧可把模型产出的结构化意图喂给同一契约。

import { staticHtmlButtonsStyleTag } from '@ihui/shared/design/static-html-buttons'
import {
  genAppSpecSchema,
  type GenAppBlock,
  type GenAppCollection,
  type GenAppField,
  type GenAppPage,
  type GenAppSpec,
} from '@ihui/shared/gen-app'

interface GenAppPlanResult {
  prompt: string
  summary: string
  pages: Array<{ id: string; path: string; title: string; kind: string; blocks: string[] }>
  collections: Array<{
    key: string
    name: string
    fields: Array<{ key: string; name: string; type: string; required: boolean }>
  }>
  permissions: GenAppSpec['permissions']
  spec: GenAppSpec
  permissionManifest: Record<string, unknown>
}

const FIELD_LABELS: Record<
  string,
  { name: string; type: GenAppField['type']; required?: boolean }
> = {
  姓名: { name: '姓名', type: 'text', required: true },
  名字: { name: '姓名', type: 'text', required: true },
  手机: { name: '手机号', type: 'phone', required: true },
  手机号: { name: '手机号', type: 'phone', required: true },
  电话: { name: '手机号', type: 'phone', required: true },
  邮箱: { name: '邮箱', type: 'email' },
  日期: { name: '日期', type: 'date' },
  时间: { name: '时间', type: 'datetime' },
  课程: { name: '课程', type: 'text' },
  班级: { name: '班级', type: 'text' },
  学校: { name: '学校', type: 'text' },
  年龄: { name: '年龄', type: 'integer' },
  人数: { name: '人数', type: 'integer' },
  地址: { name: '地址', type: 'text' },
  备注: { name: '备注', type: 'long_text' },
  说明: { name: '说明', type: 'long_text' },
  图片: { name: '图片', type: 'image' },
  文件: { name: '文件', type: 'file' },
}

function cleanPrompt(prompt: string): string {
  return prompt.replace(/\s+/g, ' ').trim()
}

function inferName(prompt: string): string {
  const quoted = prompt.match(
    /(?:叫|名为|名字叫|名称是|标题是)[「“"']?([^，。,.!?！？」”"']{2,32})/,
  )
  if (quoted?.[1]) return quoted[1].trim()
  let cleaned = prompt
    .replace(
      /^(帮我|请|给我|我想|我要|想要)?\s*(做|创建|生成|搭建|建|弄)\s*(一个|个|一款|套)?/u,
      '',
    )
    .replace(/^(一个|个|一款|套)/u, '')
    .replace(/[，,。；;！!].*$/u, '')
    .replace(/(应用|项目|网页|页面|网站|小程序|工具|系统|平台)$/u, '')
    .trim()
  if (!cleaned) cleaned = '我的应用'
  return cleaned.slice(0, 24)
}

function block(
  id: string,
  type: GenAppBlock['type'],
  props: Record<string, unknown>,
  extra: Partial<GenAppBlock> = {},
): GenAppBlock {
  return { id, type, props, hidden: false, ...extra }
}

function parseFieldList(prompt: string): GenAppField[] {
  const explicit = prompt.match(/(?:字段|填写|收集|需要)[：:]\s*([^。；;]+)/)
  if (!explicit?.[1]) return []
  const keys = explicit[1]
    .split(/[、,，/]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12)
  return keys.map((label, index) => {
    const known = FIELD_LABELS[label]
    return {
      key: `field_${index + 1}`,
      name: known?.name ?? label,
      type: known?.type ?? 'text',
      required: known?.required ?? false,
      ...(known?.type === 'phone' ? { validation: { pattern: '^1[3-9]\\d{9}$' } } : {}),
    }
  })
}

function buildCollection(prompt: string, name: string): GenAppCollection {
  const explicit = parseFieldList(prompt)
  const fields: GenAppField[] = []
  const add = (key: string, fieldName: string, type: GenAppField['type'], required = false) => {
    if (fields.some((entry) => entry.key === key)) return
    fields.push({
      key,
      name: fieldName,
      type,
      required,
      ...(type === 'phone' ? { validation: { pattern: '^1[3-9]\\d{9}$' } } : {}),
    })
  }

  // 先抓用户点名的主体与联系字段，避免“孩子姓名”被泛化成“姓名”、
  // “家长手机号”被并成一条没有归属的“手机号”。
  const childSubject = /孩子|学生|儿童|宝宝|小朋友/.test(prompt)
  add(childSubject ? 'childName' : 'name', childSubject ? '孩子姓名' : '姓名', 'text', true)
  if (
    /家长手机|联系电话|手机号|手机|电话|联系/.test(prompt) ||
    /报名|登记|预约|签到|申请/.test(prompt)
  ) {
    add('phone', /家长手机/.test(prompt) ? '家长手机号' : '手机号', 'phone', true)
  }
  if (/年龄/.test(prompt)) add('age', '年龄', 'integer')
  if (/午餐|用餐|餐食/.test(prompt)) add('lunch', '是否参加午餐', 'boolean')
  if (/课程/.test(prompt)) add('course', '课程', 'text')
  if (/班级/.test(prompt)) add('className', '班级', 'text')
  if (/学校|幼儿园/.test(prompt)) add('school', '学校', 'text')
  if (/日期|时间/.test(prompt)) add('date', '日期', 'date')
  if (/人数/.test(prompt)) add('people', '人数', 'integer')
  if (/地址|地点/.test(prompt)) add('address', '地址', 'text')
  if (/备注|说明/.test(prompt)) add('note', '备注', 'long_text')

  for (const field of explicit) {
    if (fields.some((entry) => entry.name === field.name)) continue
    fields.push(field)
  }

  return {
    key: 'signups',
    name: name || '报名记录',
    description: '访客提交后进入审核；审核通过后锁定。',
    fields,
    indexes: ['status'],
    permissions: {
      visitorSubmit: true,
      visitorEditOwn: true,
      visitorViewOthers: false,
      dataManagerViewAll: true,
      requireReview: true,
    },
  }
}

function dataPages(specName: string, collection: GenAppCollection, prompt: string): GenAppPage[] {
  const isRegister = /报名|登记/.test(prompt)
  const isSurvey = /问卷|调查|收集/.test(prompt)
  const isBooking = /预约/.test(prompt)
  const action = isSurvey
    ? '填写问卷'
    : isBooking
      ? '立即预约'
      : isRegister
        ? '立即报名'
        : '立即填写'
  const formTitle = isSurvey
    ? '填写问卷'
    : isBooking
      ? '在线预约'
      : isRegister
        ? '在线报名'
        : collection.name
  const successTitle = isSurvey
    ? '提交成功'
    : isBooking
      ? '预约成功'
      : isRegister
        ? '报名成功'
        : '提交成功'
  const recordsTitle = isSurvey
    ? '问卷记录'
    : isBooking
      ? '预约记录'
      : isRegister
        ? '报名记录'
        : collection.name

  return [
    {
      id: 'home',
      path: '',
      title: isRegister ? '活动介绍' : '首页',
      kind: 'home',
      nav: { order: 0, hidden: false },
      blocks: [
        block('hero', 'hero', {
          title: specName,
          subtitle: '在线提交，管理方审核后确认',
          description: '填一份信息，管理方审核通过后会在记录页展示。',
          actions: [
            { label: action, page: 'signup' },
            { label: '查看记录', page: 'records' },
          ],
        }),
        block('intro', 'text', {
          title: '活动说明',
          content:
            '这是由 AI 生成的多页面应用：报名页收集数据，成功页给出提交回执，记录页展示审核结果。',
        }),
        block('steps', 'card_grid', {
          title: '三步完成',
          items: [
            { title: '填写信息', description: '手机号必填，同一条记录不会重复提交。' },
            { title: '等待审核', description: '审核状态和驳回原因都会显示。' },
            { title: '确认结果', description: '审核通过后记录锁定，只能驳回重提。' },
          ],
        }),
      ],
    },
    {
      id: 'signup',
      path: 'signup',
      title: formTitle,
      kind: 'form',
      nav: { order: 1, hidden: false },
      blocks: [
        block('form', 'form', {
          collection: collection.key,
          title: formTitle,
          description: collection.description,
          submitText: '提交',
          successText: '提交成功',
          successPage: 'success',
        }),
      ],
    },
    {
      id: 'success',
      path: 'success',
      title: successTitle,
      kind: 'success',
      nav: { order: 2, hidden: false },
      blocks: [
        block('success-hero', 'hero', {
          title: successTitle,
          subtitle: '我们已经收到你的信息',
          description: '审核结果会显示在记录页；如果被驳回，可以修改后重新提交。',
          actions: [
            { label: '查看我的提交', page: 'records' },
            { label: '返回首页', page: '' },
          ],
        }),
        block('success-text', 'text', {
          title: '接下来',
          content: '管理方审核通过后会锁定记录；需要修改时请联系管理方驳回后重提。',
        }),
      ],
    },
    {
      id: 'records',
      path: 'records',
      title: recordsTitle,
      kind: 'list',
      nav: { order: 3, hidden: false },
      blocks: [
        block('list', 'record_list', {
          collection: collection.key,
          title: recordsTitle,
          description: '审核状态会显示在每条记录上。',
          layout: 'grid',
          limit: 100,
          showStatus: true,
        }),
      ],
    },
  ]
}

function toolPages(name: string, prompt: string): GenAppPage[] {
  const isGame = /游戏|小游戏|玩/.test(prompt)
  const isCalculator = /计算|算一算|工具/.test(prompt) && !isGame
  const blocks: GenAppBlock[] = [
    block('hero', 'hero', {
      title: name,
      subtitle: isGame ? '点开就能玩' : isCalculator ? '输入数字，马上得到结果' : '一个轻量工具页',
      description: prompt.slice(0, 180),
    }),
    block('body', 'text', {
      title: '使用说明',
      content: isGame
        ? '这是一个可交互的小游戏页面。后续可以在对话里继续说“把速度调快”“加一个计分板”，AI 会改同一个项目。'
        : isCalculator
          ? '输入两个数字，点击计算。后续可以让 AI 增加更多公式或历史记录。'
          : '这个页面由 AI 按你的描述生成。继续对话可以追加页面、数据和交互。',
    }),
  ]
  if (isGame) {
    blocks.push(
      block(
        'game',
        'custom_html',
        { title: '小游戏' },
        {
          code: `<!doctype html><html><head><meta charset="utf-8"><style>
/* 豁免类别:生成页独立样式(无设计令牌上下文) */
body{margin:0;display:grid;place-items:center;min-height:100vh;background:#0f172a;color:#e2e8f0;font-family:'HarmonyOS Sans SC UI','HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif}
#stage{position:relative;width:min(92vw,560px);height:320px;border-radius:18px;background:linear-gradient(135deg,#134e4a,#0f172a);overflow:hidden;box-shadow:0 20px 60px color-mix(in srgb, #000 53%, transparent)}
#ball{position:absolute;width:44px;height:44px;border-radius:12px;background:#2dd4bf;left:20px;top:140px;transition:transform .06s}
#score{position:absolute;left:16px;top:12px;font-weight:700}
#hint{position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:12px;color:#94a3b8}
</style></head><body><div id="stage"><div id="score">得分 0</div><div id="ball"></div><div id="hint">点击/空格让小球向上跳，穿过右侧缝隙</div></div>
<script>
const ball=document.getElementById('ball'),stage=document.getElementById('stage'),scoreEl=document.getElementById('score');
let y=140,vy=0,score=0,playing=true;
function loop(){ if(!playing)return; vy+=0.9; y+=vy; if(y>260){y=260;vy=-9;} if(y<0){y=0;vy=0;} ball.style.top=y+'px'; requestAnimationFrame(loop)}
function jump(){ if(y>=250){vy=-9;} }
stage.addEventListener('click',jump); window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();jump()}});
setInterval(()=>{score++;scoreEl.textContent='得分 '+score},1000); loop();
</script></body></html>`,
          permissionManifest: 'builtin-game',
        },
      ),
    )
  } else if (isCalculator) {
    blocks.push(
      block(
        'calc',
        'custom_html',
        { title: '计算器' },
        {
          code: `<!doctype html><html><head>${staticHtmlButtonsStyleTag()}<meta charset="utf-8"><style>
/* 豁免类别:生成页独立样式(无设计令牌上下文) */
body{margin:0;padding:24px;font-family:'HarmonyOS Sans SC UI','HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;background:#f8fafc;color:#0f172a}
.card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:18px;padding:20px;box-shadow:0 8px 30px color-mix(in srgb, #0f172a 8%, transparent)}
input{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;margin:6px 0 12px;font-size:15px}
.ops{display:flex;gap:8px;flex-wrap:wrap}button{border:0;background:#0f766e;color:#fff;font-weight:600}
#out{margin-top:16px;padding:16px;border-radius:12px;background:#ecfdf5;font-size:20px;font-weight:700;color:#134e4a}
</style></head><body><div class="card"><h2>${name}</h2><label>第一个数字</label><input id="a" type="number" value="0"><label>第二个数字</label><input id="b" type="number" value="0"><div class="ops"><button class="ihui-btn" onclick="calc('+')">加</button><button class="ihui-btn" onclick="calc('-')">减</button><button class="ihui-btn" onclick="calc('*')">乘</button><button class="ihui-btn" onclick="calc('/')">除</button></div><div id="out">结果：0</div></div>
<script>function calc(op){const a=Number(document.getElementById('a').value||0),b=Number(document.getElementById('b').value||0);let r=0;if(op==='+')r=a+b;if(op==='-')r=a-b;if(op==='*')r=a*b;if(op==='/')r=b===0?'不能除以 0':a/b;document.getElementById('out').textContent='结果：'+r}</script></body></html>`,
          permissionManifest: 'builtin-tool',
        },
      ),
    )
  } else {
    blocks.push(block('action', 'button', { label: '开始使用', page: '' }))
  }
  return [
    {
      id: 'home',
      path: '',
      title: '首页',
      kind: 'home',
      nav: { order: 0, hidden: false },
      blocks,
    },
  ]
}

function websitePages(name: string, prompt: string): GenAppPage[] {
  return [
    {
      id: 'home',
      path: '',
      title: '首页',
      kind: 'home',
      nav: { order: 0, hidden: false },
      blocks: [
        block('hero', 'hero', {
          title: name,
          subtitle: 'AI 生成的多页面网站',
          description: prompt.slice(0, 200),
          actions: [
            { label: '了解我们', page: 'about' },
            { label: '联系', page: 'contact' },
          ],
        }),
        block('features', 'card_grid', {
          title: '我们做什么',
          items: [
            { title: '内容展示', description: '首页、介绍、联系三类页面，可继续让 AI 加页面。' },
            { title: '真实路由', description: '每个页面都有自己的地址，可以收藏、分享、刷新。' },
            { title: '可发布', description: '发布后生成公开链接，登录用户可直接访问。' },
          ],
        }),
      ],
    },
    {
      id: 'about',
      path: 'about',
      title: '关于',
      kind: 'custom',
      nav: { order: 1, hidden: false },
      blocks: [
        block('about-text', 'rich_text', { title: '关于我们', content: prompt.slice(0, 300) }),
      ],
    },
    {
      id: 'contact',
      path: 'contact',
      title: '联系',
      kind: 'custom',
      nav: { order: 2, hidden: false },
      blocks: [
        block('contact-text', 'text', {
          title: '联系方式',
          content: '在对话里告诉 AI 你的电话、地址和邮箱，它会补到这里。',
        }),
      ],
    },
  ]
}

function pickPalette(prompt: string): string {
  if (/教育|学校|课程|幼儿园|托管|老师|学生/.test(prompt)) return 'education-green'
  if (/活动|报名|节日|晚会|比赛/.test(prompt)) return 'warm-orange'
  if (/艺术|设计|音乐|美术|作品/.test(prompt)) return 'violet'
  if (/企业|商务|数据|报表|工具/.test(prompt)) return 'ocean-blue'
  return 'education-green'
}

function mergePlan(prompt: string, current: GenAppSpec): GenAppSpec {
  const cleaned = cleanPrompt(prompt)
  const hasData = /报名|登记|预约|问卷|申请|收集|记录/.test(cleaned)
  const pageTitle = (
    cleaned.match(/(?:增加|新增|添加|加)(一个|个)?([^，。,.!?]{2,24})(?:页面|页)/)?.[2] ?? '新页面'
  ).trim()
  const pathBase =
    pageTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `page-${current.pages.length + 1}`
  const existingCollection = current.collections.find((collection) => collection.key === 'signups')
  const collection = existingCollection ?? buildCollection(cleaned, '报名记录')
  const newBlocks: GenAppBlock[] = [
    block('hero', 'hero', {
      title: pageTitle,
      subtitle: 'AI 新增页面',
      description: cleaned.slice(0, 180),
    }),
  ]
  if (hasData) {
    newBlocks.push(
      block('form', 'form', {
        collection: collection.key,
        title: collection.name,
        submitText: '提交',
      }),
    )
    newBlocks.push(
      block('list', 'record_list', {
        collection: collection.key,
        title: `${collection.name}列表`,
        layout: 'grid',
      }),
    )
  } else {
    newBlocks.push(block('text', 'rich_text', { title: pageTitle, content: cleaned.slice(0, 300) }))
  }
  return genAppSpecSchema.parse({
    ...current,
    pages: [
      ...current.pages,
      {
        id: `page-${current.pages.length + 1}`,
        path: current.pages.some((page) => page.path === pathBase)
          ? `${pathBase}-${current.pages.length + 1}`
          : pathBase,
        title: pageTitle,
        kind: hasData ? 'form' : 'custom',
        nav: { order: current.pages.length, hidden: false },
        blocks: newBlocks,
      },
    ],
    collections: existingCollection ? current.collections : [...current.collections, collection],
    permissions: {
      ...current.permissions,
      visitor: { ...current.permissions.visitor, submit: true },
    },
  })
}

export function planGenApp(prompt: string, current?: GenAppSpec): GenAppPlanResult {
  const cleaned = cleanPrompt(prompt)
  const name = inferName(cleaned)
  const palette = pickPalette(cleaned)
  const hasData = /报名|登记|预约|问卷|申请|收集|名单|签到|投票|课程|活动|家长|学员/.test(cleaned)
  const isGameOrTool = /游戏|小游戏|计算器|工具|换算|生成器/.test(cleaned) && !hasData

  let spec: GenAppSpec
  if (current) {
    spec = mergePlan(cleaned, current)
  } else {
    const collection = hasData
      ? buildCollection(
          cleaned,
          cleaned.match(/报名|登记|预约|问卷|申请|收集|名单/)?.[0]
            ? `${cleaned.match(/报名|登记|预约|问卷|申请|收集|名单/)?.[0]}记录`
            : '报名记录',
        )
      : null
    const pages =
      hasData && collection
        ? dataPages(name, collection, cleaned)
        : isGameOrTool
          ? toolPages(name, cleaned)
          : websitePages(name, cleaned)
    spec = genAppSpecSchema.parse({
      schemaVersion: 1,
      name,
      description: cleaned.slice(0, 200),
      theme: { palette, mode: 'light', radius: 'md' },
      pages,
      collections: collection ? [collection] : [],
      permissions: {
        visitor: { submit: true, editOwn: true, viewOwn: true, viewOthers: false },
        dataManager: { viewAll: true, review: true, updateStatus: true, export: false },
      },
      ai: {
        dataAccess: 'aggregate',
        allowStatusChange: true,
        requireStatusConfirm: true,
        requirePublishConfirm: true,
        showTablesInChat: true,
      },
    })
  }

  const summary = spec.collections.length
    ? `「${spec.name}」：${spec.pages.length} 个页面、${spec.collections.length} 个数据集合；访客可提交，管理方审核后展示。`
    : `「${spec.name}」：${spec.pages.length} 个页面${spec.pages.some((page) => page.blocks.some((entry) => entry.type === 'custom_html')) ? '，含自定义交互' : ''}，发布后生成公开链接。`

  return {
    prompt: cleaned,
    summary,
    pages: spec.pages.map((page) => ({
      id: page.id,
      path: page.path,
      title: page.title,
      kind: page.kind,
      blocks: page.blocks.map((entry) => entry.type),
    })),
    collections: spec.collections.map((collection) => ({
      key: collection.key,
      name: collection.name,
      fields: collection.fields.map((field) => ({
        key: field.key,
        name: field.name,
        type: field.type,
        required: field.required,
      })),
    })),
    permissions: spec.permissions,
    spec,
    permissionManifest: {
      dataScopes: spec.collections.map((collection) => ({
        collection: collection.key,
        fields: collection.fields.map((field) => field.key),
        mode: 'readwrite',
      })),
      network: { enabled: false, allowedHosts: [], requireApproval: true },
      actions: ['submit', 'editOwn', 'navigate'],
      storage: 'none',
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠