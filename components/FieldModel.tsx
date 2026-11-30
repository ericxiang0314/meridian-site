"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { airportByIata, nearestAirport, searchAirports } from "@/lib/db"
import { readField, readLive } from "@/lib/live-browser"
import type { LiveCraft } from "@/lib/live-feed"
import { project, unproject } from "@/lib/mercator"

type Seen = { id: string; callsign: string; registration: string; type: string; airport: string }

const seenKey = "meridian-seen"
const tileCache = new Map<string, HTMLImageElement>()

function craftId(craft: LiveCraft): string {
  return craft.registration || craft.callsign || `${craft.lat},${craft.lon}`
}

function loadSeen(): Seen[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(seenKey) || "[]") as Seen[]
    return Array.isArray(parsed) ? parsed.slice(0, 24) : []
  } catch {
    return []
  }
}

function tileImage(zoom: number, x: number, y: number, redraw: () => void): HTMLImageElement {
  const n = 2 ** zoom
  const wrapped = ((x % n) + n) % n
  const key = `${zoom}/${wrapped}/${y}`
  const cached = tileCache.get(key)
  if (cached) return cached
  const image = new Image()
  image.onload = redraw
  image.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${wrapped}`
  tileCache.set(key, image)
  return image
}

export function FieldModel() {
  const params = useSearchParams()
  const opening = airportByIata((params.get("airport") || "LHR").toUpperCase()) ?? airportByIata("LHR")
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [code, setCode] = useState(opening?.iata ?? "LHR")
  const [center, setCenter] = useState({ lat: opening?.lat ?? 51.47, lon: opening?.lon ?? -0.45 })
  const [zoom, setZoom] = useState(12)
  const [aircraft, setAircraft] = useState<LiveCraft[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedCraft, setSelectedCraft] = useState<LiveCraft | null>(null)
  const [text, setText] = useState("")
  const [note, setNote] = useState("Reading the field.")
  const [tv, setTv] = useState(false)
  const [drawer, setDrawer] = useState<"collection" | "about" | null>(null)
  const [seen, setSeen] = useState<Seen[]>([])
  const [size, setSize] = useState({ width: 1, height: 1 })
  const [tick, setTick] = useState(0)
  const drag = useRef<{ x: number; y: number; lat: number; lon: number; moved: boolean } | null>(null)

  const field = airportByIata(code)
  const selected = aircraft.find((craft) => craftId(craft) === selectedId) ?? selectedCraft

  useEffect(() => {
    setSeen(loadSeen())
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const watch = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      setSize({ width: Math.max(1, rect.width), height: Math.max(1, rect.height) })
    })
    watch.observe(canvas)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    let stop = false
    async function load() {
      try {
        const data = await readField(code)
        if (stop) return
        setAircraft(Array.isArray(data.aircraft) ? data.aircraft : [])
        setNote(data.error || (data.found ? "Live positions. Not a schedule." : "No position received near this field."))
      } catch (error) {
        if (!stop) setNote(error instanceof Error ? error.message : "The radar did not answer.")
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 15000)
    return () => {
      stop = true
      window.clearInterval(timer)
    }
  }, [code])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setZoom((value) => Math.min(14, Math.max(4, value + (event.deltaY < 0 ? 1 : -1))))
    }
    canvas.addEventListener("wheel", onWheel, { passive: false })
    return () => canvas.removeEventListener("wheel", onWheel)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(size.width * ratio)
    canvas.height = Math.round(size.height * ratio)
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const width = size.width
    const height = size.height
    ctx.fillStyle = "#141a22"
    ctx.fillRect(0, 0, width, height)
    const origin = project(center.lat, center.lon, zoom)
    const left = origin.x - width / 2
    const top = origin.y - height / 2
    const n = 2 ** zoom
    const x0 = Math.floor(left / 256)
    const y0 = Math.floor(top / 256)
    const x1 = Math.floor((left + width) / 256)
    const y1 = Math.floor((top + height) / 256)
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) {
        if (y < 0 || y >= n) continue
        const image = tileImage(zoom, x, y, () => setTick((value) => value + 1))
        if (!image.complete || image.naturalWidth === 0) continue
        ctx.drawImage(image, x * 256 - left, y * 256 - top, 256, 256)
      }
    }
    if (field) {
      const mark = project(field.lat, field.lon, zoom)
      ctx.beginPath()
      ctx.arc(mark.x - left, mark.y - top, 7, 0, Math.PI * 2)
      ctx.strokeStyle = "#f2b33d"
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.font = "600 12px 'Source Sans 3', sans-serif"
    ctx.textBaseline = "middle"
    for (const craft of aircraft) {
      if (craft.lat == null || craft.lon == null) continue
      const point = project(craft.lat, craft.lon, zoom)
      const sx = point.x - left
      const sy = point.y - top
      const active = craftId(craft) === selectedId
      ctx.save()
      ctx.translate(sx, sy)
      ctx.rotate((((craft.track ?? 0) - 90) * Math.PI) / 180)
      ctx.beginPath()
      ctx.moveTo(11, 0)
      ctx.lineTo(-8, 5.5)
      ctx.lineTo(-4, 0)
      ctx.lineTo(-8, -5.5)
      ctx.closePath()
      ctx.fillStyle = active ? "#f2b33d" : craft.onGround ? "#f4f0e6" : "#6bd1b8"
      ctx.strokeStyle = "#070b10"
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.fill()
      ctx.restore()
      if (zoom >= 10 || active) {
        const label = craft.callsign || craft.registration
        if (!label) continue
        ctx.lineWidth = 3
        ctx.strokeStyle = "#070b10"
        ctx.strokeText(label, sx + 14, sy)
        ctx.fillStyle = active ? "#f2b33d" : "#f4f0e6"
        ctx.fillText(label, sx + 14, sy)
      }
    }
  }, [aircraft, center.lat, center.lon, zoom, selectedId, size.width, size.height, tick, field])

  function screenPoint(craft: LiveCraft): { x: number; y: number } | null {
    if (craft.lat == null || craft.lon == null) return null
    const origin = project(center.lat, center.lon, zoom)
    const point = project(craft.lat, craft.lon, zoom)
    return { x: point.x - (origin.x - size.width / 2), y: point.y - (origin.y - size.height / 2) }
  }

  function pick(clientX: number, clientY: number) {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = clientX - rect.left
    const y = clientY - rect.top
    let best: LiveCraft | null = null
    let bestPx = 18
    for (const craft of aircraft) {
      const point = screenPoint(craft)
      if (!point) continue
      const distance = Math.hypot(point.x - x, point.y - y)
      if (distance < bestPx) {
        best = craft
        bestPx = distance
      }
    }
    if (!best) {
      setSelectedId(null)
      setSelectedCraft(null)
      return
    }
    setSelectedId(craftId(best))
    setSelectedCraft(best)
    const item: Seen = {
      id: craftId(best),
      callsign: best.callsign,
      registration: best.registration,
      type: best.type,
      airport: code,
    }
    const next = [item, ...seen.filter((row) => row.id !== item.id)].slice(0, 24)
    setSeen(next)
    localStorage.setItem(seenKey, JSON.stringify(next))
  }

  function openField(iata: string) {
    const airport = airportByIata(iata)
    if (!airport) return
    setCode(airport.iata)
    setCenter({ lat: airport.lat, lon: airport.lon })
    setZoom(12)
    setSelectedId(null)
    setSelectedCraft(null)
    setDrawer(null)
  }

  async function ask(raw: string) {
    const value = raw.trim()
    if (!value) return
    const upper = value.toUpperCase()
    if (/^[A-Z]{3}$/.test(upper) && airportByIata(upper)) {
      openField(upper)
      setText("")
      return
    }
    if (!/\d/.test(value) && value.length >= 3) {
      const hit = searchAirports(value)[0]
      if (hit) {
        openField(hit.iata)
        setText("")
        return
      }
    }
    setNote("Reading that flight.")
    try {
      const data = await readLive({ mode: "flight", query: value, airport: code })
      const craft = data.aircraft && !Array.isArray(data.aircraft) ? data.aircraft : null
      if (craft?.lat != null && craft.lon != null) {
        setCenter({ lat: craft.lat, lon: craft.lon })
        setZoom(12)
        const near = nearestAirport(craft.lat, craft.lon)
        if (near && near.iata !== code) setCode(near.iata)
        setSelectedId(craftId(craft))
        setSelectedCraft(craft)
        setNote(data.note || "")
        return
      }
      setNote(data.error || data.note || "No position received for that flight.")
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The radar did not answer.")
    }
  }

  const other = code === "LHR" ? "JFK" : "LHR"

  return (
    <div className={tv ? "field-model is-tv" : "field-model"}>
      <canvas
        ref={canvasRef}
        aria-label={`Live aircraft near ${field?.city || code}`}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, lat: center.lat, lon: center.lon, moved: false }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const start = drag.current
          if (!start) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (Math.hypot(dx, dy) > 4) start.moved = true
          const origin = project(start.lat, start.lon, zoom)
          setCenter(unproject(origin.x - dx, origin.y - dy, zoom))
        }}
        onPointerUp={(event) => {
          const start = drag.current
          drag.current = null
          if (start && !start.moved) pick(event.clientX, event.clientY)
        }}
      />
      <div className="field-ui">
        {tv ? <button type="button" className="field-tv-exit" onClick={() => setTv(false)}>Exit TV</button> : null}
        <header className="field-top">
          <Link href="/guide" className="field-mark">
            <span>M</span>
            Meridian
          </Link>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void ask(text)
            }}
          >
            <input
              value={text}
              placeholder="Flight, callsign, tail, or airport"
              aria-label="Flight, callsign, tail, or airport"
              onChange={(event) => setText(event.target.value)}
            />
          </form>
          <div className="field-tools">
            <button type="button" aria-pressed={drawer === "collection"} onClick={() => setDrawer(drawer === "collection" ? null : "collection")}>Collection</button>
            <button type="button" aria-pressed={tv} onClick={() => setTv((value) => !value)}>{tv ? "Exit TV" : "TV mode"}</button>
            <button type="button" aria-pressed={drawer === "about"} onClick={() => setDrawer(drawer === "about" ? null : "about")}>About</button>
          </div>
        </header>
        <p className="field-place">
          <strong>{field?.city || code}</strong>
          <span>{code}</span>
          <span>{aircraft.length} heard</span>
        </p>
        <p className="field-note">{note}</p>
        {selected ? (
          <article className="field-card">
            <h2>{selected.callsign || selected.registration || "Aircraft"}</h2>
            <p>{[selected.registration, selected.type].filter(Boolean).join(" · ") || "No registration or type was sent."}</p>
            <p>
              {selected.onGround ? "On the ground" : selected.altFt != null ? `${selected.altFt.toLocaleString("en-US")} ft` : "No altitude"}
              {" · "}
              {selected.gsKt != null ? `${selected.gsKt} kt` : "No speed"}
              {" · "}
              {selected.track != null ? `${selected.track}°` : "No heading"}
            </p>
            <p>{selected.phase}</p>
            <p className="field-links">
              <Link href={`/book/airports/${code}`}>Open {code}</Link>
              <Link href={`/chart?from=${code}&to=${other}`}>Example chart</Link>
            </p>
          </article>
        ) : null}
        {drawer === "collection" ? (
          <aside className="field-drawer">
            <h2>Collection</h2>
            <p>Aircraft you have opened on this map, kept in this browser.</p>
            {seen.length === 0 ? <p>None yet. Click a plane.</p> : null}
            <ul>
              {seen.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => void ask(item.callsign || item.registration)}>
                    <b>{item.callsign || item.registration}</b>
                    <span>{[item.registration, item.type, item.airport].filter(Boolean).join(" · ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        ) : null}
        {drawer === "about" ? (
          <aside className="field-drawer">
            <h2>{field?.name || code}</h2>
            <p>A live model of this field. Planes sit where a public receiver last heard them. Taxiways, gates, and the tower are not in this feed.</p>
            <p>Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community. Aircraft: adsb.lol.</p>
            <p className="field-links">
              <Link href="/book">The book</Link>
              <Link href="/chart">The chart</Link>
              <Link href="/fields">Fields</Link>
              <Link href="/guide">About the desk</Link>
            </p>
          </aside>
        ) : null}
        <div className="field-zoom">
          <button type="button" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(14, value + 1))}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(4, value - 1))}>−</button>
        </div>
      </div>
    </div>
  )
}
