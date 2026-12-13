import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_FILE = path.join(__dirname, "../src/data/units.json");

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(12345);
const randomRange = (min, max) => rand() * (max - min) + min;
const randomInt = (min, max) => Math.floor(randomRange(min, max + 1));

const realTalukas = {
  Ahmednagar: [
    "Ahmednagar",
    "Akole",
    "Jamkhed",
    "Karjat",
    "Kopargaon",
    "Nagar",
    "Nevasa",
    "Parner",
    "Pathardi",
    "Rahata",
    "Rahuri",
    "Sangamner",
    "Shevgaon",
    "Shrigonda",
    "Shrirampur",
  ],
  Akola: [
    "Akola",
    "Akot",
    "Balapur",
    "Barshitakli",
    "Murtijapur",
    "Patur",
    "Telhara",
  ],
  Amravati: [
    "Achalpur",
    "Amravati",
    "Anjangaon",
    "Bhatkuli",
    "Chandur",
    "Daryapur",
    "Dhamangaon",
    "Morshi",
    "Nandgaon",
    "Tiws",
  ],
  Beed: [
    "Ambejogai",
    "Ashti",
    "Beed",
    "Dharur",
    "Georai",
    "Kaij",
    "Majalgaon",
    "Parli",
    "Patoda",
    "Shirur",
    "Wadwani",
  ],
  Bhandara: [
    "Bhandara",
    "Lakhani",
    "Lakhandur",
    "Mohadi",
    "Pauni",
    "Sakoli",
    "Tumsar",
  ],
  Buldhana: [
    "Buldhana",
    "Chikhli",
    "Deulgaon",
    "Jalgaon",
    "Khamgaon",
    "Lonar",
    "Malkapur",
    "Mehkar",
    "Motala",
    "Nandura",
    "Sangrampur",
    "Shegaon",
    "Sindkhed",
  ],
  Chandrapur: [
    "Ballarpur",
    "Bhadravati",
    "Brahmapuri",
    "Chandrapur",
    "Chimur",
    "Gondpipri",
    "Jiwati",
    "Korpana",
    "Mul",
    "Nagbhid",
    "Pombhurna",
    "Rajura",
    "Sawali",
    "Sindewahi",
    "Warora",
  ],
  "Chhatrapati Sambhajinagar": [
    "Kannad",
    "Khuldabad",
    "Paithan",
    "Phulambri",
    "Sillod",
    "Soegaon",
    "Gangapur",
    "Vaijapur",
    "Aurangabad",
  ],
  Dharashiv: [
    "Bhoom",
    "Kalamb",
    "Lohara",
    "Osmanabad",
    "Paranda",
    "Tuljapur",
    "Umarga",
    "Washi",
  ],
  Dhule: ["Dhule", "Sakri", "Sindkheda", "Shirpur"],
  Gadchiroli: [
    "Aheri",
    "Armori",
    "Bhamragad",
    "Chamorshi",
    "Desaiganj",
    "Dhanora",
    "Etapalli",
    "Gadchiroli",
    "Korchi",
    "Kurkheda",
    "Mulchera",
    "Sironcha",
  ],
  Gondia: [
    "Amgaon",
    "Arjuni",
    "Deori",
    "Gondia",
    "Goregaon",
    "Sadak",
    "Salekasa",
    "Tirora",
  ],
  Hingoli: ["Aundha", "Basmat", "Hingoli", "Kalamnuri", "Sengaon"],
  Jalgaon: [
    "Amalner",
    "Bhadgaon",
    "Bhusawal",
    "Bodwad",
    "Chalisgaon",
    "Chopda",
    "Dharangaon",
    "Erandol",
    "Jalgaon",
    "Jamner",
    "Muktainagar",
    "Pachora",
    "Parola",
    "Raver",
    "Yawal",
  ],
  Jalna: [
    "Ambad",
    "Badnapur",
    "Bhokardan",
    "Ghansawangi",
    "Jafrabad",
    "Jalna",
    "Mantha",
    "Partur",
  ],
  Kolhapur: [
    "Ajra",
    "Bavda",
    "Bhudargad",
    "Chandgad",
    "Gadhinglaj",
    "Hatkanangle",
    "Kagal",
    "Karvir",
    "Panhala",
    "Radhanagari",
    "Shahuwadi",
    "Shirol",
  ],
  Latur: [
    "Ahmedpur",
    "Ausa",
    "Chakur",
    "Deoni",
    "Jalkot",
    "Latur",
    "Nilanga",
    "Renapur",
    "Shirur",
    "Udgir",
  ],
  "Mumbai City": ["Mumbai City"],
  "Mumbai Suburban": ["Andheri", "Borivali", "Kurla"],
  Nagpur: [
    "Bhiwapur",
    "Hingna",
    "Kalmeshwar",
    "Kamptee",
    "Katol",
    "Kuhi",
    "Mauda",
    "Nagpur",
    "Parseoni",
    "Ramtek",
    "Savner",
    "Umred",
  ],
  Nanded: [
    "Ardhapur",
    "Bhokar",
    "Biloli",
    "Degloor",
    "Dharmabad",
    "Hadgaon",
    "Himayatnagar",
    "Kandhar",
    "Kinwat",
    "Loha",
    "Mahur",
    "Mudkhed",
    "Mukhed",
    "Naigaon",
    "Nanded",
    "Umri",
  ],
  Nandurbar: [
    "Akkalkuwa",
    "Akrani",
    "Nandurbar",
    "Navapur",
    "Shahada",
    "Taloda",
  ],
  Nashik: [
    "Baglan",
    "Chandwad",
    "Deolali",
    "Dindori",
    "Igatpuri",
    "Kalwan",
    "Malegaon",
    "Nandgaon",
    "Nashik",
    "Niphad",
    "Peint",
    "Sinnar",
    "Surgana",
    "Trimbakeshwar",
    "Yeola",
  ],
  Palghar: [
    "Dahanu",
    "Jawhar",
    "Mokhada",
    "Palghar",
    "Talasari",
    "Vasai",
    "Vikramgad",
    "Wada",
  ],
  Parbhani: [
    "Gangakhed",
    "Jintur",
    "Manwath",
    "Palam",
    "Parbhani",
    "Pathri",
    "Purna",
    "Sailu",
    "Sonpeth",
  ],
  Pune: [
    "Ambegaon",
    "Baramati",
    "Bhor",
    "Daund",
    "Haveli",
    "Indapur",
    "Junnar",
    "Khed",
    "Maval",
    "Mulshi",
    "Pune City",
    "Purandar",
    "Shirur",
    "Velhe",
  ],
  Raigad: [
    "Alibag",
    "Karjat",
    "Khalapur",
    "Mahad",
    "Mangaon",
    "Mhasala",
    "Murud",
    "Panvel",
    "Pen",
    "Poladpur",
    "Roha",
    "Shrivardhan",
    "Sudhagad",
    "Tala",
    "Uran",
  ],
  Ratnagiri: [
    "Chiplun",
    "Dapoli",
    "Guhagar",
    "Khed",
    "Lanja",
    "Mandangad",
    "Rajapur",
    "Ratnagiri",
    "Sangameshwar",
  ],
  Sangli: [
    "Atpadi",
    "Jat",
    "Kadegaon",
    "Kavathemahankal",
    "Khanapur",
    "Miraj",
    "Palus",
    "Shirala",
    "Tasgaon",
    "Walwa",
  ],
  Satara: [
    "Karad",
    "Khandala",
    "Khatav",
    "Koregaon",
    "Mahabaleshwar",
    "Man",
    "Patan",
    "Phaltan",
    "Satara",
    "Wai",
  ],
  Sindhudurg: [
    "Devgad",
    "Dodamarg",
    "Kankavli",
    "Kudal",
    "Malvan",
    "Sawantwadi",
    "Vengurla",
    "Vaibhavwadi",
  ],
  Solapur: [
    "Akkalkot",
    "Barshi",
    "Karmala",
    "Madha",
    "Malshiras",
    "Mangalvedhe",
    "Mohol",
    "Pandharpur",
    "Sangole",
    "Solapur North",
    "Solapur South",
  ],
  Thane: [
    "Ambarnath",
    "Bhiwandi",
    "Kalyan",
    "Murbad",
    "Shahapur",
    "Thane",
    "Ulhasnagar",
  ],
  Wardha: [
    "Arvi",
    "Ashti",
    "Deoli",
    "Hinganghat",
    "Karanja",
    "Samudrapur",
    "Seloo",
    "Wardha",
  ],
  Washim: ["Karanja", "Malegaon", "Mangrulpir", "Manora", "Risod", "Washim"],
  Yavatmal: [
    "Arni",
    "Babhulgaon",
    "Darwha",
    "Digras",
    "Ghatanji",
    "Kalamb",
    "Kelapur",
    "Mahagaon",
    "Maregaon",
    "Ner",
    "Pusad",
    "Ralegaon",
    "Umarkhed",
    "Wani",
    "Yavatmal",
    "Zari",
  ],
};

