import { COLS, ROWS, getFrogHopKinematics } from './rules';
import type {
  Enemy,
  EnemyProjectile,
  FloatingText,
  GamePhase,
  Mower,
  Particle,
  Plant,
  Projectile,
  SunItem,
  ToolSelection,
} from './types';

export interface RenderState {
  ctx: CanvasRenderingContext2D;
  canvasWidth: number;
  canvasHeight: number;
  cellW: number;
  cellH: number;
  screenShake: number;
  gameState: GamePhase;
  isPaused: boolean;
  selectedPlant: ToolSelection;
  hoverCell: { row: number; col: number } | null;
  plants: Plant[];
  enemies: Enemy[];
  projectiles: Projectile[];
  enemyProjectiles: EnemyProjectile[];
  suns: SunItem[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  mowers: Mower[];
}

export function renderGardenFrame(state: RenderState): void {
  const {
    ctx,
    canvasWidth,
    canvasHeight,
    cellW,
    cellH,
    screenShake,
    gameState,
    isPaused,
    selectedPlant,
    hoverCell,
    plants,
    enemies,
    projectiles,
    enemyProjectiles,
    suns,
    particles,
    floatingTexts,
    mowers,
  } = state;

  // Skala adaptif berbasis ukuran petak aktual agar Kuda, Padi MBG, Sawit Kopdes,
  // Garuda Danantara, dan Kodok selalu proporsional di HP (potret/lanskap), tablet, maupun desktop.
  const cellMin = Math.min(cellW * 1.18, cellH);
  const entityScale = Math.max(0.72, Math.min(2.02, cellMin / 58));
  const widthCap = Math.max(0.74, Math.min(2.02, cellW / 46));
  const unitScale = Math.min(entityScale, widthCap);
  const portraitStretchY = 1.0;

  ctx.save();
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  if (screenShake > 0) {
    const sx = (Math.random() - 0.5) * screenShake;
    const sy = (Math.random() - 0.5) * screenShake;
    ctx.translate(sx, sy);
  }

  // 1. Gambar Petak Catur Rumput Kebun (Cozy Sage Pastel)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const isEven = (r + c) % 2 === 0;
      ctx.fillStyle = isEven ? '#DCE5D2' : '#D1DEC4';
      ctx.fillRect(c * cellW, r * cellH, cellW + 0.5, cellH + 0.5);
    }
  }

  // Pratinjau Petak Hover Saat Memilih Tanaman / Sekop
  if (gameState === 'playing' && !isPaused && selectedPlant && hoverCell) {
    const { row, col } = hoverCell;
    const hasPlant = plants.some((p) => p.row === row && p.col === col);
    if (selectedPlant === 'shovel') {
      ctx.fillStyle = hasPlant ? 'rgba(184, 74, 66, 0.22)' : 'rgba(92, 77, 60, 0.10)';
      ctx.strokeStyle = hasPlant ? '#B84A42' : '#8C7A68';
    } else {
      ctx.fillStyle = !hasPlant ? 'rgba(120, 173, 110, 0.25)' : 'rgba(184, 74, 66, 0.18)';
      ctx.strokeStyle = !hasPlant ? '#5E8F55' : '#B84A42';
    }
    ctx.lineWidth = 2;
    ctx.fillRect(col * cellW + 2, row * cellH + 2, cellW - 4, cellH - 4);
    ctx.strokeRect(col * cellW + 2, row * cellH + 2, cellW - 4, cellH - 4);
  }

  // 2. Gambar Kuda Penjaga Kebun (Pelindung Jalur — diperbesar agar gagah & jelas)
  mowers.forEach((m) => {
    if (m.used) return;
    const horseScaleX = Math.min(unitScale * 1.24, Math.max(0.76, cellW / 49));
    const horseScaleY = horseScaleX * portraitStretchY;
    const mx = m.x + Math.max(19 * horseScaleX, Math.min(cellW * 0.44, 36 * horseScaleX));
    const gallopT = m.active ? performance.now() * 0.025 : 0;
    const bob = m.active ? Math.abs(Math.sin(gallopT)) * 4 : 0;
    const my = m.y + cellH * 0.04 - bob;

    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(horseScaleX, horseScaleY);

    // Bayangan di rumput
    ctx.fillStyle = 'rgba(74, 63, 53, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 17 + bob / horseScaleY, 18, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const legSwing = m.active ? Math.sin(gallopT) * 6.5 : 0;

    // Ekor kuda berkibar di kiri
    ctx.strokeStyle = '#3F2316';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.quadraticCurveTo(-20 - (m.active ? 4 : 0), 2, -18, 11);
    ctx.stroke();

    // Kaki kuda (4 kaki gagah)
    ctx.strokeStyle = '#6E3A20';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(-11 - legSwing * 0.7, 17);
    ctx.moveTo(-4, 6);
    ctx.lineTo(-3 + legSwing * 0.5, 17);
    ctx.moveTo(6, 6);
    ctx.lineTo(5 - legSwing * 0.5, 17);
    ctx.moveTo(11, 6);
    ctx.lineTo(12 + legSwing * 0.8, 17);
    ctx.stroke();

    // Badan kuda cokelat hangat besar
    ctx.fillStyle = '#A85C34';
    ctx.strokeStyle = '#4A2B1B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 15, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pelana emas penjaga kebun
    ctx.fillStyle = '#E8B948';
    ctx.strokeStyle = '#6E4F1D';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-6, -6.5, 11, 8, 3);
    ctx.fill();
    ctx.stroke();

    // Leher & Surai kuda
    ctx.fillStyle = '#A85C34';
    ctx.strokeStyle = '#4A2B1B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(7, 1);
    ctx.lineTo(11, -12.5);
    ctx.lineTo(17.5, -10.5);
    ctx.lineTo(14.5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Surai cokelat tua di tengkuk
    ctx.strokeStyle = '#3F2316';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(11, -12.5);
    ctx.stroke();

    // Kepala & Moncong kuda menghadap kanan
    ctx.fillStyle = '#B5663C';
    ctx.strokeStyle = '#4A2B1B';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(16.5, -11, 7.5, 4.9, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Moncong krem putih & telinga runcing
    ctx.fillStyle = '#FFF3DF';
    ctx.beginPath();
    ctx.ellipse(21.5, -9, 2.5, 2.2, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#A85C34';
    ctx.beginPath();
    ctx.moveTo(12, -14.5);
    ctx.lineTo(13.8, -19.5);
    ctx.lineTo(16.5, -14.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mata berbinar
    ctx.fillStyle = '#2A1810';
    ctx.beginPath();
    ctx.arc(16.2, -12, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });

  // 3. Gambar Tanaman Kebun (Padi MBG, Sawit Kopdes, Garuda Danantara, Pengebom)
  plants.forEach((p) => {
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.54;
    const sway = Math.sin(p.animPhase) * 2.5;
    const plantScaleX = Math.min(unitScale * 1.12, Math.max(0.82, cellW / 47));
    const plantScaleY = plantScaleX * portraitStretchY;

    ctx.fillStyle = 'rgba(74, 63, 53, 0.17)';
    ctx.beginPath();
    ctx.ellipse(cx, p.y + p.h * 0.86, p.w * 0.32, 6.5 * unitScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(plantScaleX, plantScaleY);

    if (p.type === 'sunflower') {
      // PADI "MBG" — Rumpun Padi Emas Penghasil Butiran Beras
      const riceSway = sway * 0.7;

      ctx.fillStyle = 'rgba(245, 212, 110, 0.22)';
      ctx.beginPath();
      ctx.arc(0, -1, 22, 0, Math.PI * 2);
      ctx.fill();

      const leaves = [
        { cx: -12, cy: -9, ex: -20, ey: 5 },
        { cx: -6, cy: -14, ex: -15, ey: -5 },
        { cx: 6, cy: -14, ex: 15, ey: -5 },
        { cx: 12, cy: -9, ex: 20, ey: 5 },
      ];
      leaves.forEach((lf, idx) => {
        ctx.strokeStyle = idx % 2 === 0 ? '#4D7D44' : '#659B59';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 13);
        ctx.quadraticCurveTo(lf.cx + riceSway * 0.4, lf.cy, lf.ex + riceSway, lf.ey);
        ctx.stroke();
      });

      const stalks = [
        { bx: -4.5, tx: -13 + riceSway, ty: -16, droopX: -19 + riceSway, droopY: -5 },
        { bx: 0, tx: 0 + riceSway * 0.9, ty: -21, droopX: 6.5 + riceSway, droopY: -11 },
        { bx: 4.5, tx: 13 + riceSway, ty: -16, droopX: 19 + riceSway, droopY: -5 },
      ];

      stalks.forEach((st) => {
        ctx.strokeStyle = '#6A9C58';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(st.bx, 13);
        ctx.quadraticCurveTo(st.tx * 0.65, -4, st.tx, st.ty);
        ctx.quadraticCurveTo((st.tx + st.droopX) * 0.55, st.ty - 3, st.droopX, st.droopY);
        ctx.stroke();

        for (let k = 0; k <= 4; k++) {
          const t = k / 4;
          const kx = st.tx + (st.droopX - st.tx) * t;
          const ky = st.ty + (st.droopY - st.ty) * t - Math.sin(t * Math.PI) * 2.5;
          ctx.fillStyle = k % 2 === 0 ? '#F2C94C' : '#F8DE7E';
          ctx.strokeStyle = '#9E7322';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(kx, ky, 2.9, 1.85, t * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      });

      // Papan Nama Bertuliskan "MBG"
      ctx.fillStyle = '#FFFDF5';
      ctx.strokeStyle = '#5E8F55';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-14, 4.5, 28, 12, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#3F6E38';
      ctx.font = `800 8.5px 'Fredoka', 'Nunito', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('MBG', 0, 13.2);
    } else if (p.type === 'peashooter') {
      // POHON SAWIT "KOPDES" — Penembak Buah Sawit
      const crownX = sway * 0.45 - p.recoil * 0.85;
      const crownY = -10;

      ctx.fillStyle = '#8C6239';
      ctx.strokeStyle = '#4A3420';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-6.5, 20);
      ctx.quadraticCurveTo(-5, 4, crownX - 3.8, crownY + 4);
      ctx.lineTo(crownX + 4.4, crownY + 4);
      ctx.quadraticCurveTo(5.5, 4, 7, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#5E4025';
      ctx.lineWidth = 1.5;
      for (let r = 0; r < 3; r++) {
        const ry = 14 - r * 6;
        ctx.beginPath();
        ctx.moveTo(-4.5 + r * 0.3, ry);
        ctx.lineTo(4.5 - r * 0.2, ry - 1.5);
        ctx.stroke();
      }

      const fronds = [
        { ang: -2.65, len: 22, droop: 7 },
        { ang: -2.05, len: 23, droop: 4 },
        { ang: -0.95, len: 23, droop: 4 },
        { ang: -0.35, len: 24, droop: 6 },
      ];
      fronds.forEach((fr, idx) => {
        const ex = crownX + Math.cos(fr.ang) * fr.len;
        const ey = crownY + Math.sin(fr.ang) * fr.len + fr.droop;
        ctx.strokeStyle = idx % 2 === 0 ? '#3F5C3A' : '#4F7A48';
        ctx.lineWidth = 5.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(crownX, crownY);
        ctx.quadraticCurveTo(
          (crownX + ex) * 0.5,
          crownY + Math.sin(fr.ang) * fr.len * 0.9 - 4,
          ex,
          ey
        );
        ctx.stroke();

        ctx.strokeStyle = '#78AD6E';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(crownX, crownY);
        ctx.quadraticCurveTo(
          (crownX + ex) * 0.5,
          crownY + Math.sin(fr.ang) * fr.len * 0.9 - 4,
          ex,
          ey
        );
        ctx.stroke();
      });

      const fruitOffsets = [
        { fx: -4, fy: 4 },
        { fx: 1, fy: 6.5 },
        { fx: 6.5, fy: 3.5 },
      ];
      fruitOffsets.forEach((fo) => {
        ctx.fillStyle = '#E06428';
        ctx.strokeStyle = '#6B2A14';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(crownX + fo.fx, crownY + fo.fy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      ctx.fillStyle = '#5E8F55';
      ctx.strokeStyle = '#3F5C3A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(crownX + 5, crownY - 3, 13.5, 8.5, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#E86A28';
      ctx.beginPath();
      ctx.arc(crownX + 16.5, crownY + 1.2, 3.4, 0, Math.PI * 2);
      ctx.fill();

      // Pita KOPDES di pangkal batang sawit
      ctx.fillStyle = '#FFFDF5';
      ctx.strokeStyle = '#6E4F1D';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-14, 10.5, 28, 8.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5C4D3C';
      ctx.font = `800 6.2px 'Fredoka', 'Nunito', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('KOPDES', 0, 16.8);
    } else if (p.type === 'wallnut') {
      // GARUDA "DANANTARA" — Penjaga Tangguh Bersayap Emas & Perisai Kebun
      const hpRatio = p.hp / p.maxHp;
      const wingFlap = Math.sin(p.animPhase * 1.6) * 2.2;

      // Aura perlindungan zamrud halus
      ctx.fillStyle = 'rgba(232, 185, 72, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 1, 22, 0, Math.PI * 2);
      ctx.fill();

      // Sayap Kiri & Kanan Garuda Emas
      ctx.fillStyle = '#E5A93B';
      ctx.strokeStyle = '#6A3E12';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-8, 1);
      ctx.quadraticCurveTo(-22, -9 + wingFlap, -19, -18 + wingFlap);
      ctx.quadraticCurveTo(-13, -12 + wingFlap, -7, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8, 1);
      ctx.quadraticCurveTo(22, -9 + wingFlap, 19, -18 + wingFlap);
      ctx.quadraticCurveTo(13, -12 + wingFlap, 7, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Badan Garuda Gagah
      ctx.fillStyle = '#D48B28';
      ctx.strokeStyle = '#6A3E12';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 4, 12.5, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Jambul Mahkota Garuda di Kepala
      ctx.fillStyle = '#F7CA54';
      ctx.strokeStyle = '#6A3E12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -15);
      ctx.lineTo(-7, -23);
      ctx.lineTo(-1, -18);
      ctx.lineTo(2, -24);
      ctx.lineTo(5, -18);
      ctx.lineTo(8, -21);
      ctx.lineTo(5, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kepala Garuda
      ctx.fillStyle = '#F7CA54';
      ctx.strokeStyle = '#6A3E12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -10.5, 9.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mata Garuda Berani
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.arc(-3.5, -11.5, 2.5, 0, Math.PI * 2);
      ctx.arc(3.5, -11.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2A1810';
      ctx.beginPath();
      ctx.arc(-3.1, -11.5, 1.3, 0, Math.PI * 2);
      ctx.arc(3.9, -11.5, 1.3, 0, Math.PI * 2);
      ctx.fill();

      // Paruh Emas Menghadap Kanan (Ke Arah Musuh)
      ctx.fillStyle = '#FFF0B5';
      ctx.strokeStyle = '#6A3E12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -9.5);
      ctx.lineTo(13.5, -7);
      ctx.lineTo(4, -4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Perisai Zamrud Danantara di Dada
      ctx.fillStyle = hpRatio < 0.35 ? '#A65246' : '#4E8C4B';
      ctx.strokeStyle = '#FFE082';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-8.5, -1.5);
      ctx.lineTo(8.5, -1.5);
      ctx.lineTo(7.5, 7.5);
      ctx.lineTo(0, 13.5);
      ctx.lineTo(-7.5, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Retak perisai jika HP menipis
      if (hpRatio < 0.66) {
        ctx.strokeStyle = '#FFF3C4';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-3, 0);
        ctx.lineTo(1, 5);
        ctx.lineTo(-1, 9);
        ctx.stroke();
      }

      // Pita bertuliskan DANANTARA di kaki
      ctx.fillStyle = '#FFFDF5';
      ctx.strokeStyle = '#6A3E12';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-20, 12.5, 40, 8.4, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3F6E38';
      ctx.font = `800 5.1px 'Fredoka', 'Nunito', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('DANANTARA', 0, 18.4);
    } else if (p.type === 'bomb') {
      const pulse = 1 + Math.sin(p.animPhase * 6) * 0.1;
      ctx.translate(0, 4);
      ctx.strokeStyle = 'rgba(224, 100, 72, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 23 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#3B3734';
      ctx.strokeStyle = '#1F1C1A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#C49A6C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(6, -13);
      ctx.quadraticCurveTo(13, -19, 16, -15);
      ctx.stroke();

      ctx.fillStyle = '#F0C85A';
      ctx.beginPath();
      ctx.arc(16, -15, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (p.type !== 'bomb' && p.hp < p.maxHp) {
      const bw = 30;
      const ratio = Math.max(0, p.hp / p.maxHp);
      ctx.fillStyle = 'rgba(43, 49, 59, 0.72)';
      ctx.fillRect(-bw / 2, -28, bw, 4.2);
      ctx.fillStyle = ratio > 0.4 ? '#78AD6E' : '#D95B52';
      ctx.fillRect(-bw / 2, -28, bw * ratio, 4.2);
    }

    ctx.restore();
  });

  // 4. Gambar Peluru Buah Sawit (dari Sawit Kopdes)
  projectiles.forEach((pr) => {
    const r = pr.radius * unitScale * 1.12;
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.fillStyle = '#E86A28';
    ctx.strokeStyle = '#6B2A14';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.18, r * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4A2522';
    ctx.beginPath();
    ctx.arc(-r * 0.72, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFC86B';
    ctx.beginPath();
    ctx.arc(r * 0.25, -r * 0.28, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 4B. Gambar Peluru Skill Serangan Kodok (Lendir Mini, Serpihan Baja, Bola Kilat, Lumpur Beracun, & Bom Raja Termul)
  enemyProjectiles.forEach((ep) => {
    const r = ep.radius * unitScale * 1.12;
    const isBossOrb = Boolean(ep.fromBoss);
    const isFastOrb = ep.sourceKind === 'fast';
    const isArmoredOrb = ep.sourceKind === 'armored';

    const auraCol = isBossOrb
      ? 'rgba(217, 75, 58, 0.32)'
      : isFastOrb
      ? 'rgba(245, 181, 66, 0.34)'
      : isArmoredOrb
      ? 'rgba(130, 152, 196, 0.32)'
      : 'rgba(138, 224, 82, 0.28)';
    const tailCol = isBossOrb ? '#B83228' : isFastOrb ? '#D9821E' : isArmoredOrb ? '#586787' : '#65B83B';
    const coreCol = isBossOrb ? '#D9433B' : isFastOrb ? '#FFD54F' : isArmoredOrb ? '#9AA9C9' : '#7ED957';
    const strokeCol = isBossOrb ? '#5C1814' : isFastOrb ? '#784A12' : isArmoredOrb ? '#2E364A' : '#315226';
    const shineCol = isBossOrb ? '#FFB74D' : isFastOrb ? '#FFFDF0' : isArmoredOrb ? '#E6EEFF' : '#D9FF9E';

    ctx.save();
    ctx.translate(ep.x, ep.y);

    ctx.fillStyle = auraCol;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tailCol;
    ctx.beginPath();
    ctx.ellipse(r * 0.9, 0, r * 0.65, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = coreCol;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = shineCol;
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.28, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 5. Gambar Musuh: Kodok Lincah, Zirah, Kilat, Kodok Sembur, & RAJA TERMUL
  enemies.forEach((e) => {
    const typeFactor = e.isBoss ? 1.5 : e.type === 'armored' ? 1.16 : e.type === 'spitter' ? 1.12 : 1.04;
    const scaleX = typeFactor * unitScale;
    const scaleY = typeFactor * unitScale * portraitStretchY;
    const isWindup = e.spitWindup > 0;
    const hop = getFrogHopKinematics(e.walkPhase, Boolean(e.isBlocking) || isWindup, e.isBoss);
    const hopOffsetPx = hop.hopLift * unitScale;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Bayangan dinamis mengecil saat kodok melayang tinggi di udara
    const shadowScale = 1 - hop.airRatio * 0.34;
    ctx.fillStyle = `rgba(74, 63, 53, ${0.22 - hop.airRatio * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(
      0,
      18 * scaleY,
      (e.isBoss ? 22 : 17.5) * scaleX * shadowScale,
      5.5 * scaleY * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Garis kecepatan saat Kodok Kilat melompat cepat
    if (e.type === 'fast' && hop.airRatio > 0.25) {
      ctx.strokeStyle = 'rgba(245, 194, 66, 0.55)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(18 * scaleX, -hopOffsetPx);
      ctx.lineTo(31 * scaleX, -hopOffsetPx + 2);
      ctx.moveTo(16 * scaleX, 6 * scaleY - hopOffsetPx);
      ctx.lineTo(27 * scaleX, 8 * scaleY - hopOffsetPx);
      ctx.stroke();
    }

    // Angkat & miringkan tubuh sesuai fase lompatan parabolik
    ctx.translate(0, -hopOffsetPx);
    ctx.scale(scaleX, scaleY);
    ctx.rotate(hop.tilt);
    ctx.scale(1 / hop.squashY, hop.squashY);

    if (e.isBoss) {
      const isEnraged = Boolean(e.isFinalBoss);

      if (isEnraged) {
        ctx.fillStyle = 'rgba(224, 72, 54, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 25, 19, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = '#5C1814';
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (hop.legStretch > 0.12) {
        const ext = hop.legStretch * 12;
        ctx.moveTo(10, 7);
        ctx.lineTo(17 + ext * 0.55, 10 + ext * 0.3);
        ctx.lineTo(21 + ext, 14 + hop.legStretch * 5);
        ctx.moveTo(21 + ext, 14 + hop.legStretch * 5);
        ctx.lineTo(25 + ext, 12 + hop.legStretch * 5);
        ctx.moveTo(21 + ext, 14 + hop.legStretch * 5);
        ctx.lineTo(24 + ext, 17 + hop.legStretch * 5);
      } else {
        ctx.moveTo(9, 7);
        ctx.lineTo(19, 10);
        ctx.lineTo(12, 18);
      }
      ctx.stroke();

      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-10, 8);
      ctx.lineTo(-15 - hop.legStretch * 4, 18 - hop.legStretch * 4);
      ctx.stroke();

      ctx.fillStyle = e.hitFlash > 0 ? '#FFFDF8' : isEnraged ? '#B3241E' : '#C93B32';
      ctx.strokeStyle = '#5C1814';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(2, 4, 17, 13, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (e.hitFlash <= 0) {
        ctx.fillStyle = '#F7C1B5';
        ctx.beginPath();
        ctx.ellipse(-3, 9.5, 11, 5.5, -0.05, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7A1914';
        ctx.beginPath();
        ctx.arc(7, -2, 3, 0, Math.PI * 2);
        ctx.arc(13, 3, 2.2, 0, Math.PI * 2);
        ctx.arc(3, 4, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = e.hitFlash > 0 ? '#FFFDF8' : isEnraged ? '#CC3029' : '#D9483E';
      ctx.strokeStyle = '#5C1814';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-11, 2.5, 10.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Kantung tenggorokan menggembung saat Boss bersiap menembakkan bom lumpur
      if (isWindup) {
        ctx.fillStyle = '#FFB74D';
        ctx.strokeStyle = '#5C1814';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-14, 9, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.strokeStyle = '#5C1814';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20.5, 4.5);
      ctx.quadraticCurveTo(-14, 7.5, -7.5, 5);
      ctx.stroke();

      ctx.fillStyle = e.hitFlash > 0 ? '#FFFDF8' : '#D9483E';
      ctx.strokeStyle = '#5C1814';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-14, -6.5, 4.6, 0, Math.PI * 2);
      ctx.arc(-6.5, -6, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isEnraged ? '#FFD54F' : '#FFE082';
      ctx.beginPath();
      ctx.arc(-14.5, -6.5, 3, 0, Math.PI * 2);
      ctx.arc(-7, -6, 2.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2B110F';
      ctx.beginPath();
      ctx.arc(-15.3, -6.5, 1.4, 0, Math.PI * 2);
      ctx.arc(-7.8, -6, 1.3, 0, Math.PI * 2);
      ctx.fill();

      // Mahkota Emas Raja Termul
      ctx.fillStyle = '#E8B948';
      ctx.strokeStyle = '#5C4D3C';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-17, -10.5);
      ctx.lineTo(-18, -19.5);
      ctx.lineTo(-13.5, -14.5);
      ctx.lineTo(-10, -21.5);
      ctx.lineTo(-6.5, -14.5);
      ctx.lineTo(-2.5, -19.5);
      ctx.lineTo(-3.5, -10.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (isEnraged) {
        ctx.fillStyle = '#E04842';
        ctx.beginPath();
        ctx.arc(-10, -14, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const isArmored = e.type === 'armored';
      const isFast = e.type === 'fast';
      const isSpitter = e.type === 'spitter';

      const strokeCol = isArmored
        ? '#35384B'
        : isFast
        ? '#784A12'
        : isSpitter
        ? '#33224A'
        : '#293B24';
      const bodyCol = isArmored
        ? '#5D6482'
        : isFast
        ? '#E89B2D'
        : isSpitter
        ? '#675096'
        : '#537A48';
      const headCol = isArmored
        ? '#727A9E'
        : isFast
        ? '#F5B542'
        : isSpitter
        ? '#7E65B3'
        : '#638F56';
      const bellyCol = isArmored
        ? '#C7CEE3'
        : isFast
        ? '#FFF2BD'
        : isSpitter
        ? '#B7EB75'
        : '#C7D6A7';
      const spotCol = isArmored
        ? '#3E445E'
        : isFast
        ? '#BA6A14'
        : isSpitter
        ? '#452E6E'
        : '#385430';

      // Kaki belakang kodok
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (hop.legStretch > 0.12) {
        const ext = hop.legStretch * 10;
        ctx.moveTo(8, 6);
        ctx.lineTo(15 + ext * 0.5, 9 + hop.legStretch * 3);
        ctx.lineTo(19 + ext, 13 + hop.legStretch * 4);
      } else {
        ctx.moveTo(8, 7);
        ctx.lineTo(16, 10);
        ctx.lineTo(10, 17);
      }
      ctx.stroke();

      // Kaki depan kodok
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-9, 8);
      ctx.lineTo(-13 - hop.legStretch * 3.5, 17 - hop.legStretch * 4);
      ctx.stroke();

      // Badan kodok membulat
      ctx.fillStyle = e.hitFlash > 0 ? '#FFFDF8' : bodyCol;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(2, 4, 15, 11.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (e.hitFlash <= 0) {
        ctx.fillStyle = bellyCol;
        ctx.beginPath();
        ctx.ellipse(-2, 8.5, 9.5, 5, -0.05, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = spotCol;
        ctx.beginPath();
        ctx.arc(6, -1, 2.5, 0, Math.PI * 2);
        ctx.arc(11, 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Duri punggung khusus Kodok Sembur
      if (isSpitter) {
        ctx.fillStyle = '#9BE85D';
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1.4;
        for (const [sx, sy] of [
          [0, -7.5],
          [7, -6],
          [13, -3],
        ]) {
          ctx.beginPath();
          ctx.moveTo(sx - 3, sy + 2);
          ctx.lineTo(sx, sy - 4.5);
          ctx.lineTo(sx + 3, sy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      if (isArmored) {
        ctx.fillStyle = '#9BA7BD';
        ctx.strokeStyle = '#3B4252';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(4, 0, 11, 8, -0.1, Math.PI * 0.9, Math.PI * 2.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Kepala / moncong kodok menghadap kiri
      ctx.fillStyle = e.hitFlash > 0 ? '#FFFDF8' : headCol;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-10, 2.5, 9, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Kantung tenggorokan menggembung pada semua kodok saat bersiap melepas skill serangan jarak jauh!
      if (isSpitter || isWindup) {
        const sacRadius = isWindup ? 6.2 : 4.2;
        ctx.fillStyle = isFast
          ? '#FFD54F'
          : isArmored
          ? '#A8B8D8'
          : isWindup
          ? '#B7FF59'
          : '#85CF4C';
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(-13.5, 8, sacRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-18, 4.5);
      ctx.quadraticCurveTo(-13, 6.5, -8, 4.8);
      ctx.stroke();

      ctx.fillStyle = e.hitFlash > 0 ? '#FFFDF8' : headCol;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-12.5, -5.5, 4.2, 0, Math.PI * 2);
      ctx.arc(-6, -5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSpitter ? '#D9FF85' : '#FFFDF8';
      ctx.beginPath();
      ctx.arc(-13, -5.5, 2.8, 0, Math.PI * 2);
      ctx.arc(-6.4, -5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1E241C';
      ctx.beginPath();
      ctx.arc(-13.8, -5.5, 1.3, 0, Math.PI * 2);
      ctx.arc(-7.1, -5, 1.2, 0, Math.PI * 2);
      ctx.fill();

      if (isArmored) {
        ctx.fillStyle = '#B8C4D9';
        ctx.strokeStyle = '#3B4252';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(-9.5, -3.5, 9.2, Math.PI * 1.05, Math.PI * 1.98);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      if (isFast) {
        ctx.strokeStyle = '#C93B32';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-4, -1);
        ctx.lineTo(1, -4);
        ctx.lineTo(0, -1);
        ctx.lineTo(5, -3);
        ctx.stroke();
      }
    }

    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 28;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(43, 49, 59, 0.7)';
      ctx.fillRect(-bw / 2, -19, bw, 4);
      ctx.fillStyle =
        e.type === 'armored'
          ? '#8CA6D9'
          : e.type === 'fast'
          ? '#F5B542'
          : e.type === 'spitter'
          ? '#9BE85D'
          : '#78AD6E';
      ctx.fillRect(-bw / 2, -19, bw * ratio, 4);
    }

    ctx.restore();
  });

  // 6. Gambar Butiran Beras (Energi dari Padi MBG & Langit)
  suns.forEach((s) => {
    const pulse = 1 + Math.sin(s.pulse) * 0.08;
    const sc = Math.max(0.86, unitScale) * pulse;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(sc, sc);

    ctx.fillStyle = 'rgba(245, 212, 110, 0.36)';
    ctx.beginPath();
    ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-0.42);
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = '#C9A24D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12.5, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#E8DFC8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7, 1.5);
    ctx.quadraticCurveTo(0, 3.2, 7, 1.2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-2.5, -2.5, 5.2, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });

  // 7. Gambar Partikel
  particles.forEach((pt) => {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // 8. Gambar Teks Terapung
  floatingTexts.forEach((ft) => {
    ctx.globalAlpha = Math.min(1, ft.life * 1.4);
    ctx.font = `700 ${ft.size}px 'Fredoka', 'Nunito', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  });
  ctx.globalAlpha = 1;

  // 9. Indikator Overlay Jeda (Pause)
  if (gameState === 'playing' && isPaused) {
    ctx.fillStyle = 'rgba(244, 239, 230, 0.72)';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    ctx.font = `700 ${Math.round(24 * Math.max(0.8, unitScale * 0.75))}px 'Fredoka', 'Nunito', sans-serif`;
    ctx.fillStyle = '#4A3F35';
    ctx.textAlign = 'center';
    ctx.fillText('⏸️ PERMAINAN DIJEDA', canvasWidth * 0.5, canvasHeight * 0.5);
  }

  ctx.restore();
}
