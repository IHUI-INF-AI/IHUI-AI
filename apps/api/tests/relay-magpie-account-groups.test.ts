// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  addMagpieAccountGroup,
  listMagpieAccountGroups,
  removeMagpieAccountGroup,
  renameMagpieAccountGroup,
  setMagpieAccountGroup,
} from '../src/services/relay-magpie-account-groups.js'
import {
  readRoutingGroupOrder,
  writeRoutingGroupOrder,
} from '../src/services/relay-magpie-routing-order.js'

let dir = ''
let previous = ''

beforeAll(async () => {
  previous = process.env.IHUI_MAGPIE_ADMIN_DIR ?? ''
  dir = await fs.mkdtemp(path.join(tmpdir(), 'magpie-admin-test-'))
  process.env.IHUI_MAGPIE_ADMIN_DIR = dir
})

afterAll(async () => {
  if (previous) process.env.IHUI_MAGPIE_ADMIN_DIR = previous
  else delete process.env.IHUI_MAGPIE_ADMIN_DIR
  await fs.rm(dir, { recursive: true, force: true })
})

describe('Magpie 账号分组与路由组排序存储', () => {
  it('add/list/set/rename/remove 完整生命周期与去重', async () => {
    expect(await listMagpieAccountGroups()).toEqual([])
    const added = await addMagpieAccountGroup({ name: '@工作 组', accounts: 'a1, a2 a1' })
    expect(added.name).toBe('工作 组')
    expect(added.accounts).toEqual(['a1', 'a2'])

    await expect(
      addMagpieAccountGroup({ name: '工作 组', accounts: ['a3'] }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'account_group_exists',
    })
    await expect(addMagpieAccountGroup({ name: '空组', accounts: [] })).rejects.toMatchObject({
      statusCode: 400,
      code: 'invalid_accounts',
    })
    await expect(addMagpieAccountGroup({ name: '..bad', accounts: ['a1'] })).rejects.toMatchObject({
      statusCode: 400,
      code: 'invalid_group_name',
    })

    const set = await setMagpieAccountGroup({ name: '工作 组', accounts: ['b1', 'b2'] })
    expect(set.accounts).toEqual(['b1', 'b2'])
    expect(set.createdAt).toBe(added.createdAt)

    const renamed = await renameMagpieAccountGroup({ from: '工作 组', to: '主力组' })
    expect(renamed.name).toBe('主力组')
    expect(renamed.accounts).toEqual(['b1', 'b2'])

    const list = await listMagpieAccountGroups()
    expect(list.map((g) => g.name)).toEqual(['主力组'])

    expect(await removeMagpieAccountGroup('主力组')).toEqual({ name: '主力组', removed: true })
    await expect(removeMagpieAccountGroup('主力组')).rejects.toMatchObject({
      statusCode: 404,
      code: 'account_group_not_found',
    })
  })

  it('路由组展示排序可写入并去重读取', async () => {
    expect(await readRoutingGroupOrder()).toEqual([])
    expect(await writeRoutingGroupOrder(['b', 'a', 'b', ' '])).toEqual(['b', 'a'])
    expect(await readRoutingGroupOrder()).toEqual(['b', 'a'])
  })
})
