import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const ALLOWED_ORIGINS = new Set([
  "https://hentaikabar.vercel.app",
  "https://hentaikabar-git-feature-cloudflare-streaming-mrblank199.vercel.app",
]);

const BASE_CORS_HEADERS = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const responseHeaders = (origin: string) => ({
  ...BASE_CORS_HEADERS,
  ...(ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
});

const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...responseHeaders(origin), "Content-Type": "application/json" },
  });

const streamConfig = () => {
  const account = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const token = Deno.env.get("CLOUDFLARE_API_TOKEN");
  const customer = Deno.env.get("CLOUDFLARE_STREAM_CUSTOMER_CODE");
  if (!account || !token || !customer) {
    throw new Error("Cloudflare Stream is not configured");
  }
  return { account, token, customer };
};

async function createPlaybackUrl(uid: string) {
  const { account, token, customer } = streamConfig();
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/stream/${uid}/token`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }),
    },
  );

  const payload = await response.json();
  if (!response.ok || !payload.success || !payload.result?.token) {
    console.error("Cloudflare token request failed", payload.errors);
    throw new Error("Could not create a secure playback token");
  }

  return `https://customer-${customer}.cloudflarestream.com/${payload.result.token}/manifest/video.m3u8`;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const headers = responseHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405, origin);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const body = await req.json();
    const action = body?.action;

    if (action === "create-upload") {
      const { data: authData, error: authError } = await userClient.auth.getUser();
      if (authError || !authData.user) {
        return json({ error: "NOT_AUTHENTICATED" }, 401, origin);
      }

      const { data: profile, error: profileError } = await userClient
        .from("profiles")
        .select("is_admin")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (profileError || profile?.is_admin !== true) {
        return json({ error: "FORBIDDEN" }, 403, origin);
      }

      const { account, token } = streamConfig();
      const maxDurationSeconds = Math.max(
        60,
        Math.min(Number(body.max_duration_seconds) || 7200, 14400),
      );
      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${account}/stream/direct_upload`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            maxDurationSeconds,
            requireSignedURLs: true,
            allowedOrigins: [
              "hentaikabar.vercel.app",
              "hentaikabar-git-feature-cloudflare-streaming-mrblank199.vercel.app",
            ],
          }),
        },
      );

      const payload = await response.json();
      if (
        !response.ok || !payload.success ||
        !payload.result?.uploadURL || !payload.result?.uid
      ) {
        console.error("Cloudflare upload URL request failed", payload.errors);
        return json({ error: "Could not create Cloudflare upload URL" }, 502, origin);
      }

      return json({
        upload_url: payload.result.uploadURL,
        uid: payload.result.uid,
      }, 200, origin);
    }

    if (action === "playback") {
      const targetId = String(body.target_id || "");
      const isEpisode = body.is_episode === true;
      const quality = body.quality === "1080" ? "1080" : "480";

      if (!/^[0-9a-f-]{36}$/i.test(targetId)) {
        return json({ error: "Invalid content ID" }, 400, origin);
      }

      let source: string | null = null;
      let downloadUrl: string | null = null;
      let coinsCharged = 0;

      if (quality === "1080") {
        const { data: authData, error: authError } = await userClient.auth.getUser();
        if (authError || !authData.user) {
          return json({ error: "NOT_AUTHENTICATED" }, 401, origin);
        }

        const { data, error } = await userClient.rpc("unlock_1080p_access", {
          p_target_id: targetId,
          p_is_episode: isEpisode,
        });
        if (error) {
          return json({ error: error.message || "1080P_ACCESS_DENIED" }, 403, origin);
        }

        source = data?.stream_url || null;
        downloadUrl = data?.download_url || null;
        coinsCharged = Number(data?.coins_charged) || 0;
      } else {
        const table = isEpisode ? "public_episodes" : "public_movies";
        const { data, error } = await userClient
          .from(table)
          .select("url_480p")
          .eq("id", targetId)
          .maybeSingle();

        if (error) {
          return json({ error: "Could not load video" }, 500, origin);
        }
        source = data?.url_480p || null;
      }

      if (!source) {
        return json({
          error: quality === "1080" ? "NO_1080P_AVAILABLE" : "NO_480P_AVAILABLE",
        }, 404, origin);
      }

      if (!source.startsWith("cfstream:")) {
        return json({
          stream_url: source,
          download_url: downloadUrl,
          coins_charged: coinsCharged,
        }, 200, origin);
      }

      const uid = source.slice("cfstream:".length);
      if (!/^[a-f0-9]{32}$/i.test(uid)) {
        return json({ error: "Invalid Cloudflare Stream ID" }, 400, origin);
      }

      const { account, token } = streamConfig();
      const statusResponse = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${account}/stream/${uid}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const statusPayload = await statusResponse.json();
      if (
        !statusResponse.ok || !statusPayload.success ||
        statusPayload.result?.readyToStream !== true
      ) {
        return json({ error: "VIDEO_PROCESSING" }, 425, origin);
      }

      const streamUrl = await createPlaybackUrl(uid);
      return json({
        stream_url: streamUrl,
        download_url: downloadUrl,
        coins_charged: coinsCharged,
      }, 200, origin);
    }

    return json({ error: "Unknown action" }, 400, origin);
  } catch (error) {
    console.error("Streaming function failed", error);
    return json({
      error: error instanceof Error ? error.message : "Internal error",
    }, 500, origin);
  }
});
