// User text becomes DOM nodes from this token list only.
// Nothing here parses HTML, so a message cannot become an element.

const EMOJI = {
  skull: '💀',
  bones: '🦴',
  candy: '🍬',
  santa: '🎅',
  tree: '🎄',
  snow: '❄️',
  bell: '🔔',
  star: '⭐',
  gift: '🎁',
  fire: '🔥',
  ghost: '👻',
}

const SHORTCODE = /^:([a-z]{2,12}):/

export function safeUrl(raw) {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed || /[\s<>"']/.test(trimmed)) return null
  let url
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password) return null
  return url.href
}

function pushText(tokens, value) {
  if (!value) return
  const last = tokens[tokens.length - 1]
  if (last && last.t === 'text') last.v += value
  else tokens.push({t: 'text', v: value})
}

function isSpecial(src, index) {
  const ch = src[index]
  if (ch === '\\' || ch === '`' || ch === '*' || ch === '[' || ch === '\n' || ch === '\r') return true
  if (ch === ':' && SHORTCODE.test(src.slice(index))) return true
  if (src.startsWith('https://', index) || src.startsWith('http://', index)) return true
  return false
}

// Returns how many characters were consumed, or 0 to fall through.
function tryToken(src, index, tokens) {
  const ch = src[index]

  if (ch === '\\' && index + 1 < src.length) {
    pushText(tokens, src[index + 1])
    return 2
  }

  if (ch === '\n') {
    tokens.push({t: 'br'})
    return 1
  }

  if (ch === '\r') return 1

  if (ch === '`') {
    const end = src.indexOf('`', index + 1)
    if (end !== -1) {
      tokens.push({t: 'code', v: src.slice(index + 1, end)})
      return end + 1 - index
    }
  }

  if (src.startsWith('**', index)) {
    const end = src.indexOf('**', index + 2)
    if (end !== -1) {
      const inner = src.slice(index + 2, end)
      if (inner && !inner.includes('\n')) {
        tokens.push({t: 'strong', v: inner})
        return end + 2 - index
      }
    }
  }

  if (ch === '*') {
    const end = src.indexOf('*', index + 1)
    if (end !== -1) {
      const inner = src.slice(index + 1, end)
      if (inner && !inner.includes('\n') && !inner.startsWith('*') && !inner.endsWith('*')) {
        tokens.push({t: 'em', v: inner})
        return end + 1 - index
      }
    }
  }

  if (ch === '[') {
    const close = src.indexOf(']', index + 1)
    if (close !== -1 && src[close + 1] === '(') {
      const end = src.indexOf(')', close + 2)
      if (end !== -1 && !src.slice(index, end).includes('\n')) {
        const label = src.slice(index + 1, close)
        const href = safeUrl(src.slice(close + 2, end))
        if (label && href) {
          tokens.push({t: 'a', v: label, href})
          return end + 1 - index
        }
      }
    }
  }

  if (ch === ':') {
    const match = SHORTCODE.exec(src.slice(index))
    if (match && EMOJI[match[1]]) {
      pushText(tokens, EMOJI[match[1]])
      return match[0].length
    }
  }

  if (src.startsWith('https://', index) || src.startsWith('http://', index)) {
    let end = index
    while (end < src.length && !/[\s<>]/.test(src[end])) end++
    let raw = src.slice(index, end).replace(/[.,!?;:]+$/, '')
    const href = safeUrl(raw)
    if (href) {
      tokens.push({t: 'a', v: raw, href})
      return raw.length
    }
  }

  return 0
}

export function tokenize(input) {
  const src = String(input ?? '')
  const tokens = []
  let index = 0
  while (index < src.length) {
    const eaten = tryToken(src, index, tokens)
    if (eaten > 0) {
      index += eaten
      continue
    }
    if (!isSpecial(src, index)) {
      let end = index + 1
      while (end < src.length && !isSpecial(src, end)) end++
      pushText(tokens, src.slice(index, end))
      index = end
      continue
    }
    pushText(tokens, src[index])
    index++
  }
  return tokens
}

export function renderTokens(parent, tokens) {
  parent.replaceChildren()
  for (const token of tokens) {
    if (token.t === 'text') {
      parent.append(document.createTextNode(token.v))
    } else if (token.t === 'br') {
      parent.append(document.createElement('br'))
    } else if (token.t === 'strong' || token.t === 'em' || token.t === 'code') {
      const el = document.createElement(token.t)
      el.textContent = token.v
      parent.append(el)
    } else if (token.t === 'a') {
      const link = document.createElement('a')
      link.textContent = token.v
      link.href = token.href
      link.rel = 'noreferrer noopener'
      link.target = '_blank'
      parent.append(link)
    }
  }
}
