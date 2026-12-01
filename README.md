# Kakeibo (家計簿)

<p align="center">
  <img src="https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis">
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker">
</p>

API de gerenciamento financeiro pessoal desenvolvida com **NestJS**, **TypeScript**, **Domain-Driven Design (DDD)** e **Clean Architecture**.

O projeto organiza as regras de negócio em módulos e contextos delimitados, mantendo o domínio independente dos detalhes de infraestrutura.

---

## Visão geral

O Kakeibo é organizado em três contextos de negócio e um módulo de notificações:

| Módulo | Responsabilidade |
|---|---|
| **Identity** | Usuários, autenticação e gerenciamento de sessões. |
| **Finance** | Carteiras, categorias, transações, transferências e visão financeira. |
| **Planning** | Metas financeiras, movimentações e acompanhamento de objetivos. |
| **Notifications** | Notificações geradas a partir de eventos da aplicação. |

## Funcionalidades

- Cadastro, autenticação e sessões persistidas no Redis.
- Gerenciamento de carteiras e saldos.
- Registro de receitas e despesas.
- Transferências entre carteiras e reversão de operações.
- Categorias personalizadas e categorias de sistema.
- Metas financeiras com depósitos, resgates e controle de estados.
- Dashboards financeiro e de planejamento.
- Notificações de metas alcançadas.
- Controle de funcionalidades por plano: **Free**, **Plus** e **Pro**.

## Tecnologias

| Categoria | Tecnologias |
|---|---|
| Linguagem e runtime | TypeScript, Node.js |
| Framework | NestJS 11 |
| Persistência | PostgreSQL, TypeORM |
| Sessões | Redis |
| Validação | class-validator, class-transformer |
| Testes | Jest, Supertest |
| Ambiente | Docker, Docker Compose |

---

## Arquitetura

A aplicação utiliza **DDD** para organizar os contextos de negócio e **Clean Architecture** para separar regras de negócio, casos de uso e detalhes técnicos.

### Organização de alto nível

```text
src/
├── core/           # Recursos técnicos e infraestrutura compartilhada
├── identity/       # Identidade e autenticação
├── finance/        # Operações financeiras
├── planning/       # Metas e planejamento financeiro
├── notifications/  # Reações a eventos da aplicação
├── shared/         # Abstrações reutilizáveis
├── types/
├── app.module.ts
└── main.ts
```

### Fluxo entre camadas

```mermaid
flowchart TB
    P[Presentation] --> A[Application]
    A --> D[Domain]
    I[Infrastructure] -. implementa contratos .-> D
    A --> C[Contratos]
    I --> C
```

- **Presentation:** recebe requisições HTTP e as adapta para os casos de uso.
- **Application:** coordena os casos de uso e os fluxos da aplicação.
- **Domain:** concentra entidades, Value Objects, regras e contratos do negócio.
- **Infrastructure:** implementa persistência e integrações técnicas.

O domínio não depende diretamente de NestJS, TypeORM ou Redis. As implementações de infraestrutura atendem aos contratos definidos pelas camadas internas.

### Comunicação entre contextos

A dependência direta entre os contextos de negócio segue uma direção:

```mermaid
flowchart LR
    Planning -->|IFinanceFacade| Finance
    Finance -.->|IFundsAllocationSource| Registry[Funds Allocation Registry]
    Planning -.->|registra fonte| Registry
```

O **Planning** utiliza a facade do **Finance** para operações relacionadas às carteiras. No sentido inverso, o Finance consulta a abstração `IFundsAllocationSource`, sem importar ou depender diretamente do Planning.

Essa composição permite registrar outras fontes de alocação sem criar dependências entre os contextos.

### Eventos de domínio e aplicação

A aplicação possui um barramento interno (`IEventBus`), implementado sobre o EventEmitter do NestJS.

| Evento | Publicador | Efeito |
|---|---|---|
| `finance.transaction.created` | `RegisterTransactionUseCase` | Publicado após o commit de uma receita ou despesa. |
| `planning.goal.reached` | `DepositGoalUseCase` | Publicado após um aporte que completa uma meta. |

O handler de `planning.goal.reached` gera uma notificação de meta alcançada. Os consumidores reagem aos eventos sem acoplamento direto com os casos de uso que os publicam.

### Decisões e padrões relevantes

