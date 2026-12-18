# taskDesk

Plataforma pessoal de organização de tarefas a partir de mensagens acionáveis, sem transformar todo e-mail em chamado.

**Status atual:** CRUD, histórico e isolamento por usuário implementados. O código suporta Supabase Auth e autenticação própria opcional (`AUTH_MODE=neon`); esse nome não comprova a existência de um banco Neon conectado. A ativação hospedada depende da escolha do provedor, banco dedicado, migrations e configuração validada. Gmail e Microsoft 365 ainda não estão conectados.

## Estado da entrega

Projeto de portfólio em desenvolvimento. A `main` contém o fluxo de tarefas e os modos de autenticação Supabase e independente da aplicação. As PRs [#24](https://github.com/thiagocanali/taskDesk/pull/24) (endurecimento de autenticação) e [#25](https://github.com/thiagocanali/taskDesk/pull/25) (diagnóstico de requisições e ciclo de vida do transporte) foram integradas. Isso não comprova ativação hospedada, migração de identidade, cutover ou publicação pública funcional.

Gmail, Microsoft 365 e classificação por IA ainda não estão conectados. O fluxo manual funciona sem caixa de e-mail.

## Stack
- Web: Vue 3, Vite, TypeScript e CSS puro.
- API: Node.js, Express, TypeScript e Zod.
- Banco: PostgreSQL e Prisma 7; CI e validação de integração usam PostgreSQL 17.
- Testes: Vitest e Supertest.

## Requisitos
Node.js 22.12+, npm 10+ e Docker Engine com Docker Compose para PostgreSQL local.

## Executar localmente
```bash
npm install
cp .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate
npm run dev
```

- Frontend: http://localhost:5173
- API: http://127.0.0.1:3000
- Health check: http://127.0.0.1:3000/health

## Comandos
```bash
npm run typecheck
npm test
npm run build
npm run db:studio
```

## API de tarefas
- `GET /api/v1/tasks` — listar com `page`/`limit`, filtros `status`/`priority`, `search` e `sort`.
- `GET /api/v1/tasks/summary` — resumo global das tarefas do usuário.
- `POST /api/v1/tasks` — criar.
- `GET /api/v1/tasks/:id` — consultar.
- `PATCH /api/v1/tasks/:id` — atualizar.
- `DELETE /api/v1/tasks/:id` — excluir explicitamente.

Status: `NEW`, `IN_PROGRESS`, `WAITING`, `COMPLETED`.
Prioridades: `LOW`, `NORMAL`, `HIGH`, `URGENT`.

## Segurança e escopo
O modo local usa uma identidade fixa e só funciona com `NODE_ENV=development`, `AUTH_MODE=local` e API em loopback. Nunca exponha esse modo na rede. Em produção, a API valida tokens com Supabase Auth e restringe tarefas e histórico ao usuário autenticado. A configuração de deploy está em [deployment](docs/DEPLOYMENT.md). Integrações de e-mail permanecem desativadas.

O modo `AUTH_MODE=neon` refere-se à autenticação própria da aplicação, não ao produto Neon Auth. A ativação hospedada depende de provedor, banco, migrations e homologação explícitos. A aprovação da CI não substitui a revisão de segurança e o teste de isolamento entre contas.

## Revisão técnica
- [Repositório de tarefas](apps/api/src/tasks/prisma-task.repository.ts)
- [Testes PostgreSQL/API](apps/api/src/tasks/prisma-task.repository.integration.test.ts)
- [Autenticação](apps/api/src/auth/authentication.ts)
- [Arquitetura](docs/ARCHITECTURE.md)
- [Segurança](docs/SECURITY.md)
- [Roadmap](docs/ROADMAP.md)
- [Deploy](docs/DEPLOYMENT.md)
- [Revisão de engenharia](docs/ENGINEERING_REVIEW.md)

Testes de persistência PostgreSQL são habilitados por `TEST_DATABASE_URL`, apenas em um banco descartável com as migrations aplicadas. Consulte [AGENTS.md](AGENTS.md) antes de alterar os fluxos do projeto.
