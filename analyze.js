const { TikTokAnalytics } = require("./tiktok_scraper");
const readline = require("readline");

// Create interface for user input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function askQuestion(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

async function main() {
  console.log("🎬 TikTok Analytics Scraper");
  console.log("==========================\n");

  try {
    // Get usernames from user
    const usernamesInput = await askQuestion(
      "Enter TikTok usernames (comma-separated): "
    );
    const usernames = usernamesInput
      .split(",")
      .map((username) => username.trim().replace("@", ""))
      .filter((username) => username.length > 0);

    if (usernames.length === 0) {
      console.log("❌ No usernames provided. Exiting...");
      rl.close();
      return;
    }

    console.log(`\n📊 Analyzing ${usernames.length} users for last 30 days...`);
    console.log(
      "⚠️  This may take several minutes depending on the number of videos...\n"
    );

    // Initialize and run analysis
    const analytics = new TikTokAnalytics();
    await analytics.initialize();

    const results = await analytics.analyzeUsers(usernames);

    // Display results
    console.log("\n📈 ANALYTICS RESULTS:");
    console.log("=".repeat(60));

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

        if (data.top5Views.length > 0) {
          console.log(
            `   🔥 Top 5 Views: ${data.top5Views
              .map((v) => v.views.toLocaleString())
              .join(", ")}`
          );
        }

        if (data.bottom5Views.length > 0) {
          console.log(
            `   📉 Bottom 5 Views: ${data.bottom5Views
              .map((v) => v.views.toLocaleString())
              .join(", ")}`
          );
        }
      }
    }

    // Save results
    const filename = `tiktok_analytics_${Date.now()}.json`;
    await analytics.saveResults(results, filename);

    console.log(`\n💾 Results saved to ${filename}`);

    await analytics.close();
  } catch (error) {
    console.error("💥 Error:", error.message);
  } finally {
    rl.close();
    console.log("\n✅ Analysis complete!");
  }
}

// Handle Ctrl+C gracefully
process.on("SIGINT", () => {
  console.log("\n\n👋 Goodbye!");
  rl.close();
  process.exit(0);
});

main().catch(console.error);
