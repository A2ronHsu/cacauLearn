import { BookOpen, Network, CheckCircle2 } from "lucide-react";

export default function Home() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-16">
      <header className="text-center mb-12">
        <h1 className="text-4xl font-extrabold text-amber-900 tracking-tight sm:text-5xl">
          CacauLearn
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Plataforma de aprendizagem baseada em grafo de conceitos para o ENEM
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="p-6 bg-white rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-3 text-amber-700">
            <BookOpen className="w-6 h-6" />
            <h2 className="text-xl font-bold">Fase 1: Banco de Questões (QBank)</h2>
          </div>
          <p className="text-slate-600 text-sm leading-relaxed mb-4">
            Resolução de questões com suporte a fórmulas matemáticas e científicas via LaTeX,
            comentários pedagógicos passo a passo e gabaritos comentados.
          </p>
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-md w-fit">
              <CheckCircle2 className="w-4 h-4" /> Pronto para uso
            </div>
            <a
              href="/questoes"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-amber-800 hover:bg-amber-900 px-4 py-2 rounded-lg transition-colors"
            >
              Acessar Questões →
            </a>
          </div>
        </div>

        <div className="p-6 bg-white rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-3 text-amber-700">
            <Network className="w-6 h-6" />
            <h2 className="text-xl font-bold">Fase 2: Grafo de Conhecimento</h2>
          </div>
          <p className="text-slate-600 text-sm leading-relaxed mb-4">
            Conexão entre tópicos e pré-requisitos fundamentais para trilhas de aprendizado
            personalizadas e diagnóstico de lacunas conceituais.
          </p>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-md w-fit">
            Arquitetura desacoplada (ADR-0003)
          </div>
        </div>
      </div>
    </main>
  );
}
