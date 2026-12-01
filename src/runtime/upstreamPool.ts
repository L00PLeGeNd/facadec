import { Client } from "@modelcontextprotocol/sdk/client/index.js";

import { canConnectLive, createClientTransport } from "../catalog/createClientTransport.js";

import type { ServerConfig, ServerId } from "../types.js";

const DEFAULT_CONNECT_TIMEOUT_MS = 30_000;

export interface LiveUpstreamCallResult {
  ok: boolean;
  mock: false;
  toolId: string;
  serverId: string;
  name: string;
  arguments: Record<string, unknown>;
  content: unknown;
  isError: boolean;
}

export function shouldAttachUpstream(server: ServerConfig, preferLive = false): boolean {
  if (!canConnectLive(server)) {
    return false;
  }

  if (preferLive) {
    return true;
  }

  return !server.mockTools?.length;
}

export class UpstreamClientPool {
  private readonly servers = new Map<ServerId, ServerConfig>();
  private readonly clients = new Map<ServerId, Client>();
  private readonly connecting = new Map<ServerId, Promise<Client>>();
  private readonly connectTimeoutMs: number;
  private closed = false;

  constructor(
    servers: ServerConfig[],
    preferLive = false,
    options: { connectTimeoutMs?: number } = {}
  ) {
    this.connectTimeoutMs = options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;
    for (const server of servers) {
      if (shouldAttachUpstream(server, preferLive)) {
        this.servers.set(server.id, server);
      }
    }
  }

  has(serverId: ServerId): boolean {
    return this.servers.has(serverId);
  }

  async callTool(
    serverId: ServerId,
    toolName: string,
    args: Record<string, unknown>
  ): Promise<LiveUpstreamCallResult> {
    if (this.closed) {
      throw new Error("UpstreamClientPool is closed");
    }

    const server = this.servers.get(serverId);
    if (!server) {
      throw new Error(`No live upstream registered for server "${serverId}"`);
    }

    const client = await this.getClient(server);
    const result = await client.callTool({
      name: toolName,
      arguments: args
    });

    const isError = Boolean((result as { isError?: boolean }).isError);

    return {
      ok: !isError,
      mock: false,
      toolId: `${serverId}.${toolName}`,
      serverId,
      name: toolName,
      arguments: args,
      content: (result as { content?: unknown }).content ?? result,
      isError
    };
  }

  async close(): Promise<void> {
    this.closed = true;
    const inflight = [...this.connecting.values()];
    await Promise.allSettled(inflight);
    this.connecting.clear();

    const closers = [...this.clients.values()].map((client) =>
      client.close().catch(() => undefined)
    );
    this.clients.clear();
    await Promise.all(closers);
  }

  private async getClient(server: ServerConfig): Promise<Client> {
    if (this.closed) {
      throw new Error("UpstreamClientPool is closed");
    }

    const existing = this.clients.get(server.id);
    if (existing) {
      return existing;
    }

    const inflight = this.connecting.get(server.id);
    if (inflight) {
      return inflight;
    }

    const promise = this.connectWithTimeout(server)
      .then((client) => {
        if (this.closed) {
          void client.close().catch(() => undefined);
          throw new Error("UpstreamClientPool is closed");
        }
        this.clients.set(server.id, client);
        return client;
      })
      .finally(() => {
        this.connecting.delete(server.id);
      });

    this.connecting.set(server.id, promise);
    return promise;
  }

  private async connectWithTimeout(server: ServerConfig): Promise<Client> {
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      return await Promise.race([
        this.connectNew(server),
        new Promise<Client>((_, reject) => {
          timer = setTimeout(() => {
            reject(
              new Error(
                `Timed out connecting to upstream "${server.id}" after ${this.connectTimeoutMs}ms`
              )
            );
          }, this.connectTimeoutMs);
        })
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  private async connectNew(server: ServerConfig): Promise<Client> {
    const client = new Client({ name: "facadec-upstream", version: "0.2.0" });
    const transport = createClientTransport(server);
    await client.connect(transport);
    return client;
  }
}
