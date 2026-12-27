// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 唯一搜索框（@ihui/ui-react/search-input）在总管域单测里的替身（2026-12-18）。
 *
 * 为什么需要：全项目搜索框已收口成「常驻搜索条 + 点击展开面板」，真正的 <input> 只在面板里，
 * 面板本体（顶部下滑 Sheet、语音入口、清空钮、ResizeObserver）由共享组件自己的单测覆盖。
 * 总管域这些用例验的是「按关键词能不能筛到条目」「Esc 能不能一键清空」这类业务行为，
 * 不该被面板开合绑架，所以退化成受控 input —— 一个替身，多处复用，避免每个用例各写一份 mock 漂开。
 *
 * 用法（每个测试文件一行）：
 *   vi.mock('@ihui/ui-react/search-input', async () => ({
 *     SearchInput: (await import('./search-input-stub')).SearchInputStub,
 *   }))
 */
import { forwardRef } from 'react'
import { X } from 'lucide-react'

type StubKeyEvent = {
  key: string
  defaultPrevented: boolean
  preventDefault: () => void
  stopPropagation: () => void
}

export interface SearchInputStubProps {
  value?: string
  onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void
  onKeyDown?: (event: StubKeyEvent) => void
  placeholder?: string
  'aria-label'?: string
  clearAriaLabel?: string
  open?: boolean
}

export const SearchInputStub = forwardRef<HTMLInputElement, SearchInputStubProps>(
  function SearchInputStub(props, ref) {
    const label = props['aria-label'] ?? props.placeholder
    const emit = (value: string) =>
      props.onChange?.({ target: { value }, currentTarget: { value } })

    return (
      <div data-search-open={props.open ? 'true' : 'false'}>
        <input
          ref={ref}
          type="search"
          value={props.value ?? ''}
          aria-label={label}
          placeholder={props.placeholder}
          onChange={(event) => emit(event.target.value)}
          onKeyDown={(event) => {
            // 共享壳把消费方的 onKeyDown 桥到原生 input（Esc 清空、Enter 提交都走这里），替身照做。
            props.onKeyDown?.({
              key: event.key,
              defaultPrevented: event.defaultPrevented,
              preventDefault: () => event.preventDefault(),
              stopPropagation: () => event.stopPropagation(),
            })
          }}
        />
        {props.value ? (
          <button
            type="button"
            aria-label={props.clearAriaLabel ?? '清空搜索'}
            onClick={() => emit('')}
          >
            <X className="h-3 w-3" aria-hidden />
          </button>
        ) : null}
      </div>
    )
  },
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
