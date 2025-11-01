import { generateText } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import type { GitChanges } from './git.js';

export interface CommitMessageOptions {
  apiKey: string;
  model?: string;
  maxTokens?: number;
}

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

export const generateCommitMessage = async (
  changes: GitChanges,
  options: CommitMessageOptions
): Promise<string> => {
  const { apiKey, model = 'claude-3-5-haiku-latest', maxTokens = 500 } = options;

  try {
    const anthropic = createAnthropic({ apiKey });
    
    const { text } = await generateText({
      model: anthropic(model),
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
