# 3D 人体解剖模型 · 来源与许可

本目录下的 `*.glb`（body-shell / skeletal / muscular / cardiovascular / nervous / digestive / respiratory / urinary / endocrine / lymphatic / reproductive）来自开源三维解剖图谱 **Z-Anatomy**（https://www.z-anatomy.com ，许可 CC BY-SA 4.0），经由 **Vanatome**（https://github.com/vixotic/Vanatome ，1.4.0 版分系统 GLB）适配为浏览器可直接加载的 glTF 2.0 二进制。

- Z-Anatomy 基于 **BodyParts3D**（© The Database Center for Life Science, CC BY-SA 2.1 JP）构建。
- 本仓对模型做了离线瘦身：weld（焊接重复顶点）→ simplify（面数简化 50%，误差 0.1%）→ quantize（KHR_mesh_quantization 量化）。未修改节点名称与 anatomyId 元数据。
- 依据 CC BY-SA 4.0 相同方式共享条款，本目录内由 Z-Anatomy 衍生的 GLB 同样以 CC BY-SA 4.0 许可提供，再次分发请保留本署名。
- 经络、筋膜链为本站依据体表标志自绘的示意曲线（非解剖学精确数据），不来自 Z-Anatomy。
