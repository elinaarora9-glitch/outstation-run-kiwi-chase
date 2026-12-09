/**
 * High-Resolution (1080x1920) Instagram Story Score Card Generator
 * Renders a vibrant OutStation x Kiwi Chase branded vertical score poster via HTML5 Canvas.
 */

export interface ScoreCardPayload {
  score: number;
  bestScore: number;
  distanceM: number;
  notesCollected: number;
  relaysCompleted: number;
  runnerName: string;
  runnerColor: string;
  trackTitle: string;
  zoneName: string;
  sessionStreams: number;
}

export function generateInstagramStoryScoreCard(payload: ScoreCardPayload): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Deep Concert Night Gradient Background
  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1920);
  bgGrad.addColorStop(0, '#070913');
  bgGrad.addColorStop(0.45, '#170B2B');
  bgGrad.addColorStop(1, '#091D26');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 1920);

  // 2. Neon Concert Grid & Glow Orbs
  ctx.save();
  const orb1 = ctx.createRadialGradient(220, 340, 20, 220, 340, 480);
  orb1.addColorStop(0, `${payload.runnerColor}66`);
  orb1.addColorStop(1, 'transparent');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, 1080, 1920);

  const orb2 = ctx.createRadialGradient(880, 1480, 20, 880, 1480, 520);
  orb2.addColorStop(0, 'rgba(0, 255, 102, 0.32)');
  orb2.addColorStop(1, 'transparent');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.restore();

  // 3. Top OutStation Indian Railways Ticket Header Badge
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.roundRect(90, 110, 900, 74, 37);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = '900 30px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('INDIAN RAILWAYS • OUTSTATION CONCERT EXPRESS • VIP PASS', 540, 158);

  // 4. Game Title Logo
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 94px "Outfit", system-ui, sans-serif';
  ctx.shadowColor = '#FF1E8E';
  ctx.shadowBlur = 28;
  ctx.fillText('OUTSTATION RUN', 540, 310);

  ctx.fillStyle = '#00FF66';
  ctx.font = '800 54px "Outfit", system-ui, sans-serif';
  ctx.shadowColor = '#00FF66';
  ctx.shadowBlur = 22;
  ctx.fillText('🐾 KIWI CHASE • UNOFFICIAL FAN RUN 🐾', 540, 385);
  ctx.shadowBlur = 0;

  // 5. Stylized Kiwi the Black Cat Silhouette with Glowing Green Eyes
  ctx.save();
  ctx.translate(540, 550);
  // Cat head
  ctx.fillStyle = '#0B0D13';
  ctx.strokeStyle = '#00FF66';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 15, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Left & Right pointed ears
  ctx.beginPath();
  ctx.moveTo(-72, -25);
  ctx.lineTo(-92, -105);
  ctx.lineTo(-22, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(72, -25);
  ctx.lineTo(92, -105);
  ctx.lineTo(22, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing emerald eyes
  ctx.fillStyle = '#00FF66';
  ctx.shadowColor = '#00FF66';
  ctx.shadowBlur = 25;
  ctx.beginPath();
  ctx.ellipse(-30, 8, 18, 12, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(30, 8, 18, 12, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Vertical cat pupils
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#051B0C';
  ctx.beginPath();
  ctx.ellipse(-30, 8, 5, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(30, 8, 5, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Main Score Glass Card
  ctx.fillStyle = 'rgba(17, 24, 46, 0.88)';
  ctx.strokeStyle = payload.runnerColor;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(90, 690, 900, 680, 42);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('FINAL RUN SCORE', 540, 775);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 138px "Outfit", system-ui, sans-serif';
  ctx.shadowColor = payload.runnerColor;
  ctx.shadowBlur = 30;
  ctx.fillText(payload.score.toLocaleString(), 540, 915);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#FACC15';
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`PERSONAL BEST: ${payload.bestScore.toLocaleString()}`, 540, 980);

  // Stats Grid inside card
  const stats = [
    { label: 'DISTANCE RUN', value: `${Math.floor(payload.distanceM)} m` },
    { label: 'MUSIC NOTES', value: `🎵 ${payload.notesCollected}` },
    { label: 'BATON RELAYS', value: `⚡ ${payload.relaysCompleted}` },
    { label: 'ACTIVE RUNNER', value: payload.runnerName },
  ];

  stats.forEach((st, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = col === 0 ? 315 : 765;
    const y = 1090 + row * 145;

    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(x - 185, y - 55, 370, 115, 22);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(st.label, x, y - 12);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 40px "Outfit", system-ui, sans-serif';
    ctx.fillText(st.value, x, y + 38);
  });

  // 7. Now Streaming Spotify Banner
  ctx.fillStyle = 'rgba(29, 185, 84, 0.18)';
  ctx.strokeStyle = '#1DB954';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(90, 1430, 900, 185, 32);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1DB954';
  ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('🎧 SOUNDTRACK STREAMED ON SPOTIFY', 540, 1490);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 42px "Outfit", system-ui, sans-serif';
  ctx.fillText(`"${payload.trackTitle}" — OutStation`, 540, 1550);

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `Zone Reached: ${payload.zoneName} • ${payload.sessionStreams} OutStation streams this session`,
    540,
    1592
  );

  // 8. Footer Call-to-Action
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 36px "Outfit", system-ui, sans-serif';
  ctx.fillText('CAN YOU OUTRUN KIWI? PLAY & STREAM OUTSTATION!', 540, 1740);

  ctx.fillStyle = '#FF6B00';
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('#OutStationRun #KiwiChase #OutStationBand', 540, 1795);

  return canvas.toDataURL('image/png');
}
