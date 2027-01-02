import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(
  new URL("../data/hydroassist.db", import.meta.url),
  { readOnly: true },
);
for (const n of [
  "Nagpur Urban",
  "Shriwardhan",
  "Nagpur",
  "Nagpur Rural",
  "Shrivardhan",
]) {
  const rows = db
    .prepare(
      `
    SELECT u.unit_key, u.name, u.unit_level, p.name AS district, p.unit_key AS district_key
    FROM assessment_unit u LEFT JOIN assessment_unit p ON p.id = u.parent_id
    WHERE u.name LIKE ? ORDER BY u.unit_level DESC, u.name
  `,
    )
    .all(n + "%");
  console.log(n, "→", JSON.stringify(rows));
}
