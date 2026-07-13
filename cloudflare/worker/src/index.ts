/**
 * Cloudflare Worker Backend for Tweedehands Advertentie Generator
 * Language: TypeScript
 * Runtime: Cloudflare Workers
 */

export interface Env {
  AUTH_KV: KVNamespace;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  GEMINI_API_KEY: string;
  REDIRECT_URI: string; // The OAuth callback URL, e.g. https://your-worker.workers.dev/api/auth/callback
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS Headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    };

    if (method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // 1. OAUTH LOGIN REDIRECT
      if (path === "/api/auth/login") {
        const scopes = [
          "https://www.googleapis.com/auth/drive.readonly",
          "https://www.googleapis.com/auth/userinfo.profile",
          "https://www.googleapis.com/auth/userinfo.email",
        ].join(" ");

        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
          `client_id=${encodeURIComponent(env.GOOGLE_CLIENT_ID)}` +
          `&redirect_uri=${encodeURIComponent(env.REDIRECT_URI)}` +
          `&response_type=code` +
          `&scope=${encodeURIComponent(scopes)}` +
          `&access_type=offline` +
          `&prompt=consent`;

        return Response.redirect(authUrl, 302);
      }

      // 2. OAUTH CALLBACK: Exchange code for tokens and save refresh token in AUTH_KV
      if (path === "/api/auth/callback") {
        const code = url.searchParams.get("code");
        if (!code) {
          return new Response("Missing authorization code", { status: 400 });
        }

        // Exchange code for token
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: env.GOOGLE_CLIENT_ID,
            client_secret: env.GOOGLE_CLIENT_SECRET,
            redirect_uri: env.REDIRECT_URI,
            grant_type: "authorization_code",
          }).toString(),
        });

        if (!tokenRes.ok) {
          const errText = await tokenRes.text();
          return new Response(`Failed to exchange code: ${errText}`, { status: 500 });
        }

        const tokenData: any = await tokenRes.json();
        
        // If refresh_token is returned, save it securely in KV
        if (tokenData.refresh_token) {
          await env.AUTH_KV.put("google_refresh_token", tokenData.refresh_token);
          console.log("google_refresh_token successfully saved to AUTH_KV.");
        } else {
          // If no refresh token is returned, check if we already have one stored
          const existing = await env.AUTH_KV.get("google_refresh_token");
          if (!existing) {
            return new Response("No refresh token received. Try removing account permissions from Google and logging in again.", { status: 400 });
          }
        }

        // Redirect back to Pages Frontend URL
        const frontendUrl = url.origin; // Redirect back to root or your configured Pages URL
        return Response.redirect(frontendUrl, 302);
      }

      // 3. GET FOLDERS ENDPOINT
      if (path === "/api/folders" && method === "GET") {
        let accessToken: string;
        try {
          accessToken = await getValidAccessToken(env);
        } catch (authErr: any) {
          return new Response(JSON.stringify({ error: "AuthRequired", message: authErr.message }), {
            status: 401,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }

        // Search for 'tweedehands_afbeeldingen'
        const driveSearchUrl = "https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({
          q: "name='tweedehands_afbeeldingen' and mimeType='application/vnd.google-apps.folder' and trashed=false",
          fields: "files(id, name)",
        });

        const searchRes = await fetch(driveSearchUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!searchRes.ok) {
          const errText = await searchRes.text();
          return new Response(`Drive search failed: ${errText}`, { status: 500, headers: corsHeaders });
        }

        const searchData: any = await searchRes.json();
        let mainFolderId = "";

        if (searchData.files && searchData.files.length > 0) {
          mainFolderId = searchData.files[0].id;
        } else {
          // Create the main folder automatically
          const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name: "tweedehands_afbeeldingen",
              mimeType: "application/vnd.google-apps.folder",
            }),
          });

          if (!createRes.ok) {
            const errText = await createRes.text();
            return new Response(`Failed to create main folder: ${errText}`, { status: 500, headers: corsHeaders });
          }

          const createData: any = await createRes.json();
          mainFolderId = createData.id;

          // Create standard sample subfolders
          await Promise.all([
            fetch("https://www.googleapis.com/drive/v3/files", {
              method: "POST",
              headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
              body: JSON.stringify({ name: "Vintage Stoel", mimeType: "application/vnd.google-apps.folder", parents: [mainFolderId] }),
            }),
            fetch("https://www.googleapis.com/drive/v3/files", {
              method: "POST",
              headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
              body: JSON.stringify({ name: "Racefiets", mimeType: "application/vnd.google-apps.folder", parents: [mainFolderId] }),
            }),
          ]);
        }

        // Fetch subfolders inside 'tweedehands_afbeeldingen'
        const subfoldersUrl = "https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({
          q: `'${mainFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
          fields: "files(id, name)",
          orderBy: "name",
        });

        const subfoldersRes = await fetch(subfoldersUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!subfoldersRes.ok) {
          const errText = await subfoldersRes.text();
          return new Response(`Failed to list subfolders: ${errText}`, { status: 500, headers: corsHeaders });
        }

        const subfoldersData: any = await subfoldersRes.json();
        const folders = (subfoldersData.files || []).map((f: any) => ({
          id: f.id,
          name: f.name,
        }));

        return new Response(JSON.stringify({ folders, mainFolderId }), {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // 4. POST ANALYZE ENDPOINT
      if (path === "/api/analyze" && method === "POST") {
        let accessToken: string;
        try {
          accessToken = await getValidAccessToken(env);
        } catch (authErr: any) {
          return new Response(JSON.stringify({ error: "AuthRequired" }), {
            status: 401,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }

        const body: any = await request.json();
        const folderId = body.folderId;
        if (!folderId) {
          return new Response(JSON.stringify({ error: "Missing folderId" }), { status: 400, headers: corsHeaders });
        }

        // Fetch image files in subfolder
        const filesUrl = "https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({
          q: `'${folderId}' in parents and trashed=false`,
          fields: "files(id, name, mimeType)",
          orderBy: "name",
        });

        const filesRes = await fetch(filesUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!filesRes.ok) {
          return new Response("Failed to fetch subfolder files", { status: 500, headers: corsHeaders });
        }

        const filesData: any = await filesRes.json();
        const imageFiles = (filesData.files || []).filter((f: any) => f.mimeType && f.mimeType.startsWith("image/"));

        if (imageFiles.length === 0) {
          return new Response(JSON.stringify({ error: "Geen afbeeldingen gevonden in deze map." }), {
            status: 400,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }

        // Download up to 3 images as base64
        const imageParts: any[] = [];
        for (const img of imageFiles.slice(0, 3)) {
          const mediaRes = await fetch(`https://www.googleapis.com/drive/v3/files/${img.id}?alt=media`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });

          if (!mediaRes.ok) continue;

          const arrayBuffer = await mediaRes.arrayBuffer();
          // Convert arrayBuffer to Base64 in Cloudflare Worker environment
          const bytes = new Uint8Array(arrayBuffer);
          let binary = "";
          for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          const base64Data = btoa(binary);

          imageParts.push({
            inlineData: {
              mimeType: img.mimeType || "image/jpeg",
              data: base64Data,
            },
          });
        }

        if (imageParts.length === 0) {
          return new Response("Failed to download images", { status: 500, headers: corsHeaders });
        }

        // Call Gemini 3.5-flash with Search Grounding via JSON REST API
        const promptText = `
Je bent een expert in e-commerce en producttaxatie voor de Nederlandse en Belgische tweedehandsmarkt (Marktplaats, 2dehands.be, Vinted, Facebook Marketplace).
Gegeven de bijgevoegde afbeelding(en) van één specifiek product, voer een live marktonderzoek uit met je Google Search tool. Zoek naar actuele advertenties en recente verkopen van dit specifieke merk en model op Marktplaats.nl en 2dehands.be.

Genereer een antwoord dat STRICT voldoet aan het volgende JSON-formaat:
{
  "product_identificatie": {
    "merk": "string",
    "model": "string",
    "geschatte_staat": "string"
  },
  "prijs_analyse": {
    "marktprijs_min": number,
    "marktprijs_max": number,
    "aanbevolen_vraagprijs": number,
    "minimaal_acceptabele_prijs": number,
    "toelichting_prijs": "string"
  },
  "advertentie": {
    "titel": "string",
    "beschrijving": "string",
    "tags": ["string"]
  }
}
`;

        const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${env.GEMINI_API_KEY}`;
        
        const geminiPayload = {
          contents: [
            {
              parts: [
                ...imageParts,
                { text: promptText },
              ],
            },
          ],
          systemInstruction: {
            parts: [{ text: "Je bent een deskundige taxateur en copywriter voor de Nederlandse en Belgische tweedehandsmarkt. Je gebruikt Google Search om actuele prijzen op te zoeken." }]
          },
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                product_identificatie: {
                  type: "OBJECT",
                  properties: {
                    merk: { type: "STRING" },
                    model: { type: "STRING" },
                    geschatte_staat: { type: "STRING" },
                  },
                  required: ["merk", "model", "geschatte_staat"],
                },
                prijs_analyse: {
                  type: "OBJECT",
                  properties: {
                    marktprijs_min: { type: "NUMBER" },
                    marktprijs_max: { type: "NUMBER" },
                    aanbevolen_vraagprijs: { type: "NUMBER" },
                    minimaal_acceptabele_prijs: { type: "NUMBER" },
                    toelichting_prijs: { type: "STRING" },
                  },
                  required: [
                    "marktprijs_min",
                    "marktprijs_max",
                    "aanbevolen_vraagprijs",
                    "minimaal_acceptabele_prijs",
                    "toelichting_prijs",
                  ],
                },
                advertentie: {
                  type: "OBJECT",
                  properties: {
                    titel: { type: "STRING" },
                    beschrijving: { type: "STRING" },
                    tags: {
                      type: "ARRAY",
                      items: { type: "STRING" },
                    },
                  },
                  required: ["titel", "beschrijving", "tags"],
                },
              },
              required: ["product_identificatie", "prijs_analyse", "advertentie"],
            },
          },
          tools: [{ googleSearch: {} }],
        };

        const geminiRes = await fetch(geminiApiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(geminiPayload),
        });

        if (!geminiRes.ok) {
          const errText = await geminiRes.text();
          return new Response(`Gemini API error: ${errText}`, { status: 500, headers: corsHeaders });
        }

        const geminiData: any = await geminiRes.json();
        const textResponse = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (!textResponse) {
          return new Response("No response text from Gemini", { status: 500, headers: corsHeaders });
        }

        const parsedReport = JSON.parse(textResponse);
        return new Response(JSON.stringify({ report: parsedReport }), {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      return new Response("Not Found", { status: 404, headers: corsHeaders });
    } catch (e: any) {
      return new Response(JSON.stringify({ error: e.message || "Unknown error occurred" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
  },
};

/**
 * Retrieves a valid Access Token by refreshing the stored Google refresh token
 */
async function getValidAccessToken(env: Env): Promise<string> {
  const refreshToken = await env.AUTH_KV.get("google_refresh_token");
  if (!refreshToken) {
    throw new Error("No google_refresh_token found in AUTH_KV. Please log in first.");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Failed to refresh access token: ${errText}`);
  }

  const data: any = await response.json();
  return data.access_token;
}
