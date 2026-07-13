import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));

// Initialize Gemini SDK with User-Agent header for AI Studio
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Helper class to carry HTTP status codes for Google Drive API errors
class GoogleDriveError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "GoogleDriveError";
  }
}

// Helper function to call Google Drive API
async function driveRequest(endpoint: string, token: string, options: RequestInit = {}) {
  const response = await fetch(`https://www.googleapis.com/drive/v3/${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    console.error(`Google Drive API error on [${endpoint}]:`, text);
    throw new GoogleDriveError(response.status, `Google Drive API error: ${response.statusText} (${text})`);
  }

  return response.json();
}

// Endpoint GET /api/folders: Searches for 'tweedehands_afbeeldingen' and lists its subfolders
app.get("/api/folders", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing or invalid authorization token" });
    }
    const token = authHeader.split(" ")[1];

    console.log("Searching for 'tweedehands_afbeeldingen' folder...");
    // 1. Search for 'tweedehands_afbeeldingen' folder
    const searchRes = await driveRequest(
      `files?q=name='tweedehands_afbeeldingen' and mimeType='application/vnd.google-apps.folder' and trashed=false&fields=files(id, name)`,
      token
    );

    let mainFolderId = "";
    if (searchRes.files && searchRes.files.length > 0) {
      mainFolderId = searchRes.files[0].id;
      console.log(`Found existing folder 'tweedehands_afbeeldingen' with ID: ${mainFolderId}`);
    } else {
      console.log("Folder 'tweedehands_afbeeldingen' not found. Creating it...");
      // Create 'tweedehands_afbeeldingen' folder
      const createRes = await driveRequest(
        "files",
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "tweedehands_afbeeldingen",
            mimeType: "application/vnd.google-apps.folder",
          }),
        }
      );
      mainFolderId = createRes.id;
      console.log(`Created folder 'tweedehands_afbeeldingen' with ID: ${mainFolderId}`);

      // Create a couple of helpful sample folders so the user has something to see immediately!
      try {
        console.log("Creating sample folder 'Vintage Stoel'...");
        await driveRequest("files", token, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Vintage Stoel",
            mimeType: "application/vnd.google-apps.folder",
            parents: [mainFolderId],
          }),
        });
        console.log("Creating sample folder 'Racefiets'...");
        await driveRequest("files", token, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Racefiets",
            mimeType: "application/vnd.google-apps.folder",
            parents: [mainFolderId],
          }),
        });
      } catch (e) {
        console.error("Failed to create sample subfolders:", e);
      }
    }

    // 2. Fetch all subfolders inside 'tweedehands_afbeeldingen'
    console.log(`Listing subfolders of parent ID: ${mainFolderId}`);
    const subfoldersRes = await driveRequest(
      `files?q='${mainFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false&fields=files(id, name)&orderBy=name`,
      token
    );

    const subfolders = (subfoldersRes.files || []).map((f: any) => ({
      id: f.id,
      name: f.name,
    }));

    return res.json({
      folders: subfolders,
      mainFolderId,
    });
  } catch (error: any) {
    console.error("Error fetching folders:", error);
    if (
      (error instanceof GoogleDriveError && (error.status === 401 || error.status === 403)) ||
      (error.message && (error.message.includes("Unauthorized") || error.message.includes("authError") || error.message.includes("invalid_grant") || error.message.includes("Invalid Credentials")))
    ) {
      return res.status(401).json({ error: "Sessie is verlopen of ongeldig. Log opnieuw in om te verbinden met Google Drive." });
    }
    return res.status(500).json({ error: error.message || "Internal Server Error" });
  }
});

