// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代码生成器路由测试。
 *
 * db 以链式 thenable builder mock:
 *   - db.select() 按调用顺序消费 selectQueue
 *   - db.insert().returning() 消费 insertQueue,insertCalls 记录 values
 *   - db.execute() 消费 executeQueue(模拟 information_schema 查询结果)
 *   - db.delete().where() 记录 deleteCalls,并同形支持 await 与 .returning()(库确认集合)
 * requireAdmin 直接放行。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async () => {}),
  requireAuth: vi.fn(async () => {}),
  requirePermission: vi.fn(() => vi.fn(async () => {})),
  requireAnyPermission: vi.fn(() => vi.fn(async () => {})),
}))

const {
  selectQueue,
  insertQueue,
  updateQueue,
  executeQueue,
  pushSelect,
  pushInsertReturning,
  pushUpdateReturning,
  pushExecute,
  resetQueues,
  insertCalls,
  updateCalls,
  deleteCalls,
} = vi.hoisted(() => {
  const selectQueue: Array<unknown[] | Error> = []
  const insertQueue: Array<unknown[]> = []
  const updateQueue: Array<unknown[]> = []
  const executeQueue: Array<unknown[] | Error> = []
  const insertCalls: Array<{ values: unknown }> = []
  const updateCalls: Array<{ values: unknown }> = []
  const deleteCalls: Array<unknown> = []
  return {
    selectQueue,
    insertQueue,
    updateQueue,
    executeQueue,
    insertCalls,
    updateCalls,
    deleteCalls,
    pushSelect: (r: unknown[] | Error) => selectQueue.push(r),
    pushInsertReturning: (r: unknown[]) => insertQueue.push(r),
    pushUpdateReturning: (r: unknown[]) => updateQueue.push(r),
    pushExecute: (r: unknown[] | Error) => executeQueue.push(r),
    resetQueues: () => {
      selectQueue.length = 0
      insertQueue.length = 0
      updateQueue.length = 0
      executeQueue.length = 0
      insertCalls.length = 0
      updateCalls.length = 0
      deleteCalls.length = 0
    },
  }
})

vi.mock('../../db/index.js', () => {
  const makeSelectBuilder = (): Record<string, unknown> => {
    const builder: Record<string, unknown> = {
      from: () => builder,
      innerJoin: () => builder,
      leftJoin: () => builder,
      where: () => builder,
      groupBy: () => builder,
      orderBy: () => builder,
      limit: () => builder,
      offset: () => builder,
      then(onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
        const queued = selectQueue.shift() ?? []
        const p = queued instanceof Error ? Promise.reject(queued) : Promise.resolve(queued)
        return p.then(onFulfilled, onRejected)
      },
    }
    return builder
  }

  const makeInsertChain = () => {
    const chain: Record<string, unknown> = {
      values: (values: unknown) => {
        insertCalls.push({ values })
        return chain
      },
      returning: () => Promise.resolve(insertQueue.shift() ?? []),
      then(onFulfilled?: (v: unknown) => unknown) {
        return Promise.resolve([]).then(onFulfilled)
      },
    }
    return chain
  }

  const dbMock = {
    select: () => makeSelectBuilder(),
    insert: () => makeInsertChain(),
    update: () => {
      const chain: Record<string, unknown> = {
        set: (values: unknown) => {
          updateCalls.push({ values })
          return chain
        },
        where: () => chain,
        returning: () => Promise.resolve(updateQueue.shift() ?? []),
      }
      return chain
    },
    delete: (target: unknown) => ({
      where: () => {
        deleteCalls.push(target)
        // 本文件的 DELETE 端点已从自报 `deleted: true` 改成 `.returning({…}) → removed.length > 0`
        // (库确认)。真实 drizzle 的 `where()` 产物**既可 await 也可再 .returning()**,所以夹具
        // 必须同时给出这两侧:只给 await 就是夹具比真库更弱,而被测代码依赖的正是更强的那一侧。
        // 行内容不被消费(路由只读 .length),但**基数必须非零** —— 返回 `[]` 等于让夹具宣称
        // "库里没有这行",那正是旧代码谎报 deleted:true 时被 mock 掩盖掉、测试却跟着点头的形状。
        const removedRows = [{ tableId: 't-1' }]
        return {
          returning: () => Promise.resolve(removedRows),
          then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
            Promise.resolve(removedRows).then(resolve, reject),
        }
      },
    }),
    execute: () => {
      const queued = executeQueue.shift() ?? []
      const p = queued instanceof Error ? Promise.reject(queued) : Promise.resolve(queued)
      return p
    },
    transaction: (cb: (tx: unknown) => Promise<unknown>) => Promise.resolve(cb(dbMock)),
  }
  return { db: dbMock, dbRead: dbMock, dbClient: {} }
})

