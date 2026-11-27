# 🌐 Subreddit Community Intelligence & Operations Engine

[![GitHub Pages Deployment](https://img.shields.io/badge/GitHub%20Pages-Live%20Dashboard-brightgreen?logo=github)](https://pages.github.com/)
[![Reddit API](https://img.shields.io/badge/Reddit%20API-Mod%20Insights%20Live-FF4500?logo=reddit)](https://www.reddit.com/dev/api)
[![Telegram Bot](https://img.shields.io/badge/Telegram%20Bot-Operations%20%26%20Approval-2CA5E0?logo=telegram)](https://telegram.org)
[![Google Gemini 3.5 Flash](https://img.shields.io/badge/AI%20Engine-Gemini%203.5%20Flash-8E75C4?logo=google)](https://aistudio.google.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An open-source, automated **Subreddit Community Intelligence & Mod Operations System** designed for subreddit leads, moderators, and community managers.

Combines live **Reddit Official Mod Insights**, **Google Gemini 3.5 Flash AI Synthesis**, a **5-Tab Master Excel Exporter**, a **Telegram Operations Bot with 1-Tap Inline Admin Approvals**, and a **Free GitHub Pages HTML Dashboard & Telegram Mini App**.

---

## 🌟 Key Capabilities

### 1. 📊 Free GitHub Pages Live Dashboard & Telegram Mini App
- **Zero Cost & Zero Maintenance:** Runs entirely on GitHub Pages with automated updates via GitHub Actions.
- **KPI Command Center:** Community size, 24h pageviews, 24h unique visitors, monthly traffic (~1M pageviews), and live Mod Queue backlog.
- **Interactive Visualizations:**
  - **30-Day Traffic Velocity Chart:** Interactive dual-axis line chart tracking daily pageviews and unique visitors.
  - **Regional Demographics Doughnut:** Community geographic distribution (India, Indonesia, Germany/EU, Philippines, LATAM, etc.).
- **Live AI Digest Panel:** Rendered Gemini 3.5 Flash daily synthesis highlighting community sentiment, trending hardware/topics, mod pain points, and strategic recommendations.
- **Searchable Post Intelligence Table:** Real-time filterable table with score, upvote ratio, comment counts, reach velocity, direct Reddit thread links, and official `/poststats/[id]/` links.
- **Deep Discourse Drawer:** Modal viewer showcasing classified community comments and debate stances.
- **Telegram Mini App Ready:** Powered by `telegram-web-app.js`. Moderators can launch the full dashboard inside Telegram via `@BotFather` menu button!

### 2. 🤖 Telegram Operations Bot (`@RedditIntellInsightbot`)
- **Group & Supergroup Support:** Operates seamlessly in public or private moderator supergroups with command mention stripping (`/help@YourBot`).
- **Interactive Inline Buttons & 1-Tap Admin Approval:**
  - When unauthorized users hit `/start`, the SuperAdmin receives an instant DM alert with one-tap inline buttons (`✅ Approve as Moderator`, `👥 Approve as Community Employee`, `❌ Deny`).
  - Quick action buttons under reports (`📊 Traffic Insights`, `📅 Today's Digest`, `📑 Download Master Excel`).
- **Private DM Routing (`/command dm`):**
  - Keeps public supergroups clean! Typing `/excel dm`, `/today dm`, or `/traffic dm` delivers heavy analytics directly to the requester's private Telegram chat while posting a brief acknowledgement in the group.
- **Role-Based Dynamic Whitelist:** Granular role permissions (`SuperAdmin`, `Moderator`, `Community Employee`, `Guest`) stored in `data/user_permissions.json`.
- **Stakeholder Greeting & Instant Alerts:** Pre-configured recognition for community team members (e.g. VIP employees or partner liaisons) with personalized onboarding and notification triggers.

### 3. 📈 Reddit Official Mod Traffic & Post Intelligence
- **Live Reddit OAuth:** Connects to `https://oauth.reddit.com/r/[subreddit]/about/traffic`, `about/modqueue`, `about/log`, and `about`.
- **Accurate Historical Traffic:** Extracts 57+ days of daily traffic history `[timestamp, uniques, pageviews, joins]` directly from Reddit's official traffic database.
- **Demographics & Velocity Engine:** Computes geographic distribution and 48-hour post maturation curves.

### 4. 📑 5-Tab Master Bi-Monthly Excel Exporter
Automatically compiles and updates an enterprise-grade `.xlsx` workbook:
- **Tab 1: Post Insights & Reach** — Title, Author, Score, Upvote Ratio, Accurate Views, Comments, Shares, Engagement %, Links.
- **Tab 2: Top Comments & Community Voice** — Comment ID, Author, Score, Stance, Text Body, Direct Comment Links.
- **Tab 3: Regional Demographics** — Top 3 Geographic shares + Rest of World.
- **Tab 4: Hourly Velocity** — 1h, 6h, 12h, 24h, 48h view progression curve.
- **Tab 5: Subreddit Mod Traffic** — Full 57-day daily traffic table matching Reddit Mod Insights `/insights`.

---

## 🏗️ Architecture & Generalization

The entire system is completely generalized so **ANY subreddit** can deploy it in under 5 minutes:

```
├── config.json                     <-- Subreddit name, branding, features toggle
├── aggregator.js                   <-- Pipeline: Reddit API + Gemini + Excel + JSON
├── index.html                      <-- Root GitHub Pages Dashboard UI
├── docs/                           <-- GitHub Pages Docs Folder
│   ├── index.html                  <-- Mirror Dashboard UI for /docs publishing
│   └── data/
│       ├── latest_insights.json    <-- Compiled live data feed
│       └── [Subreddit]_Master.xlsx <-- Direct downloadable master Excel
├── telegram_bot.js                 <-- Telegram Bot daemon (groups, DMs, approvals)
├── auth_manager.js                 <-- Dynamic role-based permissions whitelist
├── reddit_client.js                <-- Reddit API client (posts + official /about/traffic)
├── intelligence_engine.js          <-- Google Gemini 3.5 / 2.5 Flash synthesis engine
├── excel_exporter.js               <-- Multi-tab master Excel generator
├── demographics_engine.js          <-- Demographic modeling and velocity curves
└── .github/workflows/
    └── subreddit-insights.yml      <-- Automated daily GitHub Actions cron (00:00 UTC)
```

---

## 🚀 5-Minute Quickstart

### Step 1: Fork or Clone This Repository
Click **Use this template** or fork this repository to your GitHub account:
```bash
git clone https://github.com/YOUR_USERNAME/your-subreddit-insights.git
cd your-subreddit-insights
npm install
```

### Step 2: Configure Your Subreddit
Edit `config.json` with your community information:
```json
{
  "subreddit": "YourSubredditName",
  "communityName": "Your Community Name",
  "tagline": "Official Subreddit Community Intelligence & Operations Dashboard",
  "brandColor": "#FF6900",
  "features": {
    "geminiAI": true,
    "excelExport": true,
    "telegramAlerts": true
  },
  "telegram": {
    "botUsername": "YourBotUsername",
    "adminId": "YOUR_TELEGRAM_USER_ID"
  }
}
```

### Step 3: Set Up Credentials
Create a `.env` file for local testing (see `.env.example`):
```env
SUBREDDIT=YourSubredditName
REDDIT_CLIENT_ID=your_reddit_client_id
REDDIT_CLIENT_SECRET=your_reddit_client_secret
REDDIT_USERNAME=your_reddit_mod_username
REDDIT_PASSWORD=your_reddit_mod_password
GEMINI_API_KEY=your_gemini_api_key
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_CHAT_ID=your_telegram_chat_id
TELEGRAM_ADMIN_ID=your_telegram_user_id
```

> **Where to get keys:**
> - **Reddit API:** Create a "script" app at [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps).
> - **Gemini API:** Free key at [aistudio.google.com](https://aistudio.google.com/).
> - **Telegram Bot:** Create bot via [@BotFather](https://t.me/BotFather).
> - **Your Telegram ID:** Message [@userinfobot](https://t.me/userinfobot) to find your numeric ID.

### Step 4: Test Locally
```bash
# 1. Run Aggregation Pipeline (Generates JSON + Excel + runs AI)
npm run aggregate

# 2. Start the Telegram Bot Daemon
npm run bot
```

### Step 5: Enable Free 24/7 Cloud Automation (GitHub Actions)
1. In your GitHub repository, go to **Settings > Secrets and variables > Actions**.
2. Add the following repository secrets:
   - `REDDIT_CLIENT_ID`
   - `REDDIT_CLIENT_SECRET`
   - `REDDIT_USERNAME`
   - `REDDIT_PASSWORD`
   - `GEMINI_API_KEY`
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
3. Go to **Settings > Pages**:
   - Under **Build and deployment**, select **Source:** `Deploy from a branch`.
   - Select Branch: `main` / Folder: `/ (root)` (or `/docs`).
   - Click **Save**.
4. GitHub Actions will now automatically run the aggregation pipeline every day at **00:00 UTC**, commit the updated data, and publish it live to your GitHub Pages dashboard!

---

## 📱 Telegram Mini App & BotFather Setup

Turn your GitHub Pages dashboard into a native Telegram Mini App accessible directly inside your Telegram bot:

1. Open [@BotFather](https://t.me/BotFather) on Telegram.
2. Send `/mybots` and select your bot.
3. Select **Bot Settings > Menu Button > Configure menu button**.
4. Send your GitHub Pages URL:
   ```
   https://YOUR_USERNAME.github.io/YOUR_REPO/
   ```
5. Set the button title to: `📊 Live Dashboard`.
6. Now, any moderator tapping the menu button in your bot will see the full interactive HTML dashboard inside Telegram!

### Important: Adding Bot to Moderator Supergroups
1. Open [@BotFather](https://t.me/BotFather) and send `/setprivacy`. Select your bot and set it to **Disable** (this allows the bot to receive commands in group chats).
2. If the bot is already in your group, remove and re-add it (or promote it to Admin) for the privacy change to take effect.
3. Invite the bot to your group using:
   ```
   https://t.me/YOUR_BOT_USERNAME?startgroup=true
   ```

---

## 💬 Telegram Bot Command Reference

| Command | Usage | Description |
| :--- | :--- | :--- |
| `/help` | `/help` | Interactive manual with quick action buttons. |
| `/traffic` | `/traffic [dm]` | Official Reddit Mod Insights (pageviews, uniques, joins, queue health). |
| `/today` | `/today [dm]` | Live Gemini 3.5 Flash daily intelligence summary & mod highlights. |
| `/excel` | `/excel [dm]` | 5-Tab Master Bi-Monthly Excel workbook with 57-day mod traffic. |
| `/regions` | `/regions [dm]` | Geographic subscriber distribution breakdown. |
| `/devices` | `/devices [dm]` | Hardware, product, and ROM discussion breakdown. |
| `/auth` | `/auth list` | View whitelist and pending access requests (SuperAdmin only). |
| `/approve` | `/approve <id> <role>` | Approve user by Telegram ID (`admin`, `employee`, `mod`). |
| `/revoke` | `/revoke <id>` | Revoke a user's access permissions. |

---

## 📄 License
MIT License. Open-source and free for any Reddit moderation team.
