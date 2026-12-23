import { once } from "node:events";
import { createServer } from "node:http";
import { type AddressInfo } from "node:net";
import { afterEach, describe, expect, test, vi } from "vitest";
import { getCurrentModel } from "./models.js";

// Stands in for the OpenAI API and records the body of the request it receives
const captureRequest = async () => {
  const bodies: Array<Record<string, unknown>> = [];
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => {
      bodies.push(JSON.parse(body) as Record<string, unknown>);
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          choices: [
            { index: 0, message: { role: "assistant", content: "{}" } },
          ],
        }),
      );
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  vi.stubEnv("OPENAI_BASE_URL", `http://127.0.0.1:${port}/v1`);

  try {
    await getCurrentModel().invoke("hello");
  } finally {
    server.close();
  }

  return bodies[0];
};

describe("getCurrentModel", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("defaults to a supported OpenAI model and its only temperature", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    Reflect.deleteProperty(process.env, "AI_MODEL_NAME");

    const body = await captureRequest();

    expect(body).toMatchObject({ model: "gpt-5.6-terra", temperature: 1 });
  });
});
