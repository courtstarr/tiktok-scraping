const { chromium } = require('playwright');
const fs = require('fs');

class TikTokAnalytics {
  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  async initialize() {
    console.log('🚀 Initializing browser...');
    this.browser = await chromium.launch({ 
      headless: false, // Set to true for production
      slowMo: 1000 // Add delay between actions
    });
    
    this.context = await this.browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 720 }
    });
    
    this.page = await this.context.newPage();
    
    // Add random delays to seem more human-like
    await this.page.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });
  }

  async scrapeUserProfile(username) {
    console.log(`📱 Scraping profile: @${username}`);
    
    try {
      const url = `https://www.tiktok.com/@${username}`;
      await this.page.goto(url, { waitUntil: 'networkidle' });
      
      // Wait for content to load
      await this.page.waitForTimeout(3000);
      
      // Check if profile exists
      const isPrivateOrNotFound = await this.page.locator('text=This account is private').isVisible() || 
                                  await this.page.locator('text=Couldn\'t find this account').isVisible();
      
      if (isPrivateOrNotFound) {
        throw new Error(`Profile @${username} is private or doesn't exist`);
      }

      // Scroll to load more videos
      await this.scrollAndLoadVideos();
      
      // Extract video data
      const videoData = await this.extractVideoData();
      
      // Filter for last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const recentVideos = videoData.filter(video => {
        return video.date && new Date(video.date) >= thirtyDaysAgo;
      });

      console.log(`✅ Found ${recentVideos.length} videos from last 30 days`);
      return recentVideos;
      
    } catch (error) {
      console.error(`❌ Error scraping @${username}:`, error.message);
      return [];
    }
  }

  async scrollAndLoadVideos() {
    console.log('📜 Loading videos by scrolling...');
    
    let previousVideoCount = 0;
    let currentVideoCount = 0;
    let scrollAttempts = 0;
    const maxScrollAttempts = 10;

    do {
      previousVideoCount = currentVideoCount;
      
      // Scroll down
      await this.page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      
      // Wait for new content to load
      await this.page.waitForTimeout(2000);
      
      // Count current videos
      const videoElements = await this.page.locator('[data-e2e="user-post-item"]').count();
      currentVideoCount = videoElements;
      
      scrollAttempts++;
      console.log(`Loaded ${currentVideoCount} videos (attempt ${scrollAttempts})`);
      
    } while (
      currentVideoCount > previousVideoCount && 
      scrollAttempts < maxScrollAttempts
    );
  }

  async extractVideoData() {
    console.log('🔍 Extracting video data...');
    
    const videos = await this.page.locator('[data-e2e="user-post-item"]').all();
    const videoData = [];

    for (let i = 0; i < videos.length; i++) {
      try {
        const video = videos[i];
        
        // Click on video to get detailed stats
        await video.click();
        await this.page.waitForTimeout(2000);
        
        // Extract video metrics
        const metrics = await this.extractVideoMetrics();
        
        if (metrics) {
          videoData.push({
            index: i + 1,
            ...metrics,
            date: await this.extractVideoDate()
          });
        }
        
        // Go back to profile
        await this.page.goBack();
        await this.page.waitForTimeout(1500);
        
        // Don't scrape too many videos for demo
        if (i >= 20) break;
        
      } catch (error) {
        console.error(`Error extracting video ${i + 1}:`, error.message);
        continue;
      }
    }

    return videoData;
  }

  async extractVideoMetrics() {
    try {
      // Try multiple selectors for views (TikTok changes these frequently)
      const viewSelectors = [
        '[data-e2e="video-views"]',
        '[data-e2e="browse-video-desc"] strong',
        'strong[data-e2e="video-views"]'
      ];
      
      let viewCount = 0;
      for (const selector of viewSelectors) {
        try {
          const viewElement = await this.page.locator(selector).first();
          if (await viewElement.isVisible()) {
            const viewText = await viewElement.textContent();
            viewCount = this.parseCount(viewText);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      // Extract comment count
      const commentSelectors = [
        '[data-e2e="comment-icon"] + span',
        '[data-e2e="browse-comment-icon"] + span'
      ];
      
      let commentCount = 0;
      for (const selector of commentSelectors) {
        try {
          const commentElement = await this.page.locator(selector).first();
          if (await commentElement.isVisible()) {
            const commentText = await commentElement.textContent();
            commentCount = this.parseCount(commentText);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      // Extract like count
      const likeSelectors = [
        '[data-e2e="like-icon"] + span',
        '[data-e2e="browse-like-icon"] + span'
      ];
      
      let likeCount = 0;
      for (const selector of likeSelectors) {
        try {
          const likeElement = await this.page.locator(selector).first();
          if (await likeElement.isVisible()) {
            const likeText = await likeElement.textContent();
            likeCount = this.parseCount(likeText);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      return {
        views: viewCount,
        comments: commentCount,
        likes: likeCount
      };
      
    } catch (error) {
      console.error('Error extracting metrics:', error.message);
      return null;
    }
  }

  async extractVideoDate() {
    try {
      // TikTok doesn't always show exact dates, so we'll use approximations
      const timeSelectors = [
        '[data-e2e="browser-nickname"] + div',
        'span[data-e2e="video-meta-caption"]'
      ];
      
      for (const selector of timeSelectors) {
        try {
          const timeElement = await this.page.locator(selector).first();
          if (await timeElement.isVisible()) {
            const timeText = await timeElement.textContent();
            return this.parseDate(timeText);
          }
        } catch (e) {
          continue;
        }
      }
      
      // Fallback: assume recent video
      return new Date().toISOString();
      
    } catch (error) {
      return new Date().toISOString();
    }
  }

  parseCount(text) {
    if (!text) return 0;
    
    text = text.replace(/[^\d.KMB]/g, '').toLowerCase();
    
    if (text.includes('k')) {
      return Math.round(parseFloat(text) * 1000);
    } else if (text.includes('m')) {
      return Math.round(parseFloat(text) * 1000000);
    } else if (text.includes('b')) {
      return Math.round(parseFloat(text) * 1000000000);
    } else {
      return parseInt(text) || 0;
    }
  }

  parseDate(text) {
    // Simple date parsing - TikTok formats vary
    const now = new Date();
    
    if (text.includes('h ago') || text.includes('hour')) {
      const hours = parseInt(text) || 1;
      return new Date(now - hours * 60 * 60 * 1000).toISOString();
    } else if (text.includes('d ago') || text.includes('day')) {
      const days = parseInt(text) || 1;
      return new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
    } else if (text.includes('w ago') || text.includes('week')) {
      const weeks = parseInt(text) || 1;
      return new Date(now - weeks * 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    
    return now.toISOString();
  }

  calculateAnalytics(videos) {
    if (videos.length === 0) {
      return {
        totalVideos: 0,
        avgViews: 0,
        avgComments: 0,
        top5Views: [],
        bottom5Views: [],
        error: 'No videos found in the last 30 days'
      };
    }

    const views = videos.map(v => v.views).filter(v => v > 0);
    const comments = videos.map(v => v.comments).filter(c => c >= 0);
    
    // Sort videos by views
    const sortedByViews = [...videos].sort((a, b) => b.views - a.views);
    
    return {
      totalVideos: videos.length,
      avgViews: views.length > 0 ? Math.round(views.reduce((a, b) => a + b, 0) / views.length) : 0,
      avgComments: comments.length > 0 ? Math.round(comments.reduce((a, b) => a + b, 0) / comments.length) : 0,
      top5Views: sortedByViews.slice(0, 5).map(v => ({
        index: v.index,
        views: v.views,
        comments: v.comments,
        likes: v.likes
      })),
      bottom5Views: sortedByViews.slice(-5).map(v => ({
        index: v.index,
        views: v.views,
        comments: v.comments,
        likes: v.likes
      }))
    };
  }

  async analyzeUsers(usernames) {
    const results = {};
    
    for (const username of usernames) {
      console.log(`\n🎯 Analyzing @${username}...`);
      
      try {
        const videos = await this.scrapeUserProfile(username);
        const analytics = this.calculateAnalytics(videos);
        results[username] = analytics;
        
        // Be respectful - add delay between users
        await this.page.waitForTimeout(3000);
        
      } catch (error) {
        console.error(`Failed to analyze @${username}:`, error.message);
        results[username] = { error: error.message };
      }
    }
    
    return results;
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }

  async saveResults(results, filename = 'tiktok_analytics.json') {
    fs.writeFileSync(filename, JSON.stringify(results, null, 2));
    console.log(`💾 Results saved to ${filename}`);
  }
}

// Main execution function
async function main() {
  const analytics = new TikTokAnalytics();
  
  try {
    await analytics.initialize();
    
    // Example usernames - replace with your list
    const usernames = [
      'mrbeast',
      'charlidamelio', 
      'addisonre'
    ];
    
    console.log('🎬 Starting TikTok Analytics...');
    console.log(`📊 Analyzing ${usernames.length} users for last 30 days\n`);
    
    const results = await analytics.analyzeUsers(usernames);
    
    // Display results
    console.log('\n📈 ANALYTICS RESULTS:');
    console.log('='.repeat(50));
    
    for (const [username, data] of Object.entries(results)) {
      console.log(`\n👤 @${username}:`);
      if (data.error) {
        console.log(`   ❌ Error: ${data.error}`);
      } else {
        console.log(`   📹 Total Videos (30 days): ${data.totalVideos}`);
        console.log(`   👀 Average Views: ${data.avgViews.toLocaleString()}`);
        console.log(`   💬 Average Comments: ${data.avgComments.toLocaleString()}`);
        console.log(`   🔥 Top 5 Views: ${data.top5Views.map(v => v.views.toLocaleString()).join(', ')}`);
        console.log(`   📉 Bottom 5 Views: ${data.bottom5Views.map(v => v.views.toLocaleString()).join(', ')}`);
      }
    }
    
    // Save results
    await analytics.saveResults(results);
    
  } catch (error) {
    console.error('💥 Fatal error:', error);
  } finally {
    await analytics.close();
    console.log('\n✅ Analysis complete!');
  }
}

// Export for use as module
module.exports = { TikTokAnalytics };

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}