const { prepare, send } = require("./handoff.cjs"),
  assert = require("node:assert/strict");
const test = async () => {
  const booking = {
    kind: "folio-booking",
    issue: "Test",
    date: "2026-12-01",
    client: "Test",
    reference: "A",
    quantity: 12,
    rate: 80,
  };
  const zoho = prepare(booking, {
    FOLIO_ZOHO_REGION: "in",
    FOLIO_ZOHO_ORG: "1",
    FOLIO_ZOHO_CUSTOMER: "2",
    FOLIO_ZOHO_ITEM: "3",
    FOLIO_ZOHO_TAX: "4",
    FOLIO_ZOHO_TOKEN: "mock",
  });
  assert.equal(
    await send(zoho, async (url, opts) => {
      assert(url.includes("send=false"));
      assert.equal(opts.redirect, "error");
      assert.equal(JSON.parse(opts.body).line_items[0].tax_id, "4");
      return Response.json({
        code: 0,
        invoice: { status: "draft", invoice_id: "9" },
      });
    }),
    "9",
  );
  const story = prepare(
    {
      kind: "folio-story",
      title: "Test",
      content: "<script>\n[shortcode]",
      status: "publish",
    },
    {
      FOLIO_WP_URL: "https://example.invalid/",
      FOLIO_WP_USER: "demo",
      FOLIO_WP_APP_PASSWORD: "test",
    },
  );
  assert.equal(story.body.status, "draft");
  assert(!story.body.content.includes("<script>"));
  assert(!story.body.content.includes("["));
  assert.equal(
    await send(story, async () => Response.json({ id: 8, status: "draft" })),
    8,
  );
  await assert.rejects(
    send(story, async () => Response.json({ status: "publish", id: 9 })),
    /unconfirmed/,
  );
  require("esbuild").buildSync({
    entryPoints: ["src/revenue.tsx"],
    bundle: true,
    platform: "node",
    outfile: "build/revenue-test.cjs",
  });
  const { amounts } = require("./build/revenue-test.cjs");
  assert.deepEqual(
    amounts({ cols: 2, cm: 10, rate: 100, paid: 50 }, 18, false),
    {
      base: 2000,
      cgst: 180,
      sgst: 180,
      igst: 0,
      total: 2360,
      paid: 50,
      balance: 2310,
    },
  );
  assert.equal(
    amounts({ cols: 2, cm: 10, rate: 100, paid: 0 }, 5, true).igst,
    100,
  );
  console.log("Mock WordPress and Zoho drafts and GST calculations passed");
};
test().catch((e) => {
  console.error(e);
  process.exit(1);
});
