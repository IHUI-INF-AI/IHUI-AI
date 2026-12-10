// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join('/')}` : key,
}))

import { DataTable, type Column } from '../DataTable'

interface Row {
  id: string
  name: string
}

const columns: Column<Row>[] = [{ key: 'name', title: '名称' }]
const rows: Row[] = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, name: `行${i + 1}` }))

afterEach(cleanup)

describe('DataTable 分页与空态', () => {
  it('页码区标出当前页并支持跳页', () => {
    const onPageChange = vi.fn()
    const { getByLabelText } = render(
      <DataTable
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        pagination={{ page: 5, pageSize: 10, total: 200 }}
        onPageChange={onPageChange}
      />,
    )

    expect(getByLabelText('pageAriaLabel:5').getAttribute('aria-current')).toBe('page')
    fireEvent.click(getByLabelText('pageAriaLabel:6'))
    expect(onPageChange).toHaveBeenCalledWith(6)
  })

  it('自定义空态优先于通用「暂无数据」', () => {
    const { getByText, queryByText } = render(
      <DataTable columns={columns} data={[]} emptyState={<span>业务空态</span>} />,
    )

    expect(getByText('业务空态')).toBeTruthy()
    expect(queryByText('emptyText')).toBeNull()
  })
})
