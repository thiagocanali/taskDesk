# taskDesk

Plataforma pessoal de organização de tarefas a partir de mensagens acionáveis, sem transformar todo e-mail em chamado.

**Status atual:** CRUD, histórico e isolamento por usuário implementados. A autenticação própria da aplicação (`AUTH_MODE=neon`) está configurada no projeto Vercel `task-desk` sobre o PostgreSQL do Neon (integração conectada e as quatro migrations Prisma aplicadas) em Development, Preview e Production. O modo Supabase Auth continua no código como alternativa, mas o projeto Supabase está inativo. Gmail e Microsoft 365 ainda não estão conectados.

## Estado da entrega

Projeto de portfólio em desenvolvimento. A `main` contém o fluxo de tarefas e os modos de autenticação Supabase e independente da aplicação. As PRs [#24](https://github.com/thiagocanali/taskDesk/pull/24) (endurecimento de autenticação) e [#25](https://github.com/thiagocanali/taskDesk/pull/25) (diagnóstico de requisições e ciclo de vida do transporte) foram integradas. Em 22/12/2026 o ambiente hospedado foi configurado para a autenticação própria no Neon; a validação em um deployment publicado ainda precisa ser repetida após a integração das correções de login/cadastro.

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
O modo local usa uma identidade fixa e só funciona com `NODE_ENV=development`, `AUTH_MODE=local` e API em loopback. Nunca exponha esse modo na rede. Nos ambientes hospedados configurados, a API valida a sessão opaca da autenticação própria (`AUTH_MODE=neon`) e restringe tarefas e histórico ao usuário autenticado; o modo Supabase permanece suportado. A configuração de deploy está em [deployment](docs/DEPLOYMENT.md). Integrações de e-mail permanecem desativadas.

O modo `AUTH_MODE=neon` refere-se à autenticação própria da aplicação, não ao produto Neon Auth. As migrations Prisma (`init`, `task_ownership`, `independent_auth`, `shared_auth_attempts`) foram aplicadas ao banco Neon configurado em `DATABASE_URL`. O cadastro público é controlado por `AUTH_ALLOW_REGISTRATION` no servidor e `VITE_AUTH_ALLOW_REGISTRATION` no build do cliente. A aprovação da CI não substitui a revisão de segurança e o teste de isolamento entre contas.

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
