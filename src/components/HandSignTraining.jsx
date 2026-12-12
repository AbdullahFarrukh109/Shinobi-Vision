import { useEffect, useRef, useState } from 'react'
import { Activity, RotateCcw, Sparkles } from 'lucide-react'
import { HAND_SEALS, JUTSU_SEQUENCES } from '../recognition/handSigns.js'

const JUTSU_OPTIONS = ['Fireball', 'Shadow Clone', 'Chidori', 'Rasengan', 'Rasenshuriken']
const DISPLAY_NAMES = Object.fromEntries(HAND_SEALS.map(({ id, name }) => [id, name]))
const DEFAULT_SEQUENCES = {
  ...JUTSU_SEQUENCES,
  'Shadow Clone': ['seal-ram', 'seal-snake', 'seal-tiger'],
}
const IDS_BY_MODEL_NAME = Object.fromEntries(HAND_SEALS.filter((seal) => !seal.special).map(({ id, name }) => [name.toLowerCase(), id]))

export default function HandSignTraining({ detections = [], sealStatus = 'off', sealError = '' }) {
  const [selectedJutsu, setSelectedJutsu] = useState('Fireball')
  const [sequenceProgress, setSequenceProgress] = useState(0)
  const [message, setMessage] = useState('Start the camera, then hold a seal clearly in view.')
  const [activeSeal, setActiveSeal] = useState(null)
  const sequenceRef = useRef(0)
  const stableRef = useRef({ id: '', frames: 0 })
  const consumedRef = useRef('')
  const recentRef = useRef({ id: '', at: 0 })
  const sequenceAtRef = useRef(0)
  const sequence = DEFAULT_SEQUENCES[selectedJutsu] ?? []
  const best = detections.filter((item) => IDS_BY_MODEL_NAME[item.name?.toLowerCase()]).sort((a, b) => b.score - a.score)[0]

  useEffect(() => {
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
        setSequenceProgress(0)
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
  }, [best?.id, best?.name, best?.score, sequence, selectedJutsu])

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
    setMessage(sequence.length ? `Ready · start with ${DISPLAY_NAMES[sequence[0]]}` : 'No seal sequence required for this Jutsu.')
  }, [selectedJutsu])

  const reset = () => { sequenceRef.current = 0; sequenceAtRef.current = 0; consumedRef.current = ''; setSequenceProgress(0); setMessage(sequence.length ? `Reset · start with ${DISPLAY_NAMES[sequence[0]]}` : 'No seal sequence required for this Jutsu.') }

  return <section className="training-panel" id="training-mode">
    <div className="training-header"><div><span className="training-kicker"><Activity size={12}/> PRETRAINED NARUTO SEAL DETECTOR · YOLOX-NANO</span><h2>Perform hand seals</h2><p>Show one seal at a time inside the camera frame. The pretrained model identifies the seal directly; there are no per-sign recordings.</p></div><span className={`training-live ${sealStatus}`}><i/>{sealStatus === 'tracking' ? 'SEAL DETECTED' : sealStatus === 'off' ? 'CAMERA OFF' : sealStatus.toUpperCase()}</span></div>
    <div className="seal-engine-layout">
      <div className="seal-detection-card">
        <div className="detected-seal"><div className={`seal-kanji ${activeSeal ? 'seal-found' : ''}`}>{activeSeal ? HAND_SEALS.find((seal) => seal.id === activeSeal.id)?.kanji : '印'}</div><div><small>LIVE DETECTION</small><b>{activeSeal ? DISPLAY_NAMES[activeSeal.id] : sealStatus === 'loading' ? 'Loading model…' : 'Show a seal to camera'}</b><span>Confidence {activeSeal ? `${Math.round(activeSeal.score * 100)}%` : '—'}</span></div></div>
        <div className="seal-confidence"><i style={{ width: `${Math.round((activeSeal?.score ?? 0) * 100)}%` }}/></div>
        <div className="seal-model-note">MODEL THRESHOLD 70% <span>·</span> TWO MATCHING FRAMES TO CONFIRM</div>
        {sealError && <div className="model-error" role="alert">{sealError}</div>}
      </div>
      <div className="sequence-config-card">
        <div className="sequence-config-top"><div><small>JUTSU SEQUENCE</small><b>Choose a technique</b></div><select value={selectedJutsu} onChange={(event) => setSelectedJutsu(event.target.value)} aria-label="Select Jutsu">{JUTSU_OPTIONS.map((name) => <option key={name}>{name}</option>)}</select></div>
        {sequence.length ? <><div className="pretrained-steps">{sequence.map((id, index) => <div key={`${id}-${index}`} className={index < sequenceProgress ? 'step-complete' : ''}><span>{HAND_SEALS.find((seal) => seal.id === id)?.kanji}</span><small>{String(index + 1).padStart(2, '0')}</small><b>{DISPLAY_NAMES[id]}</b></div>)}</div><div className="sequence-progress-top"><span>{message}</span><span>{sequenceProgress}/{sequence.length}</span></div><div className="sequence-track"><i style={{ width: `${sequenceProgress / sequence.length * 100}%` }}/></div><div className="sequence-footer"><span>SHOW EACH SEAL UNTIL CONFIRMED</span><button onClick={reset}><RotateCcw size={12}/> RESET</button></div></> : <div className="no-sequence"><Sparkles size={15}/><span>No seal chain is configured for {selectedJutsu} in the pretrained reference. This screen can detect seals; Jutsu activation effects are a separate stage.</span></div>}
      </div>
    </div>
    <div className="pretrained-seal-list"><div><b>MODEL SEALS</b><span>12 zodiac seals + Gassho · pretrained classes</span></div>{HAND_SEALS.map((seal) => <span key={seal.id} className={activeSeal?.id === seal.id ? 'seal-chip active' : 'seal-chip'}>{seal.kanji} {seal.name}</span>)}</div>
    <div className="training-footnote">LOCAL ONLY · YOLOX-Nano runs in your browser · camera video is not uploaded or stored <span>·</span> Model credit: Kazuhito00 / NARUTO-HandSignDetection</div>
  </section>
}
