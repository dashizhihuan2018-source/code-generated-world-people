> 近景行走请优先使用 [RW0016 与 RW0019 全身步行动作](fullbody/README.md)。以下三件为历史试作，原始扫描姿态会限制摆臂，尤其是整理衣襟的人物。

# 三组真人扫描行走动作

这些文件是已有固定编号的动作版本。每件 GLB 自带贴图、蒙皮和可循环的原地 Walk 动作。米制，Y 向上，局部 +Z 为前方。每次完整循环包含左右各一步。

| 人物 | 循环时长 | 每循环前进距离 |
| --- | ---: | ---: |
| [RW0001 · 绿条纹衫步行者](models/RW0001.glb) | 1.117 秒 | 1.360 米 |
| [RW0006 · 整理夹克的人](models/RW0006.glb) | 1.152 秒 | 1.130 米 |
| [RW0009 · 灰开衫步行者](models/RW0009.glb) | 1.208 秒 | 1.125 米 |

## Three.js 使用

给每个角色独立计时。将人物放在平坦的步行面上，用同一个累计路程驱动位置和动画。下面的函数接收已载入的 glTF、路径起点、水平单位方向和累计路程。场景中只需添加一次 gltf.scene。

```js
import * as THREE from 'three'
import { presets } from './driver.js'

export function walker(gltf, id) {
  const [stride, period] = presets[id]
  const mixer = new THREE.AnimationMixer(gltf.scene)
  mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'Walk')).play()
  return (start, dir, metres) => {
    gltf.scene.position.copy(start).addScaledVector(dir, metres)
    gltf.scene.rotation.y = Math.atan2(dir.x, dir.z)
    mixer.setTime(metres / stride * period)
  }
}
```

直接播放 GLB 时无需再对网格做变形。动作使用独立关节矩阵驱动，适合重放，无法直接替代标准人体层级骨架。夹克人物保留双手整理衣襟的姿态。脚掌锁定针对平地，楼梯和坡面需另行匹配落脚点。

## 重建与检查

安装 package.json 中指定版本的 three 后用 `node test.mjs` 验证三件 GLB 的首尾、循环及最低点。用 `node bake.mjs models/RW0001.glb rebuilt.glb` 可从文件内的绑定网格重新生成动作。driver.js 的权重按本目录轻量网格标定。cycles.js 保留动作来源、摘要和周期曲线。详见 [署名与修改](NOTICE.md)。
