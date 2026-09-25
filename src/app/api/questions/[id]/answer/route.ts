import { NextResponse } from "next/server";
import { z } from "zod";
import { questionService } from "@/services/index";

const submitSchema = z.object({
  selectedAlternativeId: z.string().uuid("ID de alternativa inválido"),
  userId: z.string().optional(),
  timeSpentSeconds: z.number().int().min(0).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = submitSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados de submissão inválidos", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const result = await questionService.submitAnswer({
      questionId: id,
      selectedAlternativeId: parsed.data.selectedAlternativeId,
      userId: parsed.data.userId,
      timeSpentSeconds: parsed.data.timeSpentSeconds,
    });

    return NextResponse.json({ data: result });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Erro desconhecido";
    console.error("Erro ao verificar resposta:", error);
    return NextResponse.json(
      { error: msg },
      { status: 400 }
    );
  }
}
