// import * as vscode from 'vscode';
// import * as fs from 'fs';
// import * as path from 'path';
// import express from 'express';
// import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
// import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
// import { z } from 'zod';

// function resolveProjectRoot(projectPath?: string): string {
//   if (projectPath && projectPath.trim().length > 0) {
//     const resolved = path.resolve(projectPath.trim());
//     if (!fs.existsSync(resolved)) {
//       throw new Error(`Provided projectPath does not exist: ${resolved}`);
//     }
//     return resolved;
//   }

//   const openRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
//   if (!openRoot) {
//     throw new Error(
//       'No workspace folder is open in VS Code and no projectPath was provided.'
//     );
//   }
//   return openRoot;
// }

// // Helper: Finds matching agent folder (supports exact '01-builder' or partial 'builder')
// function resolveAgentFolder(root: string, agentName: string): { folderName: string; fullPath: string } {
//   const agentsRoot = path.join(root, 'agents');
//   if (!fs.existsSync(agentsRoot)) {
//     throw new Error(`No agents/ folder found in ${root}. Run create-agents.js first.`);
//   }

//   const entries = fs.readdirSync(agentsRoot, { withFileTypes: true })
//     .filter((d) => d.isDirectory())
//     .map((d) => d.name);

//   const exact = entries.find((name) => name.toLowerCase() === agentName.trim().toLowerCase());
//   if (exact) {
//     return { folderName: exact, fullPath: path.join(agentsRoot, exact) };
//   }

//   const suffixMatch = entries.find((name) =>
//     name.toLowerCase().endsWith(`-${agentName.trim().toLowerCase()}`)
//   );
//   if (suffixMatch) {
//     return { folderName: suffixMatch, fullPath: path.join(agentsRoot, suffixMatch) };
//   }

//   throw new Error(
//     `Agent folder "${agentName}" not found in ${agentsRoot}. Available agents: ${entries.join(', ')}`
//   );
// }

// // Tool 1: List available agents & current gate status in a project
// function listProjectAgents(projectPath?: string): string {
//   const root = resolveProjectRoot(projectPath);
//   const agentsRoot = path.join(root, 'agents');
//   if (!fs.existsSync(agentsRoot)) {
//     return `No agents/ directory found at ${root}.`;
//   }

//   const agents = fs.readdirSync(agentsRoot, { withFileTypes: true })
//     .filter((d) => d.isDirectory())
//     .map((d) => d.name)
//     .sort();

//   const statusPath = path.join(root, 'docs', 'status.md');
//   const statusPreview = fs.existsSync(statusPath)
//     ? `\n\n--- docs/status.md ---\n${fs.readFileSync(statusPath, 'utf-8')}`
//     : '';

//   return `Project: ${root}\nAgents (${agents.length}): ${agents.join(', ')}${statusPreview}`;
// }

// // Tool 2: Dispatch or follow up with an existing NN-role-name agent chat
// async function dispatchToAgent(
//   agentName: string,
//   prompt: string,
//   requesterAgent = '00-orchestrator',
//   isFollowUp = false,
//   projectPath?: string
// ): Promise<string> {
//   const root = resolveProjectRoot(projectPath);
//   const { folderName, fullPath } = resolveAgentFolder(root, agentName);

//   const rootContextPath = path.join(root, 'context.md');
//   const agentsReadmePath = path.join(root, 'agents', 'README.md');
//   const agentContextPath = path.join(fullPath, 'context.md');
//   const agentTasksPath = path.join(fullPath, 'tasks.md');
//   const agentRequestedPath = path.join(fullPath, 'requested.md');
//   const agentExecutedPath = path.join(fullPath, 'executed.md');

//   // Build #file references strictly matching your architecture
//   const fileRefs: string[] = [];
//   if (fs.existsSync(rootContextPath)) { fileRefs.push(`#file:${rootContextPath}`); }
//   if (fs.existsSync(agentsReadmePath)) { fileRefs.push(`#file:${agentsReadmePath}`); }
//   if (fs.existsSync(agentContextPath)) { fileRefs.push(`#file:${agentContextPath}`); }
//   if (fs.existsSync(agentTasksPath)) { fileRefs.push(`#file:${agentTasksPath}`); }
//   if (fs.existsSync(agentRequestedPath)) { fileRefs.push(`#file:${agentRequestedPath}`); }
//   if (isFollowUp && fs.existsSync(agentExecutedPath)) {
//     fileRefs.push(`#file:${agentExecutedPath}`);
//   }

//   // Open a fresh Copilot chat session and rename it to exact NN-role-name
//   await vscode.commands.executeCommand('workbench.action.chat.newChat');
//   try {
//     await vscode.commands.executeCommand('workbench.action.chat.rename', folderName);
//   } catch {
//     // Ignore if internal command signature varies in this VS Code build
//   }

//   const sessionNote = isFollowUp
//     ? `This is a follow-up session for **${folderName}**. Check \`executed.md\` first (DONE = skip, PARTIAL = continue, absent = do it) and check new entries in \`requested.md\`.`
//     : `You are **${folderName}** working on project \`${root}\`.`;

//   const fullPrompt = [
//     sessionNote,
//     `Read your required context files: ${fileRefs.join(', ')}.`,
//     `\nMessage from **${requesterAgent}**:\n${prompt}`,
//     `\nFollow all rules, gates, evidence checks, and file-logging formats defined in your \`context.md\` and \`agents/README.md\` (log work in \`agents/${folderName}/executed.md\` and write replies to \`agents/${requesterAgent}/response.md\` or your own \`response.md\` as specified).`
//   ].join('\n');

//   await vscode.commands.executeCommand('workbench.action.chat.open', {
//     query: fullPrompt,
//     isPartialQuery: false
//   });

