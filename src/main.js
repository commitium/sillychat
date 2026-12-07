import {getRelaySockets, joinRoom} from 'trystero'
import {jingle, rattleBones, resumeAudio, spookyRain, startSnow} from './effects.js'
import {renderTokens, tokenize} from './markdown.js'
import {colorFor, PALETTE, pickNick} from './nicks.js'
import {cleanNick, normalizeRoom, parseCommand, sanitizeIncoming, validProfile, validTyping} from './validate.js'

const APP_ID = 'commitium.github.io/sillychat'
const HISTORY_LIMIT = 80

const shell = document.querySelector('#shell')
const log = document.querySelector('#log')
const statusEl = document.querySelector('#status')
const roomForm = document.querySelector('#room-form')
const roomInput = document.querySelector('#room-input')
const nickInput = document.querySelector('#nick')
const messageInput = document.querySelector('#message')
const composer = document.querySelector('#composer')
const sendButton = document.querySelector('#send')
const rattleButton = document.querySelector('#rattle')
const rerollButton = document.querySelector('#reroll-nick')
const shareInput = document.querySelector('#share')
const copyButton = document.querySelector('#copy')
const buryButton = document.querySelector('#bury')
const roster = document.querySelector('#roster')
const rosterList = document.querySelector('#users')
const rosterToggle = document.querySelector('#roster-toggle')
const rosterClose = document.querySelector('#roster-close')
const typingEl = document.querySelector('#typing')
const fxLayer = document.querySelector('#fx')

let session = null
let generation = 0
let historyCache = []
let typingOn = false
let typingTimer = 0
let lastTypingSend = 0
const seen = new Set()
const typingFlags = new Map()
const knownUsers = new Set()
const nickCache = new Map()
let lastError = ''

function storageGet(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Private mode and full disks still get a working tab.
  }
}

function storageRemove(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore.
  }
}

function currentNick() {
  return cleanNick(nickInput.value) || 'unnamed bones'
}

function setComposerEnabled(on) {
  messageInput.disabled = !on
  sendButton.disabled = !on
  rattleButton.disabled = !on
}

function formatTime(ms) {
  try {
    return new Date(ms).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})
  } catch {
    return ''
  }
}

function remember(id) {
  if (!id) return
  seen.add(id)
  if (seen.size > 400) seen.delete(seen.values().next().value)
}

function asset(path) {
  return import.meta.env.BASE_URL + path
}

function emptyState() {
  const wrap = document.createElement('div')
  wrap.className = 'empty'
  const img = document.createElement('img')
  img.src = asset('mascot.webp')
  img.alt = ''
  img.width = 220
  img.height = 220
  const text = document.createElement('p')
  text.textContent = 'The crypt is quiet. Say hello, or try /help.'
  wrap.append(img, text)
  return wrap
}

function historyKey() {
  return session ? `sillychat:log:${session.name}` : ''
}

