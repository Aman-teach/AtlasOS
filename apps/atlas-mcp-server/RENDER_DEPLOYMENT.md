# Deploying AtlasOS MCP Server to Render (with Zero Cold Starts!) 🚀

Your `atlas-mcp-server` is fully configured for Render. It runs as a persistent Node.js Express server so your Server-Sent Events (SSE) streaming connections never drop!

---

## 1️⃣ Deploying on Render (Takes ~2 minutes)

### Option A: One-Click Blueprint (Using `render.yaml`)
1. Push your latest changes to GitHub:
   ```bash
   git add .
   git commit -m "feat: add Render configuration for atlas-mcp-server"
   git push
   ```
2. Go to [dashboard.render.com](https://dashboard.render.com) → click **New +** → select **Blueprint**.
3. Connect your GitHub repository (`Projetct-AtlasOS`).
4. Render will automatically detect the `render.yaml` file at the root!
5. In the Render Dashboard, fill in your 2 secret Environment Variables:
   - `APPWRITE_API_KEY`: *(Your standard Appwrite API key)*
   - `GROQ_API_KEY`: *(Your Groq API key)*
6. Click **Apply**! Your server will build and go live at `https://atlas-mcp-server-xxxx.onrender.com`.

---

### Option B: Manual Web Service Setup (If not using Blueprint)
If you prefer creating the Web Service manually in Render:
- **Name**: `atlas-mcp-server`
- **Root Directory**: *(leave empty - monorepo root)*
- **Environment**: `Node`
- **Build Command**:
  ```bash
  pnpm install --filter @workspace/atlas-mcp-server... && pnpm --filter @workspace/atlas-mcp-server run build
  ```
- **Start Command**:
  ```bash
  pnpm --filter @workspace/atlas-mcp-server run start
  ```
- **Environment Variables**:
  - `PORT`: `10000`
  - `APPWRITE_ENDPOINT`: `https://sgp.cloud.appwrite.io/v1`
  - `APPWRITE_PROJECT_ID`: `6a4b75b7003d538d3d92`
  - `APPWRITE_API_KEY`: `your_appwrite_key`
  - `GROQ_API_KEY`: `your_groq_key`

---

## 2️⃣ Eliminate Free Tier Cold Starts (The 5-Minute Ping Trick ⚡)

To prevent Render's Free Tier from putting your MCP server to sleep after 15 minutes:

1. Sign up for a free ping monitor at [UptimeRobot.com](https://uptimerobot.com) or [cron-job.org](https://cron-job.org).
2. Create a **New Monitor**:
   - **Monitor Type**: `HTTP(s)`
   - **URL**: `https://your-app-name.onrender.com/health`
   - **Monitoring Interval**: `5 minutes`
3. Save the monitor!
4. **Result**: UptimeRobot will ping your `/health` endpoint every 5 minutes. Your Render server will **never go to sleep**, giving Google Spark instant **0ms cold-start responses 24/7**!

---

## 3️⃣ Connect to Google Spark / Gemini

1. Open **Google Spark** → **Connected Apps** / **MCP Servers**.
2. Paste your Render SSE URL:
   ```
   https://your-app-name.onrender.com/sse
   ```
3. Gemini will instantly discover all **20 AtlasOS tools** and **5 live resource feeds**!
