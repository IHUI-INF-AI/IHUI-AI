// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 保留式 REPL worker 源码。
 *
 * 一个 worker 只服务一个 stateOwner,进程内只保留一个 Node REPL 上下文。
 * 控制帧仍走 IPC;程序 stdout 被重定向成日志帧,不能伪造控制帧。
 * REPL 的 `server.eval` 对未捕获异常走 domain 打印而不是 callback,
 * 因此这里同时观察输出流里的 `Uncaught ...` 作为异常出口。
 */
export const PTC_REPL_WORKER_SOURCE = `
'use strict'
const util = require('node:util')
const nodeModule = require('node:module')
const repl = require('node:repl')
const { PassThrough } = require('node:stream')
const stripTypeScriptTypes = nodeModule.stripTypeScriptTypes

const stdioTransport = process.env.IHUI_PTC_TRANSPORT === 'stdio'
const rawStderrWrite = process.stderr.write.bind(process.stderr)
const send = stdioTransport
  ? function (message) { rawStderrWrite(JSON.stringify(message) + '\\n') }
  : typeof process.send === 'function' ? process.send.bind(process) : null
let maxPending = 128
let bindingTimeout = 0
let pending = new Map()
let nextCallId = 1
let server = null
let current = null
let output = new PassThrough()
let errorSettleTimer = null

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

function appendOutput(text) {
  if (!current) return
  current.output += String(text)
  let newline = current.output.indexOf(String.fromCharCode(10))
  while (newline >= 0) {
    const line = current.output.slice(0, newline).replace(/\\r$/, '')
    current.output = current.output.slice(newline + 1)
    appendOutputLine(line)
    newline = current.output.indexOf(String.fromCharCode(10))
  }
}

function appendOutputLine(line) {
  if (!current) return
  if (!current.suppressError && line.indexOf('Uncaught ') === 0) {
    current.suppressError = true
    current.errorLine = line
    current.errorText = current.errorText ? current.errorText + String.fromCharCode(10) + line : line
    return
  }
  if (current.suppressError) {
    current.errorText = current.errorText ? current.errorText + String.fromCharCode(10) + line : line
    // REPL 打印的异常栈以空行结束;异常栈不进入正常日志。
    if (line.trim() === '') current.suppressError = false
    return
  }
  if (line.length > 0) current.logs.push(line)
}

function flushOutput() {
  if (!current) return
  if (current.output.length > 0 && !current.suppressError) {
    const line = current.output.replace(/\\r$/, '')
    if (line.length > 0) current.logs.push(line)
  }
  current.output = ''
}

function capture(args) {
  if (!current) return
  const text = describe(args)
  const parts = String(text).split(String.fromCharCode(10))
  for (const part of parts) {
    if (part.length > 0) current.logs.push(part)
  }
}

const fakeConsole = Object.create(null)
for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
  fakeConsole[level] = function () {
    capture(Array.prototype.slice.call(arguments))
  }
}

// 程序直接写 stdout/stderr 也算日志;协议通道在 IPC,不会被伪造。
process.stdout.write = function (chunk, encoding, callback) {
  if (current) capture([String(chunk).replace(/\\n$/, '')])
  if (typeof encoding === 'function') encoding()
  else if (typeof callback === 'function') callback()
  return true
}
process.stderr.write = function (chunk, encoding, callback) {
  if (current) capture([String(chunk).replace(/\\n$/, '')])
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
  if (proto !== null && Object.prototype.toString.call(value) !== '[object Object]') return false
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
  if (!server) return
  const context = server.context
  for (const ns of bindings) {
    const members = Object.create(null)
    const ErrorClass = ns.errorClass ? makeErrorClass(ns.errorClass) : Error
    if (ns.errorClass) {
      Object.defineProperty(context, ns.errorClass.name, {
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
    context[ns.global] = members
  }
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
  if (!current) return
  const run = current
  current = null
  if (errorSettleTimer) {
    clearTimeout(errorSettleTimer)
    errorSettleTimer = null
  }
  flushOutputBeforeFinish(run)
  emit(Object.assign({ type: 'done', id: run.id, logs: run.logs }, payload))
}

function flushOutputBeforeFinish(run) {
  if (run.output.length > 0 && !run.suppressError) {
    const line = run.output.replace(/\\r$/, '')
    if (line.length > 0) run.logs.push(line)
  }
  run.output = ''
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

function programLineFromError(error) {
  if (!error || typeof error.stack !== 'string') return undefined
  const frames = error.stack.split(String.fromCharCode(10))
  for (const frame of frames) {
    const match = /at (?:repl|[^\\s]*REPL[^:]*):([0-9]+):[0-9]+/.exec(frame)
    if (match) {
      const line = Number(match[1])
      if (Number.isInteger(line) && line > 0) return line
    }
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

function errorFromReplOutput(run) {
  const text = run.errorText || run.logs.join(String.fromCharCode(10))
  const match = /(?:^|\\n)Uncaught ([^\\n]+)/.exec(text)
  if (!match) return undefined
  const line = /at (?:repl|[^\\s]*REPL[^:]*):([0-9]+):[0-9]+/.exec(text)
  return {
    message: match[1],
    programLine: line
      ? Number(line[1])
      : typeof run.program === 'string' && run.program.indexOf(String.fromCharCode(10)) < 0
        ? 1
        : undefined,
  }
}

function settleRun(error, result) {
  if (!current) return
  if (error) {
    finishException(error)
    return
  }
  flushOutput()
  const replError = errorFromReplOutput(current)
  if (replError) {
    const detail =
      typeof replError.programLine === 'number'
        ? replError.message + ' (程序第 ' + replError.programLine + ' 行)'
        : replError.message
    finishError('exception', detail, replError.programLine)
    return
  }
  if (result === undefined) {
    finish({ ok: true, hasValue: false })
    return
  }
  if (!isJson(result, 0)) {
    finishError('invalid-output', 'completion value is not lossless JSON')
    return
  }
  finish({ ok: true, hasValue: true, value: result })
}

function scheduleErrorSettle() {
  if (!current) return
  if (errorSettleTimer) clearTimeout(errorSettleTimer)
  errorSettleTimer = setTimeout(function () {
    errorSettleTimer = null
    if (!current) return
    const replError = errorFromReplOutput(current)
    if (replError) settleRun(null, undefined)
  }, 40)
}

function evaluate(message) {
  if (!server) {
    finishError('exception', 'worker is not initialized')
    return
  }
  if (current) {
    emit({
      type: 'done',
      id: message.id,
      ok: false,
      failure: 'protocol',
      message: '同一 stateOwner 已有执行在飞',
    })
    return
  }
  const run = {
    id: message.id,
    logs: [],
    output: '',
    suppressError: false,
    errorLine: null,
    program: message.program,
  }
  current = run
  let code
  try {
    if (typeof stripTypeScriptTypes !== 'function') {
      throw new Error('当前 Node 不支持 TypeScript 擦除,需要 Node >= 22.13')
    }
    code = stripTypeScriptTypes(message.program, { mode: 'strip' })
  } catch (error) {
    finishException(error)
    return
  }
  server.context.console = fakeConsole
  try {
    server.eval(code, server.context, 'repl', function (error, result) {
      if (!run || run !== current) return
      setTimeout(function () {
        if (run !== current) return
        settleRun(error, result)
      }, 10)
    })
    scheduleErrorSettle()
  } catch (error) {
    finishException(error)
  }
}

function startRepl() {
  output = new PassThrough()
  output.on('data', function (chunk) {
    appendOutput(String(chunk))
    scheduleErrorSettle()
  })
  server = repl.start({
    prompt: '',
    input: new PassThrough(),
    output,
    terminal: false,
    useGlobal: false,
    breakEvalOnSigint: false,
  })
  server.context.console = fakeConsole
}

function handleMessage(message) {
  if (!message || typeof message.type !== 'string') return
  if (message.type === 'init') {
    if (typeof message.maxPendingCalls === 'number' && message.maxPendingCalls > 0) {
      maxPending = message.maxPendingCalls
    }
    if (typeof message.bindingTimeoutMs === 'number' && message.bindingTimeoutMs > 0) {
      bindingTimeout = Math.floor(message.bindingTimeoutMs)
    }
    installTools(message.bindings || [])
    emit({ type: 'inited' })
    return
  }
  if (message.type === 'bindings') {
    installTools(message.bindings || [])
    emit({ type: 'bindings-installed' })
    return
  }
  if (message.type === 'run') {
    evaluate(message)
    return
  }
  if (message.type === 'result') {
    dispatchResult(message)
    return
  }
  if (message.type === 'close') {
    try {
      if (server) server.close()
    } catch (_) {}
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

startRepl()
emit({ type: 'ready' })
`
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
