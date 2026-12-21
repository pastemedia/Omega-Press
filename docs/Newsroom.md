# Folio Press 4.0 newsroom

The optional Node.js service coordinates one issue per process. The desktop editor works offline without this service. Shared-folder mode is also available. Use a dedicated server copy of the issue. Never share that file with desktop clients through a network drive at the same time.

## Administrator setup

1. Install Node.js 24 on a trusted machine. Keep newsroom.cjs and shared.cjs together. In a desktop installation they are under resources/app. Back up the issue, store the server copy outside the installation directory and grant only the server account write access.
2. Provide a TLS certificate chain and private key in PEM format. The server hostname must match the certificate. Use a trusted CA or configure NODE_EXTRA_CA_CERTS with your internal CA file before launching Folio. Keep keys and configuration outside public or synced folders.
3. Run `node newsroom.cjs token` separately for each user. Send only the private token to that person over a secure channel. Put only its tokenHash in the configuration. Readers can download the full issue, including photos and bookings, but the service blocks writes. Editors can change the whole issue. Give access only to trusted staff.
4. Create a JSON configuration as shown below. Use absolute paths. Use a private network interface reachable by the team and restrict firewall access to their devices. The default listener is loopback. Start with `node newsroom.cjs C:/FolioServer/issue.json`.

```json
{
  "host": "192.168.1.20",
  "port": 8443,
  "cert": "C:/FolioServer/chain.pem",
  "key": "C:/FolioServer/private.pem",
  "file": "C:/FolioServer/Thursday.newspaper",
  "users": [
    {"name":"Desk", "role":"editor", "tokenHash":"REPLACE_WITH_FIRST_HASH"},
    {"name":"Proof", "role":"reader", "tokenHash":"REPLACE_WITH_SECOND_HASH"}
  ]
}
```

## Editor workflow

Save your work. Choose Studio → Team server, enter the HTTPS origin including the port, enter the private token and join. The remote issue replaces your view. The token stays in the desktop process during the session. Click the Team button to disconnect. Save As also disconnects.

Work on separate frames and coordinate structural edits. Changes sync after dialogs close, edits are applied and the cursor leaves input fields. A received change clears undo history. The service uses conditional updates and saves the previous file as .bak. It transfers complete issues with a 256 MiB upload limit. Use an independent backup schedule.

If changes conflict, save a separate local copy, rejoin and reconcile the affected frames. Live story is optional for unformatted text. Enable it in Edit story on each computer and pause briefly for updates. The merge compares grapheme ranges. One non-overlapping change per editor can merge, including changes in the same paragraph. If edits overlap, preserve your copy before rejoining. Edits that have synced remain saved when the dialog closes. Coordinate structural and formatting changes. There is no per-page access control. To revoke access, remove the account from the configuration and restart the process.
