import { DynamicDrawUsage, MathUtils, Mesh, Object3D, Vector3, type BufferAttribute } from "three"
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js"
import { readBytes } from "./fetchProgress"

export const CLOTH_BYTES = 879_244

export async function loadCloth(signal: AbortSignal, progress: (n: number) => void) {
  const response = await fetch(new URL("./cloisterCloth.bin", import.meta.url), { signal })
  if (!response.ok) throw Error("Missing cloth animation")
  return decodeCloth(await readBytes(response, CLOTH_BYTES, progress))
}

// Curves are vertex-major on disk for compression and frame-major during
// playback. Unpack the octahedral normals before interpolating across a fold.
export async function decodeCloth(buffer: ArrayBuffer) {
  const [tag, version, hz, frames, count, size] = new Uint16Array(buffer, 0, 6)
  if (tag !== 0x434c || version !== 1 || !hz || !frames || !count) throw Error("Invalid cloth animation")
  const links = new Int16Array(buffer, 12, size)
  const packed = new Int16Array(count * frames * 4)
  await MeshoptDecoder.ready
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(packed.buffer), count * frames, 8, new Uint8Array(buffer, 12 + 2 * size))
  const curves = new Float32Array(count * frames * 6)
  const normal = new Vector3()
  for (let i = 0; i < count; i++) {
    for (let f = 0; f < frames; f++) {
      const k = 4 * (i * frames + f)
      const j = 6 * (f * count + i)
      for (let c = 0; c < 3; c++) curves[j+c] = packed[k+c] / 8192
      const x = (packed[k+3] & 255) / 127.5 - 1
      const y = ((packed[k+3] >> 8) & 255) / 127.5 - 1
      const z = 1 - Math.abs(x) - Math.abs(y)
      normal.set(x,y,z)
      if (z < 0) normal.set((1 - Math.abs(y)) * Math.sign(x), (1 - Math.abs(x)) * Math.sign(y), z)
      normal.normalize().toArray(curves, j + 3)
    }
  }
  return { hz, frames, count, links, curves }
}
export type ClothMotion = Awaited<ReturnType<typeof decodeCloth>>

// Keep the original triangles. Only the garment's vertices switch to rig-space
// animation. The trousers still use their own skin weights, even though the
// model packs them in the same primitive. The ink hull shares these buffers.
export function attachCloth(rig: Object3D, motion: ClothMotion) {
  const { hz, frames, count, links, curves } = motion
  const nodes = Array.from({ length: count }, () => ({ point: new Vector3(), normal: new Vector3() }))
  function layer(id: number) {
    const mesh = rig.getObjectByName("Altair_Nexus321_" + id) as Mesh
    const source = mesh.geometry
    const copy = source.clone()
    mesh.geometry = copy
    const point = copy.getAttribute("position") as BufferAttribute
    const normal = copy.getAttribute("normal") as BufferAttribute
    point.setUsage(DynamicDrawUsage)
    normal.setUsage(DynamicDrawUsage)
    return { mesh, source, copy, point, normal }
  }
  const robe = layer(2), tunic = layer(3)
  const seams: Array<{
    part: typeof robe
    index: number
    offset: number
    guide: typeof nodes[number]
    others: typeof nodes | null
    weights: number[] | null
  }> = []
  for (let i = 0; i < links.length;) {
    const part = links[i++] === 2 ? robe : tunic
    const index = links[i++]
    const offset = links[i++] / 10000
    const guide = nodes[links[i++]]
    const others = part === robe ? null : [nodes[links[i++]], nodes[links[i++]], nodes[links[i++]]]
    const weights = others ? [links[i++],links[i++],links[i++],links[i++]].map(w => w / 32767) : null
    // Joint zero is the unanimated rig root. Do not skin the solved pose a
    // second time, or a boot will pull the hem through the opposite leg.
    part.copy.getAttribute("skinIndex").setXYZW(index, 0, 0, 0, 0)
    part.copy.getAttribute("skinWeight").setXYZW(index, 1, 0, 0, 0)
    seams.push({ part, index, offset, guide, others, weights })
  }

  const position = new Vector3(), direction = new Vector3()
  let previous = -1
  return {
    sample(clock: number) {
      const frame = MathUtils.clamp(clock * hz, 0, frames - 1)
      if (frame === previous) return
      previous = frame
      const k = Math.floor(frame), u = frame - k
      const stride = count * 6
      const i0 = Math.max(0,k - 1) * stride, i1 = k * stride
      const i2 = Math.min(frames - 1,k + 1) * stride, i3 = Math.min(frames - 1,k + 2) * stride
      const s0 = -.5 * u * (1 - u) ** 2, s1 = 1 - 2.5*u*u + 1.5*u*u*u
      const s2 = .5 * u + 2*u*u - 1.5*u*u*u, s3 = -.5 * u*u * (1 - u)
      const at = (j: number) => s0*curves[i0+j] + s1*curves[i1+j] + s2*curves[i2+j] + s3*curves[i3+j]
      for (let j = 0; j < count; j++) {
        const b = j * 6
        nodes[j].point.set(at(b), at(b+1), at(b+2))
        nodes[j].normal.set(at(b+3), at(b+4), at(b+5)).normalize()
      }
      for (const { part, index, offset, guide, others, weights } of seams) {
        position.copy(guide.point)
        direction.copy(guide.normal)
        if (others && weights) {
          position.multiplyScalar(weights[0])
          direction.multiplyScalar(weights[0])
          for (let i = 0; i < 3; i++) {
            position.addScaledVector(others[i].point, weights[i+1])
            direction.addScaledVector(others[i].normal, weights[i+1])
          }
          direction.normalize()
        }
        position.addScaledVector(direction, offset)
        if (offset < 0) direction.negate()
        part.point.setXYZ(index, position.x, position.y, position.z)
        part.normal.setXYZ(index, direction.x, direction.y, direction.z)
      }
      for (const item of [robe, tunic]) item.point.needsUpdate = item.normal.needsUpdate = true
    },
    dispose() {
      for (const item of [robe, tunic]) {
        item.mesh.geometry = item.source
        item.copy.dispose()
      }
    },
  }
}
