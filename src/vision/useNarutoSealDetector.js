import { useEffect, useState } from 'react'

const MODEL_URL = `${import.meta.env.BASE_URL}models/yolox_nano.onnx`
const INPUT_SIZE = 416
// The model's class 0 maps to labels.csv row 1 (Rat). The CSV's row 0 is
// a background/None entry; the upstream demo explicitly adds 1 to each ID.
const CLASS_NAMES = ['Rat', 'Ox', 'Tiger', 'Hare', 'Dragon', 'Snake', 'Horse', 'Ram', 'Monkey', 'Bird', 'Dog', 'Boar', 'Gassho', 'Unknown', 'Mizunoe']
const CLASS_IDS = Object.fromEntries(CLASS_NAMES.map((name, id) => [name, id]))
const SEAL_CLASSES = CLASS_NAMES.slice(0, 13)
const STRIDES = [8, 16, 32]
const FRAME_INTERVAL = 125

function decodeOutput(data, width, height, ratio, threshold = 0.7) {
  const boxes = []
  let offset = 0
  for (const stride of STRIDES) {
    const side = INPUT_SIZE / stride
    for (let gy = 0; gy < side; gy += 1) for (let gx = 0; gx < side; gx += 1) {
      const cx = (data[offset] + gx) * stride
      const cy = (data[offset + 1] + gy) * stride
      const bw = Math.exp(data[offset + 2]) * stride
      const bh = Math.exp(data[offset + 3]) * stride
      const objectness = data[offset + 4]
      let classId = 0
      let classScore = 0
      for (let c = 0; c < CLASS_NAMES.length; c += 1) if (data[offset + 5 + c] > classScore) { classScore = data[offset + 5 + c]; classId = c }
      const score = objectness * classScore
      if (score > threshold && SEAL_CLASSES.includes(CLASS_NAMES[classId])) {
        const x1 = Math.max(0, (cx - bw / 2) / ratio)
        const y1 = Math.max(0, (cy - bh / 2) / ratio)
        const x2 = Math.min(width, (cx + bw / 2) / ratio)
        const y2 = Math.min(height, (cy + bh / 2) / ratio)
        boxes.push({ name: CLASS_NAMES[classId], id: CLASS_IDS[CLASS_NAMES[classId]], score, x: x1 / width, y: y1 / height, w: (x2 - x1) / width, h: (y2 - y1) / height })
      }
      offset += 21
    }
  }
  // Class-agnostic NMS, matching the upstream demo.
  boxes.sort((a, b) => b.score - a.score)
  const kept = []
  for (const box of boxes) {
    const candidate = { ...box, x2: box.x + box.w, y2: box.y + box.h }
    const overlaps = kept.some((prior) => {
      const x1 = Math.max(box.x, prior.x), y1 = Math.max(box.y, prior.y)
      const x2 = Math.min(candidate.x2, prior.x2), y2 = Math.min(candidate.y2, prior.y2)
      const intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1)
      return intersection / Math.max(1e-8, box.w * box.h + prior.w * prior.h - intersection) > 0.45
    })
    if (!overlaps) kept.push(candidate)
    if (kept.length >= 4) break
  }
  return kept.map(({ x2, y2, ...box }) => box)
}

export function useNarutoSealDetector(videoRef, enabled) {
  const [status, setStatus] = useState('off')
  const [detections, setDetections] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!enabled) { setStatus('off'); setDetections([]); setError(''); return undefined }
    let stopped = false
    let frame = 0
    let session
    let lastRun = 0
    let lastVideoTime = -1
    let inferenceBusy = false
    let activeProvider = 'webgl'
    const source = document.createElement('canvas')
    source.width = source.height = INPUT_SIZE
    const context = source.getContext('2d', { willReadFrequently: true })
    setStatus('loading'); setError('')
    async function start() {
      try {
        const ort = await import('onnxruntime-web')
        if (stopped) return
        // WebGL is tried first for a GPU-capable browser; WASM is the portable CPU fallback.
        try { session = await ort.InferenceSession.create(MODEL_URL, { executionProviders: ['webgl'], graphOptimizationLevel: 'all' }) }
        catch { activeProvider = 'wasm'; session = await ort.InferenceSession.create(MODEL_URL, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }) }
        if (stopped) { await session.release(); return }
        const inputName = session.inputNames[0]
        setStatus('searching')
        const tick = async (now) => {
          if (stopped) return
          frame = requestAnimationFrame(tick)
          const video = videoRef.current
          if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || inferenceBusy || now - lastRun < FRAME_INTERVAL || video.currentTime === lastVideoTime) return
          lastRun = now; lastVideoTime = video.currentTime
          const vw = video.videoWidth, vh = video.videoHeight
          const ratio = Math.min(INPUT_SIZE / vw, INPUT_SIZE / vh)
          const rw = Math.trunc(vw * ratio), rh = Math.trunc(vh * ratio)
          context.fillStyle = 'rgb(114,114,114)'; context.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE)
          context.drawImage(video, 0, 0, vw, vh, 0, 0, rw, rh)
          const rgba = context.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data
          const input = new Float32Array(3 * INPUT_SIZE * INPUT_SIZE)
          const plane = INPUT_SIZE * INPUT_SIZE
          // Upstream demo uses OpenCV BGR channel order and raw 0..255 floats.
          for (let i = 0; i < plane; i += 1) { const p = i * 4; input[i] = rgba[p + 2]; input[plane + i] = rgba[p + 1]; input[plane * 2 + i] = rgba[p] }
          try {
            inferenceBusy = true
            const result = await session.run({ [inputName]: new ort.Tensor('float32', input, [1, 3, INPUT_SIZE, INPUT_SIZE]) })
            inferenceBusy = false
            if (stopped) return
            const output = result[session.outputNames[0]]
            const next = decodeOutput(output.data, vw, vh, ratio).map((item) => ({ ...item, frameId: Math.round(now) }))
            setDetections(next)
            setStatus(next.length ? 'tracking' : 'searching')
          } catch (runError) {
            inferenceBusy = false
            if (stopped) return
            if (activeProvider === 'webgl') {
              try {
                await session.release()
                session = await ort.InferenceSession.create(MODEL_URL, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
                activeProvider = 'wasm'
                setStatus('searching')
                setError('')
                return
              } catch (fallbackError) { runError = fallbackError }
            }
            setStatus('error')
            setError(runError?.message ?? 'Seal inference failed.')
          }
        }
        frame = requestAnimationFrame(tick)
      } catch (loadError) { if (!stopped) { setStatus('error'); setError(`Pretrained seal model failed to load: ${loadError?.message ?? 'unknown error'}`) } }
    }
    start()
    return () => { stopped = true; cancelAnimationFrame(frame); session?.release(); source.width = source.height = 1 }
  }, [enabled, videoRef])
  return { sealStatus: status, detections, sealError: error }
}

export { CLASS_NAMES }
