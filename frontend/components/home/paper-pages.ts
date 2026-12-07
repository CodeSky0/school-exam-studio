/**
 * Procedural A4 page textures for the landing scene.
 * Everything is drawn with Canvas 2D at runtime: no image assets, no network.
 */

export const PAGE_W = 1024;
export const PAGE_H = 1448;

const INK = "#1c1a18";
const INK_SOFT = "#5b5650";
const RULE = "#cdc8bd";
const RULE_SOFT = "#e4e0d7";
const PAPER = "#fbfaf5";

const SERIF =
  '"Noto Serif CJK SC","Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun",serif';
const SANS =
  '"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei","Hiragino Sans GB",system-ui,sans-serif';

const MARGIN = 92;
const CONTENT_W = PAGE_W - MARGIN * 2;
const NO_LINE_START = "，。．；：、）》」！？";

type Ctx = CanvasRenderingContext2D;

function font(size: number, family: string = SERIF, weight = 400): string {
  return `${weight} ${size}px ${family}`;
}

function createPage(scale = 1): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(PAGE_W * scale);
  canvas.height = Math.round(PAGE_H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.scale(scale, scale);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK;
  return { canvas, ctx };
}

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    if (ch === "\n") {
      lines.push(line);
      line = "";
      continue;
    }
    const next = line + ch;
    if (line && ctx.measureText(next).width > maxWidth && !NO_LINE_START.includes(ch)) {
      lines.push(line);
      line = ch;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Right edge of the most recently drawn paragraph line, in page pixels. */
let lastLineEnd = 0;

function paragraph(ctx: Ctx, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  for (const line of wrap(ctx, text, maxWidth)) {
    ctx.fillText(line, x, y);
    lastLineEnd = x + ctx.measureText(line).width;
    y += lineHeight;
  }
  return y;
}

/** A question stem with a hanging number. Returns the y of the next baseline. */
function question(ctx: Ctx, index: number, text: string, y: number, size = 20, indent = 40): number {
  ctx.font = font(size, SERIF, 600);
  ctx.fillStyle = INK;
  if (index > 0) ctx.fillText(`${index}．`, MARGIN, y);
  return paragraph(ctx, text, MARGIN + indent, y, CONTENT_W - indent, size * 1.6);
}

function sectionTitle(ctx: Ctx, text: string, y: number, size = 17): void {
  ctx.font = font(size, SANS, 700);
  ctx.fillStyle = INK;
  ctx.fillText(text, MARGIN, y);
}

function options(ctx: Ctx, items: string[], y: number, columns: number, size = 19, rowHeight = 36): number {
  const gap = 18;
  const colW = (CONTENT_W - 40 - gap * (columns - 1)) / columns;
  ctx.font = font(size, SERIF, 500);
  ctx.fillStyle = INK;
  items.forEach((item, i) => {
    const col = i % columns;
    const row = Math.floor(i / columns);
    ctx.fillText(item, MARGIN + 40 + col * (colW + gap), y + row * rowHeight);
  });
  return y + Math.ceil(items.length / columns) * rowHeight;
}

function dottedLines(ctx: Ctx, y: number, rows: number, width = CONTENT_W - 40, gap = 38): number {
  ctx.save();
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2, 7]);
  for (let i = 0; i < rows; i += 1) {
    ctx.beginPath();
    ctx.moveTo(MARGIN + 40, y + i * gap);
    ctx.lineTo(MARGIN + 40 + width, y + i * gap);
    ctx.stroke();
  }
  ctx.restore();
  return y + rows * gap;
}

function hairline(ctx: Ctx, y: number, x0 = MARGIN, x1 = PAGE_W - MARGIN, color = RULE): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y + 0.5);
  ctx.lineTo(x1, y + 0.5);
  ctx.stroke();
  ctx.restore();
}

function footer(ctx: Ctx, text: string): void {
  ctx.font = font(14, SANS);
  ctx.fillStyle = INK_SOFT;
  ctx.textAlign = "center";
  ctx.fillText(text, PAGE_W / 2, PAGE_H - 52);
  ctx.textAlign = "left";
}

