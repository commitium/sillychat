import assert from 'node:assert/strict'
import {test} from 'node:test'
import {NICKS, PALETTE, colorFor} from '../src/nicks.js'
import {cleanNick, normalizeRoom, parseCommand, sanitizeIncoming} from '../src/validate.js'

const ID = '123e4567-e89b-12d3-a456-426614174000'

test('room names become short slugs and fall back to lobby', () => {
  assert.equal(normalizeRoom(''), 'lobby')
  assert.equal(normalizeRoom('  Bone Yard! '), 'bone-yard')
  assert.equal(normalizeRoom('<script>alert(1)</script>'), 'scriptalert1script')
  assert.equal(normalizeRoom('---'), 'lobby')
  assert.equal(normalizeRoom('a--b'), 'a-b')
  assert.equal(normalizeRoom('Lobby'), 'lobby')
  assert.equal(normalizeRoom('x'.repeat(80)).length, 32)
})

test('nicknames drop control characters and stay short', () => {
  assert.equal(cleanNick('  Bone\nJovi  '), 'Bone Jovi')
  assert.equal(cleanNick('hi\u200b\u202e'), 'hi')
  assert.equal(cleanNick('a'.repeat(40)).length, 24)
  assert.equal(cleanNick('<b>skull</b>'), '<b>skull</b>')
})

test('commands and dice stay in range', () => {
  assert.equal(parseCommand('   '), null)
  assert.equal(parseCommand('  hello bones  ').type, 'chat')
  assert.equal(parseCommand('/spooky').type, 'spooky')
  assert.equal(parseCommand('/Jingle').type, 'jingle')
  assert.equal(parseCommand('/spooky please').type, 'error')
  assert.equal(parseCommand('/nope').type, 'error')
  assert.equal(parseCommand('/roll 1').type, 'error')
  assert.equal(parseCommand('/roll 1001').type, 'error')
  const roll = parseCommand('/roll d6')
  assert.equal(roll.type, 'roll')
  assert.equal(roll.sides, 6)
  assert.ok(roll.result >= 1 && roll.result <= 6)
  const d20 = parseCommand('/roll')
  assert.equal(d20.sides, 20)
  assert.ok(d20.result >= 1 && d20.result <= 20)
})

test('incoming payloads are shaped and hostile fields are dropped', () => {
  const xss = sanitizeIncoming({
    id: ID,
    kind: 'chat',
    text: '<img src=x onerror=alert(1)>',
    nick: 'Left<script>',
    color: 'red; background:url(javascript:alert(1))',
    sent: 10,
    mine: true,
    html: '<script>alert(1)</script>',
  })
  assert.equal(xss.text, '<img src=x onerror=alert(1)>')
  assert.equal(xss.color, PALETTE[0])
  assert.equal(xss.mine, undefined)
  assert.equal(xss.html, undefined)
  assert.equal(sanitizeIncoming({id: 'nope', kind: 'chat', text: 'hi'}), null)
  assert.equal(sanitizeIncoming({id: ID, kind: 'html', text: 'hi'}), null)
  assert.equal(sanitizeIncoming({id: ID, kind: 'roll', sides: 20, result: 0, nick: 'A', color: PALETTE[1]}), null)
  const roll = sanitizeIncoming({id: ID, kind: 'roll', sides: 20, result: 17, nick: 'A', color: PALETTE[2]})
  assert.equal(roll.result, 17)
  assert.equal(roll.color, PALETTE[2])
})

test('nickname list is usable', () => {
  assert.equal(new Set(NICKS).size, NICKS.length)
  for (const nick of NICKS) {
    assert.equal(cleanNick(nick), nick)
    assert.ok(nick.length <= 24)
  }
  assert.ok(PALETTE.includes(colorFor('skeleton')))
  assert.equal(colorFor('skeleton'), colorFor('skeleton'))
})
