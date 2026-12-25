import { create } from 'zustand';
import { api } from '../lib/api';
import { SSE_APPROVE_URL, SSE_CHAT_URL } from '../lib/config';

export interface AgentStep {
  tool: string;
  label: string;
  summary: string;
  status: 'running' | 'done';
  duration_ms?: number;
}

export interface AgentCard {
  card_type: 'trend' | 'video' | 'connector' | 'calendar' | 'document';
  payload: any;
}

export interface PendingApproval {
  action_id: string;
  thread_id: string;
  tool: string;
  label: string;
  summary: string;
  arguments: Record<string, any>;
  connector?: string | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: {
    route?: string;
    route_reasoning?: string;
    steps?: AgentStep[];
    cards?: AgentCard[];
    tools_used?: any[];
    provider?: string;
    model?: string;
    awaiting_approval?: boolean;
    approval?: PendingApproval | null;
  };
  created_at: string;
}

export interface ChatSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface StrategyState {
  sessions: ChatSession[];
  currentSessionId: string | null;
  messages: ChatMessage[];
  isLoadingSessions: boolean;
  isLoadingMessages: boolean;
  isSending: boolean;
  error: string | null;

  // Connected integrations available to copilot reasoning
  connectedConnectors: string[];
  connectConnector: (connector: string) => void;
  disconnectConnector: (connector: string) => void;
  isConnectorConnected: (connector: string) => boolean;
  activeConnectors: string[];
  toggleConnector: (connector: string) => void;
  setConnectors: (connectors: string[]) => void;

  // Phase 2 HITL safety gate toggle & live paused approval
  requireApproval: boolean;
  setRequireApproval: (val: boolean) => void;
  pendingApproval: PendingApproval | null;

  // Attached trend context from TrendDetailPage
  attachedTrendContext: Record<string, any> | null;
  setAttachedTrendContext: (ctx: Record<string, any> | null) => void;

  fetchSessions: () => Promise<ChatSession[]>;
  selectSession: (sessionId: string) => Promise<void>;
  createSession: (title?: string) => Promise<string>;
  deleteSession: (sessionId: string) => Promise<void>;
  sendMessage: (
    prompt: string,
    sessionId?: string,
    trendContext?: Record<string, any> | null
  ) => Promise<string | undefined>;
  submitApproval: (
    approved: boolean,
    editedArguments?: Record<string, any>,
    note?: string
  ) => Promise<void>;
  clearCurrentSession: () => void;
}

async function fetchWithRefresh(url: string, reqBody: string): Promise<Response> {
  let token = localStorage.getItem('ciq_access_token');
  let response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: reqBody,
  });

  if (response.status === 401) {
    const refresh = localStorage.getItem('ciq_refresh_token');
    if (refresh) {
      try {
        const refreshRes = await api.post('/auth/token/refresh', { refresh_token: refresh });
        const newAccess = refreshRes.data?.data?.access_token;
        const newRefresh = refreshRes.data?.data?.refresh_token;
        if (newAccess && newRefresh) {
          localStorage.setItem('ciq_access_token', newAccess);
          localStorage.setItem('ciq_refresh_token', newRefresh);
          token = newAccess;
          response = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
              Authorization: `Bearer ${token}`,
            },
            body: reqBody,
          });
        }
      } catch {
        // Fall through
      }
    }
  }
  return response;
}

