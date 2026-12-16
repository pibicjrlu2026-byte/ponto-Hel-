import type Svg from "react-native-svg";
import { IMAGE_WIDTH } from "./ChartImage";

type ShareFiles = { canShare?: (data: { files: File[] }) => boolean; share?: (data: { files: File[] }) => Promise<void> };

async function toPng(element: SVGSVGElement, height: number): Promise<Blob> {
  const copy = element.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(IMAGE_WIDTH));
  copy.setAttribute("height", String(height));
  copy.removeAttribute("style");
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = IMAGE_WIDTH;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(image, 0, 0, IMAGE_WIDTH, height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Imagem vazia"))), "image/png"));
}

/** Navegador: baixa o PNG. No iPhone, abre o compartilhamento, que tem "Salvar imagem". */
export async function saveChartImage(_svg: Svg | null, hostId: string, name: string, height: number): Promise<string | null> {
  const element = document.getElementById(hostId)?.querySelector("svg");
  if (!element) throw new Error("O gráfico não está na tela.");
  const blob = await toPng(element, height);
  const nav = navigator as unknown as ShareFiles;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) {
    const files = [new File([blob], name, { type: "image/png" })];
    if (nav.share && nav.canShare?.({ files })) {
      try {
        await nav.share({ files });
        return null;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return null;
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "Imagem baixada.";
}
