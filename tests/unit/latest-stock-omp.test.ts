import { expect, mock, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { stockOmpAsset, withLatestStockOmp } from "../fixtures/latest-stock-omp";

const version = "19.4.8";
const releases = "https://github.com/can1357/oh-my-pi/releases";
const release = `${releases}/download/v${version}`;
const stableTag = `${releases}/tag/v${version}`;
const asset = stockOmpAsset();
const chunks = [Uint8Array.of(0, 255, 1), Uint8Array.of(128, 2, 3)] as const;
const binaryBytes = Buffer.concat(chunks);
const checksum = createHash("sha256").update(binaryBytes).digest("hex");
const emptyChecksum = createHash("sha256").digest("hex");

function serveRelease(binary: Response, publishedChecksum: string, location = stableTag) {
  const respond: typeof fetch = Object.assign(async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const url = String(input);
    if (url === "https://api.github.com/repos/can1357/oh-my-pi/releases/latest") {
      return new Response(null, { status: 403 });
    }
    if (url === `${releases}/latest` && init?.redirect === "manual") return Response.redirect(location, 302);
    if (url === `${release}/SHA256SUMS.txt`) return new Response(`${publishedChecksum}  ${asset}\n`);
    if (url === `${release}/${asset}`) return binary;
    throw new Error(`Unexpected release URL: ${url}`);
  }, {
    preconnect() { throw new Error("Unexpected release preconnect"); },
  });
  return spyOn(globalThis, "fetch").mockImplementation(respond);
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
  ["darwin", "arm64", "omp-darwin-arm64"],
  ["linux", "x64", "omp-linux-x64"],
  ["win32", "x64", "omp-windows-x64.exe"],
  ["win32", "arm64", "omp-windows-arm64.exe"],
] as const)("names the published %s/%s asset", (platform, arch, expected) => {
  expect(stockOmpAsset({ platform, arch })).toBe(expected);
});

test.each([["freebsd", "x64"], ["linux", "ia32"]] as const)("rejects an unpublished %s/%s asset", (platform, arch) => {
  expect(() => stockOmpAsset({ platform, arch })).toThrow(`No supported stock OMP test binary for ${platform}/${arch}`);
});

test("passes the latest stable version and checksum-verified binary to the caller without REST access", async () => {
  const fetch = serveRelease(binaryResponse(), checksum);
  const run = mock(async (binary: string, resolvedVersion: string) => {
    expect(resolvedVersion).toBe(version);
    expect(readFileSync(binary)).toEqual(binaryBytes);
  });

  try {
    await withLatestStockOmp(run);
    expect(run).toHaveBeenCalledTimes(1);
  } finally {
    fetch.mockRestore();
  }
});

test.each([`${stableTag}-rc.1`, stableTag.replace("github.com", "example.invalid")])(
  "rejects a non-stable or non-official release location %s",
  async location => {
    const fetch = serveRelease(binaryResponse(), checksum, location);
    const run = mock(async () => undefined);

    try {
      await expect(withLatestStockOmp(run)).rejects.toThrow("did not redirect to an official stable tag");
      expect(run).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  },
);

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
