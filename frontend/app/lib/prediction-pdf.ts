import { jsPDF } from "jspdf";
import type { PredictionHistoryItem } from "../api/predictions";
import { getRiskLevel, RISK_LEVEL_HEX, RISK_LEVEL_LABEL } from "../../lib/risk-level";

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

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Genera y descarga un PDF de una predicción, para llevar al médico. */
export async function generatePredictionPdf(
  item: PredictionHistoryItem,
  patient: PatientInfo,
): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;
  let y = 20;

  // ── Encabezado ────────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...hexToRgb("#E36B52"));
  doc.text("Tsubaki Vision", marginX, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  doc.text("Reporte de análisis dermatológico", marginX, y + 6);
  y += 16;

  doc.setDrawColor(230, 220, 216);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  // ── Paciente ──────────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(30, 30, 30);
  doc.text(`Paciente: ${patient.name} ${patient.lastName}`, marginX, y);
  doc.setFont("helvetica", "normal");
  doc.text(`Edad: ${item.age || patient.age}`, pageWidth - marginX, y, { align: "right" });
  y += 6;
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text(`Fecha del análisis: ${formatDate(item.createdAt)}`, marginX, y);
  y += 10;

  // ── Imagen ────────────────────────────────────────────────────────────
  const image = item.imageUrl ? await loadImageAsDataUrl(item.imageUrl) : null;
  if (image) {
    const maxWidth = 70;
    const maxHeight = 55;
    const ratio = Math.min(maxWidth / image.width, maxHeight / image.height);
    const imgWidth = image.width * ratio;
    const imgHeight = image.height * ratio;
    doc.addImage(image.dataUrl, "JPEG", marginX, y, imgWidth, imgHeight);
  }

  const textStartX = image ? marginX + 78 : marginX;
  const textWidth = image ? contentWidth - 78 : contentWidth;
  let infoY = y + 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(30, 30, 30);
  const diseaseLines = doc.splitTextToSize(item.skinDisease, textWidth);
  doc.text(diseaseLines, textStartX, infoY);
  infoY += diseaseLines.length * 6 + 2;

  const riskLevel = getRiskLevel(item.percentDangerLevel);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...hexToRgb(RISK_LEVEL_HEX[riskLevel]));
  doc.text(
    `${(item.percentDangerLevel * 100).toFixed(1)}% · ${RISK_LEVEL_LABEL[riskLevel]}`,
    textStartX,
    infoY,
  );
  infoY += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(`Zona: ${item.zone || "No especificada"}`, textStartX, infoY);
  infoY += 5;
  const symptomsLines = doc.splitTextToSize(
    `Síntomas: ${item.symptoms || "No especificados"}`,
    textWidth,
  );
  doc.text(symptomsLines, textStartX, infoY);
  infoY += symptomsLines.length * 4.5;

  y += Math.max(image ? 60 : 0, infoY - y) + 4;

  if (item.additionalInfo) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    const notesLines = doc.splitTextToSize(`Notas adicionales: ${item.additionalInfo}`, contentWidth);
    doc.text(notesLines, marginX, y);
    y += notesLines.length * 4.5 + 4;
  }

  // ── Feedback del modelo ───────────────────────────────────────────────
  doc.setDrawColor(230, 220, 216);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(30, 30, 30);
  doc.text("Feedback del modelo", marginX, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  const feedbackLines = doc.splitTextToSize(item.aiFeedback, contentWidth);
  doc.text(feedbackLines, marginX, y);
  y += feedbackLines.length * 5 + 10;

  // ── Disclaimer ────────────────────────────────────────────────────────
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  const disclaimer = doc.splitTextToSize(
    "Esta herramienta brinda apoyo informativo y no sustituye la evaluación de un profesional de la salud.",
    contentWidth,
  );
  doc.text(disclaimer, marginX, pageHeight - 15);

  const fileDate = new Date(item.createdAt).toISOString().slice(0, 10);
  doc.save(`tsubaki-${item.skinDisease.toLowerCase().replace(/\s+/g, "-")}-${fileDate}.pdf`);
}
