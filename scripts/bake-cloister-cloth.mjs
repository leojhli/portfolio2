// Rebuild with node scripts/bake-cloister-cloth.mjs after editing the route,
// motion curves or rig. Simulate offline so scrubbing, replay and 30/120 Hz
// screens all sample exactly the same folds, without a per-frame physics bill.
import { readFile, writeFile } from "node:fs/promises"
import { Group, MathUtils, Vector3 } from "three"
import { MeshoptEncoder } from "meshoptimizer"
import { createServer } from "vite"

const vite = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
const { loadCloisterRunner } = await vite.ssrLoadModule("/src/three/cloisterRunner.ts")
const { createFilm } = await vite.ssrLoadModule("/src/three/cloisterFilm.ts")
const { chapters, CLOISTER_JUMP_WINDOW } = await vite.ssrLoadModule("/src/three/cloisterCourse.ts")
const { stones } = await vite.ssrLoadModule("/src/three/cloisterSpace.ts")
const data = await readFile("public/models/cloister/altair.glb")
const stage = new Group()
const fetchSource = globalThis.fetch
globalThis.fetch = async () => new Response(data)
const actor = await loadCloisterRunner(stage)
globalThis.fetch = fetchSource
await vite.close()
const film = createFilm()
const { smoothstep, clamp } = MathUtils
const runner = actor.root.getObjectByName("Rig")
const coat = runner.getObjectByName("Altair_Nexus321_2")
const tunic = runner.getObjectByName("Altair_Nexus321_3")
const position = (mesh, i) => new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i)
const key = v => v.toArray().map(x => Math.round(x * 100000)).join(",")

// Recover connected components across UV and normal seams. The pants and
// split robe share a primitive. The upper tunic shares another with the belt.
function component(mesh, seed) {
  const points = mesh.geometry.attributes.position
  const parent = Array.from({ length: points.count }, (_, i) => i)
  function root(i) {
    while (parent[i] !== i) i = parent[i]
    return i
  }
  const f = mesh.geometry.index.array
  for (let i = 0; i < f.length; i += 3) {
    parent[root(f[i])] = root(f[i + 1])
    parent[root(f[i + 2])] = root(f[i + 1])
  }
  const seen = new Map()
  for (let i = 0; i < parent.length; i++) {
    const k = key(position(mesh, i))
    if (seen.has(k)) parent[root(i)] = root(seen.get(k))
    seen.set(k, i)
  }
  return parent.map((_, i) => i).filter(i => root(i) === root(seed))
}

const robe = component(coat, 0)
const flap = component(tunic, 29).filter(i => position(tunic, i).y < 1.06)
if (robe.length !== 886 || flap.length < 100) throw Error("Check garment seams against the new mesh")

// Pair the lining with the outer surface, simulating one mid-surface. Keep
// the two sides of a slit independent even though they almost touch in bind.
const nodes = []
const vertex = new Map()
for (const i of robe) {
  const rest = position(coat, i)
  let p = nodes.find(n => n.first.distanceTo(rest) < .017 &&
    n.first.x * rest.x >= 0 && (n.first.z + .055) * (rest.z + .055) >= 0)
  if (!p) {
    p = { id: nodes.length, first: rest, rest: new Vector3(), indices: [], near: new Set() }
    nodes.push(p)
  }
  p.rest.add(rest)
  p.indices.push(i)
  vertex.set(i, p)
}
for (const n of nodes) {
  n.rest.divideScalar(n.indices.length)
  n.free = 1 - smoothstep(n.rest.y, .87, 1.025)
  n.x = n.rest.clone()
  n.previous = n.x.clone()
  n.normal = new Vector3()
  n.anchor = new Vector3()
  n.radial = new Vector3(n.rest.x, 0, n.rest.z + .046).normalize()
}

