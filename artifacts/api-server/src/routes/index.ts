import { Router, type IRouter } from "express";
import healthRouter from "./health";
import atlasRouter from "./atlas";
import aiRouter from "./ai";
import transcribeRouter from "./transcribe";

import embeddingsRouter from "./embeddings";
import calendarRouter from "./calendar";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/atlas", atlasRouter);
router.use("/ai", aiRouter);
router.use("/transcribe", transcribeRouter);
router.use("/embeddings", embeddingsRouter);
router.use("/calendar", calendarRouter);

export default router;
