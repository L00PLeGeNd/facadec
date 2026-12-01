import type { CatalogTool, ServerConfig } from "../types.js";

interface Template {
  serverId: string;
  transport: ServerConfig["transport"];
  actions: Array<{
    name: string;
    description: string;
    properties: string[];
    required?: string[];
  }>;
}

const TEMPLATES: Template[] = [
  {
    serverId: "filesystem",
    transport: "stdio",
    actions: [
      {
        name: "read_file",
        description: "Read a file from the workspace by path.",
        properties: ["path", "encoding"],
        required: ["path"]
      },
      {
        name: "write_file",
        description: "Write text content into a workspace file.",
        properties: ["path", "content"],
        required: ["path", "content"]
      },
      {
        name: "list_dir",
        description: "List files and folders inside a directory.",
        properties: ["path"],
        required: ["path"]
      },
      {
        name: "search_files",
        description: "Search for files by name glob in the workspace.",
        properties: ["glob", "path"],
        required: ["glob"]
      },
      {
        name: "delete_file",
        description: "Delete a file from the workspace.",
        properties: ["path"],
        required: ["path"]
      },
      {
        name: "move_file",
        description: "Move or rename a file in the workspace.",
        properties: ["from", "to"],
        required: ["from", "to"]
      },
      {
        name: "stat_file",
        description: "Return metadata for a workspace file.",
        properties: ["path"],
        required: ["path"]
      }
    ]
  },
  {
    serverId: "github",
    transport: "http",
    actions: [
      {
        name: "search_issues",
        description: "Search GitHub issues with keywords and filters.",
        properties: ["query", "state"],
        required: ["query"]
      },
      {
        name: "get_issue",
        description: "Read a GitHub issue by number.",
        properties: ["owner", "repo", "number"],
        required: ["owner", "repo", "number"]
      },
      {
        name: "create_issue",
        description: "Create a GitHub issue in a repository.",
        properties: ["owner", "repo", "title", "body"],
        required: ["owner", "repo", "title"]
      },
      {
        name: "list_pull_requests",
        description: "List pull requests for a repository.",
        properties: ["owner", "repo", "state"],
        required: ["owner", "repo"]
      },
      {
        name: "get_pull_request",
        description: "Fetch one pull request by number.",
        properties: ["owner", "repo", "number"],
        required: ["owner", "repo", "number"]
      },
      {
        name: "search_code",
        description: "Search code across GitHub repositories.",
        properties: ["query"],
        required: ["query"]
      }
    ]
  },
  {
    serverId: "browser",
    transport: "stdio",
    actions: [
      {
        name: "navigate",
        description: "Open a URL in the browser.",
        properties: ["url"],
        required: ["url"]
      },
      {
        name: "click",
        description: "Click an element on the current page.",
        properties: ["selector"],
        required: ["selector"]
      },
      {
        name: "type_text",
        description: "Type text into a focused input.",
        properties: ["text"],
        required: ["text"]
      },
      {
        name: "screenshot",
        description: "Capture a screenshot of the current page.",
        properties: ["path"],
        required: []
      },
      {
        name: "extract_text",
        description: "Extract visible text from the current page.",
        properties: ["selector"],
        required: []
      }
    ]
  },
  {
    serverId: "slack",
    transport: "http",
    actions: [
      {
        name: "send_message",
        description: "Send a message to a Slack channel.",
        properties: ["channel", "text"],
        required: ["channel", "text"]
      },
      {
        name: "list_channels",
        description: "List Slack channels available to the bot.",
        properties: ["limit"],
        required: []
      },
      {
        name: "add_reaction",
        description: "Add an emoji reaction to a Slack message.",
        properties: ["channel", "timestamp", "emoji"],
        required: ["channel", "timestamp", "emoji"]
      }
    ]
  },
  {
    serverId: "calendar",
    transport: "http",
    actions: [
      {
        name: "create_event",
        description: "Create a calendar event with title and time range.",
        properties: ["title", "start", "end", "attendees"],
        required: ["title", "start", "end"]
      },
      {
        name: "find_free_slot",
        description: "Find the next free meeting slot for attendees.",
        properties: ["attendees", "duration"],
        required: ["attendees"]
      },
      {
        name: "list_events",
        description: "List calendar events in a time window.",
        properties: ["start", "end"],
        required: ["start", "end"]
      }
    ]
  },
  {
    serverId: "docs",
    transport: "stdio",
    actions: [
      {
        name: "search_docs",
        description: "Search product documentation with a query.",
        properties: ["query"],
        required: ["query"]
      },
      {
        name: "find_api_reference",
        description: "Find API reference pages for a symbol or endpoint.",
        properties: ["symbol"],
        required: ["symbol"]
      },
      {
        name: "get_changelog",
        description: "Read the changelog entry for a version.",
        properties: ["version"],
        required: ["version"]
      }
    ]
  },
  {
    serverId: "db",
    transport: "stdio",
    actions: [
      {
        name: "query_sql",
        description: "Run a read-only SQL query against the database.",
        properties: ["sql"],
        required: ["sql"]
      },
      {
        name: "list_tables",
        description: "List database tables in the current schema.",
        properties: ["schema"],
        required: []
      },
      {
        name: "describe_table",
        description: "Describe columns for a database table.",
        properties: ["table"],
        required: ["table"]
      }
    ]
  },
  {
    serverId: "email",
    transport: "http",
    actions: [
      {
        name: "send_email",
        description: "Send an email message to recipients.",
        properties: ["to", "subject", "body"],
        required: ["to", "subject", "body"]
      },
      {
        name: "search_inbox",
        description: "Search the inbox with a keyword query.",
        properties: ["query"],
        required: ["query"]
      },
      {
        name: "read_email",
        description: "Read one email by message id.",
        properties: ["messageId"],
        required: ["messageId"]
      }
    ]
  },
  {
    serverId: "jira",
    transport: "http",
    actions: [
      {
        name: "search_tickets",
        description: "Search Jira tickets with JQL or keywords.",
        properties: ["query"],
        required: ["query"]
      },
      {
        name: "create_ticket",
        description: "Create a Jira ticket in a project.",
        properties: ["project", "summary", "description"],
        required: ["project", "summary"]
      },
      {
        name: "update_ticket",
        description: "Update fields on an existing Jira ticket.",
        properties: ["ticketId", "fields"],
        required: ["ticketId"]
      }
    ]
  },
  {
    serverId: "linear",
    transport: "http",
    actions: [
      {
        name: "list_issues",
        description: "List Linear issues for a team.",
        properties: ["teamId", "state"],
        required: ["teamId"]
      },
      {
        name: "create_issue",
        description: "Create a Linear issue.",
        properties: ["teamId", "title", "description"],
        required: ["teamId", "title"]
      },
      {
        name: "search_issues",
        description: "Search Linear issues by keyword.",
        properties: ["query"],
        required: ["query"]
      }
    ]
  }
];