const faces = []
const cross = new Vector3(), delta = new Vector3()
const indices = coat.geometry.index.array
for (let i = 0; i < indices.length; i += 3) {
  const a = vertex.get(indices[i]), b = vertex.get(indices[i + 1]), c = vertex.get(indices[i + 2])
  if (!a || a === b || b === c || c === a) continue
  a.near.add(b).add(c)
  b.near.add(a).add(c)
  c.near.add(a).add(b)
  cross.subVectors(b.rest, a.rest).cross(delta.subVectors(c.rest, a.rest))
  if (cross.dot(a.radial) > 0) faces.push([a,b,c])
}
function normals() {
  for (const n of nodes) n.normal.set(0,0,0)
  for (const [a,b,c] of faces) {
    cross.subVectors(b.x, a.x).cross(delta.subVectors(c.x, a.x))
    a.normal.add(cross)
    b.normal.add(cross)
    c.normal.add(cross)
  }
  for (const n of nodes) n.normal.normalize()
}
normals()
for (const n of nodes) n.bindNormal = n.normal.clone()

// Structural threads, shear across each quad and softer bend resistance
// across a pair of neighbouring triangles. No spring connects the two tails.
const threads = []
for (const n of nodes) {
  const two = new Set()
  for (const a of n.near) {
    if (n.id < a.id) threads.push([n, a, n.rest.distanceTo(a.rest), .88])
    for (const b of a.near) if (n.id < b.id && !n.near.has(b)) two.add(b)
  }
  for (const b of two) {
    const length = n.rest.distanceTo(b.rest)
    threads.push([n, b, length, length < .105 ? .24 : .057])
  }
}
function constrain(reverse) {
  for (let j = 0; j < threads.length; j++) {
    const [a,b,rest,stiff] = threads[reverse ? threads.length - 1 - j : j]
    const mass = a.free + b.free
    if (!mass) continue
    delta.subVectors(a.x, b.x)
    const d = delta.length()
    if (d < .00001) continue
    delta.multiplyScalar((1 - rest / d) * stiff / mass)
    a.x.addScaledVector(delta, -a.free)
    b.x.addScaledVector(delta, b.free)
  }
}

// Collide against the animated body in rig space. Taper the radius from hip
// to knee and from calf to ankle. A small margin accounts for the thickness
// of the lining and for the chord between neighbouring collision samples.
const joints = new Map()
function joint(name) {
  if (!joints.has(name)) joints.set(name, { bone: runner.getObjectByName(name), p: new Vector3() })
  return joints.get(name).p
}
const capsules = []
function capsule(a, b, start, stop = start) {
  capsules.push({ a: joint(a), b: joint(b), axis: new Vector3(), start, stop })
}
capsule("thigh_r", "thigh_l", .137)
capsule("pelvis", "spine_02", .156)
capsule("spine_02", "neck_01", .174)
for (const s of ["l","r"]) {
  capsule("upperarm_" + s, "lowerarm_" + s, .084)
  capsule("lowerarm_" + s, "hand_" + s, .079)
  capsule("hand_" + s, "middle_01_" + s, .072)
}
// The scabbard follows a separate hinge. Its mounting ring stays sewn
// to the belt, while the free length must stay outside the garment.
const blade = runner.getObjectByName("Altair_Nexus321_6")
const hinge = blade.skeleton.bones[blade.geometry.attributes.skinIndex.getX(0)]
const scabbard = { a: new Vector3(), b: new Vector3(), axis: new Vector3(), start: .057, stop: .042 }
capsules.push(scabbard)
const guard = { a: new Vector3(), b: new Vector3(), axis: new Vector3(), start: .071, stop: .062 }
capsules.push(guard)
const legStart = capsules.length
for (const s of ["l","r"]) {
  // The boot bends at the ball of the foot. A single straight capsule
  // to the toe leaves the inside of that bend unprotected during the tuck.
  capsule("foot_" + s, "ball_" + s, .094, .081)
  capsule("foot_" + s, "ball_leaf_" + s, .1, .079)
  capsule("calf_" + s, "foot_" + s, .111, .093)
  capsule("thigh_" + s, "calf_" + s, .136, .117)
}
const pelvis = joint("pelvis")
const inverse = runner.matrixWorld.clone()
function updateBody() {
  stage.updateMatrixWorld(true)
  inverse.copy(runner.matrixWorld).invert()
  for (const {bone,p} of joints.values()) p.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse)
  scabbard.a.set(0,0,0).applyMatrix4(hinge.matrixWorld).applyMatrix4(inverse)
  scabbard.b.set(.044,-.762,-.204).applyMatrix4(hinge.matrixWorld).applyMatrix4(inverse)
  guard.a.set(-.004,.18,.055).applyMatrix4(hinge.matrixWorld).applyMatrix4(inverse)
  guard.b.copy(scabbard.a).lerp(scabbard.b,.14)
  scabbard.a.lerp(scabbard.b, .08)
  for (const c of capsules) {
    c.axis.subVectors(c.b, c.a)
    c.inv = 1 / Math.max(1e-8, c.axis.lengthSq())
  }
  for (const n of nodes) if (n.free < 1) {
    n.anchor.set(0,0,0)
    for (const i of n.indices) n.anchor.add(coat.getVertexPosition(i, delta))
    n.anchor.divideScalar(n.indices.length)
  }
}
const solids = Object.values(stones)
const world = new Vector3()
function collide(n, final) {
  const x = n.x
  for (const c of capsules) {
    delta.subVectors(x, c.a)
    const u = clamp(delta.dot(c.axis) * c.inv, 0, 1)
    delta.addScaledVector(c.axis, -u)
    const r = c.start + u * (c.stop - c.start)
    const d = delta.lengthSq()
    if (d < r*r && d > 1e-10) {
      const depth = r - Math.sqrt(d)
      x.addScaledVector(delta, Math.min(final ? r : .026, depth) / Math.sqrt(d) * n.free)
    }
  }
  clearStone(x, runner.matrixWorld)
}
function clearStone(x, matrix) {
  world.copy(x).applyMatrix4(matrix)
  world.y = Math.max(.018,world.y)
  for (const s of solids) {
    const dx = world.x - s.x, dz = world.z - s.z
    const px = s.width / 2 + .018 - Math.abs(dx), pz = s.depth / 2 + .018 - Math.abs(dz)
    const py = s.height + .018 - world.y
    if (px <= 0 || pz <= 0 || py <= 0) continue
    if (py <= px && py <= pz || world.y >= s.height - .16) world.y += Math.min(py,.025)
    else if (px < pz) world.x += Math.sign(dx) * px
    else world.z += Math.sign(dz) * pz
  }
  x.copy(world).applyMatrix4(inverse)
}