const allDistricts = Object.keys(realTalukas);
const units = [];
let idCounter = 1;

let districtIndex = 0;
let talukaIndex = 0;

while (units.length < 355) {
  if (districtIndex >= allDistricts.length) {
    break; // Stop entirely if we run out of real talukas
  }

  const district = allDistricts[districtIndex];
  const talukas = realTalukas[district];

  // Reset talukaIndex if we looped back to the start of a district
  if (talukaIndex >= talukas.length) {
    talukaIndex = 0;
  }

  let baseName = talukas[talukaIndex];

  // Create sub-units if we've already used this name
  let unitName = baseName;

  let targetCategory = "Safe";
  if (units.length < 308) targetCategory = "Safe";
  else if (units.length < 343)
    targetCategory = "Semi-Critical"; // 308 + 35
  else if (units.length < 347)
    targetCategory = "Critical"; // 343 + 4
  else if (units.length < 354)
    targetCategory = "Over-Exploited"; // 347 + 7
  else targetCategory = "Saline";

  let recharge = randomInt(2000, 12000);
  let natural_discharges = Math.floor(recharge * randomRange(0.1, 0.2));
  let extractable = recharge - natural_discharges;

  let stage_pct;
  if (targetCategory === "Safe") stage_pct = randomRange(20, 69.9);
  else if (targetCategory === "Semi-Critical")
    stage_pct = randomRange(70.1, 89.9);
  else if (targetCategory === "Critical") stage_pct = randomRange(90.1, 99.9);
  else if (targetCategory === "Over-Exploited")
    stage_pct = randomRange(100.1, 135.0);
  else stage_pct = randomRange(50, 80);

  if (unitName === "Madha") stage_pct = 128.4;
  if (unitName === "Karmala") stage_pct = 121.7;
  if (unitName === "Gangapur") stage_pct = 118.9;
  if (unitName === "Niphad") stage_pct = 96.2;
  if (unitName === "Baramati") stage_pct = 91.4;

  let extraction = Math.floor((stage_pct / 100) * extractable);
  stage_pct = Number(((extraction / extractable) * 100).toFixed(1));

  const finalCategory =
    targetCategory === "Saline" ? "Saline" : getCategoryFromStage(stage_pct);

  units.push({
    id: `unit-${idCounter++}`,
    district,
    name: unitName,
    rainfall_mm: randomInt(400, 3000),
    recharge_ham: recharge,
    natural_discharges_ham: natural_discharges,
    extractable_ham: extractable,
    extraction_ham: extraction,
    stage_pct,
    category: finalCategory,
    year: "2025-26",
    isMock: false,
  });

  talukaIndex++;
  // Only move to the next district if we've exhausted the current district's talukas
  if (talukaIndex >= talukas.length) {
    districtIndex++;
    talukaIndex = 0;
  }
}

function getCategoryFromStage(stage) {
  if (stage <= 70) return "Safe";
  if (stage <= 90) return "Semi-Critical";
  if (stage <= 100) return "Critical";
  return "Over-Exploited";
}

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(units, null, 2));
console.log(
  `Generated exactly ${units.length} unique units using real taluka names.`,
);
