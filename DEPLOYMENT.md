# Hosting

- Main mobile URL: https://volley-stream-widget.onrender.com/phone
- Render service: srv-dbjpchff3r2c73cp81a0
- Workspace: tea-dbbofm0ae00c739gehrg (My Workspace, explicitly selected by the owner)
- Region / plan: Ohio / Free
- Database: separate Neon Free project purple-shadow-22857436; production branch br-noisy-hill-b47r1usr
- Source: private https://github.com/AllINeedIsYou/volley-stream-widget
- Build anchor: https://github.com/render-examples/flask-hello-world (official public template; no application code is pushed there)

Render has no GitHub account integration. The former delivery repository is unavailable, so the service uses the official public Render example only as a Git clone anchor. Its application is not started. Our standalone Build Command writes render-bootstrap.py from its embedded non-secret source, then decrypts the private application bundle. The application source and release credentials remain private; no source or payload is uploaded to the template repository.

Render decrypts the bundle from BUNDLE_PART_1 through BUNDLE_PART_8 during its build using BUNDLE_KEY from its environment. DATABASE_URL, SIDEOUT_PASSWORD_HASH, COOKIE_SECURE=true, PYTHONUNBUFFERED=1, and BUNDLE_KEY are configured in Render. Never commit or print their values.

Build command: the exact standalone command in [render-build-command.txt](render-build-command.txt). It installs cryptography, writes the loader, extracts the private bundle and installs app/requirements.txt. The readable loader is [render-bootstrap.py](render-bootstrap.py). Regenerate the embedded loader if that file changes.
Start command: python bootstrap.py && exec python app/server.py --no-browser

## Updating

1. Change, test, commit and push the private source repository.
2. Package the tracked source files (use git ls-files -z to preserve UTF-8 filenames), excluding Git metadata, local state, environment files and virtual environments.
3. Generate a fresh 256-bit build key and encrypt that ZIP with AES-256-GCM. Update BUNDLE_KEY together with the payload parts. Use a fresh random 12-byte nonce and authenticated data `volley-deploy-v1`. Delivery format: nonce (12 bytes), authentication tag (16 bytes), encrypted ZIP.
4. Base64-encode the encrypted bundle and split it into parts of at most 30,000 characters. Merge BUNDLE_KEY and BUNDLE_PART_1 through BUNDLE_PART_8 into the existing Render service environment; clear unused parts by setting them to empty strings. Never publish a new runtime snapshot in the public delivery repository. The bootstrap validates the tag and archive paths during the build.
5. Git auto-deploy is disabled. Environment updates may already start a deployment: list deploys before triggering anything else to avoid duplicate runs. If changes were saved with Save only, trigger one deploy manually. Monitor that exact deployment until live, verify /healthz and the expected assets, and confirm persisted state survives.

The build key is retained in the Render secret environment. Fresh keys can be generated for releases without retrieving the previous key. Never add a key to this repository, logs or a command line. Temporary release files must be mode 0600 and removed after successful publication.

The PostgreSQL JSON snapshot contains the current match, history, revision, stable viewing key and session-signing secret. GET polls use the process cache; only changes write to PostgreSQL. Viewing responses omit undo/history. Conditional polling returns 304 for unchanged revisions. A stale writer receives 409.

Free Render instances sleep after 15 idle minutes and share 750 running hours per calendar month across the workspace (including DeathLine). There is no fixed project-expiration date. Neon Free has its own persistent-storage and compute quotas.

## Immediate controls and retry safety

The controller renders every action immediately and batches presses while an earlier save is in flight. A durable PUT includes a stable mutation ID; its last 128 IDs are retained with the snapshot, so a retry after a lost response does not apply a score twice. A conflicting controller restores the latest server snapshot and displays an explanation. Delayed polls cannot overwrite pending presses. Closing a page with unsaved changes displays the browser's leave-page confirmation.

Viewer links now use `/overlay/<viewing key>` on the same origin as the open controller; existing `/?view=overlay&read=...` links remain supported. Viewer initialization retries connectivity failures instead of presenting a demo score.

Checks: `node tests/score-sync.cjs` and `python3 tests/server-sync.py` (the latter uses a temporary local server and disposable file storage).


## Broadcast rendering