// Endpoint POST /api/analyze: Fetches images from the folder, searches with Google Search grounding, and returns the JSON report
app.post("/api/analyze", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing or invalid authorization token" });
    }
    const token = authHeader.split(" ")[1];

    const { folderId } = req.body;
    if (!folderId) {
      return res.status(400).json({ error: "Missing folderId in request body" });
    }

    console.log(`Fetching files in subfolder: ${folderId}`);
    // 1. List files inside this subfolder
    const filesRes = await driveRequest(
      `files?q='${folderId}' in parents and trashed=false&fields=files(id, name, mimeType)&orderBy=name`,
      token
    );

    const imageFiles = (filesRes.files || []).filter((f: any) => f.mimeType && f.mimeType.startsWith("image/"));
    console.log(`Found ${imageFiles.length} image files in folder.`);

    if (imageFiles.length === 0) {
      return res.status(400).json({
        error: "Geen afbeeldingen gevonden in deze map. Voeg eerst één of meerdere productfoto's toe in Google Drive!",
      });
    }

    // 2. Load and encode up to 3 images as base64
    const imagesToAnalyze = imageFiles.slice(0, 3);
    const imageParts: any[] = [];

    for (const img of imagesToAnalyze) {
      console.log(`Downloading file: ${img.name} (${img.id})`);
      const mediaResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${img.id}?alt=media`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!mediaResponse.ok) {
        console.error(`Failed to download ${img.name}: ${mediaResponse.statusText}`);
        continue;
      }

      const buffer = await mediaResponse.arrayBuffer();
      const base64Data = Buffer.from(buffer).toString("base64");
      imageParts.push({
        inlineData: {
          mimeType: img.mimeType || "image/jpeg",
          data: base64Data,
        },
      });
    }

    if (imageParts.length === 0) {
      return res.status(500).json({ error: "Failed to download any product images from Google Drive." });
    }

    console.log("Running Gemini 3.5-flash with Google Search grounding & structured JSON output...");
    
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

    // 3. Call Gemini with Search Grounding & responseSchema
    const geminiResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        ...imageParts,
        { text: promptText },
      ],
      config: {
        systemInstruction: "Je bent een deskundige taxateur en copywriter voor de Nederlandse en Belgische tweedehandsmarkt. Je gebruikt Google Search om actuele prijzen op te zoeken en schrijft aantrekkelijke advertenties.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            product_identificatie: {
              type: Type.OBJECT,
              properties: {
                merk: { type: Type.STRING },
                model: { type: Type.STRING },
                geschatte_staat: { type: Type.STRING },
              },
              required: ["merk", "model", "geschatte_staat"],
            },
            prijs_analyse: {
              type: Type.OBJECT,
              properties: {
                marktprijs_min: { type: Type.NUMBER },
                marktprijs_max: { type: Type.NUMBER },
                aanbevolen_vraagprijs: { type: Type.NUMBER },
                minimaal_acceptabele_prijs: { type: Type.NUMBER },
                toelichting_prijs: { type: Type.STRING },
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
              type: Type.OBJECT,
              properties: {
                titel: { type: Type.STRING },
                beschrijving: { type: Type.STRING },
                tags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ["titel", "beschrijving", "tags"],
            },
          },
          required: ["product_identificatie", "prijs_analyse", "advertentie"],
        },
        tools: [{ googleSearch: {} }],
      },
    });

    const resultText = geminiResponse.text;
    console.log("Analysis completed successfully. Parsing and returning result.");
    
    if (!resultText) {
      throw new Error("No response text from Gemini");
    }

    const report = JSON.parse(resultText);
    return res.json({ report });
  } catch (error: any) {
    console.error("Error analyzing product images:", error);
    if (
      (error instanceof GoogleDriveError && (error.status === 401 || error.status === 403)) ||
      (error.message && (error.message.includes("Unauthorized") || error.message.includes("authError") || error.message.includes("invalid_grant") || error.message.includes("Invalid Credentials")))
    ) {
      return res.status(401).json({ error: "Sessie is verlopen of ongeldig. Log opnieuw in om te verbinden met Google Drive." });
    }
    return res.status(500).json({ error: error.message || "Internal Server Error during analysis." });
  }
});

// Serve frontend static assets in production, otherwise Vite middleware handles it
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
