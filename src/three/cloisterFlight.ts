import { MathUtils, Object3D, Quaternion, Vector3 } from "three"

// The stock air loop holds both knees together. Layer an asymmetric
// running broad jump on the existing rig, opening the arms for balance,
// trailing the right boot and reaching down with the left on descent.
// Directions are in the rig's rest space (+Z forward, +X to its left).
export function createFlightPose(rig: Object3D) {
  const frame = new Quaternion(), parent = new Quaternion(), correction = new Quaternion()
  const pivot = new Vector3(), axis = new Vector3(), desired = new Vector3()
  const joints = [
    ["thigh_l", "calf_l"], ["calf_l", "foot_l"],
    ["thigh_r", "calf_r"], ["calf_r", "foot_r"],
    ["upperarm_r", "lowerarm_r"], ["lowerarm_r", "hand_r"],
    ["upperarm_l", "lowerarm_l"], ["lowerarm_l", "hand_l"],
    ["spine_01", "spine_02"],
  ].map(([name, child]) => ({
    bone: rig.getObjectByName(name)!, tip: rig.getObjectByName(child)!, source: new Quaternion(),
  }))
  let posed = false
  function aim(index: number, x: number, y: number, z: number, weight: number) {
    const { bone, tip, source } = joints[index]
    source.copy(bone.quaternion)
    bone.getWorldPosition(pivot)
    tip.getWorldPosition(axis).sub(pivot).normalize()
    desired.set(x, y, z).normalize().applyQuaternion(frame)
    correction.setFromUnitVectors(axis, desired)
    bone.parent!.getWorldQuaternion(parent)
    correction.multiply(parent).premultiply(parent.invert()).multiply(source)
    bone.quaternion.slerp(correction, weight)
  }

  return {
    restore() {
      if (posed) for (const { bone, source } of joints) bone.quaternion.copy(source)
      posed = false
    },
    apply(u: number) {
      if (!(u > 0 && u < 1)) return
      posed = true
      rig.getWorldQuaternion(frame)
      const { smoothstep } = MathUtils
      const push = smoothstep(u, 0, .28)
      const open = smoothstep(u, .04, .55)
      const reach = smoothstep(u, .42, .93)
      const weight = push * (1 - smoothstep(u, .77, 1))
      aim(8, 0, 1, .46 - .28 * reach, weight * .7)
      aim(0, .19, .33 - reach * .84, 1, weight)
      aim(1, -.05, -.83, -.67 + 1.06 * reach, weight)
      aim(2, -.19, -.85 + open * .36, -.58 + reach * .78, weight)
      aim(3, -.14, -.12 - reach * .74, -1, weight)
      aim(4, -.27 - .67 * open, .06 - .32 * reach, .92 - .65 * reach, weight)
      aim(5, -.19 - .45 * open, .53 - .77 * reach, .92 - .39 * reach, weight)
      aim(6, .33 + .51 * open, -.31 + .45 * open, -.82 + reach * .42, weight)
      aim(7, .6, -.1 - .37 * reach, -.51 + .9 * reach, weight)
    },
  }
}
