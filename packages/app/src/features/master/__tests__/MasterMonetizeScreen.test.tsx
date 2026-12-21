// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 变现路径共享屏回归（2026-12-17）：
 * 三格真数、点一份设主推、生成上架草案（带上主推与真实情况）、检查清单、复制草案、
 * 带上草案去上架页、上架后每天跟进提醒、读不到不画 0。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type {
  ArtifactSummary,
  ListingDraft,
  ListingMetricsStore,
  LoadState,
  MarketSummary,
  MasterLedger,
} from '@ihui/shared/master'
import { MasterMonetizeScreen } from '../MasterMonetizeScreen'

vi.mock('../../../components/ErrorToast', () => ({
  ErrorToast: ({ message }: { message?: string | null }) =>
    message && message.trim() ? <div>{message}</div> : null,
}))

const LEDGER: MasterLedger = {
  summary: null,
  employees: [],
  staff: [],
  roster: { registry: 3, workspace: 1, subagentRole: 1, total: 5 },
  schedule: null,
  unavailable: true,
  staffAvailable: true,
  settled: true,
}

const ARTIFACTS: LoadState<ArtifactSummary> = {
  status: 'ok',
  data: {
    total: 2,
    latestName: '口播稿第 3 版',
    items: [
      { name: '口播稿第 3 版', kind: 'doc', createdAt: '2026-12-16T09:00:00Z' },
      { name: '报价单', kind: 'sheet', createdAt: '2026-12-15T09:00:00Z' },
    ],
  },
}

const MARKET: LoadState<MarketSummary> = { status: 'ok', data: { published: 1, pending: 2 } }

const DRAFT: ListingDraft = {
  title: '口播稿代写助手',
  summary: '把商品卖点写成顺口的口播稿。',
  priceMinYuan: 9.9,
  priceMaxYuan: 29,
  priceBasis: '同类工具 9–39 元',
  tags: ['口播稿', '带货'],
  copy: '把卖点交给我，30 秒给你一版能直接念的稿。',
  delivery: ['口播稿一版', '修改一次'],
}

function setup(overrides: Partial<Parameters<typeof MasterMonetizeScreen>[0]> = {}) {
  const props: Parameters<typeof MasterMonetizeScreen>[0] = {
    colorScheme: LIGHT,
    ledger: LEDGER,
    artifacts: ARTIFACTS,
    market: MARKET,
    onGenerateDraft: vi.fn(async () => DRAFT),
    onCopyDraft: vi.fn(async () => true),
    onGoCreateWithDraft: vi.fn(),
    onAskMaster: vi.fn(),
    onOpenArtifacts: vi.fn(),
    onOpenAgents: vi.fn(),
    onOpenPublish: vi.fn(),
    onOpenEarnings: vi.fn(),
    onOpenDistribution: vi.fn(),
    ...overrides,
  }
  render(<MasterMonetizeScreen {...props} />)
  return props
}

afterEach(cleanup)

const LIGHT: 'light' = 'light'

