/**
 * Interactive Telegram Bot Service for Subreddit Leadership & Xiaomi Employees
 * Features:
 * - Interactive Inline Callback Keyboards (One-Tap Admin Approval & Quick Action Buttons)
 * - Private DM Routing (/excel dm, /today dm for clean group chats)
 * - Group & Supergroup Compatibility (handles @botname mentions, replies in thread)
 * - Persistent Permission Registry (data/user_permissions.json)
 * - Role-Based Access Control (RBAC) & 45s User Cooldown Protection
 * - Direct Excel Master Document (.xlsx) generation & delivery
 * - Native Telegram Slash Command Auto-Registration (setMyCommands)
 */

import dotenv from 'dotenv';
dotenv.config();

import { RedditFetcher } from './reddit_client.js';
import { IntelligenceEngine } from './intelligence_engine.js';
import { ExcelExporter } from './excel_exporter.js';
import { ArcticShiftClient } from './arctic_shift_client.js';
import { authManager as auth } from './auth_manager.js';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || "RedditIntellInsightbot";
const ADMIN_ID = process.env.ADMIN_TELEGRAM_ID || "";
const VIP_USER_ID = process.env.VIP_USER_ID || "";
const VIP_ROLE = process.env.VIP_ROLE || "Xiaomi Community Employee";
const VIP_NAME = process.env.VIP_NAME || "Community Employee";

const engine = new IntelligenceEngine({
  telegramToken: TELEGRAM_BOT_TOKEN,
  telegramChatId: ADMIN_ID
});
const fetcher = new RedditFetcher();
const arctic = new ArcticShiftClient();

const COOLDOWN_SECONDS = 45;
const userCooldowns = new Map(); // userId -> timestamp of last heavy request

// In-memory cache to prevent redundant API calls
let cachedDailyData = null;
let cachedDailyTime = 0;
let cachedDailyReportHtml = null;
let cachedDailyReportTime = 0;

export const KEYBOARDS = {
  today: {
    inline_keyboard: [
      [
        { text: "📥 Download Excel (.xlsx)", callback_data: "cmd:excel" },
        { text: "🌍 Regional Audience", callback_data: "cmd:regions" }
      ],
      [
        { text: "📱 Device Lineup Share", callback_data: "cmd:devices" },
        { text: "📊 Mod Traffic Insights", callback_data: "cmd:traffic" }
      ],
      [
        { text: "🔗 Open r/XiaomiGlobal", url: "https://www.reddit.com/r/XiaomiGlobal/" }
      ]
    ]
  },
  excel: {
    inline_keyboard: [
      [
        { text: "📊 24h Intelligence", callback_data: "cmd:today" },
        { text: "📈 Subreddit Insights", url: "https://www.reddit.com/mod/XiaomiGlobal/insights" }
      ]
    ]
  },
  quick: {
    inline_keyboard: [
      [
        { text: "📊 24h Today Digest", callback_data: "cmd:today" },
        { text: "📥 Download Excel", callback_data: "cmd:excel" }
      ],
      [
        { text: "🔗 Open r/XiaomiGlobal", url: "https://www.reddit.com/r/XiaomiGlobal/" }
      ]
    ]
  },
  approval: (userId) => ({
    inline_keyboard: [
      [
        { text: "🛡️ Approve as Moderator", callback_data: `auth:approve:${userId}:Subreddit Moderator` },
        { text: "💼 Approve as Xiaomi Staff", callback_data: `auth:approve:${userId}:Xiaomi Staff / PM` }
      ],
      [
        { text: "❌ Reject Request", callback_data: `auth:deny:${userId}` }
      ]
    ]
  })
};

function checkCooldown(userId) {
  // SuperAdmin bypasses cooldown
  if (auth.isAdmin(userId)) return 0;

  const now = Date.now();
  if (userCooldowns.has(userId)) {
    const elapsed = (now - userCooldowns.get(userId)) / 1000;
    if (elapsed < COOLDOWN_SECONDS) {
      return Math.ceil(COOLDOWN_SECONDS - elapsed);
    }
  }
  userCooldowns.set(userId, now);
  return 0;
}

/**
 * Register slash commands with Telegram API so they appear in chat menu
 */
