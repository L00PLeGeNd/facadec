import { Client } from "@modelcontextprotocol/sdk/client/index.js";

import { canConnectLive, createClientTransport } from "../catalog/createClientTransport.js";

import type { ServerConfig, ServerId } from "../types.js";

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

  constructor(servers: ServerConfig[], preferLive = false) {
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
    const closers = [...this.clients.values()].map((client) =>
      client.close().catch(() => undefined)
    );
    this.clients.clear();
    await Promise.all(closers);
  }

  private async getClient(server: ServerConfig): Promise<Client> {
    const existing = this.clients.get(server.id);
    if (existing) {
      return existing;
    }

    const client = new Client({ name: "facadec-upstream", version: "0.1.0" });
    const transport = createClientTransport(server);
    await client.connect(transport);
    this.clients.set(server.id, client);
    return client;
  }
}