const rate = 40, substeps = 4, hz = rate * substeps
const frames = 16 * rate + 1
const shift = new Vector3(), lastHip = new Vector3(), velocity = new Vector3(), target = new Vector3()
const lastRoot = new Vector3()
let speed = 0, lastStep = 1 / hz
const launch = chapters[3] + CLOISTER_JUMP_WINDOW[0]
const land = chapters[3] + CLOISTER_JUMP_WINDOW[1]
function advance(t) {
  const segment = Math.max(0, chapters.findLastIndex(at => t >= at))
  const p = film(segment, t - chapters[segment], 1.6, actor.actionDurations, true)
  stage.position.copy(p.position)
  stage.rotation.y = p.yaw
  if (t < 0) {
    const blend = 1 - smoothstep(t, -1.25, -.78)
    actor.sample("run", p.actionTime + 4 * actor.actionDurations.run + .863 * t,
      { action:"idle", time:0, weight:blend }, p)
  } else actor.sample(p.action, p.actionTime, p.blend, p)
  updateBody()
  const cold = t <= -1.5
  if (cold) {
    shift.subVectors(pelvis, new Vector3(0,.949,-.043))
    for (const n of nodes) n.previous.copy(n.x.add(shift))
    lastHip.copy(pelvis)
  }
  shift.subVectors(pelvis, lastHip)
  lastHip.copy(pelvis)
  // The camera stays at full speed during the leap. The cloth, like the
  // body, has less than a second of physical time to cross the gap.
  const slow = smoothstep(t, launch, launch + .37) * (1 - smoothstep(t, land - .37, land))
  const dt = (1 - .79 * slow) / hz
  const current = t <= 0 ? 7.65 * smoothstep(t, -1.3, -.62) :
    Math.min(9, p.position.distanceTo(lastRoot) / dt)
  speed += (current - speed) * dt * 12
  lastRoot.copy(p.position)
  const flying = smoothstep(t,.36,.81) * (1 - smoothstep(t,1.69,2.07))
    + smoothstep(t,10.69,11.09) * (1 - smoothstep(t,12.76,13.17))
  const vault = smoothstep(t,6.52,6.91) * (1 - smoothstep(t,7.43,7.85))
  const climbing = smoothstep(t,8.66,9) * (1 - smoothstep(t,9.59,10))
  const lift = Math.max(flying,vault,climbing)
  const run = Math.max(smoothstep(speed, .5, 6.9), lift)
  for (const n of nodes) {
    velocity.subVectors(n.x, n.previous).multiplyScalar(Math.exp(-dt * 14) * dt / lastStep).clampLength(0,dt * 5.4)
    n.previous.copy(n.x)
    // Advect most of the vertical bounce with the belt. The remaining
    // inertia and air resistance let the tips overshoot and settle.
    n.x.add(velocity).addScaledVector(shift, .88)
    n.previous.addScaledVector(shift, .88)
    const tail = n.rest.z < -.055
    const flow = speed * speed * (tail ? .54 : .38)
    n.x.y += dt * dt * (-9.81 + (tail ? .055 : .012) * speed * speed)
    n.x.z -= dt * dt * flow
    n.x.x += dt * dt * (p.bank * 49 + (n.rest.x * 12 + Math.sin(17*t + n.rest.x * 11)) * speed * .29)
    // Pattern the front panels to open outside the driving knees. These
    // compliant guides keep a free tip from flipping over the shoulder or
    // threading the gap between the legs during a deep tuck.
    const s = Math.sign(n.rest.x)
    const drop = .965 - n.rest.y
    const drape = smoothstep(drop,.035,.45)
    const flare = run * drape
    const flutter = Math.sin(t * 13 - drop * 8 + s) * .046
    const width = tail ? .13 + Math.abs(n.rest.x)*.63 : .24 + .055 * lift + Math.abs(n.rest.x)*.18
    const height = tail ? .52 - .2 * lift : .75 - .4 * lift
    const depth = tail ? .87 : .64 + .24 * lift
    target.set(
      n.rest.x * (1 - flare) + s * width * flare,
      -drop * (1 - flare * (1 - height)) + flutter * flare,
      n.rest.z + .043 - drop * depth * flare,
    ).add(pelvis)
    n.x.lerp(target, dt * dt * (tail ? 115 : 315 + lift * 145) * drape)
  }
  lastStep = dt
  for (let iteration = 0; iteration < 10; iteration++) {
    for (const n of nodes) if (n.free < 1) n.x.lerp(n.anchor, 1 - n.free)
    constrain(iteration % 2)
    for (const n of nodes) if (n.free) {
      // Keep the leading seam on the outside of its own thigh, where
      // contact with the knee opens the split rather than folding it in.
      if (n.rest.z > -.055) {
        const s = Math.sign(n.rest.x)
        const outside = .235 * run * smoothstep(.95 - n.rest.y,-.025,.32)
        const d = (n.x.x - pelvis.x) * s
        if (d < outside) n.x.x += s * (outside - d) * .095
      }
      collide(n, iteration === 9)
    }
  }
}

