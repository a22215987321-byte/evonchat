#!/usr/bin/env node
'use strict';

// Self-contained local rules verification. No Firebase CLI, credentials,
// production project discovery, package installation, or deployed rules changes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const PROJECT = 'demo-evonchat-calendar';
const HOST = '127.0.0.1';
const PORT = 8186;
const ENDPOINT = `${HOST}:${PORT}`;
const TOOLS = path.join(ROOT, '.tmp', 'worker-rules-tools');
const RULES = path.join(ROOT, 'firebase', 'worker-rollout', 'firestore.before.rules');
const JAVA = path.join(ROOT, '.tmp', 'worker-rules-runtime', 'java', 'jdk-21.0.12.1+1-jre', 'bin', 'java.exe');
const JAR = path.join(ROOT, '.tmp', 'worker-rules-runtime', 'emulators', 'cloud-firestore-emulator-v1.22.0.jar');
const passed = [];
let blockedConnections = 0;
let stage = 'local setup';
let emulator, environment;
const ruleHash = value => createHash('sha256').update(value).digest('hex');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function check(label, run) {
  stage = label; await bounded(run(), 15000, label); passed.push(label); console.log(`PASS ${label}`);
}
async function bounded(action, duration, label) {
  let timer;
  try { return await Promise.race([action, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Timed out: ${label}; blocked nonlocal connections: ${blockedConnections}`)), duration); })]); }
  finally { clearTimeout(timer); }
}
async function requireUnusedPort() {
  await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', () => reject(new Error('Port 8186 is already in use; no existing service was changed.')));
    server.listen(PORT, HOST, () => server.close(resolve));
  });
}
function blockNonLocalConnections() {
  const original = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function guardedConnect(...args) {
    const first = Array.isArray(args[0]) ? args[0][0] : args[0];
    const options = first && typeof first === 'object' ? first : { port: first, host: typeof args[1] === 'string' ? args[1] : 'localhost' };
    if (options.host !== HOST || Number(options.port) !== PORT) { blockedConnections++; throw new Error('Blocked connection outside the dedicated calendar emulator.'); }
    return original.apply(this, args);
  };
  return () => { net.Socket.prototype.connect = original; };
}
async function startEmulator() {
  await requireUnusedPort();
  const childEnv = {};
  for (const name of ['SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'PATH', 'PATHEXT']) if (process.env[name]) childEnv[name] = process.env[name];
  emulator = spawn(JAVA, ['-jar', JAR, '--host', HOST, '--port', String(PORT), '--project_id', PROJECT,
    '--single_project_mode', 'true', '--single_project_mode_error', 'true', '--websocket_port', '0', '--rules', RULES],
  { cwd: ROOT, env: childEnv, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '', failure;
  const capture = data => { output = (output + data.toString()).slice(-16000); };
  emulator.stdout.on('data', capture); emulator.stderr.on('data', capture);
  emulator.once('error', error => { failure = error; });
  for (let attempt = 0; attempt < 120; attempt++) {
    if (failure || emulator.exitCode !== null) throw new Error('Local emulator startup failed; no other emulator was restarted.');
    if (/Dev App Server is now running|API endpoint:/.test(output)) return;
    await sleep(250);
  }
  throw new Error('Local emulator startup timed out.');
}
async function stopEmulator() {
  if (!emulator || emulator.exitCode !== null || emulator.signalCode !== null) return;
  const exited = new Promise(resolve => emulator.once('exit', resolve));
  emulator.kill();
  await Promise.race([exited, sleep(5000)]);
  if (emulator.exitCode === null && emulator.signalCode === null) throw new Error('Calendar emulator did not stop; inspect only this script-owned process.');
}

async function main() {
  assert.equal(process.argv.length, 2, 'This script accepts no project, endpoint or credential arguments.');
  assert.equal(PROJECT, 'demo-evonchat-calendar');
  for (const file of [RULES, JAVA, JAR]) assert(fs.statSync(file).isFile(), 'Required local emulator assets are missing.');
  const rules = fs.readFileSync(RULES, 'utf8');
  const originalHash = ruleHash(rules);
  const toolRequire = createRequire(path.join(TOOLS, 'package.json'));
  for (const name of ['@firebase/rules-unit-testing', 'firebase/firestore']) {
    assert(toolRequire.resolve(name).toLowerCase().startsWith((TOOLS + path.sep).toLowerCase()), 'SDK must resolve inside the preinstalled isolated tools directory.');
  }
  const { createSchedule, validateSchedule, scheduleToDraft } = await import(pathToFileURL(path.join(ROOT, 'lib', 'calendarSchedule.js')).href);
  const { initializeTestEnvironment, assertSucceeds, assertFails } = toolRequire('@firebase/rules-unit-testing');
  const { doc, collection, query, where, setDoc, getDocFromServer, getDocsFromServer, updateDoc, deleteDoc,
    runTransaction, serverTimestamp, setLogLevel } = toolRequire('firebase/firestore');
  setLogLevel('silent');
  process.env.FIRESTORE_EMULATOR_HOST = ENDPOINT;
  const restoreConnections = blockNonLocalConnections();
  try {
    await startEmulator();
    await check('Unmodified user-provided rules compile in the isolated local calendar emulator', async () => {
      environment = await initializeTestEnvironment({ projectId: PROJECT, firestore: { host: HOST, port: PORT, rules } });
      await environment.clearFirestore();
    });
    const OWNER = 'calendar-test-owner-a', OTHER = 'calendar-test-owner-b', ANONYMOUS = 'calendar-test-anonymous';
    const context = uid => environment.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).firestore();
    const owner = context(OWNER), other = context(OTHER);
    const unauthenticated = environment.unauthenticatedContext().firestore();
    const anonymous = environment.authenticatedContext(ANONYMOUS, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
    const date = '2027-02-10', createdAt = Date.UTC(2027, 1, 1);
    const draft = { date, title: 'Synthetic language lesson', type: 'event', time: '09:15', durationMinutes: 60, allDay: false,
      timeZone: 'Asia/Hong_Kong', reminders: [1440, 120] };
    const first = createSchedule(draft, { uid: OWNER, now: createdAt });
    const second = createSchedule({ ...draft, title: 'Synthetic afternoon leave', type: 'leave', time: '14:00', durationMinutes: 120 }, { uid: OWNER, now: createdAt });
    const ids = { first: 'calendar-test-event-first', second: 'calendar-test-event-second', legacy: `${OWNER}_${date}` };
    const ref = (db, id) => doc(db, 'memos', id);
    const ownQuery = (db, uid) => query(collection(db, 'memos'), where('userId', '==', uid));
    const legacy = { userId: OWNER, date, text: 'Original synthetic memo\nKeep this second line', legacyMarker: 'preserve' };

    await check('Owner can create and read an unchanged legacy text memo', async () => {
      await assertSucceeds(setDoc(ref(owner, ids.legacy), { ...legacy, updatedAt: serverTimestamp() }));
      const saved = (await assertSucceeds(getDocFromServer(ref(owner, ids.legacy)))).data();
      assert.equal(saved.text, legacy.text); assert.equal(saved.kind, undefined); assert.equal(saved.legacyMarker, 'preserve');
    });
    await check('Actual createSchedule output permits two independent schedules on the same date', async () => {
      assert(validateSchedule(first)); assert(validateSchedule(second));
      await assertSucceeds(setDoc(ref(owner, ids.first), { ...first, updatedAt: serverTimestamp() }));
      await assertSucceeds(setDoc(ref(owner, ids.second), { ...second, updatedAt: serverTimestamp() }));
      const saved = (await assertSucceeds(getDocFromServer(ref(owner, ids.first)))).data();
      assert(validateSchedule(saved)); assert.equal(saved.title, draft.title); assert.deepEqual(saved.reminders, [1440, 120]);
    });
    await check('Owner-filtered query returns both schedules and the untouched legacy memo', async () => {
      const result = await assertSucceeds(getDocsFromServer(ownQuery(owner, OWNER)));
      assert.equal(result.size, 3); assert.deepEqual(new Set(result.docs.map(item => item.id)), new Set(Object.values(ids)));
      assert.equal(result.docs.find(item => item.id === ids.legacy).data().text, legacy.text);
    });
    await check('Owner can edit a schedule with the application transaction and preserve its identity', async () => {
      await assertSucceeds(runTransaction(owner, async transaction => {
        const existing = await transaction.get(ref(owner, ids.first));
        const revised = createSchedule({ ...scheduleToDraft(existing.data()), title: 'Updated synthetic lesson', durationMinutes: 75 },
          { uid: OWNER, now: createdAt + 60000, existing: existing.data() });
        transaction.set(ref(owner, ids.first), { ...revised, updatedAt: serverTimestamp() }, { merge: true });
      }));
      const saved = (await getDocFromServer(ref(owner, ids.first))).data();
      assert(validateSchedule(saved)); assert.equal(saved.title, 'Updated synthetic lesson'); assert.equal(saved.durationMinutes, 75); assert.equal(saved.createdAtMs, createdAt);
    });
    await check('Another account cannot read, query, alter, delete or create data for the owner', async () => {
      await assertFails(getDocFromServer(ref(other, ids.first)));
      await assertFails(getDocsFromServer(ownQuery(other, OWNER)));
      await assertFails(updateDoc(ref(other, ids.first), { title: 'Disallowed cross-owner edit' }));
      await assertFails(deleteDoc(ref(other, ids.second)));
      await assertFails(setDoc(ref(other, 'calendar-test-forged-owner'), first));
    });
    await check('Existing documents cannot be transferred to another userId', async () => {
      await assertFails(updateDoc(ref(owner, ids.first), { userId: OTHER }));
      await assertFails(setDoc(ref(other, ids.first), createSchedule(draft, { uid: OTHER, now: createdAt })));
      assert.equal((await getDocFromServer(ref(owner, ids.first))).data().userId, OWNER);
    });
    await check('Unauthenticated and anonymous sessions are denied memo and schedule access', async () => {
      for (const [db, uid] of [[unauthenticated, 'calendar-test-no-auth'], [anonymous, ANONYMOUS]]) {
        await assertFails(getDocFromServer(ref(db, ids.first)));
        await assertFails(getDocFromServer(ref(db, ids.legacy)));
        await assertFails(getDocsFromServer(ownQuery(db, OWNER)));
        await assertFails(setDoc(ref(db, `calendar-test-${uid}`), createSchedule(draft, { uid, now: createdAt })));
        await assertFails(updateDoc(ref(db, ids.first), { title: 'Disallowed guest edit' }));
        await assertFails(deleteDoc(ref(db, ids.first)));
      }
    });
    await check('Editing legacy memo text does not migrate it or change neighboring schedules', async () => {
      await assertSucceeds(setDoc(ref(owner, ids.legacy), { userId: OWNER, date, text: 'Edited synthetic memo', updatedAt: serverTimestamp() }, { merge: true }));
      const saved = (await getDocFromServer(ref(owner, ids.legacy))).data();
      assert.equal(saved.text, 'Edited synthetic memo'); assert.equal(saved.legacyMarker, 'preserve'); assert.equal(saved.kind, undefined);
      assert.equal((await getDocFromServer(ref(owner, ids.second))).data().title, second.title);
    });
    await check('A reopened authenticated context reads the three persisted records from the server', async () => {
      const reopened = context(OWNER);
      const result = await assertSucceeds(getDocsFromServer(ownQuery(reopened, OWNER)));
      assert.equal(result.size, 3);
      assert.equal(result.docs.find(item => item.id === ids.first).data().durationMinutes, 75);
      assert.equal(result.docs.find(item => item.id === ids.legacy).data().text, 'Edited synthetic memo');
    });
    await check('Owner can delete one schedule without deleting the other schedule or legacy memo', async () => {
      await assertSucceeds(deleteDoc(ref(owner, ids.first)));
      const result = await getDocsFromServer(ownQuery(owner, OWNER));
      assert.deepEqual(new Set(result.docs.map(item => item.id)), new Set([ids.second, ids.legacy]));
    });
    await check('A second owner can create, query and delete only their own independent schedule', async () => {
      const ownId = 'calendar-test-other-owner';
      await assertSucceeds(setDoc(ref(other, ownId), createSchedule(draft, { uid: OTHER, now: createdAt })));
      const own = await assertSucceeds(getDocsFromServer(ownQuery(other, OTHER)));
      assert.equal(own.size, 1); assert.equal(own.docs[0].id, ownId);
      await assertFails(getDocFromServer(ref(owner, ownId)));
      await assertSucceeds(deleteDoc(ref(other, ownId)));
    });
    assert.equal(ruleHash(fs.readFileSync(RULES, 'utf8')), originalHash, 'Rules source changed during this check.');
    console.log(JSON.stringify({ projectId: PROJECT, endpoint: ENDPOINT, passed: passed.length, rulesSha256: originalHash, blockedNonlocalConnections: blockedConnections,
      limitations: ['Verified only the user-provided rules snapshot, not the currently deployed rules.',
        'Unfiltered collection-query denial remains unverified: an earlier optional check timed out; the application owner-filtered query was verified.',
        'The existing memo rules enforce ownership, not the full schedule schema or a per-user quota; the tested valid records came from the actual application model.'],
      scope: 'Synthetic localhost-only Firestore data; no production project, secret, rules deployment or package installation.' }, null, 2));
  } finally {
    try { if (environment) { try { await bounded(environment.clearFirestore(), 10000, 'synthetic cleanup'); } finally { await bounded(environment.cleanup(), 10000, 'SDK cleanup'); } } }
    finally { try { await stopEmulator(); } finally { restoreConnections(); } }
  }
}
// Bound even SDK retries/cleanup; only this script-owned emulator can be stopped.
const totalDeadline = setTimeout(() => {
  if (emulator && emulator.exitCode === null && emulator.signalCode === null) emulator.kill();
  console.error(`FAIL overall 60-second limit reached during ${stage}`);
  process.exit(1);
}, 60000);
main().then(() => { clearTimeout(totalDeadline); }, error => {
  clearTimeout(totalDeadline);
  console.error(`FAIL ${stage}: ${error?.message || 'Unknown local test failure'}`);
  process.exitCode = 1;
  setTimeout(() => process.exit(1), 1000).unref();
});
