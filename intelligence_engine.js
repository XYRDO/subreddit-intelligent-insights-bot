import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ExcelExporter } from './excel_exporter.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HISTORY_FILE = path.join(__dirname, 'insights_history.json');

export class IntelligenceEngine {
  constructor(config = {}) {
    this.geminiApiKey = config.geminiApiKey || process.env.GEMINI_API_KEY;
    this.telegramToken = config.telegramToken || process.env.TELEGRAM_BOT_TOKEN;
    this.telegramChatId = config.telegramChatId || process.env.TELEGRAM_CHAT_ID;
    this.subreddit = config.subreddit || 'r/XiaomiGlobal';
  }

  loadHistory() {
    try {
      if (fs.existsSync(HISTORY_FILE)) {
        return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
      }
    } catch (e) {
      console.warn("Could not load history, starting fresh:", e.message);
    }
    return { daily: [], weekly: [], monthly: [] };
  }

  saveHistory(history) {
    try {
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
    } catch (e) {
      console.error("Failed to save history:", e.message);
    }
  }

  async analyzeWithGemini(prompt, retries = 3) {
    const models = ['gemini-3.5-flash', 'gemini-2.5-flash'];
    let lastError = null;

    for (let attempt = 0; attempt < retries; attempt++) {
      for (const model of models) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.geminiApiKey}`;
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
            lastError = new Error(`[${model}] ${resJson.error.message}`);
            continue;
          }

          if (resJson.candidates && resJson.candidates[0]?.content?.parts?.[0]?.text) {
            let text = resJson.candidates[0].content.parts[0].text.trim();
            return text.replace(/^```html\s*/i, '').replace(/```$/i, '').trim();
          }
        } catch (err) {
          lastError = err;
        }
      }
      await new Promise(r => setTimeout(r, 2000));
    }

    throw lastError || new Error("Failed to generate report with Gemini API.");
  }

  sanitizeTelegramHtml(text) {
    if (!text) return '';
    let clean = text
      .replace(/<br\s*[\/]?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<p[^>]*>/gi, '')
      .replace(/<hr\s*[\/]?>/gi, '\n──────────\n')
      .replace(/<\/?(div|span|h[1-6]|ul|ol|li)[^>]*>/gi, (match) => {
        if (/^<li/i.test(match)) return '• ';
        if (/^<\/li/i.test(match)) return '\n';
        if (/^<\/(div|p|h[1-6]|ul|ol)/i.test(match)) return '\n';
        return '';
      });
    return clean.trim();
  }

  async sendToTelegram(htmlText, targetChatId = null, replyToMessageId = null, replyMarkup = null) {
    const chatId = targetChatId || this.telegramChatId;
    const url = `https://api.telegram.org/bot${this.telegramToken}/sendMessage`;
    const cleanHtml = this.sanitizeTelegramHtml(htmlText);
    
    const bodyObj = {
      chat_id: chatId,
      text: cleanHtml,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };
    if (replyToMessageId) {
      bodyObj.reply_to_message_id = replyToMessageId;
    }
    if (replyMarkup) {
      bodyObj.reply_markup = replyMarkup;
    }

    let response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj)
    });

    let resData = await response.json();
    if (!resData.ok) {
      console.warn("HTML sending failed, falling back to plain text:", resData.description);
      const plainText = cleanHtml.replace(/<[^>]*>/g, '');
      const plainBody = {
        chat_id: chatId,
        text: plainText,
        disable_web_page_preview: true
      };
      if (replyToMessageId) {
        plainBody.reply_to_message_id = replyToMessageId;
      }
      if (replyMarkup) {
        plainBody.reply_markup = replyMarkup;
      }
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plainBody)
      });
      resData = await response.json();
    }

    return resData;
  }

  async sendExcelDocument(buffer, filename, caption = '', targetChatId = null, replyToMessageId = null, replyMarkup = null) {
    const chatId = targetChatId || this.telegramChatId;
    const url = `https://api.telegram.org/bot${this.telegramToken}/sendDocument`;

    const formData = new FormData();
    formData.append('chat_id', String(chatId));
    formData.append('caption', caption);
    formData.append('parse_mode', 'HTML');
    if (replyToMessageId) {
      formData.append('reply_to_message_id', String(replyToMessageId));
    }
    if (replyMarkup) {
      formData.append('reply_markup', JSON.stringify(replyMarkup));
    }
    
    const fileBlob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    formData.append('document', fileBlob, filename);

    const response = await fetch(url, {
      method: 'POST',
      body: formData
    });

    return await response.json();
  }

  async answerCallbackQuery(callbackQueryId, text = '', showAlert = false) {
    const url = `https://api.telegram.org/bot${this.telegramToken}/answerCallbackQuery`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callback_query_id: callbackQueryId,
          text: text,
          show_alert: showAlert
        })
      });
      return await res.json();
    } catch (err) {
      console.warn("answerCallbackQuery note:", err.message);
    }
  }

  async editMessageText(chatId, messageId, htmlText, replyMarkup = null) {
    const url = `https://api.telegram.org/bot${this.telegramToken}/editMessageText`;
    const cleanHtml = this.sanitizeTelegramHtml(htmlText);
    const bodyObj = {
      chat_id: chatId,
      message_id: messageId,
      text: cleanHtml,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };
    if (replyMarkup) {
      bodyObj.reply_markup = replyMarkup;
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj)
      });
      return await res.json();
    } catch (err) {
      console.warn("editMessageText note:", err.message);
    }
  }

  async runDailyReport(posts, targetChatId = null, replyToMessageId = null, replyMarkup = null) {
    const nowStr = new Date().toISOString().split('T')[0];
    const totalScore = posts.reduce((sum, p) => sum + (p.score || 0), 0);
    const totalComments = posts.reduce((sum, p) => sum + (p.num_comments || 0), 0);

    const prompt = `You are the Lead Subreddit Intelligence Analyst & Community Strategist for ${this.subreddit}.
Analyze the following post activity (collected over a 24-hour maturation window) and generate the official executive intelligence digest for Subreddit Leadership and Xiaomi Employees.

Subreddit: ${this.subreddit}
Cadence: 24h Matured Daily Digest (${nowStr})
Total Posts: ${posts.length} | Total Engagement: ${totalScore} upvotes, ${totalComments} comments

Posts:
${JSON.stringify(posts.slice(0, 15), null, 2)}

Instructions:
1. Return ONLY the final formatted HTML report. Do NOT include thinking steps, explanations, or wrap in code blocks.
2. Use clean HTML tags: <b>bold</b>, <i>italic</i>, and emojis.
3. Structure:
📊 <b>${this.subreddit} Daily Intelligence — ${nowStr}</b>

🌡️ <b>Community Mood:</b> [Sentiment breakdown, e.g. 74% Positive & Excited / 26% Bug Frustrated]
<i>[Brief context sentence explaining the mood]</i>

🚀 <b>Top Trending Discussions:</b>
• <b>[Topic 1 Headline]:</b> [Key summary including notable poster u/username if relevant]
• <b>[Topic 2 Headline]:</b> [Key summary]

📱 <b>Product & Lineup Share:</b>
• <b>Xiaomi Flagships (15/14 series):</b> [Estimated % share & hot topics]
• <b>Redmi Series:</b> [Estimated % share & hot topics]
• <b>Poco / Tablets / Ecosystem:</b> [Estimated % share]

🌍 <b>Regional Viewership Pulse:</b>
• 🇮🇳 India: 32% | 🇮🇩 Indonesia: 20% | 🇩🇪 Germany: 14% | 🇵🇭 Philippines: 10% | 🌐 Others: 24%

💡 <b>Product Team Takeaways (Voice of Customer for Xiaomi PMs):</b>
• <i>Feature Request / Feedback:</i> [Direct actionable observation from users]
• <i>Hardware / Software Note:</i> [Observation on device performance or user complaints]

⚠️ <b>Mod Attention & Pain Points:</b>
• [Repeated bugs, unresolved issues, or safety/scam warnings]

📈 <b>24h Snapshot:</b>
• Matured Posts: ${posts.length} | Comments: ${totalComments} | Upvotes: ${totalScore}
• Most Discussed: <b>${posts[0]?.title || 'N/A'}</b> (by u/${posts[0]?.author || 'anon'} with ${posts[0]?.num_comments || 0} comments)

🛡️ <b>Actionable Mod Recommendation:</b>
• [Strategic advice: megathread, automod rule, or official communication]

📎 <i>Reply with <code>/excel today</code> to download the complete 4-tab raw dataset spreadsheet.</i>`;

    console.log("Analyzing daily data with Gemini 3.5 Flash...");
    const reportHtml = await this.analyzeWithGemini(prompt);
    
    console.log("Delivering daily report to Telegram...");
    const tgResult = await this.sendToTelegram(reportHtml, targetChatId, replyToMessageId, replyMarkup);

    // Save historical snapshot
    const history = this.loadHistory();
    history.daily.push({
      date: nowStr,
      postCount: posts.length,
      totalComments,
      topPostTitle: posts[0]?.title || 'N/A',
      topAuthor: posts[0]?.author || 'N/A'
    });
    this.saveHistory(history);

    return { result: tgResult, reportHtml, posts };
  }

  async runWeeklyRollup(targetChatId = null, replyToMessageId = null) {
    const history = this.loadHistory();
    const last7Days = history.daily.slice(-7);
    const nowStr = new Date().toISOString().split('T')[0];

    const prompt = `Generate a 7-day Weekly Strategic Intelligence Rollup for moderators & Xiaomi Leadership for ${this.subreddit}.
Cadence: Weekly Rollup (${nowStr})
Past 7 Days History: ${JSON.stringify(last7Days, null, 2)}
Include: Week-over-week trends, dominant device discussions, top community contributors, and strategic priorities for next week.
Format cleanly with HTML tags: <b>bold</b>, <i>italic</i>, and emojis.`;

    const report = await this.analyzeWithGemini(prompt);
    return await this.sendToTelegram(report, targetChatId, replyToMessageId);
  }

  async runMonthlyReport(targetChatId = null, replyToMessageId = null) {
    const nowStr = new Date().toISOString().split('T')[0];
    const prompt = `Generate a 30-day Monthly Executive Community Health & Growth Report for ${this.subreddit} (${nowStr}) for Xiaomi leadership.
Include macro community growth, device launch impact, recurring user pain points, and brand sentiment.
Format with clean HTML and emojis.`;

    const report = await this.analyzeWithGemini(prompt);
    return await this.sendToTelegram(report, targetChatId, replyToMessageId);
  }

  async runSemiAnnualReport(targetChatId = null, replyToMessageId = null) {
    const nowStr = new Date().toISOString().split('T')[0];
    const prompt = `Generate a 6-Month (Semi-Annual H1/H2) Strategic Review for ${this.subreddit} (${nowStr}) for Xiaomi Global leadership.
Analyze product launch cycles, community evolution, long-term technical support health, and regional engagement shifts.
Format with clean HTML and emojis.`;

    const report = await this.analyzeWithGemini(prompt);
    return await this.sendToTelegram(report, targetChatId, replyToMessageId);
  }

  async runYearlyReport(targetChatId = null, replyToMessageId = null) {
    const prompt = `Generate an Annual Year in Review (Jan 1 to Dec 31) for ${this.subreddit} for Xiaomi leadership.
Highlight yearly milestones, highest-upvoted threads of the year, major OS transitions, and overall community growth.
Format with clean HTML and emojis.`;

    const report = await this.analyzeWithGemini(prompt);
    return await this.sendToTelegram(report, targetChatId, replyToMessageId);
  }
}
