# Shinobi Vision

A local-first, desktop-first ninja training simulator built with React, Vite, JavaScript, and Tailwind CSS. **Stages 1–5 are implemented:** the dashboard, local webcam preview, face/eye tracking, Sharingan overlay, and two-hand landmark tracking. Hand-sign recognition and Jutsu activation are future stages.

## Requirements

- Node.js 20.19+ or 22.12+
- A modern browser with WebGL support (for future graphics stages)

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create and preview a production build:

```bash
npm run build
npm run preview
```

## Implemented stages

- Responsive dark ninja HUD dashboard with navigation, rank and training progress.
- Webcam starts only after the user presses **Start Camera**; video remains in a local preview and is not uploaded or saved.
- Camera selection, 480p/720p/1080p options, permission/error feedback, device refresh, stop control, and stream cleanup.
- MediaPipe Face Landmarker runs on the selected camera stream at up to 30 inferences per second, drawing a face outline and iris points over the preview.
- GPU delegate is attempted first, with CPU fallback.
- MediaPipe Hand Landmarker tracks up to two hands and draws all 21 landmarks per hand with skeletal connections on the local preview. Confidence filtering, three-frame confirmation, wrist jump rejection, and adaptive landmark smoothing reduce brief false detections and jitter.
- Sharingan/Jutsu mode entry points, Jutsu cards, system status, sound toggle, and render-quality selector.
- Reduced-motion styling and CSS-only low-cost ambient scan effect.

## Planned structure

- `src/components/` — reusable interface components
- `src/vision/` — camera lifecycle and MediaPipe tasks
- `src/recognition/` — configurable pose templates and temporal sequences
- `src/effects/` — Jutsu visuals and original generated audio

Camera, face, and hand tracking logic are isolated in `src/vision/`. Face and Hand Landmarker WASM and model files load from their published CDNs on first use, so an internet connection is required when tracking starts. Camera frames are processed in the browser and are not uploaded or saved by this app. The MediaPipe package may send service usage metrics; see the [MediaPipe Tasks Vision privacy notice](https://www.npmjs.com/package/@mediapipe/tasks-vision).