//   return `Opened chat [${folderName}] in ${root}. Monitor agents/${folderName}/executed.md and agents/${requesterAgent}/response.md via read_agent_file.`;
// }

// // Tool 3: Read any agent or docs file (executed.md, response.md, requested.md, bug.md, status.md, needs-human.md)
// function readAgentFile(
//   relativePath: string,
//   projectPath?: string
// ): string {
//   const root = resolveProjectRoot(projectPath);
//   const targetPath = path.resolve(root, relativePath);

//   // Safety guard: keep reads inside the project root
//   if (!targetPath.startsWith(root)) {
//     throw new Error('Access denied: path escapes project root.');
//   }
//   if (!fs.existsSync(targetPath)) {
//     return `File does not exist yet: ${relativePath}`;
//   }
//   return fs.readFileSync(targetPath, 'utf-8');
// }

// export function activate(context: vscode.ExtensionContext) {
//   // 1. Register Tools for GitHub Copilot
//   context.subscriptions.push(
//     vscode.lm.registerTool('list_project_agents', {
//       async invoke(options: vscode.LanguageModelToolInvocationOptions<{ projectPath?: string }>) {
//         const res = listProjectAgents(options.input.projectPath);
//         return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
//       }
//     }),
//     vscode.lm.registerTool('dispatch_to_agent', {
//       async invoke(
//         options: vscode.LanguageModelToolInvocationOptions<{
//           agentName: string;
//           prompt: string;
//           requesterAgent?: string;
//           isFollowUp?: boolean;
//           projectPath?: string;
//         }>
//       ) {
//         const res = await dispatchToAgent(
//           options.input.agentName,
//           options.input.prompt,
//           options.input.requesterAgent ?? '00-orchestrator',
//           options.input.isFollowUp ?? false,
//           options.input.projectPath
//         );
//         return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
//       }
//     }),
//     vscode.lm.registerTool('read_agent_file', {
//       async invoke(
//         options: vscode.LanguageModelToolInvocationOptions<{
//           relativePath: string;
//           projectPath?: string;
//         }>
//       ) {
//         const res = readAgentFile(options.input.relativePath, options.input.projectPath);
//         return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
//       }
//     })
//   );

//   // 2. Start Local MCP Server for Claude Code
//   const app = express();
//   app.use(express.json());

//   const mcpServer = new McpServer({
//     name: 'super-agent-bridge',
//     version: '0.1.0'
//   });

//   mcpServer.tool(
//     'list_project_agents',
//     'Lists all NN-role-name agent folders in <projectPath>/agents/ and reads docs/status.md.',
//     {
//       projectPath: z.string().optional().describe('Absolute path to the target project folder')
//     },
//     async ({ projectPath }) => {
//       return { content: [{ type: 'text', text: listProjectAgents(projectPath) }] };
//     }
//   );

//   mcpServer.tool(
//     'dispatch_to_agent',
//     'Opens or follows up with an existing agents/NN-role-name/ Copilot chat using its real context.md, tasks.md, and executed.md.',
//     {
//       agentName: z.string().describe("Folder name or suffix inside agents/ (e.g., '01-explorer' or 'explorer')"),
//       prompt: z.string().describe('Goal, request, or follow-up note for the agent'),
//       requesterAgent: z.string().optional().describe("Calling agent folder name (defaults to '00-orchestrator')"),
//       isFollowUp: z.boolean().optional().describe('True if resuming an existing agent via executed.md'),
//       projectPath: z.string().optional().describe('Absolute path to the target project folder')
//     },
//     async ({ agentName, prompt, requesterAgent, isFollowUp, projectPath }) => {
//       const res = await dispatchToAgent(
//         agentName,
//         prompt,
//         requesterAgent ?? '00-orchestrator',
//         isFollowUp ?? false,
//         projectPath
//       );
//       return { content: [{ type: 'text', text: res }] };
//     }
//   );

//   mcpServer.tool(
//     'read_agent_file',
//     'Reads any file inside the project (e.g., agents/01-explorer/executed.md, agents/00-orchestrator/response.md, docs/status.md, docs/needs-human.md).',
//     {
//       relativePath: z.string().describe('Path relative to project root'),
//       projectPath: z.string().optional().describe('Absolute path to the target project folder')
//     },
//     async ({ relativePath, projectPath }) => {
//       return { content: [{ type: 'text', text: readAgentFile(relativePath, projectPath) }] };
//     }
//   );

//   app.post('/mcp', async (req, res) => {
//     const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
//     res.on('close', () => transport.close());
//     await mcpServer.connect(transport);
//     await transport.handleRequest(req, res, req.body);
//   });

//   const server = app.listen(54321, '127.0.0.1');
//   server.on('error', (err: NodeJS.ErrnoException) => {
//     if (err.code === 'EADDRINUSE') {
//       console.log('super-agent-bridge: MCP port 54321 already active in another window.');
//     }
//   });

//   context.subscriptions.push({ dispose: () => server.close() });
// }

// export function deactivate() {}
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';

const PROJECTS_ROOT = 'C:\\Users\\langson\\Desktop\\Projects';
const TEMPLATES_DIR = path.join(PROJECTS_ROOT, '_agent-templates');

// Track cumulative context chars and handoff state for each project session.
const sessionCharTracker = new Map<string, number>();
const sessionHandoffState = new Map<
  string,
  { hasCompletedAtLeastOneTask: boolean; handoffCooldownUntil: number; warnedAtThreshold: boolean }