import { genTableRoutes } from '../gen-table.js'

// ─────────────────────────────────────────────────────────────
// 测试数据
// ─────────────────────────────────────────────────────────────

function makeGenTableRow(overrides: Record<string, unknown> = {}) {
  return {
    tableId: 1,
    tableName: 'sys_user',
    tableComment: '系统用户',
    subTableName: null,
    subTableFkName: null,
    className: 'SysUser',
    tplCategory: 'crud',
    tplWebType: 'tailwind',
    packageName: 'com.ihui.sys',
    moduleName: 'sys',
    businessName: 'user',
    functionName: '系统用户',
    functionAuthor: 'ihui',
    genType: '0',
    genPath: null,
    options: null,
    createBy: 'system',
    createTime: new Date(),
    updateBy: 'system',
    updateTime: new Date(),
    remark: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

function makeColumnRow(overrides: Record<string, unknown> = {}) {
  return {
    columnId: 1,
    tableId: 1,
    columnName: 'id',
    columnComment: '主键',
    columnType: 'int8',
    javaType: 'Long',
    javaField: 'id',
    isPk: '1',
    isIncrement: '1',
    isRequired: '1',
    isInsert: '1',
    isEdit: '1',
    isList: '1',
    isQuery: '0',
    queryType: 'EQ',
    htmlType: 'number',
    dictType: '',
    sort: 1,
    createBy: 'system',
    createTime: new Date(),
    updateBy: 'system',
    updateTime: new Date(),
    remark: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

// information_schema.columns 模拟(system_user 表)
const SYS_USER_COLUMNS = [
  {
    column_name: 'id',
    data_type: 'bigint',
    is_nullable: 'NO',
    column_default: null,
    column_comment: '主键',
  },
  {
    column_name: 'username',
    data_type: 'character varying',
    is_nullable: 'NO',
    column_default: null,
    column_comment: '用户名',
  },
  {
    column_name: 'nickname',
    data_type: 'character varying',
    is_nullable: 'YES',
    column_default: null,
    column_comment: '昵称',
  },
  {
    column_name: 'created_at',
    data_type: 'timestamp with time zone',
    is_nullable: 'NO',
    column_default: 'now()',
    column_comment: '创建时间',
  },
]

describe('代码生成器路由', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    app.setErrorHandler((error, _request, reply) => {
      const err = error as Error & { statusCode?: number }
      const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500
      reply.status(statusCode).send({ code: statusCode, message: err.message || '服务器错误' })
    })
    await app.register(genTableRoutes, { prefix: '/gen-table' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    resetQueues()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('POST /gen-table/import', () => {
    it('从 mock 的 information_schema 建表 + 列', async () => {
      pushSelect([]) // 无已导入记录
      pushExecute(SYS_USER_COLUMNS)
      pushExecute([{ column_name: 'id' }]) // 真实 PK 约束查询（round 5 加的，测试夹具需同步）
      pushInsertReturning([makeGenTableRow()]) // gen_table 插入返回
      pushInsertReturning([]) // gen_table_column 插入返回

      const res = await app.inject({
        method: 'POST',
        url: '/gen-table/import',
        payload: { tableName: 'sys_user', tableComment: '系统用户' },
      })

      expect(res.statusCode).toBe(200)
      expect(res.json().data).toMatchObject({ tableId: 1, tableName: 'sys_user', columnCount: 4 })

      // gen_table 插入:命名转换正确
      const tableInsert = insertCalls[0]?.values as Record<string, unknown>
      expect(tableInsert).toMatchObject({
        tableName: 'sys_user',
        tableComment: '系统用户',
        className: 'SysUser',
        moduleName: 'sys',
        businessName: 'user',
        functionName: '系统用户',
        packageName: 'com.ihui.sys',
        tplCategory: 'crud',
      })

      // gen_table_column 批量插入:4 列
      const columnInsert = insertCalls[1]?.values as Array<Record<string, unknown>>
      expect(columnInsert).toHaveLength(4)
      const idCol = columnInsert.find((c) => c.columnName === 'id')
      expect(idCol).toMatchObject({
        isPk: '1',
        isIncrement: '1',
        isRequired: '1',
        htmlType: 'number',
        javaType: 'Long',
        sort: 1,
      })
      const usernameCol = columnInsert.find((c) => c.columnName === 'username')
      expect(usernameCol).toMatchObject({
        isPk: '0',
        isRequired: '1',
        columnType: 'varchar',
        htmlType: 'input',
        javaField: 'username',
        sort: 2,
      })
      const createdAtCol = columnInsert.find((c) => c.columnName === 'created_at')
      expect(createdAtCol).toMatchObject({
        htmlType: 'datetime',
        javaField: 'createdAt',
        javaType: 'Date',
        sort: 4,
      })
    })

    it('已导入的表重复导入返回 409', async () => {
      pushSelect([makeGenTableRow()])
      const res = await app.inject({
        method: 'POST',
        url: '/gen-table/import',
        payload: { tableName: 'sys_user' },
      })
      expect(res.statusCode).toBe(409)
      expect(insertCalls).toHaveLength(0)
    })

    it('information_schema 无该表返回 404', async () => {
      pushSelect([])
      pushExecute([])
      const res = await app.inject({
        method: 'POST',
        url: '/gen-table/import',
        payload: { tableName: 'not_exist_table' },
      })
      expect(res.statusCode).toBe(404)
    })

    it('缺少 tableName 返回 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/gen-table/import',
        payload: { tableComment: 'x' },
      })
      expect(res.statusCode).toBe(400)
    })
  })

  describe('GET /gen-table/tables', () => {
    it('分页返回已导入表列表', async () => {
      pushSelect([{ count: 1 }])
      pushSelect([makeGenTableRow()])

      const res = await app.inject({ method: 'GET', url: '/gen-table/tables?page=1&pageSize=10' })

      expect(res.statusCode).toBe(200)
      const { data } = res.json()
      expect(data.total).toBe(1)
      expect(data.list).toHaveLength(1)
      expect(data.list[0].tableName).toBe('sys_user')
    })
  })

  describe('GET /gen-table/tables/:id 详情', () => {
    it('返回表信息与列列表', async () => {
      pushSelect([makeGenTableRow()])
      pushSelect([makeColumnRow(), makeColumnRow({ columnId: 2, columnName: 'username' })])
      pushExecute([{ column_name: 'id', column_default: null }])
      pushSelect([])

      const res = await app.inject({ method: 'GET', url: '/gen-table/tables/1' })

      expect(res.statusCode).toBe(200)
      const { data } = res.json()
      expect(data.table.tableName).toBe('sys_user')
      expect(data.columns).toHaveLength(2)
      expect(data.columns[0].isPk).toBe('1')
      expect(data.readOnly).toBe(false)
    })

    it('不存在的记录返回 404', async () => {
      pushSelect([])
      const res = await app.inject({ method: 'GET', url: '/gen-table/tables/999' })
      expect(res.statusCode).toBe(404)
    })
  })

  describe('PATCH /gen-table/tables/:id/options 只读保护', () => {
    it('保留原有 options 并写入 readOnly=true', async () => {
      pushSelect([makeGenTableRow({ options: JSON.stringify({ keep: 'x' }) })])

      const patch = await app.inject({
        method: 'PATCH',
        url: '/gen-table/tables/1/options',
        payload: { readOnly: true },
      })
      expect(patch.statusCode).toBe(200)
      expect(patch.json().data).toMatchObject({ tableId: 1, readOnly: true })
      const update = updateCalls[0]?.values as Record<string, unknown>
      expect(update.options).toBe(JSON.stringify({ keep: 'x', readOnly: true }))
    })
  })

  describe('GET /gen-table/tables/:id/audit 最近写入', () => {
    it('按 URL 归因返回操作者、状态码与改动字段，不返回参数值', async () => {
      pushSelect([makeGenTableRow({ tableName: 'e2e_gen_shift' })])
      pushSelect([
        {
          id: 'audit-1',
          action: 'POST',
          resourceId: null,
          userId: 'u-1',
          username: 'admin',
          nickname: '管理员',
          details: {
            url: '/api/gen-data/e2e_gen_shift',
            statusCode: 201,
            params: { title: 'E2E 早班', start_time: '08:30:00' },
          },
          createdAt: new Date('2026-11-27T06:00:00.000Z'),
        },
      ])

      const res = await app.inject({ method: 'GET', url: '/gen-table/tables/1/audit?limit=5' })

      expect(res.statusCode).toBe(200)
      const { data } = res.json()
      expect(data.tableName).toBe('e2e_gen_shift')
      expect(data.list).toHaveLength(1)
      expect(data.list[0]).toMatchObject({
        action: 'POST',
        actor: '管理员',
        statusCode: 201,
        changedFields: ['title', 'start_time'],
      })
      expect(data.list[0]).not.toHaveProperty('params')
    })

    it('表不存在返回 404，无审计记录返回空数组', async () => {
      pushSelect([])
      const missing = await app.inject({ method: 'GET', url: '/gen-table/tables/999/audit' })
      expect(missing.statusCode).toBe(404)

      resetQueues()
      pushSelect([makeGenTableRow({ tableName: 'e2e_gen_shift' })])
      pushSelect([])
      const empty = await app.inject({ method: 'GET', url: '/gen-table/tables/1/audit' })
      expect(empty.statusCode).toBe(200)
      expect(empty.json().data.list).toEqual([])
    })
  })

  describe('GET /gen-table/tables/by-name/:tableName 按名查详情', () => {
    it('表名大小写归一后返回表信息与列列表', async () => {
      pushSelect([makeGenTableRow()])
      pushSelect([makeColumnRow(), makeColumnRow({ columnId: 2, columnName: 'username' })])
      pushExecute([{ column_name: 'id', column_default: null }])
      pushSelect([])

      const res = await app.inject({ method: 'GET', url: '/gen-table/tables/by-name/SYS_USER' })

      expect(res.statusCode).toBe(200)
      const { data } = res.json()
      expect(data.table.tableName).toBe('sys_user')
      expect(data.columns.map((column: { columnName: string }) => column.columnName)).toEqual([
        'id',
        'username',
      ])
    })

    it('返回真实默认值，并把列名命中的字典映射成候选值', async () => {
      pushSelect([makeGenTableRow()])
      pushSelect([
        makeColumnRow({
          columnName: 'status',
          columnComment: '状态',
          columnType: 'varchar',
          isPk: '0',
          dictType: '',
        }),
      ])
      pushExecute([{ column_name: 'status', column_default: "'active'::character varying" }])
      pushSelect([
        { dictType: 'status', dictValue: 'active', dictLabel: '启用' },
        { dictType: 'status', dictValue: 'paused', dictLabel: '暂停' },
      ])

      const res = await app.inject({
        method: 'GET',
        url: '/gen-table/tables/by-name/sys_user',
      })

      expect(res.statusCode).toBe(200)
      const { data } = res.json()
      expect(data.columns[0]).toMatchObject({
        columnName: 'status',
        dictType: 'status',
        columnDefault: "'active'::character varying",
      })
      expect(data.dictionaries.status).toEqual([
        { value: 'active', label: '启用' },
        { value: 'paused', label: '暂停' },
      ])
    })

    it('列名命中但默认值对不上字典时，不强行映射', async () => {
      pushSelect([makeGenTableRow()])
      pushSelect([
        makeColumnRow({
          columnName: 'status',
          columnType: 'varchar',
          isPk: '0',
          dictType: '',
        }),
      ])
      pushExecute([{ column_name: 'status', column_default: "'0'::character varying" }])
      pushSelect([
        { dictType: 'status', dictValue: 'active', dictLabel: '启用' },
        { dictType: 'status', dictValue: 'paused', dictLabel: '暂停' },
      ])

      const res = await app.inject({
        method: 'GET',
        url: '/gen-table/tables/by-name/sys_user',
      })

      expect(res.statusCode).toBe(200)
      const { data } = res.json()
      expect(data.columns[0].dictType).toBe('')
      expect(data.dictionaries).toEqual({})
    })

    it('未导入的表名返回 404，并给出表名', async () => {
      pushSelect([])
      const res = await app.inject({ method: 'GET', url: '/gen-table/tables/by-name/not_imported' })
      expect(res.statusCode).toBe(404)
      expect(res.json().message ?? res.json().error).toContain('not_imported')
    })
  })

  describe('PATCH /gen-table/tables/:id/columns/:columnId', () => {
    it('保存列字典类型，并写入 updateBy/updateTime', async () => {
      pushSelect([
        makeColumnRow({ columnId: 17, tableId: 3, columnName: 'status', columnType: 'varchar' }),
      ])
      pushUpdateReturning([
        makeColumnRow({
          columnId: 17,
          tableId: 3,
          columnName: 'status',
          columnType: 'varchar',
          dictType: 'e2e_gen_widget_status',
        }),
      ])

      const res = await app.inject({
        method: 'PATCH',
        url: '/gen-table/tables/3/columns/17',
        payload: { dictType: 'e2e_gen_widget_status', isQuery: '1' },
      })

      expect(res.statusCode).toBe(200)
      expect(res.json().data.column).toMatchObject({
        columnId: 17,
        dictType: 'e2e_gen_widget_status',
      })
      expect(updateCalls[0]?.values).toMatchObject({
        dictType: 'e2e_gen_widget_status',
        isQuery: '1',
        updateBy: 'system',
      })
    })

    it('不支持修改表结构字段：未知字段被拒 400', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/gen-table/tables/3/columns/17',
        payload: { columnName: 'hacked', columnType: 'text' },
      })

      expect(res.statusCode).toBe(400)
      expect(updateCalls).toHaveLength(0)
    })

    it('列不属于该表返回 404，且不执行更新', async () => {
      pushSelect([])

      const res = await app.inject({
        method: 'PATCH',
        url: '/gen-table/tables/3/columns/99',
        payload: { dictType: 'status' },
      })

      expect(res.statusCode).toBe(404)
      expect(updateCalls).toHaveLength(0)
    })
  })

  describe('POST /gen-table/tables/:id/generate', () => {
    it('生成代码包含 imports 与 GET/POST/PATCH/DELETE 与 zod 占位', async () => {
      pushSelect([makeGenTableRow()])
      pushSelect([
        makeColumnRow(),
        makeColumnRow({
          columnId: 2,
          columnName: 'username',
          columnComment: '用户名',
          javaField: 'username',
        }),
        makeColumnRow({
          columnId: 3,
          columnName: 'nickname',
          columnComment: '昵称',
          javaField: 'nickname',
        }),
      ])

      const res = await app.inject({ method: 'POST', url: '/gen-table/tables/1/generate' })

      expect(res.statusCode).toBe(200)
      const { data } = res.json()
      expect(data.language).toBe('typescript')
      expect(data.filename).toBe('sys/user.routes.ts')
      expect(data.code).toContain('import')
      expect(data.code).toContain('zod')
      expect(data.code).toContain('server.get')
      expect(data.code).toContain('server.post')
      expect(data.code).toContain('server.patch')
      expect(data.code).toContain('server.delete')
      expect(data.code).toContain('username: z.string().optional()')
      expect(data.code).toContain('系统用户')
    })

    it('不存在的记录返回 404', async () => {
      pushSelect([])
      const res = await app.inject({ method: 'POST', url: '/gen-table/tables/999/generate' })
      expect(res.statusCode).toBe(404)
    })
  })

  describe('DELETE /gen-table/tables/:id', () => {
    it('删除 gen_table 与 gen_table_column 记录', async () => {
      const res = await app.inject({ method: 'DELETE', url: '/gen-table/tables/1' })

      expect(res.statusCode).toBe(200)
      expect(res.json().data).toEqual({ deleted: true })
      expect(deleteCalls).toHaveLength(2)
    })

    it('非法 id 返回 400', async () => {
      const res = await app.inject({ method: 'DELETE', url: '/gen-table/tables/abc' })
      expect(res.statusCode).toBe(400)
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
