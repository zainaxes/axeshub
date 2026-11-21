'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  X,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  ArrowRight,
  Layers,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { screenBridge, resolveScreenFromPathname, type LiveScreenState, type ScreenManifest } from '@/lib/axes-agent/screen-bridge';
import { tryExecuteLocalClientCommand } from '@/lib/axes-agent/local-dispatcher';
import { browserVoice } from '@/lib/axes-agent/voice-engine';
import { axesAgentSidebarStore } from '@/lib/axes-agent/sidebar-store';
import { HoverLottieIcon } from '@/components/common/HoverLottieIcon';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string;
  steps?: Array<{ label: string; status: 'done' | 'error'; detail?: string }>;
  timestamp: string;
}

interface AxesAgentSidebarProps {
  storeName?: string;
  storeSlug?: string;
  userName?: string;
}

export function AxesAgentSidebar({ storeName = 'Axes Store', storeSlug = '', userName = 'Merchant' }: AxesAgentSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Sidebar visibility & dimensions (Docked right panel with zero overlap)
  const [isOpen, setIsOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(400); // 400px default
  const [isResizing, setIsResizing] = useState(false);

  // Screen Context state
  const [currentManifest, setCurrentManifest] = useState<ScreenManifest>(resolveScreenFromPathname(pathname));
  const [liveScreen, setLiveScreen] = useState<LiveScreenState | null>(null);

  // Chat & interaction state
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Audio / Speech state
  const [isMicListening, setIsMicListening] = useState(false);
  const [voicePlaybackEnabled, setVoicePlaybackEnabled] = useState(false); // default off to prevent noise

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Sync with global axesAgentSidebarStore
  useEffect(() => {
    const unsub = axesAgentSidebarStore.subscribe(() => {
      setIsOpen(axesAgentSidebarStore.getIsOpen());
      setSidebarWidth(axesAgentSidebarStore.getWidth());
    });
    return () => unsub();
  }, []);

  const handleToggleOpen = (open: boolean) => {
    setIsOpen(open);
    axesAgentSidebarStore.setIsOpen(open);
  };

  // Update screen manifest whenever pathname changes
  useEffect(() => {
    const manifest = resolveScreenFromPathname(pathname);
    setCurrentManifest(manifest);
  }, [pathname]);

  // Subscribe to live screen bridge updates
  useEffect(() => {
    const unsub = screenBridge.subscribe((state) => {
      setLiveScreen(state);
    });
    setLiveScreen(screenBridge.getCurrentState());
    return () => unsub();
  }, []);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Handle sidebar resizing via drag
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = Math.max(320, Math.min(680, window.innerWidth - e.clientX));
      setSidebarWidth(newWidth);
      axesAgentSidebarStore.setWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const handleSendMessage = async (textToSend?: string) => {
    const prompt = (textToSend || inputValue).trim();
    if (!prompt || isLoading) return;

    setInputValue('');

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: prompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    // 1. Zero-cost local client command
    const local = tryExecuteLocalClientCommand(prompt, pathname);
    if (local.handled) {
      if (local.routeToNavigate) {
        router.push(local.routeToNavigate);
      }
      const reply = local.feedback || 'Done.';
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setIsLoading(false);
      if (voicePlaybackEnabled) {
        browserVoice.speak(reply);
      }
      return;
    }

    // 2. Dispatch to Agent Runtime with strict concise mandate
    try {
      const res = await fetch('/api/axes-agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${prompt}\n(IMPORTANT: Answer concisely in under 2 sentences. No conversational filler or over-explanations.)`,
          agentRole: pathname.includes('/builder') ? 'builder' : 'dashboard',
          screenContext: {
            screenId: currentManifest.id,
            screenTitle: currentManifest.title,
            route: pathname,
            liveState: liveScreen?.dataSnapshot,
          },
        }),
      });

      const data = await res.json();
      const reply = data.reply || (data.success ? 'Completed.' : data.error || 'Failed to execute.');
      
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply,
        thinking: data.thinking,
        steps: data.steps,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (voicePlaybackEnabled && reply) {
        browserVoice.speak(reply);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `Error: ${err.message || 'Network error'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMic = () => {
    if (isMicListening) {
      browserVoice.stopListening();
      setIsMicListening(false);
    } else {
      const started = browserVoice.startListening({
        onTranscript: (transcript, isFinal) => {
          setInputValue(transcript);
          if (isFinal) {
            browserVoice.stopListening();
            setIsMicListening(false);
            void handleSendMessage(transcript);
          }
        },
        onError: () => setIsMicListening(false),
        onEnd: () => setIsMicListening(false),
      });
      if (started) setIsMicListening(true);
    }
  };

  return (
    <>
      {/* Edge Dock Button removed in favor of top-bar sparkle button */}

      {/* Axes Agent Panel - Docked to Right Grid (Zero Overlap with main dashboard) */}
      {isOpen && (
        <aside
          style={{ width: `${sidebarWidth}px` }}
          className="fixed right-0 top-0 bottom-0 z-40 bg-[var(--bg-surface)] border-l border-[var(--border-default)] flex flex-col text-[var(--text-primary)] font-sans text-[14px] leading-[20px] select-text"
        >
          {/* Resize Border */}
          <div
            onMouseDown={() => setIsResizing(true)}
            className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-black/30 transition-colors"
            title="Drag to resize"
          />

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
            <div className="flex items-center gap-2.5">
              <HoverLottieIcon
                animationPath="/animations/agent-bot.json"
                size={22}
                loopOnHover={true}
                className="shrink-0"
              />
              <div>
                <span className="font-semibold text-[var(--text-primary)] text-[14px]">Axes Agent</span>
                <span className="text-[12px] text-[var(--text-secondary)] block">
                  {currentManifest.title}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setVoicePlaybackEnabled(!voicePlaybackEnabled)}
                className="p-1 rounded hover:bg-black/5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                title={voicePlaybackEnabled ? "Mute voice" : "Enable voice"}
              >
                {voicePlaybackEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-[var(--text-secondary)]/60" />}
              </button>
              <button
                onClick={() => handleToggleOpen(false)}
                className="p-1 rounded hover:bg-black/5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title="Close Axes Agent"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Screen Status Indicator */}
          <div className="px-4 py-2 bg-[var(--bg-surface)] border-b border-[var(--border-default)] flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
            <span className="truncate">{currentManifest.routePattern}</span>
            {liveScreen ? (
              <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                <span className="w-2 h-2 rounded-full bg-[var(--action-primary)]" />
                Live Screen Ready
              </span>
            ) : (
              <span className="text-[var(--text-secondary)]">Ready</span>
            )}
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[var(--bg-canvas)]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center text-center space-y-3 px-2">
                <div>
                  <h3 className="font-semibold text-[var(--text-primary)] text-[14px]">How can I assist on {currentManifest.title}?</h3>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-1">
                    Ask me to fill inputs, adjust prices, or publish changes directly on this screen.
                  </p>
                </div>

                <div className="space-y-1.5 pt-2 text-left">
                  {currentManifest.suggestedPrompts.slice(0, 3).map((prompt, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSendMessage(prompt)}
                      className="w-full text-left text-[12px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] px-3 py-2 rounded-lg border border-[var(--border-default)] transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <span className="truncate">{prompt}</span>
                      <ArrowRight className="w-4 h-4 text-[var(--action-primary)]" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-3.5 py-2 text-[14px] leading-[20px] ${
                      msg.role === 'user'
                        ? 'bg-[var(--action-primary)] text-white'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-xs'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {msg.steps && msg.steps.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-[var(--border-default)] space-y-1">
                        {msg.steps.map((st, i) => (
                          <div key={i} className="flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                            {st.status === 'done' ? (
                              <CheckCircle2 className="w-4 h-4 text-[var(--action-primary)]" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-red-600" />
                            )}
                            <span className="truncate">{st.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]/60 mt-1 px-1">{msg.timestamp}</span>
                </div>
              ))
            )}

            {isLoading && (
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)] bg-[var(--bg-surface)] border border-[var(--border-default)] px-3 py-2 rounded-xl w-fit">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--action-primary)]" />
                <span>Executing...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <div className="p-3 border-t border-[var(--border-default)] bg-[var(--bg-surface)]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={`Command ${currentManifest.title}...`}
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] focus:border-[var(--border-strong)] rounded-lg px-3 py-2 text-[14px] text-[var(--text-primary)] placeholder-[var(--text-disabled)] focus:outline-none pr-9"
                />
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded transition-colors ${
                    isMicListening ? 'bg-red-500/20 text-red-700' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                  title={isMicListening ? 'Stop mic' : 'Voice input'}
                >
                  {isMicListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-white p-2 rounded-lg transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </aside>
      )}
    </>
  );
}
