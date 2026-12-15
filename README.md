# taskDesk

Organização pessoal de tarefas com prioridades, prazos, histórico de alterações e acesso por usuário.

**Vue 3 · TypeScript · Node.js · Express · Prisma · PostgreSQL**

## Estado da entrega

Projeto de portfólio em desenvolvimento. A `main` contém o fluxo de tarefas e os modos de autenticação Supabase e independente da aplicação. A ativação hospedada ainda depende de configuração e homologação; este repositório não apresenta uma demonstração pública funcional verificada.

O endurecimento adicional de autenticação foi integrado à `main` pela [PR #24](https://github.com/thiagocanali/taskDesk/pull/24). O diagnóstico de requisições e o ciclo de vida do transporte foram integrados pela [PR #25](https://github.com/thiagocanali/taskDesk/pull/25). Essas integrações não significam que a ativação hospedada ou o cutover de produção tenham sido concluídos.

Gmail, Microsoft 365 e classificação por IA não estão conectados. O fluxo manual funciona sem caixa de e-mail.

## O que o código demonstra

- CRUD de tarefas, filtros, busca, ordenação, paginação e resumos por usuário.
- Histórico de criação e mudanças de campos.
- Consultas e operações delimitadas pelo proprietário autenticado.
- Atualização e histórico na mesma transação, com repetição limitada em conflitos de serialização.
- Testes de acesso entre usuários, rollback e atualizações concorrentes.

**Pontos para revisão:** [repositório de tarefas](apps/api/src/tasks/prisma-task.repository.ts), [testes PostgreSQL/API](apps/api/src/tasks/prisma-task.repository.integration.test.ts) e [autenticação](apps/api/src/auth/authentication.ts).

## Executar localmente

Requer Node.js 22.12+, npm 10+ e Docker Compose para PostgreSQL local.

```sh
npm install
cp .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate
npm run dev
```

No PowerShell, use `Copy-Item .env.example .env` no lugar de `cp`, se necessário. Use somente o banco local indicado no exemplo ao executar migrations de desenvolvimento.

- Frontend: http://localhost:5173
- API: http://127.0.0.1:3000
- Liveness: http://127.0.0.1:3000/health

O exemplo seleciona `NODE_ENV=development`, `AUTH_MODE=local` e `VITE_AUTH_MODE=local`: identidade fixa para desenvolvimento, restrita a loopback. Nunca exponha esse modo na rede ou na Vercel.

O modo `AUTH_MODE=neon` usa autenticação gerenciada pela própria aplicação; o nome não significa uso do produto Neon Auth. A configuração hospedada e o plano de transição estão na documentação abaixo.

## Validação

```sh
npm run typecheck
npm test
npm run build
```

Vitest e Supertest cobrem lógica e contratos da API. Testes de persistência exigem `TEST_DATABASE_URL` em PostgreSQL descartável, com migrations aplicadas; sem a variável, essas suites podem ser ignoradas. Uma execução sem banco não comprova persistência.

Consulte a [CI](https://github.com/thiagocanali/taskDesk/actions) no SHA e na branch relevantes. CI aprovada não substitui homologação hospedada.

## API

| Operação | Endpoint |
| --- | --- |
| Listar e filtrar | `GET /api/v1/tasks` |
| Criar | `POST /api/v1/tasks` |
| Consultar | `GET /api/v1/tasks/:id` |
| Atualizar | `PATCH /api/v1/tasks/:id` |
| Excluir | `DELETE /api/v1/tasks/:id` |

Status: `NEW`, `IN_PROGRESS`, `WAITING`, `COMPLETED`.
Prioridades: `LOW`, `NORMAL`, `HIGH`, `URGENT`.

## Documentação

[Arquitetura](docs/ARCHITECTURE.md) · [Segurança](docs/SECURITY.md) · [Autenticação e migração](docs/AUTH_MIGRATION_STATUS.md) · [Deploy](docs/DEPLOYMENT.md) · [Roadmap](docs/ROADMAP.md) · [Revisão técnica](docs/ENGINEERING_REVIEW.md) · [Contribuição](AGENTS.md)

---

Projeto de Thiago Canali · [LinkedIn](https://www.linkedin.com/in/thiagocanali/)
