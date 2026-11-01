import { z } from "zod";
import type { IGraphRepository } from "../repositories/interfaces/graph.repository.interface.js";
import type { IQuestionRepository } from "../repositories/interfaces/question.repository.interface.js";
import type { TaxonomyDocument } from "./graph.service";
import { TaxonomyDocumentSchema } from "./graph.service";

const slugSchema = z
  .string()
  .min(2)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case");

export const QuestionClassificationItemSchema = z.object({
  originalNumber: z.number().int().min(1).max(180),
  primaryTopicSlug: slugSchema,
  secondaryTopicSlugs: z.array(slugSchema).max(3).default([]),
  competencyCode: z.string().regex(/^C[1-9]$/).optional(),
  skillCode: z.string().regex(/^H(?:[1-9]|[12][0-9]|30)$/).optional(),
  difficulty: z.enum(["VERY_EASY", "EASY", "MEDIUM", "HARD", "VERY_HARD"]).optional(),
  rationale: z.string().min(5),
});

export const QuestionClassificationDocumentSchema = z.object({
  year: z.number().int().min(1998),
  edition: z.enum(["REGULAR", "PPL", "DIGITAL", "REAPLICATION"]).default("REGULAR"),
  area: z.enum(["CN", "CH", "LC", "MT"]),
  discipline: z.string().min(1),
  items: z.array(QuestionClassificationItemSchema).min(1),
});

export type QuestionClassificationDocument = z.infer<
  typeof QuestionClassificationDocumentSchema
>;

export interface ConceptCoverageStat {
  slug: string;
  name: string;
  axisSlug: string;
  primaryCount: number;
  secondaryCount: number;
  totalMentions: number;
}

export interface AxisCoverageStat {
  axisSlug: string;
  axisName: string;
  primaryCount: number;
  secondaryCount: number;
  totalMentions: number;
}

export interface ClassificationReport {
  year: number;
  edition: string;
  area: string;
  discipline: string;
  totalQuestions: number;
  multiConceptQuestions: number;
  hitLeafNodes: number;
  totalLeafNodes: number;
  leafCoveragePercent: number;
  unhitLeafSlugs: string[];
  axisBreakdown: AxisCoverageStat[];
  conceptRanking: ConceptCoverageStat[];
}

export interface ApplyClassificationResult {
  report: ClassificationReport;
  questionsUpdated: number;
  questionsMissingInDb: number[];
}

/**
 * Pure validator & analyzer ensuring every classified question maps strictly to
 * Tier 2 leaf concepts in the target discipline taxonomy.
 */
