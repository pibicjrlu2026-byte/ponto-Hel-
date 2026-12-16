import { randomBytes } from "node:crypto";
import type { Clock } from "../../shared/clock.js";
import type { AdminDirectory } from "../account/ports.js";
import type { ProtocolRepository } from "./ports.js";
import { parseBadge, parseTexts } from "./presentation.js";
import { DEFAULT_GRACE_DAYS, ID_PATTERN, MAX_MODULES, MAX_QUESTIONS_PER_MODULE, parseProtocolDraft, parseQuestion, type ProtocolDraft, type Question, type TrainingModule } from "./protocol.js";
import type { PublishProtocolVersion, PublishResult } from "./publishProtocolVersion.js";
import { TrainingRejectedError } from "./trainingError.js";

/**
 * Biblioteca de protocolos (painel da equipe): vários protocolos, cada um com
 * módulos e perguntas. Um só é o padrão: o que os estabelecimentos fazem.
 * Tornar padrão (ou salvar o padrão) publica uma nova versão da formação;
 * os outros são rascunhos guardados.
 */
export const DEFAULT_PROTOCOL_ID = "padrao";
const MAX_NAME = 80;
const MAX_DESCRIPTION = 300;
const MAX_PROTOCOLS = 30;

export type LibraryEntry = {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  draft: ProtocolDraft;
  /** Versão da formação publicada a partir dele (só o padrão tem). */
  publishedVersion: number | null;
  createdAt: number;
  updatedAt: number;
  updatedBy: string | null;
};

export type LibrarySummary = Omit<LibraryEntry, "draft"> & { modules: number; questions: number; complete: boolean };

export interface ProtocolLibraryRepository {
  list(): Promise<LibraryEntry[]>;
  get(id: string): Promise<LibraryEntry | null>;
  save(entry: LibraryEntry): Promise<void>;
  remove(id: string): Promise<void>;
}

const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim().length <= max ? v.trim() : null);

/**
 * Rascunho em edição: aceita módulo ainda sem pergunta ou sem conteúdo. Cada
 * pergunta que existe já tem que estar completa (o editor só salva assim).
 */
export function parseLibraryDraft(raw: unknown): ProtocolDraft | null {
  const d = (raw ?? {}) as { graceDays?: unknown; reviewNote?: unknown; modules?: unknown; texts?: unknown };
  const graceDays = d.graceDays ?? DEFAULT_GRACE_DAYS;
  if (!Number.isInteger(graceDays) || (graceDays as number) < 1 || (graceDays as number) > 365) return null;
  if (!Array.isArray(d.modules) || d.modules.length > MAX_MODULES) return null;
  const modules: TrainingModule[] = [];
  for (const rawModule of d.modules) {
    const m = (rawModule ?? {}) as Record<string, unknown>;
    const title = text(m.title, 120);
    if (typeof m.id !== "string" || !ID_PATTERN.test(m.id) || !title) return null;
    if (!Array.isArray(m.questions) || m.questions.length > MAX_QUESTIONS_PER_MODULE) return null;
    const content = Array.isArray(m.content) ? m.content.filter((c): c is string => typeof c === "string" && c.trim().length > 0) : [];
    const questions = m.questions.map(parseQuestion);
    if (questions.some((q) => q === null) || new Set(questions.map((q) => q!.id)).size !== questions.length) return null;
    const badge = parseBadge(m.badge);
    if (badge === null) return null;
    modules.push({ id: m.id, title, summary: text(m.summary, 400) ?? "", content, questions: questions as Question[], ...(badge ? { badge } : {}) });
  }
  if (new Set(modules.map((m) => m.id)).size !== modules.length) return null;
  const reviewNote = typeof d.reviewNote === "string" && d.reviewNote.trim() ? d.reviewNote.trim().slice(0, 300) : null;
  const texts = parseTexts(d.texts);
  if (texts === null) return null;
  return { graceDays: graceDays as number, reviewNote, modules, ...(texts ? { texts } : {}) };
}

export const summarizeEntry = ({ draft, ...entry }: LibraryEntry): LibrarySummary => ({
  ...entry,
  modules: draft.modules.length,
  questions: draft.modules.reduce((n, m) => n + m.questions.length, 0),
  complete: parseProtocolDraft(draft) !== null,
});

export type EntryInput = { name?: unknown; description?: unknown; draft?: unknown };

export class ManageProtocolLibrary {
  constructor(
    private readonly staff: AdminDirectory,
    private readonly library: ProtocolLibraryRepository,
    private readonly protocols: ProtocolRepository,
    private readonly publisher: Pick<PublishProtocolVersion, "execute">,
    private readonly clock: Clock,
    private readonly newId: () => string = () => `p-${randomBytes(5).toString("hex")}`,
  ) {}