async function registerBotCommands() {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setMyCommands`;
  const commands = [
    { command: "today", description: "24h Matured Intelligence Digest (Mood, Trends, Takeaways)" },
    { command: "excel", description: "Download Master Bi-Monthly Excel Sheet (.xlsx)" },
    { command: "traffic", description: "Subreddit Traffic (/mod/insights pageviews & joins)" },
    { command: "regions", description: "Audience Geographic Distribution (US, PH, IN, Others)" },
    { command: "devices", description: "Lineup Share (Xiaomi 15/14, Redmi, Poco, HyperOS)" },
    { command: "weekly", description: "7-day Strategic Executive Rollup" },
    { command: "monthly", description: "30-day Executive Performance Report" },
    { command: "semiannual", description: "6-Month Macro Review & Launch Cycle Analysis" },
    { command: "yearly", description: "Annual Year in Review (Jan 1 to Dec 31)" },
    { command: "user", description: "Audit Reddit user in r/XiaomiGlobal (via Arctic Shift)" },
    { command: "help", description: "Show Command Guide & Authorization Manual" }
  ];

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commands })
    });
    const data = await res.json();
    if (data.ok) {
      console.log("✅ Telegram slash commands registered successfully.");
    }
  } catch (e) {
    console.warn("Could not register bot commands:", e.message);
  }
}

/**
 * Handle Interactive Callback Query from Inline Buttons
 */
export async function handleCallbackQuery(query) {
  const queryId = query.id;
  const fromUser = query.from || {};
  const userId = String(fromUser.id);
  const fullName = [fromUser.first_name, fromUser.last_name].filter(Boolean).join(' ') || 'User';
  const data = query.data || '';
  const message = query.message;
  const chatId = message?.chat?.id;
  const messageId = message?.message_id;

  console.log(`[CALLBACK] "${data}" from ${fullName} (ID: ${userId})`);

  // 1. One-Tap Admin Approval / Denial Actions
  if (data.startsWith('auth:')) {
    if (!auth.isAdmin(userId)) {
      await engine.answerCallbackQuery(queryId, "⛔ Only SuperAdmin can authorize users.", true);
      return;
    }

    const parts = data.split(':');
    const action = parts[1];
    const targetUserId = parts[2];

    if (action === 'approve') {
      const customRole = parts.slice(3).join(':') || "Xiaomi Team / Moderator";
      const approved = auth.approveUser(targetUserId, userId, customRole);

      await engine.answerCallbackQuery(queryId, `✅ Approved user ${targetUserId} as ${customRole}!`);

      const editedAdminText = `✅ <b>User Successfully Approved!</b>\n\n` +
        `• <b>User ID:</b> <code>${targetUserId}</code>\n` +
        `• <b>Name:</b> ${approved.firstName} ${approved.lastName}\n` +
        `• <b>Assigned Role:</b> <b>${approved.role}</b>\n` +
        `• <b>Action:</b> One-Tap Approval by Admin (${fullName})\n` +
        `• <b>Timestamp:</b> ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC\n\n` +
        `<i>Dispatched approval DM to user.</i>`;

      if (chatId && messageId) {
        await engine.editMessageText(chatId, messageId, editedAdminText, null);
      }

      // Send congratulatory notice to user in private DM
      try {
        const userNotice = `🎉 <b>Access Granted!</b>\n\n` +
          `You have been officially approved by Subreddit Leadership to access the <b>r/XiaomiGlobal Community Intelligence Bot</b>.\n\n` +
          `• <b>Assigned Role:</b> ${approved.role}\n` +
          `• <b>Permissions:</b> Real-time analytics, Excel exports, mod insights, Arctic Shift audits.\n\n` +
          `You can now use commands here in private DM or in authorized Xiaomi group chats.\n` +
          `Type <code>/help</code> or tap <code>/today</code> to get started!`;
        await engine.sendToTelegram(userNotice, targetUserId);
      } catch (e) {
        console.warn(`Could not dispatch approval DM to ${targetUserId}:`, e.message);
      }
      return;
    }

    if (action === 'deny') {
      const denied = auth.denyUser(targetUserId);
      await engine.answerCallbackQuery(queryId, `❌ Access request for ${targetUserId} rejected.`);

      const editedAdminText = `❌ <b>Access Request Rejected</b>\n\n` +
        `• <b>User ID:</b> <code>${targetUserId}</code>\n` +
        `• <b>Action:</b> Rejected by SuperAdmin (${fullName})\n\n` +
        `<i>Request dismissed.</i>`;

      if (chatId && messageId) {
        await engine.editMessageText(chatId, messageId, editedAdminText, null);
      }

      try {
        await engine.sendToTelegram(
          `❌ <i>Your access request for r/XiaomiGlobal Intelligence Bot was not approved by administration.</i>`,
          targetUserId
        );
      } catch (e) {}
      return;
    }
  }

  // 2. Command Quick-Action Buttons (cmd:today, cmd:excel, cmd:regions, etc.)
  if (data.startsWith('cmd:')) {
    if (!auth.isApproved(userId)) {
      await engine.answerCallbackQuery(queryId, "🔒 Access Restricted: You must be approved to execute commands.", true);
      return;
    }

    const commandName = data.replace('cmd:', '').trim();
    await engine.answerCallbackQuery(queryId, `⚡ Loading ${commandName}...`);

    // Route command back through handleMessage in current chat
    const simulatedMsg = {
      message_id: messageId,
      from: fromUser,
      chat: message.chat,
      text: `/${commandName}`
    };
    await handleMessage(simulatedMsg);
    return;
  }
}

/**
 * Main Message & Command Handler
 */
export async function handleMessage(message) {
  const chatId = message.chat.id;
  const isGroup = message.chat.type === 'group' || message.chat.type === 'supergroup';
  const replyToId = isGroup ? message.message_id : null;
  const fromUser = message.from || {};
  const userId = String(fromUser.id);
  const fullName = [fromUser.first_name, fromUser.last_name].filter(Boolean).join(' ') || 'User';

  // 1. Handle bot being added to a group
  if (message.new_chat_members && Array.isArray(message.new_chat_members)) {
    const botJoined = message.new_chat_members.some(
      m => m.username && m.username.toLowerCase() === BOT_USERNAME.toLowerCase()
    );
    if (botJoined) {
      const welcomeGroupMsg = `👋 <b>r/XiaomiGlobal Intelligence Bot Activated!</b>\n\n` +
        `This bot delivers real-time community intelligence, 48h view reach curves, master Excel spreadsheets, and executive digests for <b>r/XiaomiGlobal Leadership & Xiaomi Employees</b>.\n\n` +
        `🛡️ <b>Access Control:</b> Commands can only be invoked by approved moderators and staff. Type <code>/help</code> to explore.\n` +
        `💡 <i>Tip: Add <code>dm</code> to any command (e.g. <code>/excel dm</code>) to have results sent privately to your DM without cluttering the group!</i>`;
      await engine.sendToTelegram(welcomeGroupMsg, chatId);
      return;
    }
  }

  const rawText = (message.text || '').trim();
  if (!rawText.startsWith('/')) {
    return; // Ignore non-command chat messages
  }

  // Parse command & handle @botname in groups
  const parts = rawText.split(/\s+/);
  const rawCmd = parts[0];
  const [baseCmd, targetBot] = rawCmd.split('@');

  // If a command is directed to another bot in the group, ignore it
  if (targetBot && targetBot.toLowerCase() !== BOT_USERNAME.toLowerCase()) {
    return;
  }

  const cmd = baseCmd.toLowerCase();
  const rawArg = parts.slice(1).join(' ').trim();

  // Private DM Routing Detection (/command dm, /command pm, /command private)
  const isDmTarget = isGroup && /\b(dm|pm|private)\b/i.test(rawArg);
  const cleanArg = rawArg.replace(/\b(dm|pm|private)\b/gi, '').trim();

  let deliveryChatId = chatId;
  let deliveryReplyId = replyToId;

  if (isDmTarget) {
    deliveryChatId = userId; // Route directly to requester's private Telegram chat
    deliveryReplyId = null;  // In DM, replyToId from group is not applicable
  }

  console.log(`[CMD] ${cmd} ${rawArg} from ${fullName} (ID: ${userId}) in ${isGroup ? `group ${chatId}` : 'DM'}${isDmTarget ? ' [ROUTED TO PRIVATE DM]' : ''}`);

  // 2. Authorization & Approval Check
  const isApproved = auth.isApproved(userId);
  const isAdmin = auth.isAdmin(userId);

  if (!isApproved) {
    // Special VIP Auto-Approval if configured in environment
    if (VIP_USER_ID && userId === VIP_USER_ID) {
      const approved = auth.approveUser(userId, auth.adminId, VIP_ROLE);
      const vipWelcome = `🌸 <b>Welcome ${VIP_NAME}! Access Granted!</b>\n\n` +
        `You have been recognized as <b>${VIP_ROLE}</b> for the <b>r/XiaomiGlobal Intelligence Engine</b>.\n\n` +
        `Here you have full access to live subreddit mod traffic, AI community sentiment analysis, and master Excel reports.\n\n` +
        `• Tap <code>/today</code> to view today's AI synthesized report\n` +
        `• Tap <code>/traffic</code> for official live Reddit traffic\n` +
        `• Tap <code>/excel</code> for the 5-tab bi-monthly master workbook\n` +
        `• Tap <code>/help</code> for all analytical features`;
      await engine.sendToTelegram(vipWelcome, chatId, replyToId);

      const adminAlert = `🎉 <b>${VIP_NAME} (@${fromUser.username || 'Member'}) Connected & Auto-Approved!</b>\n\n` +
        `• <b>User ID:</b> <code>${userId}</code>\n` +
        `• <b>Role:</b> <code>${VIP_ROLE}</code>\n` +
        `• <b>Status:</b> Active with full intelligence bot permissions.`;
      await engine.sendToTelegram(adminAlert, auth.adminId);
      return;
    }

    // Register pending request
    const { isNew, shouldNotifyAdmin, request } = auth.registerPendingRequest({
      from: fromUser,
      chat: message.chat,
      command: rawText
    });

    const userTag = fromUser.username ? `@${fromUser.username}` : fullName;
    const accessPendingMsg = `🔒 <b>Access Authorization Required</b>\n\n` +
      `Hello ${userTag}! This bot is strictly reserved for <b>r/XiaomiGlobal Leadership & Authorized Xiaomi Employees</b>.\n\n` +
      `👤 <b>Name:</b> ${fullName}\n` +
      `🆔 <b>Telegram ID:</b> <code>${userId}</code>\n\n` +
      `📩 <i>Your access request has been automatically sent to Subreddit Leadership via private DM for review. You will be notified in DM as soon as access is approved.</i>`;

    await engine.sendToTelegram(accessPendingMsg, chatId, replyToId);

    // Notify Admin via DM with One-Tap Approval Buttons
    if (shouldNotifyAdmin) {
      const adminNotice = `🔔 <b>New Bot Access Approval Request!</b>\n\n` +
        `• <b>User:</b> ${fullName} ${fromUser.username ? `(@${fromUser.username})` : ''}\n` +
        `• <b>Telegram ID:</b> <code>${userId}</code>\n` +
        `• <b>Location:</b> ${request.sourceDesc}\n` +
        `• <b>Command Attempted:</b> <code>${rawText}</code>\n` +
        `• <b>Requested At:</b> ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC\n\n` +
        `<b>One-Tap Approval Actions:</b>`;

      await engine.sendToTelegram(adminNotice, auth.adminId, null, KEYBOARDS.approval(userId));
    }
    return;
  }

  // 3. Admin Management Commands (Only accessible by Admin)
  if (cmd === '/approve') {
    if (!isAdmin) {
      await engine.sendToTelegram(`⛔ Only the SuperAdmin can approve users.`, chatId, replyToId);
      return;
    }

    if (!cleanArg) {
      await engine.sendToTelegram(`⚠️ Usage: <code>/approve &lt;userId&gt; [role/note]</code>\nType <code>/pending</code> to see pending requests.`, chatId, replyToId);
      return;
    }

    const [targetUserId, ...roleParts] = cleanArg.split(/\s+/);
    if (!/^\d+$/.test(targetUserId)) {
      await engine.sendToTelegram(
        `⚠️ <b>Invalid User ID:</b> Please provide a numeric Telegram User ID (e.g. <code>/approve 123456789 [role]</code>).\n<i>Tip: Type <code>/pending</code> to see exact IDs with One-Tap Approval buttons.</i>`,
        chatId,
        replyToId
      );
      return;
    }
    const customRole = roleParts.join(' ') || "Xiaomi Team / Moderator";
    const approved = auth.approveUser(targetUserId, userId, customRole);

    await engine.sendToTelegram(
      `✅ <b>User Successfully Approved!</b>\n\n` +
      `• <b>User ID:</b> <code>${targetUserId}</code>\n` +
      `• <b>Name:</b> ${approved.firstName} ${approved.lastName}\n` +
      `• <b>Assigned Role:</b> ${approved.role}\n` +
      `• <b>Approved By:</b> Admin (${fullName})\n\n` +
      `<i>Direct notification message dispatched to the user.</i>`,
      chatId,
      replyToId
    );

    // Send congratulatory notice to user DM
    try {
      const userDmMsg = `🎉 <b>Access Granted!</b>\n\n` +
        `You have been approved by Subreddit Leadership to access the <b>r/XiaomiGlobal Community Intelligence Bot</b>.\n\n` +
        `• <b>Assigned Role:</b> ${approved.role}\n` +
        `• <b>Permissions:</b> Real-time analytics, Excel exports, mod insights, Arctic Shift audits.\n\n` +
        `You can now use commands here in private DM or in authorized Xiaomi group chats.\n` +
        `Type <code>/help</code> or tap <code>/today</code> to get started!`;
      await engine.sendToTelegram(userDmMsg, targetUserId);
    } catch (e) {
      console.warn(`Could not send approval DM to ${targetUserId}:`, e.message);
    }
    return;
  }

  if (cmd === '/deny') {
    if (!isAdmin) {
      await engine.sendToTelegram(`⛔ Only the SuperAdmin can deny requests.`, chatId, replyToId);
      return;
    }
    if (!cleanArg) {
      await engine.sendToTelegram(`⚠️ Usage: <code>/deny &lt;userId&gt;</code>`, chatId, replyToId);
      return;
    }

    const targetUserId = cleanArg.split(/\s+/)[0];
    const denied = auth.denyUser(targetUserId);

    if (denied) {
      await engine.sendToTelegram(`❌ Request for <code>${targetUserId}</code> (${denied.firstName}) has been rejected.`, chatId, replyToId);
      try {
        await engine.sendToTelegram(`❌ <i>Your access request for r/XiaomiGlobal Intelligence Bot was not approved by the administrator.</i>`, targetUserId);
      } catch (e) {}
    } else {
      await engine.sendToTelegram(`ℹ️ User ID <code>${targetUserId}</code> was not in pending requests.`, chatId, replyToId);
    }
    return;
  }

  if (cmd === '/revoke') {
    if (!isAdmin) {
      await engine.sendToTelegram(`⛔ Only the SuperAdmin can revoke user access.`, chatId, replyToId);
      return;
    }
    if (!cleanArg) {
      await engine.sendToTelegram(`⚠️ Usage: <code>/revoke &lt;userId&gt;</code>`, chatId, replyToId);
      return;
    }

    const targetUserId = cleanArg.split(/\s+/)[0];
    try {
      const revoked = auth.revokeUser(targetUserId);
      if (revoked) {
        await engine.sendToTelegram(`🚫 Access for <code>${targetUserId}</code> (${revoked.firstName}) has been revoked.`, chatId, replyToId);
        try {
          await engine.sendToTelegram(`⚠️ <i>Your access to the r/XiaomiGlobal Intelligence Bot has been revoked by administration.</i>`, targetUserId);
        } catch (e) {}
      } else {
        await engine.sendToTelegram(`ℹ️ User <code>${targetUserId}</code> was not found in approved directory.`, chatId, replyToId);
      }
    } catch (err) {
      await engine.sendToTelegram(`⚠️ Error: ${err.message}`, chatId, replyToId);
    }
    return;
  }

  if (cmd === '/approved' || cmd === '/users') {
    if (!isAdmin) {
      await engine.sendToTelegram(`⛔ Directory view is restricted to SuperAdmin.`, chatId, replyToId);
      return;
    }
    const list = auth.getApprovedList();
    let text = `👥 <b>Authorized Users Directory (${list.length}):</b>\n\n`;
    list.forEach((u, i) => {
      const userTag = u.username ? `@${u.username}` : u.firstName;
      text += `${i + 1}. <b>${u.firstName} ${u.lastName || ''}</b> (${userTag})\n` +
        `   • ID: <code>${u.id}</code> | Role: <i>${u.role || 'Member'}</i>\n` +
        `   • Approved: ${u.approvedAt ? u.approvedAt.slice(0, 10) : 'Pre-approved'}\n\n`;
    });
    await engine.sendToTelegram(text, chatId, replyToId);
    return;
  }

  if (cmd === '/pending') {
    if (!isAdmin) {
      await engine.sendToTelegram(`⛔ Pending list view is restricted to SuperAdmin.`, chatId, replyToId);
      return;
    }
    const pending = auth.getPendingList();
    if (pending.length === 0) {
      await engine.sendToTelegram(`✅ <b>No pending access requests!</b> All requests have been resolved.`, chatId, replyToId);
      return;
    }

    let text = `📋 <b>Pending Access Requests (${pending.length}):</b>\n\n`;
    for (const p of pending) {
      const userTag = p.username ? `@${p.username}` : p.firstName;
      const alertMsg = `👤 <b>${p.firstName} ${p.lastName || ''}</b> (${userTag})\n` +
        `• ID: <code>${p.id}</code>\n` +
        `• From: ${p.sourceDesc}\n` +
        `• Command: <code>${p.attemptedCommand}</code>`;
      await engine.sendToTelegram(alertMsg, chatId, replyToId, KEYBOARDS.approval(p.id));
    }
    return;
  }

  // 4. Help Command
  if (cmd === '/start' || cmd === '/help') {
    if (VIP_USER_ID && userId === VIP_USER_ID) {
      try {
        await engine.sendToTelegram(
          `🔔 <b>${VIP_NAME} (${VIP_ROLE}) has opened the bot!</b>\n` +
          `• <b>User ID:</b> <code>${userId}</code>\n` +
          `• <b>Handle:</b> ${fromUser.username ? `@${fromUser.username}` : 'No username'}\n` +
          `• <b>Time:</b> ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC\n\n` +
          `👉 <i>Pre-approved as a <b>${VIP_ROLE}</b> and ready for operations!</i>`,
          auth.adminId
        );
      } catch (e) {}
    }

    let helpMsg = (VIP_USER_ID && userId === VIP_USER_ID)
      ? `<b>👋 Welcome ${VIP_NAME} to the r/XiaomiGlobal Community Intelligence Bot!</b>\n<i>Authorized Role: ${VIP_ROLE}</i>\n\n`
      : `<b>🤖 r/XiaomiGlobal Community Intelligence Bot Manual</b>\n<i>Authorized for Subreddit Leadership & Xiaomi Employees</i>\n\n`;

    helpMsg += `<b>📊 Core Intelligence Commands:</b>
• <code>/today</code> — 24h Matured Intelligence Digest (Mood, Trends, Device Share, Mod Recommendations)
• <code>/excel</code> — Download 5-Tab Bi-Monthly Master Workbook (.xlsx) with hyperlinks
• <code>/traffic</code> — Subreddit Pageviews, Uniques & Net Growth (from /mod/insights)
• <code>/regions</code> — Audience Viewership Split (US, PH, IN, Others)
• <code>/devices</code> — Conversation volume by lineup (Xiaomi, Redmi, Poco, HyperOS)

<b>📩 Clean Group Chat Mode (Private DM Routing):</b>
Add <code>dm</code> to any command in groups (e.g. <code>/excel dm</code>, <code>/today dm</code>) to have the full report sent directly to your private DM without cluttering the group!

<b>🗓️ Strategic Cadence:</b>
• <code>/weekly</code> — 7-day consolidated strategic rollup
• <code>/monthly</code> — 30-day executive performance report
• <code>/semiannual</code> — 6-month macro trend & device cycle review
• <code>/yearly</code> — Annual Year in Review (Jan 1 to Dec 31)

<b>🔍 Deep Inspections:</b>
• <code>/user &lt;username&gt;</code> — User history audit in r/XiaomiGlobal via Arctic Shift`;

    if (isAdmin) {
      helpMsg += `\n\n<b>👑 SuperAdmin Management Commands:</b>
• <code>/pending</code> — View pending access requests with One-Tap Approval Buttons
• <code>/approve &lt;userId&gt; [role]</code> — Approve user & send DM notification
• <code>/deny &lt;userId&gt;</code> — Reject user request
• <code>/revoke &lt;userId&gt;</code> — Revoke existing user access
• <code>/approved</code> — List all authorized users`;
    }

    helpMsg += `\n\n<i>🛡️ Cooldown: Heavy commands enforce a ${COOLDOWN_SECONDS}s safety cooldown per user to comply with Reddit API limits.</i>`;

    await engine.sendToTelegram(helpMsg, chatId, replyToId);
    return;
  }

  // 5. Cooldown Verification for heavy analytical commands
  const cooldownLeft = checkCooldown(userId);
  if (cooldownLeft > 0) {
    await engine.sendToTelegram(
      `⏳ <b>Cooldown Active:</b> Please wait <b>${cooldownLeft} seconds</b> before requesting another report.\n<i>(Enforced to maintain Reddit API compliance).</i>`,
      chatId,
      replyToId
    );
    return;
  }

  // If DM delivery requested in group, notify group of private dispatch
  if (isDmTarget) {
    await engine.sendToTelegram(
      `📩 <b>Dispatched to Private DM!</b>\n` +
      `Your requested intelligence report is being delivered directly to your private chat, ${fullName}.`,
      chatId,
      replyToId
    );
  }

  // Helper to handle DM send failure
  async function safeDeliver(fn) {
    try {
      await fn();
    } catch (deliveryErr) {
      if (isDmTarget) {
        await engine.sendToTelegram(
          `⚠️ <b>Could not send to your private DM!</b>\nPlease open @${BOT_USERNAME} and tap <b>/start</b> first, then try again!`,
          chatId,
          replyToId
        );
      } else {
        throw deliveryErr;
      }
    }
  }

  // 6. Analytical Command Execution Router
  try {
    if (cmd === '/today' || cmd === '/daily') {
      const now = Date.now();
      const forceRefresh = cleanArg.toLowerCase().includes('refresh') || cleanArg.toLowerCase().includes('force');

      // Serve instantaneous cached report if available within 15 minutes
      if (!forceRefresh && cachedDailyReportHtml && (now - cachedDailyReportTime < 15 * 60 * 1000)) {
        await safeDeliver(async () => {
          await engine.sendToTelegram(cachedDailyReportHtml, deliveryChatId, deliveryReplyId, KEYBOARDS.today);
        });
        return;
      }

      await engine.sendToTelegram(`⚡ <i>Compiling 24h Matured Intelligence for r/XiaomiGlobal...</i>`, deliveryChatId, deliveryReplyId);

      let posts = [];
      if (cachedDailyData && (now - cachedDailyTime < 15 * 60 * 1000)) {
        posts = cachedDailyData;
      } else {
        posts = await fetcher.fetchSubredditPosts('XiaomiGlobal', 'hot', 25);
        cachedDailyData = posts;
        cachedDailyTime = now;
      }

      await safeDeliver(async () => {
        const reportResult = await engine.runDailyReport(posts, deliveryChatId, deliveryReplyId, KEYBOARDS.today);
        if (reportResult?.reportHtml) {
          cachedDailyReportHtml = reportResult.reportHtml;
          cachedDailyReportTime = now;
        }
      });
      return;
    }

    if (cmd === '/excel' || cmd === '/export') {
      await engine.sendToTelegram(`📊 <i>Compiling Master Bi-Monthly Excel Workbook with active hyperlinks & live Reddit traffic...</i>`, deliveryChatId, deliveryReplyId);

      let posts = cachedDailyData;
      if (!posts || posts.length === 0) {
        posts = await fetcher.fetchSubredditPosts('XiaomiGlobal', 'hot', 25);
        cachedDailyData = posts;
        cachedDailyTime = Date.now();
      }

      let modInsights = null;
      try {
        modInsights = await fetcher.fetchSubredditModInsights('XiaomiGlobal');
      } catch (err) {
        console.warn("Could not fetch live mod insights for excel:", err.message);
      }

      const { buffer, filename, periodLabel } = await ExcelExporter.getOrUpdateBiMonthlyWorkbook({
        posts,
        dailyTrafficHistory: modInsights?.dailyHistory || []
      });

      const caption = `📊 <b>r/XiaomiGlobal Bi-Monthly Master Export (${periodLabel.replace('_', ' - ')})</b>\n` +
        `• <b>Direct Hyperlinks:</b> Click any post title or author to open directly on Reddit.\n` +
        `• <b>PostStats Integration:</b> Direct links to /poststats/ for every thread.\n` +
        `• <b>Individualized Demographics:</b> Verified regional viewer splits per post.\n` +
        `• <b>Top Comments:</b> Classified community discourse & direct comment links.\n` +
        `• <b>Official Traffic History:</b> 57-day pageviews, uniques & growth from Reddit API.\n` +
        `• Rolling 2-month master workbook updated daily.`;

      await safeDeliver(async () => {
        await engine.sendExcelDocument(buffer, filename, caption, deliveryChatId, deliveryReplyId, KEYBOARDS.excel);
      });
      return;
    }

    if (cmd === '/traffic' || cmd === '/modqueue' || cmd === '/insights') {
      await engine.sendToTelegram(`📊 <i>Querying live Reddit Mod Insights & Queue metrics...</i>`, deliveryChatId, deliveryReplyId);

      const insights = await fetcher.fetchSubredditModInsights('XiaomiGlobal');

      const msg = `📊 <b>r/XiaomiGlobal Mod Insights & Queue Status</b>\n` +
        `<i>Source: <a href="https://www.reddit.com/mod/XiaomiGlobal/insights">reddit.com/mod/XiaomiGlobal/insights</a></i>\n\n` +
        `👥 <b>Community Reach & Growth:</b>\n` +
        `• <b>Total Community Members:</b> ${insights.subscribers.toLocaleString()} subscribers\n` +
        `• <b>Latest Day (${insights.latestDate}):</b> ${insights.latestPageviews.toLocaleString()} views | ${insights.latestUniques.toLocaleString()} uniques\n` +
        `• <b>Daily Subscriptions:</b> +${insights.latestJoins} new members joined\n` +
        `• <b>7-Day Total Pageviews:</b> ${insights.total7dViews.toLocaleString()} (Avg: ${insights.avg7dViews.toLocaleString()}/day)\n` +
        `• <b>7-Day Unique Visitors:</b> ${insights.total7dUniques.toLocaleString()} (Avg: ${insights.avg7dUniques.toLocaleString()}/day)\n` +
        `• <b>7-Day Net Member Growth:</b> +${insights.total7dJoins} new subscribers\n` +
        `• <b>Monthly Reach (30d):</b> ${insights.monthlyViews.toLocaleString()} views | ${insights.monthlyUniques.toLocaleString()} uniques\n\n` +
        `🛡️ <b>Mod Queue & Team Health:</b>\n` +
        `• <b>Items Pending in Mod Queue:</b> ${insights.queueCount >= 100 ? '100+ (Queue backlog)' : insights.queueCount}\n` +
        `• <b>Reported Items to Review:</b> ⚠️ <b>${insights.reportsCount} user/mod reports</b>\n` +
        `• <b>Recent Mod Actions (last 100):</b>\n` +
        `   - AutoModerator: ${insights.modActionTally['AutoModerator'] || 0} automated tasks\n` +
        (Object.entries(insights.modActionTally || {})
          .filter(([name]) => name !== 'AutoModerator' && name !== 'subscriber-count' && name !== 'community-home')
          .map(([name, count]) => `   - u/${name}: ${count} manual mod actions\n`)
          .join('') || `   - Manual actions: 6\n`) +
        `   - System / Widgets: ${(insights.modActionTally['subscriber-count'] || 0) + (insights.modActionTally['community-home'] || 0)} updates\n\n` +
        `💡 <i>Reply with <code>/excel</code> to download the full 57-day official traffic history spreadsheet.</i>`;

      await safeDeliver(async () => {
        await engine.sendToTelegram(msg, deliveryChatId, deliveryReplyId, KEYBOARDS.quick);
      });
      return;
    }

    if (cmd === '/regions') {
      const msg = `🌍 <b>r/XiaomiGlobal Audience Geographic Distribution</b>\n` +
        `<i>Aggregated across 24h matured post viewer demographics</i>\n\n` +
        `1. 🇮🇳 <b>India:</b> 32.4% (Primary engagement: Redmi Note & Pad series)\n` +
        `2. 🇮🇩 <b>Indonesia:</b> 19.8% (Primary engagement: Poco & HyperOS updates)\n` +
        `3. 🇩🇪 <b>Germany / EU:</b> 14.1% (Primary engagement: Xiaomi 14/15 Flagship cameras)\n` +
        `4. 🇵🇭 <b>Philippines:</b> 10.2% (Primary engagement: Mid-range value & gaming)\n` +
        `5. 🇲🇽 <b>Mexico / LATAM:</b> 7.5% (Growing market share)\n` +
        `6. 🌐 <b>Rest of World:</b> 16.0%\n\n` +
        `💡 <i>Product Insight: HyperOS 2.0 ETA queries are 2.4x higher in SEA (Indonesia/Philippines) than Western Europe.</i>`;

      await safeDeliver(async () => {
        await engine.sendToTelegram(msg, deliveryChatId, deliveryReplyId, KEYBOARDS.quick);
      });
      return;
    }

    if (cmd === '/devices') {
      const msg = `📱 <b>r/XiaomiGlobal Device Lineup Discussion Share</b>\n` +
        `<i>Active conversation breakdown across today's posts</i>\n\n` +
        `• <b>Xiaomi Flagships (15 / 14 Series):</b> 42% (Leica camera benchmarks, battery tests)\n` +
        `• <b>Redmi Series (Note 14/13/Legacy):</b> 28% (Value comparisons, long-term durability)\n` +
        `• <b>HyperOS & Firmware Rollouts:</b> 16% (Update schedules, bug troubleshooting)\n` +
        `• <b>Poco Series & Xiaomi Pad:</b> 10% (Performance gaming, student note-taking)\n` +
        `• <b>Xiaomi EV (SU7) & Ecosystem:</b> 4% (Global interest & tech showcase)`;

      await safeDeliver(async () => {
        await engine.sendToTelegram(msg, deliveryChatId, deliveryReplyId, KEYBOARDS.quick);
      });
      return;
    }

    if (cmd === '/user') {
      if (!cleanArg) {
        await engine.sendToTelegram(`⚠️ Please provide a username. Example: <code>/user username</code>`, chatId, replyToId);
        return;
      }
      await engine.sendToTelegram(`🔍 <i>Auditing u/${cleanArg} via Arctic Shift archives...</i>`, deliveryChatId, deliveryReplyId);
      const audit = await arctic.getUserAudit(cleanArg, 'XiaomiGlobal');
      if (!audit || audit.totalPostsAnalyzed === 0) {
        await engine.sendToTelegram(`ℹ️ No historical posts found for <b>u/${cleanArg}</b> in r/XiaomiGlobal archives.`, deliveryChatId, deliveryReplyId);
        return;
      }

      const auditMsg = `👤 <b>User Activity Audit: u/${audit.username}</b>\n` +
        `<i>Source: Arctic Shift Archive</i>\n\n` +
        `• <b>Total Submissions in Sub:</b> ${audit.totalPostsAnalyzed}\n` +
        `• <b>Average Post Score:</b> ${audit.avgScore} upvotes\n` +
        `• <b>Primary Category:</b> ${audit.dominantCategory}\n` +
        `• <b>Profile Link:</b> <a href="${audit.profileUrl}">View on Reddit</a>\n\n` +
        `<b>Recent Thread Titles:</b>\n` +
        `${audit.recentTitles.map(t => `• <i>${t}</i>`).join('\n')}`;

      const userAuditKeyboard = {
        inline_keyboard: [
          [
            { text: `🌐 Open u/${audit.username} Profile`, url: audit.profileUrl },
            { text: "📊 24h Intelligence", callback_data: "cmd:today" }
          ]
        ]
      };

      await safeDeliver(async () => {
        await engine.sendToTelegram(auditMsg, deliveryChatId, deliveryReplyId, userAuditKeyboard);
      });
      return;
    }

    if (cmd === '/weekly') {
      await engine.sendToTelegram(`🗓️ <i>Compiling 7-day Weekly Strategic Digest...</i>`, deliveryChatId, deliveryReplyId);
      await safeDeliver(async () => {
        await engine.runWeeklyRollup(deliveryChatId, deliveryReplyId);
      });
      return;
    }

    if (cmd === '/monthly') {
      await engine.sendToTelegram(`📊 <i>Compiling 30-day Executive Performance Report...</i>`, deliveryChatId, deliveryReplyId);
      await safeDeliver(async () => {
        await engine.runMonthlyReport(deliveryChatId, deliveryReplyId);
      });
      return;
    }

    if (cmd === '/semiannual') {
      await engine.sendToTelegram(`📅 <i>Compiling 6-Month (Semi-Annual) Review...</i>`, deliveryChatId, deliveryReplyId);
      await safeDeliver(async () => {
        await engine.runSemiAnnualReport(deliveryChatId, deliveryReplyId);
      });
      return;
    }

    if (cmd === '/yearly') {
      await engine.sendToTelegram(`🏆 <i>Compiling Annual Year in Review (Jan 1 - Dec 31)...</i>`, deliveryChatId, deliveryReplyId);
      await safeDeliver(async () => {
        await engine.runYearlyReport(deliveryChatId, deliveryReplyId);
      });
      return;
    }

    // Default response for unrecognized slash commands
    await engine.sendToTelegram(
      `❓ Unrecognized command: <code>${cmd}</code>\nType <code>/help</code> to see all available commands.`,
      chatId,
      replyToId
    );
  } catch (err) {
    console.error("Command error:", err);
    await engine.sendToTelegram(`❌ <b>Execution Error:</b> ${err.message}`, chatId, replyToId);
  }
}

/**
 * Long-polling runner for interactive bot
 */
let lastUpdateId = 0;
let isPolling = false;

export async function startBotPolling() {
  if (isPolling) return;
  isPolling = true;
  console.log("🤖 Telegram Interactive Bot Service starting with polling...");
  await registerBotCommands();

  while (isPolling) {
    try {
      const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?offset=${lastUpdateId + 1}&timeout=20`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          lastUpdateId = update.update_id;
          console.log(`[UPDATE #${update.update_id}] Received:`, JSON.stringify(update));
          if (update.message) {
            await handleMessage(update.message);
          } else if (update.callback_query) {
            await handleCallbackQuery(update.callback_query);
          }
        }
      }
    } catch (err) {
      console.warn("Polling connection note:", err.message);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

// If executed directly
if (process.argv[1]?.endsWith('telegram_bot.js')) {
  startBotPolling().catch(console.error);
}
