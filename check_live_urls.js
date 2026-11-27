import { RedditFetcher } from './reddit_client.js';

async function check() {
  const fetcher = new RedditFetcher();
  const posts = await fetcher.fetchSubredditPosts('XiaomiGlobal', 'hot', 10);
  posts.forEach(p => {
    console.log(`ID: ${p.id} | Title: "${p.title}"`);
    console.log(`  -> URL: ${p.url}`);
    console.log(`  -> PostStats: https://www.reddit.com/poststats/${p.id}/`);
  });
}

check().catch(console.error);
