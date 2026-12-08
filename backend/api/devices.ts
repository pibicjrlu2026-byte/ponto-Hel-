import { authorize } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { isValidDeviceId } from "../src/modules/devices/device.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { readJsonBody } from "../src/shared/http/request.js";
import { json, preflight } from "../src/shared/http/response.js";

/** POST /api/devices { deviceId, platform, token }: registra o token de push do aparelho. */
export const POST = endpoint(async (request) => {
  const uid = await authorize(request, "devices");
  const services = requireServerServices();
  const registered = await services.registerDevice.execute(uid, await readJsonBody(request));
  if (!registered) throw new HttpError(422, "deviceId, platform ou token inválidos");
  return json({ ok: true });
});

/** DELETE /api/devices?deviceId=...: remove o aparelho (logout). */
export const DELETE = endpoint(async (request) => {
  const uid = await authorize(request, "devices");
  const services = requireServerServices();
  const deviceId = new URL(request.url).searchParams.get("deviceId");
  if (!isValidDeviceId(deviceId)) throw new HttpError(422, "deviceId inválido");
  await services.removeDevice.execute(uid, deviceId);
  return json({ ok: true });
});

export const OPTIONS = preflight;
