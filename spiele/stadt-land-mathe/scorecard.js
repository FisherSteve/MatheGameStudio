export function copyChoices(rounds) {
  return rounds <= 8 ? [1, 2, 3] : [1, 2];
}

export function scorecardPreset(preset, paperStyle) {
  if (paperStyle === "printed") return preset;
  const numberSheet = preset.grade === 5 && preset.inputLabel === "Zahl";
  return {
    name: "", grade: numberSheet ? 5 : null,
    inputLabel: numberSheet ? "Zahl" : "Vorgabe",
    columns: preset.columns.map(() => ({ title: "" }))
  };
}

export function scorecardTitle(paper) {
  if (!paper.grade) return "Universeller Spielbogen";
  return paper.name ? `Klasse ${paper.grade} · ${paper.name}` : `Klasse ${paper.grade}`;
}

export function scorecardCode(paper, roundCount) {
  if (!paper.name) return "";
  const signature = JSON.stringify([paper.grade, paper.id, paper.name, roundCount, paper.inputLabel,
    paper.columns.map(({ title, detail = "" }) => [title, detail])]);
  // An ordered fingerprint of the information printed on the worksheet.
  let hash = 2166136261;
  for (let index = 0; index < signature.length; index++) {
    hash = Math.imul(hash ^ signature.charCodeAt(index), 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

export function createScorecardPdf({ title, preset, roundCount, copies = 2 }) {
  const copyCount = [1, 2, 3].includes(Number(copies)) ? Number(copies) : 2;
  const stacked = copyCount > 1;
  const compact = copyCount === 3;
  const width = stacked ? 595.28 : 841.89;
  const height = stacked ? 841.89 : 595.28;
  const outerMargin = compact ? 20 : 0;
  const boardHeight = (height - 2 * outerMargin) / copyCount;
  const margin = stacked ? 27 : 42;
  const tableWidth = width - 2 * margin;
  const inputWidth = stacked ? 96 : 116;
  const answerWidth = (tableWidth - inputWidth) / preset.columns.length;
  const headerHeight = compact ? 36 : stacked ? 40 : 43;
  const tableTop = boardHeight - (compact ? 46 : stacked ? 86 : 142.28);
  const bottomPadding = compact ? 7 : stacked ? 49 : 80;
  const rowHeight = Math.min(54, (tableTop - headerHeight - bottomPadding) / roundCount);
  const topic = scorecardTitle(preset);
  const code = scorecardCode(preset, roundCount);
  const ink = "0.10 0.17 0.13";
  const gray = "0.31 0.36 0.33";
  const border = "0.34 0.43 0.37";
  const commands = [];

  // Use hexadecimal PDF strings so the byte offsets below stay ASCII-safe.
  function pdfText(value) {
    const text = value.normalize("NFC").replace(/[–—]/g, "-")
      .replace(/→/g, "->").replace(/√/g, "Wurzel ").replace(/π/g, "Pi")
      .replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/≠/g, "!=")
      .replace(/[₀-₉]/g, digit => String(digit.codePointAt(0) - 0x2080));
    const encoded = { "−": 127, "€": 128, "‚": 130, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "„": 132 };
    return Array.from(text, character => {
      const codePoint = character.codePointAt(0);
      const latin = (codePoint >= 32 && codePoint <= 126) || (codePoint >= 160 && codePoint <= 255);
      const byte = encoded[character] ?? (latin ? codePoint : 63);
      return byte.toString(16).padStart(2, "0");
    }).join("");
  }

  function writeText(value, x, y, size, { bold = false, color = ink } = {}) {
    commands.push(`BT /${bold ? "Bold" : "Regular"} ${size} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm <${pdfText(value)}> Tj ET`);
  }

  function fillRect(x, y, rectWidth, rectHeight, color) {
    commands.push(`${color} rg ${x.toFixed(2)} ${y.toFixed(2)} ${rectWidth.toFixed(2)} ${rectHeight.toFixed(2)} re f`);
  }

  function line(x1, y1, x2, y2, strokeWidth = 0.7) {
    commands.push(`${border} RG ${strokeWidth} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  function widthInEm(value) {
    // Conservative Helvetica widths in units of font size.
    return Array.from(value).reduce((sum, character) => {
      if (" ilI.,:;!|·'".includes(character)) return sum + 0.30;
      if ("frt()[]-".includes(character)) return sum + 0.42;
      if ("mMW@%".includes(character)) return sum + 0.97;
      if ("wÄÖÜ".includes(character)) return sum + 0.80;
      return sum + (/[A-Z]/.test(character) ? 0.75 : 0.60);
    }, 0);
  }

  function fitText(value, width, maxSize) {
    return Math.min(maxSize, Math.floor(10 * width / Math.max(widthInEm(value), 1)) / 10);
  }

  function fitLines(value, width, maxSize, wrap) {
    let lines = [value];
    let size = fitText(value, width, maxSize);
    if (wrap && size < maxSize) {
      const words = value.trim().split(/\s+/);
      for (let split = 1; split < words.length; split++) {
        const candidate = [words.slice(0, split).join(" "), words.slice(split).join(" ")];
        const candidateSize = Math.min(...candidate.map(line => fitText(line, width, maxSize)));
        if (candidateSize > size) {
          lines = candidate;
          size = candidateSize;
        }
      }
    }
    return { lines, size };
  }

  function writeHeading({ title, detail }, x, top, width) {
    const titleSize = compact ? 11 : 12;
    const detailSize = compact ? 8.7 : 9.5;
    let heading = fitLines(title, width, titleSize, true);
    let hint = detail ? fitLines(detail, width, detailSize, heading.lines.length === 1) : null;
    if (hint && heading.lines.length > 1) {
      const singleHeading = fitLines(title, width, titleSize, false);
      const wrappedHint = fitLines(detail, width, detailSize, true);
      if (Math.min(singleHeading.size, wrappedHint.size) > Math.min(heading.size, hint.size)) {
        heading = singleHeading;
        hint = wrappedHint;
      }
    }
    const lines = [
      ...heading.lines.map(value => ({ value, size: heading.size, bold: true, color: ink })),
      ...(hint ? hint.lines.map(value => ({ value, size: hint.size, bold: false, color: gray })) : [])
    ];
    const gap = 1;
    const textHeight = lines.reduce((sum, { size }) => sum + size, 0) + gap * (lines.length - 1);
    let y = top - (headerHeight - textHeight) / 2;
    for (const line of lines) {
      y -= line.size;
      writeText(line.value, x, y, line.size, line);
      y -= gap;
    }
  }

  function drawBoard(offsetY) {
    const top = offsetY + tableTop;
    const bottom = top - headerHeight - roundCount * rowHeight;
    const nameY = top + (compact ? 9 : stacked ? 11 : 24);
    const titleY = top + (compact ? 24 : stacked ? 52 : 82);
    writeText(title, margin, titleY, compact ? 18 : stacked ? 22 : 29, { bold: true });
    const topicX = compact ? margin + 210 : margin;
    const topicY = compact ? titleY + 1 : titleY - (stacked ? 17 : 23);
    const codeX = width - margin - 88;
    const topicWidth = (code ? codeX - 10 : width - margin) - topicX;
    writeText(topic, topicX, topicY, fitText(topic, topicWidth, compact || stacked ? 11 : 13), { color: gray });
    if (code) writeText(`Bogen ${code}`, codeX, topicY, 10, { bold: true });
    writeText("Name", margin, nameY, 11, { bold: true });
    line(margin + 39, nameY - 3, margin + tableWidth * (compact ? 0.30 : 0.43), nameY - 3);
    const correctorX = margin + tableWidth * (compact ? 0.35 : 0.53);
    writeText("Korrigiert von", correctorX, nameY, 11, { bold: true });
    line(correctorX + 80, nameY - 3, compact ? margin + tableWidth * 0.71 : width - margin, nameY - 3);

    fillRect(margin, top - headerHeight, tableWidth, headerHeight, "0.71 0.83 0.62");
    for (let index = 0; index < roundCount; index += 1) {
      const y = top - headerHeight - (index + 1) * rowHeight;
      if (index % 2 === 0) fillRect(margin + inputWidth, y, tableWidth - inputWidth, rowHeight, "0.959 0.964 0.960");
      fillRect(margin, y, inputWidth, rowHeight, index % 2 === 0 ? "0.88 0.92 0.84" : "0.92 0.95 0.89");
      line(margin, y + rowHeight, width - margin, y + rowHeight);
    }

    const headingMargin = stacked ? 8 : 12;
    for (let index = 0; index < preset.columns.length; index += 1) {
      const x = margin + inputWidth + index * answerWidth;
      line(x, bottom, x, top);
      if (preset.columns[index].title) writeHeading(preset.columns[index], x + headingMargin, top, answerWidth - 2 * headingMargin);
    }
    commands.push(`${border} RG 1 w ${margin} ${bottom.toFixed(2)} ${tableWidth.toFixed(2)} ${(top - bottom).toFixed(2)} re S`);
    writeHeading({ title: preset.inputLabel }, margin + headingMargin, top, inputWidth - 2 * headingMargin);

    const scoreY = compact ? nameY : bottom - (stacked ? 19 : 32);
    if (!compact) writeText("Jede richtige Antwort gibt einen Punkt.", margin, scoreY, stacked ? 10 : 11, { color: gray });
    const scoreX = width - margin - 140;
    const scoreSize = compact ? 11 : 13;
    writeText("Punkte", scoreX, scoreY, scoreSize, { bold: true });
    line(scoreX + 51, scoreY - 3, scoreX + 96, scoreY - 3);
    writeText(`/ ${roundCount * preset.columns.length}`, scoreX + 105, scoreY, scoreSize, { bold: true });
  }

  for (let index = copyCount - 1; index >= 0; index -= 1) {
    drawBoard(outerMargin + index * boardHeight);
  }
  if (stacked) {
    commands.push("[5 4] 0 d");
    for (let index = 1; index < copyCount; index += 1) {
      const cutY = outerMargin + index * boardHeight;
      line(margin, cutY, width - margin, cutY, 0.55);
    }
    commands.push("[] 0 d");
  }

  const stream = commands.join("\n") + "\n";
  const fontEncoding = "<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [127 /minus] >>";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R /Lang (de-DE) >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /Regular 4 0 R /Bold 5 0 R >> >> /Contents 6 0 R >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding ${fontEncoding} >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding ${fontEncoding} >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    `<< /Title <${pdfText(title)}> /Subject <${pdfText(topic)}> >>`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f \n"];
  objects.forEach((object, index) => {
    offsets.push(`${String(pdf.length).padStart(10, "0")} 00000 n \n`);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n${offsets.join("")}trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([pdf], { type: "application/pdf" });
}
