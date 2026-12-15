# RW0019 外拉开门与进门

[RW0019-PullAndEnter.glb](RW0019-PullAndEnter.glb) 内含一条 5 秒的 PullAndEnter 动作。从门的外侧斜向接近，减速停步，左手握住竖拉手向外拉。松手后侧身跨过门线，在室内转正。80 骨骼，以 48 Hz 烘焙。保留人物位移，单次播放，无需叠加步速。

坐标为米，Y 轴向上，室外为 +Z，门内为 −Z。门扇和场景由使用方提供。关闭时竖拉手中心投影为原点，接触高度为 1.24 米，门轴位于 (−1.63695, 0, −0.2045)，拉手相对于轴心位于 (1.63695, 1.24, 0.2045)。以起始方向为零，按 opening(seconds * 24) 设置门扇绕 Y 轴的角度，单位为弧度。第 20 至 33 帧为左手接触段，21 帧后门向外转动，79 帧开至 −84 度后短暂停留，随后开始缓慢回转。动作结束时门仍开着。

使用 Three.js 加载 GLB 后，可把门和人物放在同一个父节点下，按以下方式更新。

```js
import {AnimationMixer, LoopOnce} from 'three'
import {opening} from './motion.js'
export function play(gltf, hinge) {
  const mixer = new AnimationMixer(gltf.scene)
  const action = mixer.clipAction(gltf.animations.find(a => a.name === 'PullAndEnter'))
  action.setLoop(LoopOnce, 1)
  action.clampWhenFinished = true
  action.play()
  mixer.update(0)
  return dt => {
    mixer.update(dt)
    hinge.rotation.y = opening(action.time * 24)
  }
}
```

在上级目录安装 three 后执行 node pull/bake.mjs 重建，node pull/test.mjs 验证单次播放、接触和鞋底高度。动态求解时使用父目录的源动作和 fullbody.js。perform 接收处于原点、无旋转、单位缩放的父节点及其下的角色。参数按本角色手臂长度和竖拉手标定，其他尺寸需重校。

[角色与步行动作出处](../CREDITS.md) · [Microsoft MIT 许可](../LICENSE-Rocketbox.txt)。改编增加减速、注视、足底支撑转向、左肩肘腕逆运动学、手指屈伸和带根位移的非循环动作。沿用既有人物编号。
