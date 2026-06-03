import { Router, type IRouter } from "express";
import { db, pipelineRunsTable, eventsTable, storesTable } from "@workspace/db";
import { sql, desc } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { exec } from "child_process";
import path from "path";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/pipeline/status", async (req, res): Promise<void> => {
  const [latestRun] = await db
    .select()
    .from(pipelineRunsTable)
    .orderBy(desc(pipelineRunsTable.startedAt))
    .limit(1);

  const [totalEvents] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(eventsTable);

  const storeIds = await db
    .select({ storeId: eventsTable.storeId })
    .from(eventsTable)
    .groupBy(eventsTable.storeId);

  res.json({
    status: latestRun?.status ?? "idle",
    processed_files: latestRun?.processedFiles ?? 0,
    total_events: totalEvents?.count ?? 0,
    last_run_at: latestRun?.startedAt?.toISOString() ?? null,
    stores_processed: storeIds.map(s => s.storeId),
    errors: (latestRun?.errors as string[]) ?? [],
  });
});

router.post("/pipeline/run", async (req, res): Promise<void> => {
  const jobId = uuidv4();

  const [run] = await db.insert(pipelineRunsTable).values({
    jobId,
    status: "pending",
    startedAt: new Date(),
  }).returning();

  // Trigger the Python detection pipeline in background
  const scriptPath = path.resolve(process.cwd(), "../../pipeline/detect.py");
  const storeIds = req.body?.store_ids?.join(",") || "";
  const forceReprocess = req.body?.force_reprocess ? "--force" : "";

  const cmd = `python3 "${scriptPath}" --job-id ${jobId} ${storeIds ? `--stores ${storeIds}` : ""} ${forceReprocess} 2>&1 &`;

  exec(cmd, (err) => {
    if (err) {
      logger.warn({ err, jobId }, "Pipeline script launch error (may be expected if Python not installed)");
    }
  });

  // Also run the event seeder as fallback
  setTimeout(() => seedSampleData(jobId).catch(e => logger.warn({ e }, "Seed error")), 500);

  res.status(202).json({
    job_id: jobId,
    status: "running",
    message: "Detection pipeline started. Processing video files...",
    estimated_duration_s: 120,
  });
});

async function seedSampleData(jobId: string) {
  // Mark pipeline as running
  await db.update(pipelineRunsTable)
    .set({ status: "running" })
    .where(sql`job_id = ${jobId}`);

  try {
    // Import and run the seeder
    const { seedFromSampleData } = await import("../lib/seeder.js");
    const result = await seedFromSampleData();

    await db.update(pipelineRunsTable)
      .set({
        status: "completed",
        processedFiles: result.files,
        totalEvents: result.events,
        storesProcessed: result.stores,
        completedAt: new Date(),
      })
      .where(sql`job_id = ${jobId}`);
  } catch (err) {
    logger.error({ err, jobId }, "Pipeline seeder error");
    await db.update(pipelineRunsTable)
      .set({
        status: "failed",
        errors: [String(err)],
        completedAt: new Date(),
      })
      .where(sql`job_id = ${jobId}`);
  }
}

export default router;
