#!/usr/bin/env node

import { Command } from 'commander';
import { getGitChanges, isGitRepository, hasStagedChanges } from './git.js';
import { generateCommitMessage } from './ai-generator.js';
import * as readline from 'readline';

const program = new Command();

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

program
  .name('ai-commit')
  .description('AI-powered git commit message generator')
  .version('1.0.0')
  .option('-k, --api-key <key>', 'Anthropic API key (or set ANTHROPIC_API_KEY env var)')
  .option('-m, --model <model>', 'Claude model to use', 'claude-3-5-haiku-latest')
  .option('--max-tokens <number>', 'Maximum tokens for generation', '500')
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

program.parse();
