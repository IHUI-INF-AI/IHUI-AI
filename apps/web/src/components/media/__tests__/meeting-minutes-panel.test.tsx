// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { fetchApiMock, fetchRawMock, downloadBlobMock, toastSuccessMock, toastErrorMock, sttMock } =
  vi.hoisted(() => ({
    fetchApiMock: vi.fn(),
    fetchRawMock: vi.fn(),
    downloadBlobMock: vi.fn(),
    toastSuccessMock: vi.fn(),
    toastErrorMock: vi.fn(),
    sttMock: vi.fn(),
  }))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, fetchApi: fetchApiMock, fetchRaw: fetchRawMock }
})
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
vi.mock('@/components/common', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
}))
vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, voiceSttFromBlob: (...args: unknown[]) => sttMock(...args) }
})
vi.mock('@/stores/auth-store', () => ({
  useWebAuthStore: (selector: (state: { token: string | null }) => unknown) =>
    selector({ token: 'test-token' }),
}))
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur)
        cur = (cur as Record<string, unknown>)[part]
      else return `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : `${ns}.${key}`
  }
  return {
    useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) => {
      const tpl = lookup(ns, key)
      return values
        ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
        : tpl
    },
  }
})

import { MeetingMinutesPanel } from '../meeting-minutes-panel'

const MINUTES = {
  title: '产品周会',
  overview: '确认了发布节奏和上线前任务。',
  speakers: [{ name: '张三', role: '测试负责人', points: ['周四前补齐回归用例'] }],
  topics: [
    {
      heading: '发布节奏',
      timeRange: '00:05-12:30',
      summary: '确定周五灰度、下周一全量。',
      points: ['周五灰度发布', '下周一全量'],
    },
  ],
  decisions: ['按既定节奏发布'],
  actionItems: [{ task: '补齐回归用例', owner: '张三', dueDate: '周四' }],
  risks: ['灰度监控尚未接入'],
}

function minutesResponse() {
  return {
    success: true,
    data: {
      minutes: MINUTES,
      model: 'test-model',
      usage: null,
      extractedChars: 128,
      truncated: false,
    },
  }
}

afterEach(() => {
  cleanup()
  fetchApiMock.mockReset()
  fetchRawMock.mockReset()
  downloadBlobMock.mockReset()
  toastSuccessMock.mockReset()
  toastErrorMock.mockReset()
  sttMock.mockReset()
})

describe('MeetingMinutesPanel', () => {
  it('会议文档上传后展示结构化纪要，并可导出 Word', async () => {
    fetchApiMock.mockResolvedValueOnce(minutesResponse())
    fetchRawMock.mockResolvedValueOnce(new Blob(['PK-docx'], { type: 'application/octet-stream' }))
    const file = new File(['会议文字'], '周会记录.txt', { type: 'text/plain' })

    render(<MeetingMinutesPanel file={file} name="周会记录.txt" onClose={() => undefined} />)

    fireEvent.change(screen.getByTestId('meeting-minutes-title'), {
      target: { value: '产品周会' },
    })
    fireEvent.click(screen.getByTestId('meeting-minutes-start'))

    expect(await screen.findByTestId('meeting-minutes-result')).toBeTruthy()
    expect(screen.getByText('产品周会')).toBeTruthy()
    expect(screen.getByTestId('meeting-minutes-speakers').textContent).toContain('张三')
    expect(screen.getByTestId('meeting-minutes-speakers').textContent).toContain('测试负责人')
    expect(screen.getByText('周四前补齐回归用例')).toBeTruthy()
    expect(screen.getByText('00:05-12:30')).toBeTruthy()
    expect(screen.getByText('确定周五灰度、下周一全量。')).toBeTruthy()
    expect(screen.getByText('周五灰度发布')).toBeTruthy()
    expect(screen.getByText('补齐回归用例')).toBeTruthy()
    expect(screen.getByText('负责人：张三')).toBeTruthy()
    expect(screen.getByText('截止：周四')).toBeTruthy()
    expect(toastErrorMock).not.toHaveBeenCalled()

    const [url, options] = fetchApiMock.mock.calls[0] as [string, { body: FormData }]
    expect(url).toBe('/api/office/minutes')
    expect(options.body).toBeInstanceOf(FormData)
    expect(options.body.get('title')).toBe('产品周会')
    expect(options.body.get('file')).toBeTruthy()

    fireEvent.click(screen.getByTestId('meeting-minutes-export'))
    await waitFor(() =>
      expect(downloadBlobMock).toHaveBeenCalledWith(expect.any(Blob), '产品周会.docx'),
    )
    expect(fetchRawMock).toHaveBeenCalledWith(
      '/api/office/minutes/docx',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(toastSuccessMock).toHaveBeenCalled()
  })

  it('会议录音先转写再生成纪要，并保留转写文本可查看', async () => {
    sttMock.mockResolvedValueOnce('今天确认周五灰度发布，张三周四前补齐回归用例。')
    fetchApiMock.mockResolvedValueOnce(minutesResponse())
    const file = new File(['audio-bytes'], '周会录音.m4a', { type: 'audio/mp4' })

    render(<MeetingMinutesPanel file={file} name="周会录音.m4a" onClose={() => undefined} />)
    fireEvent.click(screen.getByTestId('meeting-minutes-start'))

    expect(await screen.findByTestId('meeting-minutes-result')).toBeTruthy()
    const sttArg = (
      sttMock.mock.calls[0] as Array<{ filename?: string; language?: string; token?: string }>
    )[0]!
    expect(sttArg.filename).toBe('周会录音.m4a')
    expect(sttArg.language).toBe('')
    expect(sttArg.token).toBe('test-token')

    const [url, options] = fetchApiMock.mock.calls[0] as [string, { body: string }]
    expect(url).toBe('/api/office/minutes')
    const sent = JSON.parse(options.body) as { transcript: string; title?: string }
    expect(sent.transcript).toContain('周五灰度发布')
    expect(sent.title).toBeUndefined()
    expect(screen.getByTestId('meeting-minutes-transcript').textContent).toContain('周五灰度发布')
  })

  it('转写服务返回失败文本时明确报错，不把诊断文本当会议内容', async () => {
    sttMock.mockResolvedValueOnce('[STT 失败] 模型未安装')
    const file = new File(['audio-bytes'], '周会录音.m4a', { type: 'audio/mp4' })

    render(<MeetingMinutesPanel file={file} name="周会录音.m4a" onClose={() => undefined} />)
    fireEvent.click(screen.getByTestId('meeting-minutes-start'))

    expect((await screen.findByTestId('meeting-minutes-error')).textContent).toContain(
      '录音转写失败',
    )
    expect(fetchApiMock).not.toHaveBeenCalled()
  })

  it('不支持的图片类型给出明确说明，不发起请求', () => {
    const file = new File(['img'], '海报.png', { type: 'image/png' })
    render(<MeetingMinutesPanel file={file} name="海报.png" onClose={() => undefined} />)
    expect(screen.getByTestId('meeting-minutes-panel').textContent).toContain('暂不支持')
    expect(fetchApiMock).not.toHaveBeenCalled()
    expect(sttMock).not.toHaveBeenCalled()
  })

  it('行动项确认提醒时间后写入总管待办，并显示查看入口', async () => {
    const futureMinutes = {
      ...MINUTES,
      actionItems: [{ task: '提交发布说明', owner: '李四', dueDate: '2099-12-31' }],
    }
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        minutes: futureMinutes,
        model: 'test-model',
        usage: null,
        extractedChars: 64,
        truncated: false,
      },
    })
    fetchApiMock.mockResolvedValueOnce({ success: true, data: { taskId: 'task-1' } })
    const file = new File(['会议文字'], '周会记录.txt', { type: 'text/plain' })

    render(<MeetingMinutesPanel file={file} name="周会记录.txt" onClose={() => undefined} />)
    fireEvent.click(screen.getByTestId('meeting-minutes-start'))
    await screen.findByTestId('meeting-minutes-result')

    fireEvent.click(screen.getByTestId('meeting-minutes-todo-0'))
    const input = screen.getByTestId('meeting-minutes-todo-at-0') as HTMLInputElement
    expect(input.value).toBe('2099-12-31T09:00')
    fireEvent.click(screen.getByTestId('meeting-minutes-todo-confirm-0'))

    expect(await screen.findByTestId('meeting-minutes-todo-done-0')).toBeTruthy()
    const [url, options] = fetchApiMock.mock.calls[1] as [
      string,
      { method: string; headers: Record<string, string>; body: string },
    ]
    expect(url).toBe('/api/master/schedule')
    expect(options.method).toBe('POST')
    expect(options.headers['Content-Type']).toBe('application/json')
    const payload = JSON.parse(options.body) as { title: string; text: string; at: string }
    expect(payload.title).toBe('待办：提交发布说明')
    expect(payload.text).toContain('【会议待办】提交发布说明')
    expect(payload.text).toContain('负责人：李四')
    expect(payload.text).toContain('会议纪要《产品周会》')
    expect(payload.at).toBe(new Date('2099-12-31T09:00').toISOString())
    expect(toastSuccessMock).toHaveBeenCalledWith('已加入总管待办')
  })

  it('提醒时间已经过去时留在原地提示，不调用待办接口', async () => {
    fetchApiMock.mockResolvedValueOnce(minutesResponse())
    const file = new File(['会议文字'], '周会记录.txt', { type: 'text/plain' })

    render(<MeetingMinutesPanel file={file} name="周会记录.txt" onClose={() => undefined} />)
    fireEvent.click(screen.getByTestId('meeting-minutes-start'))
    await screen.findByTestId('meeting-minutes-result')

    fireEvent.click(screen.getByTestId('meeting-minutes-todo-0'))
    fireEvent.change(screen.getByTestId('meeting-minutes-todo-at-0'), {
      target: { value: '2020-01-01T09:00' },
    })
    fireEvent.click(screen.getByTestId('meeting-minutes-todo-confirm-0'))

    expect((await screen.findByTestId('meeting-minutes-todo-error')).textContent).toContain(
      '提醒时间要晚于现在',
    )
    expect(fetchApiMock).toHaveBeenCalledTimes(1)
  })
})
