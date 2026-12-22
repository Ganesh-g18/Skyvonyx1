import test from 'node:test'
import assert from 'node:assert/strict'
import { mailto } from './mailto.js'

test('user input cannot add mail headers and survives the round trip', () => {
  const url = new URL(mailto({ name: 'A & B', email: 'a@b.c', company: '', message: 'hi&bcc=x@y.z\n50%?' }))
  assert.equal(url.pathname, 'skyvonyx@gmail.com')
  assert.deepEqual([...url.searchParams.keys()], ['subject', 'body'])
  assert.equal(url.searchParams.get('subject'), 'New message from A & B')
  assert.match(url.searchParams.get('body'), /hi&bcc=x@y\.z\n50%\?$/)
})
