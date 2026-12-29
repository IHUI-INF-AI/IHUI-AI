# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""远程被控端输入坐标/P2P 默认值单测。

运行：python -m unittest apps/desktop/remote-host/test_remote_input.py -v
"""
from __future__ import annotations

import inspect
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import host  # noqa: E402


MONITORS = [
    {"index": 0, "left": 0, "top": 0, "width": 3440, "height": 1440},
    {"index": 1, "left": 3440, "top": 0, "width": 2560, "height": 1440},
]


class MonitorPointTests(unittest.TestCase):
    def setUp(self) -> None:
        host._MONITOR_RECT_CACHE["at"] = 0.0
        host._MONITOR_RECT_CACHE["list"] = []

    def test_primary_monitor_normalized_center_uses_monitor_not_virtual_desktop(self) -> None:
        with mock.patch.object(host, "list_monitors", return_value=MONITORS):
            self.assertEqual(host.monitor_point(0.5, 0.5, 0), (1720, 720))
            self.assertEqual(host.monitor_point(1.0, 1.0, 0), (3439, 1439))

    def test_secondary_monitor_offsets_by_left_origin(self) -> None:
        with mock.patch.object(host, "list_monitors", return_value=MONITORS):
            self.assertEqual(host.monitor_point(0.5, 0.5, 1), (4720, 720))
            self.assertEqual(host.monitor_point(0.0, 0.0, 1), (3440, 0))

    def test_input_event_injects_absolute_point_on_active_monitor(self) -> None:
        with mock.patch.object(host, "list_monitors", return_value=MONITORS), mock.patch.object(
            host.user32, "SetCursorPos", return_value=True
        ) as set_pos:
            host.apply_input({"type": "mouse_move", "x": 0.5, "y": 0.5}, monitor=1)
        set_pos.assert_called_once_with(4720, 720)


class P2PDefaultTests(unittest.TestCase):
    def test_p2p_disabled_by_default_and_can_be_enabled_explicitly(self) -> None:
        old = os.environ.pop("IHUI_REMOTE_P2P", None)
        try:
            self.assertFalse(host.remote_p2p_enabled())
            os.environ["IHUI_REMOTE_P2P"] = "1"
            self.assertTrue(host.remote_p2p_enabled())
        finally:
            os.environ.pop("IHUI_REMOTE_P2P", None)
            if old is not None:
                os.environ["IHUI_REMOTE_P2P"] = old


class ClientCursorSkipTests(unittest.TestCase):
    def test_all_capture_paths_skip_system_cursor_for_touch_clients(self) -> None:
        methods = [
            host.CapturePipeline._run_inner,
            host.Fmp4Pipeline._encode_one,
        ]
        for method in methods:
            source = inspect.getsource(method)
            self.assertIn("if not self.client_cursor:", source, method.__qualname__)
            self.assertNotIn("\n                    arr = draw_cursor(arr)\n", source, method.__qualname__)


class FpsFloorTests(unittest.TestCase):
    def test_remote_fps_never_below_60(self) -> None:
        self.assertEqual(host.requested_fps(30), 60)
        self.assertEqual(host.requested_fps("30"), 60)
        self.assertEqual(host.requested_fps(None), 60)
        self.assertEqual(host.requested_fps(90), 90)

    def test_no_gdi_or_mss_30fps_fallback_paths_exist(self) -> None:
        source = inspect.getsource(host)
        for forbidden in (
            "GdiCapturer",
            "switch_to_gdi",
            "_prefer_gdi_capture",
            "_mark_gdi_fallback",
            "_GDI_FALLBACK_TTL_SEC",
            "_run_fallback",
            "_run_mss",
            "IHUI_CAPTURE",
        ):
            self.assertNotIn(forbidden, source, forbidden)


class AvccLaneDispatchTests(unittest.TestCase):
    def test_lane_picker_rotates_when_idle_and_skips_backlogged_lane(self) -> None:
        pending = [0, 0, 0]
        cursor = 0
        picks = []
        for _ in range(6):
            lane = host.pick_avcc_lane(pending, cursor)
            picks.append(lane)
            cursor = (lane + 1) % len(pending)
        self.assertEqual(picks, [0, 1, 2, 0, 1, 2])
        self.assertEqual(host.pick_avcc_lane([4, 0, 0], 0), 1)
        self.assertEqual(host.pick_avcc_lane([2, 1, 1], 0), 1)
        self.assertEqual(host.pick_avcc_lane([0, 0, 0], 5), 2)

    def test_avcc_pump_uses_inflight_aware_lane_picker(self) -> None:
        source = inspect.getsource(host.run)
        self.assertIn("pick_avcc_lane(send_pending, lane_cursor)", source)
        self.assertNotIn("min(send_queues, key=lambda x: x.qsize())", source)

    def test_frame_queue_keeps_latest_frame_under_backpressure(self) -> None:
        import queue

        q: queue.Queue = queue.Queue(maxsize=2)
        q.put_nowait(b"old1")
        q.put_nowait(b"old2")
        self.assertTrue(host.put_latest_frame(q, b"new3"))
        self.assertEqual(q.get_nowait(), b"old2")
        self.assertEqual(q.get_nowait(), b"new3")


class CaptureStallHardeningTests(unittest.TestCase):
    def test_cursor_extract_runs_off_capture_thread(self) -> None:
        draw_src = inspect.getsource(host.CursorOverlay.draw)
        self.assertIn("_schedule_extract", draw_src)
        self.assertNotIn("self._extract(", draw_src)
        self.assertIn("self._extract(", inspect.getsource(host.CursorOverlay._extract_loop))

    def test_capture_and_encode_threads_raise_priority(self) -> None:
        inner = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertGreaterEqual(inner.count("_raise_current_thread_priority()"), 2)
        self.assertIn("SetThreadPriority", inspect.getsource(host._raise_current_thread_priority))


if __name__ == "__main__":
    unittest.main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
