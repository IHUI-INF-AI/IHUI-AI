// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, Text, View } from 'react-native'
import { useRoute, type RouteProp } from '@react-navigation/native'
import { getBaseUrl, getToken } from '@ihui/api-client'
import {
  flattenMindNoteOutline,
  parseMindNote,
  type MindNoteDoc,
} from '@ihui/shared/utils/mindnote-model'
import {
  boardConnectorEndpoints,
  parseBoard,
  type BoardDoc,
} from '@ihui/shared/utils/board-model'
import { parseBitable, type BitableDoc } from '@ihui/shared/utils/bitable-model'

function formatBitableCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value.map((item) => formatBitableCell(item)).filter(Boolean).join('、')
  }
  return ''
}
import NavBar from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'

type OfficeFilePreviewParams = {
  OfficeFilePreview: { fileId: string; name: string }
}

/**
 * 办公文件只读预览屏（RN 文件查看器基础设施第一屏，2026-12-29 新增）。
 *
 * 取数：GET /api/workspace/files/:id（Bearer 令牌）→ 按扩展名判型 → 复用
 * @ihui/shared 的解析器只读渲染 `.imind`（大纲）与 `.iboard`（画板）。
 */
export function OfficeFilePreviewScreen() {
  const route = useRoute<RouteProp<OfficeFilePreviewParams, 'OfficeFilePreview'>>()
  const { fileId, name } = route.params
  const [status, setStatus] = useState<'loading' | 'error' | 'done'>('loading')
  const [error, setError] = useState('')
  const [mindnote, setMindnote] = useState<MindNoteDoc | null>(null)
  const [board, setBoard] = useState<BoardDoc | null>(null)
  const [bitable, setBitable] = useState<BitableDoc | null>(null)

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    setMindnote(null)
    setBoard(null)
    setBitable(null)
    try {
      const token = getToken()
      const response = await fetch(
        `${getBaseUrl()}/api/workspace/files/${encodeURIComponent(fileId)}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: 'include',
        },
      )
      if (!response.ok) throw new Error(`加载失败（${response.status}）`)
      const text = await response.text()
      const lower = name.toLowerCase()
      if (lower.endsWith('.imind')) {
        setMindnote(parseMindNote(text))
      } else if (lower.endsWith('.iboard')) {
        setBoard(parseBoard(text))
      } else if (lower.endsWith('.ibase')) {
        setBitable(parseBitable(text))
      } else {
        throw new Error('暂不支持预览该文件类型')
      }
      setStatus('done')
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setStatus('error')
    }
  }, [fileId, name])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <View className="flex-1 bg-background">
      <NavChrome>
        <NavBar title={name} />
      </NavChrome>

      {status === 'loading' ? (
        <View className="flex-1 items-center justify-center" testID="office-file-loading">
          <ActivityIndicator />
        </View>
      ) : status === 'error' ? (
        <View className="flex-1 items-center justify-center gap-2 p-6">
          <Text className="text-center text-sm text-red-500">{error}</Text>
          <Text className="text-center text-sm text-primary" onPress={() => void load()}>
            点击重试
          </Text>
        </View>
      ) : mindnote ? (
        <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, gap: 6 }}>
          {flattenMindNoteOutline(mindnote).map(({ node, depth, hasChildren }) => (
            <View
              key={node.id}
              className="flex-row items-center gap-1"
              style={{ paddingLeft: depth * 16 }}
            >
              <Text className="text-xs text-muted-foreground">
                {depth === 0 ? '◆' : hasChildren ? '▾' : '•'}
              </Text>
              <Text className="flex-1 text-sm text-foreground">{node.text || '（空）'}</Text>
            </View>
          ))}
        </ScrollView>
      ) : board ? (
        <ScrollView className="flex-1" contentContainerStyle={{ padding: 16 }}>
          <ScrollView horizontal>
            <View
              style={{
                width: Math.max(960, ...board.elements.map((el) => el.x + el.w + 40), 0),
                height: Math.max(600, ...board.elements.map((el) => el.y + el.h + 40), 0),
              }}
            >
              {(board.connectors ?? []).map((connector) => {
                const points = boardConnectorEndpoints(board, connector)
                if (!points) return null
                const dx = points.x2 - points.x1
                const dy = points.y2 - points.y1
                const length = Math.sqrt(dx * dx + dy * dy)
                const angle = (Math.atan2(dy, dx) * 180) / Math.PI
                return (
                  <View
                    key={connector.id}
                    style={{
                      position: 'absolute',
                      left: (points.x1 + points.x2) / 2 - length / 2,
                      top: (points.y1 + points.y2) / 2,
                      width: length,
                      height: 2,
                      backgroundColor: '#94a3b8',
                      transform: [{ rotate: `${angle}deg` }],
                    }}
                  />
                )
              })}
              {board.elements.map((el) => (
                <View
                  key={el.id}
                  style={{
                    position: 'absolute',
                    left: el.x,
                    top: el.y,
                    width: el.w,
                    height: el.h,
                    ...(el.color ? { backgroundColor: el.color } : {}),
                  }}
                  className="items-center justify-center overflow-hidden rounded-md border border-border p-1"
                >
                  <Text className="text-center text-sm text-foreground" numberOfLines={3}>
                    {el.text || (el.type === 'rect' ? '' : el.type === 'note' ? '便签' : '文本')}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </ScrollView>
      ) : bitable ? (
        <ScrollView className="flex-1" contentContainerStyle={{ padding: 12 }}>
          <ScrollView horizontal>
            <View>
              {bitable.tables[0] ? (
                <>
                  <View className="flex-row border-b border-border pb-1">
                    {bitable.tables[0].fields.map((field) => (
                      <Text
                        key={field.id}
                        className="w-28 text-xs font-semibold text-foreground"
                        numberOfLines={1}
                      >
                        {field.name}
                      </Text>
                    ))}
                  </View>
                  {bitable.tables[0].records.slice(0, 100).map((record) => (
                    <View key={record.id} className="flex-row border-b border-border py-1">
                      {bitable.tables[0]!.fields.map((field) => (
                        <Text
                          key={field.id}
                          className="w-28 text-xs text-foreground"
                          numberOfLines={1}
                        >
                          {formatBitableCell(record.cells[field.id])}
                        </Text>
                      ))}
                    </View>
                  ))}
                </>
              ) : (
                <Text className="text-sm text-muted-foreground">空表格</Text>
              )}
            </View>
          </ScrollView>
          {bitable.tables.length > 1 ? (
            <Text className="mt-2 text-xs text-muted-foreground">
              仅预览第一张表（共 {bitable.tables.length} 张表）
            </Text>
          ) : null}
        </ScrollView>
      ) : (
        <View className="flex-1 items-center justify-center p-6">
          <Text className="text-sm text-muted-foreground">暂不支持预览该文件类型</Text>
        </View>
      )}
    </View>
  )
}