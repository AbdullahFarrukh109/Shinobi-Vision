import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import { useEffect, useState } from 'react'

const TASKS_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const HAND_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const FRAME_INTERVAL = 1000 / 30

export function useHandLandmarker(videoRef, enabled) {
  const [handStatus, setHandStatus] = useState('off')
  const [handCount, setHandCount] = useState(0)
  const [handError, setHandError] = useState('')

  useEffect(() => {
    if (!enabled) {
      setHandStatus('off')
      setHandCount(0)
      setHandError('')
      return undefined
    }

    let cancelled = false
    let animationFrame = 0
    let lastVideoTime = -1
    let lastInferenceAt = 0
    let lastUiUpdate = 0
    let landmarker = null
    const handTracks = new Map()
    let nextTrackId = 0
    const canvas = document.createElement('canvas')
    canvas.className = 'hand-landmark-overlay'
    canvas.setAttribute('aria-hidden', 'true')
    videoRef.current?.parentElement?.appendChild(canvas)
    setHandStatus('loading')
    setHandError('')

    async function initialize() {
      try {
        const vision = await FilesetResolver.forVisionTasks(TASKS_WASM)
        if (cancelled) return
        const options = {
          baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        }
        try {
          landmarker = await HandLandmarker.createFromOptions(vision, options)
        } catch {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            ...options,
            baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'CPU' },
          })
        }
        if (cancelled) {
          landmarker.close()
          landmarker = null
          return
        }
        setHandStatus('searching')

        const processFrame = (now) => {
          if (cancelled) return
          animationFrame = requestAnimationFrame(processFrame)
          const video = videoRef.current
          if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
          if (video.currentTime === lastVideoTime || now - lastInferenceAt < FRAME_INTERVAL) return
          lastVideoTime = video.currentTime
          lastInferenceAt = now

          try {
            const result = landmarker.detectForVideo(video, now)
            const detectedHands = result.landmarks ?? []
            const width = canvas.clientWidth
            const height = canvas.clientHeight
            const context = canvas.getContext('2d')
            if (!context || !width || !height) return
            const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
            if (canvas.width !== Math.round(width * pixelRatio) || canvas.height !== Math.round(height * pixelRatio)) {
              canvas.width = Math.round(width * pixelRatio)
              canvas.height = Math.round(height * pixelRatio)
            }
            context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
            context.clearRect(0, 0, width, height)
            // Handedness labels can flicker when fingers overlap during a sign.
            // Match detections to the nearest recent wrist instead of treating
            // the model's left/right label as a permanent tracking ID.
            const unclaimedTrackIds = new Set(handTracks.keys())
            detectedHands.forEach((landmarks, handIndex) => {
              const category = result.handedness?.[handIndex]?.[0]
              if (category?.score != null && category.score < 0.55) return
              const wrist = landmarks[0]
              let id = null
              let previous = null
              let nearestDistance = 0.22
              for (const candidateId of unclaimedTrackIds) {
                const candidate = handTracks.get(candidateId)
                if (!candidate || now - candidate.lastSeen > 220) continue
                const distance = Math.hypot(wrist.x - candidate.rawWrist.x, wrist.y - candidate.rawWrist.y)
                if (distance < nearestDistance) {
                  nearestDistance = distance
                  id = candidateId
                  previous = candidate
                }
              }
              if (previous) unclaimedTrackIds.delete(id)
              else id = `hand-${nextTrackId++}`

              const wristJump = previous ? Math.hypot(wrist.x - previous.rawWrist.x, wrist.y - previous.rawWrist.y) : 0
              const alpha = wristJump < 0.012 ? 0.18 : wristJump < 0.045 ? 0.28 : Math.min(0.58, 0.38 + wristJump)
              const canSmooth = previous && now - previous.lastSeen < 220 && previous.points.length === landmarks.length
              const points = canSmooth
                ? landmarks.map((point, index) => {
                  const oldPoint = previous.points[index]
                  const pointJump = Math.hypot(point.x - oldPoint.x, point.y - oldPoint.y)
                  // Dampen tiny landmark noise, while letting a deliberate finger
                  // movement catch up quickly instead of trailing behind the pose.
                  const pointAlpha = pointJump > 0.055 ? Math.max(alpha, 0.58) : alpha
                  return {
                    x: oldPoint.x + (point.x - oldPoint.x) * pointAlpha,
                    y: oldPoint.y + (point.y - oldPoint.y) * pointAlpha,
                    z: oldPoint.z + ((point.z ?? 0) - (oldPoint.z ?? 0)) * pointAlpha,
                  }
                })
                : landmarks.map((point) => ({ ...point }))
              handTracks.set(id, {
                points,
                rawWrist: { x: wrist.x, y: wrist.y },
                lastSeen: now,
                frames: canSmooth ? previous.frames + 1 : 1,
                categoryName: previous?.categoryName ?? category?.categoryName,
              })
            })
            const sourceWidth = video.videoWidth
            const sourceHeight = video.videoHeight
            const scale = Math.max(width / sourceWidth, height / sourceHeight)
            const offsetX = (width - sourceWidth * scale) / 2
            const offsetY = (height - sourceHeight * scale) / 2
            const pointAt = (point) => ({ x: offsetX + point.x * sourceWidth * scale, y: offsetY + point.y * sourceHeight * scale })
            for (const [id, track] of handTracks) {
              if (now - track.lastSeen > 220) {
                handTracks.delete(id)
                continue
              }
              if (track.frames < 3) continue
              const landmarks = track.points
              const hue = id.toLowerCase().includes('left') ? '#69d8e8' : '#f0bd72'
              context.strokeStyle = hue
              context.globalAlpha = Math.min(0.86, 0.86 * (1 - (now - track.lastSeen) / 220))
              context.lineWidth = 1.7
              context.beginPath()
              for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
                const a = pointAt(landmarks[start])
                const b = pointAt(landmarks[end])
                context.moveTo(a.x, a.y)
                context.lineTo(b.x, b.y)
              }
              context.stroke()
              context.fillStyle = '#f2f5f8'
              for (const landmark of landmarks) {
                const point = pointAt(landmark)
                context.beginPath()
                context.arc(point.x, point.y, landmark === landmarks[0] ? 3 : 2, 0, Math.PI * 2)
                context.fill()
              }
            }
            context.globalAlpha = 1
            const visibleCount = [...handTracks.values()].filter((track) => track.frames >= 3 && now - track.lastSeen <= 180).length
            if (now - lastUiUpdate > 200) {
              lastUiUpdate = now
              setHandCount((current) => current === visibleCount ? current : visibleCount)
              setHandStatus(visibleCount ? 'tracking' : 'searching')
            }
          } catch {
            if (!cancelled) {
              cancelled = true
              cancelAnimationFrame(animationFrame)
              landmarker?.close()
              landmarker = null
              contextClear(canvas)
              setHandStatus('error')
              setHandError('Hand tracking stopped unexpectedly. Restart the camera to try again.')
            }
          }
        }
        animationFrame = requestAnimationFrame(processFrame)
      } catch (error) {
        if (cancelled) return
        setHandStatus('error')
        setHandError(`Hand model could not load. Check your internet connection. ${error?.message ?? ''}`.trim())
      }
    }

    initialize()
    return () => {
      cancelled = true
      cancelAnimationFrame(animationFrame)
      landmarker?.close()
      canvas.remove()
    }
  }, [enabled, videoRef])

  return { handStatus, handCount, handError }
}

function contextClear(canvas) {
  const context = canvas.getContext('2d')
  context?.clearRect(0, 0, canvas.width, canvas.height)
}
