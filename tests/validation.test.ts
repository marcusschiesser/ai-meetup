import test from 'node:test';
import assert from 'node:assert/strict';
import { topicInput } from '../lib/validation';
import { linkify } from '../lib/linkify';
import { readToken, signToken, equalSecrets } from '../lib/tokens';
process.env.SESSION_SECRET = 'test-only-secret-with-at-least-32-characters';

test('topics require nonblank name and description, enforce limits, preserve newlines', () => {
  for (const input of [
    { firstName: ' ', description: 'hello' },
    { firstName: 'Sam', description: ' ' },
    { firstName: 'x'.repeat(81), description: 'hello' },
    { firstName: 'Sam', description: 'x'.repeat(5001) },
  ])
    assert.equal(topicInput.safeParse(input).success, false);
  assert.deepEqual(
    topicInput.parse({ firstName: ' Sam ', description: ' one\ntwo ' }),
    { firstName: 'Sam', description: 'one\ntwo' },
  );
});
test('signed identities cannot be forged, repurposed, or reused after expiry', () => {
  const token = signToken('browser', 'browser-id', 10000);
  assert.equal(readToken(token, 'browser', 9999), 'browser-id');
  assert.equal(readToken(token, 'organizer', 9999), null);
  assert.equal(readToken(token, 'browser', 10000), null);
  assert.equal(readToken(token + 'x', 'browser', 9999), null);
  assert.equal(readToken('malformed', 'browser'), null);
  assert.equal(equalSecrets('code', 'code'), true);
  assert.equal(equalSecrets('code', 'other'), false);
});
test('topic links become http(s) parts without trailing punctuation', () => {
  assert.deepEqual(linkify('Genie 4\n\nhttps://blog.google/genie-4/.'), [
    { text: 'Genie 4\n\n' },
    {
      text: 'https://blog.google/genie-4/',
      href: 'https://blog.google/genie-4/',
    },
    { text: '.' },
  ]);
  assert.deepEqual(linkify('(see www.example.com/a_(b))'), [
    { text: '(see ' },
    { text: 'www.example.com/a_(b)', href: 'https://www.example.com/a_(b)' },
    { text: ')' },
  ]);
  assert.deepEqual(linkify('javascript:alert(1) and plain text'), [
    { text: 'javascript:alert(1) and plain text' },
  ]);
  assert.deepEqual(linkify(''), []);
});
test('topic links preserve trailing underscores before punctuation', () => {
  const url = 'https://example.com/watch?v=abc_';
  assert.deepEqual(linkify(url + '.'), [
    { text: url, href: url },
    { text: '.' },
  ]);
});
