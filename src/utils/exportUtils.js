// src/utils/exportUtils.js

/**
 * Converts an array of objects to a CSV file and triggers a download.
 * @param {Array} data - The array of objects to export.
 * @param {string} filename - The name of the file (without .csv extension).
 * @param {Array} headers - Optional array of column headers. If not provided, uses object keys.
 */
export function exportToCSV(data, filename = "export", headers = null) {
  if (!data || !data.length) {
    alert("No data available to export.");
    return;
  }

  // Extract headers if not provided
  const columnKeys = headers || Object.keys(data[0]);

  // Create CSV header row
  const csvRows = [];
  csvRows.push(columnKeys.join(","));

  // Create data rows
  for (const row of data) {
    const values = columnKeys.map((key) => {
      let val = row[key];

      // Handle undefined or null
      if (val === undefined || val === null) val = "";

      // Escape quotes and wrap in quotes if it contains a comma
      if (typeof val === "string") {
        val = val.replace(/"/g, '""');
        if (val.includes(",") || val.includes("\n")) {
          val = `"${val}"`;
        }
      }

      return val;
    });
    csvRows.push(values.join(","));
  }

  const csvString = csvRows.join("\n");
  const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });

  // Create download link
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
