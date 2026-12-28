import { z } from "zod";
import { Router, type Request, type Response } from "express";
import type { TaskRepository } from "./task.types.js";

import {
  createTaskSchema,
  taskFilterSchema,
  updateTaskSchema,
} from "./task.schemas.js";

function getTaskId(request: Request): string {
  const id = request.params.id;
  return Array.isArray(id) ? (id[0] ?? "") : id;
}

function getFilterQuery(request: Request): Record<string, unknown> {
  const query: Record<string, unknown> = { ...request.query };
  // Vercel rewrites to the /api/index function append an internal `path` parameter.
  if (process.env.VERCEL) delete query.path;
  return query;
}

export function createTasksRouter(repository: TaskRepository): Router {
  const router = Router();

  router.get("/", async (request: Request, response: Response) => {
    const filters = taskFilterSchema.safeParse(getFilterQuery(request));
    if (!filters.success) {
      response.status(400).json({
        error: "Filtros inválidos.",
        details: z.flattenError(filters.error),
      });
      return;
    }

    if (filters.data.page !== undefined || filters.data.limit !== undefined) {
      const page = filters.data.page ?? 1;
      const limit = filters.data.limit ?? 50;
      const [data, total] = await Promise.all([
        repository.list({ ...filters.data, page, limit }),
        repository.count(filters.data),
      ]);
      response.status(200).json({ data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
      return;
    }
    // Keep the legacy response shape, but never execute an unbounded list query.
    response.status(200).json({ data: await repository.list({ ...filters.data, page: 1, limit: 50 }) });
  });

  router.get("/summary", async (_request: Request, response: Response) => {
    response.status(200).json({ data: await repository.summary() });
  });

  router.post("/", async (request: Request, response: Response) => {
    const input = createTaskSchema.safeParse(request.body);
    if (!input.success) {
      response.status(400).json({
        error: "Dados da tarefa inválidos.",
        details: z.flattenError(input.error),
      });
      return;
    }

    const task = await repository.create(input.data);
    response.status(201).json({ data: task });
  });

  router.get("/:id/activities", async (request: Request, response: Response) => {
    const id = getTaskId(request);
    if (!(await repository.findById(id))) {
      response.status(404).json({ error: "Tarefa não encontrada." });
      return;
    }
    response.status(200).json({ data: await repository.listActivities(id) });
  });

  router.get("/:id", async (request: Request, response: Response) => {
    const task = await repository.findById(getTaskId(request));
    if (!task) {
      response.status(404).json({ error: "Tarefa não encontrada." });
      return;
    }

    response.status(200).json({ data: task });
  });

  router.patch("/:id", async (request: Request, response: Response) => {
    const input = updateTaskSchema.safeParse(request.body);
    if (!input.success) {
      response.status(400).json({
        error: "Dados da tarefa inválidos.",
        details: z.flattenError(input.error),
      });
      return;
    }

    const taskId = getTaskId(request);
    const task = await repository.update(taskId, input.data);
    if (!task) {
      response.status(404).json({ error: "Tarefa não encontrada." });
      return;
    }

    response.status(200).json({ data: task });
  });

  router.delete("/:id", async (request: Request, response: Response) => {
    if (!(await repository.delete(getTaskId(request)))) {
      response.status(404).json({ error: "Tarefa não encontrada." });
      return;
    }

    response.status(204).send();
  });

  return router;
}