- **Repository Pattern:** casos de uso dependem de contratos, não de implementações do TypeORM.
- **Unit of Work:** coordena operações transacionais que envolvem múltiplas alterações.
- **Value Objects:** encapsulam conceitos e validações, como `Money`, `Email` e `Username`.
- **Domain Errors:** representam violações específicas das regras de negócio.
- **Factory Method:** métodos nomeados centralizam a criação de entidades como `Transaction` e `GoalMovement`.
- **State Pattern:** classes de estado encapsulam os comportamentos permitidos para cada situação de uma meta.
- **Dependency Inversion:** mantém a dependência entre Finance e Planning orientada a abstrações.

Um ponto importante é a atomicidade dos aportes em metas: as Units of Work de Finance e Planning compartilham o contexto transacional. Assim, a movimentação na carteira e a atualização da meta participam da mesma transação do banco de dados.

---

## Planos e funcionalidades

As funcionalidades disponíveis dependem do plano associado ao usuário.

| Funcionalidade | Free | Plus | Pro |
|---|:---:|:---:|:---:|
| Carteiras, categorias, receitas e despesas | ✓ | ✓ | ✓ |
| Histórico e resumo financeiro | ✓ | ✓ | ✓ |
| Transferências e estornos | — | ✓ | ✓ |
| Análise de despesas por categoria | — | ✓ | ✓ |
| Metas e dashboard de planejamento | — | — | ✓ |
| Notificações | — | — | ✓ |

As restrições são aplicadas na API por meio de `@RequiresFeature`. Uma funcionalidade indisponível para o plano retorna HTTP `403`, com o código `FEATURE_NOT_AVAILABLE_IN_PLAN`.

A troca de plano disponível na API é provisória e não envolve cobrança.

---

## Executando localmente

### Pré-requisitos

- Git
- Docker
- Docker Compose

### 1. Clone o repositório

```bash
git clone https://github.com/CharlesDFranca/kakeibo-api-pds.git
cd kakeibo-api-pds
```

### 2. Configure o ambiente

```bash
cp .env.example .env
```

O arquivo `.env.example` contém os valores necessários para o ambiente local. Revise as configurações antes de iniciar os serviços.

### 3. Inicie a aplicação

```bash
docker compose up --build
```

A API e os serviços auxiliares serão iniciados pelo Docker Compose.

### Serviços disponíveis

| Serviço | Endereço |
|---|---|
| API | [http://localhost:3000](http://localhost:3000) |
| Adminer | [http://localhost:8080](http://localhost:8080) |
| Redis Commander | [http://localhost:8081](http://localhost:8081) |

Para encerrar os serviços:

```bash
docker compose down
```

Para remover também os dados persistidos nos volumes:

```bash
docker compose down -v
```

> **Atenção:** `docker compose down -v` remove os dados locais do PostgreSQL e do Redis.

---

## Usuário de demonstração

O projeto inclui um script para popular o ambiente com dados de demonstração.

| Campo | Valor |
|---|---|
| E-mail | `kakeibo@gmail.com` |
| Senha | `kakeibo` |
| Plano | Pro |

Execute o script:

```bash
npm run seed:demo
```

Para recriar os dados de demonstração:

```bash
npm run seed:demo -- --reset
```

Com Docker, execute dentro do serviço da API:

```bash
docker compose exec api npm run seed:demo
```

O seed cria carteiras, categorias, transações, transferências, metas e notificações para facilitar a exploração dos principais recursos.

> **Não utilize essas credenciais em ambientes públicos ou de produção.** A senha é pública e destinada exclusivamente à demonstração.

---

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run start` | Inicia a aplicação. |
| `npm run start:dev` | Inicia em modo de desenvolvimento, com watch. |
| `npm run start:debug` | Inicia em modo de depuração. |
| `npm run build` | Compila a aplicação. |
| `npm run start:prod` | Executa a versão compilada. |
| `npm run lint` | Executa o ESLint com correções. |
| `npm run format` | Formata os arquivos TypeScript. |
| `npm run test` | Executa os testes unitários. |
| `npm run test:watch` | Executa os testes em modo watch. |
| `npm run test:cov` | Executa os testes e gera cobertura. |
| `npm run test:e2e` | Executa os testes end-to-end. |

---

## Status

Projeto acadêmico desenvolvido na disciplina de **Projeto e Desenvolvimento de Software (PDS)**, com foco na aplicação prática de princípios de arquitetura de software, modelagem de domínio e desenvolvimento de APIs.
