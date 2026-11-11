import { z } from "zod";
import type { IGraphRepository } from "../repositories/interfaces/graph.repository.interface.js";
import type {
  ConceptNeighborhood,
  CreateTopicEdgeDTO,
  CreateTopicNodeDTO,
  ExamArea,
  RelationType,
  TopicNode,
} from "../types/domain.js";

const slugSchema = z
  .string()
  .min(2)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case");

export const TaxonomyDocumentSchema = z.object({
  area: z.enum(["CN", "CH", "LC", "MT"]),
  discipline: z.string().min(1),
  source: z.string().min(1),
  rootNode: z.object({
    slug: slugSchema,
    name: z.string().min(1),
    level: z.number().int().min(1).max(3).default(1),
    description: z.string().optional(),
  }),
  axes: z
    .array(
      z.object({
        slug: slugSchema,
        name: z.string().min(1),
        level: z.number().int().min(1).max(3).default(1),
        inepReference: z.string().min(1),
        description: z.string().optional(),
      })
    )
    .min(1),
  concepts: z
    .array(
      z.object({
        slug: slugSchema,
        name: z.string().min(1),
        axisSlug: slugSchema,
        level: z.number().int().min(1).max(3),
        inepSlice: z.string().min(1),
        description: z.string().optional(),
        prerequisites: z.array(slugSchema).default([]),
        related: z.array(slugSchema).default([]),
      })
    )
    .min(1),
});

export type TaxonomyDocument = z.infer<typeof TaxonomyDocumentSchema>;

export interface SymbolicEdge {
  sourceSlug: string;
  targetSlug: string;
  relationType: RelationType;
  weight?: number;
}

export interface CompiledTaxonomy {
  nodes: CreateTopicNodeDTO[];
  edges: SymbolicEdge[];
  maxPrerequisiteDepth: number;
}

export interface SeedTaxonomyResult {
  area: ExamArea;
  discipline: string;
  nodesUpserted: number;
  subconceptEdges: number;
  prerequisiteEdges: number;
  relatedEdges: number;
  staleEdgesPruned: number;
  maxPrerequisiteDepth: number;
}

/**
 * Validates that a set of directed edges contains no cycles using Kahn's algorithm,
 * and returns the longest directed path depth (0 if no edges).
 */
