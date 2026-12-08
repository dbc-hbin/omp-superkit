import { expect, mock, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import { withLatestStockOmp } from "../fixtures/latest-stock-omp";

const version = "19.4.8";
const release = `https://github.com/can1357/oh-my-pi/releases/download/v${version}`;
const asset = `omp-${process.platform}-${process.arch}`;
const chunks = [Uint8Array.of(0, 255, 1), Uint8Array.of(128, 2, 3)] as const;
const binaryBytes = Buffer.concat(chunks);
const checksum = createHash("sha256").update(binaryBytes).digest("hex");
const emptyChecksum = createHash("sha256").digest("hex");

function serveRelease(binary: Response, publishedChecksum: string) {
  const respond = async (input: Parameters<typeof fetch>[0]) => {
    const url = String(input);
    if (url === "https://api.github.com/repos/can1357/oh-my-pi/releases/latest") {
      return Response.json({ tag_name: `v${version}` });
    }
    if (url === `${release}/SHA256SUMS.txt`) return new Response(`${publishedChecksum}  ${asset}\n`);
    if (url === `${release}/${asset}`) return binary;
    throw new Error(`Unexpected release URL: ${url}`);
  };
  return spyOn(globalThis, "fetch").mockImplementation(Object.assign(respond, {
    preconnect() { throw new Error("Unexpected release preconnect"); },
  }));
}

function binaryResponse(finalError?: Error): Response {
  const remaining = [...chunks];
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = remaining.shift();
      if (chunk) controller.enqueue(chunk);
      else if (finalError) controller.error(finalError);
      else controller.close();
    },
  }));
}

test.each([
  ["wrong checksum", () => binaryResponse(), emptyChecksum, "SHA-256 mismatch"],
  ["interrupted body despite matching bytes", () => binaryResponse(new Error("fixture download interrupted")), checksum, "fixture download interrupted"],
] as const)("does not invoke the caller for a %s", async (_case, response, publishedChecksum, error) => {
  const fetch = serveRelease(response(), publishedChecksum);
  const run = mock(async () => undefined);

  try {
    await expect(withLatestStockOmp(run)).rejects.toThrow(error);

    expect(run).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});
