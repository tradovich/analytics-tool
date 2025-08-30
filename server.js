const express = require('express');
const multer = require('multer');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const csv = require('csv-parser');
const XLSX = require('xlsx');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

const upload = multer({ dest: 'uploads/' });

function detectColumnTypes(data) {
    const columns = {};
    if (data.length === 0) return columns;
    
    Object.keys(data[0]).forEach(col => {
        const samples = data.slice(0, Math.min(100, data.length))
            .map(row => row[col])
            .filter(val => val !== null && val !== undefined && val !== '');
        
        let type = 'text';
        let subType = null;
        
        const numericSamples = samples.filter(val => !isNaN(parseFloat(val)));
        const dateSamples = samples.filter(val => !isNaN(Date.parse(val)));
        
        if (numericSamples.length > samples.length * 0.8) {
            type = 'numeric';
            const hasDecimals = numericSamples.some(val => val.toString().includes('.'));
            subType = hasDecimals ? 'float' : 'integer';
            
            if (col.toLowerCase().includes('price') || col.toLowerCase().includes('cost') || 
                col.toLowerCase().includes('revenue') || col.toLowerCase().includes('amount')) {
                subType = 'currency';
            }
            if (col.toLowerCase().includes('percent') || col.toLowerCase().includes('%')) {
                subType = 'percentage';
            }
        } else if (dateSamples.length > samples.length * 0.8) {
            type = 'date';
        } else if (new Set(samples).size < samples.length * 0.1) {
            type = 'categorical';
        }
        
        columns[col] = { type, subType, uniqueValues: new Set(samples).size };
    });
    
    return columns;
}

