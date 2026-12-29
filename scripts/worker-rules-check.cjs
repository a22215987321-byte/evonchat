#!/usr/bin/env node
'use strict';

// Runs only against the dedicated local demo emulator. It neither discovers
// projects nor uses credentials, production data, or deployed Firebase rules.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const ROOT = path.resolve(__dirname, '..');
const TOOLS = path.join(ROOT, '.tmp', 'worker-rules-tools');
const RULES_DIRECTORY = path.join(ROOT, 'firebase', 'worker-rollout');
const PROJECT_ID = 'demo-evonchat-worker';
const HOST = '127.0.0.1';
const PORT = 8185;
const ENDPOINT = `${HOST}:${PORT}`;
const CHUNK_BYTES = 256 * 1024;
const CAPACITY_BYTES = 20 * CHUNK_BYTES;
const passed = [];
const limitations = [];
let currentCheck = 'local configuration';

function pass(message) {
  passed.push(message);
  console.log(`PASS ${message}`);
}

// Rules tokens preserve quoted values and identifier boundaries. Comments and
// formatting may change, but removing the one new match must leave every
// pre-existing rules token unchanged.
function tokenize(source) {
  const tokens = [];
  let index = 0;
  while (index < source.length) {
    if (/\s/.test(source[index])) { index++; continue; }
    if (source.startsWith('//', index)) {
      const end = source.indexOf('\n', index + 2);
      index = end < 0 ? source.length : end + 1;
      continue;
    }
    if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2);
      assert(end >= 0, 'Unclosed rules comment.');
      index = end + 2;
      continue;
    }
    const start = index;
    const quote = source[index];
    if (quote === '\'' || quote === '"') {
      index++;
      let closed = false;
      while (index < source.length) {
        if (source[index] === '\\') { index += 2; continue; }
        if (source[index++] === quote) { closed = true; break; }
      }
      assert(closed, 'Unclosed quoted value in rules.');
    } else {
      const word = /^[A-Za-z_][A-Za-z_0-9]*|^\d+(?:\.\d+)?/.exec(source.slice(index));
      index += word ? word[0].length : 1;
    }
    tokens.push(source.slice(start, index));
  }
  return tokens;
}

function workerRange(tokens) {
  const header = ['match', '/', 'workerWorkspaces', '/', '{', 'uid', '}', '{'];
  const matches = [];
  for (let start = 0; start <= tokens.length - header.length; start++) {
    if (!header.every((token, offset) => tokens[start + offset] === token)) continue;
    let depth = 1;
    let end = start + header.length;
    for (; end < tokens.length && depth; end++) {
      if (tokens[end] === '{') depth++;
      else if (tokens[end] === '}') depth--;
    }
    assert.equal(depth, 0, 'Unbalanced Worker match.');
    matches.push({ start, end });
  }
  assert.equal(matches.length, 1, 'Exactly one Worker match must be present.');
  return matches[0];
}

function verifyRulesMerge() {
  const original = fs.readFileSync(path.join(RULES_DIRECTORY, 'firestore.before.rules'), 'utf8');
  const merged = fs.readFileSync(path.join(RULES_DIRECTORY, 'firestore.rules'), 'utf8');
  const fragment = fs.readFileSync(path.join(ROOT, 'firestore.worker.rules'), 'utf8');
  const before = tokenize(original);
  const after = tokenize(merged);
  const expected = tokenize(fragment);
  const actualRange = workerRange(after);
  const expectedRange = workerRange(expected);
  const remaining = [...after.slice(0, actualRange.start), ...after.slice(actualRange.end)];
  if (JSON.stringify(remaining) !== JSON.stringify(before)) throw new Error('Existing collection rules changed; refuse to run rollout checks.');
  if (JSON.stringify(after.slice(actualRange.start, actualRange.end)) !== JSON.stringify(expected.slice(expectedRange.start, expectedRange.end))) throw new Error('Merged Worker match differs from the reviewed fragment.');
  assert(!before.includes('workerWorkspaces'), 'The before snapshot unexpectedly already includes Worker rules.');
  pass('Existing rules are token-identical; the only added match equals the reviewed Worker fragment');
  return merged;
}

