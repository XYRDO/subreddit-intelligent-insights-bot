import dotenv from 'dotenv';
dotenv.config();

// Test script for Gemini AI intelligence on r/XiaomiGlobal and Telegram delivery
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

// Sample recent topics and questions typical for r/XiaomiGlobal
const sampleData = {
  subreddit: "r/XiaomiGlobal",
  timeframe: "Daily Digest (Nov 27, 2026)",
  postCount: 42,
  commentCount: 685,
  posts: [
    {
      title: "HyperOS 2.0 Global Rollout Schedule - When is your device getting it?",
      score: 184,
      num_comments: 112,
      flair: "Update / ROM",
      preview: "Xiaomi just announced the official timeline for HyperOS 2.0 global devices. Here is the list including 14T series, 13 series, and Poco F6."
    },
    {
      title: "Xiaomi 15 Ultra camera module leak looks insane, but that bump...",
      score: 145,
      num_comments: 89,
      flair: "News / Leaks",
      preview: "New renders show a massive 200MP periscope zoom sensor. Anyone else worried about the phone being top heavy?"
    },
    {
      title: "Sudden battery drain on Xiaomi 13T after the latest patch",
      score: 78,
      num_comments: 54,
      flair: "Help / Bug",
      preview: "Since yesterday's security patch, screen-on time dropped from 7h to barely 4h. Android System usage is over 35%. Anyone else experiencing this?"
    },
    {
      title: "Reminder: Beware of fake HyperOS download links floating around",
      score: 92,
      num_comments: 19,
      flair: "Moderator / PSA",
      preview: "Several users reported telegram channels claiming to have early HyperOS 2 beta zip files. Do not flash these, they contain malware."
    },
    {
      title: "Xiaomi Pad 7 vs Pad 6: Is the upgrade worth it for note-taking?",
      score: 63,
      num_comments: 41,
      flair: "Discussion",
      preview: "Looking to buy a tablet for university classes. The Snapdragon 7+ Gen 3 sounds great, but Pad 6 is heavily discounted right now."
    }
  ]
};

async function generateIntelligenceReport(data) {
  const prompt = `Analyze the following subreddit activity for ${data.subreddit} and generate a concise, high-value moderator & community intelligence report.

Subreddit Activity Data:
- Subreddit: ${data.subreddit}
- Timeframe: ${data.timeframe}
- Total Submissions: ${data.postCount}
- Total Comments: ${data.commentCount}

Recent Threads:
${JSON.stringify(data.posts, null, 2)}

Instructions:
1. Return ONLY the final formatted report. Do NOT include thinking steps, preamble, or markdown codeblocks.
2. Format cleanly using standard HTML tags: <b>bold</b>, <i>italic</i>, and emojis. Ensure ALL HTML tags are properly closed.
3. Structure:
📊 <b>${data.subreddit} Intelligence Digest — ${data.timeframe}</b>

🌡️ <b>Community Mood:</b> [Sentiment breakdown, e.g. 75% Enthusiastic, 25% Frustrated with battery]

🚀 <b>Top Trending Topics:</b>
• [Key topic 1 summary]
• [Key topic 2 summary]

⚠️ <b>Mod Attention & Pain Points:</b>
• [Repeated bugs, duplicate questions, or safety alerts]

📈 <b>Activity Snapshot:</b>
• Submissions: ${data.postCount} | Comments: ${data.commentCount}
• Most active thread: [Title]

💡 <b>Mod Recommendation:</b>
• [Actionable advice for moderators]`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${GEMINI_API_KEY}`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4000,
      }
    })
  });

  const resJson = await response.json();
  if (resJson.error) {
    throw new Error(resJson.error.message);
  }

  let text = resJson.candidates[0].content.parts[0].text.trim();
  text = text.replace(/^```html\s*/i, '').replace(/```$/i, '').trim();
  return text;
}

async function sendToTelegram(text) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  
  // Try sending as HTML
  let response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: text,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    })
  });

  let resData = await response.json();
  if (!resData.ok) {
    console.warn("HTML parse failed, falling back to plain text...", resData.description);
    const plainText = text.replace(/<[^>]*>/g, '');
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: plainText,
        disable_web_page_preview: true
      })
    });
    resData = await response.json();
  }

  return resData;
}

async function main() {
  console.log("Analyzing with Gemini 2.0 Flash...");
  const report = await generateIntelligenceReport(sampleData);
  console.log("\nGenerated Report:\n", report);

  console.log("\nSending to Telegram...");
  const tgResult = await sendToTelegram(report);
  console.log("Telegram Result:", tgResult.ok ? "SUCCESS ✅" : "FAILED ❌", tgResult);
}

main().catch(console.error);
