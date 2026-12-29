import { describe, expect, it } from 'vitest'
import { poolKeyPrefix } from '../src/services/relay-account-shared-state'

describe('relay 号池 Redis 键前缀', () => {
  it('未配置时保持原键空间 relay:pool:', () => {
    expect(poolKeyPrefix('')).toBe('relay:pool:')
    expect(poolKeyPrefix('   ')).toBe('relay:pool:')
  })

  it('独立评测实例可隔离到自有前缀，自动补冒号', () => {
    expect(poolKeyPrefix('relay:pool:eval18815:')).toBe('relay:pool:eval18815:')
    expect(poolKeyPrefix('relay:pool:eval18815')).toBe('relay:pool:eval18815:')
  })
})