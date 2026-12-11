import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import { useEffect, useState } from 'react'

const TASKS_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
const MIN_FRAME_INTERVAL = 1000 / 30

function drawConnections(context, connections, landmarks, pointAt) {
  if (!connections?.length) return
  context.beginPath()
  for (const { start, end } of connections) {
    const a = pointAt(landmarks[start])
    const b = pointAt(landmarks[end])
    context.moveTo(a.x, a.y)
    context.lineTo(b.x, b.y)
  }
  context.stroke()
}

export function useFaceLandmarker(videoRef, enabled) {
  const [faceStatus, setFaceStatus] = useState('off')
  const [faceError, setFaceError] = useState('')
  const [eyeLandmarks, setEyeLandmarks] = useState(null)

  useEffect(() => {
    if (!enabled) {
      setFaceStatus('off')
      setFaceError('')
      setEyeLandmarks(null)
      return undefined
    }

    let cancelled = false
    let animationFrame = 0
    let landmarker = null
    let canvas = null
    let lastVideoTime = -1
    let lastProcessedAt = 0
    let lastUiUpdate = 0
    let hadFace = false
    setFaceStatus('loading')
    setFaceError('')
    const preview = videoRef.current?.parentElement
    if (preview) {
      canvas = document.createElement('canvas')
      canvas.className = 'landmark-overlay'
      canvas.setAttribute('aria-hidden', 'true')
      preview.appendChild(canvas)
    }

    async function initialize() {
      try {
        const vision = await FilesetResolver.forVisionTasks(TASKS_WASM)
        if (cancelled) return
        const options = {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numFaces: 1,
          minFaceDetectionConfidence: 0.55,
          minFacePresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: false,
        }
        try {
          landmarker = await FaceLandmarker.createFromOptions(vision, options)
        } catch {
          landmarker = await FaceLandmarker.createFromOptions(vision, {
            ...options,
            baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'CPU' },
          })
          if (!cancelled) setFaceStatus('searching-cpu')
        }
        if (cancelled) {
          landmarker.close()
          landmarker = null
          return
        }
        setFaceStatus('searching')

        const processFrame = (now) => {
          if (cancelled) return
          animationFrame = requestAnimationFrame(processFrame)
          const video = videoRef.current
          if (!video || !canvas || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
          if (video.currentTime === lastVideoTime || now - lastProcessedAt < MIN_FRAME_INTERVAL) return
          lastVideoTime = video.currentTime
          lastProcessedAt = now

          try {
            const result = landmarker.detectForVideo(video, now)
            const face = result.faceLandmarks?.[0]
            const context = canvas.getContext('2d')
            const width = canvas.clientWidth
            const height = canvas.clientHeight
            if (!context || !width || !height) return

            const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
            if (canvas.width !== Math.round(width * pixelRatio) || canvas.height !== Math.round(height * pixelRatio)) {
              canvas.width = Math.round(width * pixelRatio)
              canvas.height = Math.round(height * pixelRatio)
            }
            context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
            context.clearRect(0, 0, width, height)
            if (!face) {
              if (hadFace) {
                hadFace = false
                setFaceStatus('searching')
                setEyeLandmarks(null)
              }
              return
            }

            hadFace = true
            const sourceWidth = video.videoWidth
            const sourceHeight = video.videoHeight
            const scale = Math.max(width / sourceWidth, height / sourceHeight)
            const offsetX = (width - sourceWidth * scale) / 2
            const offsetY = (height - sourceHeight * scale) / 2
            const pointAt = (point) => ({
              x: offsetX + point.x * sourceWidth * scale,
              y: offsetY + point.y * sourceHeight * scale,
            })

            context.lineWidth = 1
            context.strokeStyle = 'rgba(202, 93, 88, 0.7)'
            drawConnections(context, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, face, pointAt)
            context.strokeStyle = 'rgba(226, 224, 224, 0.58)'
            drawConnections(context, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, face, pointAt)
            drawConnections(context, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, face, pointAt)

            const eyes = [face[468], face[473]].filter(Boolean)
            context.fillStyle = '#ed6a62'
            context.strokeStyle = 'rgba(255, 232, 222, 0.9)'
            for (const eye of eyes) {
              const point = pointAt(eye)
              context.beginPath()
              context.arc(point.x, point.y, 4, 0, Math.PI * 2)
              context.fill()
              context.beginPath()
              context.arc(point.x, point.y, 8, 0, Math.PI * 2)
              context.stroke()
            }
            if (now - lastUiUpdate > 200) {
              lastUiUpdate = now
              setFaceStatus((current) => current === 'tracking' ? current : 'tracking')
              setEyeLandmarks(eyes.map((eye) => ({ x: 1 - eye.x, y: eye.y })))
            }
          } catch {
            if (!cancelled) {
              setFaceStatus('error')
              setFaceError('Face tracking stopped unexpectedly. Restart the camera to try again.')
              cancelled = true
              cancelAnimationFrame(animationFrame)
              landmarker?.close()
              landmarker = null
              canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
            }
          }
        }
        animationFrame = requestAnimationFrame(processFrame)
      } catch (error) {
        if (cancelled) return
        setFaceStatus('error')
        setFaceError(`Face model could not load. Check your internet connection and reload. ${error?.message ?? ''}`.trim())
      }
    }

    initialize()
    return () => {
      cancelled = true
      cancelAnimationFrame(animationFrame)
      landmarker?.close()
      canvas?.remove()
    }
  }, [enabled, videoRef])

  return { faceStatus, faceError, eyeLandmarks }
}
