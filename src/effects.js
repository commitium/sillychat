let audioCtx
let shakeTimer

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function resumeAudio() {
  try {
    if (!audioCtx) audioCtx = new AudioContext()
    if (audioCtx.state === 'suspended') audioCtx.resume()
  } catch {
    // Autoplay rules or a missing AudioContext. The visual still runs.
  }
}

function context() {
  resumeAudio()
  return audioCtx
}

function spawn(layer, glyph, className, duration) {
  if (!layer || layer.childElementCount > 56) return
  const node = document.createElement('span')
  node.className = className
  node.textContent = glyph
  node.style.left = `${Math.random() * 100}%`
  node.style.fontSize = `${14 + Math.random() * 22}px`
  node.style.animationDuration = `${duration}ms`
  node.style.opacity = String(0.55 + Math.random() * 0.45)
  layer.append(node)
  setTimeout(() => node.remove(), duration + 80)
}

export function startSnow(layer) {
  if (reducedMotion()) return
  const flurry = () => {
    const count = 10 + Math.floor(Math.random() * 8)
    for (let i = 0; i < count; i++) {
      spawn(layer, '❄', 'flake', 5200 + Math.random() * 4200)
    }
    setTimeout(flurry, 14000 + Math.random() * 12000)
  }
  setTimeout(flurry, 900)
}

export function spookyRain(layer) {
  if (reducedMotion()) return
  const glyphs = ['💀', '🦴', '👻']
  for (let i = 0; i < 22; i++) {
    setTimeout(() => {
      spawn(layer, glyphs[i % glyphs.length], 'spook', 2000 + Math.random() * 1600)
    }, i * 45)
  }
}

function tone(ac, freq, start, duration) {
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'triangle'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.07, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain)
  gain.connect(ac.destination)
  osc.start(start)
  osc.stop(start + duration + 0.03)
}

export function jingle(layer) {
  try {
    const ac = context()
    if (ac) {
      const start = ac.currentTime + 0.02
      const notes = [659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659]
      const gaps = [0.16, 0.16, 0.32, 0.16, 0.16, 0.32, 0.16, 0.16, 0.16, 0.16, 0.42]
      let at = start
      notes.forEach((freq, i) => {
        tone(ac, freq, at, Math.min(0.28, gaps[i]))
        at += gaps[i]
      })
    }
  } catch {
    // Sound is optional.
  }
  if (reducedMotion()) return
  for (let i = 0; i < 12; i++) {
    setTimeout(() => spawn(layer, i % 2 ? '🔔' : '✨', 'note', 1700 + Math.random() * 900), i * 50)
  }
}

function rattleSound() {
  try {
    const ac = context()
    if (!ac) return
    const now = ac.currentTime + 0.01
    for (let i = 0; i < 4; i++) {
      const length = Math.floor(ac.sampleRate * 0.045)
      const buffer = ac.createBuffer(1, length, ac.sampleRate)
      const data = buffer.getChannelData(0)
      for (let s = 0; s < length; s++) data[s] = (Math.random() * 2 - 1) * (1 - s / length)
      const source = ac.createBufferSource()
      source.buffer = buffer
      const filter = ac.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 700 + i * 180
      const gain = ac.createGain()
      gain.gain.value = 0.18
      source.connect(filter)
      filter.connect(gain)
      gain.connect(ac.destination)
      source.start(now + i * 0.07)
    }
  } catch {
    // Sound is optional.
  }
}

export function rattleBones(shell) {
  document.documentElement.dataset.shook = String(Number(document.documentElement.dataset.shook || '0') + 1)
  rattleSound()
  if (!shell || reducedMotion()) return
  shell.classList.remove('is-shaking')
  void shell.offsetWidth
  shell.classList.add('is-shaking')
  clearTimeout(shakeTimer)
  shakeTimer = setTimeout(() => shell.classList.remove('is-shaking'), 600)
}
