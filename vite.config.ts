import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface LocalApiEntry {
  id: string;
  playerId?: string;
  playerName: string;
  city: string;
  score: number;
  distanceM: number;
  favoriteMember: string;
  songsStreamed: number;
  createdAt: string;
}

const devLeaderboardStore: LocalApiEntry[] = [];

function localLeaderboardApiPlugin(): Plugin {
  return {
    name: 'local-leaderboard-api',
    configureServer(server) {
      server.middlewares.use('/api/leaderboard', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');

        if (req.method === 'POST') {
          let bodyStr = '';
          req.on('data', (chunk) => {
            bodyStr += chunk;
          });
          req.on('end', () => {
            try {
              const incoming = JSON.parse(bodyStr) as LocalApiEntry & { streamDelta?: number };
              if (
                incoming &&
                (typeof incoming.score === 'number' ||
                  typeof incoming.streamDelta === 'number' ||
                  typeof incoming.songsStreamed === 'number')
              ) {
                const key = (incoming.playerId || incoming.playerName || incoming.id)
                  .trim()
                  .toLowerCase();
                const existingIdx = devLeaderboardStore.findIndex(
                  (e) =>
                    (e.playerId || e.playerName || e.id).trim().toLowerCase() === key
                );
                const delta = Math.max(0, Math.floor(Number(incoming.streamDelta) || 0));
                if (existingIdx >= 0) {
                  const prev = devLeaderboardStore[existingIdx];
                  devLeaderboardStore[existingIdx] = {
                    ...prev,
                    ...incoming,
                    score: Math.max(prev.score, incoming.score || 0),
                    distanceM: Math.max(prev.distanceM, incoming.distanceM || 0),
                    songsStreamed: Math.max(
                      prev.songsStreamed + delta,
                      incoming.songsStreamed || 0
                    ),
                  };
                } else {
                  devLeaderboardStore.push({
                    ...incoming,
                    id: incoming.id || `run_${Date.now()}`,
                    score: Math.max(0, incoming.score || 0),
                    distanceM: Math.max(0, incoming.distanceM || 0),
                    songsStreamed: Math.max(delta, incoming.songsStreamed || 0),
                    createdAt: new Date().toISOString().slice(0, 10),
                  });
                }
              }
            } catch {
              // Ignore malformed JSON
            }
            const sorted = [...devLeaderboardStore]
              .sort((a, b) => b.score - a.score)
              .map((item, idx) => ({ ...item, rank: idx + 1 }));
            const totalGlobalStreams = sorted.reduce((acc, e) => acc + (e.songsStreamed || 0), 0);
            res.end(
              JSON.stringify({
                ok: true,
                totalPlayers: sorted.length,
                filteredTotal: sorted.length,
                totalGlobalStreams,
                offset: 0,
                limit: 100,
                hasMore: sorted.length > 100,
                updatedAt: new Date().toISOString(),
                entries: sorted.slice(0, 100),
              })
            );
          });
          return;
        }

        const sorted = [...devLeaderboardStore]
          .sort((a, b) => b.score - a.score)
          .map((item, idx) => ({ ...item, rank: idx + 1 }));
        const totalGlobalStreams = sorted.reduce((acc, e) => acc + (e.songsStreamed || 0), 0);
        res.end(
          JSON.stringify({
            ok: true,
            totalPlayers: sorted.length,
            filteredTotal: sorted.length,
            totalGlobalStreams,
            offset: 0,
            limit: 100,
            hasMore: sorted.length > 100,
            updatedAt: new Date().toISOString(),
            entries: sorted.slice(0, 100),
          })
        );
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localLeaderboardApiPlugin()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/index.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
});
