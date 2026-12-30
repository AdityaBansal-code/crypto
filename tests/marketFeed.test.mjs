import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarketFeed, MARKET_POLL_MS } from '../src/Config/marketFeed.js';

const coin = (price) => [{ id: 'bitcoin', current_price: price }];
const rateLimit = (retryAfter) => ({
  response: { status: 429, headers: retryAfter == null ? {} : { 'retry-after': String(retryAfter) } },
});
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
function fixture() {
  let time = 1000;
  let counter = 0;
  const timers = new Map();
  const requests = [];
  let snapshot;
  const feed = createMarketFeed({
    request: currency => new Promise((resolve, reject) => requests.push({currency, resolve, reject, time})),
    onState: state => { snapshot = state; },
    now: () => time,
    schedule: (fn, ms) => { timers.set(++counter, { fn, due: time + ms }); return counter; },
    cancel: id => timers.delete(id),
  });
  const view = (next = {}) => feed.setView(next);
  const start = () => view({active: true, currency: 'INR'});
  const tick = async ms => {
    const end = time + ms;
    for (;;) {
      const next = [...timers.entries()].filter(([, timer]) => timer.due <= end).sort((a,b) => a[1].due - b[1].due)[0];
      if (!next) break;
      const [id, timer] = next;
      timers.delete(id); time = timer.due; timer.fn(); await flush();
    }
    time = end;
    await flush();
  };
  return { requests, view, start, tick, state: () => snapshot, timerCount: () => timers.size };
}

test('one in-flight market request and one timer, including repeated mount events', async () => {
  const f=fixture(); f.start(); f.start(); f.view({hidden:false}); assert.equal(f.requests.length,1);
  f.requests[0].resolve(coin(100)); await flush();
  assert.equal(f.state().marketStatus,'ready'); assert.equal(f.timerCount(),1);
  await f.tick(MARKET_POLL_MS-1); assert.equal(f.requests.length,1);
  await f.tick(1); assert.equal(f.requests.length,2); assert.equal(f.timerCount(),0);
});

test('same-currency cache survives navigation and no duplicate initial request', async () => {
  const f=fixture(); f.start(); f.requests[0].resolve(coin(100)); await flush();
  f.view({active:false}); await f.tick(5000); f.start();
  assert.equal(f.requests.length,1); assert.equal(f.state().coins[0].current_price,100);
  f.view({active:false}); assert.equal(f.timerCount(),0);
  await f.tick(120000); assert.equal(f.requests.length,1);
});

test('hidden tab pauses and returns with a single due request', async () => {
  const f=fixture(); f.start(); f.requests[0].resolve(coin(100)); await flush();
  f.view({hidden:true}); assert.equal(f.state().marketStatus,'paused');
  await f.tick(180000); assert.equal(f.requests.length,1);
  f.view({hidden:false}); f.view({hidden:false}); assert.equal(f.requests.length,2);
});

test('offline pauses and reconnection resumes only once', async () => {
  const f=fixture(); f.start(); f.requests[0].resolve(coin(100)); await flush();
  f.view({online:false}); assert.equal(f.state().marketStatus,'offline');
  assert.equal(f.state().coins[0].current_price,100);
  await f.tick(180000); assert.equal(f.requests.length,1);
  f.view({online:true}); f.view({online:true}); assert.equal(f.requests.length,2);
});

test('slow old-quote response never paints data beneath new quote', async () => {
  const f=fixture(); f.start(); f.view({currency:'USD'});
  f.requests[0].resolve(coin(100)); await flush();
  assert.deepEqual(f.state().coins,[]); assert.equal(f.requests.length,1);
  await f.tick(9999); assert.equal(f.requests.length,1);
  await f.tick(1); assert.equal(f.requests[1].currency,'USD');
  f.requests[1].resolve(coin(2)); await flush();
  assert.equal(f.state().coins[0].current_price,2);
  f.view({currency:'INR'});
  assert.equal(f.state().coins[0].current_price,100); assert.equal(f.requests.length,2);
});

test('rate limit honors Retry-After across quote changes', async () => {
  const f=fixture(); f.start(); f.requests[0].reject(rateLimit(180)); await flush();
  assert.equal(f.state().marketStatus,'limited'); f.view({currency:'USD'});
  await f.tick(179999); assert.equal(f.requests.length,1);
  await f.tick(1); assert.equal(f.requests.length,2); assert.equal(f.requests[1].currency,'USD');
});

test('429 fallback increases on consecutive responses rather than bursting', async () => {
  const f=fixture(); f.start(); f.requests[0].reject(rateLimit()); await flush();
  await f.tick(119999); assert.equal(f.requests.length,1); await f.tick(1);
  f.requests[1].reject(rateLimit()); await flush();
  await f.tick(239999); assert.equal(f.requests.length,2); await f.tick(1);
  assert.equal(f.requests.length,3);
});

test('refresh failure retains last real snapshot and recovery records actual change', async () => {
  const f=fixture(); f.start(); f.requests[0].resolve(coin(100)); await flush();
  const time=f.state().marketUpdatedAt;
  await f.tick(MARKET_POLL_MS); f.requests[1].reject(new Error('fixture')); await flush();
  assert.equal(f.state().marketStatus,'error'); assert.equal(f.state().marketUpdatedAt,time);
  assert.equal(f.state().coins[0].current_price,100); assert.deepEqual(f.state().marketChanges,{});
  await f.tick(MARKET_POLL_MS); f.requests[2].resolve(coin(102)); await flush();
  assert.equal(f.state().marketStatus,'ready'); assert.deepEqual(f.state().marketChanges,{bitcoin:'up'});
});

test('unchanged prices never create a fabricated price movement', async () => {
  const f=fixture(); f.start(); f.requests[0].resolve(coin(100)); await flush();
  assert.deepEqual(f.state().marketChanges,{});
  await f.tick(MARKET_POLL_MS); f.requests[1].resolve(coin(100)); await flush();
  assert.deepEqual(f.state().marketChanges,{});
  await f.tick(MARKET_POLL_MS); f.requests[2].resolve(coin(99)); await flush();
  assert.deepEqual(f.state().marketChanges,{bitcoin:'down'});
});

test('malformed/empty snapshots do not replace previously valid market data', async () => {
  const f=fixture();f.start();f.requests[0].resolve(coin(100));await flush();
  await f.tick(MARKET_POLL_MS);f.requests[1].resolve([]);await flush();
  assert.equal(f.state().marketStatus,'error');assert.equal(f.state().coins[0].current_price,100);
});

test('initial hidden/offline view issues no market requests', () => {
  const f=fixture(); f.view({active:true, hidden:true, online:true}); assert.equal(f.requests.length,0);
  f.view({hidden:false,online:false}); assert.equal(f.requests.length,0);
  f.view({online:true}); assert.equal(f.requests.length,1);
});