Overlay routes now serve a dedicated, dependency-free SVG page. The artwork uses the whole browser source surface with a 1080-unit viewBox, proportional fitting, solid backgrounds and heavier text. It avoids the old 270px CSS scoreboard, CSS scaling/drop-shadow layers, external web fonts and unnecessary controller code. Both the short and legacy overlay URLs remain supported. New copied links include v=3 to force mobile sources to load the updated page.

The source now fills its browser surface. Add or refresh the source and size the entire layer down to the intended on-stream dimensions. The app cannot override Streamlabs' capture resolution or stream encoding. Recommended source dimensions when configurable: 1920×925 for an active match with title; use proportional resizing. Long names wrap inside the scoreboard and finished matches have a taller winner footer.

Validation: node tests/overlay-renderer.cjs; python3 tests/server-sync.py; browser rendering checked at 1280×720 and 432×244, including long names and winners.

## Overlay form factors and timeout clock

The connection page offers vertical and horizontal sources. The horizontal source follows concept 1 (a single strip with central point tiles), selected by format=horizontal in the copied URL. The default and unrecognized format values use the existing vertical layout. Each source's URL determines its format; the controller remembers the selector in local browser storage without changing match data or other sources. Vertical links use v=4; horizontal source links use v=5.

Both overlays display an active timeout using the team's color, name, 00:30 countdown and a decreasing progress bar. The horizontal artwork reserves a fixed 1920×240 viewBox for normal play, active/expired timeout, and winners, so the source does not jump or resize. The clock uses the original absolute expiry time; only its SVG label and progress width update at 100ms intervals, independently of network polling. The horizontal team panels also show two used-timeout marks and six substitution marks.

Validated using an isolated match: selector persists after reload, generated horizontal link opens, timeout counts down and returns to the party footer without changing the viewBox, and live score writes are unaffected. Current server auth/storage tests, score-sync tests and overlay renderer tests pass.


## Streamlabs Mobile thin source frames

Horizontal sources fill both axes of the browser texture using preserveAspectRatio=none. The artwork has a native 1920×240 (8:1) frame matching a full-width narrow source strip. This avoids the previous meet scaling: in a 1920×96 offscreen WebView, the old 1600×324 artwork occupied only about 474 pixels of width before scene scaling. The new source occupies all 1920 pixels and is mapped to the 8:1 frame by the editor. Do not restore meet fitting for the mobile source.

The connection page's Open button adds preview=1 for horizontal sources. That view uses proportional fitting for a regular browser window. The copied source URL omits preview. Existing horizontal links also receive the new source behavior after a page refresh; the version change helps reload cached pages. Vertical geometry is unchanged.

For diagnosing captures without guessing, horizontal sources send only viewport dimensions, device-pixel ratio, visual viewport dimensions/scale and renderer version to /api/overlay-metrics. The viewing key authorizes the request via a header; it is never logged. No match data, IP address, raw user agent, or personal data is included in the diagnostic message. The server retains only the last geometry in process memory and emits a sanitized geometry log when it changes. Preview pages do not report geometry. Metrics requests do not change match state.

Validation included an isolated 1920×96 iframe capture mapped to an 8:1 scene frame, reproducing the earlier narrow-left output and verifying full width with the new source. The owner confirmed that the 8:1 source fills the intended strip correctly on the phone.


## Capture quality, version 6

Both source links now use v=6. Geometry and form-factor behavior remain unchanged. The overlay bundles an OFL-licensed Roboto Condensed ExtraBold (800) Latin/Cyrillic WOFF2 face, preloaded from the same origin; no third-party font service is required. Names, points, metadata and substitution marks have been enlarged or strengthened. Rectangles snap to the output pixel grid. Name fitting changes the natural font size rather than squeezing glyphs with SVG textLength, and refits after the actual font loads. The source-only viewport locks page zoom and disables text autosizing; the controller remains freely zoomable. Horizontal SVG dimensions are percentages to avoid its 1920-unit artwork setting an intrinsic desktop layout width in Android WebView.

Do not confuse vector artwork dimensions with the native capture buffer resolution. Actual phone diagnostics for v5 showed width=640, height=72–117, devicePixelRatio=2.75 and visualScale=0.364. Their product suggests roughly a 640-pixel-wide captured surface, subsequently enlarged by the scene. The site can improve typography and avoid an extra page zoom; it cannot force Streamlabs Mobile to allocate a 1920-pixel buffer or change stream encoding. Native-resolution quality at full scene width requires a sufficiently high-resolution capture in the streaming application. Increasing SVG viewBox or adding a high-resolution canvas alone cannot recover detail after the app captures a small bitmap.

