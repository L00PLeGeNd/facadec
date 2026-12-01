import { surfaceContainsId } from "./resolveCompiled.js";

import type { CompiledSurface } from "../types.js";

export interface RuntimeSessionOptions {
  maxSurfaces?: number;
  /** Drop surfaces older than this many ms. 0 disables TTL. */
  ttlMs?: number;
}

interface SurfaceEntry {
  surface: CompiledSurface;
  createdAt: number;
  lastAccessAt: number;
}

const DEFAULT_MAX_SURFACES = 64;
const DEFAULT_TTL_MS = 30 * 60_000;

export class RuntimeSession {
  private readonly surfaces = new Map<string, SurfaceEntry>();
  private readonly order: string[] = [];
  private readonly maxSurfaces: number;
  private readonly ttlMs: number;

  constructor(options: RuntimeSessionOptions = {}) {
    this.maxSurfaces = options.maxSurfaces ?? DEFAULT_MAX_SURFACES;
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  }

  remember(surface: CompiledSurface): void {
    this.pruneExpired();
    const now = Date.now();
    this.surfaces.set(surface.surfaceId, {
      surface,
      createdAt: now,
      lastAccessAt: now
    });
    this.order.push(surface.surfaceId);
    this.evictOverflow();
  }

  get(surfaceId: string): CompiledSurface {
    this.pruneExpired();
    const entry = this.surfaces.get(surfaceId);
    if (!entry) {
      throw new Error(`Unknown surface: ${surfaceId}`);
    }
    entry.lastAccessAt = Date.now();
    return entry.surface;
  }

  latest(): CompiledSurface {
    this.pruneExpired();
    for (let index = this.order.length - 1; index >= 0; index -= 1) {
      const id = this.order[index];
      if (!id) {
        continue;
      }
      const entry = this.surfaces.get(id);
      if (entry) {
        entry.lastAccessAt = Date.now();
        return entry.surface;
      }
    }
    throw new Error("Runtime has no compiled surface");
  }

  resolve(id: string, surfaceId?: string): CompiledSurface {
    if (surfaceId) {
      return this.get(surfaceId);
    }

    this.pruneExpired();
    for (let index = this.order.length - 1; index >= 0; index -= 1) {
      const candidateId = this.order[index];
      if (!candidateId) {
        continue;
      }
      const entry = this.surfaces.get(candidateId);
      if (entry && surfaceContainsId(entry.surface, id)) {
        entry.lastAccessAt = Date.now();
        return entry.surface;
      }
    }

    return this.latest();
  }

  size(): number {
    this.pruneExpired();
    return this.surfaces.size;
  }

  clear(): void {
    this.surfaces.clear();
    this.order.length = 0;
  }

  private pruneExpired(): void {
    if (this.ttlMs <= 0) {
      return;
    }

    const cutoff = Date.now() - this.ttlMs;
    for (const [surfaceId, entry] of this.surfaces) {
      if (entry.createdAt < cutoff) {
        this.surfaces.delete(surfaceId);
      }
    }
    this.compactOrder();
  }

  private evictOverflow(): void {
    while (this.surfaces.size > this.maxSurfaces && this.order.length > 0) {
      const oldest = this.order.shift();
      if (oldest) {
        this.surfaces.delete(oldest);
      }
    }
    this.compactOrder();
  }

  private compactOrder(): void {
    const live = this.order.filter((id) => this.surfaces.has(id));
    this.order.length = 0;
    this.order.push(...live);
  }
}
