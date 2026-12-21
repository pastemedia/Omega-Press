# Draft handoff from Folio 6

The desktop app writes JSON locally. The separate Node 24 command previews an API request. It submits only when you explicitly pass `--create-draft`. No account details are bundled. Keep JSON exports, local receipts and credentials private.

## WordPress

In Publisher → Publish, choose an approved or placed story. Check the copy against the latest page edits. The queue retains the submitted version. Set these environment variables in the operator's session.

- `FOLIO_WP_URL` holds the HTTPS site base, including its installation subdirectory if any.
- `FOLIO_WP_USER` and `FOLIO_WP_APP_PASSWORD` hold the account name and an application password. Use an account with the minimum necessary permissions.

Run the preview and check the destination, title, excerpt and body. The adapter escapes plain text. It does not upload media, apply categories or publish the post.

```sh
node handoff.cjs story.json
```

## Zoho Books

In Publisher → Revenue select a booking and export its JSON. Supply verified Zoho IDs. The adapter does not infer the customer or applicable GST from a client name.

- `FOLIO_ZOHO_REGION` is the API domain suffix, for example `in` for India.
- `FOLIO_ZOHO_ORG`, `FOLIO_ZOHO_CUSTOMER`, `FOLIO_ZOHO_ITEM` and `FOLIO_ZOHO_TAX` are the organisation, customer, column-centimetre service and tax IDs.
- `FOLIO_ZOHO_TOKEN` is a current OAuth access token with invoice creation permission. Keep this out of issue files and shell history.

```sh
node handoff.cjs booking.json
```

The request uses the booking reference, quantity in column-centimetres and rate. Reconcile customer, rate, currency, GST, dates and applicable limits in Zoho. This workflow requests an unsent invoice and checks the returned draft status. It does not apply payments. Creation can allocate a number or trigger configured workflows. Test in a sandbox organisation first. The local HTML form is a calculation draft, not a statutory invoice.

## Submit a reviewed request

Only an authorised operator should run this step. Replace the filename with the one just checked.

```sh
node handoff.cjs reviewed.json --create-draft
```

The CLI creates a local receipt next to the file before sending. If the response is lost or validation fails, check the destination manually before retrying. The receipt guards against repeating the same request at that path. Moving or editing the file changes this protection. A failed attempt may still have created a record.

## Omega and social publishing

Omega exports are booking JSON for manual import or reconciliation. No Omega database writes are implemented. Social output is a local PNG. WordPress and Zoho requests were tested with simulated responses. No production accounts were contacted by the tests.
