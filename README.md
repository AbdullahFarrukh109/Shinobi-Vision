# Shinobi Vision

A local-first ninja training simulator built with React, Vite, and JavaScript. The webcam preview and computer vision processing stay in the browser on the user's device.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, then press **Start Camera** and grant camera permission. The ONNX model is bundled locally under `public/models`, so seal detection does not need a model download at runtime. To create and preview a production build:

```bash
npm run build
npm run preview
```

## Current features

- Responsive ninja HUD dashboard and local webcam controls, including camera selection and 480p/720p/1080p choices.
- MediaPipe Face Landmarker for face, eye, and iris tracking, plus the Sharingan overlay controls.
- Pretrained YOLOX-Nano Naruto hand-seal detector running locally through ONNX Runtime Web. The detector recognizes the 12 zodiac seals and Gassho directly; users do not record every sign.
- Seal bounding boxes, confidence, live detected seal, next-seal practice feedback, and temporal sequence progress for Fireball, Clone Technique, and Chidori. Shadow Clone's crossed-finger seal is marked unsupported by this pretrained model rather than being confused with the basic Clone Technique chain. Jutsu seal chains can be edited, restored, and saved in browser local storage.
- Rasengan and Rasenshuriken do not have a configured seal chain in the upstream reference data; Jutsu activation effects remain a separate stage.
- Camera processing stays in-browser; the video is neither uploaded nor stored.

## Model attribution

The YOLOX-Nano model and seal class mapping come from [Kazuhito00/NARUTO-HandSignDetection](https://github.com/Kazuhito00/NARUTO-HandSignDetection). The project source repository is MIT licensed. Model inference is adapted from the upstream 416×416 YOLOX preprocessing and decoding approach. See the upstream repository for model and dataset details.

## Technical notes

- `src/vision/` contains camera lifecycle, face tracking, and the ONNX seal detector.
- `src/recognition/` contains seal identifiers and default Jutsu sequences; custom chains are saved locally in browser storage.
- `src/components/HandSignTraining.jsx` contains the live detector and sequence UI.
- ONNX Runtime Web attempts WebGL first, then falls back to WASM/CPU.
- Seal detection runs at up to 8 frames per second to leave rendering capacity for the camera preview, face tracking, and effects.
- Browser webcam access requires localhost or HTTPS and explicit permission.
