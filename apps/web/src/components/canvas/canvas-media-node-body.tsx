// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Image as ImageIcon, Music, Video } from 'lucide-react'
import { Input, Textarea } from '@ihui/ui-react'
import type { CanvasNode } from '@ihui/shared/canvas'
import { useCanvasWorkbench } from './canvas-context'

function useNodeField(node: CanvasNode, field: 'text' | 'prompt' | 'url') {
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  const value = String(node.data[field] ?? '')
  const onChange = React.useCallback(
    (next: string) => store.setNodeData(node.id, { [field]: next }, { history: false }),
    [store, node.id, field],
  )
  return { value, onChange, beginEdit, endEdit }
}

function MediaPlaceholder({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-md bg-muted/50 text-size-caption text-muted-foreground">
      {icon}
      <span>{text}</span>
    </div>
  )
}

/** 媒体节点正文:文本/脚本/图片/视频/音频的跨端同构编辑面 */
export function CanvasMediaNodeBody({ node }: { node: CanvasNode }) {
  const text = useNodeField(node, 'text')
  const prompt = useNodeField(node, 'prompt')
  const url = useNodeField(node, 'url')

  if (node.type === 'text' || node.type === 'script') {
    return (
      <div className="nodrag nopan nowheel flex h-full min-h-0 flex-col">
        <Textarea
          value={text.value}
          onChange={(e) => text.onChange(e.target.value)}
          onFocus={text.beginEdit}
          onBlur={text.endEdit}
          placeholder={node.type === 'script' ? '写下剧本、分镜提纲…' : '写下文字内容或提示词…'}
          className="h-full min-h-0 flex-1 resize-none border-0 bg-transparent p-0 text-label leading-relaxed shadow-none focus-visible:ring-0"
        />
      </div>
    )
  }

  const isImage = node.type === 'image'
  const isVideo = node.type === 'video'
  const isAudio = node.type === 'audio'

  return (
    <div className="nodrag nopan nowheel flex h-full min-h-0 flex-col gap-2">
      <div className="flex min-h-16 flex-1 overflow-hidden rounded-md bg-muted/40">
        {isImage &&
          (url.value ? (
            <div
              role="img"
              aria-label={node.title}
              className="h-full w-full bg-cover bg-center"
              style={{ backgroundImage: `url("${url.value.replace(/"/g, '%22')}")` }}
            />
          ) : (
            <MediaPlaceholder icon={<ImageIcon className="h-5 w-5" />} text="填入图片地址即预览" />
          ))}
        {isVideo &&
          (url.value ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video src={url.value} controls className="h-full w-full bg-black object-contain" />
          ) : (
            <MediaPlaceholder icon={<Video className="h-5 w-5" />} text="填入视频地址即预览" />
          ))}
        {isAudio && (
          <div className="flex w-full items-center gap-2 p-2">
            <Music className="h-4 w-4 shrink-0 text-muted-foreground" />
            {url.value ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <audio src={url.value} controls className="w-full" />
            ) : (
              <span className="text-size-caption text-muted-foreground">填入音频地址即播放</span>
            )}
          </div>
        )}
      </div>
      <Input
        value={prompt.value}
        onChange={(e) => prompt.onChange(e.target.value)}
        onFocus={prompt.beginEdit}
        onBlur={prompt.endEdit}
        placeholder="画面 / 声音描述"
        className="h-7 text-size-caption"
      />
      <Input
        value={url.value}
        onChange={(e) => url.onChange(e.target.value)}
        onFocus={url.beginEdit}
        onBlur={url.endEdit}
        placeholder="素材地址 https://…"
        className="h-7 text-size-caption"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