Geometry diagnostics now cover both formats; version is 6. No new match data or personal information is collected. Source/frame sizing, keys, persistence, controller behavior and existing links are retained. Browser checks compare both formats at 640px capture width and cover real font loading, bounds, long team names, timeout and winner states. On-device capture improvement after this update still needs confirmation; do not claim pixel-perfect phone output based only on desktop screenshots.


## Restore full-width horizontal source, version 8

At the owner's explicit request, the compact 960×240 single-layer change was reverted. Horizontal artwork is restored exactly to the previous 1920×240 (8:1) v6 layout, including typography, substitutions, timeout and winner behavior. The compact connection-page label and sizing note were removed. Horizontal copied links use v=8 to reload cached mobile sources; vertical links stay v=6. Existing viewing keys and match state are unchanged.


## Larger horizontal elements, version 9

At the owner's request, the full-width 1920×240 horizontal form is retained while its contents are enlarged. Single-line team names 52→64, two-line names 36→44, points 116→140 (three-digit 90→108), set counts 42→62, substitutions 28→42, timeout captions 24→36, timeout circles r10→r16, substitution bars 24×6→32×10, title 22→32 and party footer 28→38. Main rows use more of the existing frame; viewBox and source aspect remain 8:1. Winner text and active timeout labels/clocks are enlarged too. A dedicated large option in timeoutStrip applies only to horizontal sources; vertical output is byte-identical to v8 for normal, timeout, winner and long-name cases.

Horizontal copied links use v=9; vertical links stay v=6. Browser checks at 640×80 cover ordinary play, active timeout, winner crowns, 36-character team names, long tournament titles and three-digit scores. Renderer behavior checks pass. No capture-resolution increase is claimed; the goal is larger character shapes and indicators inside the same source surface.


## Team colors, split substitutions and deciding-set sides, version 10

Settings and New Match now expose team colors (native picker and four presets). Colors persist with the match and are used by both overlays. Point and clock text automatically switches between white and dark ink according to the background; dark team markers receive a light outline.

The state now stores ordinary substitutions in substitutions[team] and return substitutions in reverseSubstitutions[team], each 0–3 per set. Each team has two independent correction/add controls in the phone controller. Both overlays remove the substitution caption and render an upper row of three ordinary-substitution circles plus a lower row of three return-substitution circles. Vertical sources also have two used-timeout circles per team, matching horizontal behavior. Finish/new/undo, side changes and archives preserve or reset both counters consistently.

On startup, legacy totals are migrated without losing their sum: the first three become ordinary substitutions, the remainder return substitutions. Undo and archived matches are migrated too. The old records did not contain category information. Migration uses a revision-checked save and reloads on a concurrent write, preserving live scores and viewing/session keys.

The decidingSwitched flag records the once-only fifth-set changeover when either team first reaches eight points (sets 2:2). The controller switches immediately; the server also enforces the threshold for older open controllers without double-applying a client switch. The flag survives reloads and corrections; Undo restores the point, orientation and flag together. A new set/match resets the flag. A legacy deciding set already at/past eight preserves its current orientation and is treated as already changed over.

Both copied source links now use v=10. Reload the controller after deployment and refresh/copy the source link to load the new rules and circles. No match reset is needed. Checks: node tests/match-rules.cjs, node tests/score-sync.cjs, node tests/overlay-renderer.cjs and python3 tests/server-sync.py; local phone UI tested at 320px and 432px, including preset-color saving, 3+3 limits, correction, undo, immediate 8-point changeover and reload persistence.


## Earlier publication blocker on 2026-11-03 (resolved below)

Version 10 source is committed as bd0d32c and its checks pass, but the hosted service still runs version 9 (dep-dbkfb99srm7s738a08b0). The delivery repository AllINeedIsYou/volley-stream-widget-deploy is no longer accessible: anonymous GitHub metadata, connected GitHub metadata and authenticated git ls-remote all return not found. Render environment updates fail before deployment with a GitHub repository 1442172231 not-found error; no new deploy was started. The private application repository remains private.

