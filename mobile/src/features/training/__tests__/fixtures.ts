import type { TrainingProtocol, TrainingView } from "../domain/types";

export const protocol: TrainingProtocol = {
  version: 2,
  publishedAt: "2026-12-01T12:00:00.000Z",
  graceDays: 30,
  contentHash: "abc",
  reviewNote: null,
  modules: [
    { id: "acolher", title: "Acolher sem julgar", summary: "s", content: ["p1"], questions: [{ id: "q1", prompt: "?", options: ["a", "b"] }] },
    {
      id: "sigilo",
      title: "Sigilo",
      summary: "s",
      content: ["p1", "p2"],
      questions: [
        { id: "q2", prompt: "?", options: ["a", "b", "c"] },
        { id: "q3", prompt: "?", options: ["a", "b"] },
      ],
    },
  ],
};

export const view: TrainingView = { protocol, status: { state: "nao_iniciada", visibleOnMap: false, dueAt: null, completed: null } };
