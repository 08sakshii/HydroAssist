// MOCK DATA — for prototype only, not official CGWB values
export const assessmentYear = "2024-25 (mock)";

export const kpis = [
  {
    label: "Total Assessment Units",
    value: "1,530",
    note: "Talukas & sub-units",
  },
  { label: "Safe", value: "1,022", note: "66.8% of total", tone: "safe" },
  {
    label: "Semi-Critical",
    value: "205",
    note: "13.4% of total",
    tone: "semcritical",
  },
  { label: "Critical", value: "88", note: "5.8% of total", tone: "critical" },
  {
    label: "Over-Exploited",
    value: "215",
    note: "14.1% of total",
    tone: "over",
  },
];

export const resourceSummary = [
  { label: "Annual Rainfall", value: "1,247 mm", note: "State average (mock)" },
  { label: "Total Recharge", value: "31.62 BCM", note: "Billion cubic metres" },
  { label: "Natural Discharges", value: "2.94 BCM", note: "Non-committed" },
  {
    label: "Extractable Resource",
    value: "28.68 BCM",
    note: "Recharge − Discharge",
  },
  { label: "Total Extraction", value: "16.21 BCM", note: "All uses" },
  { label: "Stage of Extraction", value: "56.5%", note: "State average" },
];

export const districts = [
  {
    id: "pune",
    name: "Pune",
    category: "Semi-Critical",
    stage: 72.1,
    extraction: 1.42,
    recharge: 2.31,
    units: 14,
  },
  {
    id: "nashik",
    name: "Nashik",
    category: "Critical",
    stage: 88.4,
    extraction: 1.88,
    recharge: 2.41,
    units: 15,
  },
  {
    id: "solapur",
    name: "Solapur",
    category: "Over-Exploited",
    stage: 112.3,
    extraction: 2.11,
    recharge: 2.12,
    units: 11,
  },
  {
    id: "kolhapur",
    name: "Kolhapur",
    category: "Safe",
    stage: 44.2,
    extraction: 0.78,
    recharge: 1.89,
    units: 12,
  },
  {
    id: "aurangabad",
    name: "Chhatrapati Sambhajinagar",
    category: "Over-Exploited",
    stage: 104.7,
    extraction: 1.96,
    recharge: 2.04,
    units: 9,
  },
  {
    id: "nagpur",
    name: "Nagpur",
    category: "Safe",
    stage: 51.3,
    extraction: 0.92,
    recharge: 1.87,
    units: 14,
  },
  {
    id: "amravati",
    name: "Amravati",
    category: "Semi-Critical",
    stage: 74.8,
    extraction: 1.01,
    recharge: 1.55,
    units: 14,
  },
];

export const focusUnits = [
  {
    district: "Solapur",
    unit: "Madha",
    category: "Over-Exploited",
    stage: 128.4,
  },
  {
    district: "Solapur",
    unit: "Karmala",
    category: "Over-Exploited",
    stage: 121.7,
  },
  { district: "Nashik", unit: "Niphad", category: "Critical", stage: 96.2 },
  {
    district: "Aurangabad",
    unit: "Gangapur",
    category: "Over-Exploited",
    stage: 118.9,
  },
  { district: "Pune", unit: "Baramati", category: "Critical", stage: 91.4 },
];

export const categoryColor = {
  Safe: "safe",
  "Semi-Critical": "semcritical",
  Critical: "critical",
  "Over-Exploited": "over",
  Saline: "saline",
};

// Talukas for map drill-down (simplified)
export const talukas = {
  pune: ["Haveli", "Mulshi", "Baramati", "Indapur", "Shirur"],
  nashik: ["Niphad", "Sinnar", "Malegaon", "Yeola", "Dindori"],
  solapur: ["Madha", "Karmala", "Barshi", "Pandharpur", "Malshiras"],
  kolhapur: ["Karvir", "Hatkanangle", "Shirol", "Panhala"],
};
