# 代码生成世界 · people

[统一图鉴](https://dashizhihuan2018-source.github.io/code-generated-world/)支持按编号查询、预览和下载。

本仓存放本分类的公开模型和配方，作者、来源和许可见 catalogs 中对应的署名清单。

[校园行人 · 10 件](catalogs/rocketbox-walkers-v1.json) 来自 [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9)，Copyright (c) 2020 Microsoft。各目录含 MIT 许可。改编包含蒙皮转换、贴图整合、步幅和脚底校正。GLB 为米制，Y 向上，正 Z 朝前。Walk 为原地循环，按 scene.userData.stride 的米数推进一个周期，Idle 用于站立。

## 微软人物库

[逐件预览](https://dashizhihuan2018-source.github.io/code-generated-world/?collection=rocketbox#library) · [115 人清单](catalogs/rocketbox-115.json)

40 名成人、71 名职业角色和 4 名儿童，含上方 10 名校园行人。每人一份米制 GLB，Y 向上、正 Z 朝前。播放 Walk 时每秒前移 stride / walkSeconds 米，按缩放同比调整，停步时播放 Idle。儿童使用缩放后的步态。适合中远景，未保留面部表情通道。每件目录附 Microsoft MIT 许可。

新增 105 人以 [CodePawl 的 MIT 转换件](https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb) 为基础，加入微软动作、蒙皮整理、贴图优化和脚底校正。清单内 source 指向微软原件，riggedSource 指向带原始表情通道的转换来源（如有）。请保留各目录的版权与授权声明。
