# Shinobi Vision

A local-first, desktop-first ninja training simulator built with React, Vite, JavaScript, and Tailwind CSS. **Stages 1 and 2 are implemented:** the responsive dashboard and local webcam preview with camera and resolution selection. Face/hand tracking, recognition, and Jutsu activation are future stages.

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
- Sharingan/Jutsu mode entry points, Jutsu cards, system status, sound toggle, and render-quality selector.
- Reduced-motion styling and CSS-only low-cost ambient scan effect.

## Planned structure

- `src/components/` — reusable interface components
- `src/vision/` — camera lifecycle and MediaPipe tasks
- `src/recognition/` — configurable pose templates and temporal sequences
- `src/effects/` — Jutsu visuals and original generated audio

The camera lifecycle is isolated in `src/vision/useCamera.js`. Tracking and recognition modules will be added in their stages.
