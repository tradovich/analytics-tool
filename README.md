# Universal Analytics Tool

A web-based analytics dashboard that automatically analyzes uploaded data files (Excel, CSV, JSON) and generates interactive visualizations with business insights.

## Features

- **Multi-format Support**: Upload Excel, CSV, or JSON files
- **Automatic Analysis**: Detects column types and calculates relevant metrics
- **Interactive Visualizations**: Charts and graphs powered by Chart.js
- **Business Insights**: Plain-language explanations of your data
- **Universal Metrics**: Works with any dataset structure

## Quick Start

### Local Development

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open http://localhost:3000 in your browser

### Deploy to Render.com (Free)

1. Fork this repository to your GitHub account
2. Go to [render.com](https://render.com) and create a free account
3. Click "New" → "Web Service"
4. Connect your GitHub repository
5. Use these settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Node Version**: 18+
6. Click "Create Web Service"

Your app will be live at: `https://your-app-name.onrender.com`

## Usage

1. Visit the application URL
2. Drag and drop or select your data file
3. View automatic analysis including:
   - Basic metrics (record count, columns)
   - Statistical analysis (mean, median, etc.)
   - Business insights in plain language
   - Interactive charts and visualizations
   - Data preview table

## Supported File Formats

- **Excel**: .xlsx, .xls
- **CSV**: Comma-separated values
- **JSON**: Array of objects

## Sample Data

Test files are included in the `test-data/` folder:
- `sales_data.csv` - E-commerce sales data
- `employees.json` - HR employee data

## Technology Stack

- **Backend**: Node.js, Express
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Charts**: Chart.js
- **File Processing**: xlsx, csv-parser

## License

MIT License