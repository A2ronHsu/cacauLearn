"use client";

import React, { useState } from "react";
import { FormattedText } from "@/components/math/formatted-text";
import { RichContent } from "@/components/questions/rich-content";
import type { Question, AlternativeLetter } from "@/types/domain";
import { CheckCircle2, XCircle, HelpCircle, Loader2, Eye } from "lucide-react";

interface QuestionCardProps {
  question: Question;
  indexNumber?: number;
}

interface AnswerResponse {
  isCorrect: boolean;
  correctLetter: AlternativeLetter;
  explanation: string | null;
  selectedAlternativeId: string;
}

const AREA_LABELS: Record<string, string> = {
  CN: "Ciências da Natureza",
  CH: "Ciências Humanas",
  LC: "Linguagens e Códigos",
  MT: "Matemática",
};

export function QuestionCard({ question, indexNumber }: QuestionCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wrongAttemptIds, setWrongAttemptIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<AnswerResponse | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAnswerRevealed = Boolean(result && (result.isCorrect || showAnswer));

  const handleSubmit = async () => {
    if (!selectedId || isSubmitting || wrongAttemptIds.includes(selectedId)) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/questions/${question.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedAlternativeId: selectedId }),
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Falha ao enviar resposta");
      }

      setShowAnswer(false);
      setResult(json.data);
      if (!json.data.isCorrect) {
        setWrongAttemptIds((prev) =>
          prev.includes(selectedId) ? prev : [...prev, selectedId]
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <article className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 transition-all">
      {/* Question Header / Meta (Spoiler-Free) */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4 text-xs font-medium text-slate-500">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded">
            ENEM {question.year}
          </span>
          <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded">
            Questão {question.originalNumber ?? indexNumber ?? ""}
          </span>
          <span className="text-slate-600">
            {AREA_LABELS[question.area] ?? question.area}
          </span>
        </div>

        {question.discipline && (
          <span className="text-amber-800 font-semibold">{question.discipline}</span>
        )}
      </header>

      {/* Context / Support Text (if present) */}
      {question.context && (
        <div className="bg-slate-50 p-4 rounded-lg border-l-4 border-amber-600 text-slate-700 text-sm mb-4">
          <FormattedText content={question.context} />
        </div>
      )}

      {/* Main Statement (Enunciado) & Figures */}
      <div className="text-slate-900 text-base leading-relaxed mb-6 font-normal">
        <RichContent content={question.statement} images={question.images} />
      </div>

      {/* Alternatives */}
      <div className="space-y-3 mb-6">
        {question.alternatives.map((alt) => {
          const isSelected = selectedId === alt.id;
          const isWrongTried = wrongAttemptIds.includes(alt.id);
          const isThisCorrect =
            isAnswerRevealed && result && alt.letter === result.correctLetter;

          let borderClass = "border-slate-200 hover:border-slate-300 hover:bg-slate-50";
          let badgeClass = "bg-slate-100 text-slate-700";

          if (isThisCorrect) {
            borderClass = "border-emerald-500 bg-emerald-50/50";
            badgeClass = "bg-emerald-600 text-white font-bold";
          } else if (isWrongTried) {
            borderClass = "border-rose-400 bg-rose-50/50";
            badgeClass = "bg-rose-600 text-white font-bold";
          } else if (isAnswerRevealed) {
            borderClass = "border-slate-100 opacity-60";
          } else if (isSelected) {
            borderClass = "border-amber-600 bg-amber-50/40 ring-1 ring-amber-600";
            badgeClass = "bg-amber-700 text-white font-bold";
          }

          const isOptionDisabled = isAnswerRevealed || isSubmitting || isWrongTried;

          return (
            <div
              key={alt.id}
              role="button"
              tabIndex={isOptionDisabled ? -1 : 0}
              aria-disabled={isOptionDisabled}
              aria-pressed={isSelected}
              onClick={() => {
                if (!isOptionDisabled) setSelectedId(alt.id);
              }}
              onKeyDown={(e) => {
                if (!isOptionDisabled && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  setSelectedId(alt.id);
                }
              }}
              className={`w-full text-left p-3.5 rounded-lg border transition-all flex items-start gap-3.5 ${
                isOptionDisabled ? "cursor-default" : "cursor-pointer"
              } ${borderClass}`}
            >
              <span
                className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${badgeClass}`}
              >
                {alt.letter}
              </span>
              <div className="flex-1 pt-0.5 text-sm">
                <RichContent
                  content={alt.text}
                  images={alt.images}
                  allowInteractiveDisclosure={false}
                />
              </div>
            </div>
          );
        })}

        {/* Sighted-user audiodescription disclosure when alternatives contain images */}
        {question.alternatives.some((alt) =>
          alt.images?.some((img) => Boolean(img.description))
        ) && (
          <details className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 cursor-pointer">
            <summary className="font-medium text-amber-800 hover:text-amber-900 select-none">
              Ver audiodescrição das alternativas
            </summary>
            <ul aria-hidden="true" className="mt-2 space-y-2">
              {question.alternatives.map((alt) =>
                alt.images
                  ?.filter((img) => Boolean(img.description))
                  .map((img) => (
                    <li
                      key={img.id}
                      className="p-2 bg-white rounded border border-slate-100 leading-normal"
                    >
                      <strong className="text-slate-800">Alternativa {alt.letter}:</strong>{" "}
                      {img.description}
                    </li>
                  ))
              )}
            </ul>
          </details>
        )}
      </div>

      {/* Submission Action & Feedback */}
      <div className="pt-2 border-t border-slate-100">
        {!isAnswerRevealed ? (
          <div className="space-y-3">
            {result && !result.isCorrect && (
              <div className="flex items-center gap-2 font-bold text-rose-700 text-sm">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>
                  Você errou. Selecione outra alternativa para tentar novamente ou veja a resposta.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {selectedId && !wrongAttemptIds.includes(selectedId)
                  ? "Opção selecionada"
                  : "Selecione uma alternativa"}
              </span>

              <div className="flex items-center gap-2">
                {result && !result.isCorrect && (
                  <button
                    type="button"
                    onClick={() => setShowAnswer(true)}
                    className="px-4 py-2.5 rounded-lg font-semibold text-xs border border-amber-700 text-amber-800 hover:bg-amber-50 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Mostrar Resposta
                  </button>
                )}

                <button
                  type="button"
                  disabled={
                    !selectedId ||
                    wrongAttemptIds.includes(selectedId) ||
                    isSubmitting
                  }
                  onClick={handleSubmit}
                  className="px-5 py-2.5 rounded-lg font-semibold text-sm bg-amber-700 hover:bg-amber-800 disabled:opacity-50 disabled:hover:bg-amber-700 text-white shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Verificando...
                    </>
                  ) : (
                    "Responder"
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg p-4 transition-all">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2 font-bold">
                {result?.isCorrect ? (
                  <div className="flex items-center gap-2 text-emerald-700">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>Parabéns, você acertou! (Gabarito: {result.correctLetter})</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-rose-700">
                    <XCircle className="w-5 h-5 shrink-0" />
                    <span>
                      Você errou. A alternativa correta é a {result?.correctLetter}.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {result?.explanation && (
              <div className="mt-3 p-3 bg-slate-50 rounded-md border border-slate-200 text-xs text-slate-700">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 mb-1">
                  <HelpCircle className="w-4 h-4 text-amber-700" />
                  <span>Comentário Pedagógico:</span>
                </div>
                <FormattedText content={result.explanation} />
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="mt-2 text-xs text-rose-600 font-medium">{error}</p>
        )}
      </div>
    </article>
  );
}
