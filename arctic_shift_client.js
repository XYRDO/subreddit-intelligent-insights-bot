/**
 * Arctic Shift REST API Client
 * Official public archive client for querying Reddit historical data & user history
 * Base URL: https://arctic-shift.photon-reddit.com
 */

export class ArcticShiftClient {
  constructor(baseUrl = 'https://arctic-shift.photon-reddit.com') {
    this.baseUrl = baseUrl;
    this.userAgent = 'XiaomiGlobalModTool/1.0.0 (Research & Moderation Assistant)';
  }

  async searchPosts(params = {}) {
    const {
      subreddit = 'XiaomiGlobal',
      author,
      after,
      before,
      limit = 25,
      sort = 'desc',
      fields = 'id,title,author,created_utc,score,num_comments,link_flair_text,selftext,url'
    } = params;

    const query = new URLSearchParams({
      subreddit,
      limit: String(limit),
      sort,
      fields,
      ...(author && { author }),
      ...(after && { after: String(after) }),
      ...(before && { before: String(before) })
    });

    try {
      const res = await fetch(`${this.baseUrl}/api/posts/search?${query.toString()}`, {
        headers: { 'User-Agent': this.userAgent }
      });
      if (!res.ok) {
        console.warn(`Arctic Shift search returned status ${res.status}: ${res.statusText}`);
        return [];
      }
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      console.warn("Arctic Shift request failed:", err.message);
      return [];
    }
  }

  async getUserAudit(username, subreddit = 'XiaomiGlobal') {
    if (!username) return null;
    const cleanUsername = username.replace(/^u\//i, '');

    try {
      const posts = await this.searchPosts({
        subreddit,
        author: cleanUsername,
        limit: 50
      });

      const totalPosts = posts.length;
      const totalScore = posts.reduce((sum, p) => sum + (p.score || 0), 0);
      const avgScore = totalPosts > 0 ? (totalScore / totalPosts).toFixed(1) : 0;
      
      const flairs = {};
      posts.forEach(p => {
        const f = p.link_flair_text || 'General';
        flairs[f] = (flairs[f] || 0) + 1;
      });

      const dominantCategory = Object.entries(flairs).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

      return {
        username: cleanUsername,
        profileUrl: `https://reddit.com/u/${cleanUsername}`,
        totalPostsAnalyzed: totalPosts,
        avgScore,
        dominantCategory,
        recentTitles: posts.slice(0, 3).map(p => p.title)
      };
    } catch (e) {
      console.warn("User audit error via Arctic Shift:", e.message);
      return null;
    }
  }

  async getTimeSeries(key = 'r/XiaomiGlobal/subscribers', precision = 'month') {
    try {
      const res = await fetch(`${this.baseUrl}/api/time_series?key=${encodeURIComponent(key)}&precision=${precision}`, {
        headers: { 'User-Agent': this.userAgent }
      });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch (e) {
      console.warn("Arctic Shift time series error:", e.message);
      return [];
    }
  }
}
