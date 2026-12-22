import express, { type ErrorRequestHandler } from "express";
import { createPrismaClient } from "./database/prisma.js";
import { createAuthenticator, AuthenticationUnavailable, type Authenticate } from "./auth/authentication.js";
import { PrismaTaskRepository } from "./tasks/prisma-task.repository.js";
import { createTasksRouter } from "./tasks/tasks.routes.js";
import { createAuthRouter } from "./auth/routes.js";
import type { TaskRepository } from "./tasks/task.types.js";

import { requestObservability, type RequestLogger } from "./observability.js";

export interface AppOptions {
  requestLogger?: RequestLogger;
  taskRepository?: TaskRepository;
  repositoryForUser?: (userId: string) => TaskRepository;
  authenticate?: Authenticate;
  readinessCheck?: () => Promise<void>;
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  let prisma: ReturnType<typeof createPrismaClient> | undefined;
  const authenticate = options.authenticate ?? createAuthenticator(process.env, process.env.AUTH_MODE === "neon" ? (prisma ??= createPrismaClient()) : undefined);
  const repositoryForUser = options.repositoryForUser ?? ((userId: string) =>
    options.taskRepository ?? new PrismaTaskRepository(prisma ??= createPrismaClient(), userId));

  app.disable("x-powered-by");
  if (process.env.VERCEL) app.set("trust proxy", 1);
  app.use(requestObservability(options.requestLogger));
  app.use((_request, response, next) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "100kb" }));
  app.get("/health", (_request, response) => response.status(200).json({
    status: "ok", service: "taskdesk-api", timestamp: new Date().toISOString(),
  }));
  app.get("/ready", async (_request, response) => {
    try {
      if (options.readinessCheck) {
        await options.readinessCheck();
      } else {
        await (prisma ??= createPrismaClient()).$queryRaw`SELECT 1`;
      }
      response.status(200).json({ status: "ready" });
    } catch {
      response.status(503).json({ status: "unavailable" });
    }
  });
  app.get("/api/v1", (_request, response) => response.status(200).json({
    name: "taskDesk API", version: "v1", status: "available",
  }));
  if (process.env.AUTH_MODE === "neon") app.use("/api/v1/auth",createAuthRouter(prisma ??= createPrismaClient()));
  app.use("/api/v1/tasks", async (request, response, next) => {
    const identity = await authenticate(request);
    if (!identity) {
      response.status(401).json({ error: "Entre na sua conta para continuar." });
      return;
    }
    return createTasksRouter(repositoryForUser(identity.id))(request, response, next);
  });

  const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
    if (error instanceof AuthenticationUnavailable) {
      response.status(503).json({ error: "O acesso está temporariamente indisponível." });
      return;
    }
    if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large") {
      response.status(413).json({ error: "O corpo da requisição excede o limite permitido." });
      return;
    }
    if (error instanceof SyntaxError && "body" in error) {
      response.status(400).json({ error: "O corpo da requisição contém JSON inválido." });
      return;
    }
    console.error("Unhandled API error");
    response.status(500).json({ error: "Não foi possível concluir a operação." });
  };
  app.use(errorHandler);
  return app;
}
