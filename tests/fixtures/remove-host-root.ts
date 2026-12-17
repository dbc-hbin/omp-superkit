import { rmSync } from "node:fs";

// OMP's per-home daemon outlives its last client by OMP_DAEMON_IDLE_GRACE_MS (3s by default) and keeps
// its files open meanwhile. Windows refuses to delete open files, so retry until that daemon exits.
export async function removeHostRoot(path: string, timeout = 30_000): Promise<void> {
  const deadline = Date.now() + timeout;
  for (;;) {
    try {
      rmSync(path, { recursive: true, force: true });
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (process.platform !== "win32" || (code !== "EBUSY" && code !== "EPERM") || Date.now() >= deadline) throw error;
      await Bun.sleep(250);
    }
  }
}