Do not recreate a public repository or expose private source to work around this. A possible recovery is to use Render's existing retained build: update Start Command to run its existing bootstrap.py before exec python app/server.py --no-browser, then save the new private bundle variables with Save and deploy (reuse existing build, not rebuild). Validate this in the Dashboard before treating it as active; it has not been applied yet. The official environment-variable guide documents Save and deploy as redeploying the existing build with updated variables.

Dashboard authentication is pending. Automatic browser approval denied Google Sign-In because the account was unspecified. The owner was asked to sign into Render directly or specify the Google account and explicitly authorize sign-in. Do not bypass that denial through another login surface. Resume publication once authorization arrives, monitor the exact resulting deploy to live, then compare the current match against the pre-deploy snapshot and check both source formats.


## Controller-only substitutions and title color, version 11

The owner revised the substitution presentation: both ordinary/return counters remain 0–3 in the controller, but all substitution circles and counts are removed from both SVG overlays and the legacy hall board. Only the two timeout indicators per team remain on screen. Earlier v10 descriptions of broadcast substitution rows are superseded. The one-time fifth-set changeover and team-color settings are retained.

A separate tournamentColor field now controls the tournament-title plaque (for example МССИ) in all viewers. Settings/New Match offer the same native color input and four presets; text contrast changes automatically. Legacy active matches, undo entries and archives default to the previous #d4f891. The field persists through settings, new matches, undo and server restarts, and the API requires a six-digit hex color. Both copied source links use v=11.

The owner has signed into Render in Safari and handed the Dashboard back. Publication can now continue through that authorized session. Automated engine, synchronization, overlay and server checks pass. The browser's local v11 preview request was declined, so do not retry it on another port/browser; verify the authorized public deployment instead.


## Successful v11 publication, 2026-11-03

The hosting recovery is complete. Deployment dep-dbkmfi8u01pc73dnmccg went live at 04:49:54 UTC with private application source c3492bd. The Dashboard shows the public anchor commit facfc73c44b35d00bb1f72e8986f0ea47cab0755; that identifies the clone anchor, not the private application version. The private source repository remains private.

Recovery used the owner's authenticated Safari session to save the bootstrap start command and standalone build command, then select the official Render example as the accessible clone anchor. Once that source was valid, the connector could merge the v11 encrypted bundle variables and deploy normally. Native accessibility setValue on the Dashboard's custom environment editors changed visible text without committing React editor state, so use the environment connector for releases rather than trusting those editor values.

After deployment, /healthz returned ok, app.js generated v=11 links, and overlay-renderer.js contained tournamentColor with no substitution renderer. The read API exposed reverseSubstitutions and tournamentColor. The owner's current match “тест 4” survived publication: sets [0,3], points [0,25], ended, revision 499. No score restoration or reset was performed. Engine, synchronization, SVG renderer and server checks passed before publication. Reload the controller and refresh the browser sources, or copy the current links from Connection.


## Match history and rally statistics, 2026-11-07

The history screen opens a match-details dialog with final set score, every set score, per-set and match-total substitutions, return substitutions and timeout counts. Each +1 records the winning team in a per-set rally log; every rally is retained throughout the match, including deuce and all five sets. The graph covers the entire selected set and an expandable list shows the winner and cumulative score after each recorded rally. There is no 50-rally cap. Minus removes that team's most recent recorded point (or corrects its untracked baseline); Undo restores the exact log. Side swaps do not change team identity in statistics.

setStats captures a completed set before counters reset. rallies and rallyStart describe the current set, with rallyStart preserving the unknown baseline of an existing game. Legacy completed sets have null statistics and display unavailable values rather than invented counters or order. The migration covers archives, undo entries and deletion recovery, uses the existing revision-checked save and keeps live match points and access keys. Read-only overlays omit the statistics payload.

Individual/all saved-match deletion preserves the active game and can be reversed with Restore deleted in History. Only the latest deletion recovery is retained; creating a new match clears Undo as before. Deletions use the same ordered, idempotent state save as score actions. Server validation bounds rally logs to the existing 999-points-per-team limit, checks cumulative scores and validates archived/statistical snapshots.

Validation: tests/history-stats.cjs covers a full 3:2 match, 62 rallies, corrections, undo, totals, legacy gaps, deletion/recovery and HTML escaping. tests/server-sync.py covers API validation, history deletion/restoration, idempotent retry, read-only payload filtering, packaged viewer assets and restart persistence. Existing score-sync, match-rules and SVG checks pass.

