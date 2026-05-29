// functions/api/budgets.js
// Cloudflare Pages Serverless API for Budget Limits

export async function onRequest(context) {
  const { request, env } = context;
  const db = env.DB;

  if (!db) {
    return new Response(
      JSON.stringify({ error: "Cloudflare D1 Database binding 'DB' not detected." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // GET: Fetch all budget limits
  if (request.method === "GET") {
    try {
      const { results } = await db.prepare("SELECT category, limit_amount FROM budgets").all();
      const budgets = {};
      results.forEach(r => { budgets[r.category] = r.limit_amount; });
      return new Response(JSON.stringify(budgets), {
        headers: { "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500, headers: { "Content-Type": "application/json" }
      });
    }
  }

  // POST: Save budget limits
  if (request.method === "POST") {
    try {
      const body = await request.json();
      for (const [category, limit] of Object.entries(body)) {
        await db.prepare(
          "INSERT INTO budgets (category, limit_amount) VALUES (?, ?) ON CONFLICT(category) DO UPDATE SET limit_amount = excluded.limit_amount"
        ).bind(category, parseFloat(limit || 0)).run();
      }
      return new Response(JSON.stringify({ success: true, message: "Budgets saved to D1" }), {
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
