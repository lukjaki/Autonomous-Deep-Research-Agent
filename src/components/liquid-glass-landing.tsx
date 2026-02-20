"use client";

import { useState, useRef } from "react";
import type { CreateResearchJobResponse } from "@/lib/contracts/api";
import { ResearchProgress } from "@/components/research-progress";
import { ResearchLogsViewer } from "@/components/research-logs-viewer";

type Depth = "shallow" | "deep";
type BubbleState = "floating" | "expanding" | "form" | "researching";

export function LiquidGlassLanding() {
  const [bubbleState, setBubbleState] = useState<BubbleState>("floating");
  const [topic, setTopic] = useState("");
  const [depth, setDepth] = useState<Depth>("shallow");
  const [email, setEmail] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);

  const handleBubbleClick = () => {
    if (bubbleState === "floating") {
      setBubbleState("expanding");
      setTimeout(() => {
        setBubbleState("form");
      }, 600);
    }
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    setBubbleState("researching");
    setStatusMessage("Initializing research agent...");

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          depth,
          email: email || undefined,
          webhookUrl: webhookUrl || undefined
        })
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error || `Request failed (${response.status})`);
      }

      const data = (await response.json()) as CreateResearchJobResponse;
      setJobId(data.jobId);
      setStatusMessage("Research started successfully!");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to submit job");
      setBubbleState("form");
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleReset = () => {
    setBubbleState("floating");
    setJobId(null);
    setTopic("");
    setEmail("");
    setWebhookUrl("");
    setError(null);
    setStatusMessage("");
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      padding: '2rem',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Animated background elements */}
      <div style={{
        position: 'absolute',
        top: '10%',
        left: '10%',
        width: '300px',
        height: '300px',
        background: 'radial-gradient(circle, rgba(96, 165, 250, 0.15), transparent 70%)',
        borderRadius: '50%',
        filter: 'blur(60px)',
        animation: 'float 8s ease-in-out infinite',
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        bottom: '15%',
        right: '15%',
        width: '250px',
        height: '250px',
        background: 'radial-gradient(circle, rgba(129, 140, 248, 0.15), transparent 70%)',
        borderRadius: '50%',
        filter: 'blur(60px)',
        animation: 'float 10s ease-in-out infinite',
        animationDelay: '2s',
        pointerEvents: 'none'
      }} />

      {/* Main bubble container */}
      <div
        ref={bubbleRef}
        onClick={handleBubbleClick}
        style={{
          position: bubbleState === "floating" ? 'relative' : 'fixed',
          top: bubbleState === "floating" ? 'auto' : '50%',
          left: bubbleState === "floating" ? 'auto' : '50%',
          transform: bubbleState === "floating" 
            ? 'none' 
            : bubbleState === "expanding"
            ? 'translate(-50%, -50%) scale(1.2)'
            : 'translate(-50%, -50%) scale(1)',
          width: bubbleState === "floating" 
            ? '320px' 
            : bubbleState === "expanding"
            ? '380px'
            : bubbleState === "form"
            ? 'min(600px, 90vw)'
            : '420px',
          height: bubbleState === "floating" 
            ? '320px' 
            : bubbleState === "expanding"
            ? '380px'
            : 'auto',
          minHeight: bubbleState === "form" ? '400px' : bubbleState === "researching" ? '220px' : 'auto',
          background: bubbleState === "floating" || bubbleState === "expanding"
            ? 'radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.25), transparent 40%), radial-gradient(circle at 70% 70%, rgba(74, 158, 255, 0.15), transparent 60%), linear-gradient(145deg, #363b4e, #2d3142)'
            : 'linear-gradient(145deg, #2d3142, #252938)',
          border: bubbleState === "floating" || bubbleState === "expanding" 
            ? '2px solid rgba(0, 0, 0, 0.4)' 
            : '1px solid rgba(0, 0, 0, 0.4)',
          borderRadius: bubbleState === "floating" || bubbleState === "expanding" ? '50%' : '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: bubbleState === "floating" ? 'pointer' : 'default',
          transition: 'all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
          padding: bubbleState === "form" ? '2.5rem' : bubbleState === "researching" ? '2rem' : '2rem',
          zIndex: 10,
          boxShadow: bubbleState === "floating" || bubbleState === "expanding"
            ? 'inset -8px -8px 20px rgba(0, 0, 0, 0.4), inset 8px 8px 20px rgba(255, 255, 255, 0.05), 0 20px 40px rgba(0, 0, 0, 0.5), 0 10px 20px rgba(74, 158, 255, 0.2), 0 0 60px rgba(74, 158, 255, 0.15)'
            : 'inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 8px 16px rgba(0, 0, 0, 0.5), 0 16px 32px rgba(0, 0, 0, 0.8)',
        }}
        className={bubbleState === "floating" ? "floating-bubble" : ""}
      >
        {bubbleState === "floating" && (
          <div style={{ textAlign: 'center', userSelect: 'none', padding: '1rem' }}>
            <h2 style={{ 
              fontSize: '1.6rem', 
              fontWeight: '700', 
              margin: '0',
              lineHeight: '1.4',
              color: '#e8e9ed',
              textShadow: '0 2px 4px rgba(0, 0, 0, 0.5), 0 0 20px rgba(74, 158, 255, 0.3)',
              letterSpacing: '-0.01em'
            }}>
              {'What do you want to research today?'}
            </h2>
          </div>
        )}

        {bubbleState === "expanding" && (
          <div style={{ textAlign: 'center' }}>
            <div style={{
              width: '40px',
              height: '40px',
              border: '3px solid rgba(96, 165, 250, 0.3)',
              borderTop: '3px solid #60a5fa',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
            <style>{`
              @keyframes spin {
                to { transform: rotate(360deg); }
              }
            `}</style>
          </div>
        )}

        {bubbleState === "form" && (
          <div style={{ width: '100%' }}>
            <h2 style={{ 
              fontSize: '2rem', 
              fontWeight: '700', 
              margin: '0 0 0.5rem 0',
              color: '#e8e9ed',
              textShadow: '0 2px 4px rgba(0, 0, 0, 0.5), 0 1px 0 rgba(255, 255, 255, 0.1)',
              letterSpacing: '-0.02em'
            }}>
              {'Start Your Research'}
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '0.95rem' }}>
              {'Enter your research topic and let our AI agents gather comprehensive insights'}
            </p>
            
            <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label htmlFor="topic" style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: 'var(--text-secondary)'
                }}>
                  {'Research Topic'}
                </label>
                <input
                  id="topic"
                  required
                  minLength={5}
                  placeholder="e.g., Competitor analysis for Tidio in LATAM"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.875rem 1rem',
                    fontSize: '0.95rem'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label htmlFor="depth" style={{ 
                    display: 'block', 
                    marginBottom: '0.5rem',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    color: 'var(--text-secondary)'
                  }}>
                    {'Research Depth'}
                  </label>
                  <select 
                    id="depth" 
                    value={depth} 
                    onChange={(e) => setDepth(e.target.value as Depth)}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem'
                    }}
                  >
                    <option value="shallow">Shallow</option>
                    <option value="deep">Deep</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="email" style={{ 
                    display: 'block', 
                    marginBottom: '0.5rem',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    color: 'var(--text-secondary)'
                  }}>
                    {'Email (optional)'}
                  </label>
                  <input 
                    id="email" 
                    type="email" 
                    placeholder="you@company.com" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem'
                    }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="webhook" style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: 'var(--text-secondary)'
                }}>
                  {'Webhook URL (optional)'}
                </label>
                <input
                  id="webhook"
                  type="url"
                  placeholder="https://example.com/hooks/research"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.875rem 1rem'
                  }}
                />
              </div>

              {error && (
                <div style={{
                  padding: '0.75rem 1rem',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: '12px',
                  color: '#fca5a5',
                  fontSize: '0.875rem'
                }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  style={{
                    flex: 1,
                    padding: '0.875rem 1.5rem',
                    fontSize: '1rem',
                    fontWeight: '600'
                  }}
                >
                  {isSubmitting ? 'Starting Research...' : 'Start Research'}
                </button>
                <button 
                  type="button"
                  onClick={handleReset}
                  style={{
                    background: 'linear-gradient(180deg, #2d3142, #252938)',
                    border: '1px solid rgba(0, 0, 0, 0.5)',
                    padding: '0.875rem 1.5rem',
                    color: '#9da3b4',
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), inset 0 -1px 2px rgba(0, 0, 0, 0.2), 0 2px 4px rgba(0, 0, 0, 0.2)'
                  }}
                >
                  {'Cancel'}
                </button>
              </div>
            </form>
          </div>
        )}

        {bubbleState === "researching" && jobId && (
          <div style={{ width: '100%', textAlign: 'center' }}>
            <div style={{
              width: '60px',
              height: '60px',
              border: '4px solid rgba(74, 158, 255, 0.15)',
              borderTop: '4px solid #4a9eff',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1.5rem',
              boxShadow: '0 4px 12px rgba(74, 158, 255, 0.3), inset 0 0 8px rgba(0, 0, 0, 0.3)'
            }} />
            <h3 style={{ 
              fontSize: '1.5rem', 
              fontWeight: '600', 
              margin: '0 0 0.5rem 0',
              color: '#e8e9ed',
              textShadow: '0 2px 4px rgba(0, 0, 0, 0.5), 0 0 20px rgba(74, 158, 255, 0.3)'
            }}>
              {statusMessage || 'Research in progress...'}
            </h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
              {'AI agents are analyzing your topic'}
            </p>
            <button
              onClick={() => setIsDrawerOpen(true)}
              style={{
                background: 'linear-gradient(180deg, #2d3142, #252938)',
                border: '1px solid rgba(0, 0, 0, 0.5)',
                padding: '0.75rem 1.5rem',
                fontSize: '0.9rem',
                color: '#9da3b4',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), inset 0 -1px 2px rgba(0, 0, 0, 0.2), 0 2px 4px rgba(0, 0, 0, 0.2)'
              }}
            >
              {'View Agent Activity'}
            </button>
            <button
              onClick={handleReset}
              style={{
                background: 'linear-gradient(180deg, #2d3142, #252938)',
                border: '1px solid rgba(0, 0, 0, 0.5)',
                padding: '0.75rem 1.5rem',
                fontSize: '0.9rem',
                marginLeft: '0.75rem',
                color: '#9da3b4',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), inset 0 -1px 2px rgba(0, 0, 0, 0.2), 0 2px 4px rgba(0, 0, 0, 0.2)'
              }}
            >
              {'New Research'}
            </button>
            <style>{`
              @keyframes spin {
                to { transform: rotate(360deg); }
              }
            `}</style>
          </div>
        )}
      </div>

      {/* Results section - shown below the bubble when research is active */}
      {jobId && bubbleState === "researching" && (
        <div style={{
          position: 'fixed',
          top: '0',
          left: '0',
          right: '0',
          bottom: '0',
          padding: '2rem',
          paddingTop: 'calc(50vh + 150px)',
          overflowY: 'auto',
          zIndex: 5,
          pointerEvents: 'none'
        }}>
          <div style={{
            maxWidth: '900px',
            margin: '0 auto',
            pointerEvents: 'auto'
          }}>
            <ResearchProgress jobId={jobId} />
          </div>
        </div>
      )}

      {/* Drawer for logs */}
      {isDrawerOpen && jobId && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem'
          }}
          onClick={() => setIsDrawerOpen(false)}
        >
          <div 
            className="glass-panel"
            style={{
              maxWidth: '800px',
              width: '100%',
              maxHeight: '80vh',
              overflow: 'auto',
              position: 'relative',
              background: 'linear-gradient(145deg, #2d3142, #252938)',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 20px 40px rgba(0, 0, 0, 0.7), 0 10px 20px rgba(0, 0, 0, 0.5)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1.5rem'
            }}>
              <h3 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '600' }}>
                {'Agent Activity Logs'}
              </h3>
              <button
                onClick={() => setIsDrawerOpen(false)}
                style={{
                  background: 'linear-gradient(180deg, #2d3142, #252938)',
                  border: '1px solid rgba(0, 0, 0, 0.5)',
                  padding: '0.5rem 1rem',
                  fontSize: '0.875rem',
                  color: '#9da3b4',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), inset 0 -1px 2px rgba(0, 0, 0, 0.2), 0 2px 4px rgba(0, 0, 0, 0.2)'
                }}
              >
                {'Close'}
              </button>
            </div>
            <ResearchLogsViewer jobId={jobId} />
          </div>
        </div>
      )}
    </div>
  );
}