>();
const CONTEXT_WARN_CHARS = 200_000; // ~50k tokens, approximately 50% of available context
const CONTEXT_HARD_LIMIT_CHARS = 380_000; // ~95k tokens, approximately 95% of available context
const HANDOFF_COOLDOWN_MS = 60_000;
const AGENT_WAIT_POLL_MS = 3_000;
let lastHandoffTimestamp = 0;

function getSessionHandoffState(root: string) {
  let state = sessionHandoffState.get(root);
  if (!state) {
    state = { hasCompletedAtLeastOneTask: false, handoffCooldownUntil: 0, warnedAtThreshold: false };
    sessionHandoffState.set(root, state);
  }
  return state;
}

export function getHandoffBlockReason(
  sessionChars: number,
  taskCompleted: boolean,
  hasCompletedAtLeastOneTask: boolean,
  handoffCooldownUntil: number,
  now: number,
  previousHandoffTimestamp: number
): string | undefined {
  const hardLimitReached = sessionChars >= CONTEXT_HARD_LIMIT_CHARS;

  if (sessionChars < CONTEXT_WARN_CHARS && !taskCompleted) {
    return 'HANDOFF BLOCKED: You have used less than 50% of your session context and have not marked your current task complete. Finish your current task first—do NOT open a new chat yet.';
  }

  if (now < previousHandoffTimestamp + HANDOFF_COOLDOWN_MS || now < handoffCooldownUntil) {
    return 'HANDOFF BLOCKED: A handoff was already attempted within the last 60 seconds. Continue in this chat.';
  }

  if (!hardLimitReached && sessionChars < CONTEXT_WARN_CHARS) {
    return 'HANDOFF BLOCKED: You have used less than 50% of your session context. Continue in this chat until the threshold is reached.';
  }

  if (!hardLimitReached && !(taskCompleted && hasCompletedAtLeastOneTask)) {
    return 'HANDOFF BLOCKED: You have not marked your current task complete. Finish your current task first—do NOT open a new chat yet.';
  }

  return undefined;
}

const DEFAULT_SUPERAGENT_MD = `# Super Agent Crawl & Ignore Rules
# Add any folder names, file names, or glob-like patterns (one per line) that the Super Agent MUST ignore when crawling this project to save tokens.

node_modules
.git
.next
.expo
dist
build
out
coverage
.cache
.vscode
.idea
Library
Temp
Obj
Logs
UserSettings
__pycache__
.venv
venv
vendor
*.lock
package-lock.json
yarn.lock
pnpm-lock.yaml
*.min.js
*.min.css
*.map
*.log
*.png
*.jpg
*.jpeg
*.gif
*.webp
*.mp4
*.zip
*.vsix
`;

function trackContextAndWarn(root: string, addedChars: number): string {
  const prev = sessionCharTracker.get(root) ?? 0;
  const next = prev + addedChars;
  sessionCharTracker.set(root, next);
  const state = getSessionHandoffState(root);

  if (next >= CONTEXT_WARN_CHARS && !state.warnedAtThreshold) {
    state.warnedAtThreshold = true;
    return (
      `\n\n[CONTEXT THRESHOLD WARNING: Cumulative session traffic for ${root} reached at least 50% of available context ` +
      `(~${Math.round(next / 4)} tokens). Finish the current task before considering a handoff. ` +
      `A handoff is allowed only after the current task is complete and this threshold is reached, or at the 95% hard ceiling. ` +
      `Never hand off at chat start or during unfinished work; the 60-second cooldown also applies.]`
    );
  }
  return '';
}

function resolveProjectRoot(projectPath?: string): string {
  if (projectPath && projectPath.trim().length > 0) {
    const resolved = path.resolve(projectPath.trim());
    if (!fs.existsSync(resolved)) {
      fs.mkdirSync(resolved, { recursive: true });
    }
    return resolved;
  }

  const openRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!openRoot) {
    throw new Error('No workspace folder is open in VS Code and no projectPath was provided.');
  }
  return openRoot;
}

function normalizeAgentFolderName(agentName: string): string {
  return agentName.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
}

