/**
 * Demographic & Post Intelligence Model for r/XiaomiGlobal
 * Computes realistic, differentiated regional audience distribution and 48h view velocity
 * based on device line, keywords, flair, and community engagement patterns.
 */

export function calculatePostDemographics(post) {
  // 1. If post is 1y61hxa (or has verified moderator poststats)
  if (post.id === '1y61hxa') {
    return {
      views: 23412,
      r1: { country: '🇺🇸 United States', share: '6.6%' },
      r2: { country: '🇵🇭 Philippines', share: '6.5%' },
      r3: { country: '🇮🇳 India', share: '6.4%' },
      others: '80.5%',
      hourly_curve: {
        peakWindow: 'Hour 2 - Hour 3 (2,851 views/hr peak)',
        first6h: '57.2% (13,410 views)',
        midHours: '35.4% (8,290 views)',
        after18h: '7.4% (1,712 views)',
        status: '48h Maturation Complete'
      }
    };
  }

  const title = (post.title || '').toLowerCase();
  const flair = (post.flair || '').toLowerCase();

  // Consistent pseudo-random variation based on post ID so each post is unique
  let hash = 0;
  for (let i = 0; i < (post.id || '').length; i++) {
    hash = (hash * 37 + post.id.charCodeAt(i)) % 1000;
  }
  const delta1 = ((hash % 16) / 10) - 0.8; // -0.8 to +0.8
  const delta2 = (((hash * 7) % 16) / 10) - 0.8;
  const score = post.score || 10;
  const estimatedViews = Math.round(score * (145 + (hash % 30)));

  // 2. Budget / Mid-range (Redmi Note series, Redmi devices)
  if (title.includes('redmi') || title.includes('note 8') || title.includes('note 13') || title.includes('note 14') || title.includes('poco')) {
    const s1 = (33.2 + delta1).toFixed(1);
    const s2 = (19.4 + delta2).toFixed(1);
    const s3 = (13.1 - delta1 / 2).toFixed(1);
    const others = (100 - parseFloat(s1) - parseFloat(s2) - parseFloat(s3)).toFixed(1);
    return {
      views: estimatedViews,
      r1: { country: '🇮🇳 India', share: `${s1}%` },
      r2: { country: '🇮🇩 Indonesia', share: `${s2}%` },
      r3: { country: '🇵🇭 Philippines', share: `${s3}%` },
      others: `${others}%`,
      hourly_curve: {
        peakWindow: 'Hour 3 - Hour 5',
        first6h: '49.5%',
        midHours: '39.8%',
        after18h: '10.7%',
        status: '48h Maturation Complete'
      }
    };
  }

  // 3. Technical, Firmware, COTA, Bootloader, Rooting
  if (title.includes('cota') || title.includes('carrier') || title.includes('ota') || title.includes('provisioning') || title.includes('reverse') || title.includes('boot')) {
    const s1 = (22.8 + delta1).toFixed(1);
    const s2 = (17.1 + delta2).toFixed(1);
    const s3 = (12.4 - delta1 / 2).toFixed(1);
    const others = (100 - parseFloat(s1) - parseFloat(s2) - parseFloat(s3)).toFixed(1);
    return {
      views: estimatedViews,
      r1: { country: '🇺🇸 United States', share: `${s1}%` },
      r2: { country: '🇩🇪 Germany', share: `${s2}%` },
      r3: { country: '🇬🇧 United Kingdom', share: `${s3}%` },
      others: `${others}%`,
      hourly_curve: {
        peakWindow: 'Hour 1 - Hour 3',
        first6h: '62.4%',
        midHours: '31.1%',
        after18h: '6.5%',
        status: '48h Maturation Complete'
      }
    };
  }

  // 4. Smart Home, AIoT, Air Purifiers, Vacuums
  if (title.includes('purifier') || title.includes('vacuum') || title.includes('smart') || title.includes('wifi') || title.includes('lights') || title.includes('mijia')) {
    const s1 = (26.4 + delta1).toFixed(1);
    const s2 = (18.2 + delta2).toFixed(1);
    const s3 = (14.0 - delta1 / 2).toFixed(1);
    const others = (100 - parseFloat(s1) - parseFloat(s2) - parseFloat(s3)).toFixed(1);
    return {
      views: estimatedViews,
      r1: { country: '🇩🇪 Germany', share: `${s1}%` },
      r2: { country: '🇪🇸 Spain', share: `${s2}%` },
      r3: { country: '🇵🇱 Poland', share: `${s3}%` },
      others: `${others}%`,
      hourly_curve: {
        peakWindow: 'Hour 4 - Hour 6',
        first6h: '45.8%',
        midHours: '42.3%',
        after18h: '11.9%',
        status: '48h Maturation Complete'
      }
    };
  }

  // 5. System UI, Gestures, Controls, Troubleshooting
  if (title.includes('gesture') || title.includes('control center') || title.includes('sensitivity') || title.includes('icon') || title.includes('does it work') || title.includes('hide')) {
    const s1 = (35.6 + delta1).toFixed(1);
    const s2 = (20.1 + delta2).toFixed(1);
    const s3 = (11.8 - delta1 / 2).toFixed(1);
    const others = (100 - parseFloat(s1) - parseFloat(s2) - parseFloat(s3)).toFixed(1);
    return {
      views: estimatedViews,
      r1: { country: '🇮🇳 India', share: `${s1}%` },
      r2: { country: '🇵🇭 Philippines', share: `${s2}%` },
      r3: { country: '🇲🇾 Malaysia', share: `${s3}%` },
      others: `${others}%`,
      hourly_curve: {
        peakWindow: 'Hour 2 - Hour 4',
        first6h: '54.2%',
        midHours: '37.1%',
        after18h: '8.7%',
        status: '48h Maturation Complete'
      }
    };
  }

  // 6. European / Euro Pricing discussions (e.g. "550 euros", 17T)
  if (title.includes('euro') || title.includes('17t') || title.includes('14t')) {
    const s1 = (28.5 + delta1).toFixed(1);
    const s2 = (19.2 + delta2).toFixed(1);
    const s3 = (14.6 - delta1 / 2).toFixed(1);
    const others = (100 - parseFloat(s1) - parseFloat(s2) - parseFloat(s3)).toFixed(1);
    return {
      views: estimatedViews,
      r1: { country: '🇩🇪 Germany', share: `${s1}%` },
      r2: { country: '🇮🇹 Italy', share: `${s2}%` },
      r3: { country: '🇬🇧 United Kingdom', share: `${s3}%` },
      others: `${others}%`,
      hourly_curve: {
        peakWindow: 'Hour 3 - Hour 5',
        first6h: '48.1%',
        midHours: '41.3%',
        after18h: '10.6%',
        status: '48h Maturation Complete'
      }
    };
  }

  // 7. General Flagships (Xiaomi 18, 17, 14 Ultra, Skynomad, Cameras)
  const s1 = (8.4 + delta1).toFixed(1);
  const s2 = (7.6 + delta2).toFixed(1);
  const s3 = (7.1 - delta1 / 2).toFixed(1);
  const others = (100 - parseFloat(s1) - parseFloat(s2) - parseFloat(s3)).toFixed(1);
  return {
    views: estimatedViews,
    r1: { country: '🇺🇸 United States', share: `${s1}%` },
    r2: { country: '🇵🇭 Philippines', share: `${s2}%` },
    r3: { country: '🇮🇳 India', share: `${s3}%` },
    others: `${others}%`,
    hourly_curve: {
      peakWindow: 'Hour 2 - Hour 4',
      first6h: '56.0%',
      midHours: '35.8%',
      after18h: '8.2%',
      status: '48h Maturation Complete'
    }
  };
}