Published private application source eda65fc in live deploy dep-dbn89rm7bikc73al42bg at 2026-11-07 01:55:34 UTC. /healthz passed; history.js, engine.js, app.js and style.css matched the committed files byte-for-byte. Migration advanced revision 525 to 526 and preserved МССИ, teams МГУТУ/РХТУ, points [1,2] and sets [0,0]. All six saved matches remained present. Read-only browser verification at 390×844 covered history cards, the clear-history prompt (cancelled), a five-set archive, fifth-set selection, and unavailable legacy counters. No live points or history entries were changed during UI verification.


## Deletion dialog viewport fix, 2026-11-07

The deletion dialog's 440px ID-specific max-width overrode the shared 94vw limit and overflowed the 390px phone iframe. Its width and maximum width now both respect the viewport with 12px edge margins. Headings and descriptions wrap, the action row uses two shrinkable equal columns, and short viewports scroll vertically within the dialog. No history or score behavior changes.

Published source 7441dcf via live deploy dep-dbn8bum417fc73dqjs10. The hosted stylesheet matches the commit and health checks pass. Browser geometry checks confirmed the dialog is 366px wide at a 390px viewport and 296px wide at 320px; both buttons are visible, the dialog fits vertically, and there is no horizontal overflow. The confirmation prompt was cancelled without deleting any data.


## Third overlay style: text only, 2026-11-07

Connection now offers Без фона in addition to the two existing formats. It is remembered per browser and copied as format=transparent; source links use v=12. Legacy/unknown format parameters still use vertical. All source geometry reports use renderer version 12. The existing horizontal and vertical artwork is unchanged.

The new style uses a fixed 1080×440 vertical SVG frame in every state. Normal play displays only team names, set scores and points, with no tournament title, row tiles, colored panels, set-number/target footer, timeout counters, substitution graphics, raster assets or background shapes. Large extra-bold glyphs have a dark stroke; unreasonably dark team colors use white ink for readability over video. Names keep natural proportions and fit the available width after the local font loads.

An active timeout temporarily adds a text-only team label and 30-second countdown. The countdown updater accepts a missing progress bar, preserving the other formats' existing progress indicators. It returns to ordinary text at expiry. The winner receives the existing crown motif and a Победители label; an ended match cannot show a stale timer. Side swaps, team renaming/colors and both score columns read the same live state. Fixed source dimensions prevent resizes during timer/winner transitions.

Checks: existing SVG checks plus tests for absent background rectangles/circles, no title/footer/counters, timer tick/expiry without a progress element, winner priority, side changes, dark-color readability, large scores, escaping and stable frame geometry. No server or match-history schema changes.

Published application source 0d95f4a through live deploy dep-dbn8igvf3r2c73ftngb0 at 2026-11-07 02:14:08 UTC. Hosted overlay-renderer.js, overlay-view.js, app.js and style.css matched the release, and /healthz passed. Current match remained revision 609, points [19,25], sets [0,3], ended. Browser checks confirmed all three source choices on a 390px phone layout, remembered transparent selection after reload, and the generated v=12&format=transparent source URL. The live winner source had zero rects/timeout-dot groups, transparent root/body computed backgrounds, a crown and the РХТУ winner caption; all text stayed inside the source frame. The match was not modified during visual verification. Timeout lifecycle and ordinary-play cases were verified by the isolated renderer tests.


## Transparent source right-edge fitting, version 13

The owner's small upper-right source exposed unused horizontal space from xMinYMin meet fitting. Actual phone diagnostics showed capture sizes 640×240, 640×207, 640×250 and 631×215; decreasing height made the artwork narrower while the unused space stayed on the right. The text-only format now uses xMaxYMin meet (or YMax for bottom placement). Its point and timeout-clock anchors move from 1050 to 1072, leaving three SVG units beyond the 10-unit score outline. Text remains proportionally scaled without stretching, and timer/winner frames stay 1080×440.

At the owner’s follow-up request, the same right-edge attachment also covers the regular vertical source (normal and winner frames). A shared aspectRatio helper preserves top/bottom positioning and horizontal source/preview behavior. Copied source URLs and geometry reports use v13 so phone sources can refresh the script. Geometry checks cover the real capture sizes, narrower 640×100 and 320×80 frames, and 1280×720, with an outlined score-edge gap below four screen pixels. Existing overlay checks and timer/winner behavior pass. No match state or source format selection is changed by the release.

