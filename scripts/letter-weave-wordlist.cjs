#!/usr/bin/env node
'use strict';

// Reproducible SCOWL import. See data/letterWeave/WORDLIST-SOURCE.md.
// The tar archive is inspected in memory; only the two named assets are written.
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gunzipSync } = require('node:zlib');

const ARCHIVE_URL = 'https://deb.debian.org/debian/pool/main/s/scowl/scowl_2020.12.07.orig.tar.gz';
const ARCHIVE_SHA256 = '5587667caa20c4891390c2d42dbb4d5c4c3f41bee77af1457ece3ba23fb859cc';
const COPYRIGHT_GIT_BLOB = 'e49dc1664903f5ece9819a88ea920d65337d37ae';
const WORDLIST_SHA256 = '7fff854771d1293891f123cf684789bd44310d103d9a1c8bb63da9a7219d4e03';
const EXPECTED_WORD_COUNT = 78914;
const PREFIX = 'scowl-2020.12.07/';
const OUTPUT_DIR = path.resolve(__dirname, '../data/letterWeave');

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function verifyLicense(buffer) {
  // Git's blob hash matches scowl/Copyright at the pinned upstream commit.
  const hash = createHash('sha1')
    .update(`blob ${buffer.length}\0`)
    .update(buffer)
    .digest('hex');
  if (hash !== COPYRIGHT_GIT_BLOB) throw new Error('Upstream copyright notice differs from the pinned source.');
}

function verifyWords(words) {
  if (!Array.isArray(words) || words.length !== EXPECTED_WORD_COUNT) {
    throw new Error(`Expected ${EXPECTED_WORD_COUNT} words.`);
  }
  for (let i = 0; i < words.length; i += 1) {
    if (typeof words[i] !== 'string' || !/^[A-Z]{4,}$/.test(words[i])) {
      throw new Error(`Invalid word at position ${i}.`);
    }
    if (i > 0 && words[i - 1] >= words[i]) throw new Error(`Words must be sorted and unique: ${words[i]}.`);
  }
}

function readTar(archive) {
  const files = new Map();
  const tar = gunzipSync(archive);
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    if (!name) break;
    const size = Number.parseInt(header.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim(), 8);
    if (!Number.isSafeInteger(size) || size < 0 || offset + 512 + size > tar.length) {
      throw new Error(`Invalid tar entry: ${name}.`);
    }
    // No archive path is ever used as a filesystem output path.
    if (header[156] === 0 || header[156] === 48) {
      files.set(name, tar.subarray(offset + 512, offset + 512 + size));
    }
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

function report(words, json, license) {
  console.log(JSON.stringify({
    words: words.length,
    jsonBytes: json.length,
    jsonSha256: sha256(json),
    licenseBytes: license.length,
    first: words.slice(0, 5),
    last: words.slice(-5),
  }, null, 2));
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
    throw new Error('Usage: node scripts/letter-weave-wordlist.cjs [--check]');
  }
  if (args[0] === '--check') {
    const [json, license] = await Promise.all([
      fs.readFile(path.join(OUTPUT_DIR, 'wordlist.json')),
      fs.readFile(path.join(OUTPUT_DIR, 'WORDLIST-LICENSE.txt')),
    ]);
    const words = JSON.parse(json.toString('utf8'));
    if (sha256(json) !== WORDLIST_SHA256) throw new Error('Word-list SHA256 differs from the reproducible output.');
    verifyWords(words);
    verifyLicense(license);
    report(words, json, license);
    return;
  }

  const response = await fetch(ARCHIVE_URL, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`SCOWL download failed: HTTP ${response.status}.`);
  const archive = Buffer.from(await response.arrayBuffer());
  if (sha256(archive) !== ARCHIVE_SHA256) throw new Error('SCOWL archive SHA256 mismatch.');
  const files = readTar(archive);
  const readme = files.get(`${PREFIX}README`)?.toString('utf8');
  if (!readme?.includes('Version 2020.12.07') || !readme.includes('[5ef55f9]')) {
    throw new Error('SCOWL release version or commit does not match.');
  }
  const license = files.get(`${PREFIX}Copyright`);
  if (!license) throw new Error('SCOWL copyright notice is missing.');
  verifyLicense(license);

  const uniqueWords = new Set();
  let sourceCount = 0;
  for (const [name, content] of files) {
    const match = name.match(/^scowl-2020\.12\.07\/final\/(english|american|british|british_z)-words\.(\d+)$/);
    if (!match || Number(match[2]) > 60) continue;
    sourceCount += 1;
    // SCOWLv1 source lists use Latin-1. Filter before uppercasing to exclude
    // capitalized names, accents, apostrophes, punctuation and short words.
    for (const word of content.toString('latin1').split(/\r?\n/)) {
      if (/^[a-z]{4,}$/.test(word)) uniqueWords.add(word.toUpperCase());
    }
  }
  if (sourceCount !== 28) throw new Error(`Expected 28 SCOWL source lists, found ${sourceCount}.`);
  const words = [...uniqueWords].sort();
  verifyWords(words);
  const json = Buffer.from(`${JSON.stringify(words)}\n`, 'utf8');
  if (sha256(json) !== WORDLIST_SHA256) throw new Error('Generated word-list SHA256 mismatch.');
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.writeFile(path.join(OUTPUT_DIR, 'wordlist.json'), json);
  await fs.writeFile(path.join(OUTPUT_DIR, 'WORDLIST-LICENSE.txt'), license);
  report(words, json, license);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
