import { prisma } from "@/lib/prisma";
import type { IGraphRepository } from "../interfaces/graph.repository.interface.js";
import type {
  TopicNode,
  TopicEdge,
  ConceptNeighborhood,
  CreateTopicNodeDTO,
  CreateTopicEdgeDTO,
  ExamArea,
} from "../../types/domain.js";

export class PrismaGraphRepository implements IGraphRepository {
  async findTopicById(id: string): Promise<TopicNode | null> {
    return prisma.topicNode.findUnique({
      where: { id },
    });
  }

  async findTopicBySlug(slug: string): Promise<TopicNode | null> {
    return prisma.topicNode.findUnique({
      where: { slug },
    });
  }

  async findTopics(filters?: { area?: ExamArea; discipline?: string }): Promise<TopicNode[]> {
    return prisma.topicNode.findMany({
      where: {
        ...(filters?.area ? { area: filters.area } : {}),
        ...(filters?.discipline ? { discipline: filters.discipline } : {}),
      },
      orderBy: [{ level: "asc" }, { name: "asc" }],
    });
  }

  async createTopic(dto: CreateTopicNodeDTO): Promise<TopicNode> {
    return prisma.topicNode.create({
      data: {
        slug: dto.slug,
        name: dto.name,
        description: dto.description,
        area: dto.area,
        discipline: dto.discipline,
        level: dto.level ?? 1,
      },
    });
  }

  async upsertTopic(dto: CreateTopicNodeDTO): Promise<TopicNode> {
    return prisma.topicNode.upsert({
      where: { slug: dto.slug },
      create: {
        slug: dto.slug,
        name: dto.name,
        description: dto.description,
        area: dto.area,
        discipline: dto.discipline,
        level: dto.level ?? 1,
      },
      update: {
        name: dto.name,
        area: dto.area,
        discipline: dto.discipline,
        ...(dto.level !== undefined ? { level: dto.level } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      },
    });
  }

  async createEdge(dto: CreateTopicEdgeDTO): Promise<TopicEdge> {
    return prisma.topicEdge.create({
      data: {
        sourceTopicId: dto.sourceTopicId,
        targetTopicId: dto.targetTopicId,
        relationType: dto.relationType,
        weight: dto.weight ?? 1.0,
      },
    });
  }

  async upsertEdge(dto: CreateTopicEdgeDTO): Promise<TopicEdge> {
    return prisma.topicEdge.upsert({
      where: {
        sourceTopicId_targetTopicId_relationType: {
          sourceTopicId: dto.sourceTopicId,
          targetTopicId: dto.targetTopicId,
          relationType: dto.relationType,
        },
      },
      create: {
        sourceTopicId: dto.sourceTopicId,
        targetTopicId: dto.targetTopicId,
        relationType: dto.relationType,
        weight: dto.weight ?? 1.0,
      },
      update: {
        weight: dto.weight ?? 1.0,
      },
    });
  }

  async pruneEdgesFromSources(
    sourceTopicIds: string[],
    keep: Pick<CreateTopicEdgeDTO, "sourceTopicId" | "targetTopicId" | "relationType">[]
  ): Promise<number> {
    if (sourceTopicIds.length === 0) return 0;

    const keyOf = (e: { sourceTopicId: string; targetTopicId: string; relationType: string }) =>
      `${e.sourceTopicId}|${e.targetTopicId}|${e.relationType}`;
    const keepKeys = new Set(keep.map(keyOf));

    const existing = await prisma.topicEdge.findMany({
      where: { sourceTopicId: { in: sourceTopicIds } },
      select: { id: true, sourceTopicId: true, targetTopicId: true, relationType: true },
    });

    const staleIds = existing.filter((e) => !keepKeys.has(keyOf(e))).map((e) => e.id);
    if (staleIds.length === 0) return 0;

    const { count } = await prisma.topicEdge.deleteMany({ where: { id: { in: staleIds } } });
    return count;
  }

  async getPrerequisites(topicId: string): Promise<TopicNode[]> {
    // If Source is PREREQUISITE_OF Target, then Source must be mastered before Target
    const edges = await prisma.topicEdge.findMany({
      where: {
        targetTopicId: topicId,
        relationType: "PREREQUISITE_OF",
      },
      include: {
        sourceTopic: true,
      },
    });

    return edges.map((e) => e.sourceTopic);
  }

  async getSubconcepts(topicId: string): Promise<TopicNode[]> {
    // If Source is SUBCONCEPT_OF Target, Source is a child/subconcept of Target
    const edges = await prisma.topicEdge.findMany({
      where: {
        targetTopicId: topicId,
        relationType: "SUBCONCEPT_OF",
      },
      include: {
        sourceTopic: true,
      },
    });

    return edges.map((e) => e.sourceTopic);
  }

  async getRelatedConcepts(topicId: string): Promise<TopicNode[]> {
    const edges = await prisma.topicEdge.findMany({
      where: {
        relationType: "RELATED_TO",
        OR: [{ sourceTopicId: topicId }, { targetTopicId: topicId }],
      },
      include: {
        sourceTopic: true,
        targetTopic: true,
      },
    });

    return edges.map((e) => (e.sourceTopicId === topicId ? e.targetTopic : e.sourceTopic));
  }

  async getConceptNeighborhood(topicId: string): Promise<ConceptNeighborhood | null> {
    const node = await this.findTopicById(topicId);
    if (!node) return null;

    const [prerequisites, subconcepts, related] = await Promise.all([
      this.getPrerequisites(topicId),
      this.getSubconcepts(topicId),
      this.getRelatedConcepts(topicId),
    ]);

    return {
      node,
      prerequisites,
      subconcepts,
      related,
    };
  }

  async getPrerequisiteTree(topicId: string, maxDepth: number = 3): Promise<TopicNode[]> {
    // Traverse ancestors recursively using a PostgreSQL Recursive Common Table Expression (CTE)
    const result = await prisma.$queryRaw<TopicNode[]>`
      WITH RECURSIVE prereq_tree AS (
        -- Anchor member: direct prerequisites
        SELECT 
          t.id, t.slug, t.name, t.description, t.area, t.discipline, t.level, 
          t.created_at AS "createdAt", t.updated_at AS "updatedAt",
          1 AS depth
        FROM topic_nodes t
        JOIN topic_edges e ON e.source_topic_id = t.id
        WHERE e.target_topic_id = ${topicId}
          AND e.relation_type = 'PREREQUISITE_OF'

        UNION

        -- Recursive member: prerequisites of prerequisites
        SELECT 
          t.id, t.slug, t.name, t.description, t.area, t.discipline, t.level, 
          t.created_at AS "createdAt", t.updated_at AS "updatedAt",
          p.depth + 1 AS depth
        FROM topic_nodes t
        JOIN topic_edges e ON e.source_topic_id = t.id
        JOIN prereq_tree p ON e.target_topic_id = p.id
        WHERE e.relation_type = 'PREREQUISITE_OF'
          AND p.depth < ${maxDepth}
      )
      SELECT DISTINCT id, slug, name, description, area, discipline, level, "createdAt", "updatedAt"
      FROM prereq_tree;
    `;

    return result;
  }
}
