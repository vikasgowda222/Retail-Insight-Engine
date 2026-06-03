import { Router, type IRouter } from "express";
import healthRouter from "./health";
import eventsRouter from "./events";
import storesRouter from "./stores";
import metricsRouter from "./metrics";
import funnelRouter from "./funnel";
import zonesRouter from "./zones";
import visitorsRouter from "./visitors";
import queueRouter from "./queue";
import anomaliesRouter from "./anomalies";
import insightsRouter from "./insights";
import heatmapRouter from "./heatmap";
import camerasRouter from "./cameras";
import timelineRouter from "./timeline";
import overviewRouter from "./overview";
import pipelineRouter from "./pipeline";

const router: IRouter = Router();

router.use(healthRouter);
router.use(eventsRouter);
router.use(storesRouter);
router.use(metricsRouter);
router.use(funnelRouter);
router.use(zonesRouter);
router.use(visitorsRouter);
router.use(queueRouter);
router.use(anomaliesRouter);
router.use(insightsRouter);
router.use(heatmapRouter);
router.use(camerasRouter);
router.use(timelineRouter);
router.use(overviewRouter);
router.use(pipelineRouter);

export default router;
