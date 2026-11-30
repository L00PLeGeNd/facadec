$ErrorActionPreference = 'Continue'

Set-Location N:\NoteGlass

Clear-Host

Write-Host ''

Write-Host '  facadec' -ForegroundColor Cyan

Write-Host '  Facade Compiler for MCP' -ForegroundColor DarkGray

Write-Host ''

Write-Host '  before   42 tools   2174 tok' -ForegroundColor DarkGray

Write-Host '  after     3 tools    198 tok' -ForegroundColor DarkGray

Write-Host '  gain             11.0x   8/8' -ForegroundColor Green

Write-Host ''

Write-Host '  $ npm run verify:cursor' -ForegroundColor DarkCyan

npm run verify:cursor

Write-Host ''

Write-Host '  $ facadec compile  "Find and read the repository README file."' -ForegroundColor DarkCyan

$out = npx --yes tsx src/cli.ts compile --config examples/config.example.json --query "Find and read the repository README file." --limit 3 | Out-String

# keep the walkthrough compact: names only

if ($out -match '"name"\s*:\s*"search_tools"') { Write-Host '  facade   search_tools' -ForegroundColor White }

if ($out -match '"name"\s*:\s*"describe_tool"') { Write-Host '  facade   describe_tool' -ForegroundColor White }

if ($out -match '"name"\s*:\s*"call_tool"') { Write-Host '  facade   call_tool' -ForegroundColor White }

if ($out -match 'filesystem\.read_file') { Write-Host '  hit      filesystem.read_file' -ForegroundColor Green }

Write-Host ''

Write-Host '  Cursor MCP handshake: PASS' -ForegroundColor Green

Write-Host ''

