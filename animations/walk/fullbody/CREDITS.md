# Rocketbox 全身步行

Copyright (c) 2020 Microsoft. [MIT 许可](LICENSE-Rocketbox.txt)。
[原始角色、贴图与动作文件摘要](sources.json) 来自 [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9)。

沿用 RW0016 和 RW0019。保留 80 骨骼层级和原角色权重，转换为米制和 WebP 图集。修补退化法线，微调手指和腕肘姿态，平滑周期接缝，按鞋底速度计算支撑期位移，平滑骨盆轨迹后用双段逆运动学校正摆动脚。ready 内为已烘焙的步行动作版本。

提取与转换流程沿用代码生成世界贡献者的 Rocketbox 处理脚本并作上述修改。
