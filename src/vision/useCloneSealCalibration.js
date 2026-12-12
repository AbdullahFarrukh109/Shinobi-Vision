import { useEffect, useRef, useState } from 'react'
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

const KEY = 'shinobi-vision.clone-seal-template.v1'
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

function descriptor(hands) {
  if (hands.length < 2) return null
  const ordered = hands.slice(0, 2).sort((a, b) => a[0].x - b[0].x)
  const points = ordered.flatMap((hand) => hand.map(({ x, y }) => [x, y]))
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length
  const scale = Math.max(...points.map(([x,y]) => Math.hypot(x-cx,y-cy)), 0.001)
  return points.flatMap(([x,y]) => [(x-cx)/scale, (y-cy)/scale])
}

export function useCloneSealCalibration(videoRef, enabled) {
 const [status,setStatus]=useState('off'), [match,setMatch]=useState(false), [confidence,setConfidence]=useState(0), [template,setTemplate]=useState(()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch{return null}}), [error,setError]=useState('')
 const landmarkerRef=useRef(null), samplesRef=useRef(null), matchFrames=useRef(0)
 useEffect(()=>{if(!enabled){setStatus('off');setMatch(false);return}let dead=false,raf=0,last=0;setStatus('loading')
  ;(async()=>{try{const files=await FilesetResolver.forVisionTasks(WASM);const lm=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MODEL,delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.6,minHandPresenceConfidence:.6,minTrackingConfidence:.6});if(dead){lm.close();return}landmarkerRef.current=lm;setStatus('searching');const tick=(now)=>{if(dead)return;raf=requestAnimationFrame(tick);const video=videoRef.current;if(!video||video.readyState<2||now-last<180||video.currentTime===last)return;last=video.currentTime;const result=lm.detectForVideo(video,now);const d=descriptor(result.landmarks||[]);if(samplesRef.current&&d){samplesRef.current.push(d);if(samplesRef.current.length>=12){const avg=d.map((_,i)=>samplesRef.current.reduce((s,v)=>s+v[i],0)/samplesRef.current.length);try{localStorage.setItem(KEY,JSON.stringify(avg));setTemplate(avg)}catch{}samplesRef.current=null;setStatus('ready')}}if(template&&d){const distance=d.reduce((s,v,i)=>s+Math.abs(v-template[i]),0)/d.length;const score=Math.max(0,Math.min(.99,1-distance/.48));const yes=score>=.7;matchFrames.current=yes?matchFrames.current+1:0;setConfidence(score);setMatch(matchFrames.current>=2);if(!samplesRef.current)setStatus(yes?'tracking':'searching')}else{setConfidence(0);setMatch(false)}};raf=requestAnimationFrame(tick)}catch(e){if(!dead){setStatus('error');setError(e?.message||'Hand landmark model failed to load')}}})();return()=>{dead=true;cancelAnimationFrame(raf);landmarkerRef.current?.close();landmarkerRef.current=null}},[enabled,videoRef,template])
 return {cloneStatus:status,cloneMatch:match,cloneConfidence:confidence,cloneError:error,calibrated:Boolean(template),startCloneCalibration:()=>{samplesRef.current=[];setStatus('calibrating');setError('')},clearCloneCalibration:()=>{localStorage.removeItem(KEY);setTemplate(null);setMatch(false);setConfidence(0);setStatus('searching')}}
}
