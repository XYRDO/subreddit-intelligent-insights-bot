import { ExcelExporter } from './excel_exporter.js';
import { IntelligenceEngine } from './intelligence_engine.js';

async function testBiMonthlyExcel() {
  const engine = new IntelligenceEngine();
  console.log("Testing Bi-Monthly Master Excel with clickable hyperlinks...");

  const testPosts = [
    {
      id: '1y6e427',
      title: 'Redmi note 8 pro felt SO PREMIUM',
      author: 'vintage_xiaomi',
      flair: 'Photo',
      url: 'https://www.reddit.com/r/XiaomiGlobal/comments/1y6e427/redmi_note_8_pro_felt_so_premium/',
      score: 77,
      num_comments: 18,
      upvote_ratio: 0.94,
      created_utc: Math.floor(Date.now() / 1000) - 86400
    },
    {
      id: '1y6e889',
      title: 'Xiaomi 18 Pro Max 512 camera impressions',
      author: 'leica_fan',
      flair: 'Review',
      url: 'https://www.reddit.com/r/XiaomiGlobal/comments/1y6e889/xiaomi_18_pro_max_512_camera_impressions/',
      score: 144,
      num_comments: 42,
      upvote_ratio: 0.91,
      created_utc: Math.floor(Date.now() / 1000) - 43200
    },
    {
      id: '1y6e990',
      title: 'HyperOS 2.0 Global Rollout Schedule - When is your device getting it?',
      author: 'hyper_mod',
      flair: 'Update / ROM',
      url: 'https://www.reddit.com/r/XiaomiGlobal/comments/1y6e990/hyperos_20_global_rollout_schedule/',
      score: 184,
      num_comments: 112,
      upvote_ratio: 0.96,
      created_utc: Math.floor(Date.now() / 1000) - 20000
    }
  ];

  const { buffer, filename, periodLabel } = await ExcelExporter.getOrUpdateBiMonthlyWorkbook({ posts: testPosts });
  console.log(`Generated workbook: ${filename} (${buffer.length} bytes, Period: ${periodLabel})`);

  console.log("Uploading Master Bi-Monthly file to Telegram via sendDocument...");
  const caption = `📊 <b>r/XiaomiGlobal Bi-Monthly Master Export (${periodLabel.replace('_', ' - ')})</b>\n• <b>Direct Hyperlinks:</b> Click any post title to open directly on Reddit.\n• <b>Cumulative 2-Month Tracking:</b> Same sheet updated daily with fresh posts & traffic metrics.\n• A fresh master sheet is automatically generated every 2 months.`;

  const res = await engine.sendExcelDocument(buffer, filename, caption);
  console.log("Telegram Result:", res.ok ? "SUCCESS ✅" : "FAILED ❌", res);
}

testBiMonthlyExcel().catch(console.error);
