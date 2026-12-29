# Letter Weave English word list

`wordlist.json` is a generated, sorted array of **78,914** distinct uppercase
English words, each containing at least four ASCII letters. It is used to
recognize dictionary words independently of a puzzle's theme answers.

- Generated JSON size: `917,426` bytes.
- Generated JSON SHA-256: `7fff854771d1293891f123cf684789bd44310d103d9a1c8bb63da9a7219d4e03`.

## Source and license

- Upstream: [SCOWL (Spell Checker Oriented Word Lists)](https://wordlist.aspell.net/), by Kevin Atkinson and contributors.
- Release: [SCOWL 2020.12.07](https://sourceforge.net/projects/wordlist/files/SCOWL/2020.12.07/).
- Upstream repository: <https://github.com/en-wl/wordlist>.
- Release tag: `rel-2020.12.07`.
- Full upstream commit: `5ef55f9c42730ebe4394a78b77855468a6f15dd2`.
- Pinned upstream notice: [scowl/Copyright](https://github.com/en-wl/wordlist/blob/5ef55f9c42730ebe4394a78b77855468a6f15dd2/scowl/Copyright).
- Copyright file Git blob SHA-1: `e49dc1664903f5ece9819a88ea920d65337d37ae`.

SCOWL's collective work is distributed under its permissive MIT-like notice,
with additional notices for its component sources. The complete, unmodified
upstream `Copyright` file is included as `WORDLIST-LICENSE.txt`; retain that file
when redistributing this word list. The source and binary redistribution notices
must also accompany distributions that contain the word list. The game and its
code are separate from the upstream word-list data.

## Archive provenance

The generator downloads Debian's mirror of the original upstream release archive
(the `.orig.tar.gz`, without Debian patches):

<https://deb.debian.org/debian/pool/main/s/scowl/scowl_2020.12.07.orig.tar.gz>

The official SourceForge download returned an HTML page in the development
environment, so this established distribution mirror was used. The archive's
README identifies version `2020.12.07` and upstream commit `[5ef55f9]`. Its
copyright file is byte-identical to the pinned GitHub upstream source above.

- Archive size: `2,569,810` bytes.
- Archive SHA-256: `5587667caa20c4891390c2d42dbb4d5c4c3f41bee77af1457ece3ba23fb859cc`.
- The digest was also checked against the `Checksums-Sha256` entry in
  [Debian's source package metadata](https://deb.debian.org/debian/pool/main/s/scowl/scowl_2020.12.07-4.dsc).

## Local modifications and selection

This is a modified selection of the original SCOWL word lists:

1. Read the 28 `final/{english,american,british,british_z}-words.{10,20,35,40,50,55,60}`
   files. The `english` category supplies shared words; the other three supply
   American, British `-ise`, and British `-ize` spellings.
2. Exclude every other category, including `proper-names`, `upper`, abbreviations,
   contractions, special jargon and Roman numerals. No higher-size or spelling
   variant lists are included.
3. Keep only source entries matching `^[a-z]{4,}$`. This removes any remaining
   capitalized entries, short words, spaces, apostrophes, hyphens, diacritics and
   other non-ASCII characters. Accented words are omitted, not transliterated.
4. Convert to uppercase, remove duplicates and sort in ASCII order.

SCOWL size 60 is the upstream author's recommended spell-checking size, providing
a useful general-English vocabulary without the very obscure higher-size word
game lists. Inflections such as plurals and past tenses are included. This is a
dictionary, not an exhaustive list of all possible English words or a content
moderation filter. Theme-answer acceptance should remain a separate game rule.

## Rebuild and verify

No third-party packages or runtime network requests are needed by the game.
With Node.js 18 or newer, rebuild the two generated assets from the repository root:

```sh
node scripts/letter-weave-wordlist.cjs
```

The generator verifies the archive hash, release identity, full copyright blob,
source-list count and output structure before writing the assets. Only the
rebuild command accesses the network. For an offline integrity/structure check:

```sh
node scripts/letter-weave-wordlist.cjs --check
```

The JSON is minified to keep the shipped word list compact. Do not manually add
puzzle-specific examples to it; revise the reproducible selection if the accepted
vocabulary needs to change.