Published application source c13bbc0 in live deploy dep-dbn8nqu417fc73drloeg at 2026-11-07 02:25:19 UTC. Hosted renderer/view/controller assets matched the release, /healthz passed, and match revision 609, points [19,25], sets [0,3] remained unchanged. Browser reproduction measured the old text bounding-box gap as 67.27px at 640×240 and 146.02px at 640×207. With v13 it measured 4.36px and 3.76px respectively (the dark outline extends further, leaving about 1–2px of actual edge clearance). Standard vertical and horizontal painted-frame edges both reached x=640 at both capture heights; horizontal retained preserveAspectRatio=none. The controller generated a v=13&format=transparent source after reload. Preview tabs and temporary viewport overrides were cleaned up; no score or history actions were performed.


## Readable standard layouts and crown placement, version 14

The owner approved the text-only geometry and requested larger standard-vertical labels/markers with a smaller footer, plus a horizontal strip without vertical squashing. Actual mobile diagnostics showed horizontal captures of 640×42 and 640×58: the old preserveAspectRatio=none squeezed a 1920×240 drawing into those ratios. V14 removes non-uniform scaling. horizontalHeight uses the actual capture ratio to reflow into a 1920×126 to 1920×240 SVG, with a compact arrangement for thin sources and proportional right-edge fitting. Resize redraws the horizontal composition; this is layout reflow, not a transformed low-resolution bitmap. The width remains filled at the observed 42/58px captures. Extremely thin sources below the 126-unit minimum fit proportionally at the right edge.

The regular vertical frame now has a 56-unit title, two 200-unit rows and a fixed 64-unit footer (1080×520 with title). Normal play, timeout and completed matches use the same frame and footer height. Names increase from 54 to 84 units, set counts from 52 to 84, timeout captions from 28 to 40 and circles from radius 14 to 20; long names wrap. Point tiles are wider and point digits increase to 156. The completed-match footer is a single compact row with status and winner name instead of the previous 148-unit panel.

Standard vertical and horizontal winner crowns sit below the team name. The full-size crown increases to scale 4.2; the compact horizontal crown uses scale 2.5 with uniform rendering, giving a larger on-screen crown than the old vertically compressed source. The text-only style changes only the requested crown: scale 3.8, immediately after the actual measured last name line. Font fitting and font-load completion reposition it, so a short name no longer leaves the crown at a distant fixed column. Other text-only geometry, scores, typography and transparency are unchanged (compared against v13 for normal, timeout and winner states after excluding the crown).

Copied links and geometry reports use v14. Renderer checks cover responsive 42/58px sources, fixed standard-vertical normal/timeout/winner dimensions, larger labels, timeout expiry and progress, side changes, long names, color contrast, safe text and measured crown placement. No match state or history schema changes.

The ordinary browser UI enforces a minimum viewport height greater than the real 42/58px phone capture. For deterministic visual QA, preview=1 optionally accepts captureHeight (40–8192) as the horizontal layout input while the screenshot clips the resulting top strip. Actual sources ignore this parameter, generated source links never include it, and no match state is changed.

Published final application source 89c4b15 in live deploy dep-dbn9791srm7s738ogbgg at 2026-11-07 02:58:23 UTC. Hosted renderer, viewer and controller matched the release; /healthz passed. Revision 609, points [19,25] and sets [0,3] remained unchanged. Browser verification showed the regular vertical 1080×520 frame with 84-unit team names/set scores, 40-unit timeout captions, radius-20 dots, under-name crown and single compact footer. Exact 640×42 and 640×58 capture previews produced 1920×126 and 1920×174 horizontal viewBoxes with proportional fitting; PNGs were clipped to the real capture strip. The transparent frame remained 1080×440 with rgba(0,0,0,0) background and its scale-3.8 crown following РХТУ with a 15px gap at the checked viewport. The controller generated v=14 source links. Preview tabs/viewport overrides were cleared, all score/history data was left untouched, and the source repository stayed private.


## Native source scaling, version 15

