// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  genAppPermissionManifestSchema,
  genAppSpecSchema,
  isGenAppBlockType,
  isGenAppPageKind,
} from '../types'

describe('生成式应用 AppSpec 契约', () => {
  it('接受最小合法 AppSpec，并补齐默认权限/AI 配置', () => {
    const parsed = genAppSpecSchema.parse({
      schemaVersion: 1,
      name: '暑期班报名',
      pages: [
        {
          id: 'home',
          path: '',
          title: '首页',
          kind: 'home',
          blocks: [{ id: 'hero', type: 'hero', props: { title: '暑期班' } }],
        },
      ],
      collections: [
        {
          key: 'signups',
          name: '报名',
          fields: [
            { key: 'name', name: '姓名', type: 'text', required: true },
            { key: 'phone', name: '手机号', type: 'phone', required: true },
          ],
        },
      ],
    })

    expect(parsed.permissions.visitor.submit).toBe(true)
    expect(parsed.permissions.visitor.viewOthers).toBe(false)
    expect(parsed.ai.dataAccess).toBe('aggregate')
    expect(parsed.collections[0]?.permissions.requireReview).toBe(true)
  })

  it('拒绝非法字段 key 和非法页面路径', () => {
    expect(() =>
      genAppSpecSchema.parse({
        schemaVersion: 1,
        name: '非法',
        pages: [{ id: 'p', path: '../etc', title: 'x', blocks: [] }],
        collections: [],
      }),
    ).toThrow()

    expect(() =>
      genAppSpecSchema.parse({
        schemaVersion: 1,
        name: '非法',
        pages: [{ id: 'p', path: '', title: 'x', blocks: [] }],
        collections: [{ key: 'bad-key', name: 'x', fields: [] }],
      }),
    ).toThrow()
  })

  it('权限清单校验数据范围、网络和动作', () => {
    const manifest = genAppPermissionManifestSchema.parse({
      dataScopes: [{ collection: 'signups', fields: ['name'], mode: 'read' }],
      network: { enabled: true, allowedHosts: ['api.example.com'], requireApproval: true },
      actions: ['submit', 'editOwn'],
      storage: 'asset',
    })
    expect(manifest.network.requireApproval).toBe(true)
    expect(manifest.actions).toContain('submit')
  })

  it('页面/区块类型守卫只认白名单', () => {
    expect(isGenAppPageKind('home')).toBe(true)
    expect(isGenAppPageKind('admin')).toBe(false)
    expect(isGenAppBlockType('record_list')).toBe(true)
    expect(isGenAppBlockType('iframe')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
