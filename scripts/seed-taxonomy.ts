/**
 * @file scripts/seed-taxonomy.ts
 * @description Validates and seeds fine-grained ENEM concept taxonomies from JSON files
 * into PostgreSQL via GraphService and PrismaGraphRepository (ADR-0003).
 *
 * Usage:
 *   1. Seed all taxonomy files in data/taxonomy/:
 *      npm run seed:taxonomy
 *
 *   2. Seed a single taxonomy file:
 *      npx tsx scripts/seed-taxonomy.ts data/taxonomy/mt-matematica.json
 *
 *   3. Validate schema & DAG acyclicity offline (no database connection needed):
 *      npx tsx scripts/seed-taxonomy.ts --dry-run
 */

import fs from "node:fs";
import path from "node:path";
import { GraphService, validateAndCompileTaxonomy } from "../src/services/graph.service.js";
import { PrismaGraphRepository } from "../src/repositories/prisma/prisma-graph.repository.js";

function resolveTaxonomyFiles(explicitPath?: string): string[] {
  if (explicitPath) {
    const abs = path.resolve(process.cwd(), explicitPath);
    if (!fs.existsSync(abs)) {
      throw new Error(`Taxonomy file not found: ${abs}`);
    }
    return [abs];
  }

  const taxonomyDir = path.resolve(process.cwd(), "data/taxonomy");
  if (!fs.existsSync(taxonomyDir)) {
    throw new Error(`Taxonomy directory not found: ${taxonomyDir}`);
  }

  return fs
    .readdirSync(taxonomyDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => path.join(taxonomyDir, f));
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const fileArg = args.find((arg) => !arg.startsWith("--"));

  const files = resolveTaxonomyFiles(fileArg);
  if (files.length === 0) {
    console.log("No taxonomy JSON files found in data/taxonomy/.");
    return;
  }

  if (dryRun) {
    console.log("🔍 Running offline taxonomy & DAG validation (--dry-run)...\n");
    for (const file of files) {
      const raw = JSON.parse(fs.readFileSync(file, "utf-8"));
      const { doc, compiled } = validateAndCompileTaxonomy(raw);
      const subconcepts = compiled.edges.filter((e) => e.relationType === "SUBCONCEPT_OF").length;
      const prereqs = compiled.edges.filter((e) => e.relationType === "PREREQUISITE_OF").length;
      const related = compiled.edges.filter((e) => e.relationType === "RELATED_TO").length;

      console.log(`✅ ${path.basename(file)} (${doc.area} — ${doc.discipline})`);
      console.log(`   Nodes: ${compiled.nodes.length} (1 root + ${doc.axes.length} axes + ${doc.concepts.length} concepts)`);
      console.log(`   Edges: ${compiled.edges.length} (${subconcepts} SUBCONCEPT_OF, ${prereqs} PREREQUISITE_OF, ${related} RELATED_TO)`);
      console.log(`   Max prerequisite chain depth: ${compiled.maxPrerequisiteDepth} hops (DAG verified acyclic)\n`);
    }
    return;
  }

  const graphRepo = new PrismaGraphRepository();
  const graphService = new GraphService(graphRepo);

  console.log("🌱 Seeding ENEM concept taxonomy into PostgreSQL...\n");

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(file, "utf-8"));
    const result = await graphService.seedTaxonomy(raw);

    console.log(`✅ Seeded ${path.basename(file)} (${result.area} — ${result.discipline})`);
    console.log(`   Nodes upserted:       ${result.nodesUpserted}`);
    console.log(`   SUBCONCEPT_OF edges:  ${result.subconceptEdges}`);
    console.log(`   PREREQUISITE_OF edges:${result.prerequisiteEdges}`);
    console.log(`   RELATED_TO edges:     ${result.relatedEdges}`);
    console.log(`   Stale edges pruned:   ${result.staleEdgesPruned}`);
    console.log(`   Max DAG depth:        ${result.maxPrerequisiteDepth} hops\n`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Taxonomy seed failed:", err);
  console.error("💡 Hint: Ensure PostgreSQL is running (`docker compose up -d`).");
  process.exit(1);
});
