// Append clips from Quaternius's Universal Animation Library 2 (CC0) to the
// Altaïr runner. Both share the Quaternius universal rig, but their rest poses
// differ slightly (the runner's legs are longer), so each bone keeps its
// motion relative to its own rest pose and the hips travel scaled to his height.
// Usage: node scripts/add-ual2-clips.mjs <path to UAL2_Standard.glb>
import fs from "node:fs"
import { createHash } from "node:crypto"
import * as T from "three"

const library = process.argv[2]
if (!library) throw Error("Pass the path to UAL2_Standard.glb (the Root Motion disabled export)")
const target = "public/models/cloister/altair.glb"
const provenance = "public/models/cloister/altair-provenance.json"
// Source clip → name used by the film.
const CLIPS = {
  NinjaJump_Start: "ninjaStart",
  NinjaJump_Idle_Loop: "ninjaAir",
  NinjaJump_Land: "ninjaLand",
}

const constructors = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }
const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
function glb(file) {
  const bytes = fs.readFileSync(file)
  const length = bytes.readUInt32LE(12)
  return { j: JSON.parse(bytes.subarray(20, 20 + length)), bin: bytes.subarray(28 + length) }
}
function read(document, index) {
  const a = document.j.accessors[index]
  const view = document.j.bufferViews[a.bufferView]
  const C = constructors[a.componentType]
  if (!C || a.sparse || a.normalized) throw Error("Unsupported accessor")
  const copy = Buffer.from(document.bin.subarray((view.byteOffset || 0) + (a.byteOffset || 0)))
  return new C(copy.buffer, copy.byteOffset, a.count * components[a.type])
}

const runner = glb(target)
const source = glb(library)
const byName = (document) => new Map(document.j.nodes.map((n, i) => [n.name, i]))
const runnerNodes = byName(runner)
const restRotation = (document, i) => new T.Quaternion().fromArray(document.j.nodes[i].rotation ?? [0, 0, 0, 1])
const restTranslation = (document, i) => new T.Vector3().fromArray(document.j.nodes[i].translation ?? [0, 0, 0])
const pelvisHeight = (document) => restTranslation(document, byName(document).get("pelvis")).length()
const heightRatio = pelvisHeight(runner) / pelvisHeight(source)

// New data goes after the existing binary chunk, 4-byte aligned.
const chunks = [runner.bin]
let offset = runner.bin.length
function put(array, type, extra = {}) {
  const pad = (4 - (offset % 4)) % 4
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad }
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
  const view = runner.j.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length }) - 1
  chunks.push(bytes)
  offset += bytes.length
  return runner.j.accessors.push({ bufferView: view, componentType: 5126, count: array.length / components[type], type, ...extra }) - 1
}

runner.j.animations = runner.j.animations.filter((a) => !Object.values(CLIPS).includes(a.name))
const added = []
for (const [from, name] of Object.entries(CLIPS)) {
  const clip = source.j.animations.find((a) => a.name === from)
  if (!clip) throw Error(`Clip missing from the library: ${from}`)
  const animation = { name, channels: [], samplers: [] }
  for (const channel of clip.channels) {
    const sourceNode = channel.target.node
    const boneName = source.j.nodes[sourceNode].name
    const node = runnerNodes.get(boneName)
    const path = channel.target.path
    // Rotations everywhere; translation only on the hips. Bone lengths and
    // scale stay the runner's own.
    if (node === undefined || path === "scale" || (path === "translation" && boneName !== "pelvis")) continue
    const sampler = clip.samplers[channel.sampler]
    if (sampler.interpolation && sampler.interpolation !== "LINEAR") throw Error("Only linear clips are supported")
    const times = read(source, sampler.input)
    const values = read(source, sampler.output)
    const out = new Float32Array(values.length)
    if (path === "rotation") {
      const restSource = restRotation(source, sourceNode).invert()
      const restRunner = restRotation(runner, node)
      const q = new T.Quaternion()
      for (let i = 0; i < values.length; i += 4) {
        q.fromArray(values, i).premultiply(restSource).premultiply(restRunner).normalize()
        q.toArray(out, i)
      }
    } else {
      const restSource = restTranslation(source, sourceNode)
      const restRunner = restTranslation(runner, node)
      const v = new T.Vector3()
      for (let i = 0; i < values.length; i += 3)
        v.fromArray(values, i).sub(restSource).multiplyScalar(heightRatio).add(restRunner).toArray(out, i)
    }
    const input = put(Float32Array.from(times), "SCALAR", { min: [times[0]], max: [times[times.length - 1]] })
    const output = put(out, path === "rotation" ? "VEC4" : "VEC3")
    const index = animation.samplers.push({ input, output, interpolation: "LINEAR" }) - 1
    animation.channels.push({ sampler: index, target: { node, path } })
  }
  runner.j.animations.push(animation)
  added.push(`${name} (${from}, ${animation.channels.length} channels)`)
}

const padding = (4 - (offset % 4)) % 4
chunks.push(Buffer.alloc(padding))
const binary = Buffer.concat(chunks)
runner.j.buffers = [{ byteLength: binary.length }]
runner.j.asset.copyright = "Altaïr model by Nexus321, CC BY 4.0. Rig and animations by Quaternius (Universal Animation Library 1 and 2), CC0."
const json = Buffer.from(JSON.stringify(runner.j))
const jsonPadding = (4 - (json.length % 4)) % 4
const header = Buffer.alloc(20)
header.write("glTF")
header.writeUInt32LE(2, 4)
header.writeUInt32LE(28 + json.length + jsonPadding + binary.length, 8)
header.writeUInt32LE(json.length + jsonPadding, 12)
header.write("JSON", 16)
const binaryHeader = Buffer.alloc(8)
binaryHeader.writeUInt32LE(binary.length)
binaryHeader.write("BIN\0", 4)
fs.writeFileSync(target, Buffer.concat([header, json, Buffer.alloc(jsonPadding, 32), binaryHeader, binary]))

const manifest = JSON.parse(fs.readFileSync(provenance, "utf8"))
manifest.sha256 = createHash("sha256").update(fs.readFileSync(target)).digest("hex")
manifest.clips = runner.j.animations.map((a) => a.name)
manifest.addedClips = {
  source: "Quaternius, Universal Animation Library 2 [Standard], UAL2_Standard.glb (Root Motion disabled)",
  sourceUrl: "https://quaternius.itch.io/universal-animation-library-2",
  license: "CC0",
  clips: CLIPS,
  retargeting: "Per-bone rotation relative to each rig's rest pose; hip translation scaled by pelvis height ratio; scale and other translations dropped.",
}
fs.writeFileSync(provenance, JSON.stringify(manifest, null, 2) + "\n")
console.log(JSON.stringify({ target, bytes: fs.statSync(target).size, heightRatio: +heightRatio.toFixed(4), added }, null, 2))
