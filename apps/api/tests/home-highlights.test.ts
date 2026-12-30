// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import {
  APP_UPDATE_WINDOW_MS,
  buildAppVersionHighlights,
  buildFeatureHighlights,
  buildHomeHighlights,
  cleanFeatureSubject,
  FEATURE_WINDOW_MS,
  parseGitLogOutput,
  applyHomeHighlightOverrides,
} from '../src/services/home-highlights.js'

const NOW = Date.parse('2026-12-19T12:00:00+08:00')
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString()

describe('首页全自动动态 sources', () => {
  it('应用更新:取近 30 天最新的手机端 latest 版本,忽略网页端与过期版本', () => {
    const items = buildAppVersionHighlights(
      [
        { platform: 'ios', version: '1.34.7', buildNumber: 103407000, createdAt: iso(-10 * DAY), status: 'latest' },
        { platform: 'ios', version: '1.34.8', buildNumber: 103408000, createdAt: iso(-1 * DAY), status: 'latest' },
        { platform: 'android', version: '1.34.7', buildNumber: 103407000, createdAt: iso(-2 * DAY), status: 'latest' },
        { platform: 'web', version: '1.33.4', buildNumber: 103304000, createdAt: iso(-3 * HOUR), status: 'latest' },
      ],
      NOW,
    )
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      id: 'ver-ios-1.34.8',
      kind: 'app-update',
      text: '手机端 1.34.8 已上线',
      href: '/download/ios',
      isNew: true,
    })
  })

  it('应用更新:点击去向落到该端下载详情页（android → android-apk，不再写死 /download 404）', () => {
    const android = buildAppVersionHighlights(
      [
        {
          platform: 'android',
          version: '1.45.6',
          buildNumber: 104506000,
          createdAt: iso(-1 * DAY),
          status: 'latest',
        },
      ],
      NOW,
    )
    expect(android[0]?.href).toBe('/download/android-apk')
    const harmony = buildAppVersionHighlights(
      [{ platform: 'harmony', version: '2.0.0', createdAt: iso(-1 * DAY), status: 'latest' }],
      NOW,
    )
    expect(harmony[0]?.href).toBe('/download/harmony')
  })

  it('应用更新:超过 30 天或没有手机端 latest 版本时为空', () => {
    const old = buildAppVersionHighlights(
      [{ platform: 'android', version: '1.30.0', createdAt: iso(-APP_UPDATE_WINDOW_MS - HOUR), status: 'latest' }],
      NOW,
    )
    expect(old).toEqual([])
    expect(
      buildAppVersionHighlights(
        [{ platform: 'web', version: '1.33.4', createdAt: iso(-HOUR), status: 'latest' }],
        NOW,
      ),
    ).toEqual([])
  })

  it('能力上新:剔除内部/样式/测试提交,去掉括号补充与定向说明,截断过长标题', () => {
    expect(cleanFeatureSubject('feat(social-insurance): 停保参保材料自动生成并挂载')).toBe(
      '停保参保材料自动生成并挂载',
    )
    expect(
      cleanFeatureSubject('feat(web): 首页公告栏升级为「最新动态」播报条(公告+活动自动聚合；定向说明:守门 --no-guard)'),
    ).toBe('首页公告栏升级为「最新动态」播报条')
    expect(
      cleanFeatureSubject('feat(web): 新页面标题(公告+活动自动聚合；定向说明:守门 --no-guard 未闭合'),
    ).toBe('新页面标题')
    expect(cleanFeatureSubject('feat(i18n): 全部页面本地化')).toBeNull()
    expect(cleanFeatureSubject('feat(search): 搜索面板第 12 轮 — 美化')).toBeNull()
    expect(cleanFeatureSubject('feat(master): 驾驶舱页签键盘导航与草稿留存')).toBeNull()
    expect(cleanFeatureSubject('feat(api): 新增充值下单接口')).toBeNull()
    expect(cleanFeatureSubject('feat(social-insurance): 官方代办异常自动分类并安全重试')).toBeNull()
    expect(cleanFeatureSubject('feat(web): 首页最新动态升级全自动播报')).toBeNull()
    expect(cleanFeatureSubject('feat(web): 手机网页版总管更多菜单接入服务端操作记录')).toBeNull()
    expect(cleanFeatureSubject('fix(web): 修复样式')).toBeNull()
    const long = cleanFeatureSubject(`feat(web): ${'这是一段特别长的用户可感知新能力描述文案'.repeat(3)}`)
    expect(Array.from(long ?? '')).toHaveLength(34)
    expect(long?.endsWith('…')).toBe(true)
  })

  it('能力上新:只取近 14 天、按时间倒序去重并受条数上限约束', () => {
    const commits = [
      { hash: 'a1', date: iso(-1 * DAY), subject: 'feat(fiat): 真钱账户支持链上转账充值' },
      { hash: 'a2', date: iso(-2 * DAY), subject: 'feat(web): 真钱账户支持链上转账充值' },
      { hash: 'a3', date: iso(-3 * HOUR), subject: 'feat(desktop): 内置浏览器支持下载控制' },
      { hash: 'o1', date: iso(-FEATURE_WINDOW_MS - HOUR), subject: 'feat(web): 很久以前的功能' },
      { hash: 'i1', date: iso(-4 * HOUR), subject: 'feat(i18n): 页面本地化' },
    ]
    const items = buildFeatureHighlights(commits, NOW, 2)
    expect(items.map((i) => i.text)).toEqual(['内置浏览器支持下载控制', '真钱账户支持链上转账充值'])
    expect(items[0]).toEqual(
      expect.objectContaining({
        id: 'feat-a3',
        kind: 'feature',
        text: '内置浏览器支持下载控制',
        isNew: true,
      }),
    )
    expect(items[1]?.id).toBe('feat-a1'
    )
  })

  it('能力上新:内部流程/自我宣传标题不上条,近期能力自动改写为易懂播报文案', () => {
    const commits = [
      {
        hash: 'c1',
        date: iso(-1 * HOUR),
        subject: 'feat(news): AIHOT 实时同步与情报台升级（封面远程直链/多源热点/日报/编辑流）',
      },
      {
        hash: 'c2',
        date: iso(-2 * HOUR),
        subject: 'feat(social-insurance): 官方代办异常自动分类并安全重试',
      },
      { hash: 'c3', date: iso(-3 * HOUR), subject: 'feat(ui): 统一提示气泡进出场动效' },
      {
        hash: 'c4',
        date: iso(-4 * HOUR),
        subject: 'feat(web): 首页最新动态升级全自动播报（定向说明:守门 --no-guard）',
      },
      {
        hash: 'c5',
        date: iso(-5 * HOUR),
        subject: 'feat(canvas): 无限画布收进 AI 面板并支持自适应网格整理',
      },
    ]
    const items = buildFeatureHighlights(commits, NOW, 3)
    expect(items.map((i) => i.text)).toEqual([
      '资讯情报台升级，热点内容实时同步',
      '无限画布接入 AI 面板，支持网格自动整理',
    ])
    expect(items[0]).toEqual(expect.objectContaining({ id: 'feat-c1', kind: 'feature', isNew: true }))
  })

  it('能力上新:去重后仍按时间倒序,且不超过上限', () => {
    const commits = [
      { hash: 'h1', date: iso(-1 * HOUR), subject: 'feat(web): 新增能力甲' },
      { hash: 'h2', date: iso(-2 * HOUR), subject: 'feat(web): 新增能力甲' },
      { hash: 'h3', date: iso(-3 * HOUR), subject: 'feat(web): 新增能力乙' },
      { hash: 'h4', date: iso(-4 * HOUR), subject: 'feat(web): 新增能力丙' },
    ]
    const items = buildFeatureHighlights(commits, NOW, 2)
    expect(items.map((i) => i.text)).toEqual(['新增能力甲', '新增能力乙'])
    expect(items[0]?.id).toBe('feat-h1')
  })

  it('汇总时应用更新在前、能力上新在后', () => {
    const items = buildHomeHighlights({
      versions: [
        { platform: 'android', version: '1.34.7', createdAt: iso(-HOUR), status: 'latest' },
      ],
      commits: [{ hash: 'c1', date: iso(-2 * HOUR), subject: 'feat(web): 新增跨端同步能力' }],
      now: NOW,
    })
    expect(items.map((i) => i.kind)).toEqual(['app-update', 'feature'])
    expect(items.map((i) => i.text)).toEqual(['手机端 1.34.7 已上线', '新增跨端同步能力'])
  })

  it('能力上新:同一主题多条提交只保留最新一条，避免把一次升级拆成多条流水', () => {
    const commits = [
      { hash: 'q1', date: iso(-1 * HOUR), subject: 'feat(trade): 量化交易模拟升级开源策略与实时大屏' },
      { hash: 'q2', date: iso(-2 * HOUR), subject: 'feat(trade): 模拟盘接入真实公共行情并升级多智能体交易驾驶舱' },
    ]
    const items = buildFeatureHighlights(commits, NOW, 3)
    expect(items.map((i) => i.text)).toEqual(['量化交易模拟升级开源策略与实时大屏'])
    expect(items[0]?.id).toBe('feat-q1')
  })

  it('管理台置顶/隐藏:按文案匹配，置顶排在最前，隐藏不再出现', () => {
    const baseItems = [
      {
        id: 'feat-a',
        kind: 'feature' as const,
        text: '功能甲',
        publishedAt: iso(-HOUR),
        isNew: true,
      },
      {
        id: 'feat-b',
        kind: 'feature' as const,
        text: '功能乙',
        publishedAt: iso(-2 * HOUR),
        isNew: true,
      },
      {
        id: 'feat-c',
        kind: 'feature' as const,
        text: '功能丙',
        publishedAt: iso(-3 * HOUR),
        isNew: true,
      },
    ]
    const result = applyHomeHighlightOverrides(baseItems, { hidden: ['功能乙'], pinned: ['功能丙'] })
    expect(result.map((i) => i.text)).toEqual(['功能丙', '功能甲'])
    expect(result[0]?.pinned).toBe(true)
  })

  it('解析 git log 每行 hash␟date␟subject,忽略脏行', () => {
    const rows = parseGitLogOutput(
      'abc123\u001f2026-12-19T10:00:00+08:00\u001ffeat(web): 新功能\u001f带分隔符\n坏行\n\n',
    )
    expect(rows).toEqual([
      { hash: 'abc123', date: '2026-12-19T10:00:00+08:00', subject: 'feat(web): 新功能\u001f带分隔符' },
    ])
  })
})