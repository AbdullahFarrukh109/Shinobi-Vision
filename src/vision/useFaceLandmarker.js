import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'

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

function drawSharingan(context, center, radius, evolution, now, upperLid, lowerLid) {
  const tomoeCount = evolution === 'one' ? 1 : evolution === 'two' ? 2 : evolution === 'three' ? 3 : 0
  context.save()
  context.beginPath()
  upperLid.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y)
    else context.lineTo(point.x, point.y)
  })
  lowerLid.slice(1).forEach((point) => context.lineTo(point.x, point.y))
  context.closePath()
  context.clip()
  context.translate(center.x, center.y)
  const iris = context.createRadialGradient(-radius * 0.2, -radius * 0.28, radius * 0.08, 0, 0, radius)
  iris.addColorStop(0, '#fa514a')
  iris.addColorStop(0.58, '#cf1725')
  iris.addColorStop(1, '#780914')
  context.fillStyle = iris
  context.strokeStyle = '#170208'
  context.lineWidth = Math.max(1.5, radius * 0.095)
  context.beginPath()
  context.arc(0, 0, radius, 0, Math.PI * 2)
  context.fill()
  context.stroke()
  context.strokeStyle = 'rgba(25, 1, 6, 0.85)'
  context.lineWidth = Math.max(1, radius * 0.045)
  context.beginPath()
  context.arc(0, 0, radius * 0.84, 0, Math.PI * 2)
  context.stroke()
  context.fillStyle = '#160207'
  context.beginPath()
  context.arc(0, 0, radius * 0.18, 0, Math.PI * 2)
  context.fill()
  if (evolution === 'mangekyou') {
    context.rotate(now * 0.00009)
    for (let i = 0; i < 3; i += 1) {
      context.save()
      context.rotate((Math.PI * 2 * i) / 3)
      context.beginPath()
      context.moveTo(0, -radius * 0.2)
      context.bezierCurveTo(radius * 0.22, -radius * 0.34, radius * 0.8, -radius * 0.24, radius * 0.78, -radius * 0.58)
      context.bezierCurveTo(radius * 0.76, -radius * 0.88, radius * 0.28, -radius * 0.88, 0, -radius * 0.98)
      context.bezierCurveTo(-radius * 0.22, -radius * 0.82, -radius * 0.17, -radius * 0.44, 0, -radius * 0.2)
      context.fillStyle = '#170208'
      context.fill()
      context.restore()
    }
  } else {
    context.rotate(now * 0.00007)
    for (let i = 0; i < tomoeCount; i += 1) {
      context.save()
      context.rotate((Math.PI * 2 * i) / tomoeCount - Math.PI / 2)
      context.beginPath()
      context.moveTo(-radius * 0.11, -radius * 0.25)
      context.bezierCurveTo(-radius * 0.28, -radius * 0.39, -radius * 0.48, -radius * 0.63, -radius * 0.28, -radius * 0.77)
      context.bezierCurveTo(-radius * 0.03, -radius * 0.96, radius * 0.29, -radius * 0.72, radius * 0.2, -radius * 0.51)
      context.bezierCurveTo(radius * 0.14, -radius * 0.38, radius * 0.02, -radius * 0.31, -radius * 0.11, -radius * 0.25)
      context.fillStyle = '#170208'
      context.fill()
      context.restore()
    }
  }
  context.restore()
}

export function useFaceLandmarker(videoRef, enabled, sharingan = { enabled: false, eye: 'left', evolution: 'three' }) {
  const sharinganRef = useRef(sharingan)
  const [faceStatus, setFaceStatus] = useState('off')
  const [faceError, setFaceError] = useState('')
  const [eyeLandmarks, setEyeLandmarks] = useState(null)

  useEffect(() => { sharinganRef.current = sharingan }, [sharingan.enabled, sharingan.eye, sharingan.evolution])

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

            const eyeTargets = [
              { eye: face[468], iris: [469, 470, 471, 472], upper: [33, 160, 158, 133], lower: [133, 153, 144, 33], lidTop: 159, lidBottom: 145, corners: [33, 133] },
              { eye: face[473], iris: [474, 475, 476, 477], upper: [362, 385, 387, 263], lower: [263, 373, 380, 362], lidTop: 386, lidBottom: 374, corners: [362, 263] },
            ].filter((target) => target.eye).map((target) => ({
              ...target,
              point: pointAt(target.eye),
              upperLid: target.upper.map((index) => pointAt(face[index])),
              lowerLid: target.lower.map((index) => pointAt(face[index])),
              eyeWidth: Math.hypot(pointAt(face[target.corners[0]]).x - pointAt(face[target.corners[1]]).x, pointAt(face[target.corners[0]]).y - pointAt(face[target.corners[1]]).y),
              radius: target.iris.reduce((sum, index) => sum + Math.hypot(pointAt(face[index]).x - pointAt(target.eye).x, pointAt(face[index]).y - pointAt(target.eye).y), 0) / target.iris.length,
              openness: Math.hypot(pointAt(face[target.lidTop]).x - pointAt(face[target.lidBottom]).x, pointAt(face[target.lidTop]).y - pointAt(face[target.lidBottom]).y) / Math.max(1, Math.hypot(pointAt(face[target.corners[0]]).x - pointAt(face[target.corners[1]]).x, pointAt(face[target.corners[0]]).y - pointAt(face[target.corners[1]]).y)),
            })).sort((a, b) => b.point.x - a.point.x)
            const eyes = eyeTargets.map((target) => target.eye)
            const currentSharingan = sharinganRef.current
            let sharinganTargets = []
            if (currentSharingan.enabled && eyeTargets.length) {
              sharinganTargets = (currentSharingan.eye === 'both'
                ? eyeTargets
                : [eyeTargets[currentSharingan.eye === 'right' ? 1 : 0] ?? eyeTargets[0]])
                .filter((target) => target.openness > 0.12)
              sharinganTargets.forEach((target) => {
                // Fill the visible iris area so the symbol reads at webcam preview size;
                // eyelid clipping still keeps the artwork within the eye during blinks.
                const radius = Math.max(5, Math.min(22, target.eyeWidth * 0.36))
                drawSharingan(context, target.point, radius, currentSharingan.evolution, now, target.upperLid, target.lowerLid)
              })
            }
            context.fillStyle = '#ed6a62'
            context.strokeStyle = 'rgba(255, 232, 222, 0.9)'
            for (const eye of eyes) {
              const point = pointAt(eye)
              const underSharingan = sharinganTargets.some((target) => target.eye === eye)
              if (underSharingan) continue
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
