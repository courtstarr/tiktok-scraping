# TikTok Scraping Project

This project contains tools for analyzing TikTok data, including a Chrome extension for view count analysis.

## TikTok View Count Analyzer Chrome Extension

A Chrome extension that analyzes TikTok user profiles to calculate the average view count for the first 30 posts.

### Features

- Automatically detects TikTok user profile pages
- Parses view counts from posts (supports M, K, and raw numbers)
- Calculates average view count for up to 30 posts
- Shows results in a clean alert dialog
- Styled button that appears on TikTok profile pages

### Installation

1. Navigate to the `tiktok-extension` folder
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the `tiktok-extension` folder
5. The extension will be installed and ready to use

### Usage

1. Navigate to any TikTok user profile (e.g., `https://www.tiktok.com/@username`)
2. Look for the red "Analyze View Counts" button in the top-right corner
3. Click the button to see the analysis results

### Extension Files

- `tiktok-extension/manifest.json` - Extension configuration
- `tiktok-extension/content.js` - Main script that parses view counts and adds the button
- `tiktok-extension/popup.html` - Extension popup interface

### How it works

The extension:

1. Monitors TikTok profile pages using content scripts
2. Finds all elements with `data-e2e="video-views"` attribute
3. Parses view count strings (e.g., "41.2M" → 41,200,000)
4. Calculates the average for the first 30 posts
5. Displays results in a formatted alert

### Supported view count formats

- Raw numbers: `4921`
- Thousands: `18.5K` → 18,500
- Millions: `41.2M` → 41,200,000

## Other Files

- `tiktok-user-profile.html` - Sample TikTok profile page for testing
- `tiktok_scraper.js` - TikTok scraping utilities
- `analyze.js` - Analysis scripts
