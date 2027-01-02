# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""远程被控端输入坐标/P2P 默认值单测。

运行：python -m unittest apps/desktop/remote-host/test_remote_input.py -v
"""
from __future__ import annotations

import asyncio
import inspect
import os
import sys
import time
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
    def test_p2p_enabled_by_default_and_can_be_disabled_explicitly(self) -> None:
        old = os.environ.pop("IHUI_REMOTE_P2P", None)
        try:
            self.assertTrue(host.remote_p2p_enabled())
            os.environ["IHUI_REMOTE_P2P"] = "0"
            self.assertFalse(host.remote_p2p_enabled())
            os.environ["IHUI_REMOTE_P2P"] = "1"
            self.assertTrue(host.remote_p2p_enabled())
        finally:
            os.environ.pop("IHUI_REMOTE_P2P", None)
            if old is not None:
                os.environ["IHUI_REMOTE_P2P"] = old

    def test_pipelines_track_direct_mode_for_quality_caps(self) -> None:
        self.assertTrue(host.CapturePipeline(60, 30, 0, p2p_direct=True).p2p_direct)
        self.assertFalse(host.Fmp4Pipeline(60, 30, 0).p2p_direct)

    def test_safe_bitrate_direct_reuses_pipeline_without_rebuild_flag(self) -> None:
        # 安全档（5.5Mbps）直连/中继编出的码流上限一致；高于安全档的直连（如原画 30Mbps）
        # 才进入高码率防倒灌模式。非直连请求一律封顶到安全档，避免把服务端上行打满。
        self.assertFalse(host.pipeline_direct_cap_active(True, 5.5))
        self.assertTrue(host.pipeline_direct_cap_active(True, 8.0))
        self.assertFalse(host.pipeline_direct_cap_active(False, 30.0))
        self.assertTrue(host.pipeline_direct_cap_active(True, 30.0))
        self.assertEqual(host.clamp_relay_request_bitrate(8.0, False), host.RELAY_SAFE_BITRATE_MBPS)
        self.assertEqual(host.clamp_relay_request_bitrate(30.0, False), host.RELAY_SAFE_BITRATE_MBPS)
        self.assertEqual(host.clamp_relay_request_bitrate(4.15, False), 4.15)
        self.assertEqual(host.clamp_relay_request_bitrate(30.0, True), 30.0)
        source = inspect.getsource(host)
        self.assertIn("pipeline_direct_cap_active(direct_active, req_bitrate)", source)
        self.assertIn("or req_bitrate <= RELAY_SAFE_BITRATE_MBPS", source)
        self.assertIn("clamp_relay_request_bitrate(req_bitrate, direct_active)", source)

    def test_ultra_and_original_width_normalize_to_same_avcc_cap(self) -> None:
        # 中继 8Mbps 下「超清」(1920)与「原画」(0=不限宽)都受默认 1920 封顶；
        # 归一化后切档不会误触重建采集管线。
        self.assertEqual(host.effective_encode_width(1920, 1920, 1920), 1920)
        self.assertEqual(host.effective_encode_width(0, 1920, 1920), 1920)
        self.assertEqual(host.effective_encode_width(None, 1920, 1920), 1920)
        self.assertEqual(host.effective_encode_width(2560, 1920, 1920), 1920)
        self.assertEqual(host.effective_encode_width(1280, 1920, 1920), 1280)
        # 显式关闭宽度封顶时保持原语义：0 仍是原生全宽，2560 仍是 2560。
        self.assertEqual(host.effective_encode_width(0, 0, 1920), 0)
        self.assertEqual(host.effective_encode_width(2560, 0, 1920), 2560)
        source = inspect.getsource(host)
        # 首次起流与异常自动重建两条采集管线创建路径都要用归一化后的有效宽度，
        # 否则自动重建仍会把「原画」原始 width=0 当成独立规格。
        self.assertEqual(source.count("width_effective = effective_encode_width(req_width)"), 2)
        self.assertEqual(source.count("width_effective,"), 4)

    def test_view_height_caps_encode_width_to_visible_pixels(self) -> None:
        # 手机 1612x720 横屏里 16:9 画面只有 1280x720，不能再编解码 1080p 再缩回显示。
        self.assertEqual(host.effective_view_encode_width(1920, 720, 2560, 1440, 1920, 1920), 1280)
        # 原画(width=0)也受显示高度约束；大屏/平板高度足够时仍保留 1080p 封顶。
        self.assertEqual(host.effective_view_encode_width(0, 720, 2560, 1440, 1920, 1920), 1280)
        self.assertEqual(host.effective_view_encode_width(1920, 1080, 2560, 1440, 1920, 1920), 1920)
        self.assertEqual(host.effective_view_encode_width(1920, 1600, 2560, 1440, 1920, 1920), 1920)
        # 16:10 屏按实际宽高比换算，宽度取偶数；未传/非法 viewHeight 或屏幕尺寸未知保持旧行为。
        self.assertEqual(host.effective_view_encode_width(1920, 900, 1920, 1080, 1920, 1920), 1600)
        self.assertEqual(host.effective_view_encode_width(1920, 0, 2560, 1440, 1920, 1920), 1920)
        self.assertEqual(host.effective_view_encode_width(1920, None, 2560, 1440, 1920, 1920), 1920)
        self.assertEqual(host.effective_view_encode_width(1920, 720, 0, 0, 1920, 1920), 1920)
        # 显式关闭宽度封顶且原画不缩放的旧语义不变。
        self.assertEqual(host.effective_view_encode_width(0, 720, 2560, 1440, 0, 1920), 0)
        source = inspect.getsource(host.run)
        self.assertIn('event.get("viewHeight")', source)
        self.assertIn('"view_height": req_view_height', source)
        self.assertIn('spec.get("view_height")', source)
        self.assertIn("view_height=req_view_height", source)
        # 自适应宽度必须放在采集线程拿到真实首帧后、按实际采集画面宽高比收紧，
        # 避免多显示器主/副屏枚举顺序与 DXGI 采集屏不一致时算错（如 3440x1440 算出 1720x968）。
        inner = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn('getattr(self, "view_height", 0)', inner)
        self.assertIn("w,\n            h,", inner)
        self.assertNotIn("effective_view_encode_width(\n                    req_width", source)

    def test_p2p_drain_wakes_immediately_when_unit_enters_outbox(self) -> None:
        # 空队列不再 sleep(3ms) 轮询：新分片入队必须当场置位事件，帧边界零等待。
        p = host.P2PSession(lambda _event: None)
        p.pc = type("FakePC", (), {"connectionState": "connected"})()
        p.video = type("FakeVideo", (), {"readyState": "open", "bufferedAmount": 0})()
        self.assertFalse(p._outbox_event.is_set())
        self.assertTrue(p.send_unit(b"x" * 32))
        self.assertTrue(p._outbox_event.is_set())
        source = inspect.getsource(host.P2PSession.drain_loop)
        self.assertIn("self._outbox_event.wait()", source)
        self.assertNotIn("asyncio.sleep(0.003)", source)


class ClientCursorSkipTests(unittest.TestCase):
    def test_cursor_mode_follows_host_system_cursor_capability_not_controller_pointer(self) -> None:
        with mock.patch.dict(os.environ, {"IHUI_HOST_SYSTEM_CURSOR": "1"}):
            self.assertTrue(host._host_has_system_cursor())
        with mock.patch.dict(os.environ, {"IHUI_HOST_SYSTEM_CURSOR": "0"}):
            self.assertFalse(host._host_has_system_cursor())
        source = inspect.getsource(host)
        self.assertIn(
            'want_client_cursor = bool(event.get("clientCursor")) and not (',
            source,
        )
        self.assertIn('viewer_knows_host_cursor = str(event.get("cursorMode") or "") in ("system", "virtual")', source)
        self.assertIn("&platform=windows&systemCursor={system_cursor_flag}", source)

    def test_all_capture_paths_skip_system_cursor_when_host_has_no_system_cursor(self) -> None:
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


class CaptureZeroCopyTests(unittest.TestCase):
    def test_avcc_capture_uses_new_frame_signal_without_copy(self) -> None:
        source = inspect.getsource(host.CapturePipeline._run_inner)
        # 2026-12-30 根治：dxcam 的 cv2 处理器对“新画面”也复用同一个内部数组对象，
        # 不能用 frame is 判断静屏；必须用 new_frame_only=True 的 None/非 None 作新鲜度信号，
        # 首帧初始化才允许 new_frame_only=False 取最近缓存帧。
        self.assertIn("grab = lambda: cam.grab(new_frame_only=True, copy=False)", source)
        self.assertIn("first = cam.grab(new_frame_only=False, copy=False)", source)
        self.assertNotIn("cam.grab(new_frame_only=False)\n", source)
        # 2026-12-30 三级流水线：抓屏直接写入自有缓冲（_grab_into 零额外整帧拷贝），
        # 准备线程独立缩放/转色，抓屏线程不再被准备段拖住 16.7ms 节拍。
        self.assertIn('grab_into_fn = getattr(cam, "_grab_into", None)', source)
        self.assertIn("captured, ticks, gw, gh = grab_into_fn(full_region, buf)", source)
        self.assertIn("def prep_worker()", source)
        self.assertIn("tick_q: queue.Queue = queue.Queue(maxsize=1)", source)
        self.assertIn("publish_tick(init_buf)", source)

    def test_capture_pacing_uses_high_resolution_waitable_timer(self) -> None:
        source = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn("waiter = HighResWaiter()", source)
        self.assertIn("waiter.wait(wait_s)", source)
        self.assertIn("waiter.wait(0.0004)", source)
        self.assertIn("waiter.close()", source)
        waiter_source = inspect.getsource(host.HighResWaiter)
        self.assertIn("CreateWaitableTimerExW", waiter_source)
        self.assertIn("0x00000002", waiter_source)
        self.assertIn("time.sleep(seconds)", waiter_source)

    def test_critical_threads_use_hybrid_core_affinity_and_main_stays_on_performance_cores(self) -> None:
        # 2026-12-30 高负载实测：满载时关键线程与普通进程争抢同一物理核的超线程兄弟，
        # 发端帧间隔 p95 29ms；自动识别大小核后把抓屏/准备/编码绑到能效核、主网络线程
        # 绑到性能核，100% CPU + 全动态 20 秒发端帧间隔 p95 19ms、超 30ms 仅 4 次。
        masks = inspect.getsource(host._hybrid_core_masks)
        self.assertIn("GetLogicalProcessorInformationEx", masks)
        self.assertIn("eff = buf[off + 9]", masks)
        raise_src = inspect.getsource(host._raise_current_thread_priority)
        self.assertIn("_video_thread_affinity_mask()", raise_src)
        self.assertIn("SetThreadAffinityMask", raise_src)
        self.assertIn("_pin_main_thread_to_performance_cores()", inspect.getsource(host.main))
        # 重连会重建整条管线（采集/准备/两个半屏线程/编码），核槽必须只在预留的前 5 颗
        # 性能核内轮转；旧实现按全部 8 颗轮转，第二次连接就会漂到主循环的 cores[5:].
        p_cores = [0x3, 0xC, 0x30, 0xC0, 0x300, 0xC00, 0x3000, 0xC000]
        with mock.patch.object(host, "_hybrid_core_masks", return_value=(0xF0000, 0xFFFF)):
            with mock.patch.object(host, "_HYBRID_P_CORES", p_cores):
                with mock.patch.object(host, "_VIDEO_THREAD_SLOT", 0):
                    masks = [host._video_thread_affinity_mask() for _ in range(12)]
        self.assertEqual(masks, [p_cores[i % 5] for i in range(12)])
        self.assertFalse(set(masks) & set(p_cores[5:]))
        self.assertIn("min(5, len(cores))", inspect.getsource(host._video_thread_affinity_mask))

    def test_parallel_half_scale_matches_full_frame_i420_and_uses_priority_workers(self) -> None:
        try:
            import cv2 as cv2_mod
            import numpy as np_mod
        except Exception:  # noqa: BLE001
            self.skipTest("需要 OpenCV 与 numpy")
        from concurrent.futures import ThreadPoolExecutor

        rng = np_mod.random.default_rng(123)
        frame = rng.integers(0, 256, size=(160, 320, 3), dtype=np_mod.uint8)
        out_w, out_h = 240, 60
        ref = cv2_mod.cvtColor(
            cv2_mod.resize(frame, (out_w, out_h), interpolation=cv2_mod.INTER_LINEAR),
            cv2_mod.COLOR_RGB2YUV_I420,
        )
        dst = np_mod.empty((out_h, out_w, 3), dtype=np_mod.uint8)
        with mock.patch.object(host, "np", np_mod):
            with ThreadPoolExecutor(max_workers=2) as pool:
                host._resize_rgb_split_into(frame, out_w, out_h, dst, pool, cv2_mod)
            got = cv2_mod.cvtColor(dst, cv2_mod.COLOR_RGB2YUV_I420)
            self.assertTrue(host._can_parallel_scale(frame, out_w, out_h))
            self.assertFalse(host._can_parallel_scale(frame[:, :, ::-1], out_w, out_h))
        self.assertTrue(np_mod.array_equal(got, ref))
        src = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn("initializer=_raise_current_thread_priority", src)
        self.assertIn("_resize_rgb_split_into(", src)
        self.assertIn("dst=prep_small_buf", src)
        self.assertIn("dst=yuv_slot.arr", src)
        self.assertIn("yuv_pool.checkout()", src)
        self.assertIn("yuv_pool.pin_cache(yuv_slot)", src)
        self.assertNotIn("_scale_to_i420_parallel", src)

    def test_parallel_third_scale_matches_full_frame_and_prep_thread_does_third(self) -> None:
        try:
            import cv2 as cv2_mod
            import numpy as np_mod
        except Exception:  # noqa: BLE001
            self.skipTest("需要 OpenCV 与 numpy")
        from concurrent.futures import ThreadPoolExecutor

        rng = np_mod.random.default_rng(321)
        frame = rng.integers(0, 256, size=(144, 320, 3), dtype=np_mod.uint8)
        out_w, out_h = 240, 60
        ref = cv2_mod.cvtColor(
            cv2_mod.resize(frame, (out_w, out_h), interpolation=cv2_mod.INTER_LINEAR),
            cv2_mod.COLOR_RGB2YUV_I420,
        )
        dst = np_mod.empty((out_h, out_w, 3), dtype=np_mod.uint8)
        with mock.patch.object(host, "np", np_mod):
            with ThreadPoolExecutor(max_workers=2) as pool:
                host._resize_rgb_thirds_into(frame, out_w, out_h, dst, pool, cv2_mod)
            got = cv2_mod.cvtColor(dst, cv2_mod.COLOR_RGB2YUV_I420)
        self.assertTrue(np_mod.array_equal(got, ref))
        src = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn("_resize_rgb_thirds_into(", src)
        self.assertIn("frame.shape[0] % 3 == 0", src)
        self.assertIn("_resize_rgb_split_into(", src)

    def test_video_frame_wrap_prefers_zero_copy_buffer_and_has_copy_fallback(self) -> None:
        class NewApi:
            @staticmethod
            def from_numpy_buffer(yuv, format="yuv420p"):
                return ("buffer", yuv, format)

            @staticmethod
            def from_ndarray(yuv, format="yuv420p"):
                return ("ndarray", yuv, format)

        class OldApi:
            @staticmethod
            def from_ndarray(yuv, format="yuv420p"):
                return ("ndarray", yuv, format)

        with mock.patch.object(host, "av", mock.Mock(VideoFrame=NewApi)):
            self.assertEqual(host._video_frame_from_yuv("yuv"), ("buffer", "yuv", "yuv420p"))
        with mock.patch.object(host, "av", mock.Mock(VideoFrame=OldApi)):
            self.assertEqual(host._video_frame_from_yuv("yuv"), ("ndarray", "yuv", "yuv420p"))
        src = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn("_video_frame_from_yuv(yuv)", src)
        self.assertNotIn('av.VideoFrame.from_ndarray(yuv, format="yuv420p")', src)

    def test_yuv_buffer_pool_never_reuses_pinned_or_inflight_slot(self) -> None:
        try:
            import numpy as np_mod
        except Exception:  # noqa: BLE001
            self.skipTest("需要 numpy")
        with mock.patch.object(host, "np", np_mod):
            pool = host.YuvBufferPool((6, 4), 1)
            first = pool.checkout()
            pool.pin_cache(first)
            pool.retain(first)
            pool.release(first)  # 还有一帧在编码，不能回池
            self.assertEqual(first.in_flight, 1)
            pool.release(first)
            self.assertEqual(first.in_flight, 0)
            self.assertFalse(first.in_pool)  # 仍被静屏缓存 pin 住，不能回池
            second = pool.checkout()
            self.assertIsNot(second, first)
            pool.pin_cache(second)  # 旧缓存解除 pin 后立即回池
            self.assertTrue(first.in_pool)
            reused = pool.checkout()
            self.assertIs(reused, first)
            self.assertTrue(np_mod.array_equal(reused.arr, first.arr))
            # 在飞计数归零且未 pin 的缓冲才回池，重复 release 不会重复入池
            pool.pin_cache(reused)  # 解除 second 的缓存 pin
            pool.release(second)
            pool.release(second)
            self.assertEqual(sum(1 for s in pool._free if s is second), 1)
        # 编码线程解析三元组并在 finally 归还槽位
        src = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn("frame_pts, yuv, yuv_slot = item", src)
        self.assertIn("yuv_pool.release(yuv_slot)", src)

    def test_parallel_real_cursor_path_matches_full_frame_pipeline(self) -> None:
        try:
            import cv2 as cv2_mod
            import numpy as np_mod
        except Exception:  # noqa: BLE001
            self.skipTest("需要 OpenCV 与 numpy")
        from concurrent.futures import ThreadPoolExecutor

        rng = np_mod.random.default_rng(456)
        frame = rng.integers(0, 256, size=(160, 320, 3), dtype=np_mod.uint8)
        out_w, out_h = 240, 60
        scale = out_w / 320
        calls = []

        def draw_stub(img, scale=1.0, inplace=False, monitor=0):
            calls.append((scale, inplace, monitor, tuple(img.shape)))
            # 故意让光标跨过上下半屏边界（out_half=30），验证先整帧缩放完成再统一叠光标。
            img[20:42, 10:50] = np_mod.array([255, 0, 0], dtype=np_mod.uint8)
            return img

        small_ref = cv2_mod.resize(frame, (out_w, out_h), interpolation=cv2_mod.INTER_LINEAR)
        draw_stub(small_ref, scale=scale, inplace=True, monitor=0)
        ref = cv2_mod.cvtColor(small_ref, cv2_mod.COLOR_RGB2YUV_I420)
        dst = np_mod.empty((out_h, out_w, 3), dtype=np_mod.uint8)
        with mock.patch.object(host, "np", np_mod):
            with ThreadPoolExecutor(max_workers=2) as pool:
                host._resize_rgb_split_into(frame, out_w, out_h, dst, pool, cv2_mod)
        draw_stub(dst, scale=scale, inplace=True, monitor=0)
        got = cv2_mod.cvtColor(dst, cv2_mod.COLOR_RGB2YUV_I420)
        self.assertEqual(len(calls), 2)  # 参考管线 1 次 + 并行管线 1 次
        self.assertTrue(np_mod.array_equal(got, ref))

    def test_static_frame_reuses_converted_i420_and_new_frame_always_reconverts(self) -> None:
        source = inspect.getsource(host.CapturePipeline._run_inner)
        # 真静屏（fresh=False 且光标没动）才能复用 I420；新画面（fresh=True）必须重算，
        # 禁止回到按数组对象身份判静屏（dxcam 新画面复用同一个内部数组，会定格画面）。
        self.assertNotIn('frame is avcc_yuv_cache["frame"]', source)
        self.assertIn("not fresh", source)
        self.assertIn("fresh = True", source)
        self.assertIn("np.copyto(init_buf, first)", source)
        self.assertIn("publish_tick(init_buf)", source)
        self.assertIn('avcc_yuv_cache["yuv"] = yuv', source)
        self.assertIn('avcc_yuv_cache["cursor"] = cursor_key', source)
        self.assertIn('avcc_yuv_cache["base"] = base', source)
        self.assertIn('avcc_yuv_cache["base"] = None', source)
        self.assertIn("cursor_overlay_state(self.monitor)", source)
        self.assertIn("def state_key", inspect.getsource(host.CursorOverlay))

    def test_p2p_only_never_spills_video_to_ws_relay(self) -> None:
        # 平台服务器不再承担视频流量：控制端声明 p2pOnly 后，主机端只走 P2P DataChannel，
        # 直连未建立/断开时直接丢帧，绝不把视频写进平台 WS 中继。
        init_src = inspect.getsource(host.CapturePipeline.__init__)
        fmp4_src = inspect.getsource(host.Fmp4Pipeline.__init__)
        whole = inspect.getsource(host)
        self.assertIn("p2p_only: bool = False", init_src)
        self.assertIn("self.p2p_only = bool(p2p_only)", init_src)
        self.assertIn("p2p_only: bool = False", fmp4_src)
        self.assertIn("self.p2p_only = bool(p2p_only)", fmp4_src)
        self.assertIn('req_p2p_only = bool(event.get("p2pOnly"))', whole)
        self.assertIn('"p2p_only": req_p2p_only', whole)
        self.assertIn('if getattr(pipe, "p2p_only", False):', whole)
        self.assertIn("cur_pipe.p2p_only = req_p2p_only", whole)
        self.assertIn('if last_start_spec and last_start_spec.get("p2p_only"):', whole)
        self.assertIn("平台只做信令，不转发音频媒体", whole)

    def test_capture_late_frame_does_not_catch_up_with_burst(self) -> None:
        source = inspect.getsource(host.CapturePipeline._run_inner)
        # 固定绝对节拍推进（支持 60/90 等目标帧率），落后超过一拍才重置相位，不连追补发突刺。
        self.assertNotIn("next_target = present + interval + safety_s", source)
        self.assertIn("next_target = now + interval + safety_s", source)
        self.assertIn("next_target += interval", source)
        self.assertIn("if next_target < now - interval:", source)
        self.assertNotIn("next_tick = now", source)
        self.assertNotIn("elif now - next_tick > interval * 2:", source)

    def test_avcc_defaults_cap_width_to_1080p_and_bitrate_by_direct_mode(self) -> None:
        source = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn('os.environ.get("IHUI_AVCC_MAX_WIDTH", "1920")', source)
        self.assertIn(
            'os.environ.get("IHUI_AVCC_MAX_BITRATE_MBPS", "30" if self.p2p_direct else "8")',
            source,
        )
        fmp4_source = inspect.getsource(host.Fmp4Pipeline._make_writer)
        self.assertIn('os.environ.get("IHUI_AVCC_MAX_WIDTH", "1920")', fmp4_source)
        self.assertIn(
            'os.environ.get("IHUI_AVCC_MAX_BITRATE_MBPS", "30" if self.p2p_direct else "8")',
            fmp4_source,
        )

    def test_fmp4_uses_p4_keyframe_preset_with_one_second_gop(self) -> None:
        # p1 的 IDR 约 344KB，要多拆一段串行发；p4 编得动且关键帧更小，
        # 同时保留 1 秒 GOP 保证断线重连/随机访问恢复速度，不能退回 p1 或放大 GOP。
        # 用帧内刷新替代每秒大 IDR、禁用场景切换强插 IDR，避免 379KB 关键帧拖出缺口。
        self.assertEqual(host.NVENC_FMP4_OPTS.get("preset"), "p4")
        self.assertEqual(host.NVENC_FMP4_OPTS.get("intra-refresh"), "1")
        # h264_nvenc 只认 no-scenecut；旧 sc_threshold 被 FFmpeg 静默忽略，等于没关场景切换强插 IDR。
        self.assertEqual(host.NVENC_FMP4_OPTS.get("no-scenecut"), "1")
        self.assertNotIn("sc_threshold", host.NVENC_FMP4_OPTS)
        source = inspect.getsource(host.Fmp4Pipeline._make_writer)
        self.assertIn('nvenc_opts["g"] = str(max(1, self.fps))', source)

    def test_avcc_uses_p1_preset_at_all_bitrates_for_high_load_headroom(self) -> None:
        # 2026-12-30 高负载实测：p4 在系统 60%~90% 并发负载下 NVENC 延迟 7.1ms、整帧 17~21ms，
        # 掉到 45~58 帧并排队丢帧；p1 把硬件编码延迟压到 3.6ms，实时与全动态基准均稳定 60.0 帧。
        # 新控制端已用帧内刷新摊平关键帧尖峰，因此 AVCC 全码率档统一 p1，不再按码率切回 p4。
        for mbps in (1.2, 3.0, 8.0, 12.0, 30.0):
            # 老控制端不声明 keyframeReq：必须保留每秒周期 IDR，不能启用帧内刷新后让旧页面黑屏。
            legacy = host.avcc_nvenc_options(mbps)
            self.assertEqual(legacy["preset"], "p1")
            self.assertEqual(legacy.get("no-scenecut"), "1")
            self.assertNotIn("intra-refresh", legacy)
            self.assertNotIn("forced-idr", legacy)
            self.assertNotIn("sc_threshold", legacy)
            # 新控制端按需请求关键帧：帧内刷新摊平每秒大 IDR 尖峰，forced-idr 保证请求能立刻产出 IDR。
            opts = host.avcc_nvenc_options(mbps, keyframe_request=True)
            self.assertEqual(opts["preset"], "p1")
            self.assertEqual(opts.get("no-scenecut"), "1")
            self.assertEqual(opts.get("intra-refresh"), "1")
            self.assertEqual(opts.get("forced-idr"), "1")
            self.assertNotIn("sc_threshold", opts)
        source = inspect.getsource(host.make_encoder)
        self.assertIn("avcc_nvenc_options(bitrate_mbps, keyframe_request)", source)
        self.assertIn("keyframe_request=self.keyframe_request", inspect.getsource(host.CapturePipeline._run_inner))
        start_source = inspect.getsource(host.run)
        self.assertIn('event.get("keyframeReq")', start_source)
        self.assertIn("keyframe_request=want_keyframe_req", start_source)

    def test_split_annexb_fast_scanner_matches_start_code_semantics(self) -> None:
        # 3 字节起始码与 4 字节起始码混用：4 字节多出的前导 0 留在上一段尾部（保持历史语义）。
        data = b"\x00\x00\x00\x01\x65AB\x00\x00\x01\x41CD\x00\x00\x00\x01\x06"
        self.assertEqual(
            host.split_annexb(data),
            [b"\x65AB", b"ACD\x00", b"\x06"],
        )
        self.assertEqual(host.split_annexb(b""), [])
        self.assertEqual(host.split_annexb(b"\x65no-start-code"), [b"\x65no-start-code"])
        # 起始码拆包必须走 C 层 bytes.find，不能再逐字节 Python 循环抢 GIL。
        source = inspect.getsource(host.split_annexb)
        self.assertIn("data.find(sep, pos)", source)
        self.assertNotIn("while i + 2 < n", source)

    def test_avcc_keyframe_request_marks_next_frame_i(self) -> None:
        pipe = host.CapturePipeline(60, 8)

        class _Frame:
            pict_type = 0

        frame = _Frame()
        self.assertFalse(pipe._consume_keyframe_request(frame))
        self.assertEqual(frame.pict_type, 0)
        pipe.request_keyframe()
        self.assertTrue(pipe._consume_keyframe_request(frame))
        self.assertEqual(frame.pict_type, 1)
        # 一次请求只消费一帧，后续帧继续走帧内刷新，不重复强插大关键帧。
        self.assertFalse(pipe._consume_keyframe_request(frame))

    def test_keyframe_request_reaches_pipeline_from_p2p_and_ws(self) -> None:
        handler_source = inspect.getsource(host.run)
        self.assertIn('event.get("type") == "__keyframe_req"', handler_source)
        self.assertIn('kind == "keyframe_req"', handler_source)
        self.assertIn("request_pipeline_keyframe()", handler_source)
        self.assertIn(
            "self._consume_keyframe_request(vf)",
            inspect.getsource(host.CapturePipeline._run_inner),
        )


class FastLaneFailoverTests(unittest.TestCase):
    def test_normal_uses_lane0_even_when_backups_empty(self) -> None:
        self.assertEqual(host.choose_fast_frame_lane([0, 0, 0], [0.0, 0.0, 0.0], 100.0, 0.45), 0)

    def test_stalled_lane0_switches_to_idle_backup(self) -> None:
        # lane 0 阻塞 0.5s，lane 1 空闲、lane 2 正在忙 -> 选 lane 1
        self.assertEqual(
            host.choose_fast_frame_lane([8, 0, 1], [99.5, 0.0, 99.9], 100.0, 0.45), 1
        )

    def test_brief_write_slowness_below_threshold_keeps_lane0(self) -> None:
        # 0.2s 写耗时可能只是关键帧突发，不切换，避免多路乱序
        self.assertEqual(
            host.choose_fast_frame_lane([8, 0, 0], [99.8, 0.0, 0.0], 100.0, 0.45), 0
        )

    def test_all_backups_stalled_falls_back_to_lane0(self) -> None:
        self.assertEqual(
            host.choose_fast_frame_lane([8, 8, 8], [99.0, 99.0, 99.0], 100.0, 0.45), 0
        )

    def test_payload_send_no_longer_has_fatal_8s_timeout(self) -> None:
        source = inspect.getsource(host.run)
        self.assertNotIn('wait_for(ws.send(payload), timeout=8.0)', source)
        self.assertIn("choose_fast_frame_lane(", source)


class FirstFrameStallGraceTests(unittest.TestCase):
    def test_cold_start_gets_35s_first_frame_grace_not_8s_watchdog(self) -> None:
        source = inspect.getsource(host.run)
        self.assertNotIn('cold and cur_phase == "capture"', source)
        self.assertIn("elif cold:\n                                stall_limit = 35.0", source)
        self.assertIn("stall_limit = _MEDIA_IMPORT_TIMEOUT_SEC", source)


class StopClearsWatchingTests(unittest.TestCase):
    def test_viewer_stop_clears_watching_before_watchdog_can_restart_pipeline(self) -> None:
        source = inspect.getsource(host.run)
        marker = 'elif kind == "stop":'
        start = source.index(marker)
        block = source[start : start + 700]
        self.assertIn("viewer_watching = False", block)
        self.assertIn("apply_anti_sleep(False)", block)
        # 观看态必须在进入 pipeline_lock 停管线之前清掉，避免看门狗在停流过程中抢重建
        self.assertLess(block.index("viewer_watching = False"), block.index("async with pipeline_lock:"))


class P2POutboxTests(unittest.TestCase):
    class _FakeVideoChannel:
        def __init__(self) -> None:
            self.readyState = "open"
            self.bufferedAmount = 0
            self.sent: list[bytes] = []

        def send(self, data: bytes) -> None:
            self.sent.append(data)

    class _FakePC:
        def __init__(self, state: str) -> None:
            self.connectionState = state

    def test_send_unit_queues_segments_without_blocking_event_loop(self) -> None:
        session = host.P2PSession(lambda _event: None)
        channel = self._FakeVideoChannel()
        session.video = channel
        session.pc = self._FakePC("connected")
        self.assertTrue(session.active)
        self.assertTrue(session.send_unit(b"x" * (host.P2P_SEG * 2 + 10)))
        self.assertEqual(channel.sent, [])
        self.assertEqual(len(session._outbox), 3)
        self.assertEqual(session._outbox_bytes, sum(len(msg) for msg in session._outbox))

    def test_disconnected_pc_stops_accepting_even_if_channel_still_says_open(self) -> None:
        session = host.P2PSession(lambda _event: None)
        channel = self._FakeVideoChannel()
        session.video = channel
        session.pc = self._FakePC("disconnected")
        self.assertFalse(session.active)
        self.assertFalse(session.send_unit(b"frame"))
        self.assertEqual(session._outbox_bytes, 0)

    def test_host_websocket_disables_permessage_deflate_for_video_lanes(self) -> None:
        source = inspect.getsource(host._connect_host_lane)
        self.assertIn('"compression": None', source)

    def test_drain_loop_has_real_yield_and_channel_backpressure(self) -> None:
        source = inspect.getsource(host.P2PSession.drain_loop)
        self.assertIn("8 * 1024", source)
        self.assertIn("P2P_YIELD_BYTES", source)
        # 正常路径按字节预算 sleep(0) 让出调度，不能每片依赖毫秒定时器：Windows IOCP
        # 等待粒度约 15.6ms，每片 sleep(0.001) 会把 8Mbps 帧率拖到 20~30fps；
        # 只有 bufferedAmount 超过 8KB 的真背压分支才 sleep(0.001) 真正等待排空。
        self.assertIn("await asyncio.sleep(0)", source)
        self.assertIn("await asyncio.sleep(0.001)", source)
        self.assertNotIn("await asyncio.sleep(0.01)", source)
        self.assertNotIn("_sent_since_yield", source)

    def test_low_latency_event_loop_clamps_windows_clock_resolution(self) -> None:
        loop = host.new_low_latency_event_loop()
        try:
            self.assertLessEqual(loop._clock_resolution, 0.001)
        finally:
            loop.close()
        src = inspect.getsource(host.new_low_latency_event_loop)
        self.assertIn("_clock_resolution", src)

    def test_close_times_out_when_transport_close_hangs(self) -> None:
        class _HangingPC:
            async def close(self) -> None:
                await asyncio.sleep(30)

        session = host.P2PSession(lambda _event: None)
        session.pc = _HangingPC()
        started = time.monotonic()
        asyncio.run(asyncio.wait_for(session.close(), timeout=5.0))
        self.assertLess(time.monotonic() - started, 1.5)
        self.assertIsNone(session.pc)
        self.assertIn("timeout=0.6", inspect.getsource(host.P2PSession.close))

    def test_fast_lan_offer_skips_stun_and_wan_resolves_domestic_stun(self) -> None:
        with mock.patch.object(host, "_public_stun_url", return_value="stun:106.13.248.6:3478"):
            self.assertEqual(host.p2p_stun_urls(True), [])
            self.assertEqual(host.p2p_stun_urls(False), ["stun:106.13.248.6:3478"])
        self.assertFalse(host._is_usable_stun_ip("198.18.0.1"))
        self.assertFalse(host._is_usable_stun_ip("192.168.1.244"))
        self.assertFalse(host._is_usable_stun_ip("127.0.0.1"))
        self.assertTrue(host._is_usable_stun_ip("106.13.248.6"))
        source = inspect.getsource(host.P2PSession.handle_offer)
        self.assertIn('event.get("fast")', source)
        self.assertIn("p2p_stun_urls(fast_lan)", source)
        self.assertIn("asyncio.to_thread(p2p_stun_urls, fast_lan)", source)
        self.assertIn("if not fast_lan:", source)
        self.assertIn("_offer_lock", inspect.getsource(host.P2PSession.__init__))
        self.assertIn("self.pc is pc", source)
        self.assertNotIn("stun.cloudflare.com", inspect.getsource(host.p2p_stun_urls))
        self.assertIn("198.18.0.0/15", inspect.getsource(host._is_usable_stun_ip))
        self.assertIn("dns.alidns.com/resolve", inspect.getsource(host._stun_ipv4_from_doh))
        self.assertIn("stun-route-warm", inspect.getsource(host.main))

    def test_spare_lane_failure_keeps_main_fast_direct(self) -> None:
        self.assertTrue(host.preserve_p2p_on_lane_failure(1, True, True))
        self.assertTrue(host.preserve_p2p_on_lane_failure(2, True, False))
        self.assertFalse(host.preserve_p2p_on_lane_failure(0, True, True))
        self.assertFalse(host.preserve_p2p_on_lane_failure(1, False, True))


class DesktopEngineIsolationTests(unittest.TestCase):
    def test_token_source_uses_in_memory_host_token_without_disk_or_network(self) -> None:
        source = host.TokenSource("https://example.invalid", "", host_token="HOST-TICKET")
        self.assertTrue(source.uses_host_token)
        self.assertEqual(source.ticket("https://example.invalid"), "HOST-TICKET")
        self.assertEqual(source.ticket(), "HOST-TICKET")

    def test_memory_host_token_skips_password_login(self) -> None:
        self.assertFalse(host.needs_password_login("", "HOST-TICKET", ""))
        self.assertFalse(host.needs_password_login("", "", r"C:\cred.json"))
        self.assertFalse(host.needs_password_login("ACCESS", "", ""))
        self.assertTrue(host.needs_password_login("", "", ""))

    def test_pair_code_file_can_be_isolated_for_desktop_engine(self) -> None:
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            target = os.path.join(tmp, "state", "pair.txt")
            old = os.environ.get("IHUI_REMOTE_PAIR_FILE")
            os.environ["IHUI_REMOTE_PAIR_FILE"] = target
            try:
                self.assertEqual(host._pair_code_file(), target)
                host._record_pair_code("ABCD2345")
                self.assertEqual(host._load_last_pair_code(), "ABCD2345")
            finally:
                if old is None:
                    os.environ.pop("IHUI_REMOTE_PAIR_FILE", None)
                else:
                    os.environ["IHUI_REMOTE_PAIR_FILE"] = old

    def test_heartbeat_map_name_can_be_isolated_for_desktop_engine(self) -> None:
        import heartbeat_bus

        old = os.environ.get("IHUI_REMOTE_HEARTBEAT_MAP")
        os.environ["IHUI_REMOTE_HEARTBEAT_MAP"] = r"Local\IHUI-Test-Heartbeat-Desktop"
        try:
            self.assertEqual(heartbeat_bus.map_name(), r"Local\IHUI-Test-Heartbeat-Desktop")
        finally:
            if old is None:
                os.environ.pop("IHUI_REMOTE_HEARTBEAT_MAP", None)
            else:
                os.environ["IHUI_REMOTE_HEARTBEAT_MAP"] = old
        self.assertEqual(heartbeat_bus.map_name(), heartbeat_bus.MAP_NAME)


class FirewallAutoSetupTests(unittest.TestCase):
    def test_firewall_netsh_args_bind_current_exe(self) -> None:
        add = host._firewall_netsh_args("missing")
        self.assertIn("add", add)
        self.assertIn("rule", add)
        self.assertIn(f"name={host.FIREWALL_RULE}", add)
        self.assertIn(f"program={os.path.normpath(sys.executable)}", add)
        self.assertIn("protocol=udp", add)
        self.assertIn("action=allow", add)
        self.assertIn("profile=any", add)
        upd = host._firewall_netsh_args("wrong")
        self.assertIn("set", upd)
        self.assertIn("new", upd)
        self.assertIn(f"program={os.path.normpath(sys.executable)}", upd)

    def test_firewall_rule_state_reads_program_path(self) -> None:
        import subprocess

        fake_out = (
            "规则名称: IHUI-Remote-P2P-UDP\n"
            "Program: C:\\IHUI\\runtime\\python.exe\n"
        ).encode("utf-8")
        ok = subprocess.CompletedProcess([], 0, fake_out, b"")
        with unittest.mock.patch.object(host.subprocess, "run", return_value=ok), unittest.mock.patch.object(
            host.sys, "executable", r"C:\IHUI\runtime\python.exe"
        ):
            self.assertEqual(host._firewall_rule_state(), "valid")
            with unittest.mock.patch.object(host.sys, "executable", r"C:\Other\python.exe"):
                self.assertEqual(host._firewall_rule_state(), "wrong")
        missing = subprocess.CompletedProcess([], 1, b"", b"")
        with unittest.mock.patch.object(host.subprocess, "run", return_value=missing):
            self.assertEqual(host._firewall_rule_state(), "missing")

    def test_firewall_non_admin_never_prompts_uac(self) -> None:
        self.assertFalse(hasattr(host, "_request_firewall_elevation"))
        with mock.patch.object(host.sys, "platform", "win32"), mock.patch.dict(
            os.environ, {"IHUI_SKIP_FIREWALL_CHECK": ""}
        ), mock.patch.object(host, "_firewall_rule_state", return_value="missing"), mock.patch.object(
            host, "_is_admin", return_value=False
        ), mock.patch.object(host, "_run_netsh_firewall") as run:
            host.ensure_p2p_firewall()
        run.assert_not_called()

    def test_firewall_admin_silently_adds_rule(self) -> None:
        with mock.patch.object(host.sys, "platform", "win32"), mock.patch.dict(
            os.environ, {"IHUI_SKIP_FIREWALL_CHECK": ""}
        ), mock.patch.object(
            host, "_firewall_rule_state", side_effect=["missing", "valid"]
        ), mock.patch.object(host, "_is_admin", return_value=True), mock.patch.object(
            host, "_run_netsh_firewall", return_value=True
        ) as run:
            host.ensure_p2p_firewall()
        run.assert_called_once_with(host._firewall_netsh_args("missing"))


class P2PWarmTests(unittest.TestCase):
    def test_p2p_warm_packet_is_stun_binding_indication(self) -> None:
        packet = host._p2p_warm_packet()
        self.assertEqual(len(packet), 20)
        self.assertEqual(packet[:4], b"\x00\x11\x00\x00")
        self.assertEqual(packet[4:8], b"\x21\x12\xa4\x42")

    def test_warm_remote_candidates_sends_outbound_and_skips_unusable(self) -> None:
        from types import SimpleNamespace

        class DummyUdp:
            def __init__(self) -> None:
                self.calls = []

            def sendto(self, data, addr) -> None:
                self.calls.append((data, addr))

        for host_addr, remotes, expected in (
            (
                "192.168.1.5",
                [
                    SimpleNamespace(host="192.168.1.9", port=6000),
                    SimpleNamespace(host="abc.local", port=6001),
                    SimpleNamespace(host="::1", port=6002),
                    SimpleNamespace(host="192.168.1.9", port=0),
                ],
                [("192.168.1.9", 6000)],
            ),
            (
                "::1",
                [SimpleNamespace(host="2001:db8::9", port=7000), SimpleNamespace(host="192.168.1.9", port=6000)],
                [("2001:db8::9", 7000)],
            ),
        ):
            udp = DummyUdp()
            proto = SimpleNamespace(transport=udp, local_candidate=SimpleNamespace(host=host_addr, port=5000))
            conn = SimpleNamespace(_protocols=[proto], _remote_candidates=remotes)
            pc = SimpleNamespace(**{"_RTCPeerConnection__iceTransports": [SimpleNamespace(_connection=conn)]})
            sent = host._warm_remote_candidates_once(pc)
            self.assertEqual(sent, len(expected))
            self.assertEqual([(c[1][0], c[1][1]) for c in udp.calls], expected)
            for data, _ in udp.calls:
                self.assertEqual(len(data), 20)
                self.assertEqual(data[:2], b"\x00\x11")

    def test_warm_task_stops_after_connection_closes(self) -> None:
        from types import SimpleNamespace

        session = host.P2PSession(lambda event: None)
        called = []
        with mock.patch.object(host, "_warm_remote_candidates_once", side_effect=lambda pc: called.append(1) or 1), mock.patch.object(
            host.asyncio, "sleep", mock.AsyncMock(return_value=None)
        ):
            pc = SimpleNamespace(connectionState="closed")
            session.pc = pc
            asyncio.run(session._keep_p2p_warm(pc))
        self.assertEqual(called, [])

class InPlaceBitrateTests(unittest.TestCase):
    def test_request_bitrate_queues_encoder_swap_without_stopping_capture(self) -> None:
        pipe = host.CapturePipeline(60, 8, 1920)
        pipe.request_bitrate(3.6)
        self.assertEqual(pipe._requested_bitrate_mbps, 3.6)
        self.assertTrue(pipe._keyframe_req.is_set())
        self.assertFalse(pipe.running)

    def test_request_bitrate_ignores_invalid_values(self) -> None:
        pipe = host.CapturePipeline(60, 8, 1920)
        for bad in (0, -1, float("nan"), "not-a-number"):
            pipe.request_bitrate(bad)  # type: ignore[arg-type]
        self.assertIsNone(pipe._requested_bitrate_mbps)
        self.assertFalse(pipe._keyframe_req.is_set())

    def test_start_branch_prefers_in_place_bitrate_swap_before_rebuild(self) -> None:
        source = Path(host.__file__).read_text(encoding="utf-8")
        swap = source.index("cur_pipe.request_bitrate(req_bitrate)")
        self.assertIn("bitrate_only = (", source)
        self.assertIn("原地换编码器不重建采集管线", source)
        rebuild = source.index("收到画质/帧率切换请求", swap)
        self.assertLess(swap, rebuild)

    def test_avcc_worker_swaps_encoder_and_requests_fresh_headers(self) -> None:
        source = inspect.getsource(host.CapturePipeline._run_inner)
        self.assertIn("nonlocal ctx", source)
        self.assertIn("码率原地切换", source)
        self.assertIn("self.sent_ready = False", source)
        self.assertIn("del old_ctx", source)
        self.assertNotIn("old_ctx.close()", source)


if __name__ == "__main__":
    unittest.main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
