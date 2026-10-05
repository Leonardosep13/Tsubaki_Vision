"use client";

import { useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { getCroppedImageFile } from "../../lib/crop-image";

type ImageCropModalProps = {
  imageSrc: string;
  fileName: string;
  aspect?: number;
  cropShape?: "rect" | "round";
  onCancel: () => void;
  onConfirm: (file: File) => void;
};

export function ImageCropModal({
  imageSrc,
  fileName,
  aspect = 4 / 3,
  cropShape = "rect",
  onCancel,
  onConfirm,
}: ImageCropModalProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const onCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  async function handleConfirm() {
    if (!croppedAreaPixels) return;
    setIsProcessing(true);
    try {
      const mimeType = fileName.toLowerCase().endsWith(".png")
        ? "image/png"
        : "image/jpeg";
      // El recorte siempre produce PNG o JPEG: el nombre debe coincidir con ese formato (p. ej. un .webp
      // saldría como JPEG y el servicio de predicción rechaza una extensión que no corresponde).
      const extension = mimeType === "image/png" ? "png" : "jpg";
      const outputName = /\.(png|jpe?g)$/i.test(fileName)
        ? fileName
        : `${fileName.replace(/\.[^./\\]+$/, "")}.${extension}`;
      const file = await getCroppedImageFile(
        imageSrc,
        croppedAreaPixels,
        outputName,
        mimeType,
      );
      onConfirm(file);
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-xl">
        <h2 className="text-lg font-semibold text-zinc-800">
          Ajusta tu imagen
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Arrastra para mover la imagen y usa el control para hacer zoom.
        </p>

        <div className="relative mt-4 h-80 w-full overflow-hidden rounded-2xl bg-zinc-100">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            cropShape={cropShape}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <span className="text-sm text-zinc-500">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-full accent-[#E36B52]"
          />
        </div>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isProcessing || !croppedAreaPixels}
            className="rounded-xl bg-[#E36B52] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#C8503A] disabled:opacity-60"
          >
            {isProcessing ? "Procesando..." : "Aplicar recorte"}
          </button>
        </div>
      </div>
    </div>
  );
}
