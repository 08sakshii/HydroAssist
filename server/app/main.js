import express from "express";
import cors from "cors";
import helmet from "helmet";
import routes from "./routes.js";
import { errorHandler } from "./errors.js";
import { openAppDb } from "./logging.js";
import { getAuthConfig } from "./authConfig.js";
import { authPrefix, savedPrefix, adminPrefix } from "./authRoutes.js";

openAppDb();

const app = express();
const PORT = process.env.PORT || 8000;
const authCfg = getAuthConfig();

const CORS_ORIGINS = (
  process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((s) => s.trim());

if (authCfg.trustProxy) app.set("trust proxy", 1);

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin: CORS_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  }),
);
app.use(express.json({ limit: "8kb" }));

app.use("/api/auth", authPrefix);
app.use("/api/me/saved-districts", savedPrefix);
app.use("/api/admin", adminPrefix);
app.use("/api", routes);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`HydroAssist API running on http://localhost:${PORT}`);
});
