import express from "express";
import cors from "cors";
import routes from "./routes.js";
import { errorHandler } from "./errors.js";

const app = express();
const PORT = process.env.PORT || 8000;

const CORS_ORIGINS = (
  process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((s) => s.trim());

app.use(cors({ origin: CORS_ORIGINS, methods: ["GET", "OPTIONS"] }));
app.use(express.json());

app.use("/api", routes);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`HydroAssist API running on http://localhost:${PORT}`);
});
