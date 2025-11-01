import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface GitChanges {
  status: string;
  diff: string;
  stagedFiles: string[];
  modifiedFiles: string[];
}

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
