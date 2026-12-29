# English Learning Assistant Skill — 2026-11-04

final result: passed

The AI assistant now has a compact Skill trigger in its existing header (also available in the floating room). Its anchored menu exposes the user's English Learning Assistant template. Clicking the item applies it, shows a checkmark and accent background, and accents the trigger; clicking the same item again clears both backgrounds and the selected ID. The menu remains open for repeated selection. A reserved status width avoids layout jumps between Apply and Applied. Existing theme colors and toolbar measurements are reused; no new page or explanatory instruction block is added.

Only an allowlisted skill ID is sent with chat and regenerate requests. The server appends the canonical user-provided template and Observe example to the existing assistant instructions for every supported model. No selection omits the field and restores the original request behavior. Unknown IDs fail before a provider call. Existing companion prompts and DeepThink settings are preserved. Selection belongs to the current mounted room, survives menu/history/mode dismissal, and resets on account change; no new cloud collection or global browser preference is introduced.

Verification: 27 API tests and 33 AI-room tests passed. Browser checks pass 64 assertions across 1440 by 1000, 390 by 844, 320 by 568 and 844 by 390 viewports, including actual selected and cancelled request payloads, regenerate, active color removal, bounded popover placement, Escape/focus restoration, mode switching, outside dismissal and no failed local resources/page errors. The full selected/cancelled screenshots `.tmp/english-skill-{selected,cancelled}-{1440,390,320,844}-20261104.png` were captured from the real release components; desktop and mobile screenshots were opened and visually checked. At 320px the existing product title ellipsizes while all controls remain reachable. The local synthetic fixture banner is excluded from the product. An early browser pass attempted to click a mode control underneath the open popover; the check was corrected to dismiss the popover first, matching a real pointer flow. Final screenshots wait for the existing 150ms toolbar color transition before comparing backgrounds.

Scope limits: isolated Chromium touch/viewport emulation, not physical-device testing; anonymous fixture replies and mocked provider payloads, not a live paid model-quality evaluation. The temporary local fixture is removed from the release. The five-file release preserves the latest deployed Capital Tycoon snapshot and all unrelated production sources. Build and public deployment evidence are recorded separately.

---

English Skill production release complete: `dpl_9KyfcTEVgtVvJ1G3cFAdR5fQD8YT`, build `VBdHg5BCmEzwO0GTRERjj`, at `https://www.evonchat.com`. Local build and 78 compiled checks passed. Candidate inspected READY; staged homepage and AI capabilities GET returned 200. The unchanged Capital Tycoon production baseline was verified again before promotion. Public alias now resolves to the new deployment. All 51 public checks across 63 resources passed, including Skill client markers, capabilities GET and all 14 preserved board-illustration hashes. Exact five-file manifest and receipt `.tmp/english-skill-production-20261104.json` recorded. No paid model or authenticated data call was made. Build inherits skipped lint/type validation, which is not claimed passed.

---

# Capital Tycoon interactive board refactor — 2026-11-04

final result: passed

Scope: the latest explicit four-part specification supersedes the previous text-free board. Both map entries now use a strict 8 by 8 perimeter: 28 cells, four larger institution corners and six standard cells per edge. Each standard cell has a color band, bilingual label and authored illustration, then an amount. The center is navy with a gold border, a dimensional gold title, two card stacks, a live rate needle and a market-history graph. Concentric decoration is removed. Independent illustrated cards, each player's resolved-card hand and paper-cash holdings complete the requested surface.

Visual truth: the two original photographs at `C:/Users/a2221/AppData/Local/Temp/codex-clipboard-c853a028-ee85-485e-9129-3c694136cb26.png` and `C:/Users/a2221/AppData/Local/Temp/codex-clipboard-8bd7151d-a916-4c91-a435-d61dcf68e288.png`, plus the user's latest written hierarchy, labels and exact cell count. Four red/blue/green/yellow institutions and navy/gold/ivory material follow the references. Flat orthographic geometry, upright side labels and independently authored vector artwork intentionally replace photographic perspective. The user's authored-stroke preference takes precedence over generic raster-asset advice. Fourteen self-contained SVGs use filled shapes, gradients, shadows and fine paths; no generated raster fragments or external fonts.

Rendered comparisons: `.tmp/capital-tycoon-reference-{1,2}-20261104.jpg` and focused top-row `.tmp/capital-tycoon-detail-{1,2}-20261104.jpg` compare reference and current implementation together, with boards normalized to 600px. Final actual React screenshots are `.tmp/tycoon-final-{board,card,hand}-{1440,390,320,844}-20261104.png`. Viewports: 1440 by 1050 with a half-width desktop workspace, 390 by 844 and 320 by 568 portrait, 844 by 390 landscape; DPR 2. The empty desktop half is the surrounding multi-panel host, not game layout padding. Board, card and comparison images were opened and reviewed. Narrow landscapes scroll within the bounded card to reach its white effect section. No physical iPhone/Android test claimed.

Iteration: first captures exposed cropped START labels and a rate value overlapping its range. Compact corner grid rows and a separate rate-value/range layout resolved both. Final captures show all corner labels, all 24 bilingual event/amount cells and no horizontal page overflow. Portrait side-cell artwork is small by the exact 8-track constraint; text remains present, while the large central cards carry the detailed illustrations. No remaining actionable P0/P1/P2 issue was found in the checked flows.

Evidence: `.tmp/capital-tycoon-browser-20261104.json` passes 93 checks across all four viewports, including actual dice landing on a black-swan cell, central deck drawing, centered modal fit, once-only settlement, independent player cash/hands, hand review without repeated charges, inactive-state controls and catalogue return. Engine tests pass 13/13; UI and hub tests pass 13/13. No page errors or failed local assets. This is a same-device four-player session; online multiplayer, cloud persistence and real-money functionality are not implemented or claimed. Production build/public verification are recorded separately in the release receipt.

---

Production release complete: `dpl_9zmjVRoeDPYR6FXSmFywENGdzsx1`, public build `4wfL-wfEAhro2vz6I5Fa5`, at `https://www.evonchat.com`. The release contains exactly 17 allowed changes against `dpl_Cd62LrnK6TWuBkvrPPy2MYkdCwrD`; all other baseline sources are unchanged. Local production build and 65 compiled checks passed. The remote build was inspected READY, all 14 staged SVG hashes matched, and a fresh baseline check preceded promotion. A fresh public alias inspection confirms the new deployment. Public read-only verification passes 44 checks across 60 resources, including exact hashes of all 14 SVGs and preserved TypeWords/arena entrypoints. An initial transient public-fetch transport failure was retried with a bounded three-attempt network retry; final verification passed. Release receipt: `.tmp/capital-tycoon-production-20261104.json`. Existing build configuration skips lint/type validation; these are not claimed passed.

---

# Two original 2D Monopoly maps — 2026-11-03

final result: passed

Scope: replace the retired 3D Monopoly surface with two original fine-pen 2D maps, four corner player portraits, and no visible explanatory copy or game-control panels. The user explicitly requested authored strokes instead of image generation; vector paths are intentional and take precedence over the generic image-to-code asset rule. The references establish palette, perimeter structure and financial architecture, not photographic perspective or copyrighted lettering.

Source visual truth:
- `C:/Users/a2221/AppData/Local/Temp/codex-clipboard-c853a028-ee85-485e-9129-3c694136cb26.png` (1024×687).
- `C:/Users/a2221/AppData/Local/Temp/codex-clipboard-8bd7151d-a916-4c91-a435-d61dcf68e288.png` (1024×576).

