# TikTok Analytics Scraper

A Playwright-based tool for educational research to analyze TikTok user engagement metrics over the last 30 days.

## ⚠️ Important Disclaimer

This tool is designed for educational and research purposes only. Please ensure you:
- Comply with TikTok's Terms of Service
- Use responsibly with appropriate delays
- Don't overwhelm TikTok's servers
- Respect user privacy and data protection laws
- Consider using official APIs when available

## 🚀 Setup

### 1. Install Dependencies

```bash
# Initialize project
npm init -y

# Install Playwright
npm install playwright

# Install browser binaries
npx playwright install
```

### 2. Basic Usage

Create a file called `analyze.js`:

```javascript
const { TikTokAnalytics } = require('./tiktok_scraper');

async function runAnalysis() {
  const analytics = new TikTokAnalytics();
  
  try {
    await analytics.initialize();
    
    // Add your usernames here
    const usernames = [
      'mrbeast',
      'charlidamelio',
      'khabylame'
    ];
    
    console.log('Starting analysis...');
    const results = await analytics.analyzeUsers(usernames);
    
    // Save results
    await analytics.saveResults(results, 'my_analysis.json');
    
    // Print summary
    for (const [username, data] of Object.entries(results)) {
      if (!data.error) {
        console.log(`@${username}: ${data.totalVideos} videos, avg ${data.avgViews} views`);
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await analytics.close();
  }
}

runAnalysis();
```

### 3. Run Analysis

```bash
node analyze.js
```

## 📊 Output Format

The scraper generates detailed analytics:

```json
{
  "username": {
    "totalVideos": 15,
    "avgViews": 1250000,
    "avgComments": 8500,
    "top5Views": [
      {"index": 1, "views": 5000000, "comments": 25000, "likes": 500000},
      {"index": 3, "views": 3200000, "comments": 18000, "likes": 320000}
    ],
    "bottom5Views": [
      {"index": 12, "views": 150000, "comments": 1200, "likes": 15000}
    ]
  }
}
```

## 🔧 Customization Options

### Adjust Scraping Behavior

```javascript
// In the constructor, modify these settings:
this.browser = await chromium.launch({ 
  headless: true,        // Set to false to see browser
  slowMo: 2000          // Increase delay between actions
});

// Modify scroll attempts
const maxScrollAttempts = 20; // Get more videos

// Change video limit
if (i >= 50) break; // Scrape more videos per user
```

### Handle Different Date Ranges

```javascript
// Modify date filter (currently 30 days)
const daysAgo = new Date();
daysAgo.setDate(daysAgo.getDate() - 60); // Last 60 days

const recentVideos = videoData.filter(video => {
  return video.date && new Date(video.date) >= daysAgo;
});
```

## 🛡️ Best Practices

### 1. Rate Limiting
- Add delays between requests
- Don't run multiple instances simultaneously
- Respect TikTok's servers

### 2. Error Handling
- The scraper includes comprehensive error handling
- Failed profiles are logged but don't stop the entire process
- Results are saved even if some users fail

### 3. Data Quality
- Video counts may be approximate due to TikTok's dynamic loading
- View counts are parsed from display text (1.2M → 1,200,000)
- Dates are estimated based on TikTok's relative timestamps

## 🔍 Troubleshooting

### Common Issues

**Browser doesn't open:**
```bash
npx playwright install chromium
```

**Elements not found:**
- TikTok frequently changes their HTML structure
- Update selectors in `extractVideoMetrics()` if needed
- Enable `headless: false` to debug visually

**Rate limiting:**
- Increase delays in `waitForTimeout()` calls
- Add random delays: `Math.random() * 2000 + 1000`

**Profile access issues:**
- Some profiles are private or region-locked
- The scraper will skip these and continue

## 📈 Advanced Features

### Batch Processing
```javascript
// Process users in smaller batches
const userBatches = [
  ['user1', 'user2', 'user3'],
  ['user4', 'user5', 'user6']
];

for (const batch of userBatches) {
  const results = await analytics.analyzeUsers(batch);
  await analytics.saveResults(results, `batch_${Date.now()}.json`);
  
  // Long delay between batches
  await new Promise(resolve => setTimeout(resolve, 60000));
}
```

### Data Export
```javascript
// Export to CSV
function exportToCSV(results) {
  const csv = ['Username,Videos,Avg Views,Avg Comments,Top View,Bottom View'];
  
  for (const [username, data] of Object.entries(results)) {
    if (!data.error) {
      const topView = data.top5Views[0]?.views || 0;
      const bottomView = data.bottom5Views[0]?.views || 0;
      csv.push(`${username},${data.totalVideos},${data.avgViews},${data.avgComments},${topView},${bottomView}`);
    }
  }
  
  require('fs').writeFileSync('analytics.csv', csv.join('\n'));
}
```

## 📝 Research Notes

This tool is particularly useful for:
- Social media research projects
- Engagement pattern analysis
- Content performance studies
- Academic research on digital platforms

Remember to cite your methodology and limitations when using this data in research papers.

## 🔗 Related Resources

- [Playwright Documentation](https://playwright.dev/)
- [TikTok Research API](https://developers.tiktok.com/products/research-api/)
- [Web Scraping Best Practices](https://blog.apify.com/web-scraping-best-practices/)

---

**Note:** This tool is for educational purposes. Always respect platform terms of service and applicable laws when conducting research.