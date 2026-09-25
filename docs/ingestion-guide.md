# Data Ingestion Guide: ENEM Questions

This guide explains how to extract, update, and ingest ENEM question datasets into CacauLearn's local PostgreSQL database.

---

## 1. Raw Datasets (`data/raw/`)

Raw datasets are stored as newline-delimited JSON (`.jsonl`) in the `data/raw/` directory.

Current downloaded files:
- `data/raw/2022.jsonl` (180 questions)
- `data/raw/2023.jsonl` (180 questions)
- `data/raw/2024.jsonl` (180 questions)

Each line in the JSONL contains:
- `id`: Question identifier (e.g., `"questao_01"`).
- `exam`: Exam year (e.g., `"2022"`).
- `question`: Full statement (*enunciado*) and contextual excerpts.
- `alternatives`: Array of 5 strings for alternatives A through E.
- `label`: The official correct answer letter (`"A"`, `"B"`, `"C"`, `"D"`, `"E"`).

---

## 2. Ingestion Script (`scripts/ingest-enem.ts`)

The ingestion script streams a JSONL file, categorizes questions into official ENEM areas based on question numbering, maps alternatives A–E with their correct answer key, associates the question to knowledge graph concept nodes, and saves them using the decoupled `PrismaQuestionRepository`.

### Prerequisites
Make sure your PostgreSQL container is running:
```bash
docker compose up -d
```

---

## 3. How to Run Manually

### Option A: Ingest Default Exam (2023)
```bash
npm run ingest
```

### Option B: Ingest a Specific Year
```bash
# Ingest all 180 questions from 2022
npx tsx scripts/ingest-enem.ts 2022

# Ingest all 180 questions from 2023
npx tsx scripts/ingest-enem.ts 2023

# Ingest all 180 questions from 2024
npx tsx scripts/ingest-enem.ts 2024
```

### Option C: Ingest a Limited Batch (Testing / Quicker Runs)
Pass a second numerical argument to limit the number of questions processed:
```bash
# Ingest only the first 10 questions from 2024
npx tsx scripts/ingest-enem.ts 2024 10

# Ingest only the first 45 questions (Linguagens area) from 2023
npx tsx scripts/ingest-enem.ts 2023 45
```

---

## 4. How Question Mapping Works

Official ENEM exams use standard sequential numbering across 4 exam areas:

| Question Numbers | Area Code | Area Name |
| :--- | :--- | :--- |
| **001 – 045** | `LC` | Linguagens, Códigos e suas Tecnologias |
| **046 – 090** | `CH` | Ciências Humanas e suas Tecnologias |
| **091 – 135** | `CN` | Ciências da Natureza e suas Tecnologias |
| **136 – 180** | `MT` | Matemática e suas Tecnologias |

The script automatically maps every question to its corresponding `ExamArea` and tags it with the appropriate knowledge graph concept node.
