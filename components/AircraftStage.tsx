"use client"

import { useEffect, useRef } from "react"
import type { LiveCraft } from "@/lib/live-feed"
import { liveryFor, modelKind, type ModelKind } from "@/lib/field-model"
import { project } from "@/lib/mercator"
import * as THREE from "three"

const LENGTH_M: Record<ModelKind, number> = {
  super: 73,
  jumbo: 70,
  heavy: 64,
  wide: 55,
  narrow: 38,
  regional: 28,
  prop: 24,
  heli: 13,
}

function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom
}

function paint(hex: string): THREE.Color {
  return new THREE.Color(hex)
}

function buildAirframe(kind: ModelKind, body: string, tail: string): THREE.Group {
  const group = new THREE.Group()
  const shell = new THREE.MeshLambertMaterial({ color: paint(body) })
  const wing = new THREE.MeshLambertMaterial({ color: paint("#7f93a3") })
  const fin = new THREE.MeshLambertMaterial({ color: paint(tail) })
  const dark = new THREE.MeshLambertMaterial({ color: paint("#1c2830") })
  const metal = new THREE.MeshLambertMaterial({ color: paint("#8d98a0") })
  if (kind === "heli") {
    const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), shell)
    cabin.scale.set(0.7, 0.55, 1.1)
    group.add(cabin)
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.012, 0.04), dark)
    rotor.position.y = 0.16
    group.add(rotor)
    return group
  }
  const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.72, 8, 18), shell)
  fuse.rotation.x = Math.PI / 2
  group.add(fuse)
  const span = kind === "super" ? 1.22 : kind === "jumbo" ? 1.08 : kind === "heavy" ? 0.98 : kind === "wide" ? 0.9 : kind === "regional" ? 0.72 : 0.82
  const main = new THREE.Mesh(new THREE.BoxGeometry(span, 0.045, 0.28), wing)
  main.position.set(0, 0.01, 0.02)
  group.add(main)
  const stab = new THREE.Mesh(new THREE.BoxGeometry(span * 0.36, 0.012, 0.08), wing)
  stab.position.set(0, 0.02, 0.4)
  group.add(stab)
  const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.16), fin)
  vertical.position.set(0, 0.1, 0.4)
  group.add(vertical)
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 10), dark)
  glass.scale.set(0.7, 0.55, 1.35)
  glass.position.set(0, 0.055, -0.3)
  group.add(glass)
  if (kind !== "prop") {
    for (const side of [-1, 1]) {
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.2, 16), metal)
      nacelle.rotation.x = Math.PI / 2
      nacelle.position.set(side * span * 0.28, -0.02, 0.03)
      group.add(nacelle)
    }
  }
  group.userData.gear = []
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), dark)
    leg.position.set(side * 0.1, -0.07, 0.05)
    leg.userData.gear = true
    group.add(leg)
  }
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 6), dark)
  nose.position.set(0, -0.06, -0.22)
  nose.userData.gear = true
  group.add(nose)
  return group
}

export function AircraftStage({
  aircraft,
  center,
  zoom,
  width,
  height,
  selectedId,
}: {
  aircraft: LiveCraft[]
  center: { lat: number; lon: number }
  zoom: number
  width: number
  height: number
  selectedId: string | null
}) {
  const host = useRef<HTMLCanvasElement>(null)
  const view = useRef({ aircraft, center, zoom, width, height, selectedId })
  view.current = { aircraft, center, zoom, width, height, selectedId }

  useEffect(() => {
    const canvas = host.current
    if (!canvas) return
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000)
    camera.position.set(0, 800, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    scene.add(new THREE.HemisphereLight(0xfff4e4, 0x3d4c56, 1.15))
    const sun = new THREE.DirectionalLight(0xffffff, 1.7)
    sun.position.set(-30, 80, 18)
    scene.add(sun)
    const fill = new THREE.DirectionalLight(0xc5d4e0, 0.45)
    fill.position.set(20, 30, -10)
    scene.add(fill)
    const templates = new Map<string, THREE.Group>()
    const textures = new Map<string, THREE.Texture>()
    const shown = new Map<string, THREE.Mesh>()
    const bake = (model: THREE.Group) => {
      const target = new THREE.WebGLRenderTarget(512, 512, { format: THREE.RGBAFormat })
      const studio = new THREE.Scene()
      const cam = new THREE.PerspectiveCamera(34, 1, 0.05, 20)
      cam.position.set(1.45, 1.15, 1.55)
      cam.lookAt(0, 0.02, 0)
      studio.add(new THREE.HemisphereLight(0xffffff, 0x6d7c88, 1.35))
      const sun = new THREE.DirectionalLight(0xffffff, 2.4)
      sun.position.set(-2.4, 3.4, 1.6)
      studio.add(sun)
      const copy = model.clone(true)
      copy.scale.setScalar(1.05)
      studio.add(copy)
      const previous = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.setClearColor(0x000000, 0)
      renderer.clear()
      renderer.render(studio, cam)
      renderer.setRenderTarget(previous)
      renderer.setClearColor(0x000000, 0)
      return target.texture
    }
    let frame = 0
    const draw = () => {
      const current = view.current
      const w = Math.max(1, current.width)
      const h = Math.max(1, current.height)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(w, h, false)
      camera.left = -w / 2
      camera.right = w / 2
      camera.top = h / 2
      camera.bottom = -h / 2
      camera.updateProjectionMatrix()
      const origin = project(current.center.lat, current.center.lon, current.zoom)
      const left = origin.x - w / 2
      const top = origin.y - h / 2
      const ground = metersPerPixel(current.center.lat, current.zoom)
      const alive = new Set<string>()
      for (const craft of current.aircraft) {
        if (craft.lat == null || craft.lon == null) continue
        const id = craft.registration || craft.callsign || `${craft.lat},${craft.lon}`
        alive.add(id)
        const kind = modelKind(craft.type)
        const livery = liveryFor(craft.callsign)
        const stamp = `${kind}:${livery.body}:${livery.tail}`
        let template = templates.get(stamp)
        if (!template) {
          template = buildAirframe(kind, livery.body, livery.tail)
          templates.set(stamp, template)
        }
        let mesh = shown.get(id)
        if (!mesh || mesh.userData.stamp !== stamp) {
          mesh?.removeFromParent()
          let texture = textures.get(stamp)
          if (!texture) {
            texture = bake(template)
            textures.set(stamp, texture)
          }
          mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
          )
          mesh.userData.stamp = stamp
          mesh.rotation.order = "YXZ"
          shown.set(id, mesh)
          scene.add(mesh)
        }
        const point = project(craft.lat, craft.lon, current.zoom)
        const px = Math.max(78, LENGTH_M[kind] / ground)
        mesh.scale.set(px, px, 1)
        mesh.position.set(point.x - left - w / 2, craft.onGround ? 0.2 : Math.min(18, (craft.altFt ?? 0) / 900), point.y - top - h / 2)
        mesh.rotation.y = -((craft.track ?? 0) * Math.PI) / 180
        mesh.rotation.x = -Math.PI / 2
      }
      for (const [id, mesh] of shown) {
        if (alive.has(id)) continue
        mesh.removeFromParent()
        shown.delete(id)
      }
      renderer.render(scene, camera)
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      renderer.dispose()
      templates.forEach((mesh) => mesh.traverse((child) => {
        const item = child as THREE.Mesh
        item.geometry?.dispose()
        const mat = item.material
        if (Array.isArray(mat)) mat.forEach((entry) => entry.dispose())
        else mat?.dispose()
      }))
    }
  }, [])

  return <canvas ref={host} className="field-gl" aria-hidden="true" />
}
