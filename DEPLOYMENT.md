# 🚀 Complete Deployment Guide: GitHub Pages & Telegram Intelligence Bot

This guide walks you through deploying the **Subreddit Community Intelligence Dashboard** on GitHub Pages and connecting it to your Telegram bot as a Mini App.

---

## 📋 Table of Contents
1. [Prerequisites](#1-prerequisites)
2. [Step 1: Reddit API Credentials](#2-step-1-reddit-api-credentials)
3. [Step 2: Google Gemini AI Key](#3-step-2-google-gemini-ai-key)
4. [Step 3: Telegram Bot Setup (@BotFather)](#4-step-3-telegram-bot-setup-botfather)
5. [Step 4: Push to GitHub](#5-step-4-push-to-github)
6. [Step 5: Configure GitHub Secrets](#6-step-5-configure-github-secrets)
7. [Step 6: Enable GitHub Pages](#7-step-6-enable-github-pages)
8. [Step 7: Configure Telegram Mini App (Menu Button)](#8-step-7-configure-telegram-mini-app-menu-button)
9. [Step 8: Adding Bot to Moderator Supergroups](#9-step-8-adding-bot-to-moderator-supergroups)

---

## 1. Prerequisites
- A GitHub account.
- A Reddit moderator account on your target subreddit.
- A Telegram account.
- Node.js 20+ installed on your local machine (optional, for local testing).

---

## 2. Step 1: Reddit API Credentials
To query official Reddit traffic (`/about/traffic`) and moderation metrics:
1. Log into Reddit with your moderator account.
2. Navigate to [https://www.reddit.com/prefs/apps](https://www.reddit.com/prefs/apps).
3. Scroll down and click **create another app...** (or **create app**).
4. Fill in the form:
   - **name:** `Subreddit Intelligence Bot`
   - **type:** Select **script** (vital for automated background scripts).
   - **description:** `Subreddit moderation analytics and intelligence bot.`
   - **about url:** (optional)
   - **redirect uri:** `http://localhost:8080` (required placeholder).
5. Click **create app**.
6. Note down:
   - **Client ID:** The string directly under the app name (e.g. `14_characters_string`).
   - **Client Secret:** The secret string labeled `secret`.
   - **Username & Password:** Your Reddit account credentials.

---

## 3. Step 2: Google Gemini AI Key
1. Go to [Google AI Studio](https://aistudio.google.com/).
2. Sign in with your Google account.
3. Click **Get API key** and create a new key.
4. Copy the key (free tier is fully sufficient for daily/weekly digests).

---

## 4. Step 3: Telegram Bot Setup (@BotFather)
1. Open Telegram and search for [@BotFather](https://t.me/BotFather).
2. Send `/newbot`.
3. Provide a display name (e.g. `Xiaomi Global Insights Bot`).
4. Provide a username ending in `bot` (e.g. `MySubredditInsightsBot`).
5. BotFather will provide your **HTTP API Token** (`TELEGRAM_BOT_TOKEN`).
6. Get your numeric Telegram ID:
   - Message [@userinfobot](https://t.me/userinfobot) or [@raw_data_bot](https://t.me/raw_data_bot).
   - Copy the numeric `Id` (e.g. `123456789`). This is your `TELEGRAM_ADMIN_ID`.

---

## 5. Step 4: Push to GitHub
If you haven't pushed the codebase to GitHub yet:
```bash
git init
git add .
git commit -m "Initial commit: Subreddit Intelligence System"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git push -u origin main
```

---

## 6. Step 5: Configure GitHub Secrets
1. Go to your GitHub repository.
2. Click **Settings** (top tab) > **Secrets and variables** (left sidebar) > **Actions**.
3. Under **Repository secrets**, click **New repository secret** for each of:

| Secret Name | Value |
| :--- | :--- |
| `REDDIT_CLIENT_ID` | Your Reddit Script App Client ID |
| `REDDIT_CLIENT_SECRET` | Your Reddit App Secret |
| `REDDIT_USERNAME` | Your Reddit Mod Username |
| `REDDIT_PASSWORD` | Your Reddit Account Password |
| `GEMINI_API_KEY` | Your Google Gemini API Key |
| `TELEGRAM_BOT_TOKEN` | Token from @BotFather |
| `TELEGRAM_CHAT_ID` | Your Group Chat ID (e.g. `-1001938005650`) or User ID |

---

## 7. Step 6: Enable GitHub Pages
1. In your GitHub repository, click **Settings** > **Pages** (left sidebar).
2. Under **Build and deployment**:
   - **Source:** Select `Deploy from a branch`.
   - **Branch:** Select `main` and folder `/ (root)` or `/docs`.
   - Click **Save**.
3. After ~1 minute, GitHub will display your live URL:
   ```
   https://YOUR_USERNAME.github.io/YOUR_REPO_NAME/
   ```
4. Visit the URL in your browser to verify your live dashboard!

---

## 8. Step 7: Configure Telegram Mini App (Menu Button)
To embed this dashboard directly into Telegram:
1. Open [@BotFather](https://t.me/BotFather).
2. Send `/mybots` and choose your bot.
3. Tap **Bot Settings** > **Menu Button** > **Configure menu button**.
4. BotFather will ask for the Web App URL:
   Paste your GitHub Pages URL:
   ```
   https://YOUR_USERNAME.github.io/YOUR_REPO_NAME/
   ```
5. BotFather will ask for a button title:
   Send: `📊 Live Dashboard`
6. Done! Open your bot in Telegram and you will see the **📊 Live Dashboard** button in the bottom left corner next to the chat bar.

---

## 9. Step 8: Adding Bot to Moderator Supergroups

### Disable Telegram Group Privacy Mode
By default, Telegram bots cannot see regular messages in group chats:
1. In [@BotFather](https://t.me/BotFather), send `/setprivacy`.
2. Select your bot.
3. Tap **Disable**.

> ⚠️ **Important:** If your bot was already added to the group prior to disabling privacy, Telegram requires you to remove the bot from the group and re-add it, or promote it to Group Administrator.

### Invite the Bot
Use this 1-click link to add your bot to any group:
```
https://t.me/YOUR_BOT_USERNAME?startgroup=true
```

---

## 🔁 Verification Checklist

- [x] `config.json` has your subreddit name and custom branding.
- [x] `docs/data/latest_insights.json` is generated and loads on the dashboard.
- [x] GitHub Actions workflow `.github/workflows/subreddit-insights.yml` runs successfully.
- [x] Telegram bot responds to `/help` and `/traffic` in private DMs and groups.
- [x] Inline approval buttons alert the SuperAdmin when a new user registers.
- [x] Private DM routing (`/excel dm`, `/today dm`) delivers files directly to user DMs.