export const useStrategyStore = create<StrategyState>((set, get) => ({
  sessions: [],
  currentSessionId: null,
  messages: [],
  isLoadingSessions: false,
  isLoadingMessages: false,
  isSending: false,
  error: null,
  connectedConnectors: ['web'],
  activeConnectors: ['web'],
  requireApproval: true,
  pendingApproval: null,
  attachedTrendContext: null,

  setRequireApproval: (val) => set({ requireApproval: val }),

  setAttachedTrendContext: (ctx) => {
    set({ attachedTrendContext: ctx });
  },

  connectConnector: (connector: string) => {
    set((state) => {
      if (state.connectedConnectors.includes(connector)) return state;
      const next = [...state.connectedConnectors, connector];
      return { connectedConnectors: next, activeConnectors: next };
    });
  },

  disconnectConnector: (connector: string) => {
    set((state) => {
      const next = state.connectedConnectors.filter((c) => c !== connector);
      return { connectedConnectors: next, activeConnectors: next };
    });
  },

  isConnectorConnected: (connector: string) => {
    return get().connectedConnectors.includes(connector);
  },

  toggleConnector: (connector: string) => {
    set((state) => {
      const exists = state.activeConnectors.includes(connector);
      return {
        activeConnectors: exists
          ? state.activeConnectors.filter((c) => c !== connector)
          : [...state.activeConnectors, connector],
      };
    });
  },

  setConnectors: (connectors: string[]) => {
    set({ activeConnectors: [...connectors] });
  },

  fetchSessions: async () => {
    set({ isLoadingSessions: true, error: null });
    try {
      const { data } = await api.get('/strategy/sessions');
      const sessions = data.data || [];
      set({ sessions, isLoadingSessions: false });
      return sessions;
    } catch (e: any) {
      set({ isLoadingSessions: false, error: e.response?.data?.error?.message || 'Failed to load sessions' });
      return [];
    }
  },

  selectSession: async (sessionId: string) => {
    set({ currentSessionId: sessionId, isLoadingMessages: true, error: null, pendingApproval: null });
    try {
      const [msgRes, pendingRes] = await Promise.all([
        api.get(`/strategy/sessions/${sessionId}`),
        api.get(`/strategy/sessions/${sessionId}/pending-approval`).catch(() => ({ data: { data: null } })),
      ]);
      const rawMessages: any[] = msgRes.data.data || [];
      const messages: ChatMessage[] = rawMessages.map((m) => {
        const meta = m.metadata ?? m.metadata_json ?? {};
        return {
          id: m.id,
          role: m.role,
          content: m.content || '',
          metadata: {
            route: meta.route,
            route_reasoning: meta.route_reasoning,
            steps:
              meta.tools_used?.map((t: any) => ({
                tool: t.tool || 'tool',
                label: t.label || 'Research Step',
                summary: t.summary || 'Queried live intelligence',
                status: 'done' as const,
                duration_ms: t.duration_ms || 0,
              })) || [],
            cards: meta.cards || [],
            tools_used: meta.tools_used || [],
            provider: meta.provider,
            model: meta.model,
            awaiting_approval: Boolean(meta.awaiting_approval),
            approval: meta.approval || null,
          },
          created_at: m.created_at,
        };
      });
      const pendingPayload = pendingRes.data?.data?.has_pending_approval
        ? (pendingRes.data.data.approval as PendingApproval)
        : null;
      set({ messages, isLoadingMessages: false, pendingApproval: pendingPayload });
    } catch (e: any) {
      set({ isLoadingMessages: false, error: e.response?.data?.error?.message || 'Failed to load messages' });
    }
  },

  createSession: async (title = 'New Strategy Chat') => {
    try {
      const { data } = await api.post('/strategy/sessions', { title });
      const newSession = data.data as ChatSession;
      set((state) => ({
        sessions: [newSession, ...state.sessions],
        currentSessionId: newSession.id,
        messages: [],
        pendingApproval: null,
      }));
      return newSession.id;
    } catch {
      const fallbackId = `temp-${Date.now()}`;
      set({ currentSessionId: null, messages: [], pendingApproval: null });
      return fallbackId;
    }
  },

  deleteSession: async (sessionId: string) => {
    try {
      await api.delete(`/strategy/sessions/${sessionId}`);
      set((state) => {
        const remaining = state.sessions.filter((s) => s.id !== sessionId);
        const isCurrent = state.currentSessionId === sessionId;
        return {
          sessions: remaining,
          currentSessionId: isCurrent ? remaining[0]?.id || null : state.currentSessionId,
          messages: isCurrent ? [] : state.messages,
          pendingApproval: isCurrent ? null : state.pendingApproval,
        };
      });
      if (get().currentSessionId) {
        await get().selectSession(get().currentSessionId!);
      }
    } catch (e: any) {
      set({ error: e.response?.data?.error?.message || 'Failed to delete session' });
    }
  },

  sendMessage: async (
    prompt: string,
    explicitSessionId?: string,
    explicitTrendContext?: Record<string, any> | null
  ) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;

    const targetSessionId = explicitSessionId || get().currentSessionId;
    const activeTrendCtx = explicitTrendContext !== undefined ? explicitTrendContext : get().attachedTrendContext;
    const tempUserMsgId = `user-${Date.now()}`;
    const tempAssistantMsgId = `asst-${Date.now()}`;

    const tempUserMsg: ChatMessage = {
      id: tempUserMsgId,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };

    const tempAssistantMsg: ChatMessage = {
      id: tempAssistantMsgId,
      role: 'assistant',
      content: '',
      metadata: { steps: [], cards: [] },
      created_at: new Date().toISOString(),
    };

    set((state) => ({
      messages: [...state.messages, tempUserMsg, tempAssistantMsg],
      isSending: true,
      error: null,
      pendingApproval: null,
    }));

    try {
      const reqBody = JSON.stringify({
        prompt: trimmed,
        session_id: targetSessionId || undefined,
        active_connectors: get().activeConnectors,
        trend_context: activeTrendCtx || undefined,
        require_approval: get().requireApproval,
      });

      const response = await fetchWithRefresh(SSE_CHAT_URL, reqBody);
      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson?.detail?.message || errJson?.error?.message || `HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No readable stream available from server.');

      const decoder = new TextDecoder();
      let buffer = '';
      let activeSessionId = targetSessionId;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine.startsWith('data:')) continue;
          const jsonStr = trimmedLine.replace(/^data:\s*/, '').trim();
          if (!jsonStr) continue;

          try {
            const ev = JSON.parse(jsonStr);

            if (ev.type === 'session' && ev.session_id) {
              activeSessionId = ev.session_id;
              set((state) => {
                const exists = state.sessions.some((s) => s.id === ev.session_id);
                const updatedSessions = exists
                  ? state.sessions
                  : [
                      {
                        id: ev.session_id,
                        title: trimmed.slice(0, 40),
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                      },
                      ...state.sessions,
                    ];
                return { currentSessionId: ev.session_id, sessions: updatedSessions };
              });
            } else if (ev.type === 'agent_route') {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    metadata: {
                      ...msgs[lastIdx].metadata,
                      route: ev.route,
                      route_reasoning: ev.reasoning,
                    },
                  };
                }
                return { messages: msgs };
              });
            } else if (ev.type === 'approval_required' && ev.approval) {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    metadata: {
                      ...msgs[lastIdx].metadata,
                      awaiting_approval: true,
                      approval: ev.approval,
                    },
                  };
                }
                return { messages: msgs, pendingApproval: ev.approval };
              });
            } else if (ev.type === 'step') {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  const existingSteps = msgs[lastIdx].metadata?.steps || [];
                  const stepIdx = existingSteps.findIndex((s) => s.tool === ev.tool && s.summary === ev.summary);
                  const updatedSteps: AgentStep[] =
                    stepIdx >= 0
                      ? existingSteps.map((s, idx) =>
                          idx === stepIdx ? { ...s, status: ev.status, duration_ms: ev.duration_ms } : s
                        )
                      : [
                          ...existingSteps,
                          {
                            tool: ev.tool,
                            label: ev.label,
                            summary: ev.summary,
                            status: ev.status,
                            duration_ms: ev.duration_ms,
                          },
                        ];
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    metadata: { ...msgs[lastIdx].metadata, steps: updatedSteps },
                  };
                }
                return { messages: msgs };
              });
            } else if (ev.type === 'card') {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  const existingCards = msgs[lastIdx].metadata?.cards || [];
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    metadata: {
                      ...msgs[lastIdx].metadata,
                      cards: [...existingCards, { card_type: ev.card_type, payload: ev.payload }],
                    },
                  };
                }
                return { messages: msgs };
              });
            } else if (ev.type === 'token') {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    content: (msgs[lastIdx].content || '') + ev.delta,
                  };
                }
                return { messages: msgs };
              });
            } else if (ev.type === 'done') {
              if (ev.message_id) {
                set((state) => {
                  const msgs = [...state.messages];
                  const lastIdx = msgs.length - 1;
                  if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                    msgs[lastIdx] = { ...msgs[lastIdx], id: ev.message_id };
                  }
                  return { messages: msgs, isSending: false };
                });
              }
            }
          } catch {
            // ignore non-json line
          }
        }
      }

      set({ isSending: false });
      return activeSessionId || undefined;
    } catch (err: any) {
      set((state) => {
        const msgs = state.messages.map((m) => {
          if (m.id === tempAssistantMsgId && !m.content.trim()) {
            return {
              ...m,
              content: `Strategy generation encountered an issue: ${err.message || 'Connection closed'}. Please try again.`,
            };
          }
          return m;
        });
        return {
          messages: msgs,
          isSending: false,
          error: err.message || 'Failed to stream response',
        };
      });
      return undefined;
    }
  },

  submitApproval: async (approved, editedArguments, note) => {
    const sessionId = get().currentSessionId;
    if (!sessionId) return;

    const tempAssistantMsgId = `asst-hitl-${Date.now()}`;
    const tempAssistantMsg: ChatMessage = {
      id: tempAssistantMsgId,
      role: 'assistant',
      content: '',
      metadata: { steps: [], cards: [], route: 'operator' },
      created_at: new Date().toISOString(),
    };

    set((state) => ({
      messages: [...state.messages, tempAssistantMsg],
      isSending: true,
      pendingApproval: null,
      error: null,
    }));

    try {
      const reqBody = JSON.stringify({
        session_id: sessionId,
        approved,
        edited_arguments: editedArguments,
        note,
      });
      const response = await fetchWithRefresh(SSE_APPROVE_URL, reqBody);
      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson?.detail || errJson?.error?.message || `HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No readable stream available from server.');
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine.startsWith('data:')) continue;
          const jsonStr = trimmedLine.replace(/^data:\s*/, '').trim();
          if (!jsonStr) continue;
          try {
            const ev = JSON.parse(jsonStr);
            if (ev.type === 'step') {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  const existingSteps = msgs[lastIdx].metadata?.steps || [];
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    metadata: {
                      ...msgs[lastIdx].metadata,
                      steps: [
                        ...existingSteps,
                        {
                          tool: ev.tool,
                          label: ev.label,
                          summary: ev.summary,
                          status: ev.status,
                          duration_ms: ev.duration_ms,
                        },
                      ],
                    },
                  };
                }
                return { messages: msgs };
              });
            } else if (ev.type === 'card') {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  const existingCards = msgs[lastIdx].metadata?.cards || [];
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    metadata: {
                      ...msgs[lastIdx].metadata,
                      cards: [...existingCards, { card_type: ev.card_type, payload: ev.payload }],
                    },
                  };
                }
                return { messages: msgs };
              });
            } else if (ev.type === 'token') {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  msgs[lastIdx] = {
                    ...msgs[lastIdx],
                    content: (msgs[lastIdx].content || '') + ev.delta,
                  };
                }
                return { messages: msgs };
              });
            } else if (ev.type === 'done' && ev.message_id) {
              set((state) => {
                const msgs = [...state.messages];
                const lastIdx = msgs.length - 1;
                if (lastIdx >= 0 && msgs[lastIdx].role === 'assistant') {
                  msgs[lastIdx] = { ...msgs[lastIdx], id: ev.message_id };
                }
                return { messages: msgs, isSending: false };
              });
            }
          } catch {
            // ignore non-json line
          }
        }
      }

      set({ isSending: false });
    } catch (err: any) {
      set({ isSending: false, error: err.message || 'Failed to resume approval' });
    }
  },

  clearCurrentSession: () => {
    set({
      currentSessionId: null,
      messages: [],
      error: null,
      attachedTrendContext: null,
      pendingApproval: null,
    });
  },
}));