function triangleFigure(ctx: Ctx, x: number, y: number, unit = 34): void {
  const cx = x;
  const cy = y + unit * 4;
  const k = unit / 34;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5 * k;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy - unit * 3);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + unit * 4, cy);
  ctx.closePath();
  ctx.stroke();
  ctx.lineWidth = 1.1 * k;
  ctx.strokeRect(cx, cy - 12 * k, 12 * k, 12 * k);
  ctx.font = font(17 * k, SERIF, 600);
  ctx.fillStyle = INK;
  ctx.fillText("A", cx - 16 * k, cy - unit * 3 + 4 * k);
  ctx.fillText("C", cx - 16 * k, cy + 20 * k);
  ctx.fillText("B", cx + unit * 4 + 6 * k, cy + 20 * k);
  ctx.font = font(16 * k, SERIF, 500);
  ctx.fillText("3", cx - 18 * k, cy - unit * 1.5);
  ctx.fillText("4", cx + unit * 2 - 5 * k, cy + 22 * k);
  ctx.restore();
}

function graphFigure(ctx: Ctx, x: number, y: number): void {
  const unit = 26;
  const ox = x + unit * 1.2;
  const oy = y + unit * 2.2;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(ox - unit * 0.8, oy);
  ctx.lineTo(ox + unit * 4.4, oy);
  ctx.moveTo(ox, oy + unit * 4.6);
  ctx.lineTo(ox, oy - unit * 2.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ox + unit * 4.4, oy);
  ctx.lineTo(ox + unit * 4.4 - 9, oy - 4);
  ctx.moveTo(ox + unit * 4.4, oy);
  ctx.lineTo(ox + unit * 4.4 - 9, oy + 4);
  ctx.moveTo(ox, oy - unit * 2.6);
  ctx.lineTo(ox - 4, oy - unit * 2.6 + 9);
  ctx.moveTo(ox, oy - unit * 2.6);
  ctx.lineTo(ox + 4, oy - unit * 2.6 + 9);
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(ox + unit * 0.9, oy + unit * 4.2);
  ctx.lineTo(ox + unit * 2.9, oy - unit * 1.8);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = font(16, SERIF, 500);
  ctx.fillText("O", ox - 18, oy + 18);
  ctx.fillText("A", ox + unit * 2 - 6, oy + 22);
  ctx.fillText("B", ox - 20, oy + unit * 4 + 6);
  ctx.font = font(16, SERIF);
  ctx.fillText("x", ox + unit * 4.4 + 6, oy + 5);
  ctx.fillText("y", ox + 8, oy - unit * 2.6 + 4);
  ctx.restore();
}

