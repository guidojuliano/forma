import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Loader2,
  MessageSquare,
  SendHorizontal,
  Sparkles,
  Trash2
} from 'lucide-react';
import type { AIReport, ChatMessage, CheckIn, UserProfile } from '../types/domain';
import { formatWeight } from '../services/analytics';

interface CoachViewProps {
  profile: UserProfile;
  checkinsAsc: CheckIn[];
  messages: ChatMessage[];
  reports: AIReport[];
  onSendMessage: (text: string) => Promise<void>;
  onClearChat: () => Promise<void>;
}

const QUICK_PROMPTS = [
  'Analizá mi última semana de progreso',
  '¿Creés que estoy en estancamiento?',
  '¿Cómo viene mi relación peso vs. cintura?',
  '¿Qué 2 ajustes me recomendás ahora?'
];

export function CoachView({
  profile,
  checkinsAsc,
  messages,
  reports,
  onSendMessage,
  onClearChat
}: CoachViewProps) {
  const [subTab, setSubTab] = useState<'chat' | 'reports'>('chat');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const sendText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;
    setError(null);
    setInput('');
    setSending(true);
    try {
      await onSendMessage(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al consultar con tu Coach.');
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const latest = checkinsAsc[checkinsAsc.length - 1];

  return (
    <div className="px-5 pt-1 pb-28 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div
          className="inline-flex items-center p-1 rounded-full"
          style={{ backgroundColor: 'var(--color-paper-2)', border: '1px solid var(--color-rule)' }}
          role="tablist"
          aria-label="Secciones del Coach"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'chat'}
            onClick={() => setSubTab('chat')}
            className="pressable inline-flex items-center gap-1.5 px-4 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer border-0"
            style={{
              backgroundColor: subTab === 'chat' ? 'var(--color-accent)' : 'transparent',
              color: subTab === 'chat' ? 'var(--color-accent-ink)' : 'var(--color-ink-2)'
            }}
          >
            <MessageSquare size={14} aria-hidden="true" />
            <span>Chat Coach</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'reports'}
            onClick={() => setSubTab('reports')}
            className="pressable inline-flex items-center gap-1.5 px-4 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer border-0"
            style={{
              backgroundColor: subTab === 'reports' ? 'var(--color-accent)' : 'transparent',
              color: subTab === 'reports' ? 'var(--color-accent-ink)' : 'var(--color-ink-2)'
            }}
          >
            <FileText size={14} aria-hidden="true" />
            <span>Informes ({reports.length})</span>
          </button>
        </div>

        {subTab === 'chat' && messages.length > 0 && (
          <button
            type="button"
            onClick={() => void onClearChat()}
            className="pressable inline-flex items-center gap-1 text-xs font-medium px-2.5 min-h-[34px] rounded-full cursor-pointer bg-transparent border-0"
            style={{ color: 'var(--color-muted)' }}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Limpiar</span>
          </button>
        )}
      </div>

      {subTab === 'chat' ? (
        <div className="flex flex-col gap-3">
          <div
            className="rounded-2xl px-3.5 py-2.5 text-xs flex items-center gap-2"
            style={{
              backgroundColor: 'var(--color-paper-2)',
              border: '1px solid var(--color-rule)',
              color: 'var(--color-ink-2)'
            }}
          >
            <Sparkles size={13} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
            <span className="truncate">
              Seguimiento basado en tus {checkinsAsc.length}{' '}
              {checkinsAsc.length === 1 ? 'registro' : 'registros'}
              {latest ? ` (${formatWeight(latest.weightKg, profile.units)})` : ''}
            </span>
          </div>

          <div className="flex flex-col gap-3 min-h-[240px]">
            {messages.length === 0 ? (
              <div
                className="rounded-3xl p-5 flex flex-col gap-3"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  border: '1px solid var(--color-rule)'
                }}
              >
                <h2 className="font-display font-bold text-lg">Preguntale a tu Coach</h2>
                <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
                  Tiene en cuenta todo tu historial de peso, medidas y objetivo. Elegí una pregunta rápida o escribí la tuya:
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendText(q)}
                      className="pressable text-left text-xs font-semibold px-3.5 py-2 rounded-2xl cursor-pointer"
                      style={{
                        backgroundColor: 'var(--color-paper-3)',
                        color: 'var(--color-ink)',
                        border: '1px solid var(--color-rule-strong)'
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className="max-w-[88%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed"
                      style={{
                        backgroundColor: isUser ? 'var(--color-accent)' : 'var(--color-paper-2)',
                        color: isUser ? 'var(--color-accent-ink)' : 'var(--color-ink)',
                        border: isUser ? 'none' : '1px solid var(--color-rule)'
                      }}
                    >
                      {m.text}
                    </div>
                  </motion.div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div
                  className="rounded-2xl px-4 py-3 text-sm inline-flex items-center gap-2"
                  style={{
                    backgroundColor: 'var(--color-paper-2)',
                    border: '1px solid var(--color-rule)',
                    color: 'var(--color-ink-2)'
                  }}
                >
                  <Loader2 size={15} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
                  <span>Analizando tu progreso…</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl text-xs font-medium"
              style={{
                backgroundColor: 'var(--color-danger-soft)',
                color: 'var(--color-danger)',
                border: '1px solid var(--color-danger)'
              }}
            >
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendText(input);
            }}
            className="flex items-center gap-2 pt-1"
          >
            <label htmlFor="coach-input" className="sr-only">
              Escribí tu consulta para tu Coach
            </label>
            <input
              id="coach-input"
              name="coachMessage"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              placeholder="Ej. ¿Bajo un poco calorías o mantengo?"
              className="field-input flex-1 rounded-full px-4"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Enviar mensaje"
              className="pressable w-11 h-11 p-0 shrink-0 rounded-full flex items-center justify-center border-0 cursor-pointer"
              style={{
                backgroundColor:
                  sending || !input.trim() ? 'var(--color-paper-3)' : 'var(--color-accent)',
                color:
                  sending || !input.trim() ? 'var(--color-ink-2)' : 'var(--color-accent-ink)'
              }}
            >
              <SendHorizontal size={18} aria-hidden="true" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.length === 0 ? (
            <div
              className="rounded-3xl p-6 text-center"
              style={{
                backgroundColor: 'var(--color-paper-2)',
                border: '1px solid var(--color-rule)'
              }}
            >
              <p className="font-display font-bold text-base">Todavía no tenés informes</p>
              <p className="text-sm mt-1" style={{ color: 'var(--color-ink-2)' }}>
                Cuando generes un resumen en Progreso o un análisis en Fotos, va a quedar guardado acá.
              </p>
            </div>
          ) : (
            reports.map((rep) => (
              <article
                key={rep.id}
                className="rounded-2xl p-4 flex flex-col gap-2"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  border: '1px solid var(--color-rule)'
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                    {rep.type === 'trend'
                      ? 'Análisis de tendencia'
                      : rep.type === 'comparison'
                        ? 'Comparación visual'
                        : 'Análisis de foto'}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    {new Date(rep.createdAt).toLocaleDateString('es-AR')}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base">
                  {rep.trendData?.headline ?? rep.photoData?.headline ?? rep.title}
                </h3>
                <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
                  {rep.trendData?.summary ?? rep.photoData?.dataCoherence}
                </p>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
