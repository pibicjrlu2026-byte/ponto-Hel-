// @ts-check
/**
 * Página inicial: mostra a forma de usar deste aparelho, abre o passo a passo
 * quando o download começa e traz pontos reais da base. Sem JavaScript, os links seguem funcionando.
 */
import { badgeText, directionsUrl, parsePoints, platformOf, sortPoints } from "./lib.js";

const SHOWN = 2;
const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const platform = platformOf(navigator.userAgent);
/** O CSS mostra só a forma de usar deste aparelho; as outras ficam no rodapé. */
document.documentElement.dataset.aparelho = platform;

$("usar-iphone").addEventListener("click", () => {
  /** @type {HTMLDetailsElement} */ ($("instalar-iphone")).open = true;
});

$("baixar-apk").addEventListener("click", () => {
  const steps = /** @type {HTMLDetailsElement} */ ($("instalar"));
  steps.open = true;
  $("baixando").hidden = false;
  steps.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
});

/**
 * @param {string} tag
 * @param {string} text
 * @param {string} [className]
 */
function el(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

/** @param {string} href @param {string} text @param {string} label */
function link(href, text, label) {
  const a = /** @type {HTMLAnchorElement} */ (el("a", text));
  a.href = href;
  a.setAttribute("aria-label", label);
  return a;
}

/** @param {import("./lib.js").Point} point */
function item(point) {
  const li = document.createElement("li");
  li.append(el("h3", point.name), el("p", badgeText(point.training), point.training.status === "em_dia" ? "em-dia" : ""));
  const details = [point.hours, point.address].filter(Boolean).join(" • ");
  if (details) li.append(el("p", details));
  const links = el("p", "", "credenciados-links");
  links.append(
    link(directionsUrl(point, platform), "Como chegar", `Como chegar: ${point.name}`),
    link(`/mapa.html#ponto-${encodeURIComponent(point.id)}`, "Ver no mapa", `Ver no mapa: ${point.name}`),
  );
  li.append(links);
  return li;
}

/** Total e dois pontos da base. Diz também quando está vazia ou fora do ar, sem inventar cobertura. */
async function showPoints() {
  const total = $("credenciados-total");
  try {
    const res = await fetch("/api/points?limite=200", { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const points = sortPoints(parsePoints(await res.json()), null);
    total.textContent = !points.length ? "Nenhum ponto aprovado ainda. Em perigo, ligue 190." : points.length === 1 ? "1 ponto ativo" : `${points.length} pontos ativos`;
    $("credenciados-lista").replaceChildren(...points.slice(0, SHOWN).map(item));
  } catch {
    total.textContent = "Não foi possível carregar os pontos agora. Em perigo, ligue 190.";
  }
}

void showPoints();
