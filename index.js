import dotenv from 'dotenv';
dotenv.config();

import { RedditFetcher } from './reddit_client.js';
import { IntelligenceEngine } from './intelligence_engine.js';

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let defaultSubreddit = 'r/XiaomiGlobal';
const configPath = path.join(__dirname, 'config.json');
if (fs.existsSync(configPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (parsed.subreddit) defaultSubreddit = `r/${parsed.subreddit.replace(/^r\//i, '')}`;
  } catch (e) {}
}

const config = {
  geminiApiKey: process.env.GEMINI_API_KEY,
  telegramToken: process.env.TELEGRAM_BOT_TOKEN,
  telegramChatId: process.env.TELEGRAM_CHAT_ID,
  subreddit: process.env.SUBREDDIT || defaultSubreddit
};

const engine = new IntelligenceEngine(config);
const fetcher = new RedditFetcher(config);

async function main() {
  const mode = process.argv[2] || 'daily';
  console.log(`Starting Subreddit Insights Engine in [${mode.toUpperCase()}] mode...`);

  if (mode === 'weekly') {
    const res = await engine.runWeeklyRollup();
    console.log("Weekly Rollup sent to Telegram:", res.ok ? "SUCCESS ✅" : "FAILED ❌");
    return;
  }

  if (mode === 'monthly') {
    const res = await engine.runMonthlyReport();
    console.log("Monthly Report sent to Telegram:", res.ok ? "SUCCESS ✅" : "FAILED ❌");
    return;
  }

  // Daily Mode
  let posts = [];
  try {
    console.log("Fetching live posts from r/XiaomiGlobal...");
    posts = await fetcher.fetchSubredditPosts('XiaomiGlobal', 'hot', 25);
    console.log(`Fetched ${posts.length} live posts successfully.`);
  } catch (err) {
    console.warn("Live fetch note (using fallback topics if Reddit API unauthenticated):", err.message);
    // Provide sample active posts if unauthenticated
    posts = [
      {
        title: "HyperOS 2.0 Global Rollout Schedule - Device List",
        score: 184,
        num_comments: 112,
        flair: "Update / ROM",
        preview: "Timeline for 14T, 13 series, and Poco devices."
      },
      {
        title: "Xiaomi 15 Ultra camera specs leaked",
        score: 145,
        num_comments: 89,
        flair: "News / Leaks",
        preview: "200MP periscope sensor details."
      },
      {
        title: "Xiaomi 13T battery drain post-update discussion",
        score: 78,
        num_comments: 54,
        flair: "Help / Bug",
        preview: "Screen on time reduction reported after security update."
      }
    ];
  }

  const res = await engine.runDailyReport(posts);
  console.log("Daily Intelligence Report sent to Telegram:", res.ok ? "SUCCESS ✅" : "FAILED ❌");
}

main().catch(console.error);
