'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { withBuildLock } = require('../frontend/gulpfile.js/build-lock');

const modulePath = path.resolve(__dirname, '../frontend/gulpfile.js/build-lock');
const worker = `
const { withBuildLock } = require(process.argv[1]);
const task = withBuildLock(done => {
  process.send({ state: 'entered' });
  process.once('message', command => done(command === 'fail' ? new Error('Build failed') : undefined));
}, {
  directory: process.argv[2], retryMs: 10,
  onWait: () => process.send({ state: 'waiting' })
});
task().then(() => {
  process.send({ state: 'done' }); process.disconnect();
}, error => {
  process.send({ state: 'failed', error: error.message });
  process.exitCode = 1; process.disconnect();
});
`;

function directory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'posnic-build-lock-'));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(dir)), path.resolve(os.tmpdir()));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

function start(t, dir) {
  const child = spawn(process.execPath, ['-e', worker, modulePath, dir], {
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true,
  });
  const seen = new Map(), waiting = new Map();
  child.on('message', message => {
    seen.set(message.state, message);
    const resolve = waiting.get(message.state);
    if (resolve) { waiting.delete(message.state); resolve(message); }
  });
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', resolve);
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
  });
  return {
    child, seen, exited,
    next: state => seen.has(state) ? Promise.resolve(seen.get(state)) : new Promise(resolve => waiting.set(state, resolve)),
  };
}

test('separate frontend build processes wait until the current build finishes', { timeout: 10000 }, async t => {
  const dir = directory(t);
  const first = start(t, dir);
  await first.next('entered');
  const second = start(t, dir);
  await second.next('waiting');
  assert.equal(second.seen.has('entered'), false);
  first.child.send('finish');
  await first.next('done');
  await second.next('entered');
  second.child.send('finish');
  assert.equal(await first.exited, 0);
  assert.equal(await second.exited, 0);
  assert.equal(fs.existsSync(path.join(dir, '.frontend-build.lock')), false);
});

test('a failed build releases the lock for the next build', { timeout: 10000 }, async t => {
  const dir = directory(t);
  const first = start(t, dir);
  await first.next('entered');
  const second = start(t, dir);
  await second.next('waiting');
  first.child.send('fail');
  assert.equal((await first.next('failed')).error, 'Build failed');
  assert.equal(await first.exited, 1);
  await second.next('entered');
  second.child.send('finish');
  assert.equal(await second.exited, 0);
});

test('a killed build leaves a recoverable lock, including several waiting processes', { timeout: 10000 }, async t => {
  const dir = directory(t);
  const first = start(t, dir);
  await first.next('entered');
  first.child.kill('SIGKILL');
  await first.exited;
  const contenders = Array.from({ length: 4 }, () => start(t, dir));
  const entered = new Set();
  for (let i = 0; i < contenders.length; i++) {
    const current = await Promise.race(contenders.filter(c => !entered.has(c)).map(async c => { await c.next('entered'); return c; }));
    entered.add(current);
    assert.equal(contenders.filter(c => c.seen.has('entered') && !entered.has(c)).length, 0);
    current.child.send('finish');
    assert.equal(await current.exited, 0);
  }
  assert.equal(fs.existsSync(path.join(dir, '.frontend-build.lock')), false);
});

test('watch rebuilds in one process serialize, and synchronous errors release ownership', async t => {
  const dir = directory(t);
  const events = [];
  const options = { directory: dir, retryMs: 5, onWait: () => {} };
  const one = withBuildLock(done => {
    events.push('first started');
    setTimeout(() => { events.push('first finished'); done(); }, 30);
  }, options);
  const two = withBuildLock(done => { events.push('second started'); done(); }, options);
  await Promise.all([one(), two()]);
  assert.deepEqual(events, ['first started', 'first finished', 'second started']);
  await assert.rejects(withBuildLock(() => { throw new Error('Broken build'); }, options)(), /Broken build/);
  assert.equal(fs.existsSync(path.join(dir, '.frontend-build.lock')), false);
});
