# Folio Press 7.0 newsroom

The optional Node.js service coordinates one issue per process. The desktop editor works offline without this service. Shared-folder mode is also available. Use a dedicated server copy of the issue. Never share that file with desktop clients through a network drive at the same time.

## Administrator setup

1. Install Node.js 24 on a trusted machine. Keep newsroom.cjs, access.cjs, shared.cjs and ledger.cjs together. In a desktop installation they are under resources/app. Back up the issue, store the server copy outside the installation directory and grant only the server account write access.
2. Provide a TLS certificate chain and private key in PEM format. The server hostname must match the certificate. Use a trusted CA or configure NODE_EXTRA_CA_CERTS with your internal CA file before launching Folio. Keep keys and configuration outside public or synced folders.
3. Run `node newsroom.cjs token` separately for each user. Send only the private token to that person over a secure channel. Put only its tokenHash in the configuration. Readers can download the full issue, including photos and bookings, but the service blocks writes. Chiefs can change the whole issue. Give access only to trusted staff.
4. Create a JSON configuration as shown below. Use absolute paths. Use a private network interface reachable by the team and restrict firewall access to their devices. The default listener is loopback. Start with `node newsroom.cjs C:/FolioServer/issue.json`.

```json
{
  "host": "192.168.1.20",
  "port": 8443,
  "cert": "C:/FolioServer/chain.pem",
  "key": "C:/FolioServer/private.pem",
  "file": "C:/FolioServer/Thursday.newspaper",
  "users": [
    {"name":"Desk", "role":"chief", "tokenHash":"REPLACE_WITH_FIRST_HASH"},
    {"name":"Proof", "role":"reader", "tokenHash":"REPLACE_WITH_SECOND_HASH"}
  ]
}
```

## Editor workflow

Save your work. Choose Studio → Team server, enter the HTTPS origin including the port, enter the private token and join. The remote issue replaces your view. The token stays in the desktop process during the session. Click the Team button to disconnect. Save As also disconnects.

Work on separate frames and coordinate structural edits. Changes sync after dialogs close, edits are applied and the cursor leaves input fields. A received change clears undo history. File mode uses conditional updates and saves the previous file as .bak. It transfers complete issues with a 256 MiB upload limit. Use an independent backup schedule.

If changes conflict, save a separate local copy, rejoin and reconcile the affected frames. Live story is optional for unformatted text. Enable it in Edit story on each computer and pause briefly for updates. The merge compares grapheme ranges. One non-overlapping change per editor can merge, including changes in the same paragraph. If edits overlap, preserve your copy before rejoining. Edits that have synced remain saved when the dialog closes. Coordinate structural and formatting changes. Every member can read all pages. Roles control writes. To revoke access, remove the account from the configuration and restart the process.

## HTTPS permissions

- A reader has download access only. All roles see the entire project, including financial details.
- A reporter can append stories for review or edit ordinary unlocked plain text in unlinked frames. Submit fresh copy to correct a submitted story.
- A sub-editor can revise the review queue and edit unapproved page layouts while preserving global settings and assets.
- An editor can also update issue settings and assets while there are no approved, sealed or printed pages.
- A chief approves copy, paginates the queue and manages locked pages. The chief can edit shared settings even when a page is locked. Limit this role to trusted staff.

The server checks changes on save. Some controls remain visible to roles whose writes are restricted. If permission is denied, save a local copy and contact the desk. Team mode polls roughly every second while idle. Transient connection failures retry while the issue stays open. Desktop recovery stores unsaved work locally. After a restart, reconcile recovered edits before joining again. Version 6 can also retain pending edits after a network error as described below.

## Optional SQLite revision history

Add a top-level `"database": "C:/FolioServer/Thursday.sqlite"` setting beside `"file"` in the server JSON. Use a separate local database per issue. Do not put SQLite files on a shared drive. The first launch imports the issue file. Keep this valid seed available on restart. Subsequent saves go to SQLite. The initial issue file stays unchanged. Run only one service per database.