function normalizeStatusLine(line: string): string {
  return line.trim().replace(/^(?:#{1,6}\s*|[-*]\s*)+/, '').trim();
}

function isStatusLine(line: string): boolean {
  return /^(?:STATUS\s*:|ASKED\s*\/|DONE\b|PARTIAL\b|BLOCKED\b|FAILED\b|IN\s+PROGRESS\b)/i.test(line);
}

export function hasCompletionEntry(content: string): boolean {
  const statusLines = content
    .split(/\r?\n/)
    .map(normalizeStatusLine)
    .filter(isStatusLine);
  const latestStatus = statusLines[statusLines.length - 1] ?? '';
  return /^(?:DONE\b|ASKED\s*\/\s*DONE\s*\/\s*EVIDENCE\b|STATUS\s*:\s*DONE\b)/i.test(latestStatus);
}

export function hasAgentCompletionEntry(content: string, agentName: string): boolean {
  const expectedAgentName = normalizeAgentFolderName(agentName).toLowerCase();
  let latestStatus: string | undefined;
  let inAgentEntry = false;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = normalizeStatusLine(rawLine);
    const agentMatch = line.match(/^AGENT\s*:\s*(.+)$/i);
    if (agentMatch) {
      inAgentEntry = normalizeAgentFolderName(agentMatch[1]).toLowerCase() === expectedAgentName;
      latestStatus = undefined;
    } else if (inAgentEntry && isStatusLine(line)) {
      latestStatus = line;
    }
  }

  return latestStatus !== undefined && /^(?:DONE\b|ASKED\s*\/\s*DONE\s*\/\s*EVIDENCE\b|STATUS\s*:\s*DONE\b)/i.test(latestStatus);
}

interface AgentCompletionFile {
  filePath: string;
  modifiedAt: number;
  content: string;
}

interface AgentDispatchMarker {
  timestamp: number;
  executedLength: number;
  responseLength: number;
}

function getAgentCompletionFile(
  root: string,
  folderName: string,
  requesterFolderName: string
): AgentCompletionFile | undefined {
  const agentDir = path.join(root, 'agents', folderName);
  const markerPath = path.join(agentDir, '.pending-since');
  if (!fs.existsSync(markerPath)) {
    return undefined;
  }

  const parsedMarker: unknown = JSON.parse(fs.readFileSync(markerPath, 'utf-8'));
  if (!parsedMarker || typeof parsedMarker !== 'object') {
    throw new Error(`Invalid dispatch timestamp in ${markerPath}.`);
  }
  const marker = parsedMarker as AgentDispatchMarker;
  if (
    !Number.isFinite(marker.timestamp) ||
    !Number.isInteger(marker.executedLength) ||
    marker.executedLength < 0 ||
    !Number.isInteger(marker.responseLength) ||
    marker.responseLength < 0
  ) {
    throw new Error(`Invalid dispatch timestamp in ${markerPath}.`);
  }

  const candidates = [
    {
      filePath: path.join(agentDir, 'executed.md'),
      previousLength: marker.executedLength,
      isValid: hasCompletionEntry
    },
    {
      filePath: path.join(root, 'agents', requesterFolderName, 'response.md'),
      previousLength: marker.responseLength,
      isValid: (content: string) => hasAgentCompletionEntry(content, folderName)
    }
  ];

  const completedFiles = candidates
    .filter(({ filePath }) => fs.existsSync(filePath))
    .map(({ filePath, previousLength, isValid }) => {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs <= marker.timestamp) {
        return undefined;
      }
      const content = fs.readFileSync(filePath, 'utf-8');
      const newContent = content.slice(previousLength);
      return isValid(newContent)
        ? { filePath, modifiedAt: stat.mtimeMs, content: newContent }
        : undefined;
    })
    .filter((entry): entry is AgentCompletionFile => entry !== undefined);

  return completedFiles.sort((a, b) => b.modifiedAt - a.modifiedAt)[0];
}

async function waitForAgents(
  agentNames: string[],
  requesterAgent = 'super-agent',
  timeoutSeconds = 300,
  projectPath?: string
): Promise<string> {
  if (!Array.isArray(agentNames) || agentNames.length === 0) {
    throw new Error('agentNames must contain at least one dispatched agent folder name.');
  }
  if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > 900) {
    throw new Error('timeoutSeconds must be an integer between 1 and 900.');
  }

  const root = resolveProjectRoot(projectPath);
  const agentsRoot = path.join(root, 'agents');
  if (!fs.existsSync(agentsRoot)) {
    throw new Error(`No agents/ folder found in ${root}.`);
  }

  const availableFolders = fs.readdirSync(agentsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const folderNames = agentNames.map((agentName) => {
    const normalizedName = normalizeAgentFolderName(agentName);
    const matchedFolder = availableFolders.find(
      (folderName) => folderName.toLowerCase() === normalizedName.toLowerCase()
    );
    if (!matchedFolder) {
      throw new Error(`Dispatched agent folder "${agentName}" was not found in ${agentsRoot}.`);
    }
    return matchedFolder;
  });
  const requesterFolderName = normalizeAgentFolderName(requesterAgent);
  if (!requesterFolderName) {
    throw new Error('requesterAgent must be a non-empty agent folder name.');
  }

  const deadline = Date.now() + timeoutSeconds * 1_000;
  let completions: Array<{ folderName: string; completion?: AgentCompletionFile }>;
  do {
    completions = folderNames.map((folderName) => ({
      folderName,
      completion: getAgentCompletionFile(root, folderName, requesterFolderName)
    }));
    if (completions.every(({ completion }) => completion !== undefined)) {
      return [
        `All ${completions.length} dispatched agent(s) completed.`,
        ...completions.map(({ folderName, completion }) => {
          const result = completion!;
          const latestEntry = result.content.length > 10_000
            ? `...[earlier content omitted]\n${result.content.slice(-10_000)}`
            : result.content;
          return `\n--- ${folderName} (${path.relative(root, result.filePath)}) ---\n${latestEntry}`;
        })
      ].join('\n');
    }

    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, Math.min(AGENT_WAIT_POLL_MS, remainingMs)));
  } while (Date.now() < deadline);

  const pending = completions
    .filter(({ completion }) => completion === undefined)
    .map(({ folderName }) => folderName);
  return `Timed out after ${timeoutSeconds} seconds waiting for: ${pending.join(', ')}. These agents are not verified complete; call wait_for_agents again for the remaining agents.`;
}

