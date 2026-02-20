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
      position: 'relative'
    }}>

      {/* Main container */}
      <div
        ref={bubbleRef}
        style={{
          position: bubbleState === "floating" ? 'relative' : 'fixed',
          top: bubbleState === "floating" ? 'auto' : '50%',
          left: bubbleState === "floating" ? 'auto' : '50%',
          transform: bubbleState === "floating" 
            ? 'none' 
            : 'translate(-50%, -50%)',
          width: bubbleState === "floating" 
            ? 'auto' 
            : bubbleState === "form"
            ? 'min(600px, 90vw)'
            : '450px',
          zIndex: 10,
        }}
      >
      {bubbleState === "floating" && (
        <button
          onClick={handleBubbleClick}
          style={{
            padding: '1.25rem 2.5rem',
            fontSize: '1.1rem',
            borderRadius: '60px',
            background: 'linear-gradient(180deg, #5c9fe6, #4a90e2)',
            color: '#ffffff',
            border: '1px solid rgba(0, 0, 0, 0.2)',
            cursor: 'pointer',
            fontWeight: '600',
            textShadow: '0 1px 1px rgba(0, 0, 0, 0.2)',
            boxShadow: 
              'inset 0 1px 0 rgba(255, 255, 255, 0.4), ' +
              '0 2px 6px rgba(0, 0, 0, 0.15), ' +
              '0 4px 12px rgba(74, 144, 226, 0.3)',
            transition: 'all 0.2s ease',
            animation: 'pulse 3s ease-in-out infinite'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = 
              'inset 0 1px 0 rgba(255, 255, 255, 0.5), ' +
              '0 4px 8px rgba(0, 0, 0, 0.2), ' +
              '0 6px 16px rgba(74, 144, 226, 0.4)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 
              'inset 0 1px 0 rgba(255, 255, 255, 0.4), ' +
              '0 2px 6px rgba(0, 0, 0, 0.15), ' +
              '0 4px 12px rgba(74, 144, 226, 0.3)';
          }}
        >
          {'What do you want to research today?'}
        </button>
      )}
      
      {bubbleState === "expanding" && (
        <div style={{
          background: '#ffffff',
          border: '1px solid rgba(0, 0, 0, 0.12)',
          borderRadius: '16px',
          padding: '3rem',
          boxShadow: 
            'inset 0 1px 0 rgba(255, 255, 255, 0.9), ' +
            '0 4px 12px rgba(0, 0, 0, 0.15), ' +
            '0 12px 32px rgba(0, 0, 0, 0.2)',
          textAlign: 'center'
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            border: '3px solid rgba(74, 144, 226, 0.2)',
            borderTop: '3px solid #4a90e2',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto'
          }} />
          <style>{`
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      )}
      
      {bubbleState === "form" && (
        <div style={{
          background: '#ffffff',
          border: '1px solid rgba(0, 0, 0, 0.12)',
          borderRadius: '16px',
          padding: '2.5rem',
          boxShadow: 
            'inset 0 1px 0 rgba(255, 255, 255, 0.9), ' +
            '0 4px 12px rgba(0, 0, 0, 0.15), ' +
            '0 12px 32px rgba(0, 0, 0, 0.2)'
        }}
      >
            <h2 style={{ 
              fontSize: '1.75rem', 
              fontWeight: '700', 
              margin: '0 0 0.5rem 0',
              color: '#1a1d24',
              letterSpacing: '-0.01em'
            }}>
              {'Start Your Research'}
            </h2>
            <p style={{ color: '#4a5568', marginBottom: '2rem', fontSize: '0.95rem' }}>
              {'Enter your research topic and let our AI agents gather comprehensive insights'}
            </p>
            
            <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <label htmlFor="topic" style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  color: '#1a1d24'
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
                    fontWeight: '600',
                    color: '#1a1d24'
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
                    fontWeight: '600',
                    color: '#1a1d24'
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
                  fontWeight: '600',
                  color: '#1a1d24'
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
                  background: 'linear-gradient(180deg, #fef2f2, #fee2e2)',
                  border: '1px solid rgba(220, 38, 38, 0.3)',
                  borderRadius: '8px',
                  color: '#dc2626',
                  fontSize: '0.875rem',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 1px 3px rgba(220, 38, 38, 0.2)'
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
                    background: 'linear-gradient(180deg, #f5f7fa, #e8ecf1)',
                    border: '1px solid rgba(0, 0, 0, 0.2)',
                    padding: '0.875rem 1.5rem',
                    color: '#4a5568',
                    fontWeight: '600',
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 1px 3px rgba(0, 0, 0, 0.1)'
                  }}
                >
                  {'Cancel'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

        {bubbleState === "researching" && jobId && (
          <div style={{
            background: '#ffffff',
            border: '1px solid rgba(0, 0, 0, 0.12)',
            borderRadius: '16px',
            padding: '2.5rem',
            boxShadow: 
              'inset 0 1px 0 rgba(255, 255, 255, 0.9), ' +
              '0 4px 12px rgba(0, 0, 0, 0.15), ' +
              '0 12px 32px rgba(0, 0, 0, 0.2)',
            textAlign: 'center'
          }}>
            <div style={{
              width: '60px',
              height: '60px',
              border: '4px solid rgba(74, 144, 226, 0.2)',
              borderTop: '4px solid #4a90e2',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1.5rem'
            }} />
            <h3 style={{ 
              fontSize: '1.5rem', 
              fontWeight: '600', 
              margin: '0 0 0.5rem 0',
              color: '#1a1d24'
            }}>
              {statusMessage || 'Research in progress...'}
            </h3>
            <p style={{ color: '#4a5568', marginBottom: '1.5rem' }}>
              {'AI agents are analyzing your topic'}
            </p>
            <button
              onClick={() => setIsDrawerOpen(true)}
              style={{
                background: 'linear-gradient(180deg, #f5f7fa, #e8ecf1)',
                border: '1px solid rgba(0, 0, 0, 0.2)',
                padding: '0.75rem 1.5rem',
                fontSize: '0.9rem',
                color: '#4a5568',
                fontWeight: '600',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 1px 3px rgba(0, 0, 0, 0.1)'
              }}
            >
              {'View Agent Activity'}
            </button>
            <button
              onClick={handleReset}
              style={{
                background: 'linear-gradient(180deg, #f5f7fa, #e8ecf1)',
                border: '1px solid rgba(0, 0, 0, 0.2)',
                padding: '0.75rem 1.5rem',
                fontSize: '0.9rem',
                marginLeft: '0.75rem',
                color: '#4a5568',
                fontWeight: '600',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 1px 3px rgba(0, 0, 0, 0.1)'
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
            background: 'rgba(0, 0, 0, 0.4)',
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem'
          }}
          onClick={() => setIsDrawerOpen(false)}
        >
          <div 
            style={{
              maxWidth: '800px',
              width: '100%',
              maxHeight: '80vh',
              overflow: 'auto',
              position: 'relative',
              background: '#ffffff',
              border: '1px solid rgba(0, 0, 0, 0.12)',
              borderRadius: '16px',
              padding: '2rem',
              boxShadow: 
                'inset 0 1px 0 rgba(255, 255, 255, 0.9), ' +
                '0 8px 24px rgba(0, 0, 0, 0.2), ' +
                '0 24px 48px rgba(0, 0, 0, 0.15)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1.5rem'
            }}>
              <h3 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '600', color: '#1a1d24' }}>
                {'Agent Activity Logs'}
              </h3>
              <button
                onClick={() => setIsDrawerOpen(false)}
                style={{
                  background: 'linear-gradient(180deg, #f5f7fa, #e8ecf1)',
                  border: '1px solid rgba(0, 0, 0, 0.2)',
                  padding: '0.5rem 1rem',
                  fontSize: '0.875rem',
                  color: '#4a5568',
                  fontWeight: '600',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 1px 3px rgba(0, 0, 0, 0.1)'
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
