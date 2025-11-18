/**
 * Export utilities for downloading data as Excel or PDF
 */

// Export data to CSV (Excel-compatible)
export const exportToCSV = (data, filename) => {
  if (!data || data.length === 0) {
    alert('No data to export');
    return;
  }

  // Get headers from the first object
  const headers = Object.keys(data[0]);
  
  // Create CSV content
  let csvContent = headers.join(',') + '\n';
  
  data.forEach(row => {
    const values = headers.map(header => {
      const value = row[header];
      // Escape commas and quotes in values
      if (value === null || value === undefined) return '';
      const stringValue = String(value);
      if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
        return `"${stringValue.replace(/"/g, '""')}"`;
      }
      return stringValue;
    });
    csvContent += values.join(',') + '\n';
  });

  // Create blob and download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Export data to PDF (simple table format)
export const exportToPDF = (data, filename, title, summary = null) => {
  if (!data || data.length === 0) {
    alert('No data to export');
    return;
  }

  // Create HTML content for PDF
  const headers = Object.keys(data[0]);
  
  // Build summary section if provided
  let summaryHTML = '';
  if (summary) {
    summaryHTML = `
      <div class="summary">
        <h2>Summary</h2>
        <div class="summary-grid">
          <div class="summary-item">
            <span class="label">Total Sales:</span>
            <span class="value">₵${summary.totalSales.toFixed(2)}</span>
          </div>
          <div class="summary-item">
            <span class="label">Total Transactions:</span>
            <span class="value">${summary.totalTransactions}</span>
          </div>
          <div class="summary-item">
            <span class="label">Total Items Sold:</span>
            <span class="value">${summary.totalItems}</span>
          </div>
          <div class="summary-item">
            <span class="label">Cash Sales:</span>
            <span class="value">₵${summary.cashSales.toFixed(2)}</span>
          </div>
          <div class="summary-item">
            <span class="label">Mobile Money Sales:</span>
            <span class="value">₵${summary.momoSales.toFixed(2)}</span>
          </div>
        </div>
      </div>
    `;
  }
  
  let htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${title}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 20px;
        }
        h1 {
          color: #333;
          text-align: center;
          margin-bottom: 10px;
        }
        h2 {
          color: #4F46E5;
          margin-bottom: 15px;
          font-size: 18px;
        }
        .meta {
          text-align: center;
          color: #666;
          margin-bottom: 30px;
          font-size: 14px;
        }
        .summary {
          background-color: #f9fafb;
          border: 2px solid #e5e7eb;
          border-radius: 8px;
          padding: 20px;
          margin-bottom: 30px;
        }
        .summary-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 15px;
        }
        .summary-item {
          display: flex;
          justify-content: space-between;
          padding: 10px;
          background: white;
          border-radius: 4px;
        }
        .summary-item .label {
          font-weight: 600;
          color: #374151;
        }
        .summary-item .value {
          font-weight: bold;
          color: #4F46E5;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 20px;
        }
        th {
          background-color: #4F46E5;
          color: white;
          padding: 12px;
          text-align: left;
          font-weight: bold;
        }
        td {
          padding: 10px 12px;
          border-bottom: 1px solid #ddd;
        }
        tr:nth-child(even) {
          background-color: #f9fafb;
        }
        tr:hover {
          background-color: #f3f4f6;
        }
        .footer {
          margin-top: 30px;
          text-align: center;
          font-size: 12px;
          color: #999;
        }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      <div class="meta">
        Generated on ${new Date().toLocaleString('en-US', { 
          dateStyle: 'full', 
          timeStyle: 'short' 
        })}
      </div>
      ${summaryHTML}
      <table>
        <thead>
          <tr>
            ${headers.map(header => `<th>${header.replace(/_/g, ' ').toUpperCase()}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${data.map(row => `
            <tr>
              ${headers.map(header => `<td>${row[header] || '-'}</td>`).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="footer">
        <p>HappyPharmacy - PharmTrack System</p>
      </div>
    </body>
    </html>
  `;

  // Open print dialog (user can save as PDF)
  const printWindow = window.open('', '', 'height=600,width=800');
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.focus();
  
  // Wait for content to load then print
  setTimeout(() => {
    printWindow.print();
  }, 250);
};

// Format attendance data for export
export const formatAttendanceForExport = (records) => {
  return records.map(record => {
    const loginTime = new Date(record.login_time);
    const logoutTime = record.logout_time ? new Date(record.logout_time) : null;
    
    let hoursWorked = 0;
    if (logoutTime) {
      const diff = logoutTime - loginTime;
      hoursWorked = (diff / (1000 * 60 * 60)).toFixed(2);
    } else {
      const now = new Date();
      const diff = now - loginTime;
      hoursWorked = (diff / (1000 * 60 * 60)).toFixed(2);
    }

    return {
      'Employee Name': record.user_name || 'Unknown',
      'Role': record.user_role || 'N/A',
      'Branch': record.branch_name || 'N/A',
      'Date': new Date(record.date).toLocaleDateString(),
      'Login Time': loginTime.toLocaleTimeString('en-US', { hour12: true }),
      'Logout Time': logoutTime ? logoutTime.toLocaleTimeString('en-US', { hour12: true }) : 'Still Working',
      'Hours Worked': hoursWorked,
      'Status': record.logout_time ? 'Completed' : 'Active'
    };
  });
};

// Format sales data for export
export const formatSalesForExport = (sales) => {
  return sales.map(sale => ({
    'Date': new Date(sale.created_at).toLocaleDateString(),
    'Time': new Date(sale.created_at).toLocaleTimeString('en-US', { hour12: true }),
    'Product': sale.product_name || 'N/A',
    'Quantity': sale.quantity,
    'Unit Price': `₵${parseFloat(sale.unit_price || 0).toFixed(2)}`,
    'Total Price': `₵${parseFloat(sale.total_price || 0).toFixed(2)}`,
    'Payment Type': sale.payment_type,
    'Attendant': sale.attendant_name || 'Unknown',
    'Branch': sale.branch_name || 'N/A'
  }));
};
