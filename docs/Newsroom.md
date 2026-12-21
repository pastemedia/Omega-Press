# Folio Press 5.0 newsroom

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

The server checks changes on save. Some controls remain visible to roles whose writes are restricted. If permission is denied, save a local copy and contact the desk. Team mode polls roughly every second while idle. Transient connection failures retry while the issue stays open. Desktop recovery stores unsaved work locally. After a restart, reconcile recovered edits before joining again. This is not a persistent offline sync queue.

## Optional SQLite revision history

Add a top-level `"database": "C:/FolioServer/Thursday.sqlite"` setting beside `"file"` in the server JSON. Use a separate local database per issue. Do not put SQLite files on a shared drive. The first launch imports the issue file. Keep this valid seed available on restart. Subsequent saves go to SQLite. The initial issue file stays unchanged. Run only one service per database.

The revisions table records IDs, UTC save times, author and full or incremental JSON data. Revision 1 and every twentieth save after it contain the whole issue. Other rows hold changed pages, changed assets and issue metadata. Revision data has no automatic expiry. Monitor disk space. Back up with SQLite backup tools or stop the server and copy the database and any WAL files together.

To restore, stop the service, inspect the revisions table and use the repository recovery tool from the project root.

```sh
node restore.cjs Thursday.sqlite 12 recovered.newspaper
```

Choose an unused destination. Review the recovered issue locally and start a new edition with a fresh database. Retain the original for audit. The recovery tool expects ledger.cjs under app/.
