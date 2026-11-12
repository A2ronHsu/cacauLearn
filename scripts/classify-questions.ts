/**
 * @file scripts/classify-questions.ts
 * @description Validates ENEM question-to-concept classification files against their
 * target discipline taxonomy (Tier 2 leaf nodes), prints coverage & distribution analytics,
 * and syncs QuestionTopic links into PostgreSQL via ClassificationService (ADR-0003).
 *
 * Usage:
 *   1. Offline validation + coverage report (no DB connection required):
 *      npx tsx scripts/classify-questions.ts --dry-run
 *
 *   2. Sync all classification files in data/classifications/ into PostgreSQL:
 *      npm run seed:classifications
 *
 *   3. Sync a specific classification file:
 *      npx tsx scripts/classify-questions.ts data/classifications/2022-mt.json
 */

import fs from "node:fs";
import path from "node:path";
import {
  ClassificationService,
  validateQuestionClassifications,
  type ClassificationReport,
} from "../src/services/classification.service.js";
import { PrismaQuestionRepository } from "../src/repositories/prisma/prisma-question.repository.js";
import { PrismaGraphRepository } from "../src/repositories/prisma/prisma-graph.repository.js";

const TAXONOMY_BY_AREA_DISCIPLINE: Record<string, string> = {
  "MT:Matemática": "data/taxonomy/mt-matematica.json",
  "CN:Biologia": "data/taxonomy/cn-biologia.json",
  "CN:Física": "data/taxonomy/cn-fisica.json",
  "CN:Química": "data/taxonomy/cn-quimica.json",
  "CH:História": "data/taxonomy/ch-historia.json",
  "CH:Geografia": "data/taxonomy/ch-geografia.json",
  "CH:Filosofia": "data/taxonomy/ch-filosofia.json",
  "CH:Sociologia": "data/taxonomy/ch-sociologia.json",
  "LC:Língua Estrangeira": "data/taxonomy/lc-lingua-estrangeira.json",
  "LC:Língua Portuguesa": "data/taxonomy/lc-lingua-portuguesa.json",
};

function resolveClassificationFiles(explicitPath?: string): string[] {
  if (explicitPath) {
    const abs = path.resolve(process.cwd(), explicitPath);
    if (!fs.existsSync(abs)) {
      throw new Error(`Classification file not found: ${abs}`);
    }
    return [abs];
  }

  const dir = path.resolve(process.cwd(), "data/classifications");
  if (!fs.existsSync(dir)) {
    throw new Error(`Classifications directory not found: ${dir}`);
  }

  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => path.join(dir, f));
}

function loadMatchingTaxonomy(area: string, discipline: string): unknown {
  const key = `${area}:${discipline}`;
  const relPath = TAXONOMY_BY_AREA_DISCIPLINE[key];
  if (!relPath) {
    throw new Error(`No taxonomy file registered for "${key}".`);
  }
  const absPath = path.resolve(process.cwd(), relPath);
  return JSON.parse(fs.readFileSync(absPath, "utf-8"));
}

function printReport(fileName: string, report: ClassificationReport) {
  console.log(
    `📊 ${fileName} — ENEM ${report.year} (${report.edition}) · ${report.area} (${report.discipline})`
  );
  console.log(
    `   Classified questions:   ${report.totalQuestions} (${report.multiConceptQuestions} multi-concept)`
  );
  console.log(
    `   Leaf taxonomy coverage: ${report.hitLeafNodes}/${report.totalLeafNodes} leaf nodes (${report.leafCoveragePercent}%)`
  );

  console.log(`\n   Breakdown by Official INEP Axis:`);
  for (const ax of report.axisBreakdown) {
    console.log(
      `   • ${ax.axisName.padEnd(46)} ${String(ax.primaryCount).padStart(2)} primary | ${String(ax.secondaryCount).padStart(2)} secondary | ${String(ax.totalMentions).padStart(2)} total`
    );
  }

  console.log(`\n   Top 12 Leaf Concepts Tested:`);
  for (const c of report.conceptRanking.filter((x) => x.totalMentions > 0).slice(0, 12)) {
    console.log(
      `   • ${c.slug.padEnd(38)} ${String(c.primaryCount).padStart(2)} primary | ${String(c.secondaryCount).padStart(2)} secondary | ${String(c.totalMentions).padStart(2)} total`
    );
  }

  if (report.unhitLeafSlugs.length > 0) {
    console.log(
      `\n   Leaf concepts with 0 hits in ${report.year} (${report.unhitLeafSlugs.length}):`
    );
    console.log(`   ${report.unhitLeafSlugs.join(", ")}`);
  }
  console.log("");
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const fileArg = args.find((arg) => !arg.startsWith("--"));

  const files = resolveClassificationFiles(fileArg);

  if (dryRun) {
    console.log("🔍 Validating question classifications against Tier 2 leaf taxonomy (--dry-run)...\n");
    for (const file of files) {
      const rawClass = JSON.parse(fs.readFileSync(file, "utf-8"));
      const rawTax = loadMatchingTaxonomy(rawClass.area, rawClass.discipline);
      const { report } = validateQuestionClassifications(rawClass, rawTax);
      printReport(path.basename(file), report);
    }
    return;
  }

  const questionRepo = new PrismaQuestionRepository();
  const graphRepo = new PrismaGraphRepository();
  const classificationService = new ClassificationService(questionRepo, graphRepo);

  console.log("🏷️  Applying question-to-concept classifications in PostgreSQL...\n");

  for (const file of files) {
    const rawClass = JSON.parse(fs.readFileSync(file, "utf-8"));
    const rawTax = loadMatchingTaxonomy(rawClass.area, rawClass.discipline);
    const result = await classificationService.applyClassifications(rawClass, rawTax);

    printReport(path.basename(file), result.report);
    console.log(`   ✅ Updated in PostgreSQL: ${result.questionsUpdated}/${result.report.totalQuestions} questions.`);
    if (result.questionsMissingInDb.length > 0) {
      console.log(
        `   ⚠️  Questions not yet ingested in DB: ${result.questionsMissingInDb.join(", ")}`
      );
    }
    console.log("");
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Classification sync failed:", err);
  console.error(
    "💡 Hint: Ensure PostgreSQL is running (`docker compose up -d`) and `npm run seed:taxonomy` has been run."
  );
  process.exit(1);
});