Rendered implementation: isolated local Edge/Chromium, actual React components and SVG files; 1440×1000 with a desktop half-width workspace, 390×844, 320×568, 844×390; DPR 2. Screenshots `.tmp/monopoly-2d-{engraved,atlas}-{viewport}-20261103.png`, board-only crops with `-board-20261103.png`. Portrait board crops are 780×780 physical pixels for 390×390 CSS; comparison boards are normalized to 600px width. Both photographic references and rendered implementations were opened together in `.tmp/monopoly-2d-{engraved,atlas}-comparison-20261103.jpg`. Focused top-cell comparisons are `.tmp/monopoly-2d-{engraved,atlas}-detail-20261103.jpg`; they compare motifs/linework, not perspective alignment.

Fidelity surfaces:
- Typography/copy: no visible map titles, prices, explanatory text, player names, labels or gameplay text; accessible image/button names remain. No font matching required for the intentionally text-free artwork.
- Layout: square board, 32 perimeter cells, four distinct 150-unit corner zones. Portraits stay inside their respective corners. Board fills the smaller container dimension without clipping or horizontal overflow. Unused area is aspect-ratio letterboxing, not a toolbar/card panel. One 44px icon-only return control overlays the surrounding surface and reserves no layout row.
- Color: navy center, gold fine lines, ivory/sage cells and four red/blue/gold/green corner colors follow the references. Original round-city and river-city center compositions intentionally replace branding, card piles and charts.
- Image quality: pure self-contained authored vectors, no raster fragments, scripts, foreign content or network fonts. Lines and portraits remain sharp at 320px and DPR 2. Ultra-fine secondary hatching is decorative and naturally subpixel at small sizes; silhouettes and main boundaries remain distinguishable.
- Interaction/accessibility: both image-only catalogue entries open their own map; return and active Escape work; portrait load failure falls back; alt names provided. Other games remain accessible. No timers, sessions or game actions added.

Comparison history: before browser review, a top-center return overlay was identified as potentially covering the top property strip in landscape; it was moved to the upper-left surrounding surface. All eight final captures use that placement. The internal-only global theme picker was hidden in the harness to match the actual home-page host, which does not render that floating picker; no production theme code changed. Final full and detail comparisons show no actionable P0/P1/P2 issue.

Evidence: `.tmp/monopoly-2d-browser-20261103.json` (76 checks), `.tmp/monopoly-2d-unit-tests-20261103.json` (12 tests), `.tmp/monopoly-2d-art-local-20261103.json` (6 exact authored SVGs). Console/page errors and local asset failures: none. No physical iPhone/Android device test claimed. No authenticated production data modified.

Implementation checklist: two maps complete; four portraits per map; legacy 3D surface retired; extra UI absent; responsive captures checked; production build/deploy tracked separately in release evidence.

---

# Phone active schedules and self-notes release — 2026-10-26

Scoped synthetic UI checks passed; production cloud-note authorization/persistence and physical iPhone behavior remain unverified.

- Phone calendars derive visible plans from validated stored end instants. Expired tasks/leave disappear from date colors, date sheets and agenda without deleting cloud history. All-day leave uses its saved time zone's next midnight. Desktop history, legacy memos and statutory holidays retain their prior behavior.
- The expiry clock follows the next end/midnight and refreshes on focus, pageshow, visibility and resume. It is disabled on desktop; no redundant desktop midnight timer is added. Exact-end, overnight, stored-zone midnight, DST, malformed records, cleanup and enable/disable tests passed.
- Leave selections are green drafts rather than saved agenda entries. Re-tapping a date cancels it; either Confirm or the top Leave button saves and closes the editor. Empty top-button repetition closes without a write. Failure recovery and immediate duplicate-save locks are preserved. The full visible selection heading/count row was removed while date-removal controls and accessible labels remain.
- Self-notes include the own-account virtual entry, multiline composer, independent Send, actual Firestore metadata-based save status, no automatic reply, no unread increment for self and account-switch isolation. A read-only review found no new release blocker. Live Firebase rules were not fetched; no real-message persistence or privacy claim is inferred from backup rules or the memory preview.
- Executed checks: CalendarMemo 78/78; calendar model/clock 46/46; CalendarToday plus mobile ChatRoom/HomeList/appearance/viewport 111/111. The earlier MixedDays/self-notes/summary/composer run had four obsolete desktop timer assertions fail; the desktop clock was then disabled and those timer tests passed unchanged. Its other four suites passed 46 tests. These groups cover 281 distinct tests across 12 suites; no failed assertion is counted as passed.
- Browser verification: 36 assertions passed in new isolated local Chromium contexts, with simulated time and no unexpected page/console errors. Five final screenshots were opened and inspected: phone leave draft, confirmation, expiry, and notes at 375px/1440px. The preview uses synthetic memory data, blocks non-loopback traffic, and is excluded from the release.
- Accepted flow screenshots/notes: `.tmp/calendar-notes-ui-check-20261026/report.md`. Time emulation is not evidence that a physical iPhone stays active in the background, and synthetic saved icons are not evidence of production cloud acknowledgement.
- The release contains exactly 12 approved source changes against current production `dpl_GDB92QzqqSTUVqZrG29YPoxvchuu`; existing compact composer/scroller/keyboard fixes are retained. The isolated build completed 20/20 static pages, build ID `pweskQ2Nwf0nT-y2I2dKh`; final root hashes, unchanged unrelated sources and Vercel identity passed. All 30 compiled snapshot checks passed. Existing build configuration skips types/lint, which are not independently claimed passed.
- Vercel dry-run inspected 731 upload files and found no excluded secret/cache/dependency/test/doc files. The expected Ready baseline was checked again before promotion. The cloud build completed 20/20 pages; candidate `dpl_GJkXdUq5EWqtu8sWUmkWE3w5G7Um` was inspected Ready and successfully promoted. A fresh inspect confirmed the formal domain points to that exact deployment.
- Public read-only verification passed: homepage and all 28 initial assets returned 200, all 30 compiled-source checks passed, public build ID `yZJBMBpjTDZrp6txeQoN5`. These static public checks do not replace the synthetic UI evidence or claim a real production note write. Receipt: `.tmp/calendar-active-notes-production-20261026.json`; prior GDB deployment is recorded for rollback.

---

# Compact conversation composer release audit — 2026-10-26

Scoped browser UI check passed; native iPhone Safari keyboard verification remains unperformed.

- After an in-app browser inventory returned no browser surfaces and Chrome Computer Use approval timed out, the user explicitly authorized the already-installed Playwright test browser. New isolated Chromium contexts used synthetic loopback data only, blocked all non-loopback requests, and never logged in or wrote production messages.
- Captured and opened five current screenshots: 375px/light phone, 430px/dark phone, 1440px/single desktop, 1440px/four-pane desktop, and a clearly labelled simulated keyboard viewport. The preview peer composer was updated to match the production input/send widths, typography and theme tokens before acceptance. Preview-only changes are not part of the release.
- The first actual visual review found message text showing behind the transparent composer. The coastal scroller now stops at the measured footer's top edge, with only 20px internal bottom padding, on phone and desktop. This fixes the overlap without restoring an unwanted composer rectangle or duplicating footer space.
- Final browser run: 56 assertions passed, zero unexpected page/console errors. Phone footers measured 60px, fields 44px; the four-pane desktop footer measured 64px and the input 234px wide. No horizontal overflow or bottom navigation; synthetic send/draft clear, simulated visible-height restore, pinned-bottom and history-reading behavior passed. Available local/system fonts were used; external font traffic was blocked.
- Accepted screenshots, numbered flow notes, measurements and limits: `.tmp/chat-composer-ui-audit-20261026/report.md` and `report.json`. The simulated keyboard screenshot is not evidence of native iPhone keyboard/accessory behavior.
- Release is based on the verified current production snapshot, with exactly four allowed changes: baseline ChatRoom caption removal, baseline Surface hook connection, coastal CSS, and the new viewport hook. Unpublished self-notes features are excluded. The first isolated build predates the visual overlap fix and is superseded by the rebuild.
- Final local validation: 6 suites / 116 tests passed; the new screenshot-discovered overlap has a regression contract. The final isolated build completed 20/20 pages, build ID `4z9N5qNDosfMc70JAM1q9`, with the approved four-file hashes and project identity unchanged. All 25 compiled snapshot checks passed. Types/lint remain skipped by the existing build configuration, not independently passed.
- Vercel dry-run inspected 726 upload files, with no excluded secret/cache/dependency/test/doc files. The live deployment was rechecked as `dpl_Dmgtp87ND4AwFt1gXGAFV4GJcmDT` before promotion. The candidate cloud build completed 20/20 pages and reached Ready; promotion succeeded as `dpl_GDB92QzqqSTUVqZrG29YPoxvchuu`. A fresh inspect confirmed `www.evonchat.com` points to that exact Ready deployment. The public homepage and all 28 initial assets returned 200; all 25 compiled-source checks passed, with public build ID `DIfOuaf7Spu3zc9HFPlx9`. These public static checks are separate from the synthetic browser UI evidence and do not claim a production login or physical-iPhone test.
- Deployment receipt: `.tmp/chat-composer-compact-production-20261026.json`. The previous deployment remains recorded as the rollback baseline. No production data or security rules were changed.