function calculateMetrics(data, columns) {
    const metrics = {
        basic: {},
        advanced: {},
        business: {}
    };
    
    metrics.basic.totalRecords = data.length;
    metrics.basic.totalColumns = Object.keys(columns).length;
    
    const numericColumns = Object.entries(columns)
        .filter(([col, info]) => info.type === 'numeric')
        .map(([col]) => col);
    
    const dateColumns = Object.entries(columns)
        .filter(([col, info]) => info.type === 'date')
        .map(([col]) => col);
    
    const categoricalColumns = Object.entries(columns)
        .filter(([col, info]) => info.type === 'categorical')
        .map(([col]) => col);
    
    numericColumns.forEach(col => {
        const values = data.map(row => parseFloat(row[col]))
            .filter(val => !isNaN(val));
        
        if (values.length > 0) {
            const sorted = values.sort((a, b) => a - b);
            const sum = values.reduce((a, b) => a + b, 0);
            const mean = sum / values.length;
            const median = sorted[Math.floor(sorted.length / 2)];
            
            metrics.advanced[col] = {
                sum: sum.toFixed(2),
                mean: mean.toFixed(2),
                median: median.toFixed(2),
                min: Math.min(...values).toFixed(2),
                max: Math.max(...values).toFixed(2),
                stdDev: Math.sqrt(values.reduce((sq, n) => sq + Math.pow(n - mean, 2), 0) / values.length).toFixed(2)
            };
        }
    });
    
    categoricalColumns.forEach(col => {
        const values = data.map(row => row[col]).filter(val => val);
        const frequency = {};
        values.forEach(val => {
            frequency[val] = (frequency[val] || 0) + 1;
        });
        
        const topValues = Object.entries(frequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
        
        metrics.advanced[col] = {
            uniqueValues: Object.keys(frequency).length,
            topValues: topValues.map(([val, count]) => ({
                value: val,
                count,
                percentage: ((count / values.length) * 100).toFixed(1)
            }))
        };
    });
    
    if (dateColumns.length > 0) {
        const mainDateCol = dateColumns[0];
        const dates = data.map(row => new Date(row[mainDateCol]))
            .filter(date => !isNaN(date));
        
        if (dates.length > 0) {
            const minDate = new Date(Math.min(...dates));
            const maxDate = new Date(Math.max(...dates));
            const daysDiff = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
            
            metrics.business.timeRange = {
                start: minDate.toISOString().split('T')[0],
                end: maxDate.toISOString().split('T')[0],
                totalDays: daysDiff
            };
        }
    }
    
    const revenueCol = numericColumns.find(col => 
        col.toLowerCase().includes('revenue') || 
        col.toLowerCase().includes('sales') ||
        col.toLowerCase().includes('amount'));
    
    if (revenueCol) {
        const values = data.map(row => parseFloat(row[revenueCol]))
            .filter(val => !isNaN(val));
        
        if (values.length > 0) {
            const total = values.reduce((a, b) => a + b, 0);
            const average = total / values.length;
            
            metrics.business.revenue = {
                total: total.toFixed(2),
                average: average.toFixed(2),
                description: `Total revenue is ${total.toFixed(0)} units with an average of ${average.toFixed(0)} per transaction`
            };
        }
    }
    
    const growthAnalysis = [];
    if (dateColumns.length > 0 && numericColumns.length > 0) {
        const periods = {};
        data.forEach(row => {
            const date = new Date(row[dateColumns[0]]);
            if (!isNaN(date)) {
                const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                if (!periods[period]) periods[period] = [];
                numericColumns.forEach(col => {
                    const val = parseFloat(row[col]);
                    if (!isNaN(val)) {
                        if (!periods[period][col]) periods[period][col] = [];
                        periods[period][col].push(val);
                    }
                });
            }
        });
        
        const sortedPeriods = Object.keys(periods).sort();
        if (sortedPeriods.length >= 2) {
            numericColumns.forEach(col => {
                const firstPeriod = periods[sortedPeriods[0]][col];
                const lastPeriod = periods[sortedPeriods[sortedPeriods.length - 1]][col];
                
                if (firstPeriod && lastPeriod) {
                    const firstSum = firstPeriod.reduce((a, b) => a + b, 0);
                    const lastSum = lastPeriod.reduce((a, b) => a + b, 0);
                    const growth = ((lastSum - firstSum) / firstSum * 100).toFixed(1);
                    
                    growthAnalysis.push({
                        metric: col,
                        growth: growth,
                        description: growth > 0 ? 
                            `Metric ${col} increased by ${growth}%` :
                            `Metric ${col} decreased by ${Math.abs(growth)}%`
                    });
                }
            });
        }
    }
    
    if (growthAnalysis.length > 0) {
        metrics.business.growth = growthAnalysis;
    }
    
    return metrics;
}

function generateBusinessInsights(metrics, columns) {
    const insights = [];
    
    insights.push({
        title: "Data Overview",
        description: `The dataset contains ${metrics.basic.totalRecords} records and ${metrics.basic.totalColumns} columns, providing a solid foundation for analysis.`,
        type: "info"
    });
    
    const numericColumns = Object.entries(columns)
        .filter(([col, info]) => info.type === 'numeric')
        .map(([col]) => col);
    
    if (numericColumns.length > 0) {
        insights.push({
            title: "Numeric Metrics",
            description: `Found ${numericColumns.length} numeric columns that can be used for KPI calculations and trend analysis.`,
            type: "success"
        });
    }
    
    if (metrics.business.revenue) {
        insights.push({
            title: "Financial Metrics",
            description: metrics.business.revenue.description,
            type: "primary"
        });
    }
    
    if (metrics.business.growth && metrics.business.growth.length > 0) {
        const positiveGrowth = metrics.business.growth.filter(g => parseFloat(g.growth) > 0);
        if (positiveGrowth.length > 0) {
            insights.push({
                title: "Positive Dynamics",
                description: `${positiveGrowth.length} metrics show growth, indicating a positive trend.`,
                type: "success"
            });
        }
    }
    
    Object.entries(metrics.advanced).forEach(([col, stats]) => {
        if (stats.uniqueValues && stats.uniqueValues < 10) {
            insights.push({
                title: `Category: ${col}`,
                description: `Column "${col}" contains ${stats.uniqueValues} unique values. Suitable for data segmentation and grouping.`,
                type: "info"
            });
        }
    });
    
    return insights;
}

app.post('/upload', upload.single('file'), async (req, res) => {
    try {
        const file = req.file;
        if (!file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        const ext = path.extname(file.originalname).toLowerCase();
        let data = [];
        
        if (ext === '.csv') {
            await new Promise((resolve, reject) => {
                const results = [];
                fs.createReadStream(file.path)
                    .pipe(csv())
                    .on('data', (row) => results.push(row))
                    .on('end', () => {
                        data = results;
                        resolve();
                    })
                    .on('error', reject);
            });
        } else if (ext === '.xlsx' || ext === '.xls') {
            const workbook = XLSX.readFile(file.path);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            data = XLSX.utils.sheet_to_json(worksheet);
        } else if (ext === '.json') {
            const fileContent = fs.readFileSync(file.path, 'utf8');
            data = JSON.parse(fileContent);
            if (!Array.isArray(data)) {
                data = [data];
            }
        } else {
            fs.unlinkSync(file.path);
            return res.status(400).json({ error: 'Unsupported file format' });
        }
        
        fs.unlinkSync(file.path);
        
        if (data.length === 0) {
            return res.status(400).json({ error: 'File is empty or has invalid format' });
        }
        
        const columns = detectColumnTypes(data);
        const metrics = calculateMetrics(data, columns);
        const insights = generateBusinessInsights(metrics, columns);
        
        res.json({
            success: true,
            data: {
                sample: data.slice(0, 10),
                columns,
                metrics,
                insights,
                chartData: prepareChartData(data, columns)
            }
        });
        
    } catch (error) {
        console.error('Error processing file:', error);
        res.status(500).json({ error: 'Error processing file: ' + error.message });
    }
});

function prepareChartData(data, columns) {
    const charts = [];
    
    const numericColumns = Object.entries(columns)
        .filter(([col, info]) => info.type === 'numeric')
        .map(([col]) => col);
    
    const categoricalColumns = Object.entries(columns)
        .filter(([col, info]) => info.type === 'categorical')
        .map(([col]) => col);
    
    if (numericColumns.length > 0) {
        const distributionData = numericColumns.slice(0, 3).map(col => {
            const values = data.map(row => parseFloat(row[col]))
                .filter(val => !isNaN(val));
            
            return {
                name: col,
                data: values.slice(0, 100)
            };
        });
        
        charts.push({
            type: 'line',
            title: 'Numeric Trends',
            data: distributionData
        });
    }
    
    if (categoricalColumns.length > 0) {
        const col = categoricalColumns[0];
        const frequency = {};
        data.forEach(row => {
            const val = row[col];
            if (val) frequency[val] = (frequency[val] || 0) + 1;
        });
        
        const pieData = Object.entries(frequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([label, value]) => ({ label, value }));
        
        charts.push({
            type: 'pie',
            title: `Distribution by ${col}`,
            data: pieData
        });
    }
    
    if (numericColumns.length >= 2) {
        const barData = numericColumns.slice(0, 5).map(col => {
            const values = data.map(row => parseFloat(row[col]))
                .filter(val => !isNaN(val));
            const sum = values.reduce((a, b) => a + b, 0);
            
            return {
                label: col,
                value: sum
            };
        });
        
        charts.push({
            type: 'bar',
            title: 'Total Values Comparison',
            data: barData
        });
    }
    
    return charts;
}

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});