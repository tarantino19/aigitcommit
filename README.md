# AI Git Commit Generator

An intelligent CLI tool that generates meaningful git commit messages using AI (Claude via Anthropic API).

## Features

- 🤖 AI-powered commit message generation using Claude
- 📝 Analyzes staged changes and provides context-aware messages
- ✅ Follows conventional commits format
- 🎯 Interactive - asks for confirmation before committing
- 🔒 Secure - uses environment variables for API keys

## Prerequisites

- Node.js 18+ installed
- Git repository initialized
- Anthropic API key ([Get one here](https://console.anthropic.com/))

## Installation

1. Clone or download this project
2. Install dependencies:
   ```bash
   npm install
   ```

## Usage

### Set up your API key

```bash
export ANTHROPIC_API_KEY="your-api-key-here"
```

Or add it to your `.env` file (not included in git):
```
ANTHROPIC_API_KEY=your-api-key-here
```

### Run the tool

1. Stage your changes:
   ```bash
   git add .
   ```

2. Generate commit message:
   ```bash
   npm run instacommit
   ```

   Or with API key as argument:
   ```bash
   npm run instacommit -- --api-key your-api-key
   ```

### Options

- `-k, --api-key <key>`: Provide API key directly (overrides env var)
- `-m, --model <model>`: Specify Claude model (default: claude-3-5-sonnet-20241022)
- `--max-tokens <number>`: Maximum tokens for generation (default: 500)

### Example

```bash
# Stage your changes
git add src/index.ts

# Generate commit message
npm run instacommit

# Output:
# 🔍 Analyzing git changes...
# 
# 📝 Staged files:
#   - src/index.ts
# 
# 🤖 Generating commit message with AI...
# 
# ✨ Generated commit message:
# ──────────────────────────────────────────────────
# feat: add user authentication flow
# 
# Implemented JWT-based authentication system with login
# and registration endpoints. Added middleware for token
# validation and user session management.
# ──────────────────────────────────────────────────
# 
# Do you want to use this commit message? (y/n):
```

## Project Structure

```
.
├── src/
│   ├── index.ts           # Main CLI application
│   ├── git.ts             # Git operations utilities
│   └── ai-generator.ts    # AI commit message generation
├── package.json
├── tsconfig.json
└── README.md
```

## How it works

1. Checks if you're in a git repository
2. Verifies you have staged changes
3. Retrieves git status and diff of staged changes
4. Sends the changes to Claude AI with a specialized prompt
5. Generates a conventional commit message
6. Asks for your confirmation
7. Creates the commit if you approve

## License

MIT
