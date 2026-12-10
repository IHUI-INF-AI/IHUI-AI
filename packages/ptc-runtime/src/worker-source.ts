// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 子进程侧 worker 源码。
 *
 * 协议只走 process.send/process.on('message') 的 IPC 通道;程序自己的
 * stdout/stderr 被重定向成日志消息,所以模型代码不能靠写 stdout 伪造控制帧。
 * 这里没有 sandbox:安全边界由调用方决定,本包只负责把失败分类说清楚。
 */
export const PTC_WORKER_SOURCE = `
'use strict'
const util = require('node:util')
const nodeModule = require('node:module')
const childProcess = require('node:child_process')
const stripTypeScriptTypes = nodeModule.stripTypeScriptTypes

// 2026-12-04:程序可自行 spawn(detached:true) 建新会话;worker 自杀或被宿主
// SIGKILL 时,负 PID 只能覆盖 worker 自己的组,盖不到这些孙进程。这里在 worker
// 内跟踪所有 spawn 出来的直接子进程,worker 正常退出时同步补杀其进程组;宿主
// 杀 worker 前也会按 /proc 后代树补杀仍在树上的分支。
const trackedChildren = new Set()
const originalSpawn = childProcess.spawn
childProcess.spawn = function (...args) {
  const child = originalSpawn.apply(childProcess, args)
  trackedChildren.add(child)
  child.once('exit', function () { trackedChildren.delete(child) })
  return child
}
nodeModule.syncBuiltinESMExports()
process.on('exit', function () {
  for (const child of trackedChildren) {
    if (!child.pid) continue
    try { process.kill(-child.pid, 'SIGKILL') } catch (_) {}
    try { child.kill('SIGKILL') } catch (_) {}
  }
})

const stdioTransport = process.env.IHUI_PTC_TRANSPORT === 'stdio'
const rawStderrWrite = process.stderr.write.bind(process.stderr)
const send = stdioTransport
  ? function (message) { rawStderrWrite(JSON.stringify(message) + '\\n') }
  : typeof process.send === 'function' ? process.send.bind(process) : null
let maxPending = 128
let bindingTimeout = 0
let pending = new Map()
let nextCallId = 1
let finished = false

function emit(message) {
  if (!send) return
  try {
    send(message)
  } catch (_) {
    // 父进程已经断开;不再制造二次异常。
  }
}

function describe(value) {
  return util.format.apply(util, value)
}

function capture(args) {
  emit({ type: 'log', text: describe(args) })
}

const fakeConsole = Object.create(null)
for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
  fakeConsole[level] = function () {
    capture(Array.prototype.slice.call(arguments))
  }
}

// 程序直接写 stdout/stderr 也算日志;协议通道在 IPC,不会被伪造。
process.stdout.write = function (chunk, encoding, callback) {
  capture([String(chunk)])
  if (typeof encoding === 'function') encoding()
  else if (typeof callback === 'function') callback()
  return true
}
process.stderr.write = function (chunk, encoding, callback) {
  capture([String(chunk)])
  if (typeof encoding === 'function') encoding()
  else if (typeof callback === 'function') callback()
  return true
}

function isJson(value, depth) {
  const level = depth || 0
  if (level > 64) return false
  if (value === null) return true
  const kind = typeof value
  if (kind === 'boolean' || kind === 'string') return true
  if (kind === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      if (!isJson(value[i], level + 1)) return false
    }
    return true
  }
  if (kind !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  for (const key of Object.keys(value)) {
    if (!isJson(value[key], level + 1)) return false
  }
  return true
}

function makeErrorClass(spec) {
  if (!spec) return Error
  const ErrorClass = class extends Error {
    constructor(message) {
      super(String(message))
      this.name = spec.name
    }
  }
  Object.defineProperty(ErrorClass, 'name', { value: spec.name })
  return ErrorClass
}

function installTools(bindings) {
  const globals = Object.create(null)
  for (const ns of bindings) {
    const members = Object.create(null)
    const ErrorClass = ns.errorClass ? makeErrorClass(ns.errorClass) : Error
    if (ns.errorClass) {
      Object.defineProperty(globalThis, ns.errorClass.name, {
        value: ErrorClass,
        configurable: false,
        writable: false,
      })
    }
    for (const fn of ns.functions) {
      members[fn] = async function (args) {
        if (!isJson(args, 0)) {
          throw new TypeError('binding arguments must be lossless JSON')
        }
        if (pending.size >= maxPending) {
          throw new Error('too many pending binding calls')
        }
        const id = String(nextCallId)
        nextCallId += 1
        // 这里必须抢在 await 之前抓调用点:绑定被拒后错误对象是在
        // dispatchResult 里新建的,它的栈不含 __ihui_ptc_main__ 帧。
        const programLine = programLineFromError(new Error('binding call'))
        const timer =
          bindingTimeout > 0
            ? setTimeout(function () {
                if (!pending.has(id)) return
                pending.delete(id)
                const suffix =
                  typeof programLine === 'number' ? ' (程序第 ' + programLine + ' 行)' : ''
                finishError(
                  'timeout',
                  ns.global + '.' + fn + ': binding timed out after ' + bindingTimeout + 'ms' + suffix,
                  programLine,
                )
              }, bindingTimeout)
            : null
        const promise = new Promise(function (resolve, reject) {
          pending.set(id, {
            resolve,
            reject,
            ErrorClass,
            memberProperty: ns.errorClass ? ns.errorClass.memberNameProperty : null,
            namespace: ns.global,
            memberName: fn,
            programLine,
            timer,
          })
        })
        emit({ type: 'call', id, ns: ns.global, fn, args })
        return await promise
      }
    }
    globals[ns.global] = members
  }
  return globals
}

function dispatchResult(message) {
  const pendingCall = pending.get(message.id)
  if (!pendingCall) return
  pending.delete(message.id)
  if (pendingCall.timer) clearTimeout(pendingCall.timer)
  if (message.ok) {
    pendingCall.resolve(message.value)
    return
  }
  const failure = new pendingCall.ErrorClass(String(message.message || 'binding call failed'))
  if (pendingCall.memberProperty) {
    failure[pendingCall.memberProperty] = pendingCall.memberName
  }
  // 行号与绑定名只用于顶层诊断,不改变程序 catch 到的 message;属性不可枚举,
  // 避免程序把内部诊断元数据当成业务字段。
  if (typeof pendingCall.programLine === 'number') {
    Object.defineProperty(failure, '__ihui_ptc_program_line__', {
      value: pendingCall.programLine,
      configurable: true,
    })
  }
  Object.defineProperty(failure, '__ihui_ptc_binding_label__', {
    value: pendingCall.namespace + '.' + pendingCall.memberName,
    configurable: true,
  })
  pendingCall.reject(failure)
}

function finish(payload) {
  if (finished) return
  finished = true
  emit(Object.assign({ type: 'done' }, payload))
}

function finishError(kind, message, programLine) {
  const payload = { ok: false, failure: kind, message: String(message) }
  if (typeof programLine === 'number') payload.programLine = programLine
  finish(payload)
}

function formatError(error) {
  if (error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message
  }
  return String(error)
}

// 这里的 worker 是 fork 出来的独立脚本,new Function 的 eval 外壳把 wrapper
// 首行、program 首行之前的一层以及 eval 自身都算进行号;实测程序第 3 行
// 对应堆栈里的 <anonymous>:6,所以映射回程序体要减 3。
const PROGRAM_LINE_OFFSET = 3

function programLineFromError(error) {
  if (!error || typeof error.stack !== 'string') return undefined
  const frames = error.stack.split(String.fromCharCode(10))
  for (let index = 0; index < frames.length; index += 1) {
    const frame = frames[index]
    if (frame.indexOf('__ihui_ptc_main__') < 0) continue
    const marker = frame.indexOf('<anonymous>:')
    if (marker < 0) continue
    const after = frame.slice(marker + '<anonymous>:'.length)
    const parts = after.split(':')
    const stackLine = Number(parts[0])
    if (!Number.isInteger(stackLine) || stackLine <= PROGRAM_LINE_OFFSET) continue
    return stackLine - PROGRAM_LINE_OFFSET
  }
  return undefined
}

function bindingLabelFromError(error) {
  if (!error || typeof error !== 'object') return undefined
  const label = error.__ihui_ptc_binding_label__
  return typeof label === 'string' && label.length > 0 ? label : undefined
}

function failureProgramLine(error) {
  const fromStack = programLineFromError(error)
  if (fromStack !== undefined) return fromStack
  if (!error || typeof error !== 'object') return undefined
  const direct = error.__ihui_ptc_program_line__
  return typeof direct === 'number' && Number.isInteger(direct) && direct >= 1
    ? direct
    : undefined
}

function finishException(error) {
  const message = formatError(error)
  const programLine = failureProgramLine(error)
  const label = bindingLabelFromError(error)
  const detail = label === undefined ? message : label + ': ' + message
  finishError(
    'exception',
    programLine === undefined ? detail : detail + ' (程序第 ' + programLine + ' 行)',
    programLine,
  )
}

async function main(init) {
  if (!init || typeof init.program !== 'string') {
    finishError('exception', 'invalid init message')
    return
  }
  if (typeof init.maxPendingCalls === 'number' && init.maxPendingCalls > 0) {
    maxPending = init.maxPendingCalls
  }
  if (typeof init.bindingTimeoutMs === 'number' && init.bindingTimeoutMs > 0) {
    bindingTimeout = Math.floor(init.bindingTimeoutMs)
  }
  const globals = installTools(init.bindings)
  const globalNames = Object.keys(globals)
  let program
  try {
    if (typeof stripTypeScriptTypes !== 'function') {
      throw new Error('当前 Node 不支持 TypeScript 擦除,需要 Node >= 22.13')
    }
    // 把函数体包进一个 async 函数再擦除类型:这样顶层 await/return 仍是
    // 合法语法,类型标注被 strip-only 模式清掉,非可擦除语法(enum/namespace
    // 等)在这里直接报错,不会悄悄生成运行时代码。
    const wrapper =
      'async function __ihui_ptc_main__(' +
      globalNames.concat('console').join(', ') +
      ') {\\n' +
      init.program +
      '\\n}'
    const stripped = stripTypeScriptTypes(wrapper, { mode: 'strip' })
    program = new Function('return (' + stripped + ')')() // security-exempt: PTC 执行器本体,入参走 globalNames 白名单与 fakeConsole,不接请求拼接
  } catch (error) {
    finishException(error)
    return
  }
  try {
    const args = globalNames.map(function (name) { return globals[name] }).concat(fakeConsole)
    const value = await program.apply(undefined, args)
    if (value === undefined) {
      finish({ ok: true, hasValue: false })
      return
    }
    if (!isJson(value, 0)) {
      finishError('invalid-output', 'completion value is not lossless JSON')
      return
    }
    finish({ ok: true, hasValue: true, value })
  } catch (error) {
    finishException(error)
  }
}

function handleMessage(message) {
  if (!message || typeof message.type !== 'string') return
  if (message.type === 'init') {
    void main(message)
    return
  }
  if (message.type === 'result') {
    dispatchResult(message)
    return
  }
  if (message.type === 'ack') {
    process.exit(0)
  }
}

if (stdioTransport) {
  let inputBuffer = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', function (chunk) {
    inputBuffer += String(chunk)
    let newline = inputBuffer.indexOf(String.fromCharCode(10))
    while (newline >= 0) {
      const line = inputBuffer.slice(0, newline).replace(/\\r$/, '')
      inputBuffer = inputBuffer.slice(newline + 1)
      if (line.length > 0) {
        try { handleMessage(JSON.parse(line)) } catch (_) {}
      }
      newline = inputBuffer.indexOf(String.fromCharCode(10))
    }
  })
  process.stdin.on('end', function () { process.exit(0) })
  process.stdin.resume()
} else {
  process.on('message', handleMessage)
}

process.on('uncaughtException', function (error) {
  finishException(error)
})
process.on('unhandledRejection', function (error) {
  finishException(error)
})
if (!stdioTransport) {
  process.on('disconnect', function () {
    process.exit(0)
  })
}

// 先握手再收 init,避免 spawn 事件与子进程监听器安装之间的竞态。
emit({ type: 'ready' })
`
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