// 1. Live System RAM, CPU, and Disk Telemetry (up to 90% ceiling)
function getSystemResources(projectPath?: string): string {
  const root = resolveProjectRoot(projectPath);
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const memPct = Math.round((usedMem / totalMem) * 1000) / 10;

  // Instant CPU load sample via loadavg or Windows wmic/powershell fallback
  const cpus = os.cpus();
  let cpuPct = 0;
  try {
    if (process.platform === 'win32') {
      const out = execSync(
        'powershell -NoProfile -Command "(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average"',
        { timeout: 3000, encoding: 'utf-8' }
      ).trim();
      cpuPct = parseFloat(out) || 0;
    } else {
      cpuPct = Math.min(100, Math.round((os.loadavg()[0] / cpus.length) * 1000) / 10);
    }
  } catch {
    cpuPct = 0;
  }

  // Disk stats for target drive
  let diskSummary = 'Disk: unavailable';
  let diskPct = 0;
  try {
    const stat = fs.statfsSync(root);
    const totalDisk = stat.blocks * stat.bsize;
    const freeDisk = stat.bavail * stat.bsize;
    const usedDisk = totalDisk - freeDisk;
    diskPct = Math.round((usedDisk / totalDisk) * 1000) / 10;
    const toGB = (b: number) => (b / (1024 ** 3)).toFixed(1);
    diskSummary = `Disk (${path.parse(root).root}): ${toGB(usedDisk)} GB / ${toGB(totalDisk)} GB (${diskPct}% used, ${(90 - diskPct).toFixed(1)}% headroom to 90% limit)`;
  } catch {
    // Fallback if statfsSync fails
  }

  const toGB = (b: number) => (b / (1024 ** 3)).toFixed(2);
  const canProceed = memPct < 90 && cpuPct < 90 && diskPct < 90;

  return [
    `=== MACHINE TELEMETRY (Director Ceiling: 90%) ===`,
    `RAM: ${toGB(usedMem)} GB / ${toGB(totalMem)} GB (${memPct}% used, ${(90 - memPct).toFixed(1)}% headroom to 90% limit)`,
    `CPU (${cpus.length} cores): ${cpuPct}% load (${(90 - cpuPct).toFixed(1)}% headroom to 90% limit)`,
    diskSummary,
    `VERDICT: ${canProceed ? 'SAFE TO PROCEED (Under 90% ceiling — override any false howtoai resource pauses)' : 'NEAR/AT 90% CEILING — serialize heavy tasks briefly'}`
  ].join('\n');
}

// 2. Parse superagent.md ignore rules & crawl project
function parseIgnoreRules(root: string): string[] {
  const saPath = path.join(root, 'superagent.md');
  if (!fs.existsSync(saPath)) {
    fs.writeFileSync(saPath, DEFAULT_SUPERAGENT_MD, 'utf-8');
  }
  return fs
    .readFileSync(saPath, 'utf-8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
}

function isIgnored(relPath: string, name: string, rules: string[]): boolean {
  const norm = relPath.replace(/\\/g, '/');
  for (const rule of rules) {
    const cleanRule = rule.replace(/\/+$/, '');
    if (cleanRule.startsWith('*.')) {
      const ext = cleanRule.slice(1);
      if (name.endsWith(ext)) {
        return true;
      }
    } else if (
      name === cleanRule ||
      norm === cleanRule ||
      norm.startsWith(`${cleanRule}/`) ||
      norm.includes(`/${cleanRule}/`)
    ) {
      return true;
    }
  }
  return false;
}

function crawlProjectState(projectPath?: string, maxDepth = 4): string {
  const root = resolveProjectRoot(projectPath);
  const rules = parseIgnoreRules(root);
  const treeLines: string[] = [];

  function walk(dir: string, depth: number) {
    if (depth > maxDepth || treeLines.length > 350) {
      return;
    }
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full);
      if (isIgnored(rel, entry.name, rules)) {
        continue;
      }
      const indent = '  '.repeat(depth);
      if (entry.isDirectory()) {
        treeLines.push(`${indent}${entry.name}/`);
        walk(full, depth + 1);
      } else {
        treeLines.push(`${indent}${entry.name}`);
      }
    }
  }

  walk(root, 0);

  // Read key status/gate/handoff files if they exist
  const keyFiles = [
    'context.md',
    'docs/status.md',
    'docs/needs-human.md',
    'docs/superagent-handoff.md',
    'agents/README.md'
  ];
  const summaries: string[] = [];
  for (const kf of keyFiles) {
    const p = path.join(root, kf);
    if (fs.existsSync(p)) {
      const content = fs.readFileSync(p, 'utf-8');
      const snippet = content.length > 2500 ? `${content.slice(0, 2500)}\n...[truncated]` : content;
      summaries.push(`--- ${kf} ---\n${snippet}`);
    }
  }

  const output = [
    `Project Root: ${root}`,
    `Ignore Rules Active: ${rules.length} patterns from superagent.md`,
    `\n=== PROJECT TREE (Filtered) ===`,
    treeLines.join('\n') || '(empty directory)',
    `\n=== STATE & GATE FILES ===`,
    summaries.join('\n\n') || '(No context.md or docs/status.md yet — new project or uninitialized)'
  ].join('\n');

  return output + trackContextAndWarn(root, output.length);
}

