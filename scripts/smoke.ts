import { config } from 'dotenv';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
config({ path: '.env.local', quiet: true });

async function main() {
  const origin = process.env.SMOKE_ORIGIN || 'http://localhost:3100';
  if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
    throw new Error('Smoke tests are restricted to a local test server.');
  await fetch(`${origin}/`);
  const manifest = JSON.parse(
    await readFile('.next/dev/server/server-reference-manifest.json', 'utf8'),
  );
  const ids = Object.fromEntries(
    Object.entries(manifest.node).map(([id, entry]) => [
      (entry as { exportedName: string }).exportedName,
      id,
    ]),
  );
  const jar = new Map<string, string>();
  function capture(response: Response) {
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0];
      const split = pair.indexOf('=');
      jar.set(pair.slice(0, split), pair.slice(split + 1));
    }
  }
  function cookie() {
    return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  async function board() {
    const response = await fetch(`${origin}/api/board`, {
      headers: { Cookie: cookie() },
    });
    capture(response);
    assert.equal(response.status, 200);
    return response.json();
  }
  async function action(name: string, ...args: unknown[]) {
    assert.ok(ids[name], `Missing ${name} action`);
    const response = await fetch(`${origin}/`, {
      method: 'POST',
      headers: {
        Origin: origin,
        Cookie: cookie(),
        'Next-Action': ids[name],
        'Content-Type': 'text/plain;charset=UTF-8',
      },
      body: JSON.stringify(args),
    });
    capture(response);
    const body = await response.text();
    const match = body.match(/^\w+:(\{"ok":.*\})$/m);
    assert.ok(match, `No action result from ${name} (HTTP ${response.status})`);
    return JSON.parse(match[1]);
  }
  const label = `Smoke ${Date.now()}`;
  const cleanup: string[] = [];
  try {
    const home = await fetch(`${origin}/`);
    assert.equal(home.status, 200);
    for (const old of ['/demos', '/topics']) {
      const response = await fetch(`${origin}${old}`, { redirect: 'manual' });
      assert.equal(response.status, 307);
      assert.equal(
        new URL(response.headers.get('location')!, origin).pathname,
        '/',
      );
    }
    assert.equal((await fetch(`${origin}/api/cron/reset-votes`)).status, 401);
    await board();
    assert.equal(
      (await action('addTopic', { firstName: ' ', description: label })).ok,
      false,
    );
    assert.equal(
      (
        await action('addTopic', {
          firstName: 'Smoke',
          description: label + '\nhttps://example.com/smoke',
        })
      ).ok,
      true,
    );
    let data = await board();
    assert.equal('demos' in data, false);
    const topic = data.topics.find((t: { description: string }) =>
      t.description.startsWith(label),
    );
    assert.ok(topic);
    cleanup.push(topic.id);
    assert.equal((await action('deleteTopic', topic.id)).ok, false);
    const repeated = await Promise.all(
      Array.from({ length: 8 }, () => action('setVote', topic.id, true)),
    );
    assert.ok(repeated.every((r) => r.ok));
    data = await board();
    let voted = data.topics.find((t: { id: string }) => t.id === topic.id);
    assert.equal(voted.voteCount, 1);
    assert.equal(voted.voted, true);
    assert.equal((await action('setVote', topic.id, false)).ok, true);
    data = await board();
    voted = data.topics.find((t: { id: string }) => t.id === topic.id);
    assert.equal(voted.voteCount, 0);
    const edited = {
      firstName: 'Edited topic',
      description: label + ' updated topic',
    };
    assert.equal((await action('editTopic', topic.id, edited)).ok, false);
    assert.equal((await action('setVote', topic.id, true)).ok, true);
    assert.equal((await action('organizerLogin', 'wrong-admin')).ok, false);
    const login = await fetch(`${origin}/`, {
      method: 'POST',
      headers: {
        Origin: origin,
        Cookie: cookie(),
        'Next-Action': ids.organizerLogin,
        'Content-Type': 'text/plain;charset=UTF-8',
      },
      body: JSON.stringify([process.env.ADMIN_CODE]),
    });
    const organizerCookie = login.headers
      .getSetCookie()
      .find((c) => c.startsWith('meetup_organizer='));
    assert.ok(organizerCookie, 'Organizer login set no cookie');
    capture(login);
    const maxAge = Number(organizerCookie.match(/Max-Age=(\d+)/i)?.[1]);
    assert.ok(maxAge >= 60 * 60 * 24 * 365, 'Organizer session is too short');
    assert.equal((await board()).organizer, true);
    const invalid = await action('editTopic', topic.id, {
      ...edited,
      firstName: ' ',
    });
    assert.equal(invalid.ok, false);
    assert.ok(invalid.fields?.firstName);
    assert.equal(
      (
        await action('editTopic', topic.id, {
          ...edited,
          description: 'x'.repeat(5001),
        })
      ).ok,
      false,
    );
    assert.equal((await action('editTopic', 'bad-id', edited)).ok, false);
    assert.equal(
      (await action('editTopic', topic.id, { ...edited, voteCount: 999 })).ok,
      true,
    );
    data = await board();
    const updated = data.topics.find((t: { id: string }) => t.id === topic.id);
    assert.equal(updated.firstName, edited.firstName);
    assert.equal(updated.description, edited.description);
    assert.equal(updated.voteCount, 1);
    assert.equal(updated.voted, true);
    assert.equal(updated.createdAt, topic.createdAt);
    assert.equal((await action('organizerLogout')).ok, true);
    assert.equal((await action('editTopic', topic.id, edited)).ok, false);
    assert.equal(
      (await action('organizerLogin', process.env.ADMIN_CODE)).ok,
      true,
    );
    assert.equal((await action('deleteTopic', topic.id)).ok, true);
    assert.equal((await action('editTopic', topic.id, edited)).ok, false);
    cleanup.length = 0;
    assert.equal((await action('organizerLogout')).ok, true);
    assert.equal((await board()).organizer, false);
    console.log(
      'HTTP smoke passed: single page and redirects, topic validation, concurrent votes, undo, one-year organizer session, login/logout, editing, preserved votes, authorized and unauthorized deletion.',
    );
  } finally {
    if (cleanup.length) {
      await action('organizerLogin', process.env.ADMIN_CODE);
      for (const id of cleanup) await action('deleteTopic', id);
    }
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
