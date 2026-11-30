export type ModelKind = "super" | "jumbo" | "heavy" | "wide" | "narrow" | "regional" | "prop" | "heli"

export type Livery = { body: string; wing: string; tail: string }

const LIVERIES: Record<string, Livery> = {
  BAW: { body: "#f4f4f4", wing: "#d5d8dc", tail: "#c8102e" },
  AAL: { body: "#e7eef5", wing: "#c5d0dc", tail: "#c8102e" },
  UAL: { body: "#eef3f8", wing: "#c9d3df", tail: "#002244" },
  DAL: { body: "#eef2f4", wing: "#d0d6db", tail: "#c8102e" },
  SWA: { body: "#f4f1ea", wing: "#e2d3b0", tail: "#304cb2" },
  AFR: { body: "#f7f7f7", wing: "#d7d7d7", tail: "#002157" },
  DLH: { body: "#f7f7f7", wing: "#d5d5d5", tail: "#f5c518" },
  KLM: { body: "#eef3f8", wing: "#c5d4e4", tail: "#00a1de" },
  UAE: { body: "#f6f1e4", wing: "#e4d3a8", tail: "#c8102e" },
  QTR: { body: "#f4f4f4", wing: "#d9c48a", tail: "#8a1538" },
  QFA: { body: "#f7f7f7", wing: "#d0d0d0", tail: "#e0001a" },
  SIA: { body: "#f7f7f7", wing: "#d8d8d8", tail: "#f5a800" },
  ANA: { body: "#f4f7fb", wing: "#c5d4e8", tail: "#13448a" },
  JAL: { body: "#f7f7f7", wing: "#e4c2c2", tail: "#c8102e" },
  CPA: { body: "#f4f7f6", wing: "#c5ddd6", tail: "#006564" },
  CES: { body: "#f7f7f7", wing: "#d8d8d8", tail: "#c8102e" },
  CSN: { body: "#f7f7f7", wing: "#d5e4f2", tail: "#0033a0" },
  CCA: { body: "#f7f7f7", wing: "#d8d8d8", tail: "#e60012" },
  THA: { body: "#f7f4ef", wing: "#e0d2c0", tail: "#4b2e83" },
  ETH: { body: "#f6f3ea", wing: "#e2d3a2", tail: "#078930" },
}

const FALLBACK: Livery = { body: "#f4f0e6", wing: "#c9d0d4", tail: "#6bd1b8" }

export function liveryFor(callsign: string): Livery {
  const code = callsign.trim().toUpperCase().slice(0, 3)
  return LIVERIES[code] ?? FALLBACK
}

export function modelKind(type: string | null | undefined): ModelKind {
  const code = (type ?? "").toUpperCase()
  if (code.startsWith("A388") || code.startsWith("A380") || code.startsWith("A225")) return "super"
  if (code.startsWith("B74") || code.startsWith("A346") || code.startsWith("A345")) return "jumbo"
  if (code.startsWith("B77") || code.startsWith("B78") || code.startsWith("A35") || code.startsWith("A359")) return "heavy"
  if (code.startsWith("B76") || code.startsWith("A33") || code.startsWith("A30") || code.startsWith("A310")) return "wide"
  if (code.startsWith("E17") || code.startsWith("E19") || code.startsWith("CRJ") || code.startsWith("BCS")) return "regional"
  if (code.startsWith("AT7") || code.startsWith("AT4") || code.startsWith("DH8") || code.startsWith("C208")) return "prop"
  if (code.startsWith("EC") || code.startsWith("R44") || code.startsWith("A109") || code.startsWith("H60")) return "heli"
  return "narrow"
}

export function modelKindFromShape(shape: string): ModelKind {
  if (shape === "super") return "super"
  if (shape === "jumbo" || shape === "quad") return "jumbo"
  if (shape === "heavy" || shape === "trijet") return "heavy"
  if (shape === "wide") return "wide"
  if (shape === "regional" || shape === "cabin") return "regional"
  if (shape === "prop" || shape === "light" || shape === "biz") return "prop"
  if (shape === "heli") return "heli"
  return "narrow"
}

type Vec = [number, number, number]
type Rgb = [number, number, number]
type Face = { pts: Vec[]; normal: Vec; color: Rgb }

const SCALE: Record<ModelKind, number> = {
  super: 1.65,
  jumbo: 1.48,
  heavy: 1.3,
  wide: 1.14,
  narrow: 1,
  regional: 0.78,
  prop: 0.64,
  heli: 0.55,
}

const meshCache = new Map<string, Face[]>()

function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function cross(a: Vec, b: Vec): Vec {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function norm(v: Vec): Vec {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

function face(pts: Vec[], color: Rgb): Face {
  const a: Vec = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]]
  const b: Vec = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]]
  return { pts, normal: norm(cross(a, b)), color }
}

function box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, color: Rgb): Face[] {
  const x = sx / 2
  const y = sy / 2
  const z = sz / 2
  const p = (dx: number, dy: number, dz: number): Vec => [cx + dx, cy + dy, cz + dz]
  return [
    face([p(-x, -y, z), p(x, -y, z), p(x, y, z), p(-x, y, z)], color),
    face([p(x, -y, -z), p(-x, -y, -z), p(-x, y, -z), p(x, y, -z)], color),
    face([p(x, -y, -z), p(x, -y, z), p(x, y, z), p(x, y, -z)], color),
    face([p(-x, -y, z), p(-x, -y, -z), p(-x, y, -z), p(-x, y, z)], color),
    face([p(-x, y, -z), p(x, y, -z), p(x, y, z), p(-x, y, z)], color),
    face([p(-x, -y, z), p(x, -y, z), p(x, -y, -z), p(-x, -y, -z)], color),
  ]
}