function loadHistory(name) {
  try {
    const raw = JSON.parse(storageGet(`sillychat:log:${name}`) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.slice(-HISTORY_LIMIT).map(item => {
      const clean = sanitizeIncoming(item)
      if (!clean) return null
      clean.mine = item.mine === true
      return clean
    }).filter(Boolean)
  } catch {
    return []
  }
}

function saveHistory(payload, mine) {
  if (!session) return
  historyCache.push({...payload, mine: !!mine})
  if (historyCache.length > HISTORY_LIMIT) {
    historyCache.splice(0, historyCache.length - HISTORY_LIMIT)
  }
  storageSet(historyKey(), JSON.stringify(historyCache))
}

function resetLog(name) {
  seen.clear()
  log.replaceChildren()
  historyCache = loadHistory(name)
  if (!historyCache.length) {
    log.append(emptyState())
    return
  }
  const note = document.createElement('p')
  note.className = 'notice'
  note.textContent = 'earlier on this browser only — other skeletons never kept these'
  log.append(note)
  for (const item of historyCache) {
    addLine(item, {quiet: true, store: false, mine: item.mine})
  }
  log.scrollTop = log.scrollHeight
}

function addNotice(text) {
  const note = document.createElement('p')
  note.className = 'notice'
  note.textContent = text
  const empty = log.querySelector('.empty')
  if (empty) empty.remove()
  const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 100
  log.append(note)
  if (stick) log.scrollTop = log.scrollHeight
}

function addLine(payload, {mine = false, quiet = false, store = true} = {}) {
  if (payload.id && seen.has(payload.id)) return
  remember(payload.id)
  const empty = log.querySelector('.empty')
  if (empty) empty.remove()

  const article = document.createElement('article')
  article.className = `msg${mine ? ' mine' : ''}`
  article.dataset.kind = payload.kind
  if (payload.id) article.dataset.id = payload.id

  const head = document.createElement('header')
  const name = document.createElement('span')
  name.className = 'name'
  name.textContent = payload.nick
  name.style.color = payload.color
  const time = document.createElement('time')
  const when = new Date(payload.sent)
  if (!Number.isNaN(when.getTime())) time.dateTime = when.toISOString()
  time.textContent = formatTime(payload.sent)
  head.append(name, time)

  const body = document.createElement('div')
  body.className = 'body'
  if (payload.kind === 'chat') {
    renderTokens(body, tokenize(payload.text))
  } else if (payload.kind === 'roll') {
    body.append(document.createTextNode('rolls '))
    const number = document.createElement('strong')
    number.className = 'roll'
    number.textContent = String(payload.result)
    body.append(number, document.createTextNode(` on a d${payload.sides}`))
  } else if (payload.kind === 'spooky') {
    body.textContent = 'summons a rain of bones'
  } else if (payload.kind === 'jingle') {
    body.textContent = 'jingles the bells'
  } else if (payload.kind === 'rattle') {
    body.textContent = 'rattles every bone in the room'
  }

  article.append(head, body)
  const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 100
  log.append(article)
  if (stick) log.scrollTop = log.scrollHeight

  if (!quiet) {
    if (payload.kind === 'spooky') spookyRain(fxLayer)
    if (payload.kind === 'jingle') jingle(fxLayer)
    if (payload.kind === 'rattle') rattleBones(shell)
  }
  if (store) saveHistory(payload, mine)
}

function peerCount() {
  if (!session) return 0
  return Object.keys(session.room.getPeers()).length
}

function renderStatus() {
  const peers = peerCount()
  statusEl.dataset.peers = String(peers)
  if (!session) {
    statusEl.textContent = 'stepping into the crypt…'
    return
  }
  if (session.relayDown) {
    statusEl.textContent = 'every public relay is asleep, so new skeletons cannot find this room yet'
    return
  }
  let text = peers === 0
    ? 'alone in the crypt — only people in this room right now can hear you'
    : peers === 1
      ? '1 other skeleton can hear you'
      : `${peers} other skeletons can hear you`
  if (session.connectNote && peers === 0) text += `. ${session.connectNote}`
  statusEl.textContent = text
}

function renderTyping() {
  if (!session) {
    typingEl.textContent = ''
    return
  }
  const names = []
  const now = Date.now()
  for (const [userId, at] of typingFlags) {
    if (userId === session.selfId) continue
    if (now - at > 3000) continue
    names.push(nickCache.get(userId) || 'someone')
  }
  typingEl.textContent = names.length
    ? `${names.join(', ')} ${names.length > 1 ? 'are' : 'is'} clacking…`
    : ''
}

function renderRoster() {
  rosterList.replaceChildren()
  if (!session) {
    rosterToggle.textContent = 'skeletons (0)'
    return
  }
  const all = session.profile.getAll() || {}
  const ids = Object.keys(all).sort((a, b) => {
    if (a === session.selfId) return -1
    if (b === session.selfId) return 1
    return (nickCache.get(a) || '').localeCompare(nickCache.get(b) || '')
  })
  for (const id of ids) {
    const profile = all[id]
    if (!profile) continue
    const nick = cleanNick(profile.nick) || 'unnamed bones'
    const color = PALETTE.includes(profile.color) ? profile.color : PALETTE[0]
    nickCache.set(id, nick)
    const item = document.createElement('li')
    const dot = document.createElement('span')
    dot.className = 'dot'
    dot.style.background = color
    const name = document.createElement('span')
    name.className = 'who'
    name.textContent = nick
    name.style.color = color
    item.append(dot, name)
    if (id === session.selfId) {
      const you = document.createElement('span')
      you.className = 'you'
      you.textContent = 'you'
      item.append(you)
    } else if (typingFlags.has(id) && Date.now() - typingFlags.get(id) < 3000) {
      const clack = document.createElement('span')
      clack.className = 'clack'
      clack.textContent = 'clacking'
      item.append(clack)
    }
    rosterList.append(item)
  }
  const count = ids.length
  rosterToggle.textContent = `skeletons (${count})`
}

function showHelp() {
  addLine({
    id: crypto.randomUUID(),
    kind: 'chat',
    nick: 'the crypt',
    color: '#ffd24a',
    sent: Date.now(),
    text: '**spells** — `/spooky` rains bones, `/jingle` plays bells, `/roll` or `/roll d6` rolls dice, `/rattle` shakes the room. messages can use **bold**, *italic*, `code`, and links. :skull:',
  }, {store: false, quiet: true})
}

async function publish(partial) {
  if (!session?.selfId) return
  const payload = sanitizeIncoming({
    id: crypto.randomUUID(),
    sent: Date.now(),
    nick: currentNick(),
    color: session.color,
    ...partial,
  })
  if (!payload) return
  stopTyping()
  addLine(payload, {mine: true})
  try {
    await session.talk.send(payload)
  } catch (error) {
    console.warn('send failed', error)
    session.connectNote = 'that one stayed on this screen. the other side did not get it'
    renderStatus()
  }
}

function applyNick(raw) {
  const nick = cleanNick(raw)
  if (!nick) {
    nickInput.value = pickNick()
  } else {
    nickInput.value = nick
  }
  storageSet('sillychat:nick', nickInput.value)
  if (session?.selfId) {
    session.profile.set({nick: nickInput.value, color: session.color}).catch(error => {
      console.warn('nick update failed', error)
    })
    nickCache.set(session.selfId, nickInput.value)
    renderRoster()
  }
}

function stopTyping() {
  clearTimeout(typingTimer)
  if (!typingOn) return
  typingOn = false
  session?.typing.set({on: false}).catch(() => {})
}

function pokeTyping() {
  if (!session?.selfId || !messageInput.value) {
    stopTyping()
    return
  }
  const now = Date.now()
  if (!typingOn || now - lastTypingSend > 800) {
    typingOn = true
    lastTypingSend = now
    session.typing.set({on: true}).catch(() => {})
  }
  clearTimeout(typingTimer)
  typingTimer = setTimeout(stopTyping, 1600)
}

function syncHash(name, replace) {
  const next = `#${name}`
  if (location.hash === next) return
  if (replace) history.replaceState(null, '', next)
  else history.pushState(null, '', next)
}

function setShareLink() {
  shareInput.value = location.href
}

async function enterRoom(roomName, {updateHash = true, replaceHash = false} = {}) {
  const name = normalizeRoom(roomName)
  if (updateHash) syncHash(name, replaceHash)
  setShareLink()
  if (session?.name === name && session.selfId && !session.closing) {
    roomInput.value = name
    return
  }

  stopTyping()
  const gen = ++generation
  const previous = session
  session = null
  typingFlags.clear()
  knownUsers.clear()
  nickCache.clear()
  setComposerEnabled(false)
  if (previous) {
    previous.closing = true
    try {
      await previous.room.leave()
    } catch (error) {
      console.warn('leave failed', error)
    }
  }
  if (gen !== generation) return

  let room
  try {
    room = joinRoom({
      appId: APP_ID,
      identity: 'none',
      relayConfig: {redundancy: 6, warnOnRelayFailure: false},
    }, name)
  } catch (error) {
    console.error(error)
    lastError = String(error?.message || error)
    statusEl.textContent = 'could not open the crypt'
    return
  }
  if (gen !== generation) {
    room.leave().catch(() => {})
    return
  }

  const profile = room.makeUserState('profile', null, {validate: validProfile})
  const typing = room.makeUserState('typing', null, {validate: validTyping})
  const talk = room.makeAction('talk')
  const next = {
    name,
    room,
    profile,
    typing,
    talk,
    selfId: '',
    color: PALETTE[0],
    relayDown: false,
    connectNote: '',
    closing: false,
  }
  session = next
  roomInput.value = name
  document.title = `sillychat · ${name}`
  resetLog(name)
  statusEl.textContent = 'sniffing public relays for other skeletons…'
  statusEl.dataset.peers = '0'

  let announce = false
  profile.onChange((value, ctx) => {
    if (session !== next) return
    if (value?.nick && ctx?.userId) nickCache.set(ctx.userId, cleanNick(value.nick) || 'unnamed bones')
    renderRoster()
    if (!ctx?.userId || ctx.self || ctx.removed || !value) {
      if (ctx?.removed && ctx.userId) knownUsers.delete(ctx.userId)
      return
    }
    if (knownUsers.has(ctx.userId)) return
    knownUsers.add(ctx.userId)
    if (announce) addNotice(`${nickCache.get(ctx.userId) || 'a skeleton'} wandered in`)
  }, {replay: true})
  queueMicrotask(() => {
    announce = true
  })

  typing.onChange((value, ctx) => {
    if (session !== next || !ctx?.userId || ctx.self) return
    if (ctx.removed || !value?.on) typingFlags.delete(ctx.userId)
    else typingFlags.set(ctx.userId, Date.now())
    renderTyping()
    renderRoster()
  })

  room.onUserLeave(({userId}) => {
    if (session !== next) return
    const nick = nickCache.get(userId) || 'a skeleton'
    typingFlags.delete(userId)
    knownUsers.delete(userId)
    addNotice(`${nick} crumbled into dust`)
    renderRoster()
    renderStatus()
  })

  room.onPeerJoin(() => {
    if (session !== next) return
    next.connectNote = ''
    renderStatus()
  })
  room.onPeerLeave(() => {
    if (session !== next) return
    renderStatus()
  })

  talk.onMessage((data, ctx) => {
    if (session !== next) return
    const payload = sanitizeIncoming(data)
    if (!payload) return
    if (ctx?.userId && ctx.userId === next.selfId) return
    addLine(payload)
  })

  room.onError(error => {
    if (session !== next) return
    lastError = error?.code || 'room-error'
    console.warn('room error', error)
    if (error.code === 'relay-failed') next.relayDown = true
    if (error.code === 'peer-connect-failed' || error.code === 'handshake-failed') {
      next.connectNote = 'someone knocked, but a strict network blocked the hallway (there is no TURN server)'
    }
    renderStatus()
  })

  try {
    await room.ready
    if (session !== next || gen !== generation) return
    const self = await room.getSelf()
    next.selfId = self.userId
    next.color = colorFor(self.userId)
    nickInput.style.color = next.color
    await profile.set({nick: currentNick(), color: next.color})
    nickCache.set(self.userId, currentNick())
    knownUsers.add(self.userId)
    setComposerEnabled(true)
    renderRoster()
    renderStatus()
    messageInput.focus()
  } catch (error) {
    if (session !== next) return
    console.error(error)
    lastError = String(error?.message || error)
    statusEl.textContent = 'the crypt door stuck'
  }
}

function onComposerSubmit(event) {
  event.preventDefault()
  const raw = messageInput.value
  messageInput.value = ''
  const command = parseCommand(raw)
  if (!command) return
  if (command.type === 'help') {
    showHelp()
    return
  }
  if (command.type === 'error') {
    addNotice(command.text)
    return
  }
  if (command.type === 'chat') {
    publish({kind: 'chat', text: command.text})
    return
  }
  if (command.type === 'roll') {
    publish({kind: 'roll', sides: command.sides, result: command.result})
    return
  }
  publish({kind: command.type})
}

function closeRoster() {
  roster.classList.remove('open')
  rosterToggle.setAttribute('aria-expanded', 'false')
}

function wireUi() {
  const saved = cleanNick(storageGet('sillychat:nick') || '')
  nickInput.value = saved || pickNick()
  storageSet('sillychat:nick', nickInput.value)

  roomForm.addEventListener('submit', event => {
    event.preventDefault()
    enterRoom(roomInput.value)
  })
  nickInput.addEventListener('change', () => applyNick(nickInput.value))
  rerollButton.addEventListener('click', () => applyNick(pickNick()))
  composer.addEventListener('submit', onComposerSubmit)
  messageInput.addEventListener('input', pokeTyping)
  rattleButton.addEventListener('click', () => publish({kind: 'rattle'}))
  document.querySelectorAll('.emo').forEach(button => {
    button.addEventListener('click', () => {
      messageInput.value += button.dataset.emoji || ''
      messageInput.focus()
      pokeTyping()
    })
  })
  copyButton.addEventListener('click', async () => {
    shareInput.focus()
    shareInput.select()
    try {
      await navigator.clipboard.writeText(shareInput.value)
      copyButton.textContent = 'passed!'
    } catch {
      copyButton.textContent = 'select the link'
    }
    setTimeout(() => {
      copyButton.textContent = 'pass the skull'
    }, 1400)
  })
  buryButton.addEventListener('click', () => {
    if (!session) return
    historyCache = []
    storageRemove(historyKey())
    resetLog(session.name)
    addNotice('this browser buried its bones. nobody else had a copy anyway.')
  })
  rosterToggle.addEventListener('click', () => {
    const open = roster.classList.toggle('open')
    rosterToggle.setAttribute('aria-expanded', open ? 'true' : 'false')
  })
  rosterClose.addEventListener('click', closeRoster)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeRoster()
  })
  document.addEventListener('click', event => {
    if (!roster.classList.contains('open')) return
    if (roster.contains(event.target) || rosterToggle.contains(event.target)) return
    closeRoster()
  })
  document.addEventListener('pointerdown', () => resumeAudio())
  window.addEventListener('hashchange', () => {
    let name = ''
    try {
      name = decodeURIComponent(location.hash.replace(/^#/, ''))
    } catch {
      name = location.hash.replace(/^#/, '')
    }
    enterRoom(name, {updateHash: false})
  })
  window.addEventListener('pagehide', () => {
    session?.room.leave().catch(() => {})
  })
  setInterval(() => {
    let changed = false
    const now = Date.now()
    for (const [id, at] of typingFlags) {
      if (now - at > 3000) {
        typingFlags.delete(id)
        changed = true
      }
    }
    if (changed) {
      renderTyping()
      renderRoster()
    }
  }, 1000)
}

window.__sillychat = {
  get peers() {
    return peerCount()
  },
  get selfId() {
    return session?.selfId || ''
  },
  get nick() {
    return currentNick()
  },
  get room() {
    return session?.name || ''
  },
  get ready() {
    return Boolean(session?.selfId)
  },
  get relayDown() {
    return Boolean(session?.relayDown)
  },
  get status() {
    return statusEl.textContent || ''
  },
  get lastError() {
    return lastError
  },
  get sockets() {
    try {
      return Object.keys(getRelaySockets())
    } catch {
      return []
    }
  },
}

wireUi()
startSnow(fxLayer)
enterRoom(location.hash.replace(/^#/, ''), {replaceHash: true})
