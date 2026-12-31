import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  Users,
  Plus,
  LogIn,
  Copy,
  Check,
  Play,
  LogOut,
  Trophy,
  MessageCircle,
  Zap,
  Globe,
  Lock,
  RefreshCw,
  Share2,
  Crown,
} from 'lucide-react';
import { useGameStore, getActiveMember } from '../../state/gameStore';
import {
  OpenTeamSummary,
  TopTeamSummary,
  buildTeamInviteLink,
  createTeam,
  fetchOpenAndTopTeams,
  fetchTeamState,
  joinTeam,
  leaveTeam,
  sendTeamCheer,
  triggerTeamRunStart,
} from '../../services/teamService';
import { getOrCreatePlayerIdentity } from '../../services/leaderboardService';

/**
 * OutStation Squad Express — Live Co-Op Team Mode Modal
 * - Create a 2–5 player Squad (Public or Private) with a 6-character Invite Code & Share Link
 * - Join a friend's Squad by code or 1-tap join Open Public Squads
 * - Launch a Synchronized 3-2-1 Team Run Together and earn up to ×2.0 Co-Op Squad Multiplier
 * - View live teammates' running scores/distances and compete on the Global Top Teams Leaderboard
 */
export const TeamModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const activeTeam = useGameStore((s) => s.activeTeam);
  const activeMemberIndex = useGameStore((s) => s.activeMemberIndex);
  const pendingInviteTeamCode = useGameStore((s) => s.pendingInviteTeamCode);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setActiveTeam = useGameStore((s) => s.setActiveTeam);
  const setChatDrawerOpen = useGameStore((s) => s.setChatDrawerOpen);
  const setPendingInviteTeamCode = useGameStore((s) => s.setPendingInviteTeamCode);

  const [tab, setTab] = useState<'squad' | 'open' | 'top'>('squad');
  const [teamNameInput, setTeamNameInput] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [openTeams, setOpenTeams] = useState<OpenTeamSummary[]>([]);
  const [topTeams, setTopTeams] = useState<TopTeamSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const identity = getOrCreatePlayerIdentity();
  const activeMember = getActiveMember({ activeMemberIndex });

  const refreshDirectory = useCallback(async () => {
    const dir = await fetchOpenAndTopTeams();
    setOpenTeams(dir.openTeams);
    setTopTeams(dir.topTeams);
  }, []);

  const refreshMySquad = useCallback(async () => {
    const current = useGameStore.getState().activeTeam;
    if (!current) return;
    const res = await fetchTeamState(current.code);
    if (res.team) {
      setActiveTeam(res.team);
    }
  }, [setActiveTeam]);

  // Pre-fill invite code if opened via `?team=CODE` share URL
  useEffect(() => {
    if (pendingInviteTeamCode) {
      setJoinCodeInput(pendingInviteTeamCode);
      setTab('squad');
    }
  }, [pendingInviteTeamCode]);

  useEffect(() => {
    if (activeModal !== 'team') return;
    setErrorMsg(null);
    setInfoMsg(null);
    void refreshDirectory();
    if (activeTeam) {
      void refreshMySquad();
    }

    const timer = window.setInterval(() => {
      if (tab === 'squad' && useGameStore.getState().activeTeam) {
        void refreshMySquad();
      } else {
        void refreshDirectory();
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeModal, activeTeam?.code, tab, refreshDirectory, refreshMySquad]);

  if (activeModal !== 'team') return null;

  const handleCreateSquad = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    const res = await createTeam({
      teamName: teamNameInput.trim() || `${identity.playerName}'s Express`,
      isPublic,
      memberName: activeMember.name,
    });
    setBusy(false);
    if (!res.ok || !res.team) {
      setErrorMsg(res.error || 'Could not create team');
      return;
    }
    setActiveTeam(res.team);
    setTeamNameInput('');
    setInfoMsg(`Squad "${res.team.name}" created! Share code ${res.team.code} with friends.`);
  };

  const handleJoinSquad = async (codeOverride?: string) => {
    const code = (codeOverride ?? joinCodeInput).trim().toUpperCase();
    if (!code) {
      setErrorMsg('Enter a 6-letter Squad Code to join.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    const res = await joinTeam({
      code,
      memberName: activeMember.name,
    });
    setBusy(false);
    if (!res.ok || !res.team) {
      setErrorMsg(res.error || 'Could not join squad');
      return;
    }
    setActiveTeam(res.team);
    setPendingInviteTeamCode(null);
    setJoinCodeInput('');
    setTab('squad');
    setInfoMsg(`Joined "${res.team.name}"! Tap Start Team Run Together or open Team Chat.`);
  };

  const handleLeaveSquad = async () => {
    if (!activeTeam) return;
    setBusy(true);
    await leaveTeam(activeTeam.code);
    setActiveTeam(null);
    setBusy(false);
    setInfoMsg('Left the squad.');
    void refreshDirectory();
  };

  const handleStartTogether = async () => {
    if (!activeTeam) return;
    setBusy(true);
    setErrorMsg(null);
    const res = await triggerTeamRunStart({
      code: activeTeam.code,
      memberName: activeMember.name,
    });
    setBusy(false);
    if (res.team) {
      setActiveTeam(res.team);
    }
    // Close modal so the synchronized 3-2-1 countdown overlay launches everyone together!
    setActiveModal('none');
  };

  const handleCopyCode = () => {
    if (!activeTeam) return;
    try {
      void navigator.clipboard.writeText(activeTeam.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleShareInvite = async () => {
    if (!activeTeam) return;
    const link = buildTeamInviteLink(activeTeam.code);
    const shareText = `Join my OutStation Run squad "${activeTeam.name}"! Code: ${activeTeam.code} 🚂🐾`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'OUTSTATION RUN — Join My Squad!',
          text: shareText,
          url: link,
        });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${link}`);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore cancel
    }
  };

  const handleCheer = async () => {
    if (!activeTeam) return;
    const updated = await sendTeamCheer({
      code: activeTeam.code,
      memberName: activeMember.name,
    });
    if (updated) setActiveTeam(updated);
    setInfoMsg('⚡ Sent a Squad Cheer to Team Chat!');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md select-none">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border-2 border-[#00FF66]/60 shadow-[0_0_50px_rgba(0,255,102,0.2)] p-4 sm:p-5 text-white max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#00FF66] flex items-center justify-center text-slate-950 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-black text-base sm:text-lg leading-tight">
                Squad Express — Team Co-Op Mode
              </h2>
              <p className="text-[11px] text-[#00FF66]">
                Run Together (2–5 Players) • Up to ×2.0 Squad Multiplier &amp; Team Chat
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                void refreshDirectory();
                void refreshMySquad();
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300"
              title="Refresh Squads"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-3 grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-950/90 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('squad')}
            className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition-all ${
              tab === 'squad'
                ? 'bg-[#00FF66] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{activeTeam ? `My Squad (${activeTeam.memberCount}/5)` : 'My Squad'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('open');
              void refreshDirectory();
            }}
            className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition-all ${
              tab === 'open'
                ? 'bg-[#F2B705] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Open ({openTeams.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('top');
              void refreshDirectory();
            }}
            className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition-all ${
              tab === 'top'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Top Teams</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="mt-3 p-2.5 rounded-xl bg-[#00FF66]/15 border border-[#00FF66]/40 text-xs text-emerald-200">
            {infoMsg}
          </div>
        )}

        {/* ================= TAB 1: MY SQUAD ================= */}
        {tab === 'squad' && (
          <div className="mt-3 space-y-3">
            {activeTeam ? (
              <>
                {/* Active Team Banner + Invite Code + Multiplier */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#145A64]/60 to-slate-950 border border-[#00FF66]/50 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display font-black text-base text-white">
                          {activeTeam.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-slate-200">
                          {activeTeam.isPublic ? 'Public' : 'Private'}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-300 mt-0.5">
                        Squad Multiplier:{' '}
                        <strong className="text-[#00FF66]">
                          ×{activeTeam.teamMultiplier.toFixed(2)}
                        </strong>{' '}
                        ({activeTeam.activeRunnersCount} running live • scales up to ×2.0 with 5!)
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-400 uppercase font-bold">Best Squad</p>
                      <p className="font-display font-black text-base text-amber-300">
                        {activeTeam.bestTeamScore.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Invite Code & Share Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/80 border border-white/10">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                        Squad Invite Code
                      </span>
                      <span className="font-mono font-black text-lg tracking-[0.2em] text-[#F2B705]">
                        {activeTeam.code}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-[#00FF66]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode ? 'Copied' : 'Code'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShareInvite()}
                        className="px-2.5 py-1.5 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] text-slate-950 text-xs font-black flex items-center gap-1"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{copiedLink ? 'Link Copied!' : 'Invite Friends'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Primary Launch Synchronized Team Run CTA */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleStartTogether()}
                    className="w-full py-3 px-4 rounded-2xl bg-[#00FF66] hover:bg-[#1ed760] disabled:opacity-50 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    <span>START TEAM RUN TOGETHER (3s SYNC)</span>
                  </button>

                  {/* Team Chat + Cheer + Leave Actions */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal('none');
                        setChatDrawerOpen(true, 'team');
                      }}
                      className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#F2B705]" />
                      <span>Team Chat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCheer()}
                      className="py-2 px-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Cheer</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLeaveSquad()}
                      className="py-2 px-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Leave</span>
                    </button>
                  </div>
                </div>

                {/* Live Teammate Roster */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="font-bold uppercase tracking-wider text-slate-400">
                      Squad Roster ({activeTeam.memberCount}/{activeTeam.maxMembers})
                    </span>
                    <span className="font-black text-[#00FF66]">
                      Live Squad Total: {activeTeam.combinedRunScore.toLocaleString()} pts
                    </span>
                  </div>

                  {activeTeam.members.map((m) => {
                    const isMe = m.playerId === identity.playerId;
                    return (
                      <div
                        key={m.playerId}
                        className={`p-3 rounded-2xl border flex items-center justify-between ${
                          isMe
                            ? 'bg-[#00FF66]/10 border-[#00FF66]/60'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs sm:text-sm text-white flex items-center gap-1.5 truncate">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                m.isRunning
                                  ? 'bg-[#00FF66] animate-ping'
                                  : m.isOnline
                                    ? 'bg-amber-400'
                                    : 'bg-slate-600'
                              }`}
                            />
                            <span className="truncate">{m.playerName}</span>
                            {m.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                            {isMe && (
                              <span className="px-1.5 rounded bg-[#00FF66] text-slate-950 text-[9px] font-black">
                                YOU
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {m.memberName} • {m.city} •{' '}
                            <span
                              className={
                                m.isRunning
                                  ? 'text-[#00FF66] font-bold'
                                  : m.isOnline
                                    ? 'text-amber-300'
                                    : 'text-slate-500'
                              }
                            >
                              {m.isRunning ? 'RUNNING LIVE' : m.isOnline ? 'READY' : 'OFFLINE'}
                            </span>
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-display font-black text-sm text-amber-300">
                            {m.currentScore.toLocaleString()}
                          </p>
                          <p className="text-[10px] text-slate-400">{m.distanceM}m</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                {/* Join by Code Card */}
                <div className="p-3.5 rounded-2xl bg-slate-950/85 border border-white/15 space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <LogIn className="w-3.5 h-3.5" />
                    Join a Friend&apos;s Squad by Code
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter 6-letter code (e.g. KIWI42)"
                      maxLength={8}
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-mono uppercase tracking-widest text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00FF66]"
                    />
                    <button
                      type="button"
                      disabled={busy || !joinCodeInput.trim()}
                      onClick={() => void handleJoinSquad()}
                      className="px-4 py-2 rounded-xl bg-[#00FF66] hover:bg-[#1ed760] disabled:opacity-50 text-slate-950 font-black text-xs shrink-0"
                    >
                      Join Squad
                    </button>
                  </div>
                </div>

                {/* Create New Squad Card */}
                <form
                  onSubmit={handleCreateSquad}
                  className="p-3.5 rounded-2xl bg-slate-950/85 border border-[#00FF66]/40 space-y-2.5"
                >
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#00FF66] flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    Create Your Own Squad (2–5 Players)
                  </span>
                  <input
                    type="text"
                    value={teamNameInput}
                    onChange={(e) => setTeamNameInput(e.target.value)}
                    placeholder={`Squad Name (e.g. ${identity.playerName}'s Express)`}
                    maxLength={28}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00FF66]"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPublic(true)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border ${
                          isPublic
                            ? 'bg-[#00FF66]/20 border-[#00FF66] text-[#00FF66]'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        <span>Open Public</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPublic(false)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border ${
                          !isPublic
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>Invite Only</span>
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] disabled:opacity-50 text-slate-950 font-black text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create Squad</span>
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-400">
                    🤝 Team Co-Op Bonus: 2 running = <strong>×1.25</strong>, 3 ={' '}
                    <strong>×1.50</strong>, 4 = <strong>×1.75</strong>, full 5-player OutStation
                    squad = <strong>×2.00</strong> score!
                  </p>
                </form>
              </>
            )}
          </div>
        )}

        {/* ================= TAB 2: OPEN PUBLIC SQUADS ================= */}
        {tab === 'open' && (
          <div className="mt-3 space-y-2">
            {openTeams.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-950/60 border border-white/10 text-center space-y-1.5">
                <Globe className="w-7 h-7 text-[#F2B705] mx-auto" />
                <p className="text-sm font-bold text-white">No open squads waiting right now!</p>
                <p className="text-xs text-slate-400">
                  Switch to <strong>My Squad</strong> to create a public squad and others can jump
                  in with 1 tap.
                </p>
              </div>
            ) : (
              openTeams.map((t) => (
                <div
                  key={t.code}
                  className="p-3 rounded-2xl bg-slate-950/80 border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm text-white truncate">{t.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Code <strong className="text-[#F2B705]">{t.code}</strong> • {t.memberCount}/
                      {t.maxMembers} runners
                      {t.activeRunners > 0 && (
                        <span className="text-[#00FF66] font-bold">
                          {' '}
                          • {t.activeRunners} running live
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || activeTeam?.code === t.code}
                    onClick={() => void handleJoinSquad(t.code)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#00FF66] hover:bg-[#1ed760] disabled:opacity-40 text-slate-950 font-black text-xs shrink-0"
                  >
                    {activeTeam?.code === t.code ? 'Joined' : 'Join'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* ================= TAB 3: TOP TEAMS LEADERBOARD ================= */}
        {tab === 'top' && (
          <div className="mt-3 space-y-2">
            {topTeams.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-950/60 border border-white/10 text-center space-y-1.5">
                <Trophy className="w-7 h-7 text-amber-400 mx-auto" />
                <p className="text-sm font-bold text-white">No squad scores recorded yet!</p>
                <p className="text-xs text-slate-400">
                  Form a squad and finish a run together to claim #1 on the Global Top Teams board!
                </p>
              </div>
            ) : (
              topTeams.map((t) => (
                <div
                  key={t.code}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    activeTeam?.code === t.code
                      ? 'bg-[#00FF66]/10 border-[#00FF66]'
                      : 'bg-slate-950/75 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-display font-black text-xs shrink-0 ${
                        t.rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : t.rank === 2
                            ? 'bg-slate-300 text-slate-950'
                            : t.rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      #{t.rank}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-white truncate">{t.name}</p>
                      <p className="text-[10px] text-slate-400">
                        {t.memberCount}/{t.maxMembers} players • Code {t.code}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-display font-black text-sm text-amber-300">
                      {t.bestTeamScore.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-400">Best Squad</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
