import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  Trophy,
  Send,
  MapPin,
  RefreshCw,
  Radio,
  Search,
  Users,
  Music,
  ChevronDown,
} from 'lucide-react';
import { useGameStore, getActiveMember } from '../../state/gameStore';
import {
  fetchLeaderboardPage,
  submitLeaderboardScorePage,
  autoSyncRunScoreToLeaderboard,
  getOrCreatePlayerIdentity,
  subscribeToLeaderboardUpdates,
  INDIAN_STATES,
  INDIAN_UNION_TERRITORIES,
  LeaderboardEntry,
  LeaderboardPageResponse,
} from '../../services/leaderboardService';

const PAGE_SIZE = 100;

export const LeaderboardModal: React.FC = () => {
  const state = useGameStore();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [totalGlobalStreams, setTotalGlobalStreams] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [currentUserRank, setCurrentUserRank] = useState<number | null>(null);
  const [currentUserEntry, setCurrentUserEntry] = useState<LeaderboardEntry | null>(null);

  const initialIdentity = getOrCreatePlayerIdentity();
  const [playerName, setPlayerName] = useState(initialIdentity.playerName);
  const [city, setCity] = useState(initialIdentity.city);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<'score' | 'streams'>('score');
  const [submitted, setSubmitted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const applyPageResponse = useCallback(
    (res: LeaderboardPageResponse, append: boolean) => {
      setEntries((prev) => (append ? [...prev, ...res.entries] : res.entries));
      setTotalPlayers(res.totalPlayers);
      setFilteredTotal(res.filteredTotal);
      setTotalGlobalStreams(res.totalGlobalStreams);
      setHasMore(res.hasMore);
      setCurrentUserRank(res.currentUserRank);
      setCurrentUserEntry(res.currentUserEntry);
      if (res.currentUserEntry?.songsStreamed) {
        useGameStore.getState().hydrateCloudStreamCount(res.currentUserEntry.songsStreamed);
      }
    },
    []
  );

  // Debounce search input so typing searches smoothly across 100,000+ players
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  const refreshRankings = useCallback(
    async (opts?: { search?: string; sort?: 'score' | 'streams' }) => {
      setIsSyncing(true);
      try {
        const res = await fetchLeaderboardPage({
          offset: 0,
          limit: PAGE_SIZE,
          search: opts?.search ?? debouncedSearch,
          sortBy: opts?.sort ?? sortBy,
        });
        applyPageResponse(res, false);
      } finally {
        setIsSyncing(false);
      }
    },
    [applyPageResponse, debouncedSearch, sortBy]
  );

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const res = await fetchLeaderboardPage({
        offset: entries.length,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        sortBy,
      });
      applyPageResponse(res, true);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Sync local score/streams when modal opens
  useEffect(() => {
    if (state.activeModal !== 'leaderboard') return;
    const identity = getOrCreatePlayerIdentity();
    setPlayerName(identity.playerName);
    setCity(identity.city);
    setSubmitted(false);

    const st = useGameStore.getState();
    const bestToSync = Math.max(Math.floor(st.score), st.bestScore);
    if (bestToSync > 0 || st.totalStreamsCount > 0) {
      setIsSyncing(true);
      const activeMember = getActiveMember(st);
      void autoSyncRunScoreToLeaderboard({
        score: bestToSync,
        distanceM: Math.max(Math.floor(st.distanceM), Math.floor(bestToSync / 12)),
        favoriteMember: activeMember.fullName,
        songsStreamed: st.totalStreamsCount,
      })
        .then((res) => applyPageResponse(res, false))
        .finally(() => setIsSyncing(false));
    } else {
      void refreshRankings({ search: '', sort: sortBy });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.activeModal]);

  // Refetch when search query or sort mode changes while modal is open
  useEffect(() => {
    if (state.activeModal !== 'leaderboard') return;
    void refreshRankings({ search: debouncedSearch, sort: sortBy });
  }, [debouncedSearch, sortBy, state.activeModal, refreshRankings]);

  // Auto-poll live global rankings while open (preserves loaded pages count if viewing page 1)
  useEffect(() => {
    if (state.activeModal !== 'leaderboard') return;
    const pollTimer = window.setInterval(() => {
      if (entries.length <= PAGE_SIZE) {
        void fetchLeaderboardPage({
          offset: 0,
          limit: PAGE_SIZE,
          search: debouncedSearch,
          sortBy,
        }).then((res) => applyPageResponse(res, false));
      }
    }, 30000);
    const unsub = subscribeToLeaderboardUpdates(() => {
      void fetchLeaderboardPage({
        offset: 0,
        limit: Math.max(PAGE_SIZE, entries.length),
        search: debouncedSearch,
        sortBy,
      }).then((res) => applyPageResponse(res, false));
    });

    return () => {
      window.clearInterval(pollTimer);
      unsub();
    };
  }, [state.activeModal, debouncedSearch, sortBy, entries.length, applyPageResponse]);

  if (state.activeModal !== 'leaderboard') return null;

  const handlePostScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) return;
    const identity = getOrCreatePlayerIdentity();
    const activeMember = getActiveMember(state);
    setIsSyncing(true);
    try {
      const updated = await submitLeaderboardScorePage({
        playerId: identity.playerId,
        playerName: playerName.trim(),
        city: city.trim() || 'Maharashtra',
        score: Math.max(Math.floor(state.score), state.bestScore),
        distanceM: Math.max(Math.floor(state.distanceM), Math.floor(state.bestScore / 12)),
        favoriteMember: activeMember.fullName,
        songsStreamed: state.totalStreamsCount,
        sortBy,
      });
      applyPageResponse(updated, false);
      setSubmitted(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const displayedLifetimeStreams = Math.max(
    state.totalStreamsCount,
    currentUserEntry?.songsStreamed ?? 0
  );
  const currentUserVisibleInList = entries.some((e) => e.isCurrentUser);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md select-none">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-amber-400/40 shadow-2xl p-4 sm:p-5 text-white max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 flex items-center justify-center text-slate-950 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-black text-base sm:text-lg leading-tight">
                  All-India OutStation Fan Leaderboard
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
                  <Radio className="w-2.5 h-2.5 animate-pulse" />
                  LIVE
                </span>
              </div>
              <p className="text-[11px] text-amber-300">
                Every Player Worldwide • Cumulative Lifetime Website Streams
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void refreshRankings()}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300"
              title="Refresh Live Rankings"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => state.setActiveModal('none')}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Global Totals Banner */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="p-2.5 rounded-2xl bg-slate-950/75 border border-white/10 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Total Players
              </p>
              <p className="font-display font-black text-sm sm:text-base text-white leading-tight">
                {totalPlayers.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/75 border border-[#1DB954]/30 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#1DB954]/15 border border-[#1DB954]/50 flex items-center justify-center text-[#00FF66] shrink-0">
              <Music className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Total Streams
              </p>
              <p className="font-display font-black text-sm sm:text-base text-[#00FF66] leading-tight">
                {totalGlobalStreams.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* Runner Identity & Custom Fan Handle Form */}
        <form
          onSubmit={handlePostScore}
          className="mt-3 p-3.5 rounded-2xl bg-slate-950/80 border border-white/10 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-300">
              Best:{' '}
              <strong className="text-amber-400">{state.bestScore.toLocaleString()} pts</strong>
              {currentUserRank !== null && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-black">
                  Rank #{currentUserRank.toLocaleString()} of {totalPlayers.toLocaleString()}
                </span>
              )}
            </span>
            <span className="text-[#00FF66] font-bold">
              {displayedLifetimeStreams.toLocaleString()} Total Streams
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={playerName}
              onChange={(e) => {
                setPlayerName(e.target.value);
                setSubmitted(false);
              }}
              placeholder="Your Fan Handle (e.g. Riya_OS)"
              maxLength={22}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setSubmitted(false);
              }}
              aria-label="Select Indian State or Union Territory"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400 max-w-full sm:max-w-[165px]"
            >
              <optgroup label="Indian States (28)">
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Union Territories (8)">
                {INDIAN_UNION_TERRITORIES.map((ut) => (
                  <option key={ut} value={ut}>
                    {ut}
                  </option>
                ))}
              </optgroup>
            </select>
            <button
              type="submit"
              disabled={!playerName.trim() || isSyncing}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitted ? 'Synced!' : 'Save & Sync'}</span>
            </button>
          </div>
          <p className="text-[10px] text-slate-400">
            ✨ Every run and every OutStation stream on this site automatically adds to your
            cumulative global record under{' '}
            <strong className="text-amber-300">{playerName || initialIdentity.playerName}</strong>.
          </p>
        </form>

        {/* Search & Sort Controls (Works across 100,000+ players) */}
        <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any player, state, or band member..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950/90 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setSortBy('score')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-all ${
                sortBy === 'score'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Top Scores
            </button>
            <button
              type="button"
              onClick={() => setSortBy('streams')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-all ${
                sortBy === 'streams'
                  ? 'bg-[#1DB954] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Top Streams
            </button>
          </div>
        </div>

        {/* Pinned Current User Row when ranked below currently loaded pages */}
        {currentUserEntry && !currentUserVisibleInList && !debouncedSearch && (
          <div className="mt-3 p-3 rounded-2xl bg-amber-400/15 border border-amber-400 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="min-w-[34px] px-1.5 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-display font-black text-[11px] shrink-0">
                #{(currentUserRank ?? currentUserEntry.rank ?? 0).toLocaleString()}
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-xs sm:text-sm text-white truncate flex items-center gap-1.5">
                  <span>{currentUserEntry.playerName}</span>
                  <span className="px-1.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                    YOUR RANK
                  </span>
                </p>
                <p className="text-[10px] text-slate-300 flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-0.5 text-cyan-300">
                    <MapPin className="w-2.5 h-2.5" />
                    {currentUserEntry.city}
                  </span>
                  <span>•</span>
                  <span className="text-[#00FF66] font-bold">
                    {currentUserEntry.songsStreamed.toLocaleString()} streams
                  </span>
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="font-display font-black text-sm text-amber-300">
                {currentUserEntry.score.toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-400">{currentUserEntry.distanceM}m</p>
            </div>
          </div>
        )}

        {/* Rankings Table (Unlimited Players via Pagination) */}
        <div className="mt-3 space-y-2">
          {entries.length === 0 && !isSyncing && (
            <div className="p-6 rounded-2xl bg-slate-950/60 border border-white/10 text-center space-y-1.5">
              <Trophy className="w-7 h-7 text-amber-400 mx-auto" />
              <p className="font-display font-bold text-sm text-white">
                {debouncedSearch
                  ? `No players matched "${debouncedSearch}"`
                  : 'No runs recorded yet!'}
              </p>
              <p className="text-xs text-slate-400">
                {debouncedSearch
                  ? 'Try another handle, Indian state, or band member name.'
                  : 'Complete a run or stream OutStation to claim #1 on the live global leaderboard.'}
              </p>
            </div>
          )}

          {entries.map((entry, idx) => {
            const rankNum = entry.rank ?? idx + 1;
            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between p-3 rounded-2xl border ${
                  entry.isCurrentUser
                    ? 'bg-amber-400/15 border-amber-400'
                    : rankNum <= 3
                    ? 'bg-slate-800/80 border-white/15'
                    : 'bg-slate-950/60 border-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div
                    className={`min-w-[30px] px-1.5 h-7 rounded-lg flex items-center justify-center font-display font-black text-[11px] shrink-0 ${
                      rankNum === 1
                        ? 'bg-amber-400 text-slate-950'
                        : rankNum === 2
                        ? 'bg-slate-300 text-slate-950'
                        : rankNum === 3
                        ? 'bg-amber-700 text-white'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    #{rankNum.toLocaleString()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-xs sm:text-sm text-white truncate flex items-center gap-1.5">
                      <span>{entry.playerName}</span>
                      {entry.isCurrentUser && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                          YOU
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-0.5 text-cyan-300">
                        <MapPin className="w-2.5 h-2.5" />
                        {entry.city}
                      </span>
                      <span>•</span>
                      <span>{entry.favoriteMember}</span>
                      <span>•</span>
                      <span className="text-[#1DB954] font-bold">
                        {entry.songsStreamed.toLocaleString()} streams
                      </span>
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-display font-black text-sm text-amber-300">
                    {entry.score.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-slate-400">{entry.distanceM}m</p>
                </div>
              </div>
            );
          })}

          {/* Load More / Pagination Footer */}
          {entries.length > 0 && (
            <div className="pt-2 flex flex-col items-center gap-2">
              <p className="text-[11px] text-slate-400">
                Showing <strong className="text-white">{entries.length.toLocaleString()}</strong> of{' '}
                <strong className="text-amber-300">{filteredTotal.toLocaleString()}</strong>{' '}
                {debouncedSearch ? 'matching players' : 'global players'}
              </p>
              {hasMore && (
                <button
                  type="button"
                  onClick={() => void handleLoadMore()}
                  disabled={isLoadingMore}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 border border-white/15 text-xs font-black text-white flex items-center justify-center gap-1.5"
                >
                  <ChevronDown className="w-4 h-4 text-amber-400" />
                  <span>
                    {isLoadingMore
                      ? 'Loading More Players...'
                      : `Load Next ${Math.min(PAGE_SIZE, filteredTotal - entries.length).toLocaleString()} Players`}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