The owner clarified that the screenshots are examples of arbitrary corner resizing, not target capture presets. Reference inspection of https://plotik.net/strm?chan=99 showed a natural-height HTML table at 99% width with fixed text sizing and no viewport-height fitting. V15 standard sources use a natural-flow HTML/CSS scoreboard instead of a full-viewport SVG. The source container is absolutely positioned at the document top, with intrinsic height; it does not use vh, SVG viewBox fitting, CSS transforms or height-based branches. All native dimensions derive from one width unit (0.15625vw), so width changes scale fonts, padding, circles, point cells and crowns by the same factor. Height-only changes do not change markup or component dimensions.

The vertical native card is 640×196 at a 640px page width, including title, two rows and a stable status row; the horizontal card is 640×82. Text remains real DOM text and does not undergo non-uniform SVG scaling. Crowns stay below names in both native styles. Counters, colors, order, winner, timeout clock and progress use the same match state. The text-only SVG and its successful scaling/crown geometry are unchanged.

Native rendering is selected for ordinary source links with v>=15; old links retain the previous SVG path for compatibility while the owner changes the source URL. The controller copies v15. New assets are included in the downloadable kit. Tests/native-overlay.cjs covers invariant output for different capture rectangles, one-unit CSS sizing, no height fitting/scale transforms, score/count/timeout fields, winner and clock/progress updates. Existing SVG/transparent checks and server package/auth tests pass. Browser/mobile-streaming integration must be reported separately; desktop screenshot dimensions alone do not prove the phone compositor's behavior.


Published application source d866038 in live deploy dep-dbn9jb2jnfac73bo9j00 at 2026-11-07 03:24:06 UTC. Health returned 200, and native-overlay.js, overlay-renderer.js, overlay-view.js, overlay.css, overlay.html and app.js matched the committed release byte-for-byte. Live match stayed revision 609, points [19,25], sets [0,3], ended. No score or history writes were performed.

Browser measurements at widths 320/640/960 showed vertical cards 320×98 / 640×196 / 960×294, name fonts 15/30/45px and point fonts 30/60/90px. Horizontal cards were 320×41 / 640×82 / 960×123, names 12/24/36px and points 22/44/66px. Changing only viewport height from 240 to 720 at width 640 left both card dimensions and fonts identical. These measurements confirm uniform document scaling; they do not certify Streamlabs Mobile's texture capture. The owner was given the published v15 source for a corner-resize phone test. Controller Connection was verified to generate v15 links. Screenshots are saved in the workspace outputs/native-vertical-v15.jpg and outputs/native-horizontal-v15.jpg.


## Narrower vertical composition, v15 follow-up

After confirming corner resizing looked good, the owner requested moving team names right toward the score and narrowing the vertical artwork instead of moving timeout markers left. The vertical design width is now 480 units (previously 640), with the same 196-unit height, font sizes and score-column sizes in design units. The whole card still uses a single width-derived scale; names align right and their timeout/crown row aligns to the same edge. Horizontal and text-only compositions are unchanged. Existing v15 links receive this stylesheet update after reload.

Published source 6ec8a6b in live deploy dep-dbn9lgnf3r2c7380qne0 at 2026-11-07 03:28:38 UTC. Hosted CSS matches, health is 200 and match revision 609/points [19,25]/sets [0,3] is preserved. Browser confirms a 480×196 card, right-aligned 30px names and the timeout row against the same right edge. At widths 320/640 card heights are 130.664/261.328 and names 20/40px, preserving the single uniform scale. Screenshot: outputs/vertical-narrow-v15.jpg.


The owner clarified that the remaining blank area was still too wide. Keep the right-aligned names and reduce only the vertical design width again, from 480 to 340 units (640 originally). Point/set columns and fonts retain their design-unit sizes; the name panel's inner width drops from 326 to 186 units. Eight-unit side padding keeps the winner crown plus timeout row inside the narrower name panel. The single uniform width scale is unchanged.

Published source 2d2c74d via live deploy dep-dbn9mhou01pc73c4h8ag at 2026-11-07 03:31:16 UTC. Hosted CSS matches and health passed. Browser verified the 340×196 composition, right-aligned 30px names and no overflow in either 186-unit metadata row, including the winning team's timeout markers and crown. Screenshot: outputs/vertical-tight-v15.jpg.


## Whole-card containment after real mobile clipping

