"use client"

import { useEffect, useRef } from "react"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import * as THREE from "three"
import type { LiveCraft } from "@/lib/live-feed"
import { modelKind, type ModelKind } from "@/lib/field-model"
import { project } from "@/lib/mercator"
import { publicPath } from "@/lib/public-path"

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

const FILES: Record<ModelKind, { file: string; meters: number }> = {
  super: { file: "narrow.glb", meters: 39.386 },
  jumbo: { file: "narrow.glb", meters: 39.386 },
  heavy: { file: "narrow.glb", meters: 39.386 },
  wide: { file: "narrow.glb", meters: 39.386 },
  narrow: { file: "narrow.glb", meters: 39.386 },
  regional: { file: "regional.glb", meters: 33.26 },
  prop: { file: "prop.glb", meters: 26.899 },
  heli: { file: "heli.glb", meters: 18.462 },
}

function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom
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
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 8000)
    camera.position.set(0, 1200, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    scene.add(new THREE.HemisphereLight(0xfff6ea, 0x44505a, 1.2))
    const sun = new THREE.DirectionalLight(0xffffff, 2.1)
    sun.position.set(-80, 140, 40)
    scene.add(sun)
    const templates = new Map<string, THREE.Object3D>()
    const shown = new Map<string, THREE.Object3D>()
    const loader = new GLTFLoader()
    const loading = new Set<string>()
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
        const source = FILES[kind]
        let template = templates.get(source.file)
        if (!template && !loading.has(source.file)) {
          loading.add(source.file)
          loader.load(publicPath(`/models/${source.file}`), (gltf) => {
            gltf.scene.traverse((child) => {
              const mesh = child as THREE.Mesh
              if (mesh.isMesh) {
                mesh.castShadow = true
                mesh.frustumCulled = false
              }
            })
            templates.set(source.file, gltf.scene)
          })
        }
        if (!template) continue
        let mesh = shown.get(id)
        if (!mesh || mesh.userData.file !== source.file) {
          mesh?.removeFromParent()
          mesh = template.clone(true)
          mesh.userData.file = source.file
          shown.set(id, mesh)
          scene.add(mesh)
        }
        const point = project(craft.lat, craft.lon, current.zoom)
        const pixels = Math.max(72, LENGTH_M[kind] / ground)
        mesh.scale.setScalar(pixels / source.meters)
        mesh.position.set(point.x - left - w / 2, craft.onGround ? 0 : 6, point.y - top - h / 2)
        mesh.rotation.y = Math.PI + ((craft.track ?? 0) * Math.PI) / 180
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
    }
  }, [])

  return <canvas ref={host} className="field-gl" aria-hidden="true" />
}