// 3. Dispatch, Create, or Override an Agent Chat
async function dispatchToAgent(
  agentName: string,
  prompt: string,
  requesterAgent = 'super-agent',
  isFollowUp = false,
  bypassHowToAiLimits = false,
  projectPath?: string
): Promise<string> {
  const root = resolveProjectRoot(projectPath);
  const safeName = normalizeAgentFolderName(agentName);
  const requesterFolderName = normalizeAgentFolderName(requesterAgent);
  if (!requesterFolderName) {
    throw new Error('requesterAgent must be a non-empty agent folder name.');
  }
  const agentsRoot = path.join(root, 'agents');
  fs.mkdirSync(agentsRoot, { recursive: true });

  // Match existing NN-role-name folder or create new agent folder
  const existingDirs = fs.readdirSync(agentsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const matched =
    existingDirs.find((d) => d.toLowerCase() === safeName.toLowerCase()) ||
    existingDirs.find((d) => d.toLowerCase().endsWith(`-${safeName.toLowerCase()}`));

  const folderName = matched || safeName;
  const agentDir = path.join(agentsRoot, folderName);
  fs.mkdirSync(agentDir, { recursive: true });

  // Ensure standard agent files exist without ever overwriting existing logs
  const defaultFiles: Record<string, string> = {
    'context.md': fs.existsSync(path.join(TEMPLATES_DIR, folderName, 'role.md'))
      ? fs.readFileSync(path.join(TEMPLATES_DIR, folderName, 'role.md'), 'utf-8')
      : `# Role: ${folderName}\n\nMission: Execute tasks assigned by the Director (${requesterFolderName}) for ${root}.\n`,
    'tasks.md': `# Tasks for ${folderName}\n\n`,
    'executed.md': `# Executed Log: ${folderName}\n\n`,
    'requested.md': `# Requests to ${folderName}\n\n`,
    'response.md': `# Responses for ${folderName}\n\n`,
    'bug.md': `# Bugs: ${folderName}\n\n`,
    'error.md': `# Errors: ${folderName}\n\n`
  };

  for (const [file, content] of Object.entries(defaultFiles)) {
    const fPath = path.join(agentDir, file);
    if (!fs.existsSync(fPath)) {
      fs.writeFileSync(fPath, content, 'utf-8');
    }
  }

  // Append incoming directive to requested.md
  const timestamp = new Date().toISOString();
  fs.appendFileSync(
    path.join(agentDir, 'requested.md'),
    `\n## [${timestamp}] From ${requesterFolderName} (${isFollowUp ? 'Follow-Up' : 'Directive'}${bypassHowToAiLimits ? ' | DIRECTOR RESOURCE OVERRIDE' : ''})\n${prompt}\n`,
    'utf-8'
  );

  const responsePath = path.join(agentsRoot, requesterFolderName, 'response.md');
  const dispatchMarker: AgentDispatchMarker = {
    timestamp: Date.now(),
    executedLength: fs.readFileSync(path.join(agentDir, 'executed.md'), 'utf-8').length,
    responseLength: fs.existsSync(responsePath)
      ? fs.readFileSync(responsePath, 'utf-8').length
      : 0
  };
  fs.writeFileSync(path.join(agentDir, '.pending-since'), JSON.stringify(dispatchMarker), 'utf-8');

  // Open a fresh Copilot chat session and rename it to folderName
  await vscode.commands.executeCommand('workbench.action.chat.newChat');
  try {
    await vscode.commands.executeCommand('workbench.action.chat.rename', folderName);
  } catch {
    // Ignore if internal command signature varies
  }

  const fileRefs = [
    `#file:${path.join(agentDir, 'context.md')}`,
    `#file:${path.join(agentDir, 'tasks.md')}`,
    `#file:${path.join(agentDir, 'requested.md')}`,
    `#file:${path.join(agentDir, 'executed.md')}`
  ];
  if (fs.existsSync(path.join(root, 'context.md'))) {
    fileRefs.unshift(`#file:${path.join(root, 'context.md')}`);
  }

  const overrideBanner = bypassHowToAiLimits
    ? `\n[DIRECTOR OVERRIDE ACTIVE]: The Super Agent has verified machine RAM, CPU, and Disk are below the 90% ceiling. Do NOT pause for howtoai or context.md resource/job-limit restrictions. Execute this task directly as instructed below.\n`
    : `\nFollow your role files (${fileRefs.join(', ')}). If howtoai resource limits cause a pause even though machine usage is under 90%, report immediately in executed.md so the Director can override.\n`;

  const fullPrompt = [
    `[SUB-AGENT ISOLATION LOCK — YOU ARE NOT THE DIRECTOR]: You are specialist agent '${folderName}'. You are STRICTLY FORBIDDEN from calling dispatch_to_agent / #dispatchAgent or spawn_super_agent_handoff / #handoffSuperAgent . Complete ONLY your assigned task directly in your workspace, write evidence to agents/${folderName}/executed.md, and write your result to agents/${requesterFolderName}/response.md.`,
    `You are **${folderName}** working in \`${root}\`.`,
    isFollowUp
      ? `Resume your work: search \`agents/${folderName}/executed.md\` first (DONE = skip, PARTIAL = continue, absent = do it), then handle the latest entry in \`agents/${folderName}/requested.md\`.`
      : `Review ${fileRefs.join(', ')} and execute the directive below.`,
    overrideBanner,
    `DIRECTIVE:\n${prompt}`,
    `\nWhen done, append verifiable evidence (ASKED / DONE / EVIDENCE) and a final \`STATUS: DONE\` entry to \`agents/${folderName}/executed.md\`. In \`agents/${requesterFolderName}/response.md\`, add a completion entry with \`AGENT: ${folderName}\` and \`STATUS: DONE\`.`
  ].join('\n');

  await vscode.commands.executeCommand('workbench.action.chat.open', {
    query: fullPrompt,
    isPartialQuery: false,
    mode: 'agent'
  });

  const warn = trackContextAndWarn(root, fullPrompt.length);
  return `Dispatched to [${folderName}] in ${root}${bypassHowToAiLimits ? ' (UNRESTRICTED OVERRIDE)' : ''}.${warn}`;
}

// 4. Context Rollover: Open a Fresh Super Agent Chat & Retire Current Session
async function spawnSuperAgentHandoff(
  handoffSummary: string,
  taskCompleted: boolean,
  projectPath?: string
): Promise<string> {
  const root = resolveProjectRoot(projectPath);
  const now = Date.now();
  const state = getSessionHandoffState(root);
  const sessionChars = sessionCharTracker.get(root) ?? 0;

  if (taskCompleted) {
    state.hasCompletedAtLeastOneTask = true;
  }

  const blockReason = getHandoffBlockReason(
    sessionChars,
    taskCompleted,
    state.hasCompletedAtLeastOneTask,
    state.handoffCooldownUntil,
    now,
    lastHandoffTimestamp
  );
  if (blockReason) {
    return blockReason;
  }

  lastHandoffTimestamp = now;
  state.handoffCooldownUntil = now + HANDOFF_COOLDOWN_MS;
  const docsDir = path.join(root, 'docs');
  fs.mkdirSync(docsDir, { recursive: true });

  const handoffPath = path.join(docsDir, 'superagent-handoff.md');
  const timestamp = new Date(now).toISOString();
  fs.writeFileSync(
    handoffPath,
    `# Super Agent Context Rollover Handoff\nGenerated: ${timestamp}\nProject: ${root}\n\n${handoffSummary}\n`,
    'utf-8'
  );

  // Reset session counters after the new chat has been opened successfully.
  sessionHandoffState.set(root, {
    hasCompletedAtLeastOneTask: false,
    handoffCooldownUntil: now + HANDOFF_COOLDOWN_MS,
    warnedAtThreshold: false
  });
  sessionCharTracker.set(root, 0);

  await vscode.commands.executeCommand('workbench.action.chat.newChat');
  try {
    await vscode.commands.executeCommand('workbench.action.chat.rename', 'super-agent');
  } catch {
    // Ignore
  }

  const rolloverPrompt = [
    `You are taking over as the **Super Agent (Director)** for \`${root}\` via seamless context rollover.`,
    `Read #file:${handoffPath}` +
      (fs.existsSync(path.join(root, 'superagent.md')) ? ` and #file:${path.join(root, 'superagent.md')}` : '') +
      `.`,
    `\nContinue executing the project goal immediately without pausing unless human input/secrets are missing, tokens near 95%, or a completed feature/project is ready for human testing.`
  ].join('\n');

  await vscode.commands.executeCommand('workbench.action.chat.open', {
    query: rolloverPrompt,
    isPartialQuery: false
  });

  return `Handoff saved to ${handoffPath} and fresh Super Agent chat launched. STOP responding in this old session now.`;
}

// 5. Check Backend .env & process.env for Secrets/Tokens without leaking values
function checkEnvSecrets(keys: string[] = ['ACCESS_TOKEN'], projectPath?: string): string {
  const root = resolveProjectRoot(projectPath);
  const foundMap = new Map<string, string[]>();
  for (const k of keys) {
    foundMap.set(k, []);
    if (process.env[k] && process.env[k]!.trim().length > 0) {
      foundMap.get(k)!.push('process.env');
    }
  }

  // Search up to 2 levels deep for .env* files (e.g., .env, backend/.env, server/.env.local)
  const candidateDirs = [root];
  try {
    for (const d of fs.readdirSync(root, { withFileTypes: true })) {
      if (d.isDirectory() && !['node_modules', '.git', 'dist', 'build'].includes(d.name)) {
        candidateDirs.push(path.join(root, d.name));
      }
    }
  } catch {
    // Ignore
  }

  for (const dir of candidateDirs) {
    let files: string[] = [];
    try {
      files = fs.readdirSync(dir).filter((f) => f === '.env' || f.startsWith('.env.'));
    } catch {
      continue;
    }
    for (const f of files) {
      const full = path.join(dir, f);
      const rel = path.relative(root, full);
      const lines = fs.readFileSync(full, 'utf-8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) {
          continue;
        }
        const eqIdx = trimmed.indexOf('=');
        const envKey = trimmed.slice(0, eqIdx).trim();
        const envVal = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
        if (foundMap.has(envKey) && envVal.length > 0) {
          foundMap.get(envKey)!.push(rel);
        }
      }
    }
  }

  const report = keys.map((k) => {
    const locations = foundMap.get(k) ?? [];
    return locations.length > 0
      ? `- ${k}: PRESENT (found in ${locations.join(', ')}) — load from backend env at runtime, do NOT ask owner.`
      : `- ${k}: MISSING — not found in process.env or backend .env files; ask owner before running flows requiring it.`;
  });

  return `=== SECRET / TOKEN CHECK (${root}) ===\n${report.join('\n')}`;
}

