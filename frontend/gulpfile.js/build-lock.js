'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

// All gulp entry points share one output tree, including separate npm processes.
// Keep the lock outside public/, where copying and fingerprinting cannot move it.
function withBuildLock(task, options = {}) {
  const file = path.join(options.directory || path.resolve(__dirname, '..'), '.frontend-build.lock');
  const retryMs = options.retryMs || 200;
  const timeoutMs = options.timeoutMs || 10 * 60 * 1000;
  const onWait = options.onWait || (() => console.log('[web] Another frontend build is running; waiting for it to finish...'));

  return async function lockedBuild() {
    const owner = `${process.pid}-${randomUUID()}`;
    const marker = path.join(file, owner);
    const removeEmptyLock = () => {
      try { fs.rmdirSync(file); } catch (error) {
        if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error;
      }
    };
    const release = () => {
      try { fs.unlinkSync(marker); } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      removeEmptyLock();
    };
    const started = Date.now();
    let announced = false;
    for (;;) {
      try {
        fs.mkdirSync(file);
        try {
          fs.writeFileSync(marker, '', { flag: 'wx' });
          // A second process can reclaim an empty directory before its owner
          // writes the marker. Only the sole marked owner may enter the build.
          const owners = fs.readdirSync(file);
          if (owners.length === 1 && owners[0] === owner) break;
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
        release();
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }

      // A terminated build must not leave every later build waiting forever.
      try {
        for (const entry of fs.readdirSync(file)) {
          const match = /^(\d+)-[a-f0-9-]+$/.exec(entry);
          if (!match || Number(match[1]) <= 0) throw new Error('Invalid frontend build lock: ' + file);
          try {
            process.kill(Number(match[1]), 0);
          } catch (error) {
            if (error.code !== 'ESRCH') throw error;
            // Reap only this dead owner's unique marker. Another process's
            // replacement lock can never be deleted using a stale listing.
            try { fs.unlinkSync(path.join(file, entry)); } catch (unlinkError) {
              if (unlinkError.code !== 'ENOENT') throw unlinkError;
            }
          }
        }
        removeEmptyLock();
      } catch (error) {
        if (error.code === 'ENOENT') continue;
        if (error.code !== 'EPERM') throw error;
      }
      if (Date.now() - started >= timeoutMs) throw new Error('Timed out waiting for the frontend build lock: ' + file);
      if (!announced) { onWait(); announced = true; }
      await new Promise(resolve => setTimeout(resolve, retryMs));
    }

    process.once('exit', release);
    try {
      await new Promise((resolve, reject) => task(error => error ? reject(error) : resolve()));
    } finally {
      process.removeListener('exit', release);
      release();
    }
  };
}

module.exports = { withBuildLock };
