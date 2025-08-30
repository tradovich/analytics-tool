const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const loadingIndicator = document.getElementById('loadingIndicator');
const results = document.getElementById('results');
const chartsContainer = document.getElementById('chartsContainer');

const charts = [];

uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

function handleFile(file) {
    const validTypes = ['.xlsx', '.xls', '.csv', '.json'];
    const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!validTypes.includes(fileExt)) {
        alert('Please upload a file in Excel, CSV or JSON format');
        return;
    }
    
    uploadFile(file);
}

async function uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);
    
    document.querySelector('.upload-section').classList.add('hidden');
    loadingIndicator.classList.remove('hidden');
    
    try {
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
            displayResults(result.data);
        } else {
            alert('Error: ' + result.error);
            resetAnalysis();
        }
    } catch (error) {
        console.error('Error:', error);
        alert('An error occurred while processing the file');
        resetAnalysis();
    } finally {
        loadingIndicator.classList.add('hidden');
    }
}

function displayResults(data) {
    results.classList.remove('hidden');
    
    displayBasicMetrics(data.metrics.basic);
    displayAdvancedMetrics(data.metrics.advanced, data.columns);
    displayBusinessInsights(data.insights);
    displayCharts(data.chartData);
    displayDataTable(data.sample, data.columns);
    
    if (data.metrics.business) {
        displayBusinessMetrics(data.metrics.business);
    }
}

function displayBasicMetrics(metrics) {
    const container = document.getElementById('basicMetrics');
    container.innerHTML = '';
    
    Object.entries(metrics).forEach(([key, value]) => {
        const item = document.createElement('div');
        item.className = 'metric-item';
        
        const label = document.createElement('span');
        label.className = 'metric-label';
        label.textContent = formatMetricLabel(key);
        
        const val = document.createElement('span');
        val.className = 'metric-value';
        val.textContent = formatMetricValue(value);
        
        item.appendChild(label);
        item.appendChild(val);
        container.appendChild(item);
    });
}

function displayAdvancedMetrics(metrics, columns) {
    const container = document.getElementById('advancedMetrics');
    container.innerHTML = '';
    
    const numericMetrics = Object.entries(metrics)
        .filter(([col]) => columns[col] && columns[col].type === 'numeric')
        .slice(0, 3);
    
    if (numericMetrics.length > 0) {
        numericMetrics.forEach(([col, stats]) => {
            const section = document.createElement('div');
            section.style.marginBottom = '20px';
            
            const title = document.createElement('h4');
            title.style.color = '#667eea';
            title.style.marginBottom = '10px';
            title.textContent = col;
            section.appendChild(title);
            
            ['mean', 'median', 'min', 'max'].forEach(stat => {
                if (stats[stat] !== undefined) {
                    const item = document.createElement('div');
                    item.className = 'metric-item';
                    
                    const label = document.createElement('span');
                    label.className = 'metric-label';
                    label.textContent = formatMetricLabel(stat);
                    
                    const val = document.createElement('span');
                    val.className = 'metric-value';
                    val.textContent = formatNumber(stats[stat]);
                    
                    item.appendChild(label);
                    item.appendChild(val);
                    section.appendChild(item);
                }
            });
            
            container.appendChild(section);
        });
    }
    
    const categoricalMetrics = Object.entries(metrics)
        .filter(([col]) => columns[col] && columns[col].type === 'categorical')
        .slice(0, 2);
    
    if (categoricalMetrics.length > 0) {
        categoricalMetrics.forEach(([col, stats]) => {
            const section = document.createElement('div');
            section.style.marginBottom = '20px';
            
            const title = document.createElement('h4');
            title.style.color = '#667eea';
            title.style.marginBottom = '10px';
            title.textContent = col;
            section.appendChild(title);
            
            if (stats.topValues) {
                stats.topValues.slice(0, 3).forEach(item => {
                    const div = document.createElement('div');
                    div.className = 'metric-item';
                    
                    const label = document.createElement('span');
                    label.className = 'metric-label';
                    label.textContent = item.value;
                    
                    const val = document.createElement('span');
                    val.className = 'metric-value';
                    val.textContent = `${item.count} (${item.percentage}%)`;
                    
                    div.appendChild(label);
                    div.appendChild(val);
                    section.appendChild(div);
                });
            }
            
            container.appendChild(section);
        });
    }
}

function displayBusinessMetrics(business) {
    if (business.timeRange) {
        const container = document.getElementById('basicMetrics');
        
        const item = document.createElement('div');
        item.className = 'metric-item';
        
        const label = document.createElement('span');
        label.className = 'metric-label';
        label.textContent = 'Data Period';
        
        const val = document.createElement('span');
        val.className = 'metric-value';
        val.textContent = `${business.timeRange.totalDays} days`;
        
        item.appendChild(label);
        item.appendChild(val);
        container.appendChild(item);
    }
}

