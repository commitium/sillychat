import assert from 'node:assert/strict'
import {test} from 'node:test'
import {safeUrl, tokenize} from '../src/markdown.js'

function textOf(tokens) {
  return tokens.map(token => (token.t === 'br' ? '\n' : token.v || '')).join('')
}

test('bold, italic, and code stay plain text inside the marks', () => {
  assert.deepEqual(tokenize('**hi**'), [{t: 'strong', v: 'hi'}])
  assert.deepEqual(tokenize('*hi*'), [{t: 'em', v: 'hi'}])
  assert.deepEqual(tokenize('`*<b>*`'), [{t: 'code', v: '*<b>*'}])
  assert.deepEqual(tokenize('say **bones** now'), [
    {t: 'text', v: 'say '},
    {t: 'strong', v: 'bones'},
    {t: 'text', v: ' now'},
  ])
})

test('markup characters never become elements', () => {
  const xss = '<img src=x onerror=alert(1)>'
  const tokens = tokenize(xss)
  assert.ok(tokens.every(token => token.t === 'text' || token.t === 'br'))
  assert.equal(textOf(tokens), xss)
  assert.equal(textOf(tokenize('<script>alert(1)</script>')), '<script>alert(1)</script>')
})

test('only http(s) links are links', () => {
  const good = tokenize('see [bones](https://example.com/hi)')
  assert.ok(good.some(token => token.t === 'a' && token.href === 'https://example.com/hi' && token.v === 'bones'))

  const bad = tokenize('[x](javascript:alert(1))')
  assert.equal(bad.some(token => token.t === 'a'), false)
  assert.match(textOf(bad), /javascript:alert/)

  assert.equal(safeUrl('javascript:alert(1)'), null)
  assert.equal(safeUrl('data:text/html,hi'), null)
  assert.equal(safeUrl('https://user:pass@example.com'), null)
  assert.equal(safeUrl('https://example.com/a'), 'https://example.com/a')
})

test('shortcodes, newlines, and autolinks', () => {
  assert.deepEqual(tokenize('boo :skull:'), [
    {t: 'text', v: 'boo 💀'},
  ])
  assert.deepEqual(tokenize('a\nb'), [
    {t: 'text', v: 'a'},
    {t: 'br'},
    {t: 'text', v: 'b'},
  ])
  const auto = tokenize('go https://example.com/x.')
  assert.deepEqual(auto[1], {t: 'a', v: 'https://example.com/x', href: 'https://example.com/x'})
})
