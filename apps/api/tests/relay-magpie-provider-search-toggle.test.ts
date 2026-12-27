import { describe, expect, it } from 'vitest'
import { resolveProviderSearchSetting } from '../src/services/relay-magpie-admin-providers.js'

describe('provider search toggle', () => {
  it('prefers explicit search value, then enabled, then inverts current', () => {
    expect(resolveProviderSearchSetting({ search: true }, false)).toBe(true)
    expect(resolveProviderSearchSetting({ search: false }, true)).toBe(false)
    expect(resolveProviderSearchSetting({ enabled: true }, false)).toBe(true)
    expect(resolveProviderSearchSetting({ enabled: false }, true)).toBe(false)
    expect(resolveProviderSearchSetting({}, false)).toBe(true)
    expect(resolveProviderSearchSetting({}, true)).toBe(false)
  })
})
