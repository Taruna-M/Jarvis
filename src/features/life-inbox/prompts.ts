export function buildLifeInboxPrompt(input: string, hasImage: boolean): string {
  return [
    'You are structuring an everyday item for Life Inbox.',
    'Classify the category (for example: reminder, event, link, receipt, note, or follow-up), summarize concisely, list extracted dates, entities, or action items, and suggest one clear next action.',
    hasImage ? 'Analyze both the attached image and any accompanying text.' : '',
    input ? `User input:\n${input}` : 'Analyze the attached image.',
  ]
    .filter(Boolean)
    .join('\n\n')
}
