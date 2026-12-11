import { useCallback, useEffect, useRef, useState } from 'react'

const resolutions = {
  '480p': { width: 640, height: 480 },
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
}

function stopTracks(stream) {
  stream?.getTracks().forEach((track) => track.stop())
}

export function useCamera(videoRef) {
  const [stream, setStream] = useState(null)
  const [devices, setDevices] = useState([])
  const [cameraStatus, setCameraStatus] = useState('idle')
  const [cameraError, setCameraError] = useState('')
  const streamRef = useRef(null)
  const requestId = useRef(0)

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    try {
      const inputs = await navigator.mediaDevices.enumerateDevices()
      setDevices(inputs.filter((device) => device.kind === 'videoinput'))
    } catch {
      // Device enumeration can be unavailable until permission is granted.
    }
  }, [])

  const stopCamera = useCallback(() => {
    requestId.current += 1
    stopTracks(streamRef.current)
    streamRef.current = null
    setStream(null)
    setCameraStatus('idle')
    setCameraError('')
  }, [])

  const startCamera = useCallback(async ({ deviceId = '', resolution = '720p' } = {}) => {
    const currentRequest = ++requestId.current
    stopTracks(streamRef.current)
    streamRef.current = null
    setStream(null)
    setCameraError('')
    setCameraStatus('requesting')

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('error')
      setCameraError('Camera access needs HTTPS or localhost in a supported browser.')
      return
    }

    const size = resolutions[resolution] ?? resolutions['720p']
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          width: { ideal: size.width },
          height: { ideal: size.height },
          frameRate: { ideal: 30, max: 30 },
        },
      })
      if (currentRequest !== requestId.current) {
        stopTracks(nextStream)
        return
      }
      streamRef.current = nextStream
      setStream(nextStream)
      setCameraStatus('live')
      await refreshDevices()
    } catch (error) {
      if (currentRequest !== requestId.current) return
      setCameraStatus('error')
      const messages = {
        NotAllowedError: 'Camera permission was denied. Allow access in your browser settings, then try again.',
        NotFoundError: 'No camera was found. Connect a camera and try again.',
        NotReadableError: 'The camera is busy in another app. Close that app and try again.',
        OverconstrainedError: 'This camera cannot provide that resolution. Choose another resolution.',
      }
      setCameraError(messages[error?.name] ?? 'The camera could not start. Check its connection and browser permissions.')
    }
  }, [refreshDevices])

  useEffect(() => {
    refreshDevices()
    const handleDeviceChange = () => refreshDevices()
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange)
  }, [refreshDevices])

  useEffect(() => {
    if (!videoRef.current) return
    videoRef.current.srcObject = stream
    if (stream) videoRef.current.play().catch(() => {})
    return () => {
      if (videoRef.current) videoRef.current.srcObject = null
    }
  }, [stream, videoRef])

  useEffect(() => () => {
    requestId.current += 1
    stopTracks(streamRef.current)
    streamRef.current = null
  }, [])

  return { stream, devices, cameraStatus, cameraError, refreshDevices, startCamera, stopCamera }
}
