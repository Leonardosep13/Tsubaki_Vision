import { jsPDF } from "jspdf";
import type { PredictionHistoryItem } from "../api/predictions";
import { formatSkinDisease } from "../../lib/skin-disease";
import { getRiskLevel, RISK_LEVEL_HEX, RISK_LEVEL_LABEL } from "../../lib/risk-level";
import tsubakiLogo from "../tsubaki-logo.png";

type PatientInfo = {
  name: string;
  lastName: string;
  age: number;
};

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

async function loadImageAsDataUrl(
  url: string,
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const { width, height } = await new Promise<{ width: number; height: number }>(
      (resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = reject;
        img.src = dataUrl;
      },
    );

    return { dataUrl, width, height };
  } catch {
    return null;
  }
}

/** Replica el comportamiento de la clase CSS `capitalize` (mayúscula por palabra). */
function capitalize(value: string): string {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const CORAL = "#E36B52";
const CORAL_DARK = "#C8503A";
const INK = "#241713";
const MUTED = "#8A7A76";
const TINT = "#FBE9E4";
const HAIRLINE = "#EFDDD8";

/** Genera y descarga un PDF de una predicción, para llevar al médico. */
export async function generatePredictionPdf(
  item: PredictionHistoryItem,
  patient: PatientInfo,
): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;

  const [image, logo] = await Promise.all([
    item.imageUrl ? loadImageAsDataUrl(item.imageUrl) : Promise.resolve(null),
    loadImageAsDataUrl(tsubakiLogo.src),
  ]);

  // ── Encabezado de marca ──────────────────────────────────────────────
  const headerHeight = 34;
  doc.setFillColor(...hexToRgb(CORAL));
  doc.rect(0, 0, pageWidth, headerHeight, "F");
  doc.setFillColor(...hexToRgb(CORAL_DARK));
  doc.rect(0, headerHeight, pageWidth, 1.4, "F");

  if (logo) {
    const chipSize = 20;
    const chipY = (headerHeight - chipSize) / 2;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(marginX, chipY, chipSize, chipSize, 4, 4, "F");
    const ratio = Math.min((chipSize - 6) / logo.width, (chipSize - 6) / logo.height);
    const logoWidth = logo.width * ratio;
    const logoHeight = logo.height * ratio;
    doc.addImage(
      logo.dataUrl,
      "PNG",
      marginX + (chipSize - logoWidth) / 2,
      chipY + (chipSize - logoHeight) / 2,
      logoWidth,
      logoHeight,
    );
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  doc.text("Tsubaki Vision", marginX + (logo ? 25 : 0), 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(255, 235, 230);
  doc.text("Reporte de análisis dermatológico", marginX + (logo ? 25 : 0), 22.5);

  doc.setFontSize(8);
  doc.setTextColor(255, 235, 230);
  doc.text(formatDate(item.createdAt), pageWidth - marginX, 12, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(`${patient.name} ${patient.lastName}`.trim() || "Paciente", pageWidth - marginX, 18, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(255, 235, 230);
  doc.text(`Edad: ${item.age || patient.age}`, pageWidth - marginX, 23, { align: "right" });

  let y = headerHeight + 12;

  // ── Foto + diagnóstico ───────────────────────────────────────────────
  const photoBox = 56;
  const hasPhoto = Boolean(image);
  const rightX = hasPhoto ? marginX + photoBox + 10 : marginX;
  const rightWidth = hasPhoto ? contentWidth - photoBox - 10 : contentWidth;
  let photoHeight = 0;

  if (image) {
    const ratio = Math.min(photoBox / image.width, photoBox / image.height);
    const imgWidth = image.width * ratio;
    const imgHeight = image.height * ratio;
    photoHeight = imgHeight;
    doc.addImage(image.dataUrl, "JPEG", marginX, y, imgWidth, imgHeight);
    doc.setDrawColor(...hexToRgb(CORAL));
    doc.setLineWidth(0.7);
    doc.roundedRect(marginX, y, imgWidth, imgHeight, 3, 3, "S");
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...hexToRgb(INK));
  const diseaseLines = doc.splitTextToSize(capitalize(formatSkinDisease(item.skinDisease)), rightWidth);
  doc.text(diseaseLines, rightX, y + 7);

  const riskLevel = getRiskLevel(item.percentDangerLevel);
  const riskLabel = `${(item.percentDangerLevel * 100).toFixed(1)}%  ·  ${RISK_LEVEL_LABEL[riskLevel]}`;
  const badgeY = y + 7 + diseaseLines.length * 7 + 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  const badgeWidth = doc.getTextWidth(riskLabel) + 10;
  doc.setFillColor(...hexToRgb(RISK_LEVEL_HEX[riskLevel]));
  doc.roundedRect(rightX, badgeY, badgeWidth, 8, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.text(riskLabel, rightX + badgeWidth / 2, badgeY + 5.5, { align: "center" });

  let metaY = badgeY + 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...hexToRgb(CORAL_DARK));
  doc.text("ZONA", rightX, metaY);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...hexToRgb(INK));
  doc.text(item.zone ? capitalize(item.zone) : "No especificada", rightX + 16, metaY);
  metaY += 5.5;

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...hexToRgb(CORAL_DARK));
  doc.text("UBICACIÓN", rightX, metaY);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...hexToRgb(INK));
  const locationLines = doc.splitTextToSize(
    item.city && item.state ? `${item.city}, ${item.state}` : "No especificada",
    rightWidth - 24,
  );
  doc.text(locationLines, rightX + 24, metaY);
  metaY += locationLines.length * 4.5 + 1;

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...hexToRgb(CORAL_DARK));
  doc.text("SÍNTOMAS", rightX, metaY);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...hexToRgb(INK));
  const symptomsLines = doc.splitTextToSize(item.symptoms || "No especificados", rightWidth - 22);
  doc.text(symptomsLines, rightX + 22, metaY);
  metaY += symptomsLines.length * 4.5;

  y = Math.max(y + photoHeight, metaY) + 8;

  if (item.additionalInfo) {
    doc.setFillColor(...hexToRgb(TINT));
    const notesLines = doc.splitTextToSize(item.additionalInfo, contentWidth - 8);
    const notesHeight = notesLines.length * 4.5 + 10;
    doc.roundedRect(marginX, y, contentWidth, notesHeight, 3, 3, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...hexToRgb(CORAL_DARK));
    doc.text("NOTAS ADICIONALES", marginX + 4, y + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...hexToRgb(INK));
    doc.text(notesLines, marginX + 4, y + 11);
    y += notesHeight + 8;
  }

  // ── Feedback del modelo ──────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...hexToRgb(INK));
  doc.text("Feedback del modelo", marginX, y);
  doc.setDrawColor(...hexToRgb(HAIRLINE));
  doc.setLineWidth(0.4);
  doc.line(marginX, y + 2.5, pageWidth - marginX, y + 2.5);
  y += 9;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(70, 60, 58);
  doc.text(item.aiFeedback, marginX, y, { maxWidth: contentWidth, align: "justify" });

  // ── Pie de página ─────────────────────────────────────────────────────
  const footerHeight = 16;
  doc.setFillColor(...hexToRgb(CORAL));
  doc.rect(0, pageHeight - footerHeight, pageWidth, footerHeight, "F");
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(255, 240, 236);
  const disclaimer = doc.splitTextToSize(
    "Esta herramienta brinda apoyo informativo y no sustituye la evaluación de un profesional de la salud.",
    contentWidth,
  );
  doc.text(disclaimer, pageWidth / 2, pageHeight - footerHeight / 2 - (disclaimer.length > 1 ? 2 : 0), {
    align: "center",
  });

  const fileDate = new Date(item.createdAt).toISOString().slice(0, 10);
  doc.save(`tsubaki-${formatSkinDisease(item.skinDisease).toLowerCase().replace(/\s+/g, "-")}-${fileDate}.pdf`);
}
