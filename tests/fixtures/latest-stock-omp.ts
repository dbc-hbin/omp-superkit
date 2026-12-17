import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { removeHostRoot } from "./remove-host-root";

const releases = "https://github.com/can1357/oh-my-pi/releases";

async function download(url: string, timeout: number): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`Unable to download ${url}: HTTP ${response.status}`);
  return response;
}

// OMP publishes Windows builds as omp-windows-<arch>.exe.
export function stockOmpAsset({ platform, arch }: { platform: string; arch: string } = process): string {
  if ((platform !== "darwin" && platform !== "linux" && platform !== "win32") || (arch !== "arm64" && arch !== "x64")) {
    throw new Error(`No supported stock OMP test binary for ${platform}/${arch}`);
  }
  return platform === "win32" ? `omp-windows-${arch}.exe` : `omp-${platform}-${arch}`;
}

export async function withLatestStockOmp(run: (binary: string, version: string) => Promise<void>): Promise<void> {
  const asset = stockOmpAsset();

  // Resolve one release without using the unauthenticated REST API quota.
  const latest = `${releases}/latest`;
  const response = await fetch(latest, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  if (response.status !== 302) {
    throw new Error(`Expected the latest OMP release to redirect: HTTP ${response.status}`);
  }
  const location = URL.parse(response.headers.get("location") ?? "", latest);
  const tag = location?.pathname.split("/").at(-1);
  if (!tag || !/^v\d+\.\d+\.\d+$/.test(tag) || location?.href !== `${releases}/tag/${tag}`) {
    throw new Error("The latest OMP release did not redirect to an official stable tag");
  }
  const base = `${releases}/download/${tag}`;
  const checksums = await (await download(`${base}/SHA256SUMS.txt`, 15_000)).text();
  const hashes = checksums.split(/\r?\n/).flatMap(line => {
    const match = /^([a-f\d]{64})[ \t]+\*?(\S+)$/i.exec(line.trim());
    return match?.[2] === asset ? [match[1].toLowerCase()] : [];
  });
  if (hashes.length !== 1) throw new Error(`Expected one published SHA-256 for ${asset} at ${tag}`);

  const directory = mkdtempSync(join(tmpdir(), "omp-stock-host-"));
  // Windows resolves `omp` on PATH only with its executable extension.
  const binary = join(directory, process.platform === "win32" ? "omp.exe" : "omp");
  try {
    const response = await download(`${base}/${asset}`, 180_000);
    if (!response.body) throw new Error(`Missing download body for ${asset} at ${tag}`);
    const hash = createHash("sha256");
    const body = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        hash.update(chunk);
        controller.enqueue(chunk);
      },
    }));
    await Bun.write(binary, new Response(body));
    if (hash.digest("hex") !== hashes[0]) throw new Error(`SHA-256 mismatch for ${asset} at ${tag}`);
    chmodSync(binary, 0o700);
    console.log(`Using verified stock OMP ${tag}`);
    await run(binary, tag.slice(1));
  } finally {
    // A running daemon keeps the binary itself open on Windows.
    await removeHostRoot(directory);
  }
}
