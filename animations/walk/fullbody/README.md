# 全身步行动作

在平地上使用下列已烘焙 GLB。人物单位为米，Y 轴向上，前方为局部 +Z。每个文件有一条原地 Walk 循环，内含左右两步。每件沿用总库原编号。

| 文件 | 周期 | 每周期前进 | 原型 |
| --- | ---: | ---: | --- |
| [RW0016](ready/RW0016.glb) | 1.207 秒 | 1.5244 米 | Female_Adult_07 |
| [RW0019](ready/RW0019.glb) | 1.126 秒 | 1.4951 米 | Male_Adult_06 |

## Three.js 播放

每人独立加载，先向场景添加 gltf.scene，再以秒为单位传入累计时间。路程和骨骼使用同一时钟。速度变化时传入累计的动画时间。缩放角色时同步缩放位移。

```js
import { AnimationMixer, Vector3 } from 'three'
export function play(gltf, start, yaw) {
  const { scene, animations } = gltf
  const clip = animations.find(a => a.name === 'Walk')
  const mixer = new AnimationMixer(scene)
  mixer.clipAction(clip).play()
  const forward = new Vector3(Math.sin(yaw), 0, Math.cos(yaw))
  scene.rotation.y = yaw
  return seconds => {
    mixer.setTime(seconds)
    scene.position.copy(start).addScaledVector(forward,
      seconds * scene.userData.stride / clip.duration)
  }
}
```

## 动态控制与验证

需要临时侧头或调节摆臂时，改用 models 内的源动作与 fullbody.js。调用 walker(gltf)，将返回的 root 加入场景。传入相同的累计周期数 c，使用 pose(c, { look, nod, relax }) 摆姿及 track(c) 取得局部位移。角度用弧度，位移须随行走朝向旋转。ready 中已包含步态校正，切勿重复施加驱动。坡道、台阶和路径急转需重新确定落脚点。

安装 three 后运行 npm test，分别复查动态驱动与标准动画回放。node bake.mjs 可从 models 重新生成 ready。若从 FBX 开始，按 sources.json 准备 verified 目录，建立空 bake 目录，用 Blender 后台执行 extract.py，双横线后传入四个 FBX 的路径。在同目录以安装 NumPy、SciPy、Pillow 的 Python 运行 pack.py。

[来源及修改](CREDITS.md) · [MIT 许可](LICENSE-Rocketbox.txt)
