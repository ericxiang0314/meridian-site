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

const PROPORTION: Record<ModelKind, number> = {
  super: 1.7,
  jumbo: 1.5,
  heavy: 1.32,
  wide: 1.16,
  narrow: 1,
  regional: 0.78,
  prop: 0.62,
  heli: 0.5,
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
  const length = Math.max(16, lengthPx) * PROPORTION[kind]
  const span = length * (kind === "super" ? 1.12 : kind === "heli" ? 0.7 : 0.92)
  const fuse = Math.max(4, length * 0.16)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(nose)
  ctx.fillStyle = "rgba(7, 11, 16, 0.35)"
  ctx.beginPath()
  ctx.ellipse(2, 3, span * 0.42, length * 0.42, 0, 0, Math.PI * 2)
  ctx.fill()
  if (kind === "heli") {
    ctx.strokeStyle = selected ? "#f2b33d" : "#182126"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-span * 0.46, 0)
    ctx.lineTo(span * 0.46, 0)
    ctx.moveTo(0, -span * 0.46)
    ctx.lineTo(0, span * 0.46)
    ctx.stroke()
  }
  ctx.fillStyle = livery.wing
  ctx.beginPath()
  ctx.roundRect(-span / 2, -length * 0.08, span, Math.max(5, length * 0.16), 2)
  ctx.fill()
  if (kind !== "heli") {
    ctx.beginPath()
    ctx.roundRect(-span * 0.22, length * 0.28, span * 0.44, Math.max(3, length * 0.08), 2)
    ctx.fill()
  }
  ctx.fillStyle = livery.body
  ctx.strokeStyle = selected ? "#f2b33d" : "#182126"
  ctx.lineWidth = selected ? 2 : 1
  ctx.beginPath()
  ctx.roundRect(-fuse / 2, -length / 2, fuse, length, fuse / 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = livery.tail
  ctx.beginPath()
  ctx.moveTo(-fuse * 0.15, length * 0.28)
  ctx.lineTo(fuse * 0.85, length * 0.42)
  ctx.lineTo(-fuse * 0.15, length * 0.46)
  ctx.closePath()
  ctx.fill()
  if (kind !== "heli" && kind !== "prop") {
    ctx.fillStyle = "#3a474c"
    const ey = -length * 0.02
    const ex = span * 0.28
    ctx.beginPath()
    ctx.ellipse(-ex, ey, fuse * 0.28, length * 0.07, 0, 0, Math.PI * 2)
    ctx.ellipse(ex, ey, fuse * 0.28, length * 0.07, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function modelLength(zoom: number): number {
  return 42 + Math.max(0, zoom - 10) * 18
}
