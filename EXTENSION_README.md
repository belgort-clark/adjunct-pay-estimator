# Clark College Adjunct Pay Estimator - Browser Extension

## Installation Instructions

### For Chrome:

1. **Create Icons** (Required):
   - You need to create three PNG icons with these dimensions:
     - `icons/icon16.png` (16x16 pixels)
     - `icons/icon48.png` (48x48 pixels)
     - `icons/icon128.png` (128x128 pixels)
   - Suggested icon: Clark College logo or a calculator icon with Clark colors

2. **Load the Extension**:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `ahe` folder (the one containing manifest.json)
   - The extension will appear in your toolbar

3. **Use the Extension**:
   - Click the extension icon in your Chrome toolbar
   - The calculator will open in a popup window

### For Firefox:

1. **Create the same icons** as described above

2. **Temporary Installation** (for testing):
   - Open Firefox and go to `about:debugging#/runtime/this-firefox`
   - Click "Load Temporary Add-on"
   - Navigate to the `ahe` folder and select `manifest.json`
   - The extension will be loaded temporarily (removed when Firefox closes)

3. **Permanent Installation**:
   - You need to sign the extension through Mozilla Add-on Developer Hub
   - Go to https://addons.mozilla.org/developers/
   - Submit your extension for review

### For Firefox (Alternative - using manifest v2):

Firefox has better support for Manifest V2. If you encounter issues, I can create a separate `manifest_firefox.json` file.

## Files Structure:

```
ahe/
├── manifest.json          # Extension configuration
├── pay.html              # Main calculator interface (popup)
├── css/
│   └── style.css         # Styles
├── js/
│   └── script.js         # Calculator logic
├── icons/                # Extension icons (you need to create these)
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── EXTENSION_README.md   # This file
```

## Publishing:

### Chrome Web Store:
1. Create a developer account ($5 one-time fee)
2. Prepare promotional images (screenshots, etc.)
3. Go to https://chrome.google.com/webstore/devconsole
4. Upload your extension as a ZIP file

### Firefox Add-ons:
1. Create a Mozilla account (free)
2. Go to https://addons.mozilla.org/developers/
3. Submit for review
4. Wait for approval (usually 1-3 days)

## Note:
The extension currently opens the calculator in a popup. If you prefer it to open in a full tab instead, let me know and I can modify the manifest.json.