async function main() {
  assert.equal(process.argv.length, 2, 'No target, credentials, project or endpoint arguments are accepted.');
  assert(PROJECT_ID.startsWith('demo-') && HOST === '127.0.0.1' && PORT === 8185);
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    assert.equal(process.env.FIRESTORE_EMULATOR_HOST, ENDPOINT, 'Refusing any emulator endpoint other than 127.0.0.1:8185.');
  }
  // This is an endpoint selector, not a credential. The explicit host/port in
  // initializeTestEnvironment below is authoritative for every test context.
  process.env.FIRESTORE_EMULATOR_HOST = ENDPOINT;
  const rules = verifyRulesMerge();
  if (process.env.WORKER_RULES_STATIC_ONLY === '1') {
    console.log('Static-only comparison passed; no emulator requests were made.');
    return;
  }
  const toolRequire = createRequire(path.join(TOOLS, 'package.json'));
  for (const dependency of ['@firebase/rules-unit-testing', 'firebase/firestore']) {
    const resolved = toolRequire.resolve(dependency).toLowerCase();
    assert(resolved.startsWith((TOOLS + path.sep).toLowerCase()), 'Rules tests and SDK must both resolve inside the isolated tools directory.');
  }
  const { initializeTestEnvironment, assertSucceeds, assertFails } = toolRequire('@firebase/rules-unit-testing');
  const {
    doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
    runTransaction, writeBatch, serverTimestamp, setLogLevel,
  } = toolRequire('firebase/firestore');
  setLogLevel('silent');
  let environment;
  async function check(label, action) {
    currentCheck = label;
    await action();
    pass(label);
  }
  const rootRef = (db, uid) => doc(db, 'workerWorkspaces', uid);
  const chunkRef = (db, uid, slot) => doc(db, 'workerWorkspaces', uid, 'chunks', String(slot));
  const bytes = value => Buffer.byteLength(value, 'utf8');
  const manifest = (contents, revision, extra = {}) => ({
    version: 1, revision, chunkCount: contents.length,
    totalBytes: contents.reduce((size, content) => size + bytes(content), 0),
    updatedAt: serverTimestamp(), ...extra,
  });
  function database(uid) {
    return environment.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).firestore();
  }
  async function save(db, uid, contents, revision) {
    await runTransaction(db, async tx => {
      const before = await tx.get(rootRef(db, uid));
      const oldCount = before.exists() ? before.data().chunkCount : 0;
      assert.equal(before.exists() ? before.data().revision : 0, revision - 1, 'Test transaction revision mismatch.');
      contents.forEach((content, index) => tx.set(chunkRef(db, uid, index), { revision, content }));
      for (let index = contents.length; index < oldCount; index++) tx.delete(chunkRef(db, uid, index));
      tx.set(rootRef(db, uid), manifest(contents, revision));
    });
  }
  async function rawBatch(db, uid, chunks, rootPatch = {}) {
    const batch = writeBatch(db);
    const contents = chunks.map(chunk => chunk.content);
    batch.set(rootRef(db, uid), manifest(contents, 1, rootPatch));
    chunks.forEach(({ slot, ...data }) => batch.set(chunkRef(db, uid, slot), { revision: 1, ...data }));
    await batch.commit();
  }
  try {
    currentCheck = 'compile the full merged rules in the dedicated demo emulator';
    environment = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { host: HOST, port: PORT, rules } });
    pass('Full merged rules compile in demo-evonchat-worker at 127.0.0.1:8185');
    await environment.clearFirestore();
    const ownerId = 'worker-test-owner-a';
    const owner = database(ownerId);
    const other = database('worker-test-owner-b');
    const unauthenticated = environment.unauthenticatedContext().firestore();
    const anonymous = environment.authenticatedContext('worker-test-anonymous', { firebase: { sign_in_provider: 'anonymous' } }).firestore();

    await check('Unauthenticated and anonymous callers cannot read or create a private workspace', async () => {
      for (const [db, uid] of [[unauthenticated, 'no-auth'], [anonymous, 'worker-test-anonymous']]) {
        await assertFails(getDoc(rootRef(db, uid)));
        await assertFails(rawBatch(db, uid, [{ slot: '0', content: '{}' }]));
      }
    });
    await check('Owner can read a missing manifest without creating data', async () => {
      const missing = await assertSucceeds(getDoc(rootRef(owner, ownerId)));
      assert.equal(missing.exists(), false);
    });
    await check('Owner can atomically create and update a valid private workspace', async () => {
      await assertSucceeds(save(owner, ownerId, ['{"note":"first"}'], 1));
      await assertSucceeds(save(owner, ownerId, ['{"note":"second"}'], 2));
      assert.equal((await getDoc(rootRef(owner, ownerId))).data().revision, 2);
      assert.equal((await getDoc(chunkRef(owner, ownerId, 0))).data().content, '{"note":"second"}');
    });
    await check('Cross-UID root and chunk reads, writes, and deletes are rejected', async () => {
      await assertFails(getDoc(rootRef(other, ownerId)));
      await assertFails(getDoc(chunkRef(other, ownerId, 0)));
      await assertFails(setDoc(rootRef(other, ownerId), manifest(['{}'], 3)));
      await assertFails(setDoc(chunkRef(other, ownerId, 0), { revision: 2, content: '{}' }));
      await assertFails(deleteDoc(chunkRef(other, ownerId, 0)));
    });
    await check('Collection listing and manifest deletion are denied even for the owner', async () => {
      await assertFails(getDocs(collection(owner, 'workerWorkspaces')));
      await assertFails(getDocs(collection(owner, 'workerWorkspaces', ownerId, 'chunks')));
      await assertFails(deleteDoc(rootRef(owner, ownerId)));
    });
    await check('Standalone chunk overwrite and deletion cannot alter an acknowledged revision', async () => {
      await assertFails(setDoc(chunkRef(owner, ownerId, 0), { revision: 2, content: '{"note":"blocked"}' }));
      await assertFails(deleteDoc(chunkRef(owner, ownerId, 0)));
      assert.equal((await getDoc(rootRef(owner, ownerId))).data().revision, 2);
      assert.equal((await getDoc(chunkRef(owner, ownerId, 0))).data().content, '{"note":"second"}');
    });
    await check('Wrong chunk revision and skipped manifest revision are rejected atomically', async () => {
      const uid = 'worker-test-wrong-revision';
      const db = database(uid);
      await assertFails(rawBatch(db, uid, [{ slot: '0', content: '{}', revision: 2 }]));
      assert.equal((await getDoc(rootRef(db, uid))).exists(), false);
      await assertFails(setDoc(rootRef(owner, ownerId), manifest(['{}'], 4)));
      assert.equal((await getDoc(rootRef(owner, ownerId))).data().revision, 2);
    });
    await check('Extra manifest fields and extra chunk fields are rejected', async () => {
      const uid = 'worker-test-extra-fields';
      const db = database(uid);
      await assertFails(rawBatch(db, uid, [{ slot: '0', content: '{}' }], { unexpected: true }));
      await assertFails(rawBatch(db, uid, [{ slot: '0', content: '{}', unexpected: true }]));
      assert.equal((await getDoc(rootRef(db, uid))).exists(), false);
    });
    await check('Slot 20, noncanonical slots, and a twenty-first chunk are rejected', async () => {
      const uid = 'worker-test-slot-bounds';
      const db = database(uid);
      for (const slot of ['20', '01', '-1']) {
        await assertFails(rawBatch(db, uid, [{ slot, content: '{}' }], { chunkCount: 20 }));
        await assertFails(getDoc(chunkRef(db, uid, slot)));
      }
      await assertFails(rawBatch(db, uid, [{ slot: '0', content: '{}' }], { chunkCount: 21 }));
    });
    await check('Manifest totalBytes must be a positive integer within 5 MiB', async () => {
      const uid = 'worker-test-manifest-quota';
      const db = database(uid);
      for (const totalBytes of [0, -1, 1.5, CAPACITY_BYTES + 1, '2']) {
        await assertFails(rawBatch(db, uid, [{ slot: '0', content: '{}' }], { totalBytes }));
      }
    });
    await check('ASCII and multibyte UTF-8 chunks exceeding 256 KiB are rejected', async () => {
      const uid = 'worker-test-chunk-quota';
      const db = database(uid);
      const multibyte = '中'.repeat(Math.floor(CHUNK_BYTES / 3) + 1);
      assert(multibyte.length < CHUNK_BYTES && bytes(multibyte) > CHUNK_BYTES);
      for (const content of ['a'.repeat(CHUNK_BYTES + 1), multibyte, '']) {
        await assertFails(rawBatch(db, uid, [{ slot: '0', content }], { totalBytes: Math.max(1, bytes(content)) }));
      }
    });
    await check('Valid multibyte content just below the byte limit is accepted', async () => {
      const uid = 'worker-test-unicode-valid';
      const db = database(uid);
      const content = '中'.repeat(Math.floor(CHUNK_BYTES / 3));
      await assertSucceeds(save(db, uid, [content], 1));
      assert.equal((await getDoc(rootRef(db, uid))).data().totalBytes, bytes(content));
    });
    await check('A full 20 × 256 KiB transaction succeeds at exactly 5 MiB', async () => {
      const uid = 'worker-test-max-capacity';
      const db = database(uid);
      const prefix = '{"text":"';
      const suffix = '"}';
      const json = prefix + 'a'.repeat(CAPACITY_BYTES - prefix.length - suffix.length) + suffix;
      const contents = Array.from({ length: 20 }, (_, index) => json.slice(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES));
      assert.equal(bytes(json), CAPACITY_BYTES);
      assert(contents.every(content => bytes(content) === CHUNK_BYTES));
      await assertSucceeds(save(db, uid, contents, 1));
      const saved = (await getDoc(rootRef(db, uid))).data();
      assert.equal(saved.chunkCount, 20);
      assert.equal(saved.totalBytes, CAPACITY_BYTES);
      for (let index = 0; index < 20; index++) {
        const chunk = (await getDoc(chunkRef(db, uid, index))).data();
        assert.equal(chunk.revision, 1);
        assert.equal(bytes(chunk.content), CHUNK_BYTES);
      }
    });
    await check('Shrinking twenty chunks to one atomically deletes all nineteen tail chunks', async () => {
      const uid = 'worker-test-max-capacity';
      const db = database(uid);
      await assertSucceeds(save(db, uid, ['{}'], 2));
      assert.equal((await getDoc(rootRef(db, uid))).data().chunkCount, 1);
      for (let index = 1; index < 20; index++) assert.equal((await getDoc(chunkRef(db, uid, index))).exists(), false);
      assert.equal((await getDoc(chunkRef(db, uid, 0))).data().revision, 2);
    });
    await check('Known consistency limit: owner-only manifest update is allowed, but leaves detectable stale chunks', async () => {
      const uid = 'worker-test-manifest-only';
      const db = database(uid);
      await save(db, uid, ['{"x":', '1}'], 1);
      await assertSucceeds(setDoc(rootRef(db, uid), manifest(['{"x":', '1}'], 2)));
      assert.equal((await getDoc(rootRef(db, uid))).data().revision, 2);
      assert.equal((await getDoc(chunkRef(db, uid, 0))).data().revision, 1);
      limitations.push('Owner-only manifest updates are permitted; rules do not prove complete JSON/chunk consistency or totalBytes equality. The app must reject stale/missing chunks. This is not cross-UID access or a bypass of the fixed-slot payload cap.');
    });
    await check('Existing posts rules retain representative member allow / outsider-write deny behavior', async () => {
      const authorId = 'worker-test-post-author';
      const author = database(authorId);
      const post = db => doc(db, 'posts', 'worker-rules-regression-post');
      await assertSucceeds(setDoc(post(author), { userId: authorId, content: 'Synthetic regression post', likes: [] }));
      await assertSucceeds(getDoc(post(other)));
      await assertFails(getDoc(post(anonymous)));
      await assertFails(getDoc(post(unauthenticated)));
      await assertFails(setDoc(doc(other, 'posts', 'worker-rules-invalid-author'), { userId: authorId, content: 'Synthetic only' }));
      await assertFails(updateDoc(post(other), { content: 'Disallowed other-author edit' }));
      await assertSucceeds(updateDoc(post(other), { likes: ['worker-test-owner-b'] }));
      await assertFails(updateDoc(post(author), { userId: 'worker-test-owner-b' }));
      await assertSucceeds(updateDoc(post(author), { content: 'Allowed author edit' }));
      await assertSucceeds(deleteDoc(post(author)));
    });
    await check('Existing hall rules retain member reads and sender-only creates, edits, and deletes', async () => {
      const senderId = 'worker-test-hall-sender';
      const sender = database(senderId);
      const message = db => doc(db, 'hall_messages', 'worker-rules-regression-hall');
      await assertSucceeds(setDoc(message(sender), { senderId, text: 'Synthetic regression message' }));
      await assertSucceeds(getDoc(message(other)));
      await assertFails(getDoc(message(anonymous)));
      await assertFails(getDoc(message(unauthenticated)));
      await assertFails(setDoc(doc(other, 'hall_messages', 'worker-rules-invalid-sender'), { senderId, text: 'Synthetic only' }));
      await assertFails(updateDoc(message(other), { text: 'Disallowed other-sender edit' }));
      await assertFails(deleteDoc(message(other)));
      await assertFails(updateDoc(message(sender), { senderId: 'worker-test-owner-b' }));
      await assertSucceeds(updateDoc(message(sender), { text: 'Allowed sender edit' }));
      await assertSucceeds(deleteDoc(message(sender)));
    });
    console.log(JSON.stringify({ projectId: PROJECT_ID, endpoint: ENDPOINT, passed: passed.length, knownLimitations: limitations }, null, 2));
    console.log('Only synthetic local demo-emulator data was used. No production endpoint or credential was used.');
  } finally {
    if (environment) {
      try { await environment.clearFirestore(); }
      finally { await environment.cleanup(); }
    }
  }
}

main().catch(error => {
  console.error(`FAIL ${currentCheck}: ${error && error.message ? error.message : 'Unknown failure'}`);
  process.exitCode = 1;
});
