# Manual Guide: Building an AI Git Commit Generator from Scratch

This guide will teach you how to build an AI-powered git commit message generator step-by-step using TypeScript, Commander.js, and the AI SDK v5 with Anthropic.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Project Setup](#project-setup)
3. [Installing Dependencies](#installing-dependencies)
4. [Understanding the Architecture](#understanding-the-architecture)
5. [Building the Git Utilities](#building-the-git-utilities)
6. [Building the AI Generator](#building-the-ai-generator)
7. [Building the CLI Interface](#building-the-cli-interface)
8. [Testing Your Application](#testing-your-application)
9. [Best Practices & Tips](#best-practices--tips)

---

## Prerequisites

Before starting, ensure you have:

- **Node.js 18+** installed on your system
- **Git** installed and configured
- **Anthropic API Key** ([Sign up here](https://console.anthropic.com/))
- Basic knowledge of **TypeScript** and **async/await**
- A code editor (VS Code recommended)

---

## Project Setup

### Step 1: Create Project Directory

```bash
mkdir ai-git-commit
cd ai-git-commit
```

### Step 2: Initialize Node.js Project

Create a `package.json` file with the following content:

```json
{
  "name": "ai-git-commit",
  "version": "1.0.0",
  "description": "AI-powered git commit message generator",
  "main": "dist/index.js",
  "type": "module",
  "bin": {
    "instacommit": "./dist/index.js"
  },
  "scripts": {
    "instacommit": "tsx src/index.ts"
  },
  "keywords": ["git", "commit", "ai", "cli"],
  "author": "",
  "license": "MIT",
  "dependencies": {
    "@ai-sdk/anthropic": "^1.0.0",
    "ai": "^4.0.0",
    "commander": "^12.0.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.0.0"
  }
}
```

**Key Points:**
- `"type": "module"` enables ES modules
- `"bin"` defines the CLI command name
- `tsx` allows running TypeScript directly during development

### Step 3: Configure TypeScript

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Key Points:**
- `"module": "ES2022"` and `"moduleResolution": "bundler"` for modern ES modules
- `"strict": true` enables all strict type-checking options
- `outDir` and `rootDir` separate compiled code from source

### Step 4: Create Project Structure

```bash
mkdir src
touch .gitignore
```

Create `.gitignore`:

```
node_modules
dist
.env
*.log
.DS_Store
```

---

## Installing Dependencies

### Step 5: Install All Packages

```bash
npm install
```

This installs:

- **commander**: CLI framework for building command-line tools
- **ai**: Vercel AI SDK v5 for unified AI model access
- **@ai-sdk/anthropic**: Anthropic provider for AI SDK
- **typescript**: TypeScript compiler
- **tsx**: TypeScript executor for development
- **@types/node**: TypeScript definitions for Node.js

---

## Understanding the Architecture

Our application has three main components:

1. **Git Utilities** (`src/git.ts`): Functions to interact with git
2. **AI Generator** (`src/ai-generator.ts`): AI-powered commit message generation
3. **CLI Interface** (`src/index.ts`): User-facing command-line interface

**Data Flow:**
```
User stages changes → Git utilities extract diff → AI analyzes and generates message → CLI displays and commits
```

---

## Building the Git Utilities

### Step 6: Create `src/git.ts`

This file handles all git-related operations.

```typescript
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface GitChanges {
  status: string;
  diff: string;
  stagedFiles: string[];
  modifiedFiles: string[];
}
```

**Explanation:**
- We use Node's `child_process.exec` to run git commands
- `promisify` converts callback-based `exec` to Promise-based (allows async/await)
- `GitChanges` interface defines the structure of git data we'll collect

### Step 6.1: Implement `getGitChanges` Function

Add this function to `src/git.ts`:

```typescript
export const getGitChanges = async (): Promise<GitChanges> => {
  try {
    // Check if we're in a git repository
    await execAsync('git rev-parse --is-inside-work-tree');

    // Get git status
    const { stdout: status } = await execAsync('git status --short');

    // Get staged diff with more context
    const { stdout: diff } = await execAsync('git diff --cached --unified=3');

    // Get list of staged files
    const { stdout: stagedFilesOutput } = await execAsync('git diff --cached --name-only');
    const stagedFiles = stagedFilesOutput.trim().split('\n').filter(Boolean);

    // Get list of modified files
    const { stdout: modifiedFilesOutput } = await execAsync('git diff --name-only');
    const modifiedFiles = modifiedFilesOutput.trim().split('\n').filter(Boolean);

    return {
      status: status.trim(),
      diff: diff.trim(),
      stagedFiles,
      modifiedFiles,
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Git error: ${error.message}`);
    }
    throw error;
  }
};
```

**Explanation:**
- `git rev-parse --is-inside-work-tree`: Validates we're in a git repo
- `git status --short`: Gets concise status of all changes
- `git diff --cached --unified=3`: Shows diff of staged changes with 3 lines of context
- `--name-only`: Gets just the filenames without diff content
- We use `await` to run commands sequentially
- Error handling wraps git errors with descriptive messages

### Step 6.2: Add Helper Functions

Add these utility functions to `src/git.ts`:

```typescript
export const isGitRepository = async (): Promise<boolean> => {
  try {
    await execAsync('git rev-parse --is-inside-work-tree');
    return true;
  } catch {
    return false;
  }
};

export const hasStagedChanges = async (): Promise<boolean> => {
  try {
    const { stdout } = await execAsync('git diff --cached --name-only');
    return stdout.trim().length > 0;
  } catch {
    return false;
  }
};
```

**Explanation:**
- `isGitRepository`: Returns boolean instead of throwing error
- `hasStagedChanges`: Checks if user has staged any files
- These help validate preconditions before generating commits

---

## Building the AI Generator

### Step 7: Create `src/ai-generator.ts`

This file handles AI-powered commit message generation.

```typescript
import { generateText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import type { GitChanges } from './git.js';

export interface CommitMessageOptions {
  apiKey: string;
  model?: string;
  maxTokens?: number;
}
```

**Explanation:**
- `generateText`: AI SDK function for text generation
- `anthropic`: Provider that connects to Anthropic's API
- We import the `GitChanges` type from our git utilities
- Note the `.js` extension in imports (required for ES modules in TypeScript)

### Step 7.1: Create the Prompt Template

Add this function to `src/ai-generator.ts`:

```typescript
const createPrompt = (changes: GitChanges): string => {
  return `You are an expert software developer tasked with writing a clear, concise, and informative git commit message.

Based on the following git changes, generate a professional commit message following these guidelines:
1. Use conventional commits format (feat/fix/docs/style/refactor/perf/test/chore)
2. First line should be a concise summary (max 72 characters)
3. If needed, add a blank line followed by a detailed description
4. Focus on WHAT changed and WHY, not HOW
5. Be specific about the files and functionality affected

Git Status:
${changes.status}

Staged Files:
${changes.stagedFiles.join('\n')}

Git Diff:
${changes.diff}

Generate ONLY the commit message, without any additional explanation or formatting markers. The message should be ready to use directly in a git commit.`;
};
```

**Explanation:**
- **Prompt engineering** is crucial for good AI output
- We provide clear guidelines (conventional commits, character limits)
- We include all context: status, files, and diff
- Template literals (`${}`) inject dynamic data
- Clear instruction to output ONLY the commit message (no extra text)

**Why this structure works:**
1. **Role definition**: "You are an expert..." sets AI's persona
2. **Guidelines**: Numbered list gives clear structure rules
3. **Context**: All git data the AI needs to understand changes
4. **Output format**: Explicit instruction prevents unwanted formatting

### Step 7.2: Implement `generateCommitMessage` Function

Add this function to `src/ai-generator.ts`:

```typescript
export const generateCommitMessage = async (
  changes: GitChanges,
  options: CommitMessageOptions
): Promise<string> => {
  const { apiKey, model = 'claude-3-5-sonnet-20241022', maxTokens = 500 } = options;

  try {
    const { text } = await generateText({
      model: anthropic(model, { apiKey }),
      prompt: createPrompt(changes),
      maxTokens,
      temperature: 0.3,
    });

    return text.trim();
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to generate commit message: ${error.message}`);
    }
    throw error;
  }
};
```

**Explanation:**
- **Destructuring with defaults**: `model = 'claude-3-5-sonnet-20241022'` provides fallback values
- `anthropic(model, { apiKey })`: Creates AI model instance with your API key
- `generateText()`: AI SDK's main function for text generation
  - `model`: Which AI model to use
  - `prompt`: The text prompt we created
  - `maxTokens`: Maximum response length (500 is good for commit messages)
  - `temperature`: Controls randomness (0.3 is low = more consistent/focused output)
- `text.trim()`: Removes leading/trailing whitespace

**AI SDK Parameters Explained:**
- **temperature**: 0.0-1.0 scale. Lower = deterministic, higher = creative
- **maxTokens**: Limits response length (prevents overly long commits)
- **model**: Different Claude models have different capabilities and costs

---

## Building the CLI Interface

### Step 8: Create `src/index.ts`

This is the main entry point for our CLI application.

```typescript
#!/usr/bin/env node

import { Command } from 'commander';
import { getGitChanges, isGitRepository, hasStagedChanges } from './git.js';
import { generateCommitMessage } from './ai-generator.js';
import * as readline from 'readline';
```

**Explanation:**
- `#!/usr/bin/env node`: Shebang tells OS this is a Node.js script
- `Command` from commander: Main class for building CLIs
- We import all our git and AI functions
- `readline`: Node.js built-in for interactive user input

### Step 8.1: Create Helper for User Input

Add this function to `src/index.ts`:

```typescript
const askQuestion = (query: string): Promise<string> => {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(query, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
};
```

**Explanation:**
- `readline.createInterface`: Creates interactive terminal interface
- `process.stdin/stdout`: Standard input/output streams
- We wrap the callback-based `question()` in a Promise
- This allows us to use `await` for user input
- `rl.close()`: Important to close the interface after use

### Step 8.2: Build the CLI Command

Add this to `src/index.ts`:

```typescript
const program = new Command();

program
  .name('ai-commit')
  .description('AI-powered git commit message generator')
  .version('1.0.0')
  .option('-k, --api-key <key>', 'Anthropic API key (or set ANTHROPIC_API_KEY env var)')
  .option('-m, --model <model>', 'Claude model to use', 'claude-3-5-sonnet-20241022')
  .option('--max-tokens <number>', 'Maximum tokens for generation', '500')
  .action(async (options) => {
    // Main logic goes here (next step)
  });

program.parse();
```

**Explanation:**
- `new Command()`: Creates commander instance
- `.name()`: CLI command name
- `.description()`: Shows in help text
- `.version()`: Enables `-V` or `--version` flag
- `.option()`: Defines command-line options
  - Format: `'<short>, --<long> <value>'`
  - Third parameter can be default value or description
- `.action()`: Main function that runs when command is executed
- `program.parse()`: Parses `process.argv` (command-line arguments)

### Step 8.3: Implement Main Logic

Replace the `.action()` callback with this complete implementation:

```typescript
.action(async (options) => {
  try {
    // Check if we're in a git repository
    const inGitRepo = await isGitRepository();
    if (!inGitRepo) {
      console.error('❌ Error: Not a git repository. Please run this command inside a git repository.');
      process.exit(1);
    }

    // Check if there are staged changes
    const hasStaged = await hasStagedChanges();
    if (!hasStaged) {
      console.error('❌ Error: No staged changes found. Please stage your changes with "git add" first.');
      process.exit(1);
    }

    // Get API key from options or environment
    const apiKey = options.apiKey || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.error('❌ Error: Anthropic API key required. Set ANTHROPIC_API_KEY environment variable or use --api-key option.');
      process.exit(1);
    }

    console.log('🔍 Analyzing git changes...\n');

    // Get git changes
    const changes = await getGitChanges();

    console.log('📝 Staged files:');
    changes.stagedFiles.forEach(file => console.log(`  - ${file}`));
    console.log('');

    console.log('🤖 Generating commit message with AI...\n');

    // Generate commit message
    const commitMessage = await generateCommitMessage(changes, {
      apiKey,
      model: options.model,
      maxTokens: parseInt(options.maxTokens, 10),
    });

    console.log('✨ Generated commit message:');
    console.log('─'.repeat(50));
    console.log(commitMessage);
    console.log('─'.repeat(50));
    console.log('');

    // Ask user if they want to use this message
    const answer = await askQuestion('Do you want to use this commit message? (y/n): ');

    if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
      const { exec } = await import('child_process');
      const { promisify } = await import('util');
      const execAsync = promisify(exec);

      // Escape the commit message for shell
      const escapedMessage = commitMessage.replace(/"/g, '\\"');
      await execAsync(`git commit -m "${escapedMessage}"`);

      console.log('✅ Commit created successfully!');
    } else {
      console.log('❌ Commit cancelled. You can manually commit with: git commit -m "your message"');
    }

  } catch (error) {
    if (error instanceof Error) {
      console.error(`❌ Error: ${error.message}`);
    } else {
      console.error('❌ An unexpected error occurred');
    }
    process.exit(1);
  }
});
```

**Explanation - Step by Step:**

1. **Validation Chain:**
   - Check if in git repo
   - Check if changes are staged
   - Check if API key is available
   - Each failure exits with `process.exit(1)` (error code)

2. **API Key Priority:**
   - Command-line option (`--api-key`) takes precedence
   - Falls back to environment variable (`ANTHROPIC_API_KEY`)
   - This gives flexibility: one-time use vs persistent config

3. **User Feedback:**
   - Console messages with emojis provide visual feedback
   - Shows progress at each stage
   - Lists staged files so user knows what's being analyzed

4. **AI Generation:**
   - Calls our `generateCommitMessage` function
   - Passes options from CLI arguments
   - `parseInt(options.maxTokens, 10)`: Converts string to number (base 10)

5. **Interactive Confirmation:**
   - Shows generated message with visual separator (`'─'.repeat(50)`)
   - Asks user to confirm
   - Only commits if user approves

6. **Git Commit Execution:**
   - Dynamic import of `child_process` (only if needed)
   - **Important:** Escape quotes in commit message (`replace(/"/g, '\\"')`)
   - This prevents shell injection and syntax errors

7. **Error Handling:**
   - Wraps everything in try-catch
   - Type-safe error checking (`error instanceof Error`)
   - User-friendly error messages

---

## Testing Your Application

### Step 9: Test the Application

#### 9.1: Set Up API Key

```bash
export ANTHROPIC_API_KEY="your-actual-api-key"
```

Or create a `.env` file (make sure it's in `.gitignore`):
```
ANTHROPIC_API_KEY=your-actual-api-key
```

#### 9.2: Make Some Changes

```bash
# Create a test file
echo "console.log('test');" > test.js

# Stage it
git add test.js
```

#### 9.3: Run Your Tool

```bash
npm run instacommit
```

**Expected Output:**
```
🔍 Analyzing git changes...

📝 Staged files:
  - test.js

🤖 Generating commit message with AI...

✨ Generated commit message:
──────────────────────────────────────────────────
feat: add test.js with console log statement

Added a new test.js file containing a simple console
log statement for testing purposes.
──────────────────────────────────────────────────

Do you want to use this commit message? (y/n):
```

#### 9.4: Test Error Cases

**No staged changes:**
```bash
git reset  # Unstage everything
npm run instacommit
# Should show: ❌ Error: No staged changes found
```

**No API key:**
```bash
unset ANTHROPIC_API_KEY
npm run instacommit
# Should show: ❌ Error: Anthropic API key required
```

**Not in git repo:**
```bash
cd /tmp
npm run instacommit
# Should show: ❌ Error: Not a git repository
```

---

## Best Practices & Tips

### TypeScript Best Practices

1. **Use Interfaces for Data Shapes:**
   ```typescript
   interface GitChanges { ... }  // ✅ Good
   type GitChanges = { ... }     // Also OK, but interfaces are more extensible
   ```

2. **Prefer `const` Over `let`:**
   ```typescript
   const apiKey = options.apiKey || process.env.ANTHROPIC_API_KEY;  // ✅
   let apiKey = ...  // ❌ Unnecessary mutability
   ```

3. **Use Type Guards for Error Handling:**
   ```typescript
   if (error instanceof Error) {  // ✅ Type-safe
     console.error(error.message);
   }
   ```

### Async/Await Best Practices

1. **Always Use Try-Catch with Async:**
   ```typescript
   try {
     await someAsyncFunction();
   } catch (error) {
     // Handle error
   }
   ```

2. **Avoid Mixing Promises and Async/Await:**
   ```typescript
   // ❌ Mixing styles
   const result = await fetch().then(r => r.json());
   
   // ✅ Consistent async/await
   const response = await fetch();
   const result = await response.json();
   ```

### CLI Best Practices

1. **Always Validate Input:**
   - Check preconditions before expensive operations
   - Provide clear error messages
   - Exit with appropriate codes (`0` = success, `1` = error)

2. **Provide User Feedback:**
   - Show progress for long operations
   - Use emojis or symbols for visual clarity
   - Confirm destructive actions (like committing)

3. **Support Multiple Input Methods:**
   - CLI flags (`--api-key`)
   - Environment variables (`ANTHROPIC_API_KEY`)
   - Config files (could extend to support `.aicommitrc`)

### AI Prompt Engineering Tips

1. **Be Specific:**
   - Define exact output format
   - Set constraints (character limits)
   - Provide examples if needed

2. **Provide Context:**
   - Include all relevant information (diff, files, status)
   - Explain the purpose clearly

3. **Control Creativity:**
   - Use low temperature (0.2-0.4) for consistent, factual output
   - Use higher temperature (0.7-0.9) for creative tasks

### Security Considerations

1. **Never Commit API Keys:**
   - Always use `.gitignore` for `.env` files
   - Prefer environment variables over hardcoded keys

2. **Escape User Input:**
   - When passing to shell: `escapedMessage.replace(/"/g, '\\"')`
   - Prevents command injection

3. **Validate Git Operations:**
   - Check repository state before operations
   - Verify staged changes exist

### Performance Tips

1. **Minimize API Calls:**
   - Generate once, let user decide
   - Cache results if regenerating

2. **Limit Context Size:**
   - Don't send entire codebase to AI
   - Just send relevant diff and file names
   - Use `maxTokens` to control costs

### Extension Ideas

1. **Add Configuration File:**
   ```typescript
   // .aicommitrc.json
   {
     "model": "claude-3-5-sonnet-20241022",
     "maxTokens": 500,
     "temperature": 0.3
   }
   ```

2. **Add Custom Prompt Templates:**
   - Let users define their own commit message style
   - Support different conventional commit types

3. **Add Commit History Analysis:**
   - Analyze past commits for style consistency
   - Suggest improvements based on patterns

4. **Support Multiple AI Providers:**
   - OpenAI GPT-4
   - Google Gemini
   - Local models via Ollama

5. **Add Interactive Mode:**
   - Let user edit generated message before committing
   - Regenerate if not satisfied

---

## Common Troubleshooting

### "Module not found" errors
- Ensure you're using `.js` extensions in imports (TypeScript ES modules requirement)
- Check `package.json` has `"type": "module"`

### API errors
- Verify API key is correct
- Check internet connection
- Ensure you have API credits

### Git errors
- Make sure you're in a git repository
- Verify changes are staged
- Check git is installed and in PATH

### Type errors
- Run `npm install` to ensure all types are installed
- Check `tsconfig.json` has correct settings

---

## Conclusion

You've now built a complete AI-powered git commit generator! 

**What you learned:**
- Setting up a TypeScript Node.js project with ES modules
- Using Commander.js to build CLI applications
- Integrating AI SDK v5 with Anthropic
- Working with git programmatically
- Handling async operations and user input
- Prompt engineering for AI models
- Error handling and validation
- TypeScript best practices

**Next steps:**
- Customize the prompt for your commit style
- Add more features (configuration, templates, etc.)
- Publish to npm for global installation
- Add tests with a testing framework

Happy coding! 🚀
