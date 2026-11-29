import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

import type { ServerConfig } from "../types.js";

export function canConnectLive(server: ServerConfig): boolean {
  if (server.transport === "stdio") {
    return Boolean(server.command);
  }

  return Boolean(server.url);
}

export function createClientTransport(server: ServerConfig): Transport {
  switch (server.transport) {
    case "stdio": {
      if (!server.command) {
        throw new Error(`stdio server "${server.id}" needs a command for live MCP access`);
      }

      return new StdioClientTransport({
        command: server.command,
        args: server.args ?? [],
        stderr: "pipe"
      });
    }
    case "http": {
      if (!server.url) {
        throw new Error(`http server "${server.id}" needs a url for live MCP access`);
      }

      return new StreamableHTTPClientTransport(new URL(server.url));
    }
    case "sse": {
      if (!server.url) {
        throw new Error(`sse server "${server.id}" needs a url for live MCP access`);
      }

      return new SSEClientTransport(new URL(server.url));
    }
    default: {
      const exhaustive: never = server.transport;
      throw new Error(`Unsupported transport: ${exhaustive}`);
    }
  }
}
