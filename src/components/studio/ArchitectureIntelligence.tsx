import { useEffect, useRef, useState } from 'react';
import { BrainCircuit, ExternalLink, Globe, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Textarea } from '../ui/input';
import { useAuth } from '../../context/AuthContext';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';

interface ResearchPollResult {
  interactionId: string;
  status: string;
  reportText: string;
  thoughts: string[];
  searches: string[];
  citations: Array<{ title: string; url: string }>;
  error?: unknown;
}

export function ArchitectureIntelligence() {
  const { config } = useStorefrontConfig();
  const { getFreshIdToken } = useAuth();

  // High-Thinking Architecture Advisor (gemini-4-carbon, ThinkingLevel.HIGH)
  const [thinkPrompt, setThinkPrompt] = useState(
    'Design the optimal Cloud Firestore collection structure and Security Rules strategy for Phase 02 of VEYORA so Admin CMS edits propagate safely to the storefront.',
  );
  const [thinkLoading, setThinkLoading] = useState(false);
  const [thinkError, setThinkError] = useState<string | null>(null);
  const [thinkAnswer, setThinkAnswer] = useState<string | null>(null);

  // Autonomous Deep Research Agent (deep-research-preview-04-2026)
  const [researchPrompt, setResearchPrompt] = useState(
    'Research Indian luxury and contemporary multi-category D2C e-commerce benchmarks (fashion expanding to homeware), GST compliance norms, and Razorpay/UPI checkout conversion practices.',
  );
  const [researchStatus, setResearchStatus] = useState<
    'idle' | 'starting' | 'in_progress' | 'completed' | 'failed'
  >('idle');
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchData, setResearchData] = useState<ResearchPollResult | null>(null);

  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  const handleThinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setThinkError(null);
    if (thinkPrompt.trim().length < 5) {
      setThinkError('Enter a technical question of at least 5 characters.');
      return;
    }

    setThinkLoading(true);
    try {
      const idToken = await getFreshIdToken();
      if (!idToken) {
        setThinkError('Admin authentication required before invoking advisor.');
        return;
      }
      const contextSummary = `Brand: ${config.brand.name} (${config.brand.tagline}). Currency: ${config.brand.currency}. Planned integrations: ${config.integrations.map((i) => i.name).join(', ')}.`;
      const res = await fetch('/api/ai/think', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ prompt: thinkPrompt.trim(), contextSummary }),
      });
      const data = await res.json();
      if (!res.ok) {
        setThinkError(data.error ?? 'Failed to run high-thinking analysis.');
        return;
      }
      setThinkAnswer(data.answer ?? '');
    } catch {
      setThinkError('Network error while contacting the high-thinking advisor endpoint.');
    } finally {
      setThinkLoading(false);
    }
  };

  const pollResearch = async (interactionId: string) => {
    try {
      const idToken = await getFreshIdToken();
      if (!idToken) {
        setResearchStatus('failed');
        setResearchError('Admin authentication expired.');
        return;
      }
      const res = await fetch(`/api/ai/research/${encodeURIComponent(interactionId)}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setResearchStatus('failed');
        setResearchError(data.error ?? 'Failed to fetch research progress.');
        return;
      }

      setResearchData(data as ResearchPollResult);

      if (data.status === 'completed') {
        setResearchStatus('completed');
      } else if (data.status === 'failed') {
        setResearchStatus('failed');
        setResearchError(
          typeof data.error === 'string' ? data.error : 'Deep research run failed.',
        );
      } else {
        setResearchStatus('in_progress');
        pollTimerRef.current = window.setTimeout(() => {
          void pollResearch(interactionId);
        }, 5000);
      }
    } catch {
      setResearchStatus('failed');
      setResearchError('Network error while polling deep research status.');
    }
  };

  const handleStartResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setResearchError(null);
    if (researchPrompt.trim().length < 8) {
      setResearchError('Enter a research brief of at least 8 characters.');
      return;
    }

    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
    }

    setResearchStatus('starting');
    setResearchData(null);

    try {
      const idToken = await getFreshIdToken();
      if (!idToken) {
        setResearchStatus('failed');
        setResearchError('Admin authentication required before launching deep research.');
        return;
      }
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ prompt: researchPrompt.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResearchStatus('failed');
        setResearchError(data.error ?? 'Failed to start deep research.');
        return;
      }

      setResearchStatus('in_progress');
      void pollResearch(data.interactionId);
    } catch {
      setResearchStatus('failed');
      setResearchError('Network error while starting deep research.');
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* High-Thinking Advisor */}
      <section className="border border-[#E2DDD3] bg-white p-6">
        <div className="flex items-start gap-3">
          <BrainCircuit className="mt-0.5 h-5 w-5 shrink-0 text-[#172B3A]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#172B3A]">
              High-Thinking Architecture Advisor
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5B6066]">
              Deep reasoning mode (Gemini 4 Carbon · High Thinking) for complex Firestore schemas,
              Indian tax logic, and multi-phase rollout planning.
            </p>
          </div>
        </div>

        <form onSubmit={handleThinkSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="high-thinking-prompt"
              className="mb-1.5 block text-xs font-medium text-[#172B3A]"
            >
              Architectural Question
            </label>
            <Textarea
              id="high-thinking-prompt"
              rows={3}
              value={thinkPrompt}
              onChange={(e) => setThinkPrompt(e.target.value)}
              placeholder="Ask a complex architectural or data-modeling question..."
            />
          </div>

          <Button type="submit" variant="primary" disabled={thinkLoading}>
            {thinkLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Reasoning
              </>
            ) : (
              'Run High-Thinking Analysis'
            )}
          </Button>

          {thinkError && (
            <div
              role="alert"
              className="border border-[#B89563] bg-[#F6F4EF] px-4 py-3 text-xs leading-relaxed text-[#172B3A]"
            >
              {thinkError}
            </div>
          )}
        </form>

        {thinkAnswer && (
          <div className="mt-6 border-t border-[#E2DDD3] pt-5">
            <p className="text-xs font-semibold text-[#9E7C4C]">Architectural Recommendation</p>
            <div className="mt-3 max-h-96 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#202326]">
              {thinkAnswer}
            </div>
          </div>
        )}
      </section>

      {/* Autonomous Deep Research */}
      <section className="border border-[#E2DDD3] bg-white p-6">
        <div className="flex items-start gap-3">
          <Globe className="mt-0.5 h-5 w-5 shrink-0 text-[#263D32]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#172B3A]">
              Autonomous Retail Deep Research
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5B6066]">
              Multi-step web research via the Gemini Interactions API showing live reasoning steps,
              search queries, and cited findings for Indian retail expansion.
            </p>
          </div>
        </div>

        <form onSubmit={handleStartResearch} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="deep-research-prompt"
              className="mb-1.5 block text-xs font-medium text-[#172B3A]"
            >
              Market & Domain Research Brief
            </label>
            <Textarea
              id="deep-research-prompt"
              rows={3}
              value={researchPrompt}
              onChange={(e) => setResearchPrompt(e.target.value)}
              placeholder="Specify an Indian e-commerce, compliance, or category benchmark topic..."
            />
          </div>

          <Button
            type="submit"
            variant="forest"
            disabled={researchStatus === 'starting' || researchStatus === 'in_progress'}
          >
            {researchStatus === 'starting' || researchStatus === 'in_progress' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Researching Web Sources
              </>
            ) : (
              'Launch Deep Research'
            )}
          </Button>

          {researchError && (
            <div
              role="alert"
              className="border border-[#B89563] bg-[#F6F4EF] px-4 py-3 text-xs leading-relaxed text-[#172B3A]"
            >
              {researchError}
            </div>
          )}
        </form>

        {researchData && (
          <div className="mt-6 space-y-4 border-t border-[#E2DDD3] pt-5">
            <div className="flex items-center justify-between text-xs text-[#5B6066]">
              <span>Status: {researchData.status}</span>
              <span className="font-mono-tabular">
                {researchData.searches.length} searches · {researchData.citations.length} citations
              </span>
            </div>

            {researchData.thoughts.length > 0 && (
              <div className="bg-[#F6F4EF] p-3.5">
                <p className="text-xs font-semibold text-[#172B3A]">Live Research Progress</p>
                <ul className="mt-2 space-y-1.5 text-xs text-[#5B6066]">
                  {researchData.thoughts.slice(-4).map((thought, index) => (
                    <li key={index}>{thought}</li>
                  ))}
                </ul>
              </div>
            )}

            {researchData.reportText && (
              <div className="max-h-80 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#202326]">
                {researchData.reportText}
              </div>
            )}

            {researchData.citations.length > 0 && (
              <div className="border-t border-[#E2DDD3] pt-3">
                <p className="text-xs font-semibold text-[#9E7C4C]">Cited Sources</p>
                <ul className="mt-2 space-y-1.5">
                  {researchData.citations.slice(0, 8).map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-[#172B3A] underline underline-offset-4 hover:text-[#263D32]"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{source.title}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
