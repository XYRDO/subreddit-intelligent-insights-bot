import fs from 'fs';
import path from 'path';
import os from 'os';

async function fetchPost() {
  const tokenFile = path.join(os.homedir(), '.devvit', 'token');
  if (!fs.existsSync(tokenFile)) return;
  const tokenData = JSON.parse(fs.readFileSync(tokenFile, 'utf8'));
  const inner = JSON.parse(Buffer.from(tokenData.token, 'base64').toString('utf8'));

  const postId = '1y61hxa';
  const url = `https://oauth.reddit.com/r/XiaomiGlobal/comments/${postId}.json?sort=top&limit=15`;
  
  const res = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${inner.accessToken}`,
      'User-Agent': 'CommunityIntelligence/2.0'
    }
  });

  const data = await res.json();
  const post = data[0].data.children[0].data;
  console.log("=== POST METRICS ===");
  console.log("ID:", post.id);
  console.log("Title:", post.title);
  console.log("Score:", post.score);
  console.log("Upvote Ratio:", post.upvote_ratio);
  console.log("Num Comments:", post.num_comments);
  console.log("View Count:", post.view_count);
  console.log("Ups:", post.ups);
  console.log("Downs:", post.downs);

  console.log("\n=== TOP COMMENTS ===");
  const comments = data[1].data.children;
  comments.slice(0, 10).forEach(c => {
    if (c.data && c.data.body) {
      console.log(`- u/${c.data.author} (${c.data.score} score) [id: ${c.data.id}]:`);
      console.log(`  "${c.data.body.trim().replace(/\n/g, ' ')}"`);
    }
  });
}

fetchPost().catch(console.error);
