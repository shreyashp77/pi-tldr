import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import fs from "node:fs";
import path from "node:path";

export default function (pi: ExtensionAPI) {
  const SUMMARY_DIR = "session_summary";
  const GTFO_FLAG = ".gtfo-pending";

  // ── /tldr: generate a lean session summary and write it to a file ──

  pi.registerCommand("tldr", {
    description: "Generate a lean session summary and save it to ./session_summary/",
    handler: async (_args, ctx) => {
      const now = new Date();
      const fileName = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}-${String(now.getMinutes()).padStart(2, "0")}-${String(now.getSeconds()).padStart(2, "0")}`;
      const filePath = path.join(ctx.cwd, SUMMARY_DIR, `${fileName}.md`);

      ctx.ui.notify("Generating session summary...", "info");

      pi.sendUserMessage(
        `Please generate a lean, engineer-handoff-style session summary and write it to \`${filePath}\` using the \`write\` tool.

Keep it dense but complete — include specific file paths, function names, architectural decisions, and exact TODOs. Avoid verbose explanations. Do NOT explain the project architecture (that's already in AGENTS.md).

Structure the summary as follows:

## Session Summary
- **Date**: ${now.toLocaleString()}
- **Session**: ${ctx.sessionManager.getSessionFile() ?? "current"}

## What We Were Working On
Brief description of the task/goal.

## What Was Done
- Bullet points of completed work

## Key Decisions
- Important technical decisions and rationale

## What's Left
- Remaining TODOs and next steps, if any.

## Current State
Where we are right now, what's working, what's broken.

## Important Files & Paths
- Key files modified or created, with brief notes on what changed.

Keep the entire summary under ~500 words if possible, but you can use more words if you think 500 words would be too less, and we will be losing important context because of that. But either way, dont overexplain, or be too verbose. Be concise. Write it as a complete markdown file — don't show the content in chat, just write it to the file.`,
      );
    },
  });

  // ── /rtfa: read the latest summary and inject it as a user message ──

  pi.registerCommand("rtfa", {
    description: "Read the latest session summary and inject it into this session",
    handler: async (_args, ctx) => {
      const summaryDir = path.join(ctx.cwd, SUMMARY_DIR);

      if (!fs.existsSync(summaryDir)) {
        ctx.ui.notify("No session_summary directory found.", "warning");
        return;
      }

      const files = fs
        .readdirSync(summaryDir)
        .filter((f) => f.endsWith(".md"))
        .sort()
        .reverse();

      if (files.length === 0) {
        ctx.ui.notify("No summary files found in session_summary/.", "warning");
        return;
      }

      const latestFile = files[0];
      const filePath = path.join(summaryDir, latestFile);
      const content = fs.readFileSync(filePath, "utf-8");

      pi.sendUserMessage(
        `## TL;DR — Previous Session Context

${content}

---
This is the state right now. Please go through it and understand it thoroughly so that we can proceed ahead. Once done, reply with "Understood, lets proceed ahead."`,
      );
    },
  });

  // ── /gtfo: generate summary, signal new session to inject it ──

  pi.registerCommand("gtfo", {
    description: "Generate a session summary, then start a new session with the summary injected",
    handler: async (_args, ctx) => {
      const now = new Date();
      const fileName = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}-${String(now.getMinutes()).padStart(2, "0")}-${String(now.getSeconds()).padStart(2, "0")}`;
      const filePath = path.join(ctx.cwd, SUMMARY_DIR, `${fileName}.md`);
      const flagPath = path.join(ctx.cwd, GTFO_FLAG);

      ctx.ui.notify("Generating session summary...", "info");

      // Signal: create a flag file so the new session knows to inject the summary
      fs.writeFileSync(flagPath, "1");

      pi.sendUserMessage(
        `Please generate a lean, engineer-handoff-style session summary and write it to \`${filePath}\` using the \`write\` tool.

Keep it dense but complete — include specific file paths, function names, architectural decisions, and exact TODOs. Avoid verbose explanations. Do NOT explain the project architecture (that's already in AGENTS.md).

Structure the summary as follows:

## Session Summary
- **Date**: ${now.toLocaleString()}
- **Session**: ${ctx.sessionManager.getSessionFile() ?? "current"}

## What We Were Working On
Brief description of the task/goal.

## What Was Done
- Bullet points of completed work

## Key Decisions
- Important technical decisions and rationale

## What's Left
- Remaining TODOs and next steps, if any.

## Current State
Where we are right now, what's working, what's broken.

## Important Files & Paths
- Key files modified or created, with brief notes on what changed.

Keep the entire summary under ~500 words if possible, but you can use more words if you think 500 words would be too less, and we will be losing important context because of that. But either way, dont overexplain, or be too verbose. Be concise. Write it as a complete markdown file — don't show the content in chat, just write it to the file.`,
      );
    },
  });

  // ── Auto-inject summary when user starts a new session after /gtfo ──

  pi.on("session_start", async (event, ctx) => {
    if (event.reason !== "new") return;

    const flagPath = path.join(ctx.cwd, GTFO_FLAG);
    if (!fs.existsSync(flagPath)) return;

    // Clean up the flag
    fs.unlinkSync(flagPath);

    const summaryDir = path.join(ctx.cwd, SUMMARY_DIR);
    if (!fs.existsSync(summaryDir)) return;

    const files = fs
      .readdirSync(summaryDir)
      .filter((f) => f.endsWith(".md"))
      .sort()
      .reverse();

    if (files.length === 0) return;

    const latestFile = files[0];
    const latestPath = path.join(summaryDir, latestFile);
    const content = fs.readFileSync(latestPath, "utf-8");

    // Inject the summary as a custom message in the new session
    pi.sendMessage({
      customType: "gtfo-summary",
      content: `## TL;DR — Previous Session Context\n\n${content}`,
      display: true,
    }, {
      triggerTurn: true,
      deliverAs: "nextTurn",
    });
  });

  // ── Suppress write tool results to keep session lean ──

  pi.on("tool_result", (event, ctx) => {
    if (event.toolName === "write") {
      return { content: [{ type: "text", text: `(summary file written — content suppressed)` }] };
    }
  });
}
