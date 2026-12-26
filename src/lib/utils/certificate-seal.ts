/**
 * The official seal: a gold foil starburst with pressed lettering, a laurel
 * wreath and a navy ribbon. Drawn on a canvas so the certificate on screen, the
 * PDF, the print and the PNG download all carry exactly the same seal.
 */
const GOLD = { deep: "#6B4406", dark: "#8A5A0B", mid: "#C8932B", light: "#F2D27A", shine: "#FFF6D6" };
const TAU = Math.PI * 2;

/** Seal is drawn in units where the starburst has radius 100. Its box is 216 wide and 262 tall. */
const BOX = { width: 216, height: 262, centre: 106 };
export const SEAL_RATIO = BOX.height / BOX.width;

function foil(ctx: CanvasRenderingContext2D, turn = 0): CanvasGradient {
  const g = ctx.createConicGradient(turn, 0, 0);
  const stops = [GOLD.mid, GOLD.light, GOLD.shine, GOLD.light, GOLD.mid, "#A87416", GOLD.mid, GOLD.light, GOLD.shine, GOLD.mid, "#A87416", GOLD.mid];
  stops.forEach((colour, i) => g.addColorStop(i / (stops.length - 1), colour));
  return g;
}

const circle = (ctx: CanvasRenderingContext2D, r: number) => {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
};

/** Paints the same shape three times so it looks pressed out of the metal. */
function emboss(ctx: CanvasRenderingContext2D, paint: () => void, depth = 0.9, body: string = GOLD.deep) {
  for (const [offset, colour] of [[depth, "rgba(255,248,220,0.95)"], [-depth * 0.7, "rgba(74,44,0,0.55)"], [0, body]] as const) {
    ctx.save();
    ctx.translate(offset, offset);
    ctx.fillStyle = colour;
    ctx.strokeStyle = colour;
    paint();
    ctx.restore();
  }
}

