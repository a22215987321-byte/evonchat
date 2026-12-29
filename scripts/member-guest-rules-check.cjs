#!/usr/bin/env node
'use strict';

// Synthetic localhost-only rule tests. No account, live project, deployment,
// package installation, or credential lookup is needed or performed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const { createHash } = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');
const PROJECT = 'demo-evonchat-memberguest';
const HOST = '127.0.0.1', PORT = 8187;
const RULES = path.join(ROOT, 'firebase', 'worker-rollout', 'firestore.rules');
const BLOCK = path.join(ROOT, 'firestore.member-guest.rules');
const TOOLS = path.join(ROOT, '.tmp', 'worker-rules-tools');
const JAVA = path.join(ROOT, '.tmp', 'worker-rules-runtime', 'java', 'jdk-21.0.12.1+1-jre', 'bin', 'java.exe');
const JAR = path.join(ROOT, '.tmp', 'worker-rules-runtime', 'emulators', 'cloud-firestore-emulator-v1.22.0.jar');
let emulator, environment, stage = 'setup', blockedConnections = 0;
const passed = [], sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function bounded(promise, ms, label) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Timed out: ' + label)), ms); })]); }
  finally { clearTimeout(timer); }
}
async function check(label, action) { stage = label; await bounded(action(), 20000, label); passed.push(label); console.log('PASS ' + label); }
function blockNonlocal() {
  const original = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    const first = Array.isArray(args[0]) ? args[0][0] : args[0];
    const options = first && typeof first === 'object' ? first : { port: first, host: typeof args[1] === 'string' ? args[1] : 'localhost' };
    if (options.host !== HOST || Number(options.port) !== PORT) { blockedConnections++; throw new Error('Blocked nonlocal test connection.'); }
    return original.apply(this, args);
  };
  return () => { net.Socket.prototype.connect = original; };
}
async function start() {
  await new Promise((resolve, reject) => {
    const server = net.createServer(); server.once('error', () => reject(new Error('Dedicated emulator port is already occupied.')));
    server.listen(PORT, HOST, () => server.close(resolve));
  });
  const childEnv = {};
  for (const key of ['SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'PATH', 'PATHEXT']) if (process.env[key]) childEnv[key] = process.env[key];
  emulator = spawn(JAVA, ['-jar', JAR, '--host', HOST, '--port', String(PORT), '--project_id', PROJECT, '--single_project_mode', 'true', '--single_project_mode_error', 'true', '--websocket_port', '0', '--rules', RULES], { cwd: ROOT, env: childEnv, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '', failure;
  const capture = chunk => { output = (output + chunk.toString()).slice(-16000); };
  emulator.stdout.on('data', capture); emulator.stderr.on('data', capture); emulator.once('error', error => { failure = error; });
  for (let attempt = 0; attempt < 120; attempt++) {
    if (failure || emulator.exitCode !== null) throw new Error('Local emulator startup failed.');
    if (/Dev App Server is now running|API endpoint:/.test(output)) return;
    await sleep(250);
  }
  throw new Error('Local emulator startup timed out.');
}
async function stop() {
  if (!emulator || emulator.exitCode !== null || emulator.signalCode !== null) return;
  const exited = new Promise(resolve => emulator.once('exit', resolve)); emulator.kill();
  await Promise.race([exited, sleep(5000)]);
  if (emulator.exitCode === null && emulator.signalCode === null) throw new Error('Script-owned emulator failed to stop.');
}
async function main() {
  assert.equal(process.argv.length, 2, 'No account/project/credential arguments accepted.');
  for (const file of [RULES, BLOCK, JAVA, JAR]) assert(fs.statSync(file).isFile(), 'Preinstalled local test assets missing.');
  const rules = fs.readFileSync(RULES, 'utf8'), block = fs.readFileSync(BLOCK, 'utf8');
  const inserted = rules.split('// BEGIN MEMBER GUEST WORKSPACE')[1].split('// END MEMBER GUEST WORKSPACE')[0].split(/\r?\n/).map(line => line.replace(/^    /, '')).join('\n').trim();
  assert.equal(inserted, block.replace(/\r\n/g, '\n').trim(), 'Insertable rule block and local merged rules disagree.');
  const hash = createHash('sha256').update(rules).digest('hex');
  const toolRequire = createRequire(path.join(TOOLS, 'package.json'));
  for (const name of ['@firebase/rules-unit-testing', 'firebase/firestore']) assert(toolRequire.resolve(name).toLowerCase().startsWith((TOOLS + path.sep).toLowerCase()), 'Dependencies must use preinstalled isolated tools.');
  const { initializeTestEnvironment, assertSucceeds, assertFails } = toolRequire('@firebase/rules-unit-testing');
  const { doc, collection, setDoc, updateDoc, deleteDoc, getDocFromServer, getDocsFromServer, writeBatch, serverTimestamp, Timestamp, setLogLevel } = toolRequire('firebase/firestore');
  setLogLevel('silent'); process.env.FIRESTORE_EMULATOR_HOST = `${HOST}:${PORT}`;
  const restore = blockNonlocal();
  try {
    await start();
    await check('Local merged rules compile, including isolated member workspace block', async () => {
      environment = await initializeTestEnvironment({ projectId: PROJECT, firestore: { host: HOST, port: PORT, rules } }); await environment.clearFirestore();
    });
    const OWNER = 'synthetic-member-a', OTHER = 'synthetic-member-b';
    const context = (uid, provider = 'google.com') => environment.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }).firestore();
    const owner = context(OWNER), other = context(OTHER), anonymous = context(OWNER, 'anonymous'), signedOut = environment.unauthenticatedContext().firestore();
    const chat = (database, uid = OWNER, id = 'first') => doc(database, 'memberGuestWorkspaces', uid, 'chats', id);
    const messages = (database, uid = OWNER, id = 'first') => collection(chat(database, uid, id), 'messages');
    const message = (database, id = 'message', uid = OWNER, chatId = 'first') => doc(messages(database, uid, chatId), id);
    const chatData = (uid = OWNER, changes = {}) => ({ ownerId: uid, title: 'Synthetic chat', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...changes });
    const messageData = (uid = OWNER, changes = {}) => ({ ownerId: uid, senderId: uid, senderType: 'member', text: 'Synthetic\nmessage', createdAt: serverTimestamp(), ...changes });
    const send = (database, id, changes = {}, uid = OWNER, chatId = 'first') => {
      const batch = writeBatch(database); batch.set(message(database, id, uid, chatId), messageData(uid, changes)); batch.update(chat(database, uid, chatId), { lastMessage: 'Synthetic summary', updatedAt: serverTimestamp() }); return batch.commit();
    };
    await check('Google owner creates, queries, reads and renames chat without root initialization', async () => {
      await assertSucceeds(setDoc(chat(owner), chatData()));
      assert.equal((await assertSucceeds(getDocFromServer(chat(owner)))).data().ownerId, OWNER);
      assert.equal((await assertSucceeds(getDocsFromServer(collection(owner, 'memberGuestWorkspaces', OWNER, 'chats')))).size, 1);
      await assertSucceeds(updateDoc(chat(owner), { title: 'Renamed', updatedAt: serverTimestamp() }));
      await assertFails(setDoc(doc(owner, 'memberGuestWorkspaces', OWNER), { ownerId: OWNER }));
      await assertFails(getDocsFromServer(collection(owner, 'memberGuestWorkspaces')));
    });
    await check('Anonymous and signed-out clients cannot read, list, create, edit or delete member chats', async () => {
      for (const database of [anonymous, signedOut]) {
        await assertFails(getDocFromServer(chat(database))); await assertFails(getDocsFromServer(collection(database, 'memberGuestWorkspaces', OWNER, 'chats')));
        await assertFails(setDoc(chat(database, OWNER, 'forbidden'), chatData()));
        await assertFails(updateDoc(chat(database), { title: 'Forbidden', updatedAt: serverTimestamp() })); await assertFails(deleteDoc(chat(database)));
      }
    });
    await check('Different member cannot access another UID and cannot forge ownership under own UID', async () => {
      await assertFails(getDocFromServer(chat(other))); await assertFails(getDocsFromServer(collection(other, 'memberGuestWorkspaces', OWNER, 'chats')));
      await assertFails(setDoc(chat(other, OWNER, 'forged'), chatData())); await assertFails(updateDoc(chat(other), { title: 'Forbidden', updatedAt: serverTimestamp() })); await assertFails(deleteDoc(chat(other)));
      await assertFails(setDoc(chat(other, OTHER, 'forged-owner'), chatData(OWNER)));
      await assertSucceeds(setDoc(chat(other, OTHER), chatData(OTHER))); await assertFails(getDocFromServer(chat(owner, OTHER)));
    });
    await check('Atomic send persists member message and summary together', async () => {
      await assertSucceeds(send(owner, 'valid'));
      assert.equal((await getDocFromServer(message(owner, 'valid'))).data().text, 'Synthetic\nmessage');
      assert.equal((await getDocFromServer(chat(owner))).data().lastMessage, 'Synthetic summary');
      assert.equal((await assertSucceeds(getDocsFromServer(messages(owner)))).size, 1);
    });
    await check('Message owner isolation, anonymous denial and immutable message content', async () => {
      for (const database of [other, anonymous, signedOut]) {
        await assertFails(getDocFromServer(message(database, 'valid'))); await assertFails(getDocsFromServer(messages(database)));
        await assertFails(send(database, 'forbidden')); await assertFails(deleteDoc(message(database, 'valid')));
      }
      await assertFails(updateDoc(message(owner, 'valid'), { text: 'Mutated' }));
    });
    await check('Messages reject forged sender/owner/type, empty/overlong text, extra fields and client timestamps', async () => {
      const cases = [{ ownerId: OTHER }, { senderId: OTHER }, { senderType: 'guest' }, { text: '' }, { text: ' \n\t ' }, { text: 'a'.repeat(20001) }, { text: 123 }, { unexpected: true }, { createdAt: Timestamp.fromMillis(1) }];
      for (const [index, changes] of cases.entries()) {
        await assertFails(send(owner, 'invalid-' + index, changes)); assert.equal((await getDocFromServer(message(owner, 'invalid-' + index))).exists(), false);
      }
      await assertSucceeds(send(owner, 'boundary', { text: 'a'.repeat(20000) }));
    });
    await check('Message creation without an existing owned parent chat is rejected', async () => {
      await assertFails(setDoc(message(owner, 'orphan', OWNER, 'missing'), messageData()));
    });
    await check('Chat schema enforces nonempty short titles, owner and server timestamps', async () => {
      const cases = [{ title: '' }, { title: '   ' }, { title: 'a'.repeat(61) }, { title: 12 }, { ownerId: OTHER }, { createdAt: Timestamp.fromMillis(1) }, { updatedAt: Timestamp.fromMillis(1) }, { unexpected: true }, { lastMessage: 'a'.repeat(81) }];
      for (const [index, changes] of cases.entries()) await assertFails(setDoc(chat(owner, OWNER, 'invalid-' + index), chatData(OWNER, changes)));
      await assertSucceeds(setDoc(chat(owner, OWNER, 'boundary'), chatData(OWNER, { title: 'a'.repeat(60) })));
      await assertFails(updateDoc(chat(owner), { ownerId: OTHER, updatedAt: serverTimestamp() }));
      await assertFails(updateDoc(chat(owner), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
      await assertFails(updateDoc(chat(owner), { updatedAt: Timestamp.fromMillis(1) }));
    });
    await check('Invalid summary rejects the whole atomic send without retaining its message', async () => {
      const batch = writeBatch(owner); batch.set(message(owner, 'atomic-failure'), messageData()); batch.update(chat(owner), { lastMessage: 'a'.repeat(81), updatedAt: serverTimestamp() });
      await assertFails(batch.commit()); assert.equal((await getDocFromServer(message(owner, 'atomic-failure'))).exists(), false);
    });
    await check('Original anonymous guest path stays usable and denies Google identity', async () => {
      const legacyChat = database => doc(database, 'guest_users', OWNER, 'chats', 'legacy');
      await assertSucceeds(setDoc(legacyChat(anonymous), { ownerId: OWNER, title: 'Legacy' }));
      await assertSucceeds(getDocFromServer(legacyChat(anonymous))); await assertFails(getDocFromServer(legacyChat(owner)));
      await assertFails(setDoc(legacyChat(owner), { ownerId: OWNER, title: 'Forbidden migration' }));
    });
    await check('Owner can delete messages and final chat atomically', async () => {
      const records = await getDocsFromServer(messages(owner)); const batch = writeBatch(owner);
      records.docs.forEach(record => batch.delete(record.ref)); batch.delete(chat(owner)); await assertSucceeds(batch.commit());
      assert.equal((await getDocFromServer(chat(owner))).exists(), false); assert.equal((await getDocsFromServer(messages(owner))).size, 0);
    });
    assert.equal(createHash('sha256').update(fs.readFileSync(RULES)).digest('hex'), hash, 'Rules changed during test execution.');
    console.log(JSON.stringify({ passed: passed.length, projectId: PROJECT, endpoint: `${HOST}:${PORT}`, rulesSha256: hash, blockedNonlocalConnections: blockedConnections, scope: 'Synthetic local emulator only; local rules draft, not deployed rules.' }, null, 2));
  } finally {
    try { if (environment) { try { await bounded(environment.clearFirestore(), 10000, 'cleanup data'); } finally { await bounded(environment.cleanup(), 10000, 'cleanup SDK'); } } }
    finally { try { await stop(); } finally { restore(); } }
  }
}
const deadline = setTimeout(() => { if (emulator && emulator.exitCode === null) emulator.kill(); console.error('FAIL overall deadline during ' + stage); process.exit(1); }, 120000);
main().then(() => clearTimeout(deadline), error => { clearTimeout(deadline); console.error('FAIL ' + stage + ': ' + error.message); process.exitCode = 1; setTimeout(() => process.exit(1), 1000).unref(); });
