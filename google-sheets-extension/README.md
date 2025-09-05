# TikTok Google Sheets Analyzer Chrome Extension

A Chrome extension that automatically analyzes TikTok profiles from Google Sheets and updates the results back to the sheet.

## 🎯 Features

- **No API Required**: Uses browser automation instead of Google Sheets API
- **Batch Processing**: Analyzes multiple TikTok profiles automatically
- **Real-time Updates**: Updates Google Sheets with results as it processes
- **Progress Tracking**: Shows current progress and status
- **Error Handling**: Continues processing even if some profiles fail
- **Trimmed Averages**: Calculates averages with outliers removed
- **30-Day Analysis**: Focuses on recent content performance

## 📋 Prerequisites

- Google Chrome browser
- A Google Sheet with TikTok usernames in column A
- TikTok accounts must be public (private accounts will be skipped)

## 🚀 Installation

1. **Download the Extension**

   - Download all files from the `google-sheets-extension` folder
   - Keep all files in the same directory

2. **Load in Chrome**

   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `google-sheets-extension` folder

3. **Pin the Extension**
   - Click the puzzle piece icon in Chrome toolbar
   - Find "TikTok Google Sheets Analyzer" and pin it

## 📊 Google Sheet Setup

Your Google Sheet should have this structure:

| A (Username)  | B (Posts Analyzed) | C (Posts 30d) | D (Views)     | E (Avg Views) | F (Avg Views Trim) | G (Avg 30d)   | H (Avg 30d Trim) | I (Status)    |
| ------------- | ------------------ | ------------- | ------------- | ------------- | ------------------ | ------------- | ---------------- | ------------- |
| mrbeast       | (auto-filled)      | (auto-filled) | (auto-filled) | (auto-filled) | (auto-filled)      | (auto-filled) | (auto-filled)    | (auto-filled) |
| charlidamelio | (auto-filled)      | (auto-filled) | (auto-filled) | (auto-filled) | (auto-filled)      | (auto-filled) | (auto-filled)    | (auto-filled) |

**Important**:

- Put usernames in column A (without @ symbol)
- Start from row 2 (row 1 should have headers)
- The extension will automatically fill in the analysis results

## 🎮 Usage

1. **Open Your Google Sheet**

   - Go to your Google Sheet with TikTok usernames
   - Make sure it's the active tab

2. **Open the Extension**

   - Click the extension icon in Chrome toolbar
   - Configure settings if needed:
     - **Username Column**: Column containing usernames (default: A)
     - **Start Row**: Row where usernames start (default: 2)
     - **Delay Between Users**: Time to wait between profiles (default: 5000ms)

3. **Start Analysis**

   - Click "Start Analysis"
   - The extension will:
     - Read usernames from your sheet
     - Open each TikTok profile in a new tab
     - Analyze the profile data
     - Update the sheet with results
     - Move to the next username

4. **Monitor Progress**
   - Watch the status updates in the popup
   - Progress bar shows current progress
   - Results appear in your Google Sheet in real-time

## 📈 Output Columns

| Column                   | Description                        |
| ------------------------ | ---------------------------------- |
| **A - Username**         | TikTok username                    |
| **B - Posts Analyzed**   | Total videos scraped               |
| **C - Posts 30d**        | Videos from last 30 days           |
| **D - Views**            | Total views across all videos      |
| **E - Avg Views**        | Average views per video            |
| **F - Avg Views (Trim)** | Trimmed average (outliers removed) |
| **G - Avg 30d**          | Average views for 30-day period    |
| **H - Avg 30d (Trim)**   | Trimmed average for 30-day period  |
| **I - Status**           | SUCCESS/ERROR                      |

## ⚙️ Configuration Options

- **Username Column**: Which column contains the usernames (A, B, C, D)
- **Start Row**: Which row to start reading from (default: 2)
- **Delay Between Users**: Milliseconds to wait between profiles (default: 5000)

## 🔧 Troubleshooting

### Common Issues

**"No usernames found in the sheet"**

- Check that usernames are in the correct column
- Verify the start row is correct
- Make sure usernames don't have extra spaces

**"Profile is private or doesn't exist"**

- The extension will mark these as ERROR in the sheet
- Check that usernames are correct and accounts are public

**"Could not find row X for @username"**

- The extension might be having trouble reading the sheet
- Try refreshing the Google Sheet page
- Make sure you're on the correct sheet tab

**Analysis stops unexpectedly**

- Check your internet connection
- TikTok might be rate limiting - increase the delay between users
- Some profiles might be taking too long to load

### Performance Tips

- **Increase delay** between users if you get rate limited
- **Process in smaller batches** for large lists
- **Check results** periodically to ensure accuracy
- **Use trimmed averages** for more accurate performance metrics

## 🛡️ Privacy & Security

- **No data collection**: All analysis happens locally in your browser
- **No external APIs**: No data sent to third-party services
- **Temporary tabs**: TikTok profiles open in background tabs and close automatically
- **Local storage**: Configuration saved locally in your browser

## 🔄 How It Works

1. **Read Sheet**: Extracts usernames from your Google Sheet
2. **Open Profile**: Creates a background tab for each TikTok profile
3. **Analyze Data**: Uses the same logic as your existing TikTok extension
4. **Update Sheet**: Writes results back to the Google Sheet in real-time
5. **Next User**: Repeats for each username in your list

## 📝 Notes

- **Rate Limiting**: Built-in delays prevent getting blocked by TikTok
- **Error Recovery**: Continues processing even if some profiles fail
- **Real-time Updates**: See results as they're processed
- **No API Keys**: No need for Google Sheets API or authentication

## 🆘 Support

If you encounter issues:

1. Check the browser console for error messages
2. Verify your Google Sheet structure matches the requirements
3. Try increasing the delay between users
4. Make sure TikTok profiles are public and accessible

## 🔄 Updates

The extension automatically uses your existing TikTok analysis logic, so any improvements to the core analysis will be reflected in the Google Sheets integration.
