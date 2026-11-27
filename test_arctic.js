import { ArcticShiftClient } from './arctic_shift_client.js';

async function testArctic() {
  const arctic = new ArcticShiftClient();
  console.log("Testing Arctic Shift post search on r/XiaomiGlobal...");
  
  const posts = await arctic.searchPosts({
    subreddit: 'XiaomiGlobal',
    limit: 5
  });

  console.log(`Retrieved ${posts.length} posts from Arctic Shift archive.`);
  posts.forEach(p => console.log(`- [${p.id}] ${p.title} (by u/${p.author}, ${p.score} score)`));

  console.log("\nTesting user audit via Arctic Shift for u/AutoModerator...");
  const audit = await arctic.getUserAudit('AutoModerator', 'XiaomiGlobal');
  console.log("User Audit Result:", audit);
}

testArctic().catch(console.error);
