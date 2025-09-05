const { TikTokAnalytics } = require("./tiktok_scraper");

async function testWithKnownProfiles() {
  const analytics = new TikTokAnalytics();

  try {
    await analytics.initialize();

    // Test with some well-known public profiles
    const usernames = ["mrbeast", "charlidamelio"];

    console.log("🧪 Testing with known public profiles...");
    const results = await analytics.analyzeUsers(usernames);

    console.log("\n📈 TEST RESULTS:");
    console.log("=".repeat(50));

    for (const [username, data] of Object.entries(results)) {
      console.log(`\n👤 @${username}:`);
      if (data.error) {
        console.log(`   ❌ Error: ${data.error}`);
      } else {
        console.log(`   📹 Total Videos (30 days): ${data.totalVideos}`);
        console.log(`   👀 Average Views: ${data.avgViews.toLocaleString()}`);
        console.log(
          `   💬 Average Comments: ${data.avgComments.toLocaleString()}`
        );
      }
    }

    await analytics.saveResults(results, "test_results.json");
  } catch (error) {
    console.error("💥 Test error:", error.message);
  } finally {
    await analytics.close();
  }
}

testWithKnownProfiles();
