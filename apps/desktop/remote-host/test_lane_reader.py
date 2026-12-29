# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
"""分流 lane 入站读循环回归测试。

运行：python -m unittest apps/desktop/remote-host/test_lane_reader.py -v
"""
from __future__ import annotations

import asyncio
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import host  # noqa: E402


class _FakeLaneWs:
    def __init__(self, incoming=None, block_forever=False):
        self.incoming = incoming or []
        self.block_forever = block_forever
        self.sent = []

    async def send(self, payload):
        self.sent.append(payload)

    def __aiter__(self):
        return self._iter()

    async def _iter(self):
        for item in self.incoming:
            yield item
        if self.block_forever:
            await asyncio.Event().wait()


class HostLaneReaderTest(unittest.IsolatedAsyncioTestCase):
    async def test_consumes_flood_of_keepalives_and_replies_pong_then_signals_failure(self):
        ws = _FakeLaneWs(
            [json.dumps({"type": "keepalive", "ts": i}) for i in range(40)]
            + [json.dumps({"type": "ping", "t": 123}), "not-json", b"\x00\x01"]
        )
        failed = []
        await host.run_host_lane_reader(1, ws, asyncio.Lock(), lambda: failed.append(1))
        self.assertEqual(failed, [1])
        self.assertEqual(json.loads(ws.sent[0]), {"type": "pong", "t": 123})

    async def test_cancel_does_not_trigger_reconnect(self):
        ws = _FakeLaneWs(block_forever=True)
        failed = []
        task = asyncio.create_task(host.run_host_lane_reader(2, ws, asyncio.Lock(), lambda: failed.append(1)))
        await asyncio.sleep(0)
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task
        self.assertEqual(failed, [])


class HostLaneHealTest(unittest.IsolatedAsyncioTestCase):
    async def test_retries_missing_lanes_until_all_connected(self):
        missing = [(1, "ws://lane1"), (2, "ws://lane2")]
        attempts = []
        adopted = []

        async def connect(url, timeout=4.5):
            attempts.append((url, timeout))
            if len(attempts) == 1:
                raise asyncio.TimeoutError("edge restarting")
            return f"ws-{url}"

        def on_connected(index, ws):
            adopted.append((index, ws))

        await asyncio.wait_for(
            host.connect_missing_host_lanes(
                missing,
                connect,
                on_connected,
                initial_delay=0,
                retry_delay=0,
            ),
            timeout=2.0,
        )
        self.assertEqual(missing, [])
        self.assertEqual(attempts, [("ws://lane1", 4.5), ("ws://lane1", 4.5), ("ws://lane2", 4.5)])
        self.assertEqual(adopted, [(1, "ws-ws://lane1"), (2, "ws-ws://lane2")])

    async def test_cancel_during_retry_does_not_leak_or_hang(self):
        missing = [(1, "ws://lane1")]

        async def connect(url, timeout=4.5):
            await asyncio.Event().wait()

        task = asyncio.create_task(
            host.connect_missing_host_lanes(
                missing,
                connect,
                lambda *_: None,
                initial_delay=0,
                retry_delay=0,
            )
        )
        await asyncio.sleep(0)
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task
        self.assertEqual(missing, [(1, "ws://lane1")])


if __name__ == "__main__":
    unittest.main()