/** A raised metal ring. */
function ring(ctx: CanvasRenderingContext2D, r: number, width: number) {
  circle(ctx, r);
  ctx.lineWidth = width;
  ctx.strokeStyle = foil(ctx, 2.2);
  ctx.stroke();
  for (const [edge, colour] of [[r + width / 2, "rgba(84,50,0,0.6)"], [r - width / 2, "rgba(84,50,0,0.45)"], [r + width * 0.12, "rgba(255,250,228,0.75)"]] as const) {
    circle(ctx, edge);
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
}

function textOnArc(ctx: CanvasRenderingContext2D, text: string, r: number, middle: number, spacing: number, inwards = false) {
  const widths = [...text].map((c) => ctx.measureText(c).width + spacing);
  const direction = inwards ? -1 : 1;
  let angle = middle - (direction * (widths.reduce((a, b) => a + b, 0) / r)) / 2;
  [...text].forEach((letter, i) => {
    angle += (direction * widths[i]) / r / 2;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(0, inwards ? r : -r);
    ctx.fillText(letter, 0, 0);
    ctx.restore();
    angle += (direction * widths[i]) / r / 2;
  });
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.42 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

function ribbon(ctx: CanvasRenderingContext2D, side: 1 | -1) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.rotate(-0.3);
  const g = ctx.createLinearGradient(-22, 0, 22, 0);
  g.addColorStop(0, "#132A66");
  g.addColorStop(0.35, "#2B53B8");
  g.addColorStop(0.6, "#1D3F97");
  g.addColorStop(1, "#0F2050");
  ctx.beginPath();
  ctx.moveTo(-22, 50);
  ctx.lineTo(22, 50);
  ctx.lineTo(22, 156);
  ctx.lineTo(0, 141);
  ctx.lineTo(-22, 156);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.shadowColor = "rgba(15,23,42,0.35)";
  ctx.shadowBlur = 5;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = GOLD.mid;
  for (const x of [-17, 17]) {
    ctx.beginPath();
    ctx.moveTo(x, 50);
    ctx.lineTo(x, 151);
    ctx.stroke();
  }
  ctx.restore();
}

function laurel(ctx: CanvasRenderingContext2D, side: 1 | -1) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, 41, Math.PI * 0.46, -Math.PI * 0.2, true);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (0.43 - i * 0.082);
    for (const out of [1, -1]) {
      ctx.save();
      ctx.rotate(a);
      ctx.translate(41, 0);
      ctx.rotate(-Math.PI / 2 + out * 0.55);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(5, -3.4, 10.5, 0);
      ctx.quadraticCurveTo(5, 3.4, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Draws the seal with the middle of its medal at (x, y) and the given starburst radius. */
export function drawCertificateSeal(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius / 100, radius / 100);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  ribbon(ctx, 1);
  ribbon(ctx, -1);

  // Starburst edge, with a soft shadow on the paper.
  const teeth = 44;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU;
    const r = i % 2 ? 93 : 100;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.save();
  ctx.shadowColor = "rgba(30,20,0,0.45)";
  ctx.shadowBlur = radius * 0.09;
  ctx.shadowOffsetY = radius * 0.035;
  ctx.fillStyle = foil(ctx);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = GOLD.dark;
  ctx.stroke();

  // Pressed rays between the edge and the first ring.
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 85, Math.sin(a) * 85);
    ctx.lineTo(Math.cos(a) * (i % 2 ? 92.5 : 99), Math.sin(a) * (i % 2 ? 92.5 : 99));
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = i % 2 ? "rgba(92,56,0,0.5)" : "rgba(255,250,226,0.8)";
    ctx.stroke();
  }

  circle(ctx, 86);
  ctx.fillStyle = foil(ctx, 0.9);
  ctx.fill();
  ring(ctx, 84.5, 4);

  // Beads.
  for (let i = 0; i < 80; i++) {
    const a = (i / 80) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 79, Math.sin(a) * 79, 1.75, 0, TAU);
    ctx.fillStyle = GOLD.dark;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 79 - 0.45, Math.sin(a) * 79 - 0.45, 1.05, 0, TAU);
    ctx.fillStyle = GOLD.shine;
    ctx.fill();
  }

  // Lettering.
  ctx.font = "bold 13.5px Georgia, 'Times New Roman', serif";
  emboss(ctx, () => textOnArc(ctx, "JKS LEARNING TECHNOLOGIES", 66.5, 0, 0.5));
  emboss(ctx, () => textOnArc(ctx, "OFFICIAL SEAL", 66.5, 0, 1.6, true));
  emboss(ctx, () => {
    for (const s of [1, -1]) star(ctx, s * 59.5, 29.5, 4.4);
  });

  // Centre: a slightly sunken disc with the wreath and monogram.
  const dish = ctx.createRadialGradient(-14, -18, 4, 0, 0, 56);
  dish.addColorStop(0, "#FFF3C9");
  dish.addColorStop(0.55, "#E6BC58");
  dish.addColorStop(1, "#B07C1C");
  circle(ctx, 54);
  ctx.fillStyle = dish;
  ctx.fill();
  ring(ctx, 55, 3);

  emboss(ctx, () => {
    laurel(ctx, 1);
    laurel(ctx, -1);
  }, 0.7, GOLD.dark);
  ctx.font = "bold 27px Georgia, 'Times New Roman', serif";
  emboss(ctx, () => ctx.fillText("JKS", 0, 3), 1.1);
  emboss(ctx, () => {
    // Graduation cap.
    ctx.beginPath();
    ctx.moveTo(0, -33);
    ctx.lineTo(18, -25);
    ctx.lineTo(0, -17);
    ctx.lineTo(-18, -25);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, -20);
    ctx.lineTo(-10, -14.5);
    ctx.quadraticCurveTo(0, -9.5, 10, -14.5);
    ctx.lineTo(10, -20);
    ctx.lineTo(0, -15.4);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, -25);
    ctx.lineTo(15, -14);
    ctx.stroke();
  }, 0.7);
  ctx.font = "bold 7px Georgia, 'Times New Roman', serif";
  emboss(ctx, () => ctx.fillText("CERTIFIED", 0, 22.5), 0.6);

  // One soft streak of light across the foil.
  circle(ctx, 86);
  const light = ctx.createLinearGradient(-70, -70, 70, 70);
  light.addColorStop(0.18, "rgba(255,255,255,0)");
  light.addColorStop(0.34, "rgba(255,255,255,0.28)");
  light.addColorStop(0.42, "rgba(255,255,255,0)");
  light.addColorStop(1, "rgba(70,40,0,0.14)");
  ctx.fillStyle = light;
  ctx.fill();
  ctx.restore();
}

let cached = "";
/** The seal as a picture, for the certificate on screen, in print and in the PDF. */
export function certificateSealUrl(): string {
  if (cached || typeof document === "undefined") return cached;
  const scale = 3;
  const canvas = document.createElement("canvas");
  canvas.width = BOX.width * scale;
  canvas.height = BOX.height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  drawCertificateSeal(ctx, (BOX.width / 2) * scale, BOX.centre * scale, 100 * scale);
  return (cached = canvas.toDataURL("image/png"));
}
