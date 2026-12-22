// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'
import { EventEmitter } from 'node:events'

vi.mock('../src/services/clawdbot/logger.js', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import {
  PermissionGuard,
  PermissionGuardError,
  getPermissionGuard,
} from '../src/services/clawdbot/permission-guard.js'
import {
  SessionManager,
  SessionManagerError,
  getSessionManager,
} from '../src/services/clawdbot/session-manager.js'
import {
  ToolRunner,
  ToolExecutorError,
  getToolRunner,
} from '../src/services/clawdbot/tool-executor.js'

describe('clawdbot 服务 smoke 测试', () => {
  describe('permission-guard PermissionGuard 权限守卫', () => {
    it('导出存在且模块可加载', () => {
      expect(PermissionGuard).toBeDefined()
      expect(PermissionGuardError).toBeDefined()
      expect(getPermissionGuard).toBeDefined()
    })

    it('getPermissionGuard 返回 EventEmitter 子类实例', () => {
      const guard = getPermissionGuard()
      expect(guard).toBeInstanceOf(EventEmitter)
      expect(guard).toBeInstanceOf(PermissionGuard)
    })

    it('getPermissionGuard 多次调用返回同一实例', () => {
      expect(getPermissionGuard()).toBe(getPermissionGuard())
    })

    it('PermissionGuardError 是 Error 实例', () => {
      expect(new PermissionGuardError('x', 'denied')).toBeInstanceOf(Error)
    })

    it('关键方法存在', () => {
      const guard = new PermissionGuard()
      expect(typeof guard.addRule).toBe('function')
      expect(typeof guard.removeRule).toBe('function')
      expect(typeof guard.check).toBe('function')
      expect(typeof guard.require).toBe('function')
      expect(typeof guard.listRules).toBe('function')
      expect(typeof guard.getMatrix).toBe('function')
    })
  })

  describe('session-manager SessionManager 会话管理', () => {
    it('导出存在且模块可加载', () => {
      expect(SessionManager).toBeDefined()
      expect(SessionManagerError).toBeDefined()
      expect(getSessionManager).toBeDefined()
    })

    it('getSessionManager 返回 EventEmitter 子类实例', () => {
      const mgr = getSessionManager()
      expect(mgr).toBeInstanceOf(EventEmitter)
      expect(mgr).toBeInstanceOf(SessionManager)
    })

    it('getSessionManager 多次调用返回同一实例', () => {
      expect(getSessionManager()).toBe(getSessionManager())
    })

    it('SessionManagerError 是 Error 实例', () => {
      expect(new SessionManagerError('x', 'not_found')).toBeInstanceOf(Error)
    })

    it('关键方法存在', () => {
      const mgr = new SessionManager()
      expect(typeof mgr.create).toBe('function')
      expect(typeof mgr.get).toBe('function')
      expect(typeof mgr.resume).toBe('function')
      expect(typeof mgr.pause).toBe('function')
      expect(typeof mgr.close).toBe('function')
      expect(typeof mgr.appendMessage).toBe('function')
      expect(typeof mgr.getStats).toBe('function')
    })
  })

  describe('tool-executor ToolRunner 工具执行器', () => {
    it('导出存在且模块可加载', () => {
      expect(ToolRunner).toBeDefined()
      expect(ToolExecutorError).toBeDefined()
      expect(getToolRunner).toBeDefined()
    })

    it('getToolRunner 返回 EventEmitter 子类实例', () => {
      const runner = getToolRunner()
      expect(runner).toBeInstanceOf(EventEmitter)
      expect(runner).toBeInstanceOf(ToolRunner)
    })

    it('getToolRunner 多次调用返回同一实例', () => {
      expect(getToolRunner()).toBe(getToolRunner())
    })

    it('ToolExecutorError 是 Error 实例', () => {
      expect(new ToolExecutorError('x', 'not_found')).toBeInstanceOf(Error)
    })

    it('关键方法存在', () => {
      const runner = new ToolRunner()
      expect(typeof runner.register).toBe('function')
      expect(typeof runner.unregister).toBe('function')
      expect(typeof runner.execute).toBe('function')
      expect(typeof runner.list).toBe('function')
      expect(typeof runner.get).toBe('function')
      expect(typeof runner.toggle).toBe('function')
      expect(typeof runner.getStats).toBe('function')
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
