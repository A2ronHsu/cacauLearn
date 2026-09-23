# CacauLearn - Project & Agent Guidelines

## 1. Project Overview & Vision
**CacauLearn** is an educational platform designed for students preparing for the Brazilian national high school exam, **ENEM** (*Exame Nacional do Ensino Médio*).

The project is developed in two deliberate phases:
- **Phase 1 (QBank MVP)**: A responsive question bank allowing students to browse, filter, solve ENEM questions, and view detailed step-by-step explanations with full LaTeX/formula support.
- **Phase 2 (Knowledge Graph Learning Platform)**: Evolving from a flat list of questions into an interconnected **concept graph**. Every topic or idea is a node (e.g., *"Função Afim"*, *"Leis de Newton"*, *"Modernismo no Brasil"*), linked via directional edges (e.g., `PREREQUISITE_OF`, `PART_OF`, `APPLIED_IN`). Questions attach to concept nodes, enabling adaptive learning paths and mastery tracking.

---

## 2. ENEM Domain Knowledge & Conventions

### 2.1 Exam Areas & Disciplines
ENEM is divided into 4 official areas (plus Redação):
1. **Ciências da Natureza e suas Tecnologias** (`CN`): Física, Química, Biologia.
2. **Ciências Humanas e suas Tecnologias** (`CH`): História, Geografia, Filosofia, Sociologia.
3. **Linguagens, Códigos e suas Tecnologias** (`LC`): Língua Portuguesa, Literatura, Língua Estrangeira (Inglês/Espanhol), Artes, Educação Física, Tecnologias da Informação.
4. **Matemática e suas Tecnologias** (`MT`): Matemática.

### 2.2 Question Schema Standards
Every ENEM question adheres strictly to this structure:
- **`year`**: e.g., 2023, 2022 (regular or PPL / segunda aplicação).
- **`area`**: `CN` | `CH` | `LC` | `MT`.
- **`discipline`**: Primary discipline (e.g., "Física").
- **`context` / `support_text`**: Texts, charts, tables, or image references.
- **`statement` / `prompt` (*Enunciado*)**: The specific problem or question prompt.
- **`alternatives`**: Exactly 5 options (`A`, `B`, `C`, `D`, `E`).
- **`correct_alternative`**: One of `A`, `B`, `C`, `D`, `E`.
- **`resolution` / `explanation`**: Comprehensive explanation detailing why the correct alternative is right and why the distractors are wrong.
- **`competency` & `skill` (*Habilidade*)**: Official ENEM skill code (e.g., `H1`, `H15`).

### 2.3 Mathematical & Scientific Formulas
- All formulas and scientific notations must be formatted in standard LaTeX:
  - Inline math: `$E = m c^2$`
  - Display/Block math: `$$\Delta S = v_0 t + \frac{1}{2} a t^2$$`
- Chemical reactions, units, and symbols must render cleanly (e.g., `$\text{H}_2\text{O}$`, `$\pu{10 m/s^2}$` or standard LaTeX math equivalents).

---

## 3. Architecture & Knowledge Graph Principles

### 3.1 Dual-Model Readiness
From Day 1, data schemas must anticipate the graph structure:
- **Questions must not belong solely to a flat category string**. They should link to one or more `TopicNode` entities (with weights or primary/secondary flags).
- **Topic Nodes**: Contain `id`, `name`, `slug`, `discipline`, `area`, `summary_markdown`.
- **Topic Edges**: Represent relationships between concepts:
  - `source_topic_id` $\to$ `target_topic_id`
  - `relation_type`: `PREREQUISITE_OF` (e.g., *"Equação de 1º Grau"* is a prerequisite of *"Função Afim"*), `SUBCONCEPT_OF`, `RELATED_TO`.

### 3.2 Tech Stack Conventions
- **Language & Naming Conventions**: Strict adherence to [ADR-0004](./docs/0004-language-conventions.md):
  - Code, identifiers, database schemas, comments, and commit messages: **English**.
  - Official ENEM domain terminology (areas, disciplines, competencies): **Portuguese**.
  - Student & admin user interfaces: **Portuguese (`pt-BR`)**.
- **Database & ORM**: PostgreSQL with Prisma ORM. Clean relational schema with support for graph traversal (e.g., recursive queries / CTEs).
- **Decoupled Architecture**: Strict adherence to [ADR-0003](./docs/0003-decoupled-graph-repository.md):
  - **Transport / Controllers**: Next.js Route Handlers / Server Actions (validates inputs with Zod, checks session, delegates immediately).
  - **Services**: Pure business logic in `src/services/` (domain calculations, mastery tracking, agnostic of HTTP and DB).
  - **Repositories**: Data access in `src/repositories/` implementing domain interfaces (e.g. `IGraphRepository`). Route handlers and services never import database clients directly.

---

## 4. Coding & Collaboration Guidelines for AI Agents

1. **Incremental & Test-Driven**: Build incrementally. Before creating large modules, establish the data contracts and interfaces.
2. **Deterministic Schemas**: Do not invent arbitrary question formats or skip alternative letters. Stick strictly to standard ENEM formats.
3. **Responsive & Mobile-First**: ENEM students frequently study on phones and tablets; all layouts (especially question reading and formula rendering) must be responsive.
4. **User-Centric Explanations**: Educational quality matters. Explanations generated or formatted must emphasize pedagogical clarity, identifying common student misconceptions (distractors).
5. **Clean Commits**: Keep changes atomic and well-documented.
