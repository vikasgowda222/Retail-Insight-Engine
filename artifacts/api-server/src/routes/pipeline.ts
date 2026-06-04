import { Router, type IRouter, type Request, type Response } from "express";
import { db, pipelineRunsTable, eventsTable, sessionsTable } from "@workspace/db";
import { sql, desc, eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { exec } from "child_process";
import { readdirSync, statSync, existsSync, createReadStream, mkdirSync, renameSync } from "fs";
import { join, resolve, extname, basename } from "path";
import multer from "multer";
import { logger } from "../lib/logger";
import {
  generateSessionsFromEvents,
  correlatePOSWithSessions,
} from "../lib/seeder";

const router: IRouter = Router();

// ─── Paths ───────────────────────────────────────────────────────────────────
const WORKSPACE_ROOT = resolve(process.cwd(), "../..");
const ASSETS_DIR = join(WORKSPACE_ROOT, "attached_assets");
const DETECT_SCRIPT = join(WORKSPACE_ROOT, "pipeline", "detect.py");

// ─── In-memory progress store (ephemeral) ────────────────────────────────────
interface JobProgress {
  stage: string;
  stages_completed: string[];
  frames_processed: number;
  events_generated: number;
  visitors_detected: number;
  confidence: number;
  logs: string[];
  files: string[];
  current_file: string;
}

export const activeJobs = new Map<string, JobProgress>();

const PIPELINE_STAGES = [
  "VIDEO_DECODE", "DETECTION", "TRACKING", "IDENTITY_RESOLUTION",
  "ZONE_MAPPING", "EVENT_GENERATION", "ANALYTICS", "INSIGHTS",
];

// ─── Multer upload config ─────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!existsSync(ASSETS_DIR)) mkdirSync(ASSETS_DIR, { recursive: true });
    cb(null, ASSETS_DIR);
  },
  filename: (_req, file, cb) => {
    const ts = Date.now();
    const name = basename(file.originalname, extname(file.originalname))
      .replace(/[^a-zA-Z0-9_-]/g, "_");
    cb(null, `${name}_${ts}${extname(file.originalname)}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 500 * 1024 * 1024 } }); // 500MB

// ─── Camera type detection ────────────────────────────────────────────────────
function detectCameraType(filename: string): "entry" | "zone" | "billing" | "unknown" {
  const f = filename.toLowerCase();
  if (f.includes("billing") || /cam[_-]5/.test(f)) return "billing";
  if (f.includes("entry") || /cam[_-]3/.test(f)) return "entry";
  if (f.includes("zone") || /cam[_-]1/.test(f) || /cam[_-]2/.test(f)) return "zone";
  return "unknown";
}

function cameraLabel(filename: string): string {
  const type = detectCameraType(filename);
  const labels: Record<string, string> = { entry: "Entry Camera", zone: "Zone Camera", billing: "Billing Camera", unknown: "Unknown" };
  return labels[type];
}

// ─── GET /api/pipeline/videos ─────────────────────────────────────────────────
router.get("/pipeline/videos", (_req: Request, res: Response): void => {
  try {
    const files = existsSync(ASSETS_DIR)
      ? readdirSync(ASSETS_DIR).filter(f => /\.(mp4|mov|avi|mkv)$/i.test(f))
      : [];

    const videos = files.map(f => {
      const stat = statSync(join(ASSETS_DIR, f));
      return {
        filename: f,
        size_bytes: stat.size,
        size_mb: Math.round(stat.size / (1024 * 1024)),
        camera_type: detectCameraType(f),
        camera_label: cameraLabel(f),
        last_modified: stat.mtime.toISOString(),
      };
    }).sort((a, b) => {
      const order = { entry: 0, zone: 1, billing: 2, unknown: 3 };
      return order[a.camera_type] - order[b.camera_type];
    });

    res.json({ videos, total: videos.length });
  } catch (err) {
    logger.error({ err }, "Error listing videos");
    res.json({ videos: [], total: 0 });
  }
});

// ─── GET /api/pipeline/videos/:filename ──────────────────────────────────────
router.get("/pipeline/videos/:filename", (req: Request, res: Response): void => {
  const filename = decodeURIComponent(req.params.filename as string);
  const filepath = join(ASSETS_DIR, basename(filename));

  if (!existsSync(filepath) || filepath.indexOf(ASSETS_DIR) !== 0) {
    res.status(404).json({ error: "Video not found" });
    return;
  }

  const stat = statSync(filepath);
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Accept-Ranges": "bytes",
      "Content-Length": chunkSize,
      "Content-Type": "video/mp4",
      "Cache-Control": "no-cache",
    });
    createReadStream(filepath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      "Content-Length": stat.size,
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
    });
    createReadStream(filepath).pipe(res);
  }
});

// ─── POST /api/pipeline/upload ────────────────────────────────────────────────
router.post("/pipeline/upload", upload.single("video"), (req: Request, res: Response): void => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: "No video file provided" });
    return;
  }
  logger.info({ filename: file.filename, size: file.size }, "Video uploaded");
  res.status(201).json({
    filename: file.filename,
    original_name: file.originalname,
    size_mb: Math.round(file.size / (1024 * 1024)),
    camera_type: detectCameraType(file.originalname),
    camera_label: cameraLabel(file.originalname),
  });
});

// ─── POST /api/pipeline/trigger ───────────────────────────────────────────────
router.post("/pipeline/trigger", async (req: Request, res: Response): Promise<void> => {
  const { store_id = "store_1076", files, force } = req.body as {
    store_id?: string;
    files?: string[];
    force?: boolean;
  };

  const jobId = uuidv4();

  activeJobs.set(jobId, {
    stage: "VIDEO_DECODE",
    stages_completed: [],
    frames_processed: 0,
    events_generated: 0,
    visitors_detected: 0,
    confidence: 0,
    logs: [`[${new Date().toLocaleTimeString()}] Pipeline job ${jobId.slice(0, 8)} started`],
    files: files || [],
    current_file: "",
  });

  await db.insert(pipelineRunsTable).values({
    jobId,
    status: "running",
    startedAt: new Date(),
  });

  const forceFlag = force ? "--force" : "";
  const filesFlag = files?.length ? `--files "${files.join(",")}"` : "";
  const storeFlag = `--store-id ${store_id}`;
  const cmd = [
    "python3", JSON.stringify(DETECT_SCRIPT),
    "--job-id", jobId,
    "--api-base", "http://localhost:3000/api",
    storeFlag, filesFlag, forceFlag,
  ].filter(Boolean).join(" ");

  logger.info({ jobId, cmd }, "Spawning detection pipeline");

exec(cmd, { cwd: WORKSPACE_ROOT }, async (err, stdout, stderr) => {
  if (err) {
    logger.warn({ err, jobId }, "Pipeline process error");

    db.update(pipelineRunsTable)
      .set({
        status: "failed",
        completedAt: new Date(),
      })
      .where(sql`job_id = ${jobId}`)
      .catch(() => {});
  } else {
    logger.info(
      { jobId, stdout: stdout.slice(-500) },
      "Pipeline process complete"
    );

try {
  console.log("STEP 1");

  await generateSessionsFromEvents();

  console.log("STEP 2");

  await correlatePOSWithSessions();

  console.log("STEP 3");

  logger.info(
    { jobId },
    "Session generation and POS correlation complete"
  );
} catch (e) {
  console.error("SESSION ERROR:", e);

  logger.error(
    { e, jobId },
    "Post-pipeline session generation failed"
  );
}
  }
});

  res.status(202).json({
    job_id: jobId,
    status: "running",
    message: "Detection pipeline started",
    estimated_duration_s: 60,
  });
});

// ─── POST /api/pipeline/progress (internal — called by detect.py) ─────────────
router.post("/pipeline/progress", async (req: Request, res: Response): Promise<void> => {
  const {
    job_id, stage, frames_processed, events_generated,
    visitors_detected, confidence, log, current_file, status,
  } = req.body as {
    job_id: string; stage?: string; frames_processed?: number;
    events_generated?: number; visitors_detected?: number;
    confidence?: number; log?: string; current_file?: string; status?: string;
  };

  console.log("PROGRESS RECEIVED:", {
    job_id,
    stage,
    status,
    frames_processed,
    events_generated,
  });

  console.log("ACTIVE JOB EXISTS:", activeJobs.has(job_id));
  const existing = activeJobs.get(job_id);
  if (!existing) {
    res.json({ ok: true, warning: "job not found in memory" });
    return;
  }

  const stageIdx = stage ? PIPELINE_STAGES.indexOf(stage) : -1;
  const stagesCompleted = stageIdx > 0 ? PIPELINE_STAGES.slice(0, stageIdx) : existing.stages_completed;

  const updated: JobProgress = {
    ...existing,
    stage: stage || existing.stage,
    stages_completed: stagesCompleted,
    frames_processed: frames_processed ?? existing.frames_processed,
    events_generated: events_generated ?? existing.events_generated,
    visitors_detected: visitors_detected ?? existing.visitors_detected,
    confidence: confidence ?? existing.confidence,
    current_file: current_file || existing.current_file,
    logs: log
      ? [...existing.logs, `[${new Date().toLocaleTimeString()}] ${log}`].slice(-200)
      : existing.logs,
  };
  activeJobs.set(job_id, updated);

  if (status === "completed") {
    await db.update(pipelineRunsTable).set({
      status: "completed",
      processedFiles: updated.files.length || 1,
      totalEvents: updated.events_generated,
      completedAt: new Date(),
    }).where(sql`job_id = ${job_id}`);
  }

  res.json({ ok: true });
});

// ─── GET /api/pipeline/jobs/:jobId ────────────────────────────────────────────
router.get("/pipeline/jobs/:jobId", async (req: Request, res: Response): Promise<void> => {
  const jobId = req.params.jobId as string;
  const progress = activeJobs.get(jobId);
  const [run] = await db
    .select()
    .from(pipelineRunsTable)
    .where(sql`job_id = ${jobId}`)
    .limit(1);

  res.json({
    job_id: jobId,
    status: run?.status || "unknown",
    processed_files: run?.processedFiles ?? 0,
    total_events: run?.totalEvents ?? 0,
    last_run_at: run?.startedAt?.toISOString() ?? null,
    ...(progress || {}),
  });
});

// ─── GET /api/pipeline/status ─────────────────────────────────────────────────
router.get("/pipeline/status", async (_req: Request, res: Response): Promise<void> => {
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

  const [totalSessions] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(sessionsTable);

  res.json({
    status: latestRun?.status ?? "idle",
    processed_files: latestRun?.processedFiles ?? 0,
    total_events: totalEvents?.count ?? 0,
    total_sessions: totalSessions?.count ?? 0,
    last_run_at: latestRun?.startedAt?.toISOString() ?? null,
    last_completed_at: latestRun?.completedAt?.toISOString() ?? null,
    stores_processed: storeIds.map(s => s.storeId),
    errors: (latestRun?.errors as string[]) ?? [],
    active_jobs: Array.from(activeJobs.keys()),
  });
});

// ─── POST /api/pipeline/run (legacy alias) ────────────────────────────────────
router.post("/pipeline/run", async (req: Request, res: Response): Promise<void> => {
  req.body.store_id = req.body.store_ids?.[0] || "store_1076";
  const jobId = uuidv4();
  activeJobs.set(jobId, {
    stage: "VIDEO_DECODE", stages_completed: [], frames_processed: 0,
    events_generated: 0, visitors_detected: 0, confidence: 0,
    logs: [`[${new Date().toLocaleTimeString()}] Legacy pipeline run started`],
    files: [], current_file: "",
  });
  await db.insert(pipelineRunsTable).values({ jobId, status: "running", startedAt: new Date() });

  const scriptPath = DETECT_SCRIPT;
  const cmd = `python3 "${scriptPath}" --job-id ${jobId} --api-base http://localhost:3000/api 2>&1`;
  exec(cmd, { cwd: WORKSPACE_ROOT }, (err, stdout) => {
    if (err) logger.warn({ err, jobId }, "Legacy pipeline error");
    else logger.info({ jobId, out: stdout.slice(-300) }, "Legacy pipeline done");
  });

  res.status(202).json({ job_id: jobId, status: "running", message: "Pipeline started" });
});

export default router;
