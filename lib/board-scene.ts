import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

/**
 * A circuit board to turn in the hand: a GLB exported from the KiCad project
 * with its parts, recoloured to the real board and compressed with meshopt.
 *
 * KiCad writes the board in metres with Y as the board's normal. The scene
 * stands it up so the top faces the camera, centres it on its bounding box
 * and fits the camera to it.
 *
 * A drag turns the board any way, and it stays where it is let go, so a part
 * can be looked at from the side. A click or tap that does not move turns it
 * over. It renders only while something moves.
 */

/** Radians a drag turns per CSS pixel. */
const DRAG = 0.008
/** Pointer travel in CSS pixels under which a press counts as a click. */
const TAP = 6
/** How fast a turn over eases, per second. */
const SETTLE = 6
/** At rest the board leans a little, so its parts show their height. */
const LEAN = { yaw: -0.28, pitch: -0.5 }

export class BoardScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(26, 1, 1, 1000)
  private board = new THREE.Group()
  /** The board's size in millimetres: across, down and thick. */
  private size = new THREE.Vector3(1, 1, 1)
  private yaw = LEAN.yaw
  private pitch = LEAN.pitch
  /** Where a turn over is heading, or null when the board is free. */
  private target: number | null = null
  private dragging: {
    x: number
    y: number
    id: number
    moved: number
  } | null = null
  private raf = 0
  private last = 0
  private disposed = false

  constructor(
    private canvas: HTMLCanvasElement,
    model: string,
    private still: boolean,
    onLoad?: () => void
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMappingExposure = 0.62

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture
    pmrem.dispose()
    const key = new THREE.DirectionalLight(0xffffff, 0.8)
    key.position.set(-60, 90, 120)
    this.scene.add(key)
    this.scene.add(this.board)

    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.load(model, (gltf) => {
      if (this.disposed) return
      const root = gltf.scene
      // Millimetres, with the top of the board facing +Z.
      root.scale.setScalar(1000)
      root.rotation.x = Math.PI / 2
      root.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(root)
      const centre = box.getCenter(new THREE.Vector3())
      root.position.sub(centre)
      this.size = box.getSize(new THREE.Vector3())
      this.board.add(root)
      this.resize()
      onLoad?.()
    })

    canvas.style.touchAction = "none"
    canvas.addEventListener("pointerdown", this.onDown)
    canvas.addEventListener("pointermove", this.onMove)
    canvas.addEventListener("pointerup", this.onUp)
    canvas.addEventListener("pointercancel", this.onUp)
    document.addEventListener("visibilitychange", this.onVisibility)
    this.resize()
  }

  /** Fit the canvas's CSS box; the board fills it with a margin. */
  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    if (!width || !height) return
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    // Far enough that the board, leaning, fits across and down with a margin.
    const fov = THREE.MathUtils.degToRad(this.camera.fov)
    const tan = Math.tan(fov / 2)
    const across = (this.size.x * 1.12) / (2 * tan * this.camera.aspect)
    const down = (this.size.y * 1.3) / (2 * tan)
    const distance = Math.max(across, down) + this.size.z
    const radius = this.size.length() / 2
    this.camera.position.set(0, 0, distance)
    // Near and far hug the board, so the mask, silkscreen and copper, a few
    // microns apart, keep their depth order.
    this.camera.near = Math.max(1, distance - radius * 1.2)
    this.camera.far = distance + radius * 1.2
    this.camera.lookAt(0, 0, 0)
    this.camera.updateProjectionMatrix()
    this.start()
  }

  /** Turn the board over, about its long side. */
  flip() {
    const face = Math.round((this.yaw - LEAN.yaw) / Math.PI)
    this.target = LEAN.yaw + (face + 1) * Math.PI
    if (this.still) {
      this.yaw = this.target
      this.target = null
    }
    this.start()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    const canvas = this.canvas
    canvas.removeEventListener("pointerdown", this.onDown)
    canvas.removeEventListener("pointermove", this.onMove)
    canvas.removeEventListener("pointerup", this.onUp)
    canvas.removeEventListener("pointercancel", this.onUp)
    document.removeEventListener("visibilitychange", this.onVisibility)
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        for (const material of [object.material].flat()) material.dispose()
      }
    })
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }

  private start() {
    if (this.disposed || this.raf || document.hidden) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    let moving = false
    if (this.target !== null && !this.dragging) {
      this.yaw += (this.target - this.yaw) * (1 - Math.exp(-SETTLE * dt))
      if (Math.abs(this.target - this.yaw) < 1e-4) {
        this.yaw = this.target
        this.target = null
      } else moving = true
    }
    this.board.rotation.set(this.pitch, this.yaw, 0, "XYZ")
    this.renderer.render(this.scene, this.camera)
    if (moving) this.raf = requestAnimationFrame(this.tick)
  }

  private onDown = (event: PointerEvent) => {
    this.canvas.setPointerCapture(event.pointerId)
    this.dragging = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
      moved: 0,
    }
    this.target = null
  }

  private onMove = (event: PointerEvent) => {
    const dragging = this.dragging
    if (!dragging || dragging.id !== event.pointerId) return
    const dx = event.clientX - dragging.x
    const dy = event.clientY - dragging.y
    this.yaw += dx * DRAG
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * DRAG, -1.5, 1.5)
    dragging.moved += Math.abs(dx) + Math.abs(dy)
    dragging.x = event.clientX
    dragging.y = event.clientY
    this.start()
  }

  private onUp = (event: PointerEvent) => {
    const dragging = this.dragging
    if (dragging?.id !== event.pointerId) return
    this.dragging = null
    if (event.type === "pointerup" && dragging.moved < TAP) this.flip()
  }

  private onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    } else this.start()
  }
}