const NOISE_VERBS = [
  "sync",
  "export",
  "import",
  "archive",
  "publish",
  "validate",
  "transform",
  "monitor",
  "audit",
  "rotate"
];

const NOISE_NOUNS = [
  "asset",
  "bundle",
  "cache",
  "config",
  "metric",
  "payload",
  "queue",
  "session",
  "token",
  "widget",
  "workspace",
  "artifact",
  "snapshot",
  "pipeline",
  "feature"
];

/**
 * Build a synthetic catalog of at least `minTools` tools for retrieval stress tests.
 * Core domain tools are emitted first; remaining slots are noise tools.
 */
export function buildSyntheticCatalog(minTools = 200): CatalogTool[] {
  const tools: CatalogTool[] = [];

  for (const template of TEMPLATES) {
    for (const action of template.actions) {
      tools.push(makeTool(template.serverId, template.transport, action.name, action.description, action));
    }
  }

  let noiseIndex = 0;
  while (tools.length < minTools) {
    const serverId = `noise${noiseIndex % 20}`;
    const verb = NOISE_VERBS[noiseIndex % NOISE_VERBS.length]!;
    const noun = NOISE_NOUNS[Math.floor(noiseIndex / NOISE_VERBS.length) % NOISE_NOUNS.length]!;
    const name = `${verb}_${noun}`;
    tools.push(
      makeTool(serverId, "stdio", name, `${verb} the ${noun} resource in ${serverId}.`, {
        properties: ["id", "options"],
        required: ["id"]
      })
    );
    noiseIndex += 1;
  }

  return tools;
}

function makeTool(
  serverId: string,
  transport: ServerConfig["transport"],
  name: string,
  description: string,
  schema: { properties: string[]; required?: string[] }
): CatalogTool {
  const properties: Record<string, unknown> = {};
  for (const key of schema.properties) {
    properties[key] = { type: "string", description: `${key} argument` };
  }

  return {
    id: `${serverId}.${name}`,
    serverId,
    name,
    description,
    inputSchema: {
      type: "object",
      properties,
      required: schema.required ?? []
    },
    sourceTransport: transport
  };
}

export function syntheticRetrievalTasks(): Array<{
  id: string;
  query: string;
  relevantToolIds: string[];
}> {
  return [
    {
      id: "read-readme",
      query: "Find and read the repository README file.",
      relevantToolIds: ["filesystem.read_file"]
    },
    {
      id: "list-src",
      query: "List the TypeScript files in the src directory.",
      relevantToolIds: ["filesystem.list_dir", "filesystem.search_files"]
    },
    {
      id: "github-issues",
      query: "Search GitHub issues for MCP context window bugs.",
      relevantToolIds: ["github.search_issues"]
    },
    {
      id: "browser-open",
      query: "Open the GitHub issues page in the browser.",
      relevantToolIds: ["browser.navigate"]
    },
    {
      id: "slack-send",
      query: "Send a Slack message about the benchmark results.",
      relevantToolIds: ["slack.send_message"]
    },
    {
      id: "calendar-create",
      query: "Create a calendar event for the project review meeting.",
      relevantToolIds: ["calendar.create_event"]
    },
    {
      id: "docs-search",
      query: "Search product documentation for progressive tool discovery.",
      relevantToolIds: ["docs.search_docs"]
    },
    {
      id: "docs-api",
      query: "Find API reference pages for the compileCatalog symbol.",
      relevantToolIds: ["docs.find_api_reference"]
    },
    {
      id: "sql-query",
      query: "Run a read-only SQL query to list active users.",
      relevantToolIds: ["db.query_sql"]
    },
    {
      id: "email-search",
      query: "Search the inbox for messages about the release checklist.",
      relevantToolIds: ["email.search_inbox"]
    },
    {
      id: "jira-search",
      query: "Search Jira tickets related to authentication failures.",
      relevantToolIds: ["jira.search_tickets"]
    },
    {
      id: "linear-create",
      query: "Create a Linear issue for the retrieval benchmark work.",
      relevantToolIds: ["linear.create_issue"]
    }
  ];
}
