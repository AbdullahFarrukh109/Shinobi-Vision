import { useEffect, useRef, useState } from 'react'
import { Activity, AudioLines, Bolt, Brain, Camera, ChevronDown, CircleHelp, Crosshair, Eye, Gauge, Hand, Layers3, Menu, Moon, Settings2, Shield, Sparkles, Target, Volume2, Wifi, X, Zap } from 'lucide-react'
import { useCamera } from './vision/useCamera.js'
import { useFaceLandmarker } from './vision/useFaceLandmarker.js'
import { useNarutoSealDetector } from './vision/useNarutoSealDetector.js'
import { useCloneSealCalibration } from './vision/useCloneSealCalibration.js'
import HandSignTraining from './components/HandSignTraining.jsx'

const navItems = [
  { name: 'Dashboard', icon: Layers3 }, { name: 'Sharingan Mode', icon: Eye },
  { name: 'Jutsu Mode', icon: Zap }, { name: 'Ultimate Shinobi', icon: Sparkles },
  { name: 'Training Mode', icon: Target }, { name: 'Settings', icon: Settings2 },
]
const jutsu = [
  { name: 'Shadow Clone', kanji: '影分身の術', rank: 'A-RANK', color: 'red', icon: Layers3, desc: 'Multiply your presence. Outmaneuver every opponent.' },
  { name: 'Chidori', kanji: '千鳥', rank: 'S-RANK', color: 'blue', icon: Bolt, desc: 'Concentrate lightning chakra into a piercing strike.' },
  { name: 'Rasenshuriken', kanji: '風遁・螺旋手裏剣', rank: 'S-RANK', color: 'cyan', icon: Crosshair, desc: 'Shape wind chakra into a spinning sphere of power.' },
]

