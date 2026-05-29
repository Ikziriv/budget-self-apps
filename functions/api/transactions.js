// functions/api/transactions.js
// Cloudflare Pages Serverless API Controller for D1 SQLite Operations

export async function onRequest(context) {
  const { request, env } = context;
  const db = env.DB;

  if (!db) {
    return new Response(
      JSON.stringify({ error: "Cloudflare D1 Database binding 'DB' not detected. Verify wrangler.toml configuration." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // 1. GET Request: Query all ledger transactions
  if (request.method === "GET") {
    try {
      const { results } = await db.prepare("SELECT * FROM transactions ORDER BY date DESC").all();
      return new Response(JSON.stringify(results), {
        headers: { "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
  }

  // 2. POST/PUT Request: Handle mutations (Insert, Update, Delete)
  if (request.method === "POST" || request.method === "PUT") {
    try {
      const body = await request.json();
      const { operation, tx } = body;

      if (!tx || !operation) {
        return new Response(JSON.stringify({ error: "Missing transaction parameters 'tx' or 'operation'" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }

      if (operation === "insert") {
        await db
          .prepare(
            "INSERT INTO transactions (id, vendor, amount, date, category, source_type, notes, currency, exchange_rate, encrypted_payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .bind(
            tx.id,
            tx.vendor,
            parseFloat(tx.amount || 0),
            tx.date,
            tx.category,
            tx.source_type,
            tx.notes || "",
            tx.currency || "USD",
            parseFloat(tx.exchange_rate || 1.0),
            tx.encrypted_payload || null
          )
          .run();
        
        return new Response(JSON.stringify({ success: true, message: "Transaction inserted in D1" }), {
          headers: { "Content-Type": "application/json" }
        });
      }

      if (operation === "update") {
        await db
          .prepare(
            "UPDATE transactions SET vendor = ?, amount = ?, date = ?, category = ?, source_type = ?, notes = ?, currency = ?, exchange_rate = ?, encrypted_payload = ? WHERE id = ?"
          )
          .bind(
            tx.vendor,
            parseFloat(tx.amount || 0),
            tx.date,
            tx.category,
            tx.source_type || "manual",
            tx.notes || "",
            tx.currency || "USD",
            parseFloat(tx.exchange_rate || 1.0),
            tx.encrypted_payload || null,
            tx.id
          )
          .run();

        return new Response(JSON.stringify({ success: true, message: "Transaction updated in D1" }), {
          headers: { "Content-Type": "application/json" }
        });
      }

      if (operation === "delete") {
        await db.prepare("DELETE FROM transactions WHERE id = ?").bind(tx.id).run();

        return new Response(JSON.stringify({ success: true, message: "Transaction deleted from D1" }), {
          headers: { "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ error: `Unsupported operation: ${operation}` }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });

    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
  }

  // 3. DELETE Request
  if (request.method === "DELETE") {
    try {
      const url = new URL(request.url);
      const id = url.searchParams.get("id");
      if (!id) {
        return new Response(JSON.stringify({ error: "Missing 'id' query parameter" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }
      await db.prepare("DELETE FROM transactions WHERE id = ?").bind(id).run();
      return new Response(JSON.stringify({ success: true, message: "Transaction deleted from D1" }), {
        headers: { "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
  }

  // 4. CORS Preflight OPTIONS
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }

  return new Response("Method not allowed", { status: 405 });
}
