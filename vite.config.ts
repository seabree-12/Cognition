import { defineConfig } from "vite";
import { loadContent } from "./scripts/content.mjs";
import path from "node:path";
const root = process.cwd();
const contentRoot =
  process.env.ZHIYE_CONTENT_ROOT || path.join(root, "content");
export default defineConfig({
  plugins: [
    {
      name: "zhiye-content",
      resolveId(id) {
        if (id === "virtual:content") return "\0virtual:content";
      },
      load(id) {
        if (id === "\0virtual:content")
          return `export default ${JSON.stringify(loadContent(contentRoot))}`;
      },
      configureServer(server) {
        server.watcher.add(contentRoot);
        const reload = (file: string) => {
          if (file.startsWith(contentRoot)) {
            const m = server.moduleGraph.getModuleById("\0virtual:content");
            if (m) server.moduleGraph.invalidateModule(m);
            server.ws.send({ type: "full-reload" });
          }
        };
        server.watcher
          .on("add", reload)
          .on("change", reload)
          .on("unlink", reload);
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    fs: {
      strict: true,
      allow: [root],
      deny: [
        "**/.git/**",
        "**/.env*",
        "**/content/inbox/**",
        "**/docs/**",
        "**/AGENTS.md",
      ],
    },
  },
  preview: { host: "127.0.0.1" },
});