// Cache one curve per physical node. The two surfaces of the coat and the
// shorter tunic use the same curves with different normal offsets.
const links = []
for (const [mesh, ids] of [[coat, robe], [tunic, flap]]) {
  for (const i of ids) {
    const point = position(mesh, i)
    const nearby = mesh === coat ? [vertex.get(i)] :
      [...nodes].sort((a,b) => a.rest.distanceToSquared(point) - b.rest.distanceToSquared(point)).slice(0,4)
    const weights = nearby.map(n => 1 / (.00025 + n.rest.distanceToSquared(point)))
    const sum = weights.reduce((a,b) => a + b)
    const centre = new Vector3(), normal = new Vector3()
    for (const [j,n] of nearby.entries()) {
      centre.addScaledVector(n.rest,weights[j]/sum)
      normal.addScaledVector(n.bindNormal,weights[j]/sum)
    }
    const distance = point.sub(centre).dot(normal.normalize())
    const offset = mesh === coat ? (distance > 0 ? .0045 : -.0045) : clamp(.01 + distance,.014,.032)
    links.push(mesh === coat ? 2 : 3, i, Math.round(offset * 10000), ...nearby.map(n => n.id))
    if (mesh === tunic) links.push(...weights.map(w => Math.round(w / sum * 32767)))
  }
}
const raw = new Int16Array(frames * nodes.length * 4)
const normal = new Vector3()
function record(frame) {
  normals()
  for (const { x:pos, id, normal:outward } of nodes) {
    normal.copy(outward)
    if (Math.max(Math.abs(pos.x),Math.abs(pos.y),Math.abs(pos.z)) >= 2 || !Number.isFinite(pos.length())) throw Error("Cloth outside motion range")
    const offset = (id * frames + frame) * 4
    raw[offset] = Math.round(pos.x * 8192)
    raw[offset + 1] = Math.round(pos.y * 8192)
    raw[offset + 2] = Math.round(pos.z * 8192)
    // Octahedral encoding keeps a smooth normal for the lit rim and ink hull.
    normal.divideScalar(Math.abs(normal.x) + Math.abs(normal.y) + Math.abs(normal.z) || 1)
    const x = normal.z < 0 ? (1 - Math.abs(normal.y)) * Math.sign(normal.x || 1) : normal.x
    const y = normal.z < 0 ? (1 - Math.abs(normal.x)) * Math.sign(normal.y || 1) : normal.y
    raw[offset+3] = Math.round((x + 1) * 127.5) | (Math.round((y + 1) * 127.5) << 8)
  }
}
// A trapped corner can pop out in one substep. Filter in time on both
// sides of such a release, then re-project onto the current leg volumes.
// The cache is produced offline, so this adds no lag to the garment.
const poses = []
const edges = threads.filter(([, , , stiffness]) => stiffness === .88)
const sample = new Vector3()

