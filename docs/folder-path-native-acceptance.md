# Native Spotlight folder-path acceptance (standalone)

The fixture exercises the installed Spotlight new-tab page using real Chrome bookmarks and input. It does not exercise the overlay, the Ctrl+T/browser address bar path, Helium, or paired Arcify management. A regular build, package verification, older generic e2e result, or Headless Shell with mocked APIs does not satisfy this gate.

## Exact clean inputs

Use an authorized, owned GitHub-hosted `ubuntu-24.04` disposable job. Check out the exact QA head and its first parent (`fetch-depth: 2` or greater), package candidate `83d59b97a1862cf41176ba05ecca40147be45351`. Separately check out the owner Arcify helper source at `e450979184b35a3ac7e2353595e441e14bad5755`, with no persisted checkout credentials. It supplies only two byte-locked test helpers; **do not install Arcify**. Set `ARCIFY_QA_ROOT` to that separate absolute checkout path (not inside the Spotlight checkout). Set `SPOTLIGHT_QA_HEAD` to the authorized full Spotlight QA SHA, not an unpinned ref.

Use Node 22.12+ and the preinstalled Google Chrome stable package at `/opt/google/chrome/chrome` with its existing namespace sandbox. Do not supply an alternate executable, use sudo, install or change OS policy, alter security flags, or reuse any profile. [Chrome's current stable testing guidance](https://developer.chrome.com/blog/extension-news-june-2025#removing-the-load-extension-flag) explains why command-line `--load-extension` is not this gate. The fixture uses [Puppeteer's supported extension installer](https://pptr.dev/guides/chrome-extensions), after enabling developer mode through the normal UI in the disposable profile.

In the Spotlight checkout, with the native job's overall timeout at least 5 minutes:

```sh
set -eu
: "${SPOTLIGHT_QA_HEAD:?Set to the exact authorized QA head SHA}"
: "${ARCIFY_QA_ROOT:?Set to the independently checked-out owner helper directory}"
test "$(git rev-parse HEAD)" = "$SPOTLIGHT_QA_HEAD"
PUPPETEER_SKIP_DOWNLOAD=true npm ci
node --test test/native/folder-path-observations.test.mjs
npm run build
npm run zip
mkdir -p test-results/folder-path-refresh
GITHUB_SHA="$SPOTLIGHT_QA_HEAD" python3 scripts/verify-package.py arcify-spotlight.zip dist manifest.json \
  > test-results/folder-path-refresh/verified-package.json
CI=true xvfb-run --auto-servernum node test/native/spotlight-folder-path-hosted.mjs
```

Preserve only `test-results/folder-path-refresh/receipt.json` and standard CI output. It must have schema `spotlight-folder-path-native-v1`, `status: passed`, exact QA/product/helper commits, verified package SHA, actual sandbox proof, mode `standalone-newtab`, and all five phase observations. Missing sandbox or package proof, an unexpected Arcify peer, profile/setup errors and failing assertions are not a pass. The test never needs real bookmark/tab data. Optional HTTPS autocomplete is blocked at the browser protocol in the actual Spotlight worker and new-tab page, not mocked; that observer stays attached, so this is not a worker suspension or reload test.

## What must happen in the installed package

1. Search for the synthetic folder, choose the exact work-path row, and advance keyboard focus from the default Back button to Parent. Observe the original DOM nodes and any blur, even if focus later returns. The query is hidden in browse mode; it is **not** expected to retain focus while the dialog is open.
2. Rename that same bookmark ID from a separate extension-origin tab through Chrome bookmarks while the product panel remains visible. Wait for the exact full breadcrumb and accessible name; the preexisting panel, query input, focused button, and distinct child must all survive.
3. Move that exact ID into the destination that already has another folder with the same title. Prove from Chrome readback that both now have the same parent and title but different IDs and child IDs. The on-screen path and exact original controls must update without taking the other folder's child or opening/closing a tab.
4. Use the same still-focused Parent button by pressing Enter. It must navigate to the new parent rather than the old path; both same-name children must now be visible there. Escape must restore the exact starting search string and focus its input.

If a paired claim is needed, this result is insufficient. Pairing must reach a healthy handshake with the exact Arcify artifact; a separate test must verify actual Arcify Space-scoped management and compare changes emitted by the real paired writer. The paired folder fixture in the Arcify repo exercises create/rename/delete and managed cross-Space move, not this passive live-focus scenario on this exact Spotlight build. Do not substitute either result for fresh Helium evidence.
