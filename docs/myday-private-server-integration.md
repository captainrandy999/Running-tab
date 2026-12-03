# MyDay v3.16 + private server sync integration (staging)

This branch begins at the latest MyDay v3.16 main commit (December 2, 2026) and adds the private-server-sync client from the earlier experimental `myday-server-sync` branch. It **does not** replace the established phone APK or change GitHub Pages behavior.

## Preserved behavior

- Long Note dictation and multi-paragraph thoughts, editable Note/To-Do titles, saved-note editing, reminder handling, shopping and widget UI are inherited from v3.16.
- Saved Long Note contents are stored in each existing To-Do/Note `body`, already included in `running-tab-todo-v1` data and the current sync record format.
- Unsaved Long Note drafts remain **device-local**, not synchronized; explicitly save a Long Note before expecting it on another device.
- The public GitHub Pages origin continues using Google Drive OAuth/sync. The private Tailscale origin suppresses the Google sign-in gate and loads the local server sync client.
- The private sync client runs only on `harry-server.tail620f94.ts.net:8443`. Do not expose that endpoint publicly.

## Server caveats

The Node.js `private-server-sync.js` route used on the Debian machine is a **server-side service with the same filename**, and is not supplied in this Git repository; the file here is browser-side sync code. Before deployment, inspect the real Debian server route, credentials, TLS/Tailscale Serve, backup procedure and persistence. Never paste a server key or password into GitHub or chat. Verify server protocol agrees with `GET/PUT /api/sync`, revision checks and the local file schema.

## Staged acceptance checks

1. Run `node --test tests/*.test.cjs` and inspect Android build status. Workflow only publishes installable APKs from main, not staging.
2. Take verified backups of the current phone MyDay app and server sync store. Preserve the stable rollback branch `stable-myday-v3.4-pre-server-sync` and current v3.16 APK.
3. Serve this branch to a **test browser** on the Tailscale hostname and port 8443. Confirm Long Note existing text, new thoughts, title edits, shopping, reminders, local storage and widget fields.
4. Check sync in both directions using sample records on two devices, including concurrent edits, deletion conflicts and offline edits. Unsaved drafts must remain device-local.
5. Only after passing these checks, change the Android WebView origin to the private app through a separately reviewed APK change. Preserve Android package ID and signing certificate; avoid changing installed origin without an explicit one-time data transfer plan because WebView localStorage is origin-scoped.

This is an integration **candidate**, not a claim that the phone is currently syncing with the server. Do not merge or deploy automatically.
