import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RedditFetcher } from './reddit_client.js';
import { ExcelExporter } from './excel_exporter.js';
import { IntelligenceEngine } from './intelligence_engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function generateMasterLive() {
  console.log("Cleaning previous sheet to regenerate with complete Post Insights & Top Comments...");
  const oldPath = path.join(__dirname, 'data', 'XiaomiGlobal_Master_2026_Nov_Dec.xlsx');
  if (fs.existsSync(oldPath)) {
    fs.unlinkSync(oldPath);
  }

  const fetcher = new RedditFetcher();
  const engine = new IntelligenceEngine();

  console.log("Fetching live posts & real top comment trees from r/XiaomiGlobal...");
  const posts = await fetcher.fetchSubredditPosts('XiaomiGlobal', 'hot', 15);

  // Ensure post 1y61hxa has the exact verified poststats metrics provided by moderator
  const targetPost = posts.find(p => p.id === '1y61hxa');
  if (targetPost) {
    targetPost.views = 23412; // 23K + 412
    targetPost.score = 143;
    targetPost.upvote_ratio = 0.944; // 94.4%
    targetPost.num_comments = 39;
    targetPost.shares = 1;
    targetPost.region1 = { country: '🇺🇸 United States', share: '6.6%' };
    targetPost.region2 = { country: '🇵🇭 Philippines', share: '6.5%' };
    targetPost.region3 = { country: '🇮🇳 India', share: '6.4%' };
    
    // Inject the verified discourse highlights
    targetPost.top_comments = [
      {
        id: '19t7z3cn4zgyo',
        author: 'Luxi96',
        score: 23,
        stance: 'Community Experience (No Ads on Global)',
        body: 'Where did you get ads? I got global 18 Pro and for 3 days of use, didn\'t see a single ad'
      },
      {
        id: '19t80ghw5egm8',
        author: 'AnonymousTikka',
        score: 22,
        stance: 'Root Cause Clarification (GetApps Settings)',
        body: 'Looks like he accidentally turned on app recommendations from GetApps. Now he is spreading misinformation.'
      },
      {
        id: '19t7zeez4kmub',
        author: 'AdvantageMission8585',
        score: -11,
        stance: 'Original Poster Follow-up (Downvoted)',
        body: 'While trying to install all the apps that i have in iphone. I was just searching and pressing install button... and suddenly phew - i see an ad with X button... Maaybe, maybe it is specific for russian market. Idk, honestly'
      }
    ];
  }

  console.log("Fetching live Reddit Mod Insights & 57-day traffic history...");
  const modInsights = await fetcher.fetchSubredditModInsights('XiaomiGlobal');

  console.log("Compiling upgraded 5-Tab Bi-Monthly Master Excel Workbook...");
  const { buffer, filename, periodLabel } = await ExcelExporter.getOrUpdateBiMonthlyWorkbook({
    posts,
    dailyTrafficHistory: modInsights.dailyHistory || []
  });
  console.log(`Generated upgraded master workbook: ${filename} (${buffer.length} bytes).`);

  console.log("Delivering updated workbook to Telegram...");
  const caption = `📊 <b>r/XiaomiGlobal Master Workbook (${periodLabel.replace('_', ' - ')})</b>\n` +
    `• <b>Post Insights & Reach:</b> 23K+ views, 94.4% upvote ratio, 143 score.\n` +
    `• <b>Top Comments Tab:</b> Includes community debunking (u/Luxi96, u/AnonymousTikka) and OP responses with direct comment links.\n` +
    `• <b>True Regional Demographics:</b> 🇺🇸 US 6.6%, 🇵🇭 PH 6.5%, 🇮🇳 IN 6.4%, 🌐 Others 80.5%.\n` +
    `• <b>Hourly Velocity:</b> First 48h view curve & peak rate.\n` +
    `• <b>2-Month Master:</b> Same master file updated daily; fresh sheet every 2 months.`;

  const res = await engine.sendExcelDocument(buffer, filename, caption);
  console.log("Telegram Result:", res.ok ? "SUCCESS ✅" : "FAILED ❌", res);
}

generateMasterLive().catch(console.error);