// Endpoint collisions alone leave a path for a heel to pierce an edge.
// Project each structural edge as well, sharing correction by mobility.
function clearEdges(volumes, strength) {
  for (const [a,b] of edges) {
    if (!a.free && !b.free) continue
    sample.lerpVectors(a.x,b.x,.5)
    for (const c of volumes) {
      delta.subVectors(sample,c.origin)
      const f = clamp(delta.dot(c.direction) * c.inv,0,1)
      delta.addScaledVector(c.direction,-f)
      const radius = c.stop + c.extra + c.taper * (1-f)
      const d2 = delta.lengthSq()
      if (d2 >= radius * radius || d2 < 1e-9) continue
      const scale = (radius / Math.sqrt(d2) - 1) * .65 * strength
      a.x.addScaledVector(delta,scale*a.free)
      b.x.addScaledVector(delta,scale*b.free)
    }
  }
}
function smooth(frame, pass) {
  const snapshot = poses[frame]
  inverse.copy(snapshot.matrix).invert()
  const u = frame / rate
  const release = smoothstep(u,7.33,7.49) * (1 - smoothstep(u,7.71,7.94))
  const strength = smoothstep(u,6.75,7.04) * (1 - smoothstep(u,7.7,7.98))
    + smoothstep(u,8.85,9.05) * (1 - smoothstep(u,9.65,9.9))
  const landing = smoothstep(u,7.31,7.47) * (1 - smoothstep(u,7.63,7.87))
  const mount = smoothstep(u,9.12,9.29) * (1 - smoothstep(u,9.57,9.73))
  const tuck = smoothstep(u,6.95,7.09) * (1 - smoothstep(u,7.36,7.51))
  const rise = smoothstep(u,6.83,6.96) * (1 - smoothstep(u,7.03,7.15))
    + smoothstep(u,7.38,7.51) * (1 - smoothstep(u,7.79,7.94))
    + smoothstep(u,8.96,9.11) * (1 - smoothstep(u,9.79,9.92))
  const taps = [1,4,6,4,1]
  for (const n of nodes) {
    target.set(0,0,0)
    for (let i = 0; i < 5; i++) {
      const sample = poses[clamp(frame + i - 2,0,frames - 1)]
      target.addScaledVector(sample.points[n.id],taps[i] / 16)
    }
    const blend = !pass ? .63 + .37 * strength : .9 * strength
    n.x.copy(snapshot.points[n.id]).lerp(target, blend * n.free)
    // As the rear boot returns under the pelvis, draw the two front
    // panels to opposite sides before the gap between the legs closes.
    if (n.rest.z > -.055 && release && !pass) {
      const s = Math.sign(n.rest.x)
      const edge = .207 * smoothstep(.95 - n.rest.y, .035, .26)
      const d = (n.x.x - snapshot.hip.x) * s
      n.x.x += s * Math.max(0,edge - d) * release
    }
  }
  for (let j = 0; j < 5; j++) {
    if (strength && j < 4) clearEdges(snapshot.volumes, strength * .35)
    for (const n of nodes) if (n.free > .96) {
      const left = n.rest.x > 0
      const front = n.rest.z > -.055
      const drop = .965 - n.rest.y
      const loose = smoothstep(drop,.09,.28)
      if (left && (tuck || mount)) {
        // Keep the free edge downstream of the folded ankle.
        const trail = snapshot.hip.z - .16 - Math.min(drop * .75, .38)
        n.x.z -= Math.max(0,n.x.z - trail) * (tuck + mount) * loose * .41
      }
      if (front && !left && (landing || mount)) {
        const away = (.407 * landing + .345 * mount) * smoothstep(drop,.03,.16)
        n.x.x = Math.min(n.x.x,snapshot.hip.x - away)
      }
      if (front && left) {
        // The leather belt is above the opening. Seat the inner edge
        // below the buckle before it catches the wind on the way out.
        const seam = rise * smoothstep(drop,.06,.14) * (1 - smoothstep(drop,.25,.46))
        const seat = snapshot.hip.y - .19
        n.x.y -= Math.max(0,n.x.y - seat) * seam * .55
        n.x.x += Math.max(0,snapshot.hip.x + .295 - n.x.x) * seam * .63
      }
      if (!front && !left && landing) {
        n.x.x = Math.min(n.x.x,snapshot.hip.x - landing * .29 * loose)
      }
      for (const c of snapshot.volumes) {
        delta.subVectors(n.x,c.origin)
        const fraction = clamp(delta.dot(c.direction)*c.inv,0,1)
        delta.addScaledVector(c.direction,-fraction)
        const r = c.stop + (c.stop && c.stop < .08 ? .007 : 0) + strength * (c.extra + c.taper * (1 - fraction))
        const d = delta.length()
        if (d < r && d > .0001) n.x.addScaledVector(delta,r/d - 1)
      }
      // A softly rounded clearance envelope keeps the intermediate
      // cubic samples above the trailing lip, including between frames.
      if (u > 7.31 && u < 7.58) {
        const rail = stones.bench
        world.copy(n.x).applyMatrix4(snapshot.matrix)
        const past = Math.max(0, rail.z - rail.depth / 2 - world.z)
        world.y = Math.max(world.y, rail.height + .066 - past * (1.24 + past * 6))
        n.x.copy(world).applyMatrix4(inverse)
      } else clearStone(n.x, snapshot.matrix)
    }
  }
}
console.log({ nodes:nodes.length, threads:threads.length, faces:faces.length, frames })
for (let step = -1.5 * hz; step <= (frames - 1) * substeps; step++) {
  advance(step / hz)
  if (step >= 0 && step % substeps === 0) {
    poses.push({
      matrix:runner.matrixWorld.clone(), hip:pelvis.clone(),
      points:nodes.map(n => n.x.clone()),
      volumes:capsules.map((c,i) => ({
        origin:c.a.clone(), direction:c.axis.clone(), inv:c.inv,
        stop:i < legStart ? 0 : c.stop, taper:c.start - c.stop,
        extra:i < legStart ? c.stop + .006 : .019,
      })),
    })
  }
}
// Re-smooth the solved trajectory as a batch. Never read a neighbour
// already written in this pass, which would skew the swing toward the past.
for (let pass = 0; pass <= 3; pass++) {
  const next = []
  for (let frame = 0; frame < frames; frame++) {
    smooth(frame, pass)
    if (pass === 3) record(frame)
    else next.push(nodes.map(n => n.x.clone()))
  }
  for (const [i,points] of next.entries()) poses[i].points = points
}
await MeshoptEncoder.ready
const encoded = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(raw.buffer), frames * nodes.length, 8)
const header = new Uint16Array([0x434c, 1, rate, frames, nodes.length, links.length, ...links])
const output = Buffer.concat([new Uint8Array(header.buffer),encoded])
await writeFile("src/three/cloisterCloth.bin", output)
console.log("Baked", output.length, "bytes")
actor.dispose()
