import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const BASE_URL = "https://thingsboard.cloud";
const DEVICE_ID = "26d82660-2fb2-11f1-8682-7f761467b31e";

async function getJwtToken(email: string, password: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: email, password }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Login failed (${res.status}): ${text}`);
  }

  const data = await res.json();
  return data.token;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, email, password, startTs, endTs, keys, method, params } = await req.json();

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: "Email and password are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Authenticate
    const jwtToken = await getJwtToken(email, password);
    const authHeaders = {
      "Authorization": `Bearer ${jwtToken}`,
      "Content-Type": "application/json",
    };

    const telemetryKeys = keys || "temperature,humidity,pressure,light,soil,fan,pump";

    switch (action) {
      case "getLatest": {
        const url = `${BASE_URL}/api/plugins/telemetry/DEVICE/${DEVICE_ID}/values/timeseries?keys=${telemetryKeys}`;
        console.log(`Fetching latest telemetry: ${url}`);

        const res = await fetch(url, { headers: authHeaders });
        const text = await res.text();
        console.log(`Response ${res.status}: ${text.substring(0, 500)}`);

        return new Response(text, {
          status: res.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "getHistory": {
        const now = Date.now();
        const start = startTs || now - 24 * 60 * 60 * 1000;
        const end = endTs || now;
        const url = `${BASE_URL}/api/plugins/telemetry/DEVICE/${DEVICE_ID}/values/timeseries?keys=${telemetryKeys}&startTs=${start}&endTs=${end}&limit=100`;
        console.log(`Fetching history: ${url}`);

        const res = await fetch(url, { headers: authHeaders });
        const text = await res.text();
        console.log(`Response ${res.status}: ${text.substring(0, 500)}`);

        return new Response(text, {
          status: res.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "rpc": {
        const rpcMethod = method || "";
        const rpcParams = params !== undefined ? params : {};
        const url = `${BASE_URL}/api/plugins/rpc/twoway/${DEVICE_ID}`;
        console.log(`Sending RPC twoway: ${rpcMethod}, params:`, JSON.stringify(rpcParams));

        const res = await fetch(url, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({ method: rpcMethod, params: rpcParams }),
        });
        const text = await res.text();
        console.log(`RPC response ${res.status}: ${text.substring(0, 500)}`);

        return new Response(text, {
          status: res.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(
          JSON.stringify({ error: "Unknown action" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
  } catch (error) {
    console.error("Proxy error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
