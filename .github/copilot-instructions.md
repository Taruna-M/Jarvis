# Project Instructions

We are building a unified Hybrid AI application with three workspaces:

1. Dev Context OS
2. Life Inbox
3. Real Life to UI Design

Technology:

- React
- TypeScript
- Vite
- Firebase AI Logic
- Chrome Prompt API through Firebase hybrid inference

Architecture rules:

- Keep AI inference logic separate from UI components.
- Use Firebase AI Logic for model requests.
- Support on-device and cloud inference.
- Record the actual inference source returned by Firebase.
- Use structured JSON output wherever downstream processing requires it.
- Do not hardcode API secrets.
- Do not introduce a backend unless required.
- Keep each workspace modular.
- Keep shared infrastructure reusable.

Hybrid AI rules:

- Prefer on-device inference for suitable lightweight tasks.
- Use cloud inference for tasks that require capabilities unavailable on-device.
- Use Firebase inference modes and actual inferenceSource metadata.
- Never label a request as on-device unless the SDK confirms it.
- Handle unavailable models and cloud fallback explicitly.

Development rules:

- Use TypeScript.
- Avoid unnecessary dependencies.
- Keep components small and reusable.
- Explain architectural changes before making major changes.
- Do not overwrite existing working code without checking it.