function tube(stations: Array<{ y: number; r: number }>, color: Rgb, sides = 8): Face[] {
  const rings: Vec[][] = stations.map((station) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2
      return [Math.cos(a) * station.r, station.y, Math.sin(a) * station.r] as Vec
    }),
  )
  const faces: Face[] = []
  for (let s = 0; s < rings.length - 1; s += 1) {
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides
      faces.push(face([rings[s][i], rings[s][j], rings[s + 1][j], rings[s + 1][i]], color))
    }
  }
  return faces
}

function engine(x: number, y: number, z: number, length: number, radius: number): Face[] {
  return tube(
    [
      { y: y - length / 2, r: radius * 0.7 },
      { y: y - length / 2 + length * 0.15, r: radius },
      { y: y + length / 2 - length * 0.15, r: radius },
      { y: y + length / 2, r: radius * 0.75 },
    ],
    [42, 48, 54],
  ).map((item) => ({ ...item, pts: item.pts.map((p) => [p[0] + x, p[1], p[2] + z] as Vec) }))
}

export function modelFaces(kind: ModelKind, livery: Livery): Face[] {
  const key = `${kind}:${livery.body}:${livery.tail}`
  const cached = meshCache.get(key)
  if (cached) return cached
  const body = rgb(livery.body)
  const wing = rgb(livery.wing)
  const tail = rgb(livery.tail)
  const glass: Rgb = [28, 40, 52]
  const length = SCALE[kind]
  const span = length * (kind === "super" ? 1.15 : kind === "heli" ? 0.72 : 0.96)
  const radius = length * 0.075
  const faces: Face[] = []
  if (kind === "heli") {
    faces.push(...tube([{ y: -length * 0.35, r: radius * 0.4 }, { y: 0, r: radius }, { y: length * 0.35, r: radius * 0.35 }], body, 8))
    faces.push(...box(0, 0, radius * 0.2, span, length * 0.04, length * 0.015, [70, 78, 84]))
  } else {
    faces.push(
      ...tube(
        [
          { y: length * 0.5, r: 0.01 },
          { y: length * 0.38, r: radius * 0.55 },
          { y: length * 0.18, r: radius },
          { y: -length * 0.22, r: radius * 0.92 },
          { y: -length * 0.42, r: radius * 0.45 },
          { y: -length * 0.5, r: 0.01 },
        ],
        body,
      ),
    )
    faces.push(...box(0, length * 0.02, -radius * 0.15, span, length * 0.2, radius * 0.28, wing))
    faces.push(...box(0, -length * 0.4, radius * 0.05, span * 0.36, length * 0.08, radius * 0.12, wing))
    faces.push(...box(0, -length * 0.36, radius * 0.85, radius * 0.18, length * 0.16, radius * 1.5, tail))
    if (kind !== "prop") {
      const ex = span * 0.32
      faces.push(...engine(-ex, length * 0.02, -radius * 0.55, length * 0.22, radius * 0.38))
      faces.push(...engine(ex, length * 0.02, -radius * 0.55, length * 0.22, radius * 0.38))
    }
    faces.push(...box(0, length * 0.28, radius * 0.72, radius * 0.7, length * 0.16, radius * 0.18, glass))
  }
  meshCache.set(key, faces)
  return faces
}

/** Nose points up before rotation. `nose` is clockwise radians from up, matching a map track. */
export function drawFieldModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  nose: number,
  kind: ModelKind,
  livery: Livery,
  lengthPx: number,
  selected: boolean,
): void {
  const length = Math.max(28, lengthPx)
  const faces = modelFaces(kind, livery)
    .map((item) => {
      const c = Math.cos(nose)
      const s = Math.sin(nose)
      const pts = item.pts.map((p) => {
        const px = p[0] * length
        const py = p[1] * length
        const pz = p[2] * length
        const xr = px * c + py * s
        const yr = -px * s + py * c
        return { x: xr, y: yr * 0.82 - pz * 0.58, z: yr * 0.28 + pz * 0.92 }
      })
      const z = pts.reduce((sum, p) => sum + p.z, 0) / pts.length
      const nx = item.normal[0] * c + item.normal[1] * s
      const ny = -item.normal[0] * s + item.normal[1] * c
      const light = Math.max(0.34, nx * -0.4 + ny * -0.2 + item.normal[2] * 0.9)
      return { pts, z, color: item.color.map((channel) => Math.round(Math.min(255, channel * (0.35 + light)))) as Rgb }
    })
    .sort((a, b) => a.z - b.z)
  ctx.save()
  ctx.translate(x + 3, y + 4)
  ctx.fillStyle = "rgba(7, 11, 16, 0.28)"
  ctx.beginPath()
  ctx.ellipse(0, 0, length * 0.42, length * 0.18, nose, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.translate(x, y)
  for (const item of faces) {
    ctx.beginPath()
    item.pts.forEach((p, index) => (index === 0 ? ctx.moveTo(p.x, -p.y) : ctx.lineTo(p.x, -p.y)))
    ctx.closePath()
    ctx.fillStyle = `rgb(${item.color[0]} ${item.color[1]} ${item.color[2]})`
    ctx.fill()
    if (selected) {
      ctx.strokeStyle = "#f2b33d"
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function modelLength(zoom: number): number {
  return 42 + Math.max(0, zoom - 10) * 18
}
