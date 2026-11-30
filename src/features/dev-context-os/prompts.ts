export function buildDevContextPrompt(input: string): string {
  return [
    'You are structuring engineering context for Dev Context OS.',
    'Classify the category (for example: bug, decision, task, architecture, or note), summarize clearly, list concrete extracted technical items, and suggest one actionable engineering next step.',
    '',
    'Developer input:',
    input,
  ].join('\n')
}