---

# Compact conversation composer and keyboard geometry — 2026-10-25

Implementation checks passed; rendered phone/keyboard QA remains blocked.

- Removed the explanatory line below Send for both peer conversations and self-notes. The synthetic preview disclosure moved to the preview controls, outside the composer.
- The coastal composer has no theme-imposed minimum height, uses 8px vertical padding, and keeps 44px phone fields. Its outer background remains transparent. The closed-keyboard bottom still reserves the home-indicator safe area.
- A conversation-only visualViewport hook follows the visible height and offset while a focused editable field and a substantial viewport reduction indicate a phone keyboard. It removes the duplicate bottom safe-area reserve only in that state. Desktop, pinch zoom, external-keyboard focus without a viewport reduction, details/lesson views and unsupported browsers keep their existing geometry. Closing the keyboard or leaving the conversation cleans up the override.
- Geometry changes preserve the bottom for a reader who was already there and do not pull a reader out of history. Bounded blur cleanup and per-shell ownership prevent stale callbacks from retaining the keyboard layout.
- Executed: 6 Jest suites / 115 unique tests passed, including 15 keyboard-geometry tests plus the existing mobile conversation, appearance, notes composer, composer actions and message-list coverage. These are JSDOM/static checks. The modified preview compiled and both peer/self-note URLs returned HTTP 200. A CSS Modules purity error found during local compilation was corrected and the final compilation passed.
- Peer preview: `http://127.0.0.1:3062/workspace-preview?layout=single&chat=one`; self-note preview: `http://127.0.0.1:3062/workspace-preview?layout=single&notes=1`. Both use synthetic data; no production message or account was used.
- Browser inventory remains empty. The Codex open request was queued, not visually verified. No iPhone keyboard screenshot, rendered overflow/spacing check or browser-console pass is claimed. The iOS previous/next/Done form assistant is native browser UI and has not been removed by website code.
- No production build, deployment, package installation or rule change was performed for this revision. The earlier self-notes isolated build below predates these composer/viewport changes and is not evidence for this revision.

---

# Self-notes conversation — 2026-10-25

final result: blocked

## Implemented scope

- The user's delayed answers explicitly confirm a self-notes conversation and the desire for cross-app input. This change implements only the independently authorized in-site self-notes part. It does not create a native iOS app, OS floating window, notification quick reply, keyboard extension, push subscription or paid service. Acceptance of a native-app alternative and availability of a Mac remain unresolved.
- Every signed-in account receives a virtual `自己（筆記）` entry on desktop and phone. It uses the current account's identity, never creates another account or mutates `users.friends`, and is not counted as a peer or included in the group invitation picker.
- Notes reuse the existing authenticated private-message path with the same account on both sides. The self summary fixes unread count at zero. There is no automatic reply. Existing peer read-receipt behavior is not changed.
- Only authoritative Firestore document metadata controls the self-note acknowledgement: `_hasPendingWrites` is overwritten after document data is read. True shows `儲存中`; false shows a blue double-check labelled `已儲存`; missing metadata, peer conversations, foreign senders and recalled messages do not produce a false acknowledgement.
- A dedicated textarea supports native Enter/Shift+Enter/IME newline behavior, auto-growth to a bounded height with internal scrolling, a vertically centered independent send button, pending-send protection, and preserved drafts after failed writes. Sent note text retains newlines. Existing attachments and emoji entry points remain. The transparent outer composer and equal bubble corners from the preceding release are preserved.
- A keyed account session and guarded subscription cleanup prevent previous-account drafts, messages and late listener callbacks from appearing after account switching.

## Executed checks and preview

- 12 unique Jest suites / 167 tests passed, including the new self-notes helpers, summary and composer suites, plus ChatRoomMobile, MobileHomeList, appearance, message scrolling, composer actions, overlay measurement, collapsible headers, AI and workspace settings. The mobile/desktop integration cases cover the virtual entry, correct message path, no friend-list writes, no self unread increment/auto reply, metadata transitions, failed-draft restoration and stale account callbacks. These are JSDOM/static tests, not browser or physical-device evidence.
- Isolated production build passed with 20/20 static pages, build ID `plnAYlc3i4MJcdgzzghya`. Snapshot `.tmp/self-notes-build-20261025` contains exactly eight intended production-file changes against `dpl_Dmgtp87ND4AwFt1gXGAFV4GJcmDT`; post-build hashes, unchanged unrelated source and Vercel identity passed. Worker cloud flag remains true. Types/lint were skipped by existing build configuration, not separately validated.
- Synthetic local preview: `http://127.0.0.1:3062/workspace-preview?layout=single&notes=1`. It uses the real self-notes composer/save-status components and local React memory, not production messages. The preview visibly labels its blue checks as local synthetic memory storage; they do not assert cloud persistence. Preview drafts/messages remain when switching its local views. Preview-only changes are excluded from the production snapshot.
- Browser-rendered implementation screenshot: unavailable. Computer Use now lists native apps but no browser surfaces, and the documented `cua.createBrowserTab('iab', ...)` attempt returned `Browser is not available: iab`. No direct Playwright, CDP or alternate control path was used. No post-fix screenshot, overflow, actual keyboard, font/spacing/palette/image comparison, browser console or physical-phone pass is claimed.

## Remaining blockers and limits

- Actual effective production Firestore rules have not been read or exercised. Local backup rules are not proof of the deployed rules. Cloud save/authorization end-to-end is unverified; write failures preserve the draft rather than claiming success. No real-user message, account login, security-rule change or production deployment was performed.
- Cross-app input is not implemented. The previously researched native iOS local-notification/text-input-action design is only a proposed alternative, not an existing web capability or completed native delivery.
- No browser-rendered comparison evidence exists. Keep visual QA blocked rather than interpreting tests/build/HTTP availability as a visual pass.

---

# Conversation chrome corrections — 2026-10-25

final result: blocked

## Source and scope

- User-provided deployed-state evidence: `C:/Users/a2221/.codex/codex-remote-attachments/01a0b44d-6882-74f1-92cd-7d956db0c1e4/9E55D44F-18D0-460F-9DF0-364013688180/1-相片-1.jpg`. Selected target: `2-相片-2.jpg` in that directory, with the user's explicit instruction that framed messages must have no tail taking precedence over any ambiguous corner in the screenshot. Both local images were opened and inspected.
- Correct only three issues: unmount the bottom phone navigation while a public/private/group conversation is visible; remove the composer's outer rectangular background/blur; give incoming and outgoing framed messages four equal corners. Keep the existing wallpaper, palette, input pill, buttons and message functions. List/feed/AI/profile/teaching navigation and desktop layout are not redesigned.
- Updated implementation target: `http://127.0.0.1:3062/workspace-preview?layout=single`, also split/quad on desktop, using synthetic messages and actual shared conversation components. Updated implementation screenshot: not available. Computer Use inventory reports no apps or browsers. An asynchronous request for permission to use a local test browser is pending; no alternative browser control was used.
- Both source files were measured as 591 × 1280 pixels. Their CSS viewport/device density is unknown. Do not treat screenshot pixels as CSS pixels or claim a normalized post-fix comparison. Planned verification widths are 375px and 1440px.

