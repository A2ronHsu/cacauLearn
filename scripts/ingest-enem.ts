/**
 * @file scripts/ingest-enem.ts
 * @description Command-line script to ingest ENEM questions from raw JSONL files into PostgreSQL.
 *
 * Requirements:
 * - Docker PostgreSQL container must be running: `docker compose up -d`
 * - Database schema must be migrated: `npx prisma migrate dev`
 *
 * Manual CLI Usage:
 *
 * 1. Ingest default exam (2023, all 180 questions):
 *    npm run ingest
 *
 * 2. Ingest a specific exam year:
 *    npx tsx scripts/ingest-enem.ts 2022
 *    npx tsx scripts/ingest-enem.ts 2023
 *    npx tsx scripts/ingest-enem.ts 2024
 *
 * 3. Ingest a limited batch (e.g., first 10 questions for testing):
 *    npx tsx scripts/ingest-enem.ts 2024 10
 *
 * 4. Replace existing questions for a given year before re-ingesting:
 *    npx tsx scripts/ingest-enem.ts 2022 --replace
 *
 * Arguments:
 * - [year]      (optional, default: "2023"): The exam year corresponding to data/raw/<year>.jsonl
 * - [limit]     (optional, default: all): Max number of questions to process from the file
 * - [--replace] (optional flag): Delete existing REGULAR questions for [year] before importing
 */

import fs from "node:fs";
import readline from "node:readline";
import path from "node:path";
import { PrismaQuestionRepository } from "../src/repositories/prisma/prisma-question.repository.js";
import { PrismaGraphRepository } from "../src/repositories/prisma/prisma-graph.repository.js";
import type {
  ExamArea,
  AlternativeLetter,
  CreateImageDTO,
  CreateQuestionDTO,
  CreateTopicNodeDTO,
} from "../src/types/domain.js";

interface RawMaritacaRecord {
  id: string; // e.g. "questao_01"
  exam: string; // e.g. "2023"
  question: string;
  alternatives: string[];
  label: string; // e.g. "A", "B", "C", "D", "E"
  figures?: string[];
  description?: string[];
}

/**
 * Maps the standard ENEM question number to its official Exam Area and Discipline.
 * ENEM standard question numbering:
 * - 001 - 045: Linguagens, Códigos e suas Tecnologias (LC)
 * - 046 - 090: Ciências Humanas e suas Tecnologias (CH)
 * - 091 - 135: Ciências da Natureza e suas Tecnologias (CN)
 * - 136 - 180: Matemática e suas Tecnologias (MT)
 */
function resolveAreaAndDiscipline(questionNum: number): {
  area: ExamArea;
  discipline: string;
} {
  if (questionNum >= 1 && questionNum <= 45) {
    return {
      area: "LC",
      discipline: questionNum <= 5 ? "Língua Estrangeira" : "Língua Portuguesa",
    };
  }

  if (questionNum >= 46 && questionNum <= 90) {
    return {
      area: "CH",
      discipline: "Ciências Humanas",
    };
  }

  if (questionNum >= 91 && questionNum <= 135) {
    return {
      area: "CN",
      discipline: "Ciências da Natureza",
    };
  }

  return {
    area: "MT",
    discipline: "Matemática",
  };
}

const LETTERS: AlternativeLetter[] = ["A", "B", "C", "D", "E"];

/**
 * Extracts a concise, screen-reader-friendly alt text from INEP's audiodescription
 * prefix (e.g. "Descrição da tirinha: ..." -> "Tirinha (Questão 1)"), falling back
 * to the provided positional context label.
 */
function buildConciseAltText(description: string | undefined, contextLabel: string): string {
  if (!description) return contextLabel;

  const prefixMatch = description.match(/^Descriç(?:ão|ões)\s+d(?:a|o|as|os|e)\s+([^:]{1,60}):/i);
  if (prefixMatch?.[1]) {
    const rawSubject = prefixMatch[1].trim();
    const capitalized = rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1);
    return `${capitalized} (${contextLabel})`;
  }

  if (description.length <= 120) {
    return `${contextLabel}: ${description}`;
  }

  return contextLabel;
}

