import { Devvit } from '@devvit/public-api';

Devvit.configure({
  redditAPI: true,
  http: true,
  redis: true,
  scheduler: true,
});

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

async function sendTelegramMessage(text: string) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });
}

// Scheduled Daily Intelligence Job
Devvit.addSchedulerJob({
  name: 'daily_subreddit_insights',
  onRun: async (event, context) => {
    console.log('Running Devvit Daily Intelligence Job for r/XiaomiGlobal...');
    
    // Fetch top posts from XiaomiGlobal
    const posts = await context.reddit.getHotPosts({
      subredditName: 'XiaomiGlobal',
      limit: 15,
    }).all();

    const postSummaries = posts.map(p => ({
      title: p.title,
      score: p.score,
      num_comments: p.numberOfComments,
      flair: p.flair?.text || 'General',
    }));

    const prompt = `Analyze this daily subreddit activity for r/XiaomiGlobal and generate a concise moderator intelligence report:
${JSON.stringify(postSummaries, null, 2)}
Format cleanly with HTML tags: <b>bold</b>, <i>italic</i>, and emojis.`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    const res = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 3000 },
      }),
    });

    const resJson = await res.json();
    const reportText = resJson.candidates?.[0]?.content?.parts?.[0]?.text || 'No insights generated.';
    
    await sendTelegramMessage(reportText);
  },
});

// Mod UI Menu Item to manually trigger a report from Reddit
Devvit.addMenuItem({
  label: 'Trigger Telegram Insights Report',
  location: 'subreddit',
  forUserType: 'moderator',
  onPress: async (event, context) => {
    await context.scheduler.runJob({
      name: 'daily_subreddit_insights',
      when: new Date(Date.now() + 1000),
    });
    context.ui.showToast('🚀 Insights report triggered! Check Telegram in a few moments.');
  },
});

export default Devvit;