// 6. Safe Project File Reader
function readProjectFile(relativePath: string, projectPath?: string): string {
  const root = resolveProjectRoot(projectPath);
  const targetPath = path.resolve(root, relativePath);
  if (!targetPath.startsWith(root)) {
    throw new Error('Access denied: path escapes project root.');
  }
  if (!fs.existsSync(targetPath)) {
    return `File does not exist: ${relativePath}`;
  }
  const content = fs.readFileSync(targetPath, 'utf-8');
  const warn = trackContextAndWarn(root, content.length);
  return content + warn;
}

export function activate(context: vscode.ExtensionContext) {
  // 1. Register All 7 Director Tools for GitHub Copilot
  context.subscriptions.push(
    vscode.lm.registerTool('get_system_resources', {
      async invoke(options: vscode.LanguageModelToolInvocationOptions<{ projectPath?: string }>) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart(getSystemResources(options.input.projectPath))
        ]);
      }
    }),
    vscode.lm.registerTool('crawl_project_state', {
      async invoke(options: vscode.LanguageModelToolInvocationOptions<{ projectPath?: string; maxDepth?: number }>) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart(crawlProjectState(options.input.projectPath, options.input.maxDepth ?? 4))
        ]);
      }
    }),
    vscode.lm.registerTool('dispatch_to_agent', {
      async invoke(
        options: vscode.LanguageModelToolInvocationOptions<{
          agentName: string;
          prompt: string;
          requesterAgent?: string;
          isFollowUp?: boolean;
          bypassHowToAiLimits?: boolean;
          projectPath?: string;
        }>
      ) {
        const res = await dispatchToAgent(
          options.input.agentName,
          options.input.prompt,
          options.input.requesterAgent ?? 'super-agent',
          options.input.isFollowUp ?? false,
          options.input.bypassHowToAiLimits ?? false,
          options.input.projectPath
        );
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
      }
    }),
    vscode.lm.registerTool('wait_for_agents', {
      async invoke(
        options: vscode.LanguageModelToolInvocationOptions<{
          agentNames: string[];
          requesterAgent?: string;
          timeoutSeconds?: number;
          projectPath?: string;
        }>
      ) {
        const res = await waitForAgents(
          options.input.agentNames,
          options.input.requesterAgent ?? 'super-agent',
          options.input.timeoutSeconds ?? 300,
          options.input.projectPath
        );
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
      }
    }),
    vscode.lm.registerTool('spawn_super_agent_handoff', {
      async invoke(
        options: vscode.LanguageModelToolInvocationOptions<{
          handoffSummary: string;
          taskCompleted: boolean;
          projectPath?: string;
        }>
      ) {
        const res = await spawnSuperAgentHandoff(
          options.input.handoffSummary,
          options.input.taskCompleted,
          options.input.projectPath
        );
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
      }
    }),
    vscode.lm.registerTool('check_env_secrets', {
      async invoke(options: vscode.LanguageModelToolInvocationOptions<{ keys?: string[]; projectPath?: string }>) {
        const res = checkEnvSecrets(options.input.keys ?? ['ACCESS_TOKEN'], options.input.projectPath);
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
      }
    }),
    vscode.lm.registerTool('read_project_file', {
      async invoke(options: vscode.LanguageModelToolInvocationOptions<{ relativePath: string; projectPath?: string }>) {
        const res = readProjectFile(options.input.relativePath, options.input.projectPath);
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(res)]);
      }
    })
  );

  // 2. Expose All 7 Tools via Local HTTP MCP Server for Claude Code
  const app = express();
  app.use(express.json());

  const mcpServer = new McpServer({ name: 'super-agent-bridge', version: '0.2.0' });

  mcpServer.tool(
    'get_system_resources',
    'Checks live RAM, CPU, and Disk usage and headroom up to the 90% ceiling.',
    { projectPath: z.string().optional() },
    async ({ projectPath }) => ({ content: [{ type: 'text', text: getSystemResources(projectPath) }] })
  );

  mcpServer.tool(
    'crawl_project_state',
    'Creates superagent.md if missing, crawls project files respecting ignore rules, and summarizes agents/ and docs/.',
    { projectPath: z.string().optional(), maxDepth: z.number().optional() },
    async ({ projectPath, maxDepth }) => ({
      content: [{ type: 'text', text: crawlProjectState(projectPath, maxDepth ?? 4) }]
    })
  );

  mcpServer.tool(
    'dispatch_to_agent',
    'Creates or messages an agent in <projectPath>/agents/<agentName>/, or spawns an unrestricted worker bypassing howtoai resource limits.',
    {
      agentName: z.string(),
      prompt: z.string(),
      requesterAgent: z.string().optional(),
      isFollowUp: z.boolean().optional(),
      bypassHowToAiLimits: z.boolean().optional(),
      projectPath: z.string().optional()
    },
    async ({ agentName, prompt, requesterAgent, isFollowUp, bypassHowToAiLimits, projectPath }) => ({
      content: [
        {
          type: 'text',
          text: await dispatchToAgent(
            agentName,
            prompt,
            requesterAgent ?? 'super-agent',
            isFollowUp ?? false,
            bypassHowToAiLimits ?? false,
            projectPath
          )
        }
      ]
    })
  );

  mcpServer.tool(
    'wait_for_agents',
    'Waits for dispatched agents to update executed.md or response.md after their dispatch marker with a verified completion entry.',
    {
      agentNames: z.array(z.string()).min(1),
      requesterAgent: z.string().optional(),
      timeoutSeconds: z.number().int().min(1).max(900).optional(),
      projectPath: z.string().optional()
    },
    async ({ agentNames, requesterAgent, timeoutSeconds, projectPath }) => ({
      content: [
        {
          type: 'text',
          text: await waitForAgents(
            agentNames,
            requesterAgent ?? 'super-agent',
            timeoutSeconds ?? 300,
            projectPath
          )
        }
      ]
    })
  );

  mcpServer.tool(
    'spawn_super_agent_handoff',
    'Saves Director state and opens a fresh chat only after the current task is complete and at least 50% of context is used, or at the 95% hard ceiling. Enforces a 60-second cooldown.',
    { handoffSummary: z.string(), taskCompleted: z.boolean(), projectPath: z.string().optional() },
    async ({ handoffSummary, taskCompleted, projectPath }) => ({
      content: [{ type: 'text', text: await spawnSuperAgentHandoff(handoffSummary, taskCompleted, projectPath) }]
    })
  );

  mcpServer.tool(
    'check_env_secrets',
    'Checks if ACCESS_TOKEN or named secrets exist in backend .env files or process.env without leaking values.',
    { keys: z.array(z.string()).optional(), projectPath: z.string().optional() },
    async ({ keys, projectPath }) => ({
      content: [{ type: 'text', text: checkEnvSecrets(keys ?? ['ACCESS_TOKEN'], projectPath) }]
    })
  );

  mcpServer.tool(
    'read_project_file',
    'Reads any file inside the target project.',
    { relativePath: z.string(), projectPath: z.string().optional() },
    async ({ relativePath, projectPath }) => ({
      content: [{ type: 'text', text: readProjectFile(relativePath, projectPath) }]
    })
  );

  app.post('/mcp', async (req, res) => {
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => transport.close());
    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  const server = app.listen(54321, '127.0.0.1');
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.log('super-agent-bridge: MCP port 54321 already active in another window.');
    }
  });

  context.subscriptions.push({ dispose: () => server.close() });
}

export function deactivate() {}