export async function ingestEnemFile(
  filePath: string,
  options?: { maxQuestions?: number; replaceYear?: number }
) {
  const questionRepo = new PrismaQuestionRepository();
  const graphRepo = new PrismaGraphRepository();

  console.log(`\n📂 Starting ingestion from: ${filePath}`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  if (options?.replaceYear) {
    const removed = await questionRepo.deleteByYear(options.replaceYear, "REGULAR");
    console.log(`🧹 Removed ${removed} existing questions for ENEM ${options.replaceYear}.`);
  }

  // Ensure default area concepts exist in the graph so questions can attach to them
  const defaultTopics: CreateTopicNodeDTO[] = [
    { slug: "linguagens-e-codigos-geral", name: "Linguagens e Códigos (Geral)", area: "LC", discipline: "Língua Portuguesa", level: 1 },
    { slug: "ciencias-humanas-geral", name: "Ciências Humanas (Geral)", area: "CH", discipline: "Ciências Humanas", level: 1 },
    { slug: "ciencias-da-natureza-geral", name: "Ciências da Natureza (Geral)", area: "CN", discipline: "Ciências da Natureza", level: 1 },
    { slug: "matematica-geral", name: "Matemática (Geral)", area: "MT", discipline: "Matemática", level: 1 },
  ];

  const topicMap: Record<ExamArea, string> = {
    LC: "",
    CH: "",
    CN: "",
    MT: "",
  };

  for (const t of defaultTopics) {
    let node = await graphRepo.findTopicBySlug(t.slug);
    if (!node) {
      node = await graphRepo.createTopic(t);
    }
    topicMap[t.area] = node.id;
  }

  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let processed = 0;
  let skipped = 0;

  for await (const line of rl) {
    if (!line.trim()) continue;

    if (options?.maxQuestions && processed >= options.maxQuestions) {
      console.log(`⏹️ Reached maximum questions limit (${options.maxQuestions}). Stopping.`);
      break;
    }

    try {
      const record: RawMaritacaRecord = JSON.parse(line);
      const questionNumMatch = record.id.match(/\d+/);
      const originalNumber = questionNumMatch ? parseInt(questionNumMatch[0], 10) : undefined;
      const year = parseInt(record.exam, 10);

      const { area, discipline } = originalNumber
        ? resolveAreaAndDiscipline(originalNumber)
        : { area: "MT" as ExamArea, discipline: "Matemática" };

      // Map downloaded local figure paths: /figures/<year>/<id>_fig_<idx>.png
      const rawFigures = record.figures ?? [];
      const localFigureUrls = rawFigures.map((url, idx) => {
        const ext = path.extname(url.split("?")[0]) || ".png";
        return `/figures/${year}/${record.id}_fig_${idx}${ext}`;
      });
      const rawDescriptions = record.description ?? [];

      // Single sequential cursor across statement + alternatives (A -> E)
      let figureCursor = 0;
      const questionLabel = originalNumber ? `Questão ${originalNumber}` : record.id;

      const extractImagesFromText = (
        rawText: string,
        parentLabel: string
      ): { text: string; images: CreateImageDTO[] } => {
        const images: CreateImageDTO[] = [];
        let localIdx = 0;

        const text = rawText.replace(/\[\[placeholder\]\]/g, () => {
          const globalIdx = figureCursor++;
          const url = localFigureUrls[globalIdx];
          if (!url) return "";

          const description = rawDescriptions[globalIdx];
          const orderIndex = localIdx++;
          const contextLabel =
            orderIndex > 0 ? `${parentLabel}, figura ${orderIndex + 1}` : parentLabel;

          images.push({
            url,
            altText: buildConciseAltText(description, contextLabel),
            description,
            orderIndex,
          });

          return `[[image:${orderIndex}]]`;
        });

        return { text, images };
      };

      const parsedStatement = extractImagesFromText(record.question, questionLabel);

      // Map alternatives (consuming remaining figures in A -> E reading order)
      const alternatives = record.alternatives.map((altText, index) => {
        const letter = LETTERS[index];
        const isCorrect = record.label?.trim().toUpperCase() === letter;
        const parsedAlt = extractImagesFromText(
          altText,
          `Alternativa ${letter} — ${questionLabel}`
        );

        return {
          letter,
          text: parsedAlt.text,
          isCorrect,
          images: parsedAlt.images,
        };
      });

      const primaryTopicId = topicMap[area];

      const questionDTO: CreateQuestionDTO = {
        year,
        edition: "REGULAR",
        area,
        discipline,
        originalNumber,
        statement: parsedStatement.text,
        images: parsedStatement.images,
        alternatives,
        topicIds: primaryTopicId ? [{ topicId: primaryTopicId, isPrimary: true }] : [],
      };

      await questionRepo.create(questionDTO);
      processed++;

      if (processed % 25 === 0) {
        console.log(`✓ Ingested ${processed} questions...`);
      }
    } catch (err) {
      console.error(`❌ Error parsing question:`, err);
      skipped++;
    }
  }

  console.log(`\n🎉 Ingestion complete for ${filePath}!`);
  console.log(`- Successfully imported: ${processed} questions`);
  console.log(`- Skipped / Errors: ${skipped}`);
}

async function main() {
  const rawArgs = process.argv.slice(2);
  const shouldReplace = rawArgs.includes("--replace");
  const positionalArgs = rawArgs.filter((arg) => !arg.startsWith("--"));

  const targetYear = positionalArgs[0] || "2023";
  const limitArg = positionalArgs[1] ? parseInt(positionalArgs[1], 10) : undefined;
  const parsedYear = parseInt(targetYear, 10);

  const targetPath = path.resolve(`data/raw/${targetYear}.jsonl`);
  await ingestEnemFile(targetPath, {
    maxQuestions: limitArg,
    replaceYear: shouldReplace && !Number.isNaN(parsedYear) ? parsedYear : undefined,
  });
}

// Only auto-run if executed directly via CLI
if (process.argv[1]?.endsWith("ingest-enem.ts")) {
  main()
    .catch((err) => {
      console.error("Fatal ingestion error:", err);
      process.exit(1);
    })
    .finally(() => {
      process.exit(0);
    });
}