## Findings and correction history

- [P1] Deployed conversation still showed Home/Feed/AI/Me: the earlier implementation made the bar transparent rather than hiding its controls. ChatRoom now conditionally unmounts the bar for visible ordinary conversations and restores it on returning to the list. The synthetic fixture follows the same behavior.
- [P1] Composer retained a dark rectangular surface and blur. Its scoped background/background image/border/shadow/blur have been removed, including no-backdrop-filter and reduced-transparency fallbacks. The input pill remains a separate control.
- [P2] Asymmetric 6px corners looked like tails. Both framed incoming and outgoing CSS rules now use a single `20px` radius; unframed cards and teaching appearance are excluded.
- Old nav height is explicitly zero for phone coastal conversations; measured footer height is retained. Mobile shell `height:100dvh!important` and `margin:0!important` override its inline safe-area calculation, so footer padding now owns `10px + env(safe-area-inset-bottom)`. The scroller uses the measured footer once rather than adding the safe inset twice. This is a static cascade review, not an iPhone layout pass.
- The supplied photographs show the prior render and the intended direction, not the new implementation. Full-view and focused post-fix comparison evidence is missing. No browser-rendered QA pass is claimed.

## Required fidelity surfaces and verification

- Typography: existing family, font sizes, timestamps and copy retained; actual wrapping remains unverified.
- Spacing/layout: navigation is removed rather than merely invisible; nav reserve is zero; measured composer/safe-area reserve remains. Actual viewport/keyboard overflow awaits browser capture.
- Colors/tokens: existing coastal fills and wallpaper unchanged; only the unwanted outer composer surface is transparent.
- Image quality/assets: reuse the existing generated wallpaper and actual avatars/icons; no assets or fake capabilities added.
- Copy/content: existing navigation labels and messaging functions remain on their appropriate screens; no fake microphone/camera/read receipts added.
- 8 unique Jest suites / 119 tests passed: ChatThreadAppearance, ChatRoomMobile, ChatMessageList, ChatComposerActions, useOverlayHeight, CollapsibleThreadHeader, AiChatRoom and ThemeToggleWorkspace. This includes new phone hall/private/group nav removal plus list restoration, retained feed/AI/lesson navigation, transparent fallback contracts, equal corners and safe-area reservation contracts. These are JSDOM/static checks, not visual or physical-device tests.
- Isolated production build passed with 20/20 static pages, build ID `8_tDBjIc1DKsCWN7FfHg9`. Snapshot `.tmp/chat-chrome-fix-release-20261025` differs from the current coastal production baseline in exactly two allowed files (ChatRoom.js and ChatThreadSurface.module.css); post-build hashes and Vercel identity match, with no unexpected source changes. Worker cloud flag remains true. Existing config skips types/lint; neither is separately claimed passed.
- The updated synthetic local preview was started after the isolated build, using dedicated output `.next-chat-chrome-preview-20261025` on port 3062. `/workspace-preview?layout=single` compiled and returned HTTP 200 with the preview root and coastal appearance marker. Opening it in Codex was queued, not visually confirmed. HTTP/compile success does not replace the missing browser-rendered comparison.
- After the user explicitly requested “部署”, these exact two production files were deployed and promoted as `dpl_Dmgtp87ND4AwFt1gXGAFV4GJcmDT`. The preceding coastal deployment was rechecked immediately before promotion and remains the rollback baseline. Cloud build passed with 20/20 static pages; read-only inspect confirmed `www.evonchat.com` now points to the new Ready version. The homepage returned HTTP 200 with build ID `nVu7js4tuWKmBQDDJhz4a`, and all 27 initial assets returned 200. All 11 new compiled CSS/JS checks passed, including transparent fallbacks, equal corners, zero nav reserve, safe-area padding and the mobile conversation hook. These static checks do not constitute a rendered visibility or visual-fidelity pass. Receipt: `.tmp/chat-chrome-fix-production-20261025.json`.
- No production data operation was performed. Browser visual QA and physical-device verification remain unperformed; this report is not changed to passed merely because deployment succeeded.

---

# Coastal teal conversations — 2026-10-25

final result: blocked

## Visual target and scope

- Source visual truth: `C:/Users/a2221/.codex/codex-remote-attachments/01a0b44d-6882-74f1-92cd-7d956db0c1e4/EB8CCE68-14B5-4BBF-8479-5DAE88AE8BCF/1-相片-1.jpg` and `2-相片-2.jpg` in the same directory. The second source was opened with the image viewer; both user-supplied references are 591 × 1280 px. Native device chrome, private chat content and pictured people are not copied.
- Implementation target: existing `/workspace-preview?layout=single`, plus `layout=split` and `layout=quad`, using synthetic local conversations, the actual ChatThreadSurface and ChatMobileTabBar. No new route or authentication workflow was added.
- Implementation screenshot path: unavailable. The in-app browser inventory reported no browsers/apps, and acquiring the `iab` browser returned `Browser is not available: iab`. No direct Playwright/CDP or alternative capture path was used to bypass this limitation.
- Planned comparison viewports: 375px portrait and 1440px desktop, including narrow four-pane content. Screenshot CSS dimensions and device density are unverified; no density-normalized comparison was possible.
- State: public hall, private and group conversations; received/sent text, media, documents, stickers, reactions, recalled messages, composer, custom backgrounds and mobile navigation. Teaching conversations retain their separate appearance.

## Findings and comparison history

- [P1 / verification blocker] Browser-rendered implementation evidence is missing. Full-view and focused-region comparisons cannot be performed. The code changes and functional test results below do not constitute a visual pass.
- No screenshot-based visual findings or pixel-accuracy claims are made. Comparison iterations completed: zero. The next step is to capture the actual local mobile and desktop views, compare them alongside the reference at matched density/state, and fix any P0/P1/P2 issues before marking this report passed.

## Required fidelity surfaces

