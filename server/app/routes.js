import { Router } from "express";
import { z } from "zod";
import {
  getYears,
  getDistricts,
  getDistrictById,
  getStateSummary,
  getTalukas,
  getAreaOfFocus,
  getUnitCounts,
  getUnitTimeline,
} from "./services.js";
import { AppError } from "./errors.js";

const router = Router();

const yearSchema = z
  .string()
  .regex(/^(GWRA-)?\d{4}$/, "Year must be YYYY or GWRA-YYYY");

router.get("/health", (req, res) => {
  res.json({ status: "UP" });
});

router.get("/years", (req, res) => {
  res.json(getYears());
});

router.get("/districts", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getDistricts(parsed.data));
});

router.get("/districts/:id", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getDistrictById(req.params.id, parsed.data));
});

router.get("/state-summary", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getStateSummary(parsed.data));
});

router.get("/talukas", (req, res) => {
  const { district, year } = req.query;
  if (!district) throw new AppError(400, "Missing district parameter");
  const parsed = yearSchema.safeParse(year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getTalukas(district, parsed.data));
});

router.get("/area-of-focus", (req, res) => {
  const parsed = yearSchema.safeParse(req.query.year);
  if (!parsed.success)
    throw new AppError(400, "Missing or invalid year parameter");
  res.json(getAreaOfFocus(parsed.data, req.query.include || ""));
});

router.get("/unit-counts", (req, res) => {
  if (req.query.year) {
    const parsed = yearSchema.safeParse(req.query.year);
    if (!parsed.success) throw new AppError(400, "Invalid year parameter");
    res.json(getUnitCounts(parsed.data));
  } else {
    res.json(getUnitCounts());
  }
});

router.get("/unit-timeline/:unitKey", (req, res) => {
  res.json(getUnitTimeline(req.params.unitKey));
});

export default router;
