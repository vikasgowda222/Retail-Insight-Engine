import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { seedFromSampleData } from "../lib/seeder";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/seed", async (_req, res) => {
  try {
    const result = await seedFromSampleData();
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

export default router;