/** Page 1 of the sample paper: the sheet the red pen marks. Returns where the pen should tick. */
function drawExamPage(scale: number): { canvas: HTMLCanvasElement; ticks: PenPoint[] } {
  const { canvas, ctx } = createPage(scale);
  const ticks: PenPoint[] = [];
  const stem = 23;
  const lineHeight = stem * 1.6;
  const tick = (y: number, size = 1) => ticks.push([lastLineEnd + 14, y - lineHeight - 14, size]);

  ctx.font = font(16, SANS, 600);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText("校 本 试 卷", MARGIN, 92);
  ctx.textAlign = "right";
  ctx.fillText("数学 · 八年级", PAGE_W - MARGIN, 92);
  ctx.textAlign = "left";
  hairline(ctx, 108, MARGIN, PAGE_W - MARGIN, INK_SOFT);

  ctx.font = font(64, SERIF, 700);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.fillText("期末模拟卷", PAGE_W / 2, 204);
  ctx.font = font(18, SANS);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText("满分 100 分　　限时 90 分钟", PAGE_W / 2, 246);
  ctx.textAlign = "left";

  ctx.font = font(18, SANS);
  ctx.fillStyle = INK;
  ctx.fillText("班级 ________　姓名 ________", MARGIN, 318);

  const tableX = 664;
  const tableW = PAGE_W - MARGIN - tableX;
  const colW = tableW / 6;
  const rowH = 34;
  const tableY = 276;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(tableX, tableY, tableW, rowH * 2);
  ctx.beginPath();
  ctx.moveTo(tableX, tableY + rowH);
  ctx.lineTo(tableX + tableW, tableY + rowH);
  for (let i = 1; i < 6; i += 1) {
    ctx.moveTo(tableX + colW * i, tableY);
    ctx.lineTo(tableX + colW * i, tableY + rowH * 2);
  }
  ctx.stroke();
  ctx.font = font(15, SANS, 600);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ["题号", "1", "2", "3", "4", "总分"].forEach((label, i) => {
    ctx.fillText(label, tableX + colW * (i + 0.5), tableY + 23);
  });
  ctx.fillText("得分", tableX + colW * 0.5, tableY + rowH + 23);
  ctx.restore();

  let y = 404;
  sectionTitle(ctx, "一、选择题（每小题 3 分，共 12 分）", y, 19);
  y = question(ctx, 1, "下列各式中，运算结果正确的是（　　）", y + 44, stem);
  tick(y);
  y = options(ctx, ["A．√8 = 2√2", "B．(−3)⁰ = 0", "C．a²·a³ = a⁶", "D．2√3 − √3 = 2"], y + 2, 2, 22, 42);
  y = question(ctx, 2, "一次函数 y = kx + b 经过点 (1, 3) 与 (3, 7)，则 k =（　　）", y + 26, stem);
  tick(y);
  y = options(ctx, ["A．1", "B．2", "C．3", "D．4"], y + 2, 4, 22, 42);

  y += 54;
  sectionTitle(ctx, "二、填空题（每小题 3 分，共 9 分）", y, 19);
  y = question(ctx, 3, "一次函数 y = 2x − 4 的图象与 x 轴交于点 A，则 A 的坐标为 ________。", y + 44, stem);
  y = question(ctx, 4, "分解因式：x² − 9 = ________。", y + 40, stem);

  y += 56;
  sectionTitle(ctx, "三、解答题（共 79 分）", y, 19);
  y = question(ctx, 5, "计算：√12 − 2sin60° + (π − 3)⁰ + |−2|", y + 44, stem);
  tick(y, 1.2);
  y = dottedLines(ctx, y + 8, 3, CONTENT_W - 40, 38);

  y = question(ctx, 6, "如图，在 Rt△ABC 中，∠C = 90°，AC = 3，BC = 4。求 AB 的长。", y + 28, stem);
  triangleFigure(ctx, PAGE_W - MARGIN - 170, y - lineHeight + 4, 32);
  y = dottedLines(ctx, y + 8, 2, CONTENT_W - 40 - 260, 38);

  y = question(ctx, 7, "已知 y = 2x − 4 与 x 轴、y 轴分别交于点 A、B，求 △AOB 的面积。", y + 34, stem);
  tick(y, 1.2);

  footer(ctx, "第 1 页（共 2 页）");
  return { canvas, ticks };
}

