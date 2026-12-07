import {PALETTE} from './nicks.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const KINDS = new Set(['chat', 'roll', 'spooky', 'jingle', 'rattle'])

export function cleanNick(raw) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24)
}

export function cleanText(raw) {
  const text = String(raw ?? '')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim()
  if (!text) return ''
  return text.slice(0, 500)
}

export function normalizeRoom(raw) {
  const slug = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
  return slug || 'lobby'
}

export function parseCommand(raw) {
  const text = cleanText(raw)
  if (!text) return null
  if (!text.startsWith('/')) return {type: 'chat', text}

  const parts = text.split(/\s+/)
  const command = parts[0].toLowerCase()
  const rest = parts.slice(1)

  if (command === '/help' && rest.length === 0) return {type: 'help'}
  if (command === '/spooky' && rest.length === 0) return {type: 'spooky'}
  if (command === '/jingle' && rest.length === 0) return {type: 'jingle'}
  if (command === '/rattle' && rest.length === 0) return {type: 'rattle'}

  if (command === '/roll' && rest.length <= 1) {
    let sides = 20
    if (rest.length === 1) {
      const match = /^d?(\d+)$/i.exec(rest[0])
      if (!match) return {type: 'error', text: 'try /roll, /roll 20, or /roll d6'}
      sides = Number(match[1])
    }
    if (!Number.isInteger(sides) || sides < 2 || sides > 1000) {
      return {type: 'error', text: 'dice need between 2 and 1000 sides'}
    }
    const result = 1 + Math.floor(Math.random() * sides)
    return {type: 'roll', sides, result}
  }

  return {type: 'error', text: 'unknown spell. try /help'}
}

export function sanitizeIncoming(data) {
  if (!data || typeof data !== 'object') return null
  if (!KINDS.has(data.kind)) return null
  if (typeof data.id !== 'string' || !UUID.test(data.id)) return null

  const nick = cleanNick(data.nick) || 'unnamed bones'
  const color = PALETTE.includes(data.color) ? data.color : PALETTE[0]
  let sent = Number(data.sent)
  if (!Number.isFinite(sent)) sent = Date.now()
  sent = Math.min(Math.max(sent, 0), Date.now() + 86_400_000)

  if (data.kind === 'chat') {
    const text = cleanText(data.text)
    if (!text) return null
    return {id: data.id, kind: 'chat', nick, color, sent, text}
  }

  if (data.kind === 'roll') {
    const {sides, result} = data
    if (!Number.isInteger(sides) || sides < 2 || sides > 1000) return null
    if (!Number.isInteger(result) || result < 1 || result > sides) return null
    return {id: data.id, kind: 'roll', nick, color, sent, sides, result}
  }

  return {id: data.id, kind: data.kind, nick, color, sent}
}

export function validProfile(next) {
  if (next == null) return true
  return typeof next.nick === 'string'
    && next.nick.length > 0
    && next.nick.length <= 24
    && PALETTE.includes(next.color)
}

export function validTyping(next) {
  if (next == null) return true
  return typeof next.on === 'boolean'
}
