// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const pushMock = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), prefetch: vi.fn() }),
}))

const apiOrThrowMock = vi.fn()
vi.mock('@/lib/api', () => ({
  apiOrThrow: (...args: unknown[]) => apiOrThrowMock(...args),
}))

import { useChatStore } from '@/stores/chat'

import { StartCommandBar } from '../start-command-bar'

const INPUT_LABEL = '用一句话描述你要做的事'

function typeAndSubmit(text: string) {
  fireEvent.change(screen.getByLabelText(INPUT_LABEL), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: '开始' }))
}

describe('StartCommandBar', () => {
  beforeEach(() => {
    cleanup()
    pushMock.mockClear()
    apiOrThrowMock.mockReset()
    useChatStore.setState({ draftInput: null, draftAutoSend: false })
  })

  it('指代已有文章 → 不硬执行，仍落到编辑页并带上原话', () => {
    render(<StartCommandBar />)
    typeAndSubmit('把这篇文章发到小红书')

    expect(pushMock).toHaveBeenCalledTimes(1)
    const target = String(pushMock.mock.calls[0]?.[0] ?? '')
    expect(target.startsWith('/publish/new?q=')).toBe(true)
    expect(decodeURIComponent(target)).toContain('把这篇文章发到小红书')
    expect(apiOrThrowMock).not.toHaveBeenCalled()
  })

  it('认不出 → 不吞输入，原话写进对话待发并跳 /chat', () => {
    render(<StartCommandBar />)
    typeAndSubmit('帮我写代码')

    expect(useChatStore.getState().draftInput).toBe('帮我写代码')
    expect(useChatStore.getState().draftAutoSend).toBe(true)
    expect(pushMock).toHaveBeenCalledWith('/chat')
  })

  it('看起来像能力但缺主题 → 说明原因，不偷偷跳页', () => {
    render(<StartCommandBar />)
    typeAndSubmit('写一篇公众号文章')

    expect(pushMock).not.toHaveBeenCalled()
    expect(screen.getByText(/还没说要讲什么/)).toBeTruthy()
    expect(apiOrThrowMock).not.toHaveBeenCalled()
  })

  it('一句话查数据 → 当场调用统计接口并展示结果', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      days: 7,
      tasks: { total: 19, success: 15, failed: 2, draft: 2 },
      platforms: [{ platform: 'zhihu', total: 6, success: 5, failed: 1 }],
    })
    render(<StartCommandBar />)
    typeAndSubmit('看看上周发布数据')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(String(apiOrThrowMock.mock.calls[0]?.[0])).toBe('/api/publish/stats?days=7')
    expect(await screen.findByText('最近 7 天的发布数据')).toBeTruthy()
    expect(screen.getByText('成功率')).toBeTruthy()
  })

  it('一句话查草稿队列 → 当场读任务接口', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      count: 1,
      items: [{ taskId: 'pub-1', title: '一篇草稿', status: 'draft', platformCount: 1 }],
    })
    render(<StartCommandBar />)
    typeAndSubmit('有哪些待确认的草稿')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(String(apiOrThrowMock.mock.calls[0]?.[0])).toContain('/api/publish/tasks?')
    expect(String(apiOrThrowMock.mock.calls[0]?.[0])).toContain('status=draft')
    expect(await screen.findByText('任务队列 · 1 条')).toBeTruthy()
  })

  it('一句话出稿 → 当场调一句话到草稿，带主题和平台', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      ok: true,
      taskId: 'pub-test-1',
      status: 'draft',
      title: 'AI超级App到底长什么样',
      content: '正文内容',
      charCount: 480,
      withinRange: true,
      hashtags: ['AI', '超级App'],
      hashtagCount: 2,
      titleLength: 16,
      titleWithinRange: true,
      targets: [{ platform: 'wechat', account_name: '智汇AI' }],
    })
    render(<StartCommandBar />)
    typeAndSubmit('写一篇关于AI超级App的公众号文章')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    const [url, options] = apiOrThrowMock.mock.calls[0] ?? []
    expect(String(url)).toBe('/api/publish/prepare-draft')
    const body = JSON.parse(String((options as RequestInit).body))
    expect(body.platforms).toEqual(['wechat'])
    expect(body.brief).toContain('AI超级App')
    expect(await screen.findByText('草稿已落到草稿箱，发布仍等你确认')).toBeTruthy()
    expect(screen.getByText('pub-test-1')).toBeTruthy()
  })

  it('没提平台 → 先列账号池，补选后才生成草稿', async () => {
    apiOrThrowMock
      .mockResolvedValueOnce({
        count: 2,
        items: [
          { platform: 'zhihu', status: 'active' },
          { platform: 'xiaohongshu', status: 'active' },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        taskId: 'pub-test-2',
        status: 'draft',
        title: '一人公司怎么起步',
        content: '正文',
        hashtags: [],
        targets: [{ platform: 'zhihu' }],
      })
    render(<StartCommandBar />)
    typeAndSubmit('写一篇讲清楚一人公司怎么起步的文章')

    expect(
      await screen.findByText('这句话没说发到哪。选一个你已接入的平台，我只落草稿，不会自己发。'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '知乎' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '知乎' }).getAttribute('aria-pressed')).toBe(
        'true',
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: '生成草稿' }))

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))
    const body = JSON.parse(String((apiOrThrowMock.mock.calls[1]?.[1] as RequestInit).body))
    expect(body.platforms).toEqual(['zhihu'])
  })

  it('拿不准 → 先列候选；点“账号清单”直接读账号，不再跳页', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      count: 2,
      items: [
        { platform: 'zhihu', status: 'active' },
        { platform: 'xiaohongshu', status: 'active' },
      ],
    })
    render(<StartCommandBar />)
    typeAndSubmit('账号数据')

    expect(pushMock).not.toHaveBeenCalled()
    expect(screen.getByText('这句话可能对应多个能力，选一个：')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '账号清单' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(String(apiOrThrowMock.mock.calls[0]?.[0])).toBe('/api/publish/accounts/me')
    expect(await screen.findByText('已接入 2 个发布账号')).toBeTruthy()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('候选里也能选“交给 AI”，走同一条待发通道', () => {
    render(<StartCommandBar />)
    typeAndSubmit('账号数据')
    fireEvent.click(screen.getByRole('button', { name: '都不是，交给 AI' }))

    expect(useChatStore.getState().draftInput).toBe('账号数据')
    expect(useChatStore.getState().draftAutoSend).toBe(true)
    expect(pushMock).toHaveBeenCalledWith('/chat')
  })

  it('一句话建自动化 → 先预览计划，确认后才调创建接口', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      id: 'auto-test-1',
      name: '自动整理AI新闻并发到公众号',
      prompt: '每天早上9点自动整理AI新闻并发到公众号',
      scheduleType: 'recurring',
      rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
      nextRunAt: '2026-12-01T01:00:00.000Z',
      status: 'active',
      timezone: 'Asia/Shanghai',
    })
    render(<StartCommandBar />)
    typeAndSubmit('每天早上9点自动整理AI新闻并发到公众号')

    expect(screen.getByText('确认创建这条自动化')).toBeTruthy()
    expect(screen.getByText('识别为：自动化创建 · tool.automation.create')).toBeTruthy()
    expect(screen.getByText('每天 09:00 · 时区 Asia/Shanghai')).toBeTruthy()
    expect(apiOrThrowMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '确认创建' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    const [url, options] = apiOrThrowMock.mock.calls[0] ?? []
    expect(String(url)).toBe('/api/automations')
    expect((options as RequestInit).method).toBe('POST')
    const body = JSON.parse(String((options as RequestInit).body))
    expect(body.scheduleType).toBe('recurring')
    expect(body.rrule).toBe('FREQ=DAILY;BYHOUR=9;BYMINUTE=0')
    expect(body.timezone).toBe('Asia/Shanghai')
    expect(await screen.findByText('自动化任务已创建，到点由 AI 执行')).toBeTruthy()
  })

  it('自动化缺具体时间 → 提示补一句，不偷偷按默认时间创建', () => {
    render(<StartCommandBar />)
    typeAndSubmit('每天自动整理AI新闻')

    expect(screen.getByText(/没看到具体时间/)).toBeTruthy()
    expect(apiOrThrowMock).not.toHaveBeenCalled()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('查看自动化列表 → 读任务并可就地暂停', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      items: [
        {
          id: 'auto-list-1',
          name: '每天整理AI新闻',
          prompt: '每天9点整理AI新闻',
          scheduleType: 'recurring',
          rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
          nextRunAt: '2026-12-01T01:00:00.000Z',
          status: 'active',
        },
      ],
      total: 1,
    })
    apiOrThrowMock.mockResolvedValueOnce({ id: 'auto-list-1', status: 'paused' })
    render(<StartCommandBar />)
    typeAndSubmit('看看我的自动化任务')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(String(apiOrThrowMock.mock.calls[0]?.[0])).toBe('/api/automations?limit=20')
    expect(await screen.findByText('我的自动化任务')).toBeTruthy()
    expect(screen.getByText('每天整理AI新闻')).toBeTruthy()
    expect(screen.getByText('已启用')).toBeTruthy()
    expect(screen.getByRole('button', { name: '立即执行' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '跑一次' })).toBeNull()
    expect(screen.getByText('识别为：自动化列表')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '暂停' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))
    const [url, options] = apiOrThrowMock.mock.calls[1] ?? []
    expect(String(url)).toBe('/api/automations/auto-list-1')
    expect((options as RequestInit).method).toBe('PATCH')
    expect(JSON.parse(String((options as RequestInit).body))).toEqual({ status: 'paused' })
    expect(await screen.findByText('已暂停')).toBeTruthy()
  })

  it('任务正文里含“删除”不算删除命令 → 仍然走新建确认', async () => {
    render(<StartCommandBar />)
    typeAndSubmit('明天下午3点提醒我检查自动化删除验收')
    expect(await screen.findByText('确认创建这条自动化')).toBeTruthy()
    expect(screen.queryByText('要删除哪一条自动化？')).toBeNull()
    expect(apiOrThrowMock).not.toHaveBeenCalled()
  })

  it('一句话暂停指定自动化 → 先按时间匹配，再只暂停那一条', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      items: [
        {
          id: 'auto-daily',
          name: '每天整理AI新闻',
          prompt: '每天9点整理AI新闻',
          scheduleType: 'recurring',
          rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
          status: 'active',
        },
        {
          id: 'auto-weekly',
          name: '每周复盘发布数据',
          prompt: '每周一9点复盘发布数据',
          scheduleType: 'recurring',
          rrule: 'FREQ=WEEKLY;BYDAY=MO;BYHOUR=9;BYMINUTE=0',
          status: 'active',
        },
      ],
      total: 2,
    })
    apiOrThrowMock.mockResolvedValueOnce({ id: 'auto-daily', status: 'paused' })
    render(<StartCommandBar />)
    typeAndSubmit('暂停每天9点的自动化')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(String(apiOrThrowMock.mock.calls[0]?.[0])).toBe('/api/automations?limit=20')
    expect(await screen.findByText('要暂停哪一条自动化？')).toBeTruthy()
    expect(screen.getByText('匹配 1 条 / 共 2 条')).toBeTruthy()
    expect(screen.getByText('识别为：暂停自动化')).toBeTruthy()
    expect(screen.getByText('每天整理AI新闻')).toBeTruthy()
    expect(screen.queryByText('每周复盘发布数据')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '暂停这条' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))
    const [url, options] = apiOrThrowMock.mock.calls[1] ?? []
    expect(String(url)).toBe('/api/automations/auto-daily')
    expect((options as RequestInit).method).toBe('PATCH')
    expect(JSON.parse(String((options as RequestInit).body))).toEqual({ status: 'paused' })
    expect(await screen.findByText('已暂停「每天整理AI新闻」')).toBeTruthy()
  })

  it('一句话恢复指定自动化 → 恢复成功后状态显示已启用，不再写“运行中”', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      items: [
        {
          id: 'auto-paused',
          name: '每天整理AI新闻',
          prompt: '每天9点整理AI新闻',
          scheduleType: 'recurring',
          rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
          status: 'paused',
        },
      ],
      total: 1,
    })
    apiOrThrowMock.mockResolvedValueOnce({ id: 'auto-paused', status: 'active' })
    render(<StartCommandBar />)
    typeAndSubmit('恢复每天9点的自动化')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('要恢复哪一条自动化？')).toBeTruthy()
    expect(screen.getByText('识别为：恢复自动化')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '恢复这条' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))
    const [url, options] = apiOrThrowMock.mock.calls[1] ?? []
    expect(String(url)).toBe('/api/automations/auto-paused')
    expect((options as RequestInit).method).toBe('PATCH')
    expect(JSON.parse(String((options as RequestInit).body))).toEqual({ status: 'active' })
    expect(await screen.findByText('已恢复「每天整理AI新闻」')).toBeTruthy()
    expect(screen.getByRole('button', { name: '已启用' })).toBeTruthy()
    expect(screen.queryByText('运行中')).toBeNull()
  })

  it('立即执行某条自动化 → 先精确匹配，再 POST run-now', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      items: [
        {
          id: 'auto-run',
          name: '每天整理AI新闻',
          prompt: '每天早上9点整理AI新闻',
          scheduleType: 'recurring',
          status: 'active',
        },
      ],
      total: 1,
    })
    apiOrThrowMock.mockResolvedValueOnce({ id: 'auto-run', summary: '已开始执行' })
    render(<StartCommandBar />)
    typeAndSubmit('立即执行 每天整理AI新闻 这条自动化')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('要立即执行哪一条自动化？')).toBeTruthy()
    expect(screen.getByText('匹配 1 条 / 共 1 条')).toBeTruthy()
    expect(screen.getByText('识别为：立即执行自动化')).toBeTruthy()
    expect(screen.queryByText(/识别为：自动化创建/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '立即执行这条' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))
    const [url, options] = apiOrThrowMock.mock.calls[1] ?? []
    expect(String(url)).toBe('/api/automations/auto-run/run-now')
    expect((options as RequestInit).method).toBe('POST')
    expect(await screen.findByText('已触发「每天整理AI新闻」')).toBeTruthy()
    expect(screen.getByText('我的自动化任务')).toBeTruthy()
  })

  it('立即执行收到 409 → 视为已触发并退出控制态，不显示失败', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      items: [
        {
          id: 'auto-run',
          name: '每天整理AI新闻',
          prompt: '每天早上9点整理AI新闻',
          scheduleType: 'recurring',
          status: 'active',
        },
      ],
      total: 1,
    })
    apiOrThrowMock.mockRejectedValueOnce(
      Object.assign(new Error('该自动化正在执行中(已被调度器或另一次立即运行认领),请等本轮结束'), {
        status: 409,
      }),
    )
    render(<StartCommandBar />)
    typeAndSubmit('立即执行 每天整理AI新闻 这条自动化')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByRole('button', { name: '立即执行这条' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))

    expect(await screen.findByText('已触发「每天整理AI新闻」，正在执行中')).toBeTruthy()
    expect(screen.getByText('我的自动化任务')).toBeTruthy()
    expect(
      screen.queryByText('该自动化正在执行中(已被调度器或另一次立即运行认领),请等本轮结束'),
    ).toBeNull()
  })

  it('同一 tick 双击立即执行 → 只发一次 run-now，不会被 409 覆盖成功提示', async () => {
    const runDeferred: { resolve?: (value: unknown) => void } = {}
    apiOrThrowMock.mockResolvedValueOnce({
      items: [
        {
          id: 'auto-run',
          name: '每天整理AI新闻',
          prompt: '每天早上9点整理AI新闻',
          scheduleType: 'recurring',
          status: 'active',
        },
      ],
      total: 1,
    })
    apiOrThrowMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          runDeferred.resolve = resolve
        }),
    )
    render(<StartCommandBar />)
    typeAndSubmit('立即执行 每天整理AI新闻 这条自动化')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    const runBtn = await screen.findByRole('button', { name: '立即执行这条' })
    fireEvent.click(runBtn)
    fireEvent.click(runBtn)

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))
    expect(apiOrThrowMock.mock.calls[1]?.[0]).toBe('/api/automations/auto-run/run-now')
    expect(screen.getByText('正在执行「每天整理AI新闻」…')).toBeTruthy()

    runDeferred.resolve?.({ id: 'auto-run', summary: '已开始执行' })
    expect(await screen.findByText('已触发「每天整理AI新闻」')).toBeTruthy()
    expect(screen.getByText('我的自动化任务')).toBeTruthy()
  })

  it('删除自动化 → 第二次确认才发 DELETE，删完从列表移除', async () => {
    apiOrThrowMock.mockResolvedValueOnce({
      items: [
        {
          id: 'auto-delete',
          name: '提醒我检查验收结果',
          prompt: '明天下午3点提醒我检查自动化验收结果',
          scheduleType: 'once',
          scheduledAt: '2026-12-01T07:00:00.000Z',
          status: 'active',
        },
      ],
      total: 1,
    })
    apiOrThrowMock.mockResolvedValueOnce({ id: 'auto-delete' })
    render(<StartCommandBar />)
    typeAndSubmit('把提醒我检查验收结果的自动化删掉')

    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('要删除哪一条自动化？')).toBeTruthy()
    expect(screen.getByText('识别为：删除自动化')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '删除这条' }))
    expect(apiOrThrowMock).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: '确认删除' }))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(2))
    const [url, options] = apiOrThrowMock.mock.calls[1] ?? []
    expect(String(url)).toBe('/api/automations/auto-delete')
    expect((options as RequestInit).method).toBe('DELETE')
    expect(await screen.findByText('已删除「提醒我检查验收结果」')).toBeTruthy()
    expect(screen.queryByText('提醒我检查验收结果')).toBeNull()
    expect(screen.queryByText('要删除哪一条自动化？')).toBeNull()
    expect(screen.getByText('我的自动化任务')).toBeTruthy()
    expect(screen.getByText('共 0 条')).toBeTruthy()
  })

  it('空输入不触发任何动作', () => {
    render(<StartCommandBar />)
    fireEvent.click(screen.getByRole('button', { name: '开始' }))
    expect(pushMock).not.toHaveBeenCalled()
    expect(useChatStore.getState().draftInput).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