/** A question-bank listing: the raw material the paper is assembled from. */
function drawBankPage(): HTMLCanvasElement {
  const { canvas, ctx } = createPage();

  ctx.font = font(40, SERIF, 600);
  ctx.fillStyle = INK;
  ctx.fillText("题库", MARGIN, 150);
  ctx.font = font(15, SANS, 500);
  ctx.fillStyle = INK_SOFT;
  ctx.textAlign = "right";
  ctx.fillText("八年级 · 数学", PAGE_W - MARGIN, 150);
  ctx.textAlign = "left";
  hairline(ctx, 178);

  const chips = ["全部", "单选", "填空", "解答", "函数", "三角形"];
  let chipX = MARGIN;
  ctx.font = font(15, SANS);
  chips.forEach((chip, i) => {
    const w = ctx.measureText(chip).width + 30;
    ctx.beginPath();
    ctx.roundRect(chipX, 206, w, 34, 17);
    if (i === 0) {
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.fillStyle = PAPER;
    } else {
      ctx.strokeStyle = RULE;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = INK_SOFT;
    }
    ctx.fillText(chip, chipX + 15, 229);
    chipX += w + 12;
  });

  const rows = [
    { type: "单选", stem: "下列各式中，运算结果正确的是（　　）", tags: "整式 · 难度 2", state: "已发布", level: 2 },
    { type: "填空", stem: "一次函数 y = 2x − 4 的图象与 x 轴交于点 A，则点 A 的坐标为 ________。", tags: "函数 · 难度 2", state: "已发布", level: 2 },
    { type: "解答", stem: "如图，在 Rt△ABC 中，∠C = 90°，AC = 3，BC = 4。求 AB 的长。", tags: "三角形 · 难度 3", state: "草稿", level: 3 },
    { type: "单选", stem: "一个多边形的内角和等于 360°，则这个多边形是（　　）", tags: "多边形 · 难度 1", state: "已发布", level: 1 },
    { type: "填空", stem: "分解因式：x² − 9 = ________。", tags: "因式分解 · 难度 2", state: "草稿", level: 2 },
  ];

  let y = 286;
  rows.forEach((row, i) => {
    const top = y;
    ctx.font = font(15, "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace");
    ctx.fillStyle = INK_SOFT;
    ctx.fillText(`0${i + 1}`, MARGIN, top + 34);

    ctx.font = font(14, SANS, 500);
    const badgeW = ctx.measureText(row.type).width + 20;
    ctx.strokeStyle = RULE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(MARGIN + 46, top + 16, badgeW, 26, 4);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(row.type, MARGIN + 56, top + 34);

    ctx.font = font(20, SERIF);
    ctx.fillStyle = INK;
    const stemEnd = paragraph(ctx, row.stem, MARGIN + 46 + badgeW + 18, top + 36, CONTENT_W - 46 - badgeW - 18, 32);

    ctx.font = font(14, SANS);
    ctx.fillStyle = INK_SOFT;
    ctx.fillText(row.tags, MARGIN + 46, stemEnd + 4);
    for (let d = 0; d < 5; d += 1) {
      ctx.beginPath();
      ctx.arc(MARGIN + 46 + 190 + d * 14, stemEnd - 1, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = d < row.level ? INK_SOFT : RULE_SOFT;
      ctx.fill();
    }
    ctx.textAlign = "right";
    ctx.fillStyle = row.state === "草稿" ? INK : INK_SOFT;
    ctx.fillText(row.state, PAGE_W - MARGIN, stemEnd + 4);
    ctx.textAlign = "left";

    y = stemEnd + 30;
    hairline(ctx, y, MARGIN, PAGE_W - MARGIN, RULE_SOFT);
    y += 40;
  });

  return canvas;
}

/** The answer key: page 2 of the sample paper. */
function drawAnswerPage(): HTMLCanvasElement {
  const { canvas, ctx } = createPage();

  ctx.font = font(15, SANS, 500);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText("校 本 试 卷", MARGIN, 92);
  ctx.textAlign = "right";
  ctx.fillText("数学 · 八年级", PAGE_W - MARGIN, 92);
  ctx.textAlign = "left";
  hairline(ctx, 108);

  ctx.font = font(38, SERIF, 600);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.fillText("参考答案与解析", PAGE_W / 2, 196);
  ctx.textAlign = "left";
  hairline(ctx, 232);

  let y = 300;
  const items: Array<[string, string]> = [
    ["1．", "A　解析：√8 = 2√2，故 A 正确。"],
    ["2．", "B　解析：由 (1, 3)、(3, 7) 得 k = (7 − 3) ÷ (3 − 1) = 2。"],
    ["3．", "(2, 0)"],
    ["4．", "(x + 3)(x − 3)"],
    ["5．", "解：原式 = 2√3 − √3 + 1 + 2 = √3 + 3。"],
    ["6．", "解：由勾股定理，AB² = AC² + BC² = 9 + 16 = 25，所以 AB = 5。"],
  ];
  items.forEach(([head, body]) => {
    ctx.font = font(22, SERIF, 600);
    ctx.fillStyle = INK;
    ctx.fillText(head, MARGIN, y);
    ctx.font = font(22, SERIF, 500);
    y = paragraph(ctx, body, MARGIN + 50, y, CONTENT_W - 50, 36) + 20;
  });

  const figureTop = y - 10;
  ctx.font = font(22, SERIF, 600);
  ctx.fillStyle = INK;
  ctx.fillText("7．", MARGIN, y);
  ctx.font = font(22, SERIF, 500);
  const figureX = PAGE_W - MARGIN - 170;
  y = paragraph(ctx, "解：令 y = 0，得 x = 2，A(2, 0)；\n令 x = 0，得 y = −4，B(0, −4)。", MARGIN + 50, y, CONTENT_W - 50 - 220, 36);
  y = paragraph(ctx, "S△AOB = ½ × 2 × 4 = 4。", MARGIN + 50, y + 8, CONTENT_W - 50 - 220, 36);
  graphFigure(ctx, figureX, figureTop + 6);

  footer(ctx, "第 2 页（共 2 页）");
  return canvas;
}

type PenPoint = [number, number, number];

type PenStroke = {
  /** Normalised window of the global reveal this stroke occupies. */
  from: number;
  to: number;
  points: PenPoint[];
};

function sampleCurve(points: PenPoint[], segments: number): PenPoint[] {
  const out: PenPoint[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = (i / segments) * (points.length - 1);
    const k = Math.min(Math.floor(t), points.length - 2);
    const f = t - k;
    const p0 = points[Math.max(k - 1, 0)];
    const p1 = points[k];
    const p2 = points[k + 1];
    const p3 = points[Math.min(k + 2, points.length - 1)];
    const catmull = (a: number, b: number, c: number, d: number) =>
      0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    out.push([catmull(p0[0], p1[0], p2[0], p3[0]), catmull(p0[1], p1[1], p2[1], p3[1]), p1[2] + (p2[2] - p1[2]) * f]);
  }
  return out;
}

function check(x: number, y: number, scale = 1): PenPoint[] {
  return [
    [x, y, 6 * scale],
    [x + 5 * scale, y + 7 * scale, 6.6 * scale],
    [x + 12 * scale, y + 17 * scale, 5.4 * scale],
    [x + 22 * scale, y - 2 * scale, 4 * scale],
    [x + 38 * scale, y - 28 * scale, 2.6 * scale],
  ];
}

/**
 * Red-pen marks for the hero sheet: ticks beside the answers, then the score, then the circle around it.
 * R = ink coverage, G = reveal threshold along the writing order.
 */
function drawPenLayer(ticks: PenPoint[]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const scoreX = 852;
  const scoreY = 188;
  const strokes: PenStroke[] = [];
  ticks.forEach(([x, y, scale], i) => {
    strokes.push({ from: 0.02 + i * 0.09, to: 0.11 + i * 0.09, points: check(x, y, 1.25 * scale) });
  });
  strokes.push(
    {
      from: 0.45,
      to: 0.57,
      points: [
        [scoreX - 4, scoreY - 28, 7],
        [scoreX - 16, scoreY - 45, 7.5],
        [scoreX - 36, scoreY - 46, 7.5],
        [scoreX - 46, scoreY - 30, 7],
        [scoreX - 40, scoreY - 12, 6.5],
        [scoreX - 20, scoreY - 6, 6],
        [scoreX - 5, scoreY - 20, 6.5],
        [scoreX - 2, scoreY + 2, 6],
        [scoreX - 10, scoreY + 26, 5],
        [scoreX - 28, scoreY + 44, 4],
      ],
    },
    {
      from: 0.57,
      to: 0.69,
      points: [
        [scoreX + 42, scoreY - 42, 5],
        [scoreX + 24, scoreY - 38, 6.5],
        [scoreX + 10, scoreY - 18, 7],
        [scoreX + 3, scoreY + 8, 7.5],
        [scoreX + 8, scoreY + 32, 7.5],
        [scoreX + 26, scoreY + 44, 7],
        [scoreX + 45, scoreY + 36, 6.5],
        [scoreX + 50, scoreY + 16, 6.5],
        [scoreX + 38, scoreY, 6.5],
        [scoreX + 18, scoreY, 6.5],
        [scoreX + 5, scoreY + 14, 6],
      ],
    },
    {
      from: 0.74,
      to: 1.0,
      points: Array.from({ length: 30 }, (_, i): PenPoint => {
        const a = -2.5 + (i / 29) * 6.9;
        return [scoreX + Math.cos(a) * 94, scoreY + Math.sin(a) * 64, 5.4 + Math.sin(i * 0.7) * 0.8];
      }),
    },
  );

  strokes.forEach((stroke) => {
    const sampled = sampleCurve(stroke.points, 40);
    for (const extra of [2.5, 0]) {
      for (let i = 0; i < sampled.length - 1; i += 1) {
        const a = sampled[i];
        const b = sampled[i + 1];
        const g = stroke.from + (stroke.to - stroke.from) * (i / (sampled.length - 1));
        ctx.strokeStyle = `rgb(255, ${Math.round(g * 255)}, 0)`;
        ctx.lineWidth = a[2] + extra;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
    }
  });

  return canvas;
}

export type PaperTextures = {
  /** The sheet the red pen marks, drawn at `heroScale` so the print stays crisp up close. */
  hero: HTMLCanvasElement;
  pages: HTMLCanvasElement[];
  pen: HTMLCanvasElement;
};

export function createPaperTextures(heroScale: number): PaperTextures {
  const exam = drawExamPage(heroScale);
  return {
    hero: exam.canvas,
    pages: [drawBankPage(), drawAnswerPage()],
    pen: drawPenLayer(exam.ticks),
  };
}
