// Explicit, operator-run handoff. Opening an issue never makes a remote write.
const fs = require("node:fs");
const { createHash } = require("node:crypto");
function prepare(data, env) {
  const need = (k) => {
    if (!env[k]?.trim()) throw Error("Missing " + k);
    return env[k].trim();
  };
  const number = (k) => {
    const v = need(k);
    if (!/^\d+$/.test(v)) throw Error("Invalid " + k);
    return v;
  };
  switch (data.kind) {
    case "folio-story": {
      if (!data.title?.trim() || !data.content?.trim())
        throw Error("Empty story");
      const base = new URL(need("FOLIO_WP_URL"));
      if (
        base.protocol !== "https:" ||
        base.username ||
        base.password ||
        base.search ||
        base.hash
      )
        throw Error("Set the WordPress HTTPS site base");
      const url = base.href.replace(/\/$/, "") + "/wp-json/wp/v2/posts";
      const clean = (s) =>
        s
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll("[", "&#91;");
      const body = {
        title: clean(data.title),
        content: clean(data.content)
          .split(/\n{2,}/)
          .map((s) => "<p>" + s.replaceAll("\n", "<br>") + "</p>")
          .join(""),
        excerpt: clean(data.excerpt || ""),
        status: "draft",
      };
      return {
        url,
        body,
        auth: () =>
          "Basic " +
          Buffer.from(
            need("FOLIO_WP_USER") + ":" + need("FOLIO_WP_APP_PASSWORD"),
          ).toString("base64"),
      };
    }
    case "folio-booking": {
      const region = need("FOLIO_ZOHO_REGION");
      if (!["in", "com", "eu", "com.au", "ca", "jp"].includes(region))
        throw Error("Unsupported Zoho region");
      if (
        !data.reference?.trim() ||
        !data.client?.trim() ||
        !Number.isFinite(data.quantity) ||
        data.quantity <= 0 ||
        !Number.isFinite(data.rate) ||
        data.rate < 0
      )
        throw Error("Check client, reference and booking dimensions");
      const url =
        "https://www.zohoapis." +
        region +
        "/books/v3/invoices?send=false&organization_id=" +
        number("FOLIO_ZOHO_ORG");
      const body = {
        customer_id: number("FOLIO_ZOHO_CUSTOMER"),
        reference_number: data.reference,
        line_items: [
          {
            item_id: number("FOLIO_ZOHO_ITEM"),
            tax_id: number("FOLIO_ZOHO_TAX"),
            quantity: data.quantity,
            rate: data.rate,
            description: [
              data.issue,
              data.edition,
              data.date,
              data.reference,
            ].join(" · "),
          },
        ],
      };
      return {
        url,
        body,
        auth: () => "Zoho-oauthtoken " + need("FOLIO_ZOHO_TOKEN"),
      };
    }
    default:
      throw Error("Use a Publisher story or booking JSON file");
  }
}
async function send(request, transport = fetch) {
  const response = await transport(request.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: request.auth(),
    },
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify(request.body),
  });
  if (!response.ok) throw Error("Service returned HTTP " + response.status);
  const result = await response.json();
  if (result.status === "draft" && result.id) return result.id;
  if (
    result.code === 0 &&
    result.invoice?.status === "draft" &&
    result.invoice.invoice_id
  )
    return result.invoice.invoice_id;
  throw Error(
    "Draft status unconfirmed. Check the destination before retrying.",
  );
}
async function main(file, mode) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const req = prepare(data, process.env);
  console.log(JSON.stringify({ url: req.url, body: req.body }, null, 2));
  if (!mode) return;
  if (mode !== "--create-draft") throw Error("Only --create-draft submits");
  req.auth();
  const receipt =
    file +
    "." +
    createHash("sha256")
      .update(JSON.stringify([req.url, req.body]))
      .digest("hex")
      .slice(0, 16) +
    ".receipt";
  fs.writeFileSync(
    receipt,
    "Pending. Reconcile at the destination before retrying.",
    { flag: "wx", mode: 0o600 },
  );
  const id = await send(req);
  fs.writeFileSync(receipt, "Draft " + id);
  console.log("Draft created", id);
}
if (require.main === module)
  main(...process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
module.exports = { prepare, send };