The revisions table records IDs, UTC save times, author and full or incremental JSON data. Revision 1 and every twentieth save after it contain the whole issue. Other rows hold changed pages, changed assets and issue metadata. Revision data has no automatic expiry. Monitor disk space. Back up with SQLite backup tools or stop the server and copy the database and any WAL files together.

To restore, stop the service, inspect the revisions table and use the repository recovery tool from the project root.

```sh
node restore.cjs Thursday.sqlite 12 recovered.newspaper
```

Choose an unused destination. Review the recovered issue locally and start a new edition with a fresh database. Retain the original for audit. The recovery tool expects ledger.cjs under app/.

## Version 6 reporter portal and WebSocket notifications

The optional Node 24 service lives in the server directory of the source archive. Install its locked dependencies and start from the project root.

```sh
npm ci --prefix server
node server/index.cjs /private/path/newsroom.json
```

Use the existing file or SQLite configuration. For multiple editions use a root object with an `editions` array of configurations. Give each one a unique `editionKey`, port and issue file. Use a separate database for each SQLite edition. Do not expose file-sharing ports or test keys publicly.

Reporters visit `https://your-host:8443/report`. Add a reporter user with `"role":"reporter","submitOnly":true` to prevent downloading the issue. Keep tokens private. The portal sends a headline and article to the review queue and records the configured reporter name. The desktop client still needs a user permitted to read the full issue. A submit-only account can observe change notifications but cannot fetch copy.

The secured WebSocket endpoint at `/events` sends change notices. On a notice the editor requests the new revision using the same HTTPS permissions, conditional writes and merge checks. Polling remains active as a fallback. Edit dialogs and dragging may defer updates. Non-overlapping plain-story edits can merge. Concurrent queue edits, layout conflicts and overlapping text changes still need reconciliation. A WebSocket notice is not a presence indicator.

If a network request fails with pending changes, the app stores the base and edited issue under the user's application data folder. Rejoining the same origin and token with the same first page offers a merge. Choosing the server copy creates a local recovery checkpoint. Keep a local backup and use the Versions panel before reconciling conflicts. Queued data and previous copies contain private article text, assets and booking information. Restrict access to the user profile. The retry file is written after a failed sync, so changes made just before a crash can still require autosave recovery.

## Central PostgreSQL storage

Set `"postgres":true` and a stable, unique `"editionKey"` per listener. Set `FOLIO_DATABASE_URL` in the server environment. Use an isolated database with a restricted service account and verified TLS for remote connections. The service creates `folio_history` on startup and imports a seed file on first use. PostgreSQL takes precedence over SQLite when enabled. The file must still exist at restart.

Each successful save stores the full issue, author, server time and revision number. Index by edition and revision. Allow for storage growth and schedule independent database backups. Do not run two listeners writing the same edition. Duplicate revision writes fail and require restarting the stale listener. Only committed revisions are audited. Unsuccessful requests, reads and every keystroke are not tracked.

For an isolated integration test, run `node team-test.cjs` to make the test certificate. Set `NODE_EXTRA_CA_CERTS=build/localhost.crt`, `FOLIO_TEST_PGHOST` and any required PostgreSQL environment variables. Run `node server/test.cjs`. It uses a unique edition in the test server's postgres database and leaves the test revisions there. Never point it at production.

## Folio Reporter for mobile

Start the optional server from server/index.cjs over trusted HTTPS with one edition per origin. Visit /report while connected, then use Install or Add to Home Screen in a supported browser. After the service worker has installed, reload once and test offline launch. The shell cache contains the form, icon and manifest. The app never caches issue or submission responses.

Save draft on device is explicit. Each browser profile and origin has one unencrypted draft slot. Restore it when reconnecting, enter a submit-only token, and submit once. Confirm delivery with the desk before retrying a failed request. Forget the saved draft after delivery. Clearing browser data removes the draft. Tokens are excluded from draft storage. Use separate browser profiles for different reporters.

The sync service now merges separate plain-text paragraphs and independent queue additions by ID. Overlapping changes in one paragraph, divergent revisions of one queue item and structural conflicts can still pause sync. Preserve a separate copy before reopening the shared edition. Live editing depends on network availability.