function displayBusinessInsights(insights) {
    const container = document.getElementById('businessInsights');
    container.innerHTML = '';
    
    insights.forEach(insight => {
        const card = document.createElement('div');
        card.className = `insight-card ${insight.type || ''}`;
        
        const title = document.createElement('div');
        title.className = 'insight-title';
        title.textContent = insight.title;
        
        const description = document.createElement('div');
        description.className = 'insight-description';
        description.textContent = insight.description;
        
        card.appendChild(title);
        card.appendChild(description);
        container.appendChild(card);
    });
}

function displayCharts(chartData) {
    chartsContainer.innerHTML = '';
    charts.forEach(chart => chart.destroy());
    charts.length = 0;
    
    chartData.forEach((chartConfig, index) => {
        const container = document.createElement('div');
        container.className = 'chart-container';
        
        const title = document.createElement('div');
        title.className = 'chart-title';
        title.textContent = chartConfig.title;
        container.appendChild(title);
        
        const canvas = document.createElement('canvas');
        canvas.id = `chart-${index}`;
        container.appendChild(canvas);
        
        chartsContainer.appendChild(container);
        
        const ctx = canvas.getContext('2d');
        let config;
        
        if (chartConfig.type === 'line') {
            config = {
                type: 'line',
                data: {
                    labels: Array.from({length: chartConfig.data[0]?.data?.length || 0}, (_, i) => i + 1),
                    datasets: chartConfig.data.map((dataset, i) => ({
                        label: dataset.name,
                        data: dataset.data,
                        borderColor: getColor(i),
                        backgroundColor: getColor(i, 0.1),
                        tension: 0.4
                    }))
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            };
        } else if (chartConfig.type === 'pie') {
            config = {
                type: 'pie',
                data: {
                    labels: chartConfig.data.map(d => d.label),
                    datasets: [{
                        data: chartConfig.data.map(d => d.value),
                        backgroundColor: chartConfig.data.map((_, i) => getColor(i, 0.8))
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            };
        } else if (chartConfig.type === 'bar') {
            config = {
                type: 'bar',
                data: {
                    labels: chartConfig.data.map(d => d.label),
                    datasets: [{
                        label: 'Value',
                        data: chartConfig.data.map(d => d.value),
                        backgroundColor: chartConfig.data.map((_, i) => getColor(i, 0.8))
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            display: false
                        }
                    }
                }
            };
        }
        
        if (config) {
            const chart = new Chart(ctx, config);
            charts.push(chart);
        }
    });
}

function displayDataTable(sample, columns) {
    const tableHead = document.getElementById('tableHead');
    const tableBody = document.getElementById('tableBody');
    
    tableHead.innerHTML = '';
    tableBody.innerHTML = '';
    
    if (sample.length === 0) return;
    
    const headerRow = document.createElement('tr');
    Object.keys(sample[0]).forEach(col => {
        const th = document.createElement('th');
        th.innerHTML = col;
        
        if (columns[col]) {
            const typeSpan = document.createElement('span');
            typeSpan.className = `column-type ${columns[col].type}`;
            typeSpan.textContent = columns[col].type;
            th.appendChild(typeSpan);
        }
        
        headerRow.appendChild(th);
    });
    tableHead.appendChild(headerRow);
    
    sample.forEach(row => {
        const tr = document.createElement('tr');
        Object.values(row).forEach(val => {
            const td = document.createElement('td');
            td.textContent = val !== null && val !== undefined ? val : '-';
            tr.appendChild(td);
        });
        tableBody.appendChild(tr);
    });
}

function resetAnalysis() {
    document.querySelector('.upload-section').classList.remove('hidden');
    loadingIndicator.classList.add('hidden');
    results.classList.add('hidden');
    fileInput.value = '';
    
    charts.forEach(chart => chart.destroy());
    charts.length = 0;
}

function formatMetricLabel(key) {
    const labels = {
        totalRecords: 'Total Records',
        totalColumns: 'Total Columns',
        mean: 'Mean',
        median: 'Median',
        min: 'Minimum',
        max: 'Maximum',
        stdDev: 'Std. Deviation',
        sum: 'Sum'
    };
    return labels[key] || key;
}

function formatMetricValue(value) {
    if (typeof value === 'number') {
        return value.toLocaleString('ru-RU');
    }
    return value;
}

function formatNumber(value) {
    const num = parseFloat(value);
    if (isNaN(num)) return value;
    
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}

function getColor(index, alpha = 1) {
    const colors = [
        `rgba(102, 126, 234, ${alpha})`,
        `rgba(118, 75, 162, ${alpha})`,
        `rgba(237, 100, 166, ${alpha})`,
        `rgba(255, 159, 64, ${alpha})`,
        `rgba(75, 192, 192, ${alpha})`,
        `rgba(54, 162, 235, ${alpha})`,
        `rgba(153, 102, 255, ${alpha})`,
        `rgba(255, 206, 86, ${alpha})`
    ];
    return colors[index % colors.length];
}