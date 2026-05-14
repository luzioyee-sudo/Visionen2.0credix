import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import transactionsRouter from "./transactions";
import profileRouter from "./profile";
import reportsRouter from "./reports";
import anthropicRouter from "./anthropic/index";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(transactionsRouter);
router.use(profileRouter);
router.use(reportsRouter);
router.use(anthropicRouter);

export default router;
