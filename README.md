# Jarvis

**Turn real-world visual inspiration into reusable design elements.**

Jarvis is a hybrid AI workspace built around an idea for UI developers: inspiration is everywhere, but translating something you see in the real world into usable design assets takes effort.

A color combination, a piece of furniture, a product, a texture, or an interesting shape can inspire a UI. We wanted to explore how a developer could simply take a picture and extract its visual properties into something they can actually use.

Our initial implementation focuses on extracting design elements and generating reusable CSS. The longer-term goal is to take this workflow further and support direct design workflows in tools like Figma.

## Workspaces

### 1. Real Life → UI Design

The primary focus of Jarvis.

Upload a photograph of a real-world object or visual reference and extract its design properties, including:

- Individual visual elements and descriptions
- Colors and HEX values
- Shapes, materials, and textures
- CSS-relevant visual properties
- Bounding boxes for inspecting extracted elements

Explore the extracted elements through interactive overlays and export them as structured JSON, Markdown, or reusable CSS.

**Where we want to take it:** Figma integration, so developers and designers can move from real-world inspiration to editable design elements and workflows.

### 2. Dev Context OS

A workspace for capturing and organizing engineering context:

- Technical notes
- Bugs and issues
- Decisions
- Tasks and investigation steps

AI structures the information and suggests relevant next actions.

### 3. Life Inbox

A place to capture and organize everyday information:

- Notes and reminders
- Events and travel details
- Links and contextual information
- Images and screenshots

AI turns unstructured inputs into structured entries that can be saved and revisited.

## Hybrid AI

Jarvis uses Firebase AI Logic for text and image inference, with four modes:

- Prefer On-device
- On-device Only
- Prefer In-cloud
- In-cloud Only

The web implementation uses Chrome's Prompt API for supported on-device inference through Firebase AI Logic, alongside cloud inference.

## Firebase Integration

- Firebase AI Logic — hybrid inference
- Firebase App Check — application verification
- Firebase Authentication — anonymous sessions
- Cloud Firestore — persistence of extracted information

## Tech Stack

React · TypeScript · Vite · Firebase AI Logic · Chrome Prompt API · Firebase Authentication · Cloud Firestore · Firebase App Check · SVG

## Project Goal

We started with a specific problem: helping UI developers turn things they see around them into usable design inspiration.

The additional workspaces extend that idea into engineering and everyday context, exploring how hybrid AI can help capture and organize different kinds of information in one application.

Built for the Firebase Hybrid AI Hackathon 2026.