- Fonts / typography: existing system fonts and user-controlled message size retained; framed timestamps moved inside bubbles, teaching timestamps unchanged. Browser wrapping, optical size and hierarchy remain unverified.
- Spacing / layout: rounded directional bubbles, translucent compact desktop/mobile identity chrome and composer; 720px desktop content limit, container wrapping, measured overlays and mobile safe areas retained. Actual overflow/keyboard/physical touch validation is pending.
- Colors / tokens: scoped deep teal outgoing (#005C56), blue-gray incoming (#263F49), pale text and teal controls. Code-level contrast calculations for body, secondary text and time labels on both opaque bubble fills ranged from 5.13:1 to 10.20:1. Composited background/navigation contrast and real render fidelity are pending.
- Image quality / assets: a newly generated 1024 × 1536 opaque coastal photograph was inspected without UI, people or text. Existing avatars and Lucide icons are reused. Actual viewport crop/sharpness is pending browser capture.
- Copy / content: existing real conversation copy/actions retained; preview people/messages remain synthetic. No fake read receipts, camera or microphone capabilities were introduced.

## Asset provenance

- Saved asset: `public/backgrounds/chat-coastal-dusk-20261025.png` (2,063,242 bytes).
- Generation method: built-in image_gen, not CLI/API fallback.
- Final prompt: a new portrait photographic coastal chat wallpaper, approximately 60% quiet blue-gray / teal-gray sky and distant sea horizon, pale turquoise sea and a softly muted dusty-rose / terracotta terrace or sports court with a few thin white lines; low contrast, natural dusk light. No text, chat bubbles, UI, people, logos, watermark, phone frame or personal data. The user screenshot is a style/composition reference only.

## Implementation and verification

- Public hall, groups and private threads share the new scoped appearance; lesson/profile/detail and other workspace themes are not globally replaced. Existing selected custom world backgrounds and preference storage code were not changed.
- The shared mobile navigation now has a transparent parent with no bar border, shadow or backdrop blur in normal, glass and reduced-transparency states. All four existing icons/labels, routes, callbacks, badges, safe-area reserve and height measurement remain. The user's reference to five icons is awaiting clarification; no extra nonfunctional icon was invented.
- 6 Jest suites / 106 tests passed: ChatRoomMobile, ChatMessageList, ChatComposerActions, CollapsibleThreadHeader, ThemeToggleWorkspace and AiChatRoom. New integration fixtures cover 375/1440px states without claiming rendered responsive QA: directions, framed/unframed media, recalled messages, reaction/send destinations, attachment/emoji entry, background changes retaining drafts, exactly-once timestamps and lesson isolation.
- Latest combined regression on 2026-10-25 passed 24 unique suites / 568 tests (18 calendar/Hong Kong holiday suites and the 6 chat suites), exit 0. Four new parameterized CalendarMemo integration cases at 375/1440px confirm task and leave multi-select/toggle parity, cross-year draft retention, zero-selection save protection and one batch containing only the remaining selected dates while retaining task title, start time and duration. These are JSDOM tests, not rendered-browser or physical-phone evidence.
- CSS parsing and Git whitespace checks passed. Local `npm run build` passed, including all 20 static pages, with a dedicated `.next-chat-coastal-build-20261025` output directory. Existing font-optimization download warnings were nonfatal. Types and lint were skipped by the existing build configuration, not separately checked.
- Local preview target is `http://127.0.0.1:3062/workspace-preview?layout=single` with a separate `.next-chat-coastal-preview-20261025` output directory. Read-only GET returned HTTP 200 and the expected appearance/direction markers; the new wallpaper HEAD returned HTTP 200, `image/png` and 2,063,242 bytes. The preview route compiled successfully. The task-owned dev process was then stopped before the isolated release build, following repository guidance. These are runtime availability checks, not browser-rendered visual verification.
- Isolated release snapshot `.tmp/calendar-coastal-release-20261025` matches exactly the eight intended production files against deployment `dpl_EPeiTa347E8XojcL9VrfAudxJZfZ`; all other source and the Vercel project identity are unchanged. Build/deployment evidence is tracked separately in `.tmp/calendar-coastal-release-manifest-20261025.json`. A request to use a local Playwright browser for synthetic-data-only visual QA is awaiting the user's reply; no alternate browser control has been used.
- The isolated snapshot's production build also passed (exit 0, 20/20 static pages, build ID `_iMJ_PbZeRiMn0xHL7fZS`). A post-build check again confirmed exact eight-file differences, matching hashes, no unexpected changes and unchanged Vercel identity. Existing configuration skipped types/lint. No deployment or promotion has occurred.
- After the isolated build, the task-owned local dev server was restarted at port 3062. The existing preview now accepts `?layout=single&calendar=1`: the actual CalendarMemo and mobile CalendarMobileOverlay use an injected synthetic in-memory schedule repository; desktop and mobile can switch back to the chat preview. JSX parsing and whitespace checks passed; read-only HTTP checks returned 200 for both routes. Existing ThemeToggle still initializes its auth listener, so this is not claimed as a zero-Firebase-import page; no account login or production data operation was performed. The preview-only page is excluded from the production snapshot. Browser screenshot/interaction evidence remains missing.
- The first sandbox-hosted preview could not be reached through the loopback network. That task-owned process was stopped; the same command was restarted with normal scoped approval and the read-only checks then passed. Browser rendering is still blocked because the IAB surface is unavailable.
- Before the explicit follow-up deployment request, no production deployment had been performed. No account login, real message/schedule write, database-rule edit, local dependency installation or package-manifest change was performed. Vercel used its normal existing-lockfile dependency preparation during the cloud build.
- On the user's follow-up instruction “部署”, the exact eight-file snapshot was deployed and promoted as `dpl_CxU7TBNLmw9cru4Ej52q6scyaZ6y`, including the pending calendar leave UI/day-height fixes and coastal conversation changes. Cloud build passed with 20/20 static pages. Read-only Vercel inspect confirmed `www.evonchat.com` points to this Ready deployment; the homepage returned 200 with build ID `MhHG9qI9CvRvUne_cbXlq`. All 27 initial JS/CSS assets returned 200; six coastal/calendar/JS feature checks and the wallpaper SHA matched the release. Receipt: `.tmp/calendar-coastal-production-20261025.json`.
- Visual QA remains blocked: Computer Use inventory again returned no apps or browsers. The user did not authorize an alternate Playwright control path; none was used. Publishing on the explicit follow-up request does not constitute a rendered visual pass, and no physical-phone verification is claimed.

---

# Calendar gradient colors — 2026-10-16

User requested brighter gradients for task, date and leave cards and their borders. The outer calendar and 75% mobile sheet remain white. Task surfaces use sky blue to lavender (#E5F3FF → #EDE2FF), leave uses mint to pale citrus (#DCFAEA → #F3F8CA), and dates use warm pearl to blue-white (#FFF8EB → #F1F5FF). Layered padding-box/border-box backgrounds preserve existing geometry; titles, metadata, hover actions and focus indicators use contrasting dark ink. Task/leave editors and save controls follow their corresponding palette; ordinary date selection remains light gray with a stronger outline.

Executed verification:

- 5 Jest suites / 152 tests passed (27 new style contracts, 125 existing calendar behavior tests). Gradient text contrast sampled at 101 positions per segment is at least 5.78:1. Selection outlines are at least 3:1.
- All 3 calendar CSS modules parse and all referenced CSS classes resolve. Independent review caught the initial browse-selected outline at 2.53:1; it was corrected to #64758D before final capture and release preparation.
- Actual IAB responsive DOM measurements: widths 320, 375, 768 and 1440 have no horizontal document overflow. The 375 px task form has no internal overflow; task input remains 20 px, time and duration controls 16 px.
- Actual IAB interactions: open populated date, close sheet, start task, select a date, enter a synthetic draft and scroll the calendar. Mobile sheet is 609/812 px = 75%; host top remains 0 with content scrollTop 570.67 and body scrollY 0. No production records were changed.
- Browser initial mobile demo had an SSR portal hydration mismatch; fixed only in the temporary preview by matching the production useIsMobile post-mount guard. Reload removed the error. Production behavior was not modified.
- Screenshots: .tmp/calendar-gradient-desktop-20261016.jpg and .tmp/calendar-gradient-mobile-sheet-20261016.jpg. These are actual local renders with synthetic data, not design mockups. Full-page capture was unavailable; supported viewport captures were used.
- Deployment snapshot permits only the 2 CSS files and the new test compared with dpl_FzngndF7xUpV31tNHJPKjJcj2y44. Behavior, dependency manifests, Firebase rules and data implementation are unchanged. Dry upload: 718 files, zero excluded files. Per small-change project instructions, no local production build, package install or separate Playwright runner was used.

Physical iPhone/Android touch behavior is not claimed; responsive browser verification is complete. Deployment confirmation is tracked in .tmp/calendar-gradient-release-manifest-20261016.json.

Cloud build passed and deployment dpl_HVt4J1z92Cbjdwxx2GJY51ceLgCK was promoted. Read-only inspect confirmed www.evonchat.com resolves to this Ready deployment. Public homepage and 27 assets loaded; all white-surface, gradient fill/edge, layered border and dark-ink checks passed. The verification helper was corrected to accept CSS minification omitting redundant 0%/100% gradient stops; no production adjustment was needed. The final mobile overview capture is .tmp/calendar-gradient-mobile-overview-20261016.jpg. Viewport override was reset and the same browser tab was handed off on the normal production login screen. No user account was logged in and no production data was modified.

---

# Calendar white/mobile revision — 2026-10-16

## Scope

Return the calendar to a single white surface; remove the three appearance controls and ignore (without deleting) previously saved color choices. Retain legible task/leave card colors and selection indicators. Move saved durations directly into the sorted, deduplicated duration select, retaining custom editing and deletion of saved choices.

Mobile calendar is now a body portal, avoiding fixed-position containment by the chat shell's backdrop-filter. Its fixed header and internal scroll region are separated; body/html scroll state is saved and restored, including closing/reopening and breakpoint cleanup. A populated mobile date opens a white bottom sheet occupying 75% of the visible viewport, above the host (1500 vs 1400). Sheet supports close button, backdrop, Escape, focus cycling, motion preferences and internal scrolling. Empty dates do not open it. Desktop keeps its anchored date preview.

## Executed verification and limits

- 12 Jest suites / 343 tests passed, including ChatRoom integration, mobile host, date sheet, white appearance, duration options, storage and calendar repositories/reminders. The final integration regression checks that a rightward swipe starting on sheet content, blank list space or backdrop cannot open the chat drawer. Simulated viewport and gesture tests are JSDOM-based, not physical-phone tests.
- Three CSS modules parse successfully; all referenced classes are present.
- Release snapshot based on current production dpl_DybbQKDwEiYDttbfVCqKvcDeeVi5 contains only 7 production calendar/host files plus 5 related tests changed. Dependency manifests, Firebase rules, worker mode and schedule data implementation are unchanged.
- Browser QA is blocked: CUA rejected acquiring the old connection-error tab due to its URL/protocol security policy. No alternate browser or automation path was used to bypass this. The user was asked to manually open http://localhost:3043/mobile; pending their response, no new screenshot, physical touch validation, or responsive overflow pass is claimed.
- Local synthetic preview route /mobile uses the actual CalendarMemo, CalendarMobileOverlay and CalendarDayPopover with an in-memory repository. It never writes production data.
- Isolated production snapshot build passed. Final Vercel dry-run contains 718 files, no excluded secret/build/dependency/test paths, and all 7 intended production files. Independent final source review found no release-blocking issue.

Final visual result: not verified (browser access blocked). Automated behavior verification: passed. Build/deployment outcomes are tracked in .tmp/calendar-white-release-manifest-20261016.json.

Production cloud build completed, and dpl_FzngndF7xUpV31tNHJPKjJcj2y44 was promoted successfully. Vercel inspect confirmed www.evonchat.com points to this Ready deployment. Read-only public HTTP checks fetched the homepage and 27 static assets, confirming the white surface, mobile overlay, day sheet, 75% sheet height and saved-duration deletion UI, with all three old appearance choices absent. No account login, production schedule writes, bypass-token creation or Firebase rule changes were performed. Physical iOS/Android scrolling remains unverified.

---

# Calendar appearance QA — 2026-10-15

## Scope and result

Three switchable calendar appearances: 松影手帳 (paper), 霧藍序列 (blueprint), 玫瑰月刊 (rose). The existing schedule repository, permissions, worker mode and data remain unchanged. Appearance is stored per account on the device. Final result: passed for the tested local UI and responsive viewports; native-phone testing and real-cloud mutations were not performed.

## Visual comparison

The three generated concept images and the three final rendered captures were inspected together on 2026-10-15. Concepts are design direction, not an exact pixel-copy requirement.

| Style | Concept | Actual rendered capture |
| --- | --- | --- |
| Paper | C:/Users/a2221/.codex/generated_images/01a0b44d-6882-74f1-92cd-7d956db0c1e4/exec-d61ac9c1-1fdf-4a3f-b50f-ab32d17f988f.png | .tmp/calendar-appearance-paper-mobile-iab.jpg |
| Blueprint | C:/Users/a2221/.codex/generated_images/01a0b44d-6882-74f1-92cd-7d956db0c1e4/exec-2a3c829b-17ae-4c39-afb8-281c9e9da811.png | .tmp/calendar-appearance-blueprint-mobile-iab.jpg |
| Rose | C:/Users/a2221/.codex/generated_images/01a0b44d-6882-74f1-92cd-7d956db0c1e4/exec-9933d5b6-ad70-4943-b755-475b1b169575.png | .tmp/calendar-appearance-rose-mobile-iab.jpg |

Rendered state: October 2026, synthetic memory-only schedule rows. Captures are the IAB's 360 x 839 viewport images, not full-page screenshots. Responsive DOM measurements were taken at the explicit viewport sizes listed below. The visible crop is scrollable and does not imply a fixed-height clipped calendar.

- Paper uses cream and forest-green ink with a serif month; blueprint uses cool blue-gray, a compact left-aligned sans-serif month and smaller corners; rose uses muted pink, plum accents and an italic serif month with rounder cards.
- Layout, typography, spacing, colors, copy and icon assets were checked. Existing Phosphor navigation/clock icons suffice; no raster assets are needed in production.
- Deliberate differences from concepts: retain the user's vertically stacked start/duration fields and cancel/confirm buttons, real memo/reminder controls, chronological schedule ordering, large input text, and compact scrollable monthly agenda. Do not add mock-only brand subtitles or fake controls.
- All styles preserve dark blue-gray task cards (#315A78) and green leave cards (#34634C), with white text for readability. Ordinary selected dates remain light gray. Today's number is larger and has no event dot.
- Fixed: initially weak active-style emphasis; now a solid selected fill with white text. Fixed: hover no longer replaces the selected button's dark fill with a pale surface. Final computed fills are #263D36 / #526D9D / #A25470. Independent review additionally caught edit/delete hover inheriting dark text; the specific event-action hover rule now preserves white text and a light border. No remaining actionable P0/P1/P2 visual findings were identified in the checked states.

## Executed verification

- Calendar Jest suite: 9 suites, 258 tests passed. After the popover remeasurement dependency fix: 2 targeted suites, 92 tests passed.
- CSS parsing and JavaScript-to-CSS class checks passed. Local production snapshot build passed (the later hover-selector-only change is also included in the release snapshot).
- IAB responsive checks: all 3 styles at widths 240, 320, 375, 768 and 1440 px (15 cases) had no horizontal overflow. Date height 46 px, today's font 20 px, today's dot absent.
- Form checks: all 3 styles at widths 240, 375 and 1440 px (9 cases) retained date multiselection, vertical start/duration, cancel above confirm, bold field labels and at least 20 px task input text, without horizontal overflow.
- Actual IAB interactions using a synthetic in-memory repository: switch style with a two-date task draft intact; save/apply a custom 45-minute duration; create two tasks; edit one to 75 minutes; delete with confirmation; create two all-day leave records; display a date popover with its correct skin. No production schedule records were changed.
- Account isolation, storage failures, reload/remount persistence, cross-instance synchronization and popup theme propagation are covered by the tests.
- Browser native-time filling did not change the time input in this automation surface; custom start-time preservation is verified by unit tests, not claimed as an end-to-end browser pass.
- The separate Playwright script was not executed. No physical iPhone/Android test, full app authenticated production UI test, standalone lint or standalone typecheck is claimed.

## Release safety

Release snapshot is based on dpl_46Wt3PiCFqNUGqyUQR5UyZ5VXWM2. Its manifest permits only the calendar appearance helper, CalendarMemo, CalendarDayPopover, their two stylesheets, and the new test file. Dependencies, Firebase rules, worker/cloud flag, service worker and schedule storage implementation remain unchanged. Vercel dry-run: 716 files, no excluded secret/build/dependency paths in the upload list.

Final cloud build passed and deployment dpl_DybbQKDwEiYDttbfVCqKvcDeeVi5 was promoted. Vercel inspect confirmed www.evonchat.com resolves to that Ready deployment. A read-only production homepage/assets check fetched 27 assets and found all three appearance names, persistence key, skin attribute and final white-text event-action hover rule. Browser opening of production rendered the normal login screen; no user account was signed into for production UI mutation tests. The local preview also retained rose after a real browser reload. Deployment details are saved in .tmp/calendar-appearance-release-manifest-20261015.json.

The official Vercel verification command automatically created an automation-bypass token for its protected candidate request. After verification, that exact token was uniquely matched by its metadata and revoked with the official command. Follow-up read-only checks confirmed its removal and that all other deployment-protection settings were unchanged. No token is stored in this report.

---

# EVONCHAT UI revision QA — 2026-09-29

## Release refinements

- Login logo is now centered above the wordmark; the subtitle was removed.
  Email/guest actions use solid white/pale-blue fills rather than transparent blue.
- Both desktop invitation entries and their mobile equivalents now share sage
  background #e5f2e9, ink #365e46 and border #cce1d3. The banner is left-aligned.
  Both entries still open the request dialog; no invitation data flow changed.
- Latest checks: 23 suites / 203 tests passed; TypeScript passed; changed-file
  lint passed with existing Hook warnings only. The previous full production build
  passed. Per repository guidance, no extra local build for these small refinements.
- Desktop/mobile DOM tests verify shared colors, left alignment and both click
  targets. Browser control timed out on the follow-up preview, so existing PNGs
  predate these final styling changes; do not treat them as final release screenshots.
- Publication uses the existing GitHub main -> Vercel production integration.

This pass supersedes the historical notes below only for the requested login,
onboarding, account switcher and member/guest conversation surfaces.

## Reference and scope

- User screenshots 1–5: simplify profile setup; support photo upload; remove the
  premature install prompt and duplicate conversation-intro avatar; flatten file
  cards; translucent top/bottom chat chrome; blue, vertically stacked login
  inspired by screenshot 3; green centered invitation banner; center the enlarged
  conversation column; preserve custom status text while keeping presence on avatars.
- The image-to-code workflow guided visual comparison. This is an adaptation of
  the reference layout with EVONCHAT assets, not an Interpals/Apple sign-in clone.
- Existing Google, email/password, registration and anonymous entry points remain.
  No message API, Firestore permissions or message schema was changed.

## Rendered comparisons and fixes

- Login: inspected at 390px, including expanded email form and saved-account
  controls. Blue canvas, native readable typography, centered EVONCHAT logo and
  stacked controls replace the split hero. No horizontal overflow (390/390px).
- Profile setup: one compact card, photo preview and collapsed emoji/color choices.
  Selected the existing local EVON avatar through the browser file chooser and
  verified the circular preview and enabled submit after entering a nickname.
  No installation banner. Tests cover wrong format, >20MiB, emoji fallback and
  object URL cleanup. Real R2 transfer was not performed in the mock preview.
- Member chat: inspected mobile 390×844 geometry and full short-screen 390×760
  screenshot, desktop 1366×768 screenshot and 1920×900 geometry. Transparent file
  cards have one border and no outer bubble. The introductory 56px avatar is gone;
  message authors' avatars and the header avatar remain.
- In the enlarged desktop panel at 1920px, the panel was 1376px wide; message and
  composer columns both measured 458.667px and x=722.667px. A stable two-sided
  scrollbar gutter keeps their centers aligned. Narrower panels use a 320px floor.
- The green invitation banner contains only the centered invitation summary.
  Custom status text appeared in the sidebar, header and settings friend list;
  presence remained on the avatar dot (with an accessible label).
- Glass chrome: member header/composer use 65% panel tint + 18px blur; guest uses
  68% neutral tint + 18px blur. Message viewports continue behind these layers.
  Measured padding keeps first/last messages readable and the composer above the
  mobile bottom navigation. Existing AI glass styling remains intact.
- Guest 390px: no horizontal overflow; a five-line draft expanded the textarea to
  132px without moving the footer beyond the viewport or hiding send. No messages
  or uploads were sent to production.
- Fixed a newly caught guest SSR style-escaping mismatch (static raw CSS) and a
  responsive drawer offset: closed drawers now use -100%, and desktop clears the
  mobile transform. Rechecked drawer right edge at 0px on mobile.
- Hover/focus-visible and disabled states remain in the affected auth/setup/chat
  controls. The user's screenshots are the before/reference evidence; local PNGs
  are in `.tmp/ui-review/` (ignored, test data only).

## Authentication validation and limits

- Firebase named Auth instances retain each member session; updateCurrentUser
  switches only after a fresh ID token succeeds. No passwords or SDK tokens are
  added to the app's saved-account metadata list.
- Explicit logout/forget clears the retained session; account-list eviction also
  clears its SDK session. Tests cover two UIDs, expiration, network failure,
  anonymous exclusion and in-flight remember/logout ordering.
- Old metadata-only accounts require one real sign-in. Revoked/expired sessions
  still require verification. Actual Google account switching, browser persistence
  across restarts and R2 upload need an authenticated deployment smoke test;
  mocked tests do not substitute for that.

## Checks

- Jest: 23 suites / 200 tests passed. Fixed the manually-created JSDOM focus-event
  fallback in the Skills harness; no Skills application logic changed.
- TypeScript standalone check: passed. Next build is configured by the existing
  project to skip types/lint internally, so both were run separately.
- ESLint: exit 0; existing hooks/export warnings remain, no new lint errors.
- Final production build after the drawer fix completed successfully (17 static pages). Google Fonts download/optimization warnings were non-fatal.
- No production deployment was requested in this turn or performed.

Visual result: passed for the inspected local/mock surfaces. Live authentication,
storage transfer and real iOS Safari testing remain unverified.

---

# EVON minimal document-style chat QA — 2026-09-19 (historical)

Preview: `http://127.0.0.1:3002/` (local production build, not deployed).

## Latest centred-third/sidebar refinement

- Desktop sidebar is exactly 280px at 1440 × 900. The 1160px main workspace is split into three equal 386.67px tracks; the message and composer columns both measured 386.66px in the centre track.
- Tablet sidebar measured 252px at both 1024px and 768px viewports. Their message/composer columns measured the exact middle third of the remaining workspace: 257.33px and 171.99px respectively.
- Reply mode uses a fitted native select plus a separate chevron: 96.67px total width, 45px height, 14px horizontal padding and a measured 10px text-to-chevron gap. No auto-pushed arrow or fixed 120px width remains.
- Sidebar uses a neutral `#fafafa` background, one subtle right border, a left-aligned 44px 新聊天 button and a compact 對話 section. The selected conversation uses a low-alpha theme tint without a border.
- Conversation actions are hidden behind `···`; opening the real item exposed 重新命名 and 刪除聊天 while retaining the original handlers.
- 外觀 is collapsed initially. Expanding it exposed all four existing themes, preserved the active check, kept 467px available to the scrollable list and left the account row pinned to the 900px viewport bottom.
- At 390 × 844 the 320px sidebar rested fully off-canvas at x=-326.4px. Opening it produced an overlay, x=0 and a visible close control; selecting the active chat automatically returned it off-canvas. The account row remained pinned at y=844px.
- The mobile message/composer width remained 358px and the page had no horizontal overflow. Desktop and tablet likewise reported no horizontal overflow.
- Empty initial render remains valid; the list owns `flex: 1`, `min-height: 0`, and `overflow-y: auto`, so 10/50 conversation growth is isolated to the list while the appearance and account sections stay fixed. No fake conversations were written to Firestore for this stress check.
- Automated checks: 7 suites / 65 tests passed; TypeScript and lint completed (only pre-existing warnings); the production build generated all 17 pages. Browser console contained no errors during the final interaction checks.

## Latest UI-only changes

- Main reading surface is `#fafafa`, independent of the sidebar's selected theme. All four sidebar theme controls still work; each was tested while confirming white message and composer backgrounds.
- The toolbar is 64px on desktop/tablet and 60px on mobile. It shares the page background, has no shadow or rounded card frame, and only a `1px solid #ececec` bottom border. The circular avatar is 32px.
- Message and composer containers are centered at a maximum 800px. Messages start 28px below the toolbar on desktop and 24px below it on mobile; message spacing is 24px.
- User messages use white backgrounds, `#202020` text, a `1px solid #e7e7e7` border and uniform 16px rounded corners. There is no gradient, tail or shadow; maximum outer width is 680px.
- The companion greeting remains unboxed, with a small icon/name and 1.7 line height. Scoped paragraph/list/code styles were added without introducing a Markdown parser or changing message data/rendering logic.
- Composer is white, 58px initially, with a 20px radius, no shadow and a gray focus border. The transparent neutral send control stays 42px wide.
- The viewport grid and scrollable message region keep the toolbar and composer in place. Sidebar controls, conversation actions, state/hooks and all Firestore operations remain unchanged.

## Browser measurements

| Viewport | Message/composer width | Toolbar height | Horizontal overflow |
| --- | ---: | ---: | --- |
| 1920 × 1080 | 800px / 800px | 64px | None |
| 1440 × 900 | 800px / 800px | 64px | None |
| 1366 × 768 | 800px / 800px | 64px | None |
| 768 × 1024 | 411.94px / 411.94px | 64px | None |
| 390 × 844 | 358px / 358px | 60px | None |

- At 390px, a 20-line draft capped the textarea at 176px with internal vertical scrolling; composer bottom stayed at 832px and the send button remained 42px wide.
- Shift+Enter produced a newline without increasing the stored message count. Test drafts were cleared without sending, restoring the 58px composer and disabled send button.
- Keyboard focus on Send displayed a solid gray outline. Composer focus border settled at `rgb(163, 163, 163)` with no glow. Browser console reported no errors.
- `npm test -- --runInBand`: 7 suites / 64 tests passed, including a new neutral-workspace style regression test.
- Typecheck, lint and production build passed. Existing repository lint warnings remain; external Google Fonts optimization was skipped after download failure. All 17 pages generated.

## Earlier identity/theme iteration (historical)

The following notes describe the preceding design. Its full-chat theme colors, 38px header avatar and earlier layout measurements are superseded by the neutral workspace above.

Latest preview: `http://127.0.0.1:3002/`, served from a successful production build.

## Current changes verified

- The guest header shows the supplied 200 × 200 pixel-art asset at 38 × 38px with `border-radius: 50%`; the image loaded successfully.
- The header, conversation list and greeting author display EVON instead of the owner email. The header subtitle has been removed from the JSX, not hidden with CSS.
- Four named controls replace the earlier accent swatches: 淺色預設, 柔和珠光, 幽影深窗, 簡約四卡.
- Theme switching reuses the existing `styles/theme.css` tokens on a local `data-guest-theme` scope. It does not modify the document theme or the member/login theme preference.
- All four themes were clicked in the browser. Observed backgrounds: default `rgb(244, 243, 249)`, pearl `color(srgb 0.959412 0.954706 0.946863)`, dark `rgb(13, 14, 18)`, cards `rgb(174, 183, 194)`. Text, inputs and placeholders change with the theme.
- Reloading after selecting 簡約四卡 retained that selection. The final preview was returned to 幽影深窗.
- At 1440 × 900 and 390 × 844, document width matched viewport width: no horizontal overflow. On mobile the four controls use a two-column grid, each 177px wide.
- Keyboard Tab reached the theme controls with a visible solid focus outline. No browser console errors were reported.
- Authentication, email identity metadata, message sending and the existing greeting text were not changed in this visual refinement.

## Current automated checks

- `npm test -- --runInBand`: 7 suites and 63 tests passed.
- `npx tsc --noEmit`: exit 0 (the existing TypeScript configuration covers TS/TSX files).
- `npm run lint`: exit 0; pre-existing repository warnings remain.
- `npm run build`: exit 0; all 17 pages generated. Google Fonts optimization was skipped because its external stylesheets could not be downloaded.

## Previous composer implementation verification (historical)

The notes below describe the preceding iteration; its email labels and four accent swatches are superseded by the changes above.

- Implementation: `components/GuestChatRoom.js`, rendered from the production build at `http://127.0.0.1:3002/`.
- Desktop viewport: 1440 × 900 CSS pixels, device pixel ratio 1.
- Mobile viewport: 390 × 844 CSS pixels, device pixel ratio 1.
- State: authenticated anonymous visitor with the fixed companion, automatic greeting, existing messages, EXTRA mode and the blue style selected.

## Visual verification

- The top-left brand now contains only the EVONCHAT logo and wordmark; the former visitor-mode badge is absent and both items share the same visual height.
- The header identifies `a22215987321@gmail.com`, shows the conversation subtitle and exposes a native HIGH/EXTRA selector.
- Four accessible color controls appear above the bottom-left guest account. Selecting blue updated the live accent token to `#4f8cff`.
- Every conversation row identifies the fixed companion email while preserving its editable chat title as secondary text.
- The first visible message is the unboxed companion greeting: “你好，我是 GPT5.6 SOL，有甚麼能幫你的嗎？”
- Desktop message and composer columns both measured 376.656px inside the 1130px post-sidebar main region, matching the requested central one-third track.
- The send control remains 42 × 42px and uses a transparent background with the selected brand color on its icon, border and hover state.

## Composer interaction checks

| State | Textarea height | Composer height | Result |
| --- | ---: | ---: | --- |
| Empty | 40px | 59.33px | Send disabled |
| One line | 40px | 59.33px | Send enabled |
| Five lines | 136px | 153.33px | Expanded upward, no inner scroll |
| Twenty lines | 176px | 193.33px | Height capped; textarea `overflow-y: auto`, scrollHeight 976px |

- Enter: a real “Enter 發送測試” message was written through the unchanged Firestore send handler. The textarea cleared and returned to 40px; send returned to disabled.
- Shift+Enter: produced `第一行\n第二行`; message count did not change and textarea grew to 64px.
- IME: the key decision helper rejects Enter while either React's composition ref or `nativeEvent.isComposing` is true. Unit coverage verifies plain Enter, Shift+Enter and composition Enter independently.
- Placeholder: “輸入訊息…” remains visible at higher contrast than before.
- Focus: `:focus-within` changes the border to the active brand color and adds a light three-pixel soft ring.

## Responsive verification

- At 390 × 844, the composer column measured 366px with 12px side margins.
- The message column measured 362px with 14px side margins.
- The send button stayed 42px wide and was not compressed by the textarea.
- Document `clientWidth` and `scrollWidth` both measured 390px; no horizontal overflow.
- Long content grows the composer upward because it remains in the bottom flex region.

## Data and security notes

- Guest profiles record the fixed companion in `friendEmails` and `defaultFriendEmail`.
- New chat documents record `counterpartyEmail`.
- Anonymous chats remain under `guest_users/{uid}`; no guest is inserted into the member `users` collection and no shared guest account is introduced.
- The automatic greeting is trusted application copy and does not forge a member-authored Firestore message.

## Automated checks

- TypeScript: passed.
- Jest: 7 suites, 63 tests passed.
- ESLint: passed with only pre-existing repository warnings.
- Production build: passed; all 17 pages generated.
- Browser console: no errors in the final preview.

final result: passed