export function validateQuestionClassifications(
  rawClassificationDoc: unknown,
  rawTaxonomyDoc: unknown
): {
  doc: QuestionClassificationDocument;
  taxonomy: TaxonomyDocument;
  report: ClassificationReport;
} {
  const doc = QuestionClassificationDocumentSchema.parse(rawClassificationDoc);
  const taxonomy = TaxonomyDocumentSchema.parse(rawTaxonomyDoc);

  if (doc.area !== taxonomy.area || doc.discipline !== taxonomy.discipline) {
    throw new Error(
      `Classification (${doc.area}/${doc.discipline}) does not match taxonomy (${taxonomy.area}/${taxonomy.discipline}).`
    );
  }

  const nonLeafSlugs = new Set<string>([
    taxonomy.rootNode.slug,
    ...taxonomy.axes.map((a) => a.slug),
  ]);

  const conceptMap = new Map(taxonomy.concepts.map((c) => [c.slug, c]));
  const conceptStats = new Map<string, ConceptCoverageStat>();
  for (const c of taxonomy.concepts) {
    conceptStats.set(c.slug, {
      slug: c.slug,
      name: c.name,
      axisSlug: c.axisSlug,
      primaryCount: 0,
      secondaryCount: 0,
      totalMentions: 0,
    });
  }

  const axisStats = new Map<string, AxisCoverageStat>();
  for (const a of taxonomy.axes) {
    axisStats.set(a.slug, {
      axisSlug: a.slug,
      axisName: a.name,
      primaryCount: 0,
      secondaryCount: 0,
      totalMentions: 0,
    });
  }

  const seenNumbers = new Set<number>();
  let multiConceptQuestions = 0;

  for (const item of doc.items) {
    if (seenNumbers.has(item.originalNumber)) {
      throw new Error(
        `Duplicate classification for Questão ${item.originalNumber} (${doc.year}).`
      );
    }
    seenNumbers.add(item.originalNumber);

    const assertLeafSlug = (slug: string, role: string) => {
      if (nonLeafSlugs.has(slug)) {
        throw new Error(
          `Questão ${item.originalNumber}: ${role} "${slug}" is a root/axis node; questions must attach to Tier 2 leaf concepts.`
        );
      }
      if (!conceptMap.has(slug)) {
        throw new Error(
          `Questão ${item.originalNumber}: unknown ${role} slug "${slug}".`
        );
      }
    };

    assertLeafSlug(item.primaryTopicSlug, "primaryTopicSlug");

    const seenSecondary = new Set<string>();
    for (const secSlug of item.secondaryTopicSlugs) {
      assertLeafSlug(secSlug, "secondaryTopicSlug");
      if (secSlug === item.primaryTopicSlug) {
        throw new Error(
          `Questão ${item.originalNumber}: "${secSlug}" cannot be both primary and secondary.`
        );
      }
      if (seenSecondary.has(secSlug)) {
        throw new Error(
          `Questão ${item.originalNumber}: duplicate secondary slug "${secSlug}".`
        );
      }
      seenSecondary.add(secSlug);
    }

    if (item.secondaryTopicSlugs.length > 0) {
      multiConceptQuestions++;
    }

    // Tally primary
    const primaryStat = conceptStats.get(item.primaryTopicSlug)!;
    primaryStat.primaryCount++;
    primaryStat.totalMentions++;
    const primaryAxis = axisStats.get(primaryStat.axisSlug)!;
    primaryAxis.primaryCount++;
    primaryAxis.totalMentions++;

    // Tally secondary
    for (const secSlug of item.secondaryTopicSlugs) {
      const secStat = conceptStats.get(secSlug)!;
      secStat.secondaryCount++;
      secStat.totalMentions++;
      const secAxis = axisStats.get(secStat.axisSlug)!;
      secAxis.secondaryCount++;
      secAxis.totalMentions++;
    }
  }

  const allStats = Array.from(conceptStats.values());
  const hitLeafNodes = allStats.filter((s) => s.totalMentions > 0).length;
  const unhitLeafSlugs = allStats
    .filter((s) => s.totalMentions === 0)
    .map((s) => s.slug);

  const conceptRanking = [...allStats].sort(
    (a, b) =>
      b.totalMentions - a.totalMentions ||
      b.primaryCount - a.primaryCount ||
      a.name.localeCompare(b.name)
  );

  return {
    doc,
    taxonomy,
    report: {
      year: doc.year,
      edition: doc.edition,
      area: doc.area,
      discipline: doc.discipline,
      totalQuestions: doc.items.length,
      multiConceptQuestions,
      hitLeafNodes,
      totalLeafNodes: taxonomy.concepts.length,
      leafCoveragePercent: Math.round((hitLeafNodes / taxonomy.concepts.length) * 1000) / 10,
      unhitLeafSlugs,
      axisBreakdown: Array.from(axisStats.values()),
      conceptRanking,
    },
  };
}

export class ClassificationService {
  constructor(
    private readonly questionRepo: IQuestionRepository,
    private readonly graphRepo: IGraphRepository
  ) {}

  async applyClassifications(
    rawClassificationDoc: unknown,
    rawTaxonomyDoc: unknown
  ): Promise<ApplyClassificationResult> {
    const { doc, taxonomy, report } = validateQuestionClassifications(
      rawClassificationDoc,
      rawTaxonomyDoc
    );

    // Resolve all leaf TopicNode slugs to database UUIDs
    const slugToId = new Map<string, string>();
    for (const concept of taxonomy.concepts) {
      const node = await this.graphRepo.findTopicBySlug(concept.slug);
      if (!node) {
        throw new Error(
          `TopicNode "${concept.slug}" not found in database. Run \`npm run seed:taxonomy\` first.`
        );
      }
      slugToId.set(concept.slug, node.id);
    }

    let questionsUpdated = 0;
    const questionsMissingInDb: number[] = [];

    for (const item of doc.items) {
      const question = await this.questionRepo.findByExamSlot(
        doc.year,
        doc.edition,
        item.originalNumber
      );

      if (!question) {
        questionsMissingInDb.push(item.originalNumber);
        continue;
      }

      const topics = [
        { topicId: slugToId.get(item.primaryTopicSlug)!, isPrimary: true },
        ...item.secondaryTopicSlugs.map((slug) => ({
          topicId: slugToId.get(slug)!,
          isPrimary: false,
        })),
      ];

      await this.questionRepo.replaceQuestionTopics(question.id, {
        topics,
        competencyCode: item.competencyCode,
        skillCode: item.skillCode,
        difficulty: item.difficulty,
      });

      questionsUpdated++;
    }

    return {
      report,
      questionsUpdated,
      questionsMissingInDb,
    };
  }
}
