import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)
const pruning = require('../../apps/mobile-rn/plugins/withPermissionPruning.cjs').__test__
const remoteHost = require('../../apps/mobile-rn/plugins/withRemoteHost.cjs').__test__

const BOOT = 'android.permission.RECEIVE_BOOT_COMPLETED'
const EXPO_RECEIVER = 'expo.modules.notifications.service.NotificationsService'

test('权限摘除清单包含开机广播权限，摘除时保留唯一 remove 占位', () => {
  assert.ok(pruning.DEFAULT_PRUNED.includes(BOOT))
  const manifest = {
    'uses-permission': [
      { $: { 'android:name': BOOT } },
      { $: { 'android:name': 'android.permission.CAMERA' } },
    ],
  }
  const first = pruning.prune(manifest, [BOOT, 'android.permission.READ_SMS'])
  assert.equal(first.removed, 1)
  assert.deepEqual(first.kept, [
    'android.permission.CAMERA',
    `${BOOT}[remove]`,
    'android.permission.READ_SMS[remove]',
  ])
  const second = pruning.prune(manifest, [BOOT, 'android.permission.READ_SMS'])
  assert.equal(second.removed, 0, '重复 prebuild 不应把 remove 占位删掉再补回')
  assert.equal(manifest['uses-permission'].filter((p) => p.$['android:name'] === BOOT).length, 1)
})

test('withRemoteHost 清理普通开机权限但保留 tools:node=remove 占位', () => {
  const input = [
    { $: { 'android:name': BOOT } },
    { $: { 'android:name': BOOT, 'tools:node': 'remove' } },
    { $: { 'android:name': 'android.permission.CAMERA' } },
  ]
  const out = remoteHost.pruneBootPermissionDeclarations(input)
  assert.deepEqual(
    out.map((p) => p.$),
    [
      { 'android:name': BOOT, 'tools:node': 'remove' },
      { 'android:name': 'android.permission.CAMERA' },
    ],
  )
})

test('expo-notifications 接收器被整体替换，只保留自定义通知事件且幂等', () => {
  const manifest = {
    application: [
      {
        receiver: [
          {
            $: { 'android:name': EXPO_RECEIVER, 'android:exported': 'true' },
            'intent-filter': [
              {
                action: [
                  { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
                  { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } },
                  { $: { 'android:name': 'android.intent.action.REBOOT' } },
                ],
              },
            ],
          },
          { $: { 'android:name': 'com.other.KeepAliveReceiver' } },
        ],
      },
    ],
  }
  assert.equal(pruning.pruneBootReceivers(manifest), true)
  assert.equal(pruning.pruneBootReceivers(manifest), false, '第二次执行应判定幂等')
  const receivers = manifest.application[0].receiver
  const expo = receivers.filter((r) => r.$['android:name'] === EXPO_RECEIVER)
  assert.equal(expo.length, 1)
  assert.equal(expo[0].$['tools:node'], 'replace')
  const actions = expo[0]['intent-filter'][0].action.map((a) => a.$['android:name'])
  assert.deepEqual(actions, ['expo.modules.notifications.NOTIFICATION_EVENT'])
  assert.deepEqual(actions, [...pruning.EXPO_RECEIVER_SAFE_ACTIONS])
  assert.ok(receivers.some((r) => r.$['android:name'] === 'com.other.KeepAliveReceiver'))
  assert.ok(!actions.some((a) => /BOOT_COMPLETED|QUICKBOOT_POWERON|\.REBOOT$/.test(a)))
  assert.ok(
    !actions.includes('android.intent.action.MY_PACKAGE_REPLACED'),
    '小米 1.47.3 隐私检测因 MY_PACKAGE_REPLACED 判应用自启动，必须摘除',
  )
})