  private async requireStaff(uid: string) {
    if (!(await this.staff.isAdmin(uid))) throw new TrainingRejectedError("not_admin");
  }

  /** O protocolo publicado hoje entra na biblioteca como padrão na primeira vez. */
  private async entries(): Promise<LibraryEntry[]> {
    const all = await this.library.list();
    if (all.some((e) => e.isDefault)) return all;
    const current = await this.protocols.current();
    if (!current) return all;
    const now = this.clock.now();
    const seeded: LibraryEntry = {
      id: DEFAULT_PROTOCOL_ID,
      name: "Protocolo padrão",
      description: "Protocolo de acolhimento publicado para os pontos de acolhimento.",
      isDefault: true,
      draft: { graceDays: current.graceDays, reviewNote: current.reviewNote, modules: current.modules, ...(current.texts ? { texts: current.texts } : {}) },
      publishedVersion: current.version,
      createdAt: current.publishedAt,
      updatedAt: now,
      updatedBy: null,
    };
    await this.library.save(seeded);
    return [seeded, ...all.filter((e) => e.id !== DEFAULT_PROTOCOL_ID)];
  }

  async list(uid: string): Promise<LibrarySummary[]> {
    await this.requireStaff(uid);
    const all = await this.entries();
    return all.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name, "pt-BR")).map(summarizeEntry);
  }

  async get(uid: string, id: string): Promise<LibraryEntry> {
    await this.requireStaff(uid);
    await this.entries();
    const entry = await this.library.get(id);
    if (!entry) throw new TrainingRejectedError("protocol_not_found");
    return entry;
  }

  /** Novo protocolo, vazio ou copiado de outro (copyFrom). */
  async create(uid: string, input: EntryInput & { copyFrom?: unknown }): Promise<LibraryEntry> {
    await this.requireStaff(uid);
    const all = await this.entries();
    if (all.length >= MAX_PROTOCOLS) throw new TrainingRejectedError("incomplete_protocol");
    const name = text(input.name, MAX_NAME);
    if (!name) throw new TrainingRejectedError("incomplete_protocol");
    const source = typeof input.copyFrom === "string" ? all.find((e) => e.id === input.copyFrom) : undefined;
    if (input.copyFrom !== undefined && !source) throw new TrainingRejectedError("protocol_not_found");
    const now = this.clock.now();
    const entry: LibraryEntry = {
      id: this.newId(),
      name,
      description: text(input.description, MAX_DESCRIPTION) ?? "",
      isDefault: false,
      draft: source ? structuredClone(source.draft) : { graceDays: DEFAULT_GRACE_DAYS, reviewNote: null, modules: [] },
      publishedVersion: null,
      createdAt: now,
      updatedAt: now,
      updatedBy: uid,
    };
    await this.library.save(entry);
    return entry;
  }

  /** Salva nome, descrição e módulos/perguntas. No padrão, só guarda o rascunho: publicar é outro passo. */
  async update(uid: string, id: string, input: EntryInput): Promise<LibraryEntry> {
    const entry = await this.get(uid, id);
    const name = input.name === undefined ? entry.name : text(input.name, MAX_NAME);
    const description = input.description === undefined ? entry.description : text(input.description, MAX_DESCRIPTION);
    const draft = input.draft === undefined ? entry.draft : parseLibraryDraft(input.draft);
    if (!name || description === null || !draft) throw new TrainingRejectedError("incomplete_protocol");
    const next = { ...entry, name, description, draft, updatedAt: this.clock.now(), updatedBy: uid };
    await this.library.save(next);
    return next;
  }

  async remove(uid: string, id: string): Promise<void> {
    const entry = await this.get(uid, id);
    if (entry.isDefault) throw new TrainingRejectedError("default_protocol");
    await this.library.remove(id);
  }

  /**
   * Torna o protocolo o padrão e publica como nova versão da formação (os
   * estabelecimentos ganham prazo para refazer). Vale também para publicar as
   * mudanças do próprio padrão.
   */
  async makeDefault(uid: string, id: string, reviewNote: unknown): Promise<PublishResult> {
    const entry = await this.get(uid, id);
    const note = typeof reviewNote === "string" && reviewNote.trim() ? reviewNote.trim().slice(0, 300) : null;
    const draft = parseProtocolDraft({ ...entry.draft, reviewNote: note ?? undefined });
    if (!draft) throw new TrainingRejectedError("incomplete_protocol");
    const result = await this.publisher.execute(uid, draft);
    const now = this.clock.now();
    for (const other of await this.library.list()) {
      if (other.isDefault && other.id !== id) await this.library.save({ ...other, isDefault: false, updatedAt: now });
    }
    await this.library.save({ ...entry, draft, isDefault: true, publishedVersion: result.version, updatedAt: now, updatedBy: uid });
    return result;
  }
}
