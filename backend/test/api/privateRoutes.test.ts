import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../support/env.js";
import { POST as publishProtocol } from "../../api/admin/training/publish.js";
import { POST as createAlert } from "../../api/alerts.js";
import { DELETE as removeDevice, POST as registerDevice } from "../../api/devices.js";
import { POST as sendLocations } from "../../api/locations.js";
import { GET as me } from "../../api/me.js";
import { GET as getTraining } from "../../api/training/index.js";
import { POST as checkAnswer } from "../../api/training/check.js";
import { POST as recordProgress } from "../../api/training/progress.js";
import { POST as submitTraining } from "../../api/training/submit.js";

const handlers = { publishProtocol, createAlert, registerDevice, removeDevice, sendLocations, me, getTraining, recordProgress, submitTraining, checkAnswer };

describe("rotas com login", () => {
  for (const [name, handler] of Object.entries(handlers)) {
    it(`${name} sem token responde 401 em problem+json`, async () => {
      const res = await handler(new Request("http://x/api", { method: "POST", body: "{}", headers: { authorization: "Bearer token-falso" } }));
      assert.equal(res.status, 401);
      assert.equal(res.headers.get("content-type"), "application/problem+json; charset=utf-8");
    });
  }
});
