import React, { useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  Send,
  X,
  Users,
  Globe,
  Sparkles,
  ChevronDown,
} from 'lucide-react';
import { useGameStore, getActiveMember } from '../../state/gameStore';
import {
  ChatMessage,
  QUICK_CHAT_EMOTES,
  fetchChatMessages,
  sendChatMessage,
} from '../../services/chatService';
import { getOrCreatePlayerIdentity } from '../../services/leaderboardService';

interface FloatingToast {
  id: number;
  roomLabel: string;
  playerName: string;
  message: string;
  isTeam: boolean;
  expiresAt: number;
}

/**
 * Real-Time In-Game Chat Overlay (Global Station Lounge + Private Team Squad Chat)
 * - Works seamlessly during live gameplay, in the lobby, paused, or on Game Over!
 * - Shows lightweight auto-fading floating chat bubbles when collapsed during a run
 *   so players can see teammates chatting live without blocking the 3D railway tracks.
 * - Includes 1-tap Quick-Chat callout chips for effortless mid-run messaging on phones.
 */
export const ChatOverlay: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const showChatDrawer = useGameStore((s) => s.showChatDrawer);
  const activeChatTab = useGameStore((s) => s.activeChatTab);
  const activeTeam = useGameStore((s) => s.activeTeam);
  const activeMemberIndex = useGameStore((s) => s.activeMemberIndex);
  const setChatDrawerOpen = useGameStore((s) => s.setChatDrawerOpen);
  const setActiveChatTab = useGameStore((s) => s.setActiveChatTab);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const incrementUnreadChat = useGameStore((s) => s.incrementUnreadChat);

  const [globalMessages, setGlobalMessages] = useState<ChatMessage[]>([]);
  const [teamMessages, setTeamMessages] = useState<ChatMessage[]>([]);
  const [toasts, setToasts] = useState<FloatingToast[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showQuickBar, setShowQuickBar] = useState(true);

  const globalAfterIdRef = useRef<number>(0);
  const teamAfterIdRef = useRef<number>(0);
  const lastTeamCodeRef = useRef<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const identity = getOrCreatePlayerIdentity();
  const activeMember = getActiveMember({ activeMemberIndex });
  const teamRoomId = activeTeam ? `team_${activeTeam.code.toLowerCase()}` : null;

  // Reset team messages buffer when switching teams
  useEffect(() => {
    const code = activeTeam?.code || null;
    if (code !== lastTeamCodeRef.current) {
      lastTeamCodeRef.current = code;
      teamAfterIdRef.current = 0;
      setTeamMessages([]);
    }
  }, [activeTeam?.code]);

  // Push floating toast bubbles when new messages arrive while drawer is closed
  const pushToasts = (newMsgs: ChatMessage[], isTeam: boolean) => {
    if (newMsgs.length === 0) return;
    const isDrawerOpen = useGameStore.getState().showChatDrawer;
    const currentTab = useGameStore.getState().activeChatTab;
    const viewingThisRoom =
      isDrawerOpen && ((isTeam && currentTab === 'team') || (!isTeam && currentTab === 'global'));

    if (!viewingThisRoom) {
      const fromOthers = newMsgs.filter((m) => m.playerId !== identity.playerId);
      if (fromOthers.length > 0) {
        incrementUnreadChat(fromOthers.length);
        const now = Date.now();
        const incomingToasts: FloatingToast[] = fromOthers.slice(-2).map((m) => ({
          id: m.id,
          roomLabel: isTeam ? 'TEAM' : 'GLOBAL',
          playerName: m.playerName,
          message: m.message,
          isTeam,
          expiresAt: now + 4500,
        }));
        setToasts((prev) => [...prev.filter((t) => t.expiresAt > now), ...incomingToasts].slice(-2));
      }
    }
  };

  // Auto-expire floating toasts every second
  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setToasts((prev) => prev.filter((t) => t.expiresAt > now));
    }, 900);
    return () => window.clearInterval(timer);
  }, [toasts.length]);

  // Poll active chat room(s): fast (3s) when drawer open, gentle (6.5s) when closed for live gameplay toasts
  useEffect(() => {
    let cancelled = false;

    const pollRoom = async (roomId: string, isTeam: boolean) => {
      const prevAfter = isTeam ? teamAfterIdRef.current : globalAfterIdRef.current;
      const res = await fetchChatMessages(roomId, prevAfter, prevAfter === 0 ? 35 : 25);
      if (cancelled || !res.ok) return;

      if (res.messages.length > 0) {
        if (isTeam) {
          teamAfterIdRef.current = Math.max(teamAfterIdRef.current, res.latestId);
          setTeamMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev, ...res.messages.filter((m) => !seen.has(m.id))];
            return merged.slice(-120);
          });
        } else {
          globalAfterIdRef.current = Math.max(globalAfterIdRef.current, res.latestId);
          setGlobalMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev, ...res.messages.filter((m) => !seen.has(m.id))];
            return merged.slice(-120);
          });
        }

        // Only surface toasts for genuinely new messages after initial history load
        if (prevAfter > 0) {
          pushToasts(res.messages, isTeam);
        }
      }
    };

    const runPoll = () => {
      if (document.visibilityState === 'hidden') return;
      if (showChatDrawer) {
        if (activeChatTab === 'team' && teamRoomId) {
          void pollRoom(teamRoomId, true);
        } else {
          void pollRoom('global', false);
        }
      } else {
        // When collapsed: prioritize team chat if in a team, otherwise global
        if (teamRoomId) {
          void pollRoom(teamRoomId, true);
        } else {
          void pollRoom('global', false);
        }
      }
    };

    runPoll();
    const intervalMs = showChatDrawer ? 3000 : 6500;
    const timer = window.setInterval(runPoll, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showChatDrawer, activeChatTab, teamRoomId]);

  // Auto-scroll to newest message when drawer opens or new messages arrive
  const displayedMessages = activeChatTab === 'team' ? teamMessages : globalMessages;
  useEffect(() => {
    if (showChatDrawer) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showChatDrawer, displayedMessages.length, activeChatTab]);

  const handleSend = async (textOverride?: string, kind: 'text' | 'quick' = 'text') => {
    const text = (textOverride ?? inputText).trim();
    if (!text || sending) return;
    if (activeChatTab === 'team' && !teamRoomId) {
      setSendError('Join or create a Team Squad first to use Team Chat!');
      return;
    }

    const roomId = activeChatTab === 'team' && teamRoomId ? teamRoomId : 'global';
    setSending(true);
    setSendError(null);

    const res = await sendChatMessage({
      roomId,
      message: text,
      memberName: activeMember.name,
      kind,
    });

    setSending(false);
    if (!res.ok) {
      setSendError(res.error || 'Could not send');
      return;
    }

    if (!textOverride) {
      setInputText('');
    }

    if (res.message) {
      const saved = res.message;
      if (roomId === 'global') {
        globalAfterIdRef.current = Math.max(globalAfterIdRef.current, saved.id);
        setGlobalMessages((prev) =>
          prev.some((m) => m.id === saved.id) ? prev : [...prev, saved].slice(-120)
        );
      } else {
        teamAfterIdRef.current = Math.max(teamAfterIdRef.current, saved.id);
        setTeamMessages((prev) =>
          prev.some((m) => m.id === saved.id) ? prev : [...prev, saved].slice(-120)
        );
      }
    }
  };

  return (
    <>
      {/* FLOATING LIVE CHAT TOAST BUBBLES (Visible during gameplay when drawer is closed — never blocks tracks!) */}
      {!showChatDrawer && toasts.length > 0 && (
        <div className="fixed bottom-28 sm:bottom-24 left-2.5 z-30 flex flex-col gap-1.5 max-w-[260px] sm:max-w-[300px] pointer-events-none select-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-2.5 py-1.5 rounded-xl backdrop-blur-md border shadow-lg text-white text-[11px] leading-snug animate-fade-in ${
                t.isTeam
                  ? 'bg-[#145A64]/90 border-[#00FF66]/70'
                  : 'bg-slate-950/85 border-[#F2B705]/60'
              }`}
            >
              <span
                className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded mr-1.5 ${
                  t.isTeam ? 'bg-[#00FF66] text-slate-950' : 'bg-[#F2B705] text-slate-950'
                }`}
              >
                {t.roomLabel}
              </span>
              <strong className="text-amber-300">{t.playerName}:</strong>{' '}
              <span className="text-slate-100">{t.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* SLIDE-IN LIVE IN-GAME CHAT DRAWER (Works in Lobby, Playing, Paused, and Game Over!) */}
      {showChatDrawer && (
        <div
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className={`fixed z-40 right-2.5 w-[min(340px,calc(100vw-20px))] sm:w-[360px] rounded-2xl border-2 border-[#F2B705] shadow-[0_12px_40px_rgba(0,0,0,0.85)] text-white flex flex-col overflow-hidden ${
            screen === 'playing'
              ? 'top-16 sm:top-20 max-h-[58vh] bg-slate-950/88 backdrop-blur-md'
              : 'bottom-3 sm:bottom-5 max-h-[72vh] bg-slate-950/95 backdrop-blur-lg'
          }`}
        >
          {/* Drawer Header & Room Tabs */}
          <div className="px-3 py-2 bg-gradient-to-r from-[#2B1810] via-[#145A64]/90 to-[#2B1810] border-b border-white/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <MessageCircle className="w-4 h-4 text-[#F2B705] shrink-0" />
              <span className="font-display font-black text-xs uppercase tracking-wider truncate">
                Live Station Chat
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveChatTab('global')}
                className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition-all ${
                  activeChatTab === 'global'
                    ? 'bg-[#F2B705] text-slate-950'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                <Globe className="w-3 h-3" />
                <span>Global</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveChatTab('team')}
                className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition-all ${
                  activeChatTab === 'team'
                    ? 'bg-[#00FF66] text-slate-950'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>{activeTeam ? activeTeam.code : 'Team'}</span>
              </button>

              <button
                type="button"
                onClick={() => setChatDrawerOpen(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
                title="Close Chat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 min-h-[160px] max-h-[340px] overflow-y-auto p-2.5 space-y-1.5">
            {activeChatTab === 'team' && !activeTeam ? (
              <div className="h-full py-6 px-3 text-center space-y-2.5">
                <Users className="w-8 h-8 text-[#00FF66] mx-auto" />
                <p className="text-xs font-bold text-white">
                  You&apos;re not in a Team Squad yet!
                </p>
                <p className="text-[11px] text-slate-400">
                  Create or join a 2–5 player squad to chat privately with teammates, launch
                  synchronized runs together, and earn up to <strong>×2.0 Squad Score Bonus</strong>!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setChatDrawerOpen(false);
                    setActiveModal('team');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00FF66] hover:bg-[#1ed760] text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Open Team Squads</span>
                </button>
              </div>
            ) : displayedMessages.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                <Sparkles className="w-5 h-5 text-[#F2B705] mx-auto mb-1.5" />
                No messages yet — say hi or tap a quick emote below!
              </div>
            ) : (
              displayedMessages.map((msg) => {
                const isMine = msg.playerId === identity.playerId;
                const isSystem = msg.kind === 'system';
                if (isSystem) {
                  return (
                    <div
                      key={msg.id}
                      className="text-center text-[10px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2 py-1"
                    >
                      {msg.message}
                    </div>
                  );
                }
                const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-2.5 py-1.5 text-xs leading-snug border ${
                        isMine
                          ? 'bg-[#145A64]/90 border-[#00FF66]/40 text-white rounded-br-sm'
                          : 'bg-slate-900/90 border-white/10 text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[9px] mb-0.5">
                        <span className="font-black text-[#F2B705]">{msg.playerName}</span>
                        <span className="text-slate-400">• {msg.memberName}</span>
                        <span className="text-slate-500 ml-auto">{timeStr}</span>
                      </div>
                      <p className="break-words">{msg.message}</p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* 1-Tap Quick-Chat Emotes (Ideal for tapping while running!) */}
          {(activeChatTab === 'global' || Boolean(activeTeam)) && (
            <div className="px-2 pt-1.5 pb-1 border-t border-white/10 bg-slate-900/80">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  1-Tap Quick Chat
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuickBar((v) => !v)}
                  className="text-[9px] text-amber-300 font-bold flex items-center gap-0.5"
                >
                  <span>{showQuickBar ? 'Hide' : 'Show'}</span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform ${showQuickBar ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
              {showQuickBar && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1">
                  {QUICK_CHAT_EMOTES.map((em) => (
                    <button
                      key={em.label}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSend(em.text, 'quick')}
                      className="px-2 py-1 rounded-lg bg-white/10 hover:bg-[#F2B705] hover:text-slate-950 text-[10px] font-bold text-slate-100 shrink-0 transition-colors"
                    >
                      {em.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Chat Input Form */}
          {(activeChatTab === 'global' || Boolean(activeTeam)) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="p-2 bg-slate-950 border-t border-white/10 space-y-1"
            >
              {sendError && (
                <p className="text-[10px] text-amber-300 px-1">{sendError}</p>
              )}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    activeChatTab === 'team'
                      ? `Message ${activeTeam?.name || 'Squad'}...`
                      : `Chat as ${identity.playerName}...`
                  }
                  maxLength={160}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F2B705]"
                />
                <button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  className="px-3 py-1.5 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] disabled:opacity-40 text-slate-950 font-black text-xs flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </>
  );
};