export function verifyDirectedAcyclicGraph(
  nodeSlugs: string[],
  directedEdges: Array<{ sourceSlug: string; targetSlug: string }>,
  label: string
): number {
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  const longestDepth = new Map<string, number>();

  for (const slug of nodeSlugs) {
    inDegree.set(slug, 0);
    adjacency.set(slug, []);
    longestDepth.set(slug, 0);
  }

  for (const { sourceSlug, targetSlug } of directedEdges) {
    if (sourceSlug === targetSlug) {
      throw new Error(`[${label}] Self-loop detected on slug "${sourceSlug}".`);
    }
    adjacency.get(sourceSlug)!.push(targetSlug);
    inDegree.set(targetSlug, (inDegree.get(targetSlug) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [slug, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(slug);
    }
  }

  let visited = 0;
  let maxDepth = 0;

  while (queue.length > 0) {
    const current = queue.shift()!;
    visited++;
    const currentDepth = longestDepth.get(current) ?? 0;
    if (currentDepth > maxDepth) {
      maxDepth = currentDepth;
    }

    for (const neighbor of adjacency.get(current) ?? []) {
      const nextDepth = currentDepth + 1;
      if (nextDepth > (longestDepth.get(neighbor) ?? 0)) {
        longestDepth.set(neighbor, nextDepth);
      }

      const remaining = (inDegree.get(neighbor) ?? 0) - 1;
      inDegree.set(neighbor, remaining);
      if (remaining === 0) {
        queue.push(neighbor);
      }
    }
  }

  if (visited !== nodeSlugs.length) {
    const cycleNodes = Array.from(inDegree.entries())
      .filter(([, deg]) => deg > 0)
      .map(([slug]) => slug);
    throw new Error(
      `[${label}] Cycle detected! Nodes involved in or blocked by cycle: ${cycleNodes.join(", ")}`
    );
  }

  return maxDepth;
}

/**
 * Pure validator & compiler that checks referential integrity, deduplicates edges,
 * and proves DAG acyclicity before any database write occurs.
 */
export function validateAndCompileTaxonomy(rawDoc: unknown): {
  doc: TaxonomyDocument;
  compiled: CompiledTaxonomy;
} {
  const doc = TaxonomyDocumentSchema.parse(rawDoc);

  const nodes: CreateTopicNodeDTO[] = [];
  const allSlugs = new Set<string>();
  const axisSlugs = new Set<string>();

  const registerNode = (dto: CreateTopicNodeDTO) => {
    if (allSlugs.has(dto.slug)) {
      throw new Error(`Duplicate topic slug "${dto.slug}" in taxonomy document.`);
    }
    allSlugs.add(dto.slug);
    nodes.push(dto);
  };

  registerNode({
    slug: doc.rootNode.slug,
    name: doc.rootNode.name,
    description: doc.rootNode.description,
    area: doc.area,
    discipline: doc.discipline,
    level: doc.rootNode.level,
  });

  for (const axis of doc.axes) {
    registerNode({
      slug: axis.slug,
      name: axis.name,
      description: axis.description,
      area: doc.area,
      discipline: doc.discipline,
      level: axis.level,
    });
    axisSlugs.add(axis.slug);
  }

  for (const concept of doc.concepts) {
    if (!axisSlugs.has(concept.axisSlug)) {
      throw new Error(
        `Concept "${concept.slug}" references unknown axisSlug "${concept.axisSlug}".`
      );
    }
    registerNode({
      slug: concept.slug,
      name: concept.name,
      description: concept.description,
      area: doc.area,
      discipline: doc.discipline,
      level: concept.level,
    });
  }

  const subconceptEdges: SymbolicEdge[] = [];
  const prerequisiteEdges: SymbolicEdge[] = [];
  const relatedEdgeKeys = new Set<string>();
  const relatedEdges: SymbolicEdge[] = [];
  const prereqKeys = new Set<string>();

  // 1. Axes -> Root (SUBCONCEPT_OF)
  for (const axis of doc.axes) {
    subconceptEdges.push({
      sourceSlug: axis.slug,
      targetSlug: doc.rootNode.slug,
      relationType: "SUBCONCEPT_OF",
    });
  }

  // 2. Concepts -> Axis (SUBCONCEPT_OF), Prerequisites, and Related
  for (const concept of doc.concepts) {
    subconceptEdges.push({
      sourceSlug: concept.slug,
      targetSlug: concept.axisSlug,
      relationType: "SUBCONCEPT_OF",
    });

    for (const prereqSlug of concept.prerequisites) {
      if (!allSlugs.has(prereqSlug)) {
        throw new Error(
          `Concept "${concept.slug}" lists unknown prerequisite "${prereqSlug}".`
        );
      }
      const key = `${prereqSlug}->${concept.slug}`;
      if (!prereqKeys.has(key)) {
        prereqKeys.add(key);
        prerequisiteEdges.push({
          sourceSlug: prereqSlug,
          targetSlug: concept.slug,
          relationType: "PREREQUISITE_OF",
        });
      }
    }

    for (const relatedSlug of concept.related) {
      if (!allSlugs.has(relatedSlug)) {
        throw new Error(
          `Concept "${concept.slug}" lists unknown related topic "${relatedSlug}".`
        );
      }
      if (relatedSlug === concept.slug) {
        throw new Error(`Concept "${concept.slug}" cannot be RELATED_TO itself.`);
      }
      const [firstSlug, secondSlug] =
        concept.slug < relatedSlug
          ? [concept.slug, relatedSlug]
          : [relatedSlug, concept.slug];
      const key = `${firstSlug}<->${secondSlug}`;
      if (!relatedEdgeKeys.has(key)) {
        relatedEdgeKeys.add(key);
        relatedEdges.push({
          sourceSlug: firstSlug,
          targetSlug: secondSlug,
          relationType: "RELATED_TO",
        });
      }
    }
  }

  const slugList = Array.from(allSlugs);
  verifyDirectedAcyclicGraph(slugList, subconceptEdges, "SUBCONCEPT_OF");
  const maxPrerequisiteDepth = verifyDirectedAcyclicGraph(
    slugList,
    prerequisiteEdges,
    "PREREQUISITE_OF"
  );

  return {
    doc,
    compiled: {
      nodes,
      edges: [...subconceptEdges, ...prerequisiteEdges, ...relatedEdges],
      maxPrerequisiteDepth,
    },
  };
}

export class GraphService {
  constructor(private readonly graphRepo: IGraphRepository) {}

  async listTopics(filters?: { area?: ExamArea; discipline?: string }): Promise<TopicNode[]> {
    return this.graphRepo.findTopics(filters);
  }

  async getTopicBySlug(slug: string): Promise<TopicNode | null> {
    return this.graphRepo.findTopicBySlug(slug);
  }

  async getNeighborhood(topicId: string): Promise<ConceptNeighborhood | null> {
    return this.graphRepo.getConceptNeighborhood(topicId);
  }

  async getPrerequisiteTree(topicId: string, maxDepth: number = 4): Promise<TopicNode[]> {
    return this.graphRepo.getPrerequisiteTree(topicId, maxDepth);
  }

  /**
   * Validates a taxonomy document (including DAG cycle checks) and idempotently
   * seeds all TopicNodes and TopicEdges into the underlying graph repository.
   */
  async seedTaxonomy(rawDoc: unknown): Promise<SeedTaxonomyResult> {
    const { doc, compiled } = validateAndCompileTaxonomy(rawDoc);

    const slugToId = new Map<string, string>();
    for (const nodeDto of compiled.nodes) {
      const saved = await this.graphRepo.upsertTopic(nodeDto);
      slugToId.set(saved.slug, saved.id);
    }

    let subconceptEdges = 0;
    let prerequisiteEdges = 0;
    let relatedEdges = 0;
    const seededEdges: Pick<
      CreateTopicEdgeDTO,
      "sourceTopicId" | "targetTopicId" | "relationType"
    >[] = [];

    for (const edge of compiled.edges) {
      const sourceTopicId = slugToId.get(edge.sourceSlug);
      const targetTopicId = slugToId.get(edge.targetSlug);
      if (!sourceTopicId || !targetTopicId) {
        throw new Error(
          `Failed to resolve UUIDs for edge ${edge.sourceSlug} -> ${edge.targetSlug}`
        );
      }

      await this.graphRepo.upsertEdge({
        sourceTopicId,
        targetTopicId,
        relationType: edge.relationType,
        weight: edge.weight ?? 1.0,
      });
      seededEdges.push({ sourceTopicId, targetTopicId, relationType: edge.relationType });

      if (edge.relationType === "SUBCONCEPT_OF") subconceptEdges++;
      else if (edge.relationType === "PREREQUISITE_OF") prerequisiteEdges++;
      else if (edge.relationType === "RELATED_TO") relatedEdges++;
    }

    // Remove edges previously seeded from this taxonomy's nodes that are no longer declared,
    // so the database graph always mirrors the JSON source of truth.
    const staleEdgesPruned = await this.graphRepo.pruneEdgesFromSources(
      [...slugToId.values()],
      seededEdges
    );

    return {
      area: doc.area,
      discipline: doc.discipline,
      nodesUpserted: compiled.nodes.length,
      subconceptEdges,
      prerequisiteEdges,
      relatedEdges,
      staleEdgesPruned,
      maxPrerequisiteDepth: compiled.maxPrerequisiteDepth,
    };
  }
}
