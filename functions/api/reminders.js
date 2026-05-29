// functions/api/reminders.js
// Cloudflare Pages Serverless API for Bill Reminders

export async function onRequest(context) {
  const { request, env } = context;
  const db = env.DB;

  if (!db) {
    return new Response(
      JSON.stringify({ error: "Cloudflare D1 Database binding 'DB' not detected." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // GET: Fetch all bill reminders
  if (request.method === "GET") {
    try {
      const { results } = await db.prepare("SELECT * FROM bill_reminders ORDER BY due_date ASC").all();
      return new Response(JSON.stringify(results), {
        headers: { "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500, headers: { "Content-Type": "application/json" }
      });
    }
  }

  // POST: Sync/Save all bill reminders (Zero-Knowledge client-side sync)
  if (request.method === "POST") {
    try {
      const reminders = await request.json();
      if (!Array.isArray(reminders)) {
        return new Response(JSON.stringify({ error: "Expected an array of reminders" }), {
          status: 400, headers: { "Content-Type": "application/json" }
        });
      }

      // First, clear existing to ensure a clean state representation
      await db.prepare("DELETE FROM bill_reminders").run();

      // Insert each reminder
      for (const rem of reminders) {
        await db.prepare(
          "INSERT INTO bill_reminders (id, merchant, amount, category, due_date, frequency, is_paid) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(
          rem.id,
          rem.merchant,
          parseFloat(rem.amount || 0),
          rem.category,
          rem.due_date,
          rem.frequency,
          rem.is_paid ? 1 : 0
        ).run();
      }

      return new Response(JSON.stringify({ success: true, message: "Reminders synchronized with D1" }), {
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
