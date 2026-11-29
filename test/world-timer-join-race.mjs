import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { WebSocket } from 'ws';

// Joins that await an account lookup used to each start a world interval,
// leaving the room simulating at 2x or 3x speed. Needs a real Postgres.
const databaseUrl = process.env.TEST_DATABASE_URL;
test('concurrent signed-in joins keep one 30 Hz world clock', { skip: !databaseUrl && 'set TEST_DATABASE_URL' }, async () => {
  const port = randomInt(45000, 55000), base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, DATABASE_URL: databaseUrl, HOST: '127.0.0.1', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const headers = { Origin: base, Cookie: 'gta_session=' + 'a'.repeat(64) };
  const join = () => new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/world`, { headers }), ticks = [];
    ws.on('message', data => { const m = JSON.parse(data); if (m.type === 'snapshot') ticks.push([performance.now(), m.simTick]); });
    ws.on('open', () => resolve({ ws, ticks }));
    ws.on('error', reject);
  });
  const rate = ticks => { const a = ticks.at(-1), b = ticks.find(t => t[0] > a[0] - 2000); return (a[1] - b[1]) / ((a[0] - b[0]) / 1000); };
  try {
    for (let i = 0; i < 100; i++) { try { await fetch(base + '/api/account'); break; } catch { await delay(100); } }
    const crowd = await Promise.all([join(), join(), join()]);
    await delay(1000);
    for (const { ws } of crowd) ws.close();
    await delay(500);
    const solo = await join();
    await delay(3000);
    solo.ws.close();
    assert.ok(Math.abs(rate(solo.ticks) - 30) < 5, `world ran at ${rate(solo.ticks).toFixed(1)} ticks/s`);
  } finally { server.kill(); }
});