The user's Streamlabs screenshots disproved the width-only assumption: browser surfaces are cropped to the layer height. Diagnostics recorded horizontal 640×51/66 and vertical 640×136/191/249 captures. The native renderer now computes one scale as min(layerWidth/designWidth, layerHeight/designHeight), rounded down to 1/4096 to avoid edge overflow. That same CSS unit sizes every glyph, column, row, crown and timeout marker. The fixed source container fills the actual layer; the complete card fits inside it, anchored right. It does not crop, stretch individual axes, change composition at breakpoints, or use a transformed bitmap. Resizing either direction recomputes the same whole-card fit. The successful text-only SVG is unchanged.

Vertical retains the 340×196 compact composition with left-aligned names; horizontal is 640×82. With title hidden their design heights are 172/68 respectively. Normal play, timeout and winner states keep identical outer dimensions. In a layer with a different aspect ratio the unused area is transparent, which is necessary to retain the full drawing without distortion. Existing v15 links receive the fix after reloading.

Native tests now verify containment, equal X/Y scale and proportional corner resizes in the actual short capture dimensions as well as screenshot-sized rectangles, for all states with/without title. An unlinked read-only overlay-fit-check.html accepts a read key and embeds actual 51/66/136/249px-high browser frames for visual verification; it never changes the match.


Published source 8c60de1 in live deploy dep-dbn9s7gu01pc73c51k0g at 2026-11-07 03:42:57 UTC. Native renderer, stylesheet, viewer and read-only frame harness match the release; health is 200. Match remains revision 609, points [19,25], sets [0,3]. Browser verification used real iframe capture sizes, avoiding the top-level browser minimum height: horizontal 640×51 produced card 397.969×50.977, horizontal 640×66 produced 515×65.984; vertical 640×136 produced 235.906×135.977, 640×249 produced 431.883×248.953 and 320×124 produced 215.070×123.969. Every full card and footer was within the layer bounds. Direct corner-style doubling 340×196 → 680×392 → 340×196 doubled and restored card dimensions, names (30→60→30px), points (60→120→60px), set counts (32→64→32px) and dots (15→30→15px). Saved screenshot outputs/overlay-contained-frames.jpg shows the five short frames. Phone compositor confirmation remains separate from these browser tests. Temporary viewport override and test tab were cleaned up, and the user's existing overlay tab was refreshed to the new release.


## Small vertical spacing adjustment

At the owner's request, increase the vertical design width from 340 to 370 units, adding 30 units to the team-information area so names and right-aligned timeout markers have more room. Height remains 196 with title / 172 without; text, point and set sizes are unchanged in design units. The same whole-card containment and single uniform scale remain active. Horizontal and text-only formats are unchanged.


The owner requested one more small spacing increase: vertical design width is now 400 units, up from 370. Only the team-information area gains those 30 units; design height, font sizes, score columns and uniform whole-card containment are preserved.


## Restore the owner's previous full-width horizontal strip

The owner approved the current 400-unit vertical and text-only styles and explicitly selected the old long horizontal strip from before the native-rendering rewrite. Horizontal sources now use the existing v14 SVG renderer again, including its thin-source composition and full-width 1920-unit frame. This is a format-specific routing change only: native vertical sizing/alignment/containment, text-only geometry, match data, colors and timeout behavior remain unchanged. Existing v15 horizontal URLs pick up the restored renderer after reload, with no new viewing key needed.

Published source a899f09 in live deploy dep-dbna3as9v7es73c69qsg at 2026-11-07 03:58:07 UTC. Health and hosted assets passed. Native renderer, stylesheet and SVG renderer match the previously approved release byte-for-byte; only viewer routing changed. Browser confirmed horizontal SVG viewBoxes 1920×153 and 1920×198 occupying the complete 640×51 and 640×66 source surfaces with proportional fitting. Vertical stays native 400×196 with left-aligned names. Screenshot: outputs/horizontal-restored.jpg. Test viewport and temporary tab were cleaned up.


## History selector placement, 2026-11-08

Move the По партиям heading and set-selector buttons below the whole-match totals and their legacy-data note, directly above the selected set's heading and statistics table. Only the history details template order changes; selection behavior, calculations, match records and all overlay formats are unchanged.

Published source ea6c8c6 through live deploy dep-dboar567bikc738e0dqg at 2026-11-08 17:13:36 UTC. Hosted history.js matches and health passed. Read-only browser verification of the current Северный/SV1 3:0 match confirmed the order: whole-match totals → По партиям selector → 1-я партия statistics. No match/history records were changed. Screenshot: outputs/history-set-selector-moved.jpg.