describe('MasterMonetizeScreen', () => {
  it('三格真实数字与最近交付物上屏', () => {
    setup()
    expect(screen.getByText('5')).toBeTruthy()
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.getByText('1')).toBeTruthy()
    expect(screen.getByText('口播稿第 3 版')).toBeTruthy()
    expect(screen.getByText('报价单')).toBeTruthy()
    expect(screen.getByText('已上架 1 个 · 待审 2 个')).toBeTruthy()
  })

  it('点一份设主推：主推标识、提示与请求载荷都跟着换', async () => {
    const props = setup()
    fireEvent.click(screen.getByLabelText('设为主推产物：报价单'))
    expect(screen.getByText('主推')).toBeTruthy()
    expect(screen.getByText(/当前主推：《报价单》/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '生成上架草案' }))
    await waitFor(() => expect(props.onGenerateDraft).toHaveBeenCalledTimes(1))
    expect(vi.mocked(props.onGenerateDraft).mock.calls[0]?.[0]).toMatchObject({
      focusName: '报价单',
      staffTotal: 5,
      published: 1,
      pending: 2,
    })

    fireEvent.click(screen.getByRole('button', { name: '让总管写变现方案' }))
    const sent = vi.mocked(props.onAskMaster!).mock.calls[0]?.[0] ?? ''
    expect(sent).toContain('我点名主推的产物：《报价单》')
    expect(sent).toContain('《口播稿第 3 版》')
  })

  it('草案上屏后：检查清单、复制、带去上架页、每天跟进提醒都可用', async () => {
    const props = setup()
    fireEvent.click(screen.getByRole('button', { name: '生成上架草案' }))
    await waitFor(() => expect(screen.getByText('口播稿代写助手')).toBeTruthy())

    expect(screen.getByText('上架前检查清单')).toBeTruthy()
    expect(screen.getByText(/交付清单 2 条/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '复制上架草案' }))
    await waitFor(() => expect(props.onCopyDraft).toHaveBeenCalledTimes(1))
    const copied = vi.mocked(props.onCopyDraft).mock.calls[0]?.[0] ?? ''
    expect(copied).toContain('【上架名称】口播稿代写助手')
    await waitFor(() => expect(screen.getByText('已复制，去上架页直接粘贴就行')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '带上草案去上架页' }))
    expect(props.onGoCreateWithDraft).toHaveBeenCalledWith(DRAFT)

    fireEvent.click(screen.getByRole('button', { name: '让总管排上架后每天跟进提醒' }))
    const sent = vi.mocked(props.onAskMaster!).mock.calls.at(-1)?.[0] ?? ''
    expect(sent).toContain('每天 20:00')
    expect(sent).toContain('口播稿代写助手')
  })

  it('落地入口五处都接上了', () => {
    const props = setup()
    fireEvent.click(screen.getByRole('button', { name: '打开产物库' }))
    fireEvent.click(screen.getByRole('button', { name: /智能体市场 · 我的上架/ }))
    fireEvent.click(screen.getByRole('button', { name: /内容发布/ }))
    fireEvent.click(screen.getByRole('button', { name: /挣钱中心/ }))
    fireEvent.click(screen.getByRole('button', { name: /分销推广/ }))
    expect(props.onOpenArtifacts).toHaveBeenCalledTimes(1)
    expect(props.onOpenAgents).toHaveBeenCalledTimes(1)
    expect(props.onOpenPublish).toHaveBeenCalledTimes(1)
    expect(props.onOpenEarnings).toHaveBeenCalledTimes(1)
    expect(props.onOpenDistribution).toHaveBeenCalledTimes(1)
  })

  it('产物与上架记录读不到：三格写「—」不画 0，并明说读不到', () => {
    setup({ artifacts: { status: 'error' }, market: { status: 'error' } })
    expect(screen.getByText('5')).toBeTruthy()
    expect(screen.getAllByText('—')).toHaveLength(2)
    expect(screen.getByText('产物库暂时读不到，进去看看')).toBeTruthy()
    expect(screen.getByText('上架记录暂时读不到，进去看看')).toBeTruthy()
  })

  it('上架后记一笔真实数据：填四个数保存，共享层校验并回显汇总', async () => {
    const onSaveMetric = vi.fn(async (store: ListingMetricsStore) => store)
    setup({
      metrics: { status: 'ok', data: { version: 1, items: [] } },
      onSaveMetric,
    })
    expect(screen.getByText('④ 上架后记一笔真实数据')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('在售名称'), { target: { value: '口播稿代写助手' } })
    fireEvent.change(screen.getByLabelText('曝光量'), { target: { value: '1200' } })
    fireEvent.change(screen.getByLabelText('咨询数'), { target: { value: '15' } })
    fireEvent.change(screen.getByLabelText('成交数'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('收入（元）'), { target: { value: '58' } })
    fireEvent.click(screen.getByRole('button', { name: '记下这笔真实数据' }))

    await waitFor(() => expect(onSaveMetric).toHaveBeenCalledTimes(1))
    const saved = await vi.mocked(onSaveMetric).mock.calls[0]?.[0]
    expect(saved?.items[0]).toMatchObject({
      name: '口播稿代写助手',
      exposure: 1200,
      inquiries: 15,
      orders: 2,
      revenueYuan: 58,
    })
    expect(await screen.findByText('已记下《口播稿代写助手》这一笔真实数据')).toBeTruthy()
    expect(
      screen.getByText('共 1 条在售 · 曝光 1200 · 咨询 15 · 成交 2 · 收入 ¥58 · 咨询转成交 13.3%'),
    ).toBeTruthy()
  })

  it('真实数据填了负数：明确报错，不调保存', async () => {
    const onSaveMetric = vi.fn(async (store: ListingMetricsStore) => store)
    setup({ metrics: { status: 'ok', data: { version: 1, items: [] } }, onSaveMetric })
    fireEvent.change(screen.getByLabelText('在售名称'), { target: { value: '口播稿代写助手' } })
    fireEvent.change(screen.getByLabelText('曝光量'), { target: { value: '-1' } })
    fireEvent.click(screen.getByRole('button', { name: '记下这笔真实数据' }))
    expect(screen.getByText('曝光量要填 0 或正整数')).toBeTruthy()
    expect(onSaveMetric).not.toHaveBeenCalled()
  })

  it('读不到真实数据时不冒充没记过；已记过可让总管按真数给下一步', () => {
    const props = setup({ metrics: { status: 'error' } })
    expect(screen.getByText(/上架数据暂时读不到 —— 这不是没记过/)).toBeTruthy()

    cleanup()
    const ask = vi.fn()
    setup({
      onAskMaster: ask,
      metrics: {
        status: 'ok',
        data: {
          version: 1,
          items: [
            {
              name: '口播稿代写助手',
              exposure: 1200,
              inquiries: 15,
              orders: 2,
              revenueYuan: 58,
              recordedAt: '2026-12-17T12:00:00.000Z',
            },
          ],
        },
      },
    })
    fireEvent.click(screen.getByRole('button', { name: '让总管按真实数据给下一步' }))
    const sent = String(vi.mocked(ask).mock.calls[0]?.[0] ?? '')
    expect(sent).toContain('不是平台后台自动同步的')
    expect(sent).toContain('《口播稿代写助手》：曝光 1200、咨询 15、成交 2、收入 ¥58')
    expect(props.onAskMaster).toBeTruthy()
  })
})
