import { NextResponse } from "next/server";
import { z } from "zod";
import { graphService } from "@/services/index";

const paramsSchema = z.object({
  id: z.string().uuid("ID de conceito inválido"),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const rawParams = await context.params;
    const parsed = paramsSchema.safeParse(rawParams);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "ID de conceito inválido", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const neighborhood = await graphService.getNeighborhood(parsed.data.id);

    if (!neighborhood) {
      return NextResponse.json(
        { error: "Conceito não encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: neighborhood });
  } catch (error) {
    console.error("Erro ao carregar vizinhança do conceito:", error);
    return NextResponse.json(
      { error: "Erro interno ao buscar grafo do conceito" },
      { status: 500 }
    );
  }
}
