// src/utils/csvParser.js

export function parseCSV(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const text = e.target.result;

      // Split into lines and filter out empty ones
      const lines = text
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length < 2) {
        return reject(new Error("File is empty or missing headers."));
      }

      // Extract headers (assume comma separated, strip quotes)
      const headers = lines[0]
        .split(",")
        .map((h) => h.trim().replace(/^"|"$/g, ""));

      // Parse rows
      const data = [];
      for (let i = 1; i < lines.length; i++) {
        // Simple split by comma (this won't handle commas inside quotes perfectly,
        // but is sufficient for a prototype)
        const values = lines[i]
          .split(",")
          .map((v) => v.trim().replace(/^"|"$/g, ""));

        // Skip rows that don't match header length
        if (values.length !== headers.length) continue;

        const row = {};
        headers.forEach((header, index) => {
          // Try to parse numbers, otherwise keep as string
          const val = values[index];
          row[header] = isNaN(val) || val === "" ? val : Number(val);
        });
        data.push(row);
      }

      resolve(data);
    };

    reader.onerror = () => {
      reject(new Error("Failed to read the file."));
    };

    reader.readAsText(file);
  });
}
