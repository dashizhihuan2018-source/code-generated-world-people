# 署名与修改

人物网格与纹理来自 Digital Reality Lab 的 HSRD-100 (2025)，依 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。保留原人物编号，转换为米制、减面、重算法线、重采样贴图、标定关节、添加蒙皮和行走动画。

- [RW0001 · 绿条纹衫步行者](https://huggingface.co/datasets/digitalrealitylab/HSRD-100/tree/9cc5e9c138dd310dc88c95c80e5db0a3ecb7971a/data/HSR0015/HSR0015-Body-035)
- [RW0006 · 整理夹克的人](https://huggingface.co/datasets/digitalrealitylab/HSRD-100/tree/9cc5e9c138dd310dc88c95c80e5db0a3ecb7971a/data/HSR0042/HSR0042-Body-014)
- [RW0009 · 灰开衫步行者](https://huggingface.co/datasets/digitalrealitylab/HSRD-100/tree/9cc5e9c138dd310dc88c95c80e5db0a3ecb7971a/data/HSR0112/HSR0112-Body-036)

动作参考为 [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9) 的 f_walk_neutral、m_walk_neutral_01 和 f_walk_neutral_01。截取周期曲线后重定向肩、肘、髋和头部运动，下肢按鞋底几何及支撑相位求解。保留 [Microsoft MIT 声明](LICENSE-Rocketbox.txt)。
