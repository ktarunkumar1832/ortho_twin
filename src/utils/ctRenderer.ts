import { SampleCTStudy } from '../types/clinical';

export type CTPlaneView = 'axial' | 'coronal' | 'sagittal';

export interface CTRenderOptions {
  study: SampleCTStudy;
  plane: CTPlaneView;
  sliceIndex: number; // 0 to 100
  windowLevel: number; // -200 to 800 HU
  windowWidth: number; // 400 to 2400 HU
  showOverlayAnnotations?: boolean;
}

function huToGray(hu: number, wl: number, ww: number): number {
  const minHu = wl - ww / 2;
  const maxHu = wl + ww / 2;
  const norm = (hu - minHu) / Math.max(1, maxHu - minHu);
  return Math.max(0, Math.min(255, Math.round(norm * 255)));
}

export function renderCTSliceToCanvas(
  canvas: HTMLCanvasElement,
  options: CTRenderOptions
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const { study, plane, sliceIndex, windowLevel, windowWidth } = options;
  const cfg = study.presetConfig;

  // Base background (air: -1000 HU)
  const bgGray = huToGray(-950, windowLevel, windowWidth);
  ctx.fillStyle = `rgb(${bgGray}, ${bgGray}, ${bgGray})`;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const sliceOffset = (sliceIndex - 50) / 50; // -1 to +1

  // Soft tissue envelope (~45 HU)
  const softTissueGray = huToGray(45, windowLevel, windowWidth);
  const muscleGray = huToGray(65, windowLevel, windowWidth);
  const cancellousGray = huToGray(cfg.boneDensityHU * 0.55, windowLevel, windowWidth);
  const corticalGray = huToGray(Math.min(1300, cfg.boneDensityHU * 1.95), windowLevel, windowWidth);

  ctx.save();

  // Outer body contour
  const bodyGrad = ctx.createRadialGradient(cx, cy, w * 0.08, cx, cy, w * 0.44);
  bodyGrad.addColorStop(0, `rgb(${muscleGray}, ${muscleGray}, ${muscleGray})`);
  bodyGrad.addColorStop(0.72, `rgb(${softTissueGray}, ${softTissueGray}, ${softTissueGray})`);
  bodyGrad.addColorStop(1, `rgb(${bgGray}, ${bgGray}, ${bgGray})`);

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.43, h * 0.37, 0, 0, Math.PI * 2);
  ctx.fill();

  if (study.jointType === 'shoulder') {
    const flipX = study.laterality === 'Left' ? -1 : 1;
    const versionRad = (cfg.versionDeg * Math.PI) / 180;
    const inclRad = (cfg.inclinationDeg * Math.PI) / 180;

    if (plane === 'axial') {
      // Axial Shoulder CT: Glenoid vault + scapular neck on medial side, Humeral head on lateral side
      const glenoidX = cx - flipX * w * 0.06;
      const glenoidY = cy + sliceOffset * h * 0.04;

      // Scapular body & glenoid neck
      ctx.save();
      ctx.translate(glenoidX, glenoidY);
      ctx.rotate(flipX * versionRad);

      // Cortical outer shell of scapula
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.moveTo(flipX * 6, -h * 0.09);
      ctx.quadraticCurveTo(-flipX * w * 0.14, -h * 0.05, -flipX * w * 0.25, h * 0.04);
      ctx.lineTo(-flipX * w * 0.24, h * 0.08);
      ctx.quadraticCurveTo(-flipX * w * 0.12, h * 0.01, flipX * 4, h * 0.09);
      // Biconcave Walch B2 wear notch if retroverted
      if (cfg.versionDeg < -8) {
        ctx.quadraticCurveTo(-flipX * 12, h * 0.03, flipX * 6, -h * 0.09);
      } else {
        ctx.quadraticCurveTo(-flipX * 4, 0, flipX * 6, -h * 0.09);
      }
      ctx.closePath();
      ctx.fill();

      // Trabecular cancellous interior
      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.beginPath();
      ctx.moveTo(-flipX * 4, -h * 0.06);
      ctx.lineTo(-flipX * w * 0.21, h * 0.045);
      ctx.lineTo(-flipX * w * 0.20, h * 0.065);
      ctx.lineTo(-flipX * 4, h * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Humeral Head (eccentric posterior subluxation)
      const headRadius = (cfg.headDiameterMm / 46) * (w * 0.125) * (1 - Math.abs(sliceOffset) * 0.28);
      const subluxShiftY = ((cfg.subluxationPct - 50) / 50) * h * 0.055;
      const humX = cx + flipX * w * 0.10;
      const humY = cy + subluxShiftY;

      // Cortical rim
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.ellipse(humX, humY, headRadius, headRadius * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cancellous marrow
      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.beginPath();
      ctx.ellipse(humX, humY, headRadius * 0.84, headRadius * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Osteophyte spur if severe OA
      if (cfg.versionDeg < -10) {
        ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
        ctx.beginPath();
        ctx.arc(humX - flipX * headRadius * 0.72, humY + headRadius * 0.65, headRadius * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (plane === 'coronal') {
      // Coronal Shoulder CT: Acromion roof, Glenoid vertical tilt, Humeral Head + Shaft
      const ahiOffset = cfg.cuffDeficient ? -h * 0.055 : 0;
      const glenoidX = cx - flipX * w * 0.07;

      // Acromion & Clavicle roof
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.12, cy - h * 0.24, w * 0.25, h * 0.04, 8);
      ctx.fill();

      // Scapular Glenoid & Neck
      ctx.save();
      ctx.translate(glenoidX, cy);
      ctx.rotate(flipX * inclRad);
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.roundRect(-flipX * w * 0.15, -h * 0.09, w * 0.16, h * 0.18, 12);
      ctx.fill();
      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.beginPath();
      ctx.roundRect(-flipX * w * 0.13, -h * 0.07, w * 0.12, h * 0.14, 8);
      ctx.fill();
      ctx.restore();

      // Proximal Humerus (head + shaft)
      const humX = cx + flipX * w * 0.11;
      const humY = cy + ahiOffset;
      const r = w * 0.115 * (1 - Math.abs(sliceOffset) * 0.22);

      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.arc(humX, humY, r, 0, Math.PI * 2);
      ctx.fill();
      // Shaft
      ctx.fillRect(humX - r * 0.42, humY, r * 0.88, h * 0.32);

      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.beginPath();
      ctx.arc(humX, humY, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(humX - r * 0.26, humY, r * 0.54, h * 0.30);
    } else {
      // Sagittal En-Face Glenoid + Acromion + Coracoid (Mercedes-Benz sign)
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.04, w * 0.085, h * 0.125, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.04, w * 0.065, h * 0.105, 0, 0, Math.PI * 2);
      ctx.fill();
      // Coracoid anterior, Acromion posterior
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.arc(cx - w * 0.12, cy - h * 0.10, w * 0.035, 0, Math.PI * 2);
      ctx.arc(cx + w * 0.13, cy - h * 0.14, w * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // KNEE CT (Distal Femur + Proximal Tibia)
    const hkaRad = (cfg.hkaDeg * Math.PI) / 180;

    if (plane === 'coronal') {
      // Distal Femur Condyles
      ctx.save();
      ctx.translate(cx, cy - h * 0.08);
      ctx.rotate(hkaRad * 0.5);
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.fillRect(-w * 0.08, -h * 0.28, w * 0.16, h * 0.22);
      ctx.beginPath();
      ctx.ellipse(-w * 0.065, -h * 0.03, w * 0.075, h * 0.075, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.065, -h * 0.03, w * 0.075, h * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.fillRect(-w * 0.055, -h * 0.26, w * 0.11, h * 0.21);
      ctx.beginPath();
      ctx.ellipse(-w * 0.06, -h * 0.03, w * 0.055, h * 0.055, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.06, -h * 0.03, w * 0.055, h * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Proximal Tibia Plateau (varus medial joint narrowing)
      ctx.save();
      ctx.translate(cx, cy + h * 0.10);
      ctx.rotate(-hkaRad * 0.5);
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.roundRect(-w * 0.145, -h * 0.03, w * 0.29, h * 0.09, 10);
      ctx.fill();
      ctx.fillRect(-w * 0.07, h * 0.04, w * 0.14, h * 0.24);
      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.beginPath();
      ctx.roundRect(-w * 0.12, -h * 0.015, w * 0.24, h * 0.065, 6);
      ctx.fill();
      ctx.fillRect(-w * 0.045, h * 0.04, w * 0.09, h * 0.22);
      ctx.restore();
    } else {
      // Axial Distal Femur Condyles + Patella
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.075, cy + h * 0.03, w * 0.08, h * 0.11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.075, cy + h * 0.03, w * 0.08, h * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgb(${cancellousGray}, ${cancellousGray}, ${cancellousGray})`;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.075, cy + h * 0.03, w * 0.062, h * 0.088, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.075, cy + h * 0.03, w * 0.062, h * 0.088, 0, 0, Math.PI * 2);
      ctx.fill();
      // Patella anteriorly
      ctx.fillStyle = `rgb(${corticalGray}, ${corticalGray}, ${corticalGray})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy - h * 0.13, w * 0.065, h * 0.032, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle deterministic CT grain & calibration tick marks
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  // Scale bar (50 mm)
  const scaleLen = w * 0.16;
  ctx.beginPath();
  ctx.moveTo(w - 24 - scaleLen, h - 20);
  ctx.lineTo(w - 24, h - 20);
  ctx.moveTo(w - 24 - scaleLen, h - 25);
  ctx.lineTo(w - 24 - scaleLen, h - 15);
  ctx.moveTo(w - 24, h - 25);
  ctx.lineTo(w - 24, h - 15);
  ctx.stroke();

  ctx.restore();
}

export function generateStudyBase64Png(
  study: SampleCTStudy,
  plane: CTPlaneView = 'axial',
  sliceIndex = 50,
  windowLevel = 320,
  windowWidth = 1400
): string {
  const offscreen = document.createElement('canvas');
  offscreen.width = 512;
  offscreen.height = 512;
  renderCTSliceToCanvas(offscreen, {
    study,
    plane,
    sliceIndex,
    windowLevel,
    windowWidth,
  });
  return offscreen.toDataURL('image/png');
}

export function generatePostOpSampleBase64Png(study: SampleCTStudy): string {
  const offscreen = document.createElement('canvas');
  offscreen.width = 512;
  offscreen.height = 512;
  renderCTSliceToCanvas(offscreen, {
    study,
    plane: 'coronal',
    sliceIndex: 50,
    windowLevel: 420,
    windowWidth: 1800,
  });
  const ctx = offscreen.getContext('2d');
  if (ctx) {
    // Draw bright metallic radio-opaque prosthetic implant silhouette (~2600 HU)
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    if (study.jointType === 'shoulder') {
      ctx.beginPath();
      ctx.arc(285, 250, 44, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.fill();
      // Titanium stem
      ctx.fillRect(280, 252, 22, 130);
      // Glenoid peg/baseplate
      ctx.fillRect(218, 225, 16, 52);
    } else {
      // Knee femoral + tibial metallic components
      ctx.fillRect(195, 195, 122, 24);
      ctx.fillRect(200, 238, 112, 16);
      ctx.fillRect(246, 254, 20, 45);
    }
  }
  return offscreen.toDataURL('image/png');
}
