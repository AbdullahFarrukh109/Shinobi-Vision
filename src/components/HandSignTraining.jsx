import { useEffect, useRef, useState } from 'react'
import { Activity, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { HAND_SEALS, JUTSU_SEQUENCES } from '../recognition/handSigns.js'

const JUTSU_OPTIONS = ['Fireball', 'Shadow Clone', 'Clone Technique', 'Chidori', 'Rasengan', 'Rasenshuriken']
const DISPLAY_NAMES = Object.fromEntries(HAND_SEALS.map(({ id, name }) => [id, name]))
const DEFAULT_SEQUENCES = JUTSU_SEQUENCES
const IDS_BY_MODEL_NAME = Object.fromEntries(HAND_SEALS.map(({ id, name }) => [name.toLowerCase(), id]))
const SEQUENCES_KEY = 'shinobi-vision.pretrained-sequences.v3'
const LEGACY_SEQUENCES_KEYS = ['shinobi-vision.pretrained-sequences.v2', 'shinobi-vision.pretrained-sequences.v1']

function readSequences() {
  try {
    const saved = JSON.parse(localStorage.getItem(SEQUENCES_KEY) || LEGACY_SEQUENCES_KEYS.map((key) => localStorage.getItem(key)).find(Boolean) || '{}')
    return Object.fromEntries(JUTSU_OPTIONS.map((name) => {
      const steps = saved[name]
      const oldShadowCloneDefault = name === 'Shadow Clone' && (!Array.isArray(steps) || !steps.length || JSON.stringify(steps) === JSON.stringify(['seal-ram', 'seal-snake', 'seal-tiger']))
      if (oldShadowCloneDefault) return [name, DEFAULT_SEQUENCES[name]]
      return [name, Array.isArray(steps) && steps.every((id) => DISPLAY_NAMES[id]) ? steps.slice(0, 20) : DEFAULT_SEQUENCES[name]]
    }))
  } catch { return DEFAULT_SEQUENCES }
}

export default function HandSignTraining({ detections = [], sealStatus = 'off', sealError = '', clone = {} }) {
  const [selectedJutsu, setSelectedJutsu] = useState('Fireball')
  const [sequences, setSequences] = useState(readSequences)
  const [sealToAdd, setSealToAdd] = useState(HAND_SEALS[0].id)
  const [practiceSeal, setPracticeSeal] = useState('seal-snake')
  const [sequenceProgress, setSequenceProgress] = useState(0)
  const [message, setMessage] = useState('Start the camera, then hold a seal clearly in view.')
  const [activeSeal, setActiveSeal] = useState(null)
  const sequenceRef = useRef(0)
  const stableRef = useRef({ id: '', frames: 0 })
  const consumedRef = useRef('')
  const recentRef = useRef({ id: '', at: 0 })
  const sequenceAtRef = useRef(0)
  const processedFrameRef = useRef(-1)
  const sequence = sequences[selectedJutsu] ?? []
  const best = detections.filter((item) => IDS_BY_MODEL_NAME[item.name?.toLowerCase()]).sort((a, b) => b.score - a.score)[0]

  useEffect(() => {
    if (best && best.frameId === processedFrameRef.current) return
    if (best) processedFrameRef.current = best.frameId
    if (!best || best.score < 0.7) {
      stableRef.current = { id: '', frames: 0 }
      if (Date.now() - recentRef.current.at > 700) { consumedRef.current = ''; setActiveSeal(null) }
      return
    }
    const id = IDS_BY_MODEL_NAME[best.name.toLowerCase()]
    const prior = stableRef.current
    stableRef.current = id === prior.id ? { id, frames: prior.frames + 1 } : { id, frames: 1 }
    if (stableRef.current.frames < 2) return
    recentRef.current = { id, at: Date.now() }
    setActiveSeal({ id, score: best.score })
    if (consumedRef.current === id) return
    consumedRef.current = id
    if (!sequence.length) {
      setMessage(`${DISPLAY_NAMES[id]} seal detected · no sequence configured for this Jutsu yet.`)
      return
    }
    const progress = sequenceRef.current
    if (id === sequence[progress]) {
      const next = progress + 1
      if (next === sequence.length) {
        sequenceRef.current = 0
        sequenceAtRef.current = 0
        setSequenceProgress(sequence.length)
        setMessage(`${selectedJutsu.toUpperCase()} · SEQUENCE COMPLETE`)
      } else {
        sequenceRef.current = next
        sequenceAtRef.current = Date.now()
        setSequenceProgress(next)
        setMessage(`Seal confirmed · next: ${DISPLAY_NAMES[sequence[next]]}`)
      }
    } else if (id === sequence[0]) {
      sequenceRef.current = 1
      sequenceAtRef.current = Date.now()
      setSequenceProgress(1)
      setMessage(`Sequence started · next: ${DISPLAY_NAMES[sequence[1]]}`)
    } else {
      sequenceRef.current = 0
      setSequenceProgress(0)
      setMessage(`Detected ${DISPLAY_NAMES[id]} · start with ${DISPLAY_NAMES[sequence[0]]}`)
    }
  }, [best?.frameId, best?.id, best?.name, best?.score, sequence, selectedJutsu])

  useEffect(() => { try { localStorage.setItem(SEQUENCES_KEY, JSON.stringify(sequences)) } catch { /* Keep recognition usable if browser storage is unavailable. */ } }, [sequences])

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (activeSeal && Date.now() - recentRef.current.at > 700) {
        setActiveSeal(null)
        consumedRef.current = ''
      }
      if (sequenceRef.current && sequenceAtRef.current && Date.now() - sequenceAtRef.current > 10000) {
        sequenceRef.current = 0
        sequenceAtRef.current = 0
        setSequenceProgress(0)
        setMessage(`Sequence timed out · start with ${DISPLAY_NAMES[sequence[0]]}`)
        consumedRef.current = ''
      }
    }, 150)
    return () => window.clearInterval(timer)
  }, [activeSeal, sequence])

  useEffect(() => {
    sequenceRef.current = 0
    sequenceAtRef.current = 0
    stableRef.current = { id: '', frames: 0 }
    consumedRef.current = ''
    setSequenceProgress(0)
    setMessage(sequence.length ? `Ready · start with ${DISPLAY_NAMES[sequence[0]]}` : 'No seal sequence configured.')
  }, [selectedJutsu])

  const reset = () => { sequenceRef.current = 0; sequenceAtRef.current = 0; consumedRef.current = ''; setSequenceProgress(0); setMessage(sequence.length ? `Reset · start with ${DISPLAY_NAMES[sequence[0]]}` : 'No seal sequence configured.') }
  const editSequence = (next) => {
    setSequences((current) => ({ ...current, [selectedJutsu]: next }))
    sequenceRef.current = 0
    sequenceAtRef.current = 0
    stableRef.current = { id: '', frames: 0 }
    consumedRef.current = ''
    setSequenceProgress(0)
    setMessage(next.length ? `Sequence saved · start with ${DISPLAY_NAMES[next[0]]}` : 'Sequence cleared · add a seal to configure it.')
  }
  const practiceTarget = sequence[sequenceProgress] ?? practiceSeal
  const targetMatch = activeSeal?.id === practiceTarget

  return <section className="training-panel" id="training-mode">
    <div className="training-header"><div><span className="training-kicker"><Activity size={12}/> PRETRAINED NARUTO SEAL DETECTOR · YOLOX-NANO</span><h2>Perform hand seals</h2><p>Show one seal at a time inside the camera frame. The pretrained model identifies the seal directly; there are no per-sign recordings.</p></div><span className={`training-live ${sealStatus}`}><i/>{sealStatus === 'tracking' ? 'SEAL DETECTED' : sealStatus === 'off' ? 'CAMERA OFF' : sealStatus.toUpperCase()}</span></div>
    <div className="seal-engine-layout">
      <div className="seal-detection-card">
        <div className="detected-seal"><div className={`seal-kanji ${activeSeal ? 'seal-found' : ''}`}>{activeSeal ? HAND_SEALS.find((seal) => seal.id === activeSeal.id)?.kanji : '印'}</div><div><small>LIVE DETECTION</small><b>{activeSeal ? DISPLAY_NAMES[activeSeal.id] : sealStatus === 'loading' ? 'Loading model…' : 'Show a seal to camera'}</b><span>Confidence {activeSeal ? `${Math.round(activeSeal.score * 100)}%` : '—'}</span></div></div>
        <div className="seal-confidence"><i style={{ width: `${Math.round((activeSeal?.score ?? 0) * 100)}%` }}/></div>
        <div className="seal-model-note">MODEL THRESHOLD 70% <span>·</span> TWO MATCHING FRAMES TO CONFIRM</div>
        <div className="clone-calibration"><div><b>SHADOW CLONE · CLONE CROSS</b><span>{clone.cloneStatus === 'calibrating' ? 'Hold the crossed-finger sign steady…' : clone.calibrated ? clone.cloneMatch ? 'Clone Cross recognized' : 'Calibrated · show the sign to camera' : 'One-time setup · record your crossed-finger pose'}</span></div><button onClick={clone.startCloneCalibration} disabled={!clone.startCloneCalibration || sealStatus === 'off' || clone.cloneStatus === 'loading' || clone.cloneStatus === 'calibrating'}>{clone.cloneStatus === 'calibrating' ? 'RECORDING…' : clone.calibrated ? 'RECALIBRATE' : 'CALIBRATE'}</button>{clone.calibrated && <button className="clone-clear" onClick={clone.clearCloneCalibration}>CLEAR</button>}{clone.cloneError && <small role="alert">{clone.cloneError}</small>}</div>
        {sealError && <div className="model-error" role="alert">{sealError}</div>}
      </div>
      <div className="sequence-config-card">
        <div className="sequence-config-top"><div><small>JUTSU SEQUENCE</small><b>Choose a technique</b></div><select value={selectedJutsu} onChange={(event) => setSelectedJutsu(event.target.value)} aria-label="Select Jutsu">{JUTSU_OPTIONS.map((name) => <option key={name}>{name}</option>)}</select></div>
        <div className="sequence-edit-row"><select aria-label="Seal to add to sequence" value={sealToAdd} onChange={(event) => { setSealToAdd(event.target.value); setPracticeSeal(event.target.value) }}>{HAND_SEALS.map((seal) => <option key={seal.id} value={seal.id}>{seal.name}</option>)}</select><button onClick={() => editSequence([...sequence, sealToAdd].slice(0, 20))} disabled={sequence.length >= 20}><Plus size={12}/> ADD SEAL</button><button className="sequence-default" onClick={() => editSequence(DEFAULT_SEQUENCES[selectedJutsu] ?? [])}>RESTORE DEFAULT</button></div>
        {sequence.length ? <><div className="pretrained-steps">{sequence.map((id, index) => <div key={`${id}-${index}`} className={index < sequenceProgress ? 'step-complete' : ''}><span>{HAND_SEALS.find((seal) => seal.id === id)?.kanji}</span><small>{String(index + 1).padStart(2, '0')}</small><b>{DISPLAY_NAMES[id]}</b><button onClick={() => editSequence(sequence.filter((_, step) => step !== index))} aria-label={`Remove ${DISPLAY_NAMES[id]} step`}><Trash2 size={11}/></button></div>)}</div><div className="sequence-progress-top"><span>{message}</span><span>{Math.min(sequenceProgress, sequence.length)}/{sequence.length}</span></div><div className="sequence-track"><i style={{ width: `${Math.min(sequenceProgress / sequence.length * 100, 100)}%` }}/></div><div className="sequence-footer"><span>SHOW EACH SEAL UNTIL CONFIRMED · SAVED ON THIS DEVICE</span><button onClick={reset}><RotateCcw size={12}/> RESET PROGRESS</button></div></> : <div className="no-sequence"><Sparkles size={15}/><span>{selectedJutsu === 'Shadow Clone' ? 'Calibrate the Clone Cross above, then it will be recognized as this sequence’s single seal.' : `${selectedJutsu} has no confirmed zodiac-seal chain in the reference. Add a custom practice sequence above if you want.`} Jutsu effects are a separate stage.</span></div>}
      </div>
    </div>
    <div className={`seal-practice-card ${targetMatch ? 'practice-match' : ''}`}><div className="practice-reference-kanji">{HAND_SEALS.find((seal) => seal.id === practiceTarget)?.kanji}</div><div className="practice-reference-copy"><small>{sequence[sequenceProgress] ? `PRACTICE NEXT · ${sequenceProgress + 1} OF ${sequence.length}` : 'POSE PRACTICE'}</small><b>{DISPLAY_NAMES[practiceTarget]}</b><span>{targetMatch ? `MATCH · ${Math.round(activeSeal.score * 100)}% confidence` : activeSeal ? `Detected ${DISPLAY_NAMES[activeSeal.id]} · try ${DISPLAY_NAMES[practiceTarget]}` : 'Center both hands in the camera view and hold the pose until confirmed.'}</span></div><label className="practice-pose-select"><span>PRACTICE A SEAL</span><select value={practiceSeal} onChange={(event) => setPracticeSeal(event.target.value)}>{HAND_SEALS.map((seal) => <option key={seal.id} value={seal.id}>{seal.name}</option>)}</select></label></div>
    <div className="pretrained-seal-list"><div><b>MODEL SEALS</b><span>12 zodiac seals + Gassho · pretrained classes</span></div>{HAND_SEALS.map((seal) => <span key={seal.id} className={activeSeal?.id === seal.id ? 'seal-chip active' : 'seal-chip'}>{seal.kanji} {seal.name}</span>)}</div>
    <div className="training-footnote">LOCAL ONLY · YOLOX-Nano runs in your browser · camera video is not uploaded or stored <span>·</span> Model credit: Kazuhito00 / NARUTO-HandSignDetection</div>
  </section>
}
