# Cloudflare Pages & Cloudflare Workers Deployment

This folder contains the ready-to-deploy backend for **Cloudflare Workers** (with Wrangler & TypeScript) and integration guidelines for your **Cloudflare Pages** frontend.

---

## 🚀 Worker Deployment (Backend)

The files inside `/cloudflare/worker/` contain the complete worker codebase. To deploy it:

1. **Install Wrangler** (the Cloudflare Developer CLI):
   ```bash
   npm install -g wrangler
   ```

2. **Login to your Cloudflare account**:
   ```bash
   wrangler login
   ```

3. **Create the `AUTH_KV` KV-Namespace**:
   ```bash
   wrangler kv:namespace create AUTH_KV
   ```
   Copy the ID output from this command and paste it inside `/cloudflare/worker/wrangler.json` under `kv_namespaces[0].id`.

4. **Add Secrets** to your deployed Worker:
   Run these commands to securely store your credentials in Cloudflare:
   ```bash
   wrangler secret put GOOGLE_CLIENT_SECRET
   wrangler secret put GEMINI_API_KEY
   ```

5. **Configure your Variables**:
   Update `wrangler.json` with:
   - Your **Google Client ID** (`GOOGLE_CLIENT_ID`)
   - Your **Callback Redirect URI** (`REDIRECT_URI`), which will look like: `https://tweedehands-advertentie-worker.YOUR_SUBDOMAIN.workers.dev/api/auth/callback`

6. **Deploy the Worker**:
   ```bash
   cd cloudflare/worker
   wrangler deploy
   ```

---

## 🌐 Google Cloud Console Setup

To connect Google Drive, you must configure a project in the [Google Cloud Console](https://console.cloud.google.com/):

1. **Create an OAuth consent screen**:
   - Set the User Type to **External**.
   - Add scopes: `https://www.googleapis.com/auth/drive.readonly`, `https://www.googleapis.com/auth/userinfo.profile`, `https://www.googleapis.com/auth/userinfo.email`.
   
2. **Create OAuth Client ID credentials**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**: Add your Cloudflare Worker URL (`https://tweedehands-advertentie-worker.YOUR_SUBDOMAIN.workers.dev`) and your Cloudflare Pages Frontend URL.
   - **Authorized redirect URIs**: Add your Worker's callback URL (e.g., `https://tweedehands-advertentie-worker.YOUR_SUBDOMAIN.workers.dev/api/auth/callback`).

---

## 🎨 Pages Deployment (Frontend)

Your React frontend built with Vite and Tailwind CSS is located in `/src`. You can host it on **Cloudflare Pages**:

1. Link your GitHub repository to Cloudflare Pages.
2. Configure build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Point your API calls in React to your deployed Cloudflare Worker URL instead of `/api`.
