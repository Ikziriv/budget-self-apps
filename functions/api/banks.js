// functions/api/banks.js
// Cloudflare Pages Serverless API for Connected Bank Accounts

export async function onRequest(context) {
  const { request, env } = context;
  const db = env.DB;

  if (!db) {
    return new Response(
      JSON.stringify({ error: "Cloudflare D1 Database binding 'DB' not detected." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // GET: Fetch all connected bank accounts
  if (request.method === "GET") {
    try {
      const { results } = await db.prepare("SELECT * FROM bank_accounts ORDER BY institution_name ASC").all();
      return new Response(JSON.stringify(results), {
        headers: { "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500, headers: { "Content-Type": "application/json" }
      });
    }
  }

  // POST: Sync all bank accounts
  if (request.method === "POST") {
    try {
      const accounts = await request.json();
      if (!Array.isArray(accounts)) {
        return new Response(JSON.stringify({ error: "Expected an array of bank accounts" }), {
          status: 400, headers: { "Content-Type": "application/json" }
        });
      }

      // Clear existing to avoid duplicate conflicts
      await db.prepare("DELETE FROM bank_accounts").run();

      // Insert each bank account
      for (const acc of accounts) {
        await db.prepare(
          "INSERT INTO bank_accounts (id, institution_name, account_name, balance, currency, status, last_synced) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(
          acc.id,
          acc.institution_name,
          acc.account_name,
          parseFloat(acc.balance || 0),
          acc.currency,
          acc.status,
          acc.last_synced
        ).run();
      }

      return new Response(JSON.stringify({ success: true, message: "Bank accounts synchronized with D1" }), {
        headers: { "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500, headers: { "Content-Type": "application/json" }
      });
    }
  }

  // OPTIONS: CORS Preflight
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }

  return new Response("Method not allowed", { status: 405 });
}
