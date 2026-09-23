# 4. Language & Ubiquitous Language Conventions

Date: 2026-09-23

## Status
Accepted

## Context
CacauLearn is a software platform targeting Brazilian high school students taking the ENEM exam. A common point of confusion in internationalized development or local educational software is language consistency: mixing Portuguese and English arbitrarily in database column names, API routes, code variables, and UI copy can cause cognitive overload, poor code readability, and messy schemas.

## Decision
We establish a strict language separation policy across all codebase layers:

### 1. Codebase & Schemas (English)
- **Identifiers**: Variables, function names, class names, file names, type definitions, and database schemas/tables must be in standard English.
  - Examples: `Question`, `TopicEdge`, `Alternative`, `isCorrect`, `calculateMastery()`.
- **Code Comments & Commit Messages**: Written in English.
- **API Payloads & Route Names**: Written in English (e.g. `/api/topics`, `/api/questions/submit`).

### 2. Official ENEM Domain Terminology (Portuguese)
- Official domain concepts, exams, areas, competencies, and skill labels preserve their authentic Portuguese ENEM names as literals or enum values:
  - Areas: `"Ciências da Natureza e suas Tecnologias"`, `"Ciências Humanas e suas Tecnologias"`, `"Linguagens, Códigos e suas Tecnologias"`, `"Matemática e suas Tecnologias"`.
  - Disciplines: `"Física"`, `"Química"`, `"Biologia"`, etc.
  - Skills & Competencies: `"Competência"`, `"Habilidade"`, e.g., `"H1"`, `"H15"`.
  - Question components in content: `"Enunciado"`, `"Texto de Apoio"`, `"Gabarito"`.

### 3. User Interface (Portuguese - pt-BR)
- The entire student-facing and admin-facing UI (buttons, labels, notifications, error messages, educational explanations, step-by-step solutions) is written in Brazilian Portuguese (`pt-BR`).

## Consequences
### Positive
- Consistent and predictable naming patterns across models and codebase.
- Compatible with global tooling, linters, TypeScript libraries, and AI code generation.
- Preserves the authentic educational terminology of the ENEM exam for students and teachers.

### Negative / Trade-offs
- Developers must remain mindful of the boundary (code construct = English, content/UI = Portuguese).
