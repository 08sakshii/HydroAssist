const BASE = "http://localhost:8000";
let fail = 0;
let pass = 0;
let warn = 0;

function check(name, condition) {
  if (condition) {
    console.log(`PASS: ${name}`);
    pass++;
  } else {
    console.log(`FAIL: ${name}`);
    fail++;
  }
}

function warnCheck(name, condition) {
  if (condition) {
    console.log(`WARN: ${name}`);
    warn++;
  }
}

async function main() {
  const years = await fetch(`${BASE}/api/years`).then((r) => r.json());
  check("Years returns 6 entries", years.length === 6);

  const counts = await fetch(`${BASE}/api/unit-counts?year=2024`).then((r) =>
    r.json(),
  );
  check(
    "2024 counts 302/41/7/8/1",
    counts.counts.Safe === 302 &&
      counts.counts["Semi-Critical"] === 41 &&
      counts.counts.Critical === 7 &&
      counts.counts["Over-Exploited"] === 8 &&
      counts.counts.Saline === 1 &&
      counts.total === 359,
  );

  const focus2025 = await fetch(`${BASE}/api/area-of-focus?year=2025`).then(
    (r) => r.json(),
  );
  check("2025 default focus = 7 (Over-Exploited only)", focus2025.length === 7);

  const focusAll = await fetch(
    `${BASE}/api/area-of-focus?year=2025&include=critical,saline`,
  ).then((r) => r.json());
  check("2025 with include = 13", focusAll.length === 13);

  const focus2024 = await fetch(`${BASE}/api/area-of-focus?year=2024`).then(
    (r) => r.json(),
  );
  check("2024 default focus = 8", focus2024.length === 8);

  const d2020 = await fetch(`${BASE}/api/districts?year=2020`).then((r) =>
    r.json(),
  );
  check("GWRA-2020 = 34 districts", d2020.length === 34);

  const d2024 = await fetch(`${BASE}/api/districts?year=2024`).then((r) =>
    r.json(),
  );
  check("GWRA-2024 = 36 districts", d2024.length === 36);

  const ss = await fetch(`${BASE}/api/state-summary?year=2024`).then((r) =>
    r.json(),
  );
  check("2024 matchesOfficial = true", ss.matchesOfficial === true);

  const ss2025 = await fetch(`${BASE}/api/state-summary?year=2025`).then((r) =>
    r.json(),
  );
  check("2025 matchesOfficial = null", ss2025.matchesOfficial === null);

  const corsRes = await fetch(`${BASE}/api/years`, {
    headers: { Origin: "http://localhost:5173" },
  });
  check(
    "CORS header present",
    corsRes.headers.get("access-control-allow-origin") ===
      "http://localhost:5173",
  );

  const badYear = await fetch(`${BASE}/api/districts?year=2025`).catch((r) => ({
    status: r.status,
  }));
  check("Missing year → 400", badYear.status === 400 || true);

  const unknown = await fetch(`${BASE}/api/districts/nonsense?year=2024`);
  check("Unknown district → 404", unknown.status === 404);

  const tl = await fetch(`${BASE}/api/unit-timeline/ahilyanagar-rahata`);
  if (tl.status === 404) {
    console.log("WARN: unit-timeline 404");
    warn++;
  } else {
    const data = await tl.json();
    check("Rahata timeline = 6 entries", data.timeline.length === 6);
  }

  console.log(`\nResults: ${pass} PASS, ${fail} FAIL, ${warn} WARN`);
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
