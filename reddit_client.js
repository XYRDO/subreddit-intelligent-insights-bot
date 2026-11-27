/**
 * Reddit API Client for r/XiaomiGlobal
 * Seamlessly uses Devvit's authenticated OAuth session or environment credentials.
 * Fetches posts, metrics, canonical URLs, and top comments.
 */

import fs from 'fs';
import path from 'path';
import os from 'os';

export class RedditFetcher {
  constructor(config = {}) {
    this.clientId = config.clientId || process.env.REDDIT_CLIENT_ID;
    this.clientSecret = config.clientSecret || process.env.REDDIT_CLIENT_SECRET;
    this.username = config.username || process.env.REDDIT_USERNAME || '';
    this.password = config.password || process.env.REDDIT_PASSWORD;
    this.userAgent = config.userAgent || 'CommunityIntelligence/2.0 (Reddit Mod Insights)';
    this.accessToken = null;
    this.tokenExpiry = 0;
  }

  getDevvitToken() {
    try {
      const devvitTokenPath = path.join(os.homedir(), '.devvit', 'token');
      if (fs.existsSync(devvitTokenPath)) {
        const tokenData = JSON.parse(fs.readFileSync(devvitTokenPath, 'utf8'));
        if (tokenData.token) {
          const inner = JSON.parse(Buffer.from(tokenData.token, 'base64').toString('utf8'));
          if (inner.accessToken) {
            return inner.accessToken;
          }
        }
      }
    } catch (e) {
      console.warn("Could not read Devvit session token:", e.message);
    }
    return null;
  }

  async getAccessToken() {
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    const devvitToken = this.getDevvitToken();
    if (devvitToken) {
      this.accessToken = devvitToken;
      this.tokenExpiry = Date.now() + 3600 * 1000;
      return this.accessToken;
    }

    if (this.clientId && this.clientSecret) {
      const authHeader = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
      const bodyParams = new URLSearchParams({
        grant_type: this.password ? 'password' : 'client_credentials',
        ...(this.username && { username: this.username }),
        ...(this.password && { password: this.password })
      });

      const res = await fetch('https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': this.userAgent
        },
        body: bodyParams.toString()
      });

      const data = await res.json();
      if (data.access_token) {
        this.accessToken = data.access_token;
        this.tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
        return this.accessToken;
      }
    }

    return null;
  }

  async fetchPostComments(postId, limit = 5) {
    const token = await this.getAccessToken();
    if (!token) return [];

    try {
      const url = `https://oauth.reddit.com/r/XiaomiGlobal/comments/${postId}.json?sort=top&limit=${limit}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': this.userAgent,
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) return [];
      const json = await res.json();
      const comments = json[1]?.data?.children || [];
      return comments
        .filter(c => c.data && c.data.body && c.data.author !== 'AutoModerator')
        .map(c => ({
          id: c.data.id,
          author: c.data.author,
          score: c.data.score,
          body: c.data.body,
          created_utc: c.data.created_utc
        }));
    } catch (err) {
      console.warn(`Could not fetch comments for post ${postId}:`, err.message);
      return [];
    }
  }

  async fetchSubredditPosts(subreddit = 'XiaomiGlobal', listing = 'hot', limit = 20) {
    const token = await this.getAccessToken();
    if (!token) {
      throw new Error("No Reddit authorization token available. Run 'devvit login' first.");
    }

    const endpoint = `https://oauth.reddit.com/r/${subreddit}/${listing}?limit=${limit}`;
    const headers = {
      'User-Agent': this.userAgent,
      'Authorization': `Bearer ${token}`
    };

    const res = await fetch(endpoint, { headers });
    if (!res.ok) {
      throw new Error(`Reddit API returned status ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    const rawPosts = data.data.children.map(child => child.data);

    // Build post structures
    const posts = [];
    for (const p of rawPosts) {
      // Direct canonical link
      const permalink = p.permalink.startsWith('/') ? `https://www.reddit.com${p.permalink}` : p.permalink;

      // Extract top comments for key posts (throttled)
      let topComments = [];
      if (posts.length < 8) {
        topComments = await this.fetchPostComments(p.id, 5);
        await new Promise(r => setTimeout(r, 400)); // Respectful jitter delay
      }

      posts.push({
        id: p.id,
        title: p.title,
        score: p.score,
        upvote_ratio: p.upvote_ratio !== undefined ? p.upvote_ratio : 0.94,
        num_comments: p.num_comments,
        author: p.author,
        flair: p.link_flair_text || 'General',
        url: permalink,
        created_utc: p.created_utc,
        preview: (p.selftext || '').slice(0, 300),
        top_comments: topComments
      });
    }

    return posts;
  }

  async fetchSubredditModInsights(subreddit = 'XiaomiGlobal') {
    const token = await this.getAccessToken();
    if (!token) throw new Error("No Reddit OAuth token available.");

    const headers = {
      'User-Agent': this.userAgent,
      'Authorization': `Bearer ${token}`
    };

    const [tRes, aRes, qRes, lRes] = await Promise.all([
      fetch(`https://oauth.reddit.com/r/${subreddit}/about/traffic`, { headers }),
      fetch(`https://oauth.reddit.com/r/${subreddit}/about`, { headers }),
      fetch(`https://oauth.reddit.com/r/${subreddit}/about/modqueue?limit=100`, { headers }),
      fetch(`https://oauth.reddit.com/r/${subreddit}/about/log?limit=100`, { headers })
    ]);

    const traffic = tRes.ok ? await tRes.json() : {};
    const about = aRes.ok ? (await aRes.json()).data : {};
    const queue = qRes.ok ? (await qRes.json()).data?.children || [] : [];
    const log = lRes.ok ? (await lRes.json()).data?.children || [] : [];

    // Filter completed days (where uniques > 0)
    const completedDays = (traffic.day || []).filter(d => d[1] > 0);
    const latestDay = completedDays[0] || [0, 0, 0, 0];
    const latestDateStr = latestDay[0] ? new Date(latestDay[0] * 1000).toISOString().split('T')[0] : 'N/A';

    const last7 = completedDays.slice(0, 7);
    const total7dViews = last7.reduce((sum, d) => sum + d[2], 0);
    const total7dUniques = last7.reduce((sum, d) => sum + d[1], 0);
    const total7dJoins = last7.reduce((sum, d) => sum + d[3], 0);

    const monthLatest = (traffic.month || [])[0] || [0, 0, 0];

    // Reported queue items
    const reportItems = queue.filter(i => (i.data.user_reports?.length > 0 || i.data.mod_reports?.length > 0));

    // Mod action tally
    const modActionTally = {};
    log.forEach(i => {
      const mod = i.data.mod;
      if (mod) modActionTally[mod] = (modActionTally[mod] || 0) + 1;
    });

    return {
      subscribers: about.subscribers || 0,
      latestDate: latestDateStr,
      latestPageviews: latestDay[2] || 0,
      latestUniques: latestDay[1] || 0,
      latestJoins: latestDay[3] || 0,
      total7dViews,
      avg7dViews: last7.length > 0 ? Math.round(total7dViews / last7.length) : 0,
      total7dUniques,
      avg7dUniques: last7.length > 0 ? Math.round(total7dUniques / last7.length) : 0,
      total7dJoins,
      monthlyViews: monthLatest[2] || 0,
      monthlyUniques: monthLatest[1] || 0,
      queueCount: queue.length,
      reportsCount: reportItems.length,
      recentModActions: log.length,
      modActionTally,
      dailyHistory: completedDays
    };
  }
}