function Brand() { return <div className="brand"><div className="brand-mark"><span>忍</span></div><div><div className="brand-title">SHINOBI<span>VISION</span></div><div className="brand-sub">忍道 · THE NINJA WAY</div></div></div> }
function SectionLabel({ children, right }) { return <div className="section-label"><span>{children}</span>{right && <span className="section-right">{right}</span>}</div> }
function App() {
  const [active, setActive] = useState('Dashboard')
  const [sound, setSound] = useState(true)
  const [quality, setQuality] = useState('High')
  const [toast, setToast] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [cameraId, setCameraId] = useState('')
  const [resolution, setResolution] = useState('720p')
  const [sharinganEnabled, setSharinganEnabled] = useState(false)
  const [sharinganEye, setSharinganEye] = useState('left')
  const [sharinganEvolution, setSharinganEvolution] = useState('three')
  const videoRef = useRef(null)
  const autoPhoneSelected = useRef(false)
  const { stream, devices, cameraStatus, cameraError, refreshDevices, startCamera, stopCamera } = useCamera(videoRef)
  const { faceStatus, faceError, eyeLandmarks } = useFaceLandmarker(videoRef, Boolean(stream), { enabled: sharinganEnabled, eye: sharinganEye, evolution: sharinganEvolution })
  const { sealStatus, detections, sealError } = useNarutoSealDetector(videoRef, Boolean(stream))
  const clone = useCloneSealCalibration(videoRef, Boolean(stream))
  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2600) }
  const changeNav = (name) => {
    setActive(name)
    setMobileNav(false)
    if (name === 'Sharingan Mode') {
      setSharinganEnabled((enabled) => !enabled)
      notify(sharinganEnabled ? 'Sharingan deactivated' : 'Sharingan activated · select an eye style below')
    } else if (name !== 'Dashboard') notify(`${name} selected`)
  }
  const beginCamera = () => startCamera({ deviceId: cameraId, resolution })
  useEffect(() => {
    if (active === 'Training Mode') document.getElementById('training-mode')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [active])
  useEffect(() => {
    if (!stream || cameraId || autoPhoneSelected.current) return
    const phoneCamera = devices.find((device) => /phone link|android|mobile device|connected camera|pixel|galaxy|samsung|oneplus|xiaomi|redmi|motorola|moto|huawei|honor|oppo|vivo/i.test(device.label))
    if (!phoneCamera) return
    autoPhoneSelected.current = true
    setCameraId(phoneCamera.deviceId)
    startCamera({ deviceId: phoneCamera.deviceId, resolution })
  }, [cameraId, devices, resolution, startCamera, stream])
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top"><Brand /><button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18}/></button></div>
      <div className="nav-caption">MAIN MENU</div>
      <nav className="main-nav">{navItems.map(({ name, icon: Icon }) => <button key={name} onClick={() => changeNav(name)} className={`nav-item ${active === name ? 'selected' : ''}`}><Icon size={17} strokeWidth={1.8}/><span>{name}</span>{name === 'Ultimate Shinobi' && <span className="nav-new">NEW</span>}</button>)}</nav>
      <div className="sidebar-divider" />
      <div className="nav-caption mode-caption">YOUR MODES <button onClick={() => notify('Mode customization will be available in a future stage')}>+</button></div>
      <button className="mode-item"><span className="mode-dot dot-red"/>Sharingan awakening<span className="mode-lock">01</span></button>
      <button className="mode-item"><span className="mode-dot dot-blue"/>Lightning release<span className="mode-lock">02</span></button>
      <div className="sidebar-bottom"><div className="protocol-card"><div className="protocol-orb"><Shield size={16}/></div><div><b>PROTOCOL 07</b><span>Train like a shinobi</span></div><ChevronDown size={14}/></div><div className="profile-row"><div className="profile-avatar">A</div><div className="profile-copy"><b>Rookie Shinobi</b><span>GENIN · LEVEL 01</span></div><button className="icon-button" onClick={() => changeNav('Settings')} aria-label="Open settings"><Settings2 size={16}/></button></div></div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}
    <main className="main-content">
      <header className="topbar"><div className="topbar-left"><button className="icon-button menu-button" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">NINJA OS <span>/</span> <b>{active.toUpperCase()}</b></div></div><div className="topbar-right"><div className="system-status"><span className="status-pulse"/>SYSTEM READY</div><div className="top-divider"/><button className={`icon-button sound-button ${sound ? '' : 'muted'}`} onClick={() => setSound(!sound)} title={sound ? 'Mute sounds' : 'Enable sounds'}><Volume2 size={17}/></button><div className="date-chip"><span>木ノ葉隠れ</span><b>HIDDEN LEAF VILLAGE</b></div></div></header>
      <div className="content-wrap">
        <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/>NINJA TRAINING SIMULATOR <span className="eyebrow-ja">忍者訓練システム</span></div><h1>Welcome back, <span>Shinobi.</span></h1><p className="welcome-copy">Your next evolution begins here. Are you ready?</p></div><div className="rank-card"><div className="rank-emblem"><span>忍</span><i/></div><div><span className="rank-kicker">CURRENT RANK</span><b>GENIN <span>01</span></b><div className="rank-progress"><i/></div><small>120 <span>/ 500 XP to CHŪNIN</span></small></div><div className="rank-chevron">↗</div></div></section>
        <section className="hero-grid">
          <div className="hero-card"><div className="hero-art"><div className="hero-sun"/><div className="hero-moon"/><div className="torii torii-back"><i/><b/><em/></div><div className="torii torii-front"><i/><b/><em/></div><div className="hero-landscape"/><div className="hero-figure"><div className="figure-head"/><div className="figure-body"/><div className="figure-scarf"/></div><div className="hero-kanji">忍</div><div className="hero-art-grid"/></div><div className="hero-content"><div className="live-tag"><span/> YOUR JOURNEY CONTINUES</div><h2>AWAKEN YOUR<br/><span>SHINOBI</span> SPIRIT</h2><p>Master your chakra. Sharpen your instincts.<br/>Become the legend you were born to be.</p><button className="primary-button" onClick={beginCamera}><Camera size={16}/>{stream ? 'CAMERA CONNECTED' : 'BEGIN YOUR TRAINING'} <span>→</span></button><div className="hero-foot"><span><i/> CAMERA PROCESSING STAYS ON THIS DEVICE</span><span>01 <i/> 06</span></div></div><div className="hero-corner">火の意志<br/><span>WILL OF FIRE</span></div></div>
          <div className="camera-card"><div className="card-heading"><SectionLabel right={cameraStatus === 'live' ? 'LIVE INPUT' : 'INPUT 01'}>VISUAL LINK</SectionLabel><span className={`camera-state ${cameraStatus}`}>{cameraStatus === 'live' ? '● LIVE' : cameraStatus === 'requesting' ? '◌ WAITING' : cameraStatus === 'error' ? '● ERROR' : '○ STANDBY'}</span></div><div className={`camera-view ${stream ? 'has-video' : ''}`}><video ref={videoRef} className="camera-video" autoPlay playsInline muted aria-label="Local webcam preview"/>{detections.map((item, index) => <div key={`${item.id}-${index}`} className="seal-detection-box" style={{ left: `${(1 - item.x - item.w) * 100}%`, top: `${item.y * 100}%`, width: `${item.w * 100}%`, height: `${item.h * 100}%` }}><span>{item.name} · {Math.round(item.score * 100)}%</span></div>)}<div className="scan-grid"/><div className="scan-corner c-tl"/><div className="scan-corner c-tr"/><div className="scan-corner c-bl"/><div className="scan-corner c-br"/>{!stream && <div className="camera-center"><div className="camera-icon-ring"><Camera size={22}/><span/></div><b>{cameraStatus === 'requesting' ? 'REQUESTING ACCESS' : cameraStatus === 'error' ? 'CAMERA UNAVAILABLE' : 'CAMERA OFF'}</b><span>{cameraStatus === 'error' ? 'SEE MESSAGE BELOW' : 'PREVIEW STAYS ON THIS DEVICE'}</span></div>}<div className="cam-coordinate">{cameraStatus === 'live' ? 'LIVE PREVIEW' : 'CAMERA'} <span>·</span> {resolution.toUpperCase()}</div><div className={`cam-rec ${cameraStatus}`}><i/> {cameraStatus === 'live' ? 'REC' : 'STANDBY'}</div><div className="camera-scanline"/></div>{cameraError && <div className="camera-error" role="alert">{cameraError}</div>}<div className="camera-controls"><label className="camera-select"><span>CAMERA</span><select value={cameraId} onChange={(event) => { const next = event.target.value; setCameraId(next); if (stream) startCamera({ deviceId: next, resolution }) }} aria-label="Camera device"><option value="">Default camera</option>{devices.map((device, index) => <option key={device.deviceId || index} value={device.deviceId}>{device.label || `Camera ${index + 1}`}</option>)}</select></label><label className="camera-select resolution-select"><span>SIZE</span><select value={resolution} onChange={(event) => { const next = event.target.value; setResolution(next); if (stream) startCamera({ deviceId: cameraId, resolution: next }) }} aria-label="Camera resolution"><option value="480p">480p</option><option value="720p">720p</option><option value="1080p">1080p</option></select></label><button className={`camera-button ${stream ? 'camera-stop' : ''}`} onClick={stream || cameraStatus === 'requesting' ? stopCamera : beginCamera} disabled={cameraStatus === 'requesting'}><span className="camera-button-icon"><Camera size={15}/></span>{cameraStatus === 'requesting' ? 'CONNECTING…' : stream ? 'STOP CAMERA' : cameraStatus === 'error' ? 'TRY AGAIN' : 'START CAMERA'}<span className="button-arrow">{stream ? '■' : '→'}</span></button></div><div className="camera-foot"><span><span className="mini-lock">⌑</span> LOCAL PROCESSING · NO UPLOAD</span><div className="camera-foot-actions"><a href="https://support.microsoft.com/en-us/windows/apps/phonelink/use-your-mobile-device-s-camera" target="_blank" rel="noreferrer" className="phone-setup">PHONE LINK SETUP ↗</a><button onClick={refreshDevices} className="refresh-devices">REFRESH</button></div></div></div>
        </section>
        <div className={`tracking-summary ${faceStatus}`} aria-live="polite"><span className="tracking-indicator"/><b>FACE TRACKING</b><span>{faceStatus === 'off' ? 'OFF · START CAMERA TO ENABLE' : faceStatus.startsWith('searching') ? 'SEARCHING FOR FACE' : faceStatus === 'tracking' ? 'FACE LOCKED' : faceStatus === 'loading' ? 'LOADING MODEL' : faceStatus === 'error' ? 'UNAVAILABLE' : 'INITIALIZING'}</span><i/><b>EYE LANDMARKS</b><span>{eyeLandmarks ? `${eyeLandmarks.length} TRACKED` : 'WAITING'}</span>{faceError && <small title={faceError}>{faceError}</small>}</div>
        <div className={`tracking-summary hand-summary ${sealStatus}`} aria-live="polite"><span className="tracking-indicator"/><b>NARUTO SEAL MODEL</b><span>{sealStatus === 'off' ? 'OFF · START CAMERA TO ENABLE' : sealStatus === 'loading' ? 'LOADING YOLOX-NANO' : sealStatus === 'error' ? 'UNAVAILABLE' : detections.length ? `${detections.length} SEAL${detections.length === 1 ? '' : 'S'} DETECTED` : 'SEARCHING FOR SEALS'}</span>{sealError && <small title={sealError}>{sealError}</small>}</div>
        <section className="sharingan-panel"><div className="sharingan-heading"><div><b>SHARINGAN OVERLAY</b><span>Follows the selected eye while face tracking is active.</span></div><button className={`sharingan-toggle ${sharinganEnabled ? 'enabled' : ''}`} onClick={() => setSharinganEnabled(!sharinganEnabled)} aria-pressed={sharinganEnabled}>{sharinganEnabled ? 'ACTIVE' : 'ACTIVATE'}</button></div><div className="sharingan-controls"><label><span>EVOLUTION</span><select value={sharinganEvolution} onChange={(event) => setSharinganEvolution(event.target.value)}><option value="one">One-Tomoe</option><option value="two">Two-Tomoe</option><option value="three">Three-Tomoe</option><option value="mangekyou">Mangekyō</option></select></label><div className="eye-choice"><span>TRACK EYE</span><div><button className={sharinganEye === 'left' ? 'chosen' : ''} onClick={() => setSharinganEye('left')}>LEFT</button><button className={sharinganEye === 'right' ? 'chosen' : ''} onClick={() => setSharinganEye('right')}>RIGHT</button><button className={sharinganEye === 'both' ? 'chosen' : ''} onClick={() => setSharinganEye('both')}>BOTH</button></div></div><span className="sharingan-note">{sharinganEnabled && !eyeLandmarks ? 'Waiting for eye tracking…' : sharinganEnabled ? 'Overlay follows pupil movement' : 'Overlay is off'}</span></div></section>
        <HandSignTraining detections={clone.cloneMatch ? [...detections, { id: -1, name: 'Clone Cross', score: clone.cloneConfidence, frameId: Date.now() }] : detections} sealStatus={sealStatus} sealError={sealError} clone={clone}/>
        <section className="jutsu-section"><SectionLabel right={<button className="text-link" onClick={() => changeNav('Jutsu Mode')}>VIEW ALL JUTSU <span>↗</span></button>}>SELECT YOUR PATH <span className="label-muted">/ 忍術</span></SectionLabel><div className="jutsu-grid">{jutsu.map(({ name, kanji, rank, color, icon: Icon, desc }, i) => <button key={name} className={`jutsu-card ${color}`} onClick={() => notify(`${name} sequence is configured in the Training Mode panel`)}><div className="jutsu-top"><div className="jutsu-icon"><Icon size={18} strokeWidth={1.7}/></div><span className="jutsu-rank">{rank}</span></div><div className="jutsu-kanji">{kanji}</div><div className="jutsu-name">{name}<span> →</span></div><p>{desc}</p><div className="jutsu-footer"><span><i/> {name === 'Shadow Clone' ? 'CLONE SEAL UNSUPPORTED' : name === 'Chidori' ? '3-SEAL SEQUENCE' : 'NO CANONICAL CHAIN'}</span><span>0{i + 1}</span></div></button>)}</div></section>
        <section className="bottom-grid"><div className="progress-card"><SectionLabel right={<span className="progress-day">DAY 01 / 30</span>}>YOUR PROGRESS <span className="label-muted">/ 道のり</span></SectionLabel><div className="progress-main"><div className="progress-ring"><svg viewBox="0 0 86 86"><circle cx="43" cy="43" r="37"/><circle className="ring-value" cx="43" cy="43" r="37"/></svg><div><b>24<span>%</span></b><small>COMPLETE</small></div></div><div className="progress-info"><b>The path of a shinobi<br/>starts with one step.</b><p>Complete your first training session to begin your journey.</p><button onClick={() => changeNav('Training Mode')}>VIEW TRAINING PLAN <span>→</span></button></div><div className="streak-box"><span>🔥</span><b>0</b><small>DAY STREAK</small></div></div><div className="progress-bottom"><span><i/> DAILY CHALLENGE</span><b>Perform your first hand sign <span>+50 XP</span></b><span className="challenge-progress">0 / 1</span></div></div>
          <div className="system-card"><SectionLabel right={<span className="live-indicator"><i/> LIVE</span>}>SYSTEM STATUS <span className="label-muted">/ 状態</span></SectionLabel><div className="system-rows"><div><span><Camera size={15}/> CAMERA</span><b className={stream ? 'ready' : cameraStatus === 'error' ? 'offline' : 'inactive'}>{stream ? '● CONNECTED' : cameraStatus === 'error' ? 'ERROR' : 'OFFLINE'}</b></div><div><span><Brain size={15}/> FACE TRACKING</span><b className={faceStatus === "tracking" ? "ready" : faceStatus === "error" ? "offline" : "inactive"}>{faceStatus === "tracking" ? "LOCKED" : faceStatus === "off" ? "OFFLINE" : faceStatus.toUpperCase()}</b></div><div><span><Hand size={15}/> SEAL MODEL</span><b className={sealStatus === "tracking" ? "ready" : sealStatus === "error" ? "offline" : "inactive"}>{sealStatus === "tracking" ? `${detections.length} DETECTED` : sealStatus === "off" ? "OFFLINE" : sealStatus.toUpperCase()}</b></div><div><span><Gauge size={15}/> ENGINE STATUS</span><b className="ready"><i/> READY</b></div></div><div className="system-footer"><span><Activity size={13}/> CAMERA</span><span>{stream ? 'LOCAL PREVIEW' : 'AWAITING INPUT'} <i/></span></div></div></section>
        <footer className="page-footer"><Brand/><span>© 2025 SHINOBI VISION <i/> BUILT FOR THE NEXT GENERATION OF SHINOBI</span><button onClick={() => notify('Help center will be available with the full release')}><CircleHelp size={14}/> HELP CENTER</button></footer>
      </div>
    </main>
    <div className="toast" role="status" aria-live="polite" data-visible={Boolean(toast)}><Wifi size={15}/>{toast}</div>
    <div className="quality-control"><Moon size={14}/><span>RENDER QUALITY</span><select value={quality} onChange={(e) => setQuality(e.target.value)} aria-label="Render quality"><option>High</option><option>Balanced</option><option>Performance</option></select><AudioLines size={14}/></div>
  </div>
}

export default App
