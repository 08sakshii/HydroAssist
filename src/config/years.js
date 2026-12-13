export const YEARS = [
  {
    key: "2017",
    label: "GWRA-2017",
    hasDistrict: false,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2020",
    label: "GWRA-2020",
    hasDistrict: true,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2022",
    label: "GWRA-2022",
    hasDistrict: true,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2023",
    label: "GWRA-2023",
    hasDistrict: true,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2024",
    label: "GWRA-2024",
    hasDistrict: true,
    hasTaluka: true,
    verified: true,
  },
  {
    key: "2025",
    label: "GWRA-2025",
    hasDistrict: true,
    hasTaluka: true,
    verified: false,
  },
];

export const LATEST_YEAR = "2025";

export function getYearConfig(yearKey) {
  return YEARS.find((y) => y.key === yearKey) || YEARS[YEARS.length - 1];
}

export function getYearLabel(yearKey) {
  const config = getYearConfig(yearKey);
  return config.label;
}
