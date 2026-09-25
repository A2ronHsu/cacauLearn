import { NextResponse } from "next/server";
import { z } from "zod";
import { questionService } from "@/services/index";

const querySchema = z.object({
  area: z.enum(["CN", "CH", "LC", "MT"]).optional(),
  discipline: z.string().optional(),
  year: z.coerce.number().int().optional(),
  topicId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  offset: z.coerce.number().int().min(0).default(0),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse(Object.fromEntries(searchParams.entries()));

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parâmetros de consulta inválidos", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { questions, total } = await questionService.listQuestions(parsed.data);

    return NextResponse.json({
      data: questions,
      pagination: {
        total,
        limit: parsed.data.limit,
        offset: parsed.data.offset,
        hasMore: parsed.data.offset + parsed.data.limit < total,
      },
    });
  } catch (error) {
    console.error("Erro ao listar questões:", error);
    return NextResponse.json(
      { error: "Erro interno ao buscar questões" },
      { status: 500 }
    );
  }
}
