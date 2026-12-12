import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { unified } from "unified";
import remarkParse from "remark-parse";
const idPattern = /^[a-z][a-z0-9-]*$/;
const list = (x) =>
  Array.isArray(x) &&
  x.every((v) => typeof v === "string") &&
  new Set(x).size === x.length;
function walk(node, fn) {
  fn(node);
  for (const c of node.children || []) walk(c, fn);
}
export function loadContent(root) {
  const db = { subjects: [], paths: [], notes: [], diagrams: [] };
  const errors = [];
  const fail = (file, msg) => errors.push(`${file}: ${msg}`);
  for (const kind of ["subjects", "paths", "notes"]) {
    const dir = path.join(root, kind);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs
      .readdirSync(dir, { recursive: true })
      .filter((f) => f.endsWith(".md"))
      .sort()) {
      const location = `${kind}/${file}`;
      try {
        const raw = fs.readFileSync(path.join(dir, file), "utf8");
        const match = raw.match(
          /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/,
        );
        if (!match) throw Error("缺失 YAML 前置信息");
        const data = parse(match[1]);
        if (
          !data ||
          !idPattern.test(data.id) ||
          typeof data.title !== "string" ||
          !data.title.trim()
        )
          throw Error("id 或 title 无效");
        if (db[kind].some((x) => x.id === data.id))
          fail(
            location,
            `重复 ID ${data.id}（另见 ${db[kind].find((x) => x.id === data.id).file}）`,
          );
        const entity = { ...data, file: location, body: match[2], assets: {} };
        db[kind].push(entity);
        if (kind === "subjects" && file !== `${data.id}/index.md`)
          fail(location, "id 必须等于学科目录");
        if (kind === "notes") {
          if (!list(data.subjects) || !data.subjects.length)
            fail(location, "subjects 必须是非空且不重复的字符串列表");
          const folder = file.split(path.sep)[0];
          if (
            folder !==
            (data.subjects?.length > 1 ? "shared" : data.subjects?.[0])
          )
            fail(location, "笔记存放目录与 subjects 不符");
          for (const k of ["aliases", "tags"])
            if (data[k] !== undefined && !list(data[k]))
              fail(location, `${k} 必须是字符串列表`);
          const tree = unified().use(remarkParse).parse(entity.body);
          entity.links = [];
          const figs = [];
          walk(tree, (node) => {
            if (node.type === "html") fail(location, "不允许原始 HTML");
            if (node.type === "image" || node.type === "link") {
              const url = node.url || "";
              if (node.type === "image") {
                const full = path.resolve(dir, path.dirname(file), url);
                const assets = path.resolve(root, "assets", data.id) + path.sep;
                if (
                  !full.startsWith(assets) ||
                  !fs.existsSync(full) ||
                  !fs
                    .realpathSync(full)
                    .startsWith(
                      fs.realpathSync(path.join(root, "assets")) + path.sep,
                    )
                )
                  fail(
                    location,
                    `图片必须位于 assets/${data.id} 且存在: ${url}`,
                  );
                else {
                  const mime = {
                    ".png": "image/png",
                    ".jpg": "image/jpeg",
                    ".jpeg": "image/jpeg",
                    ".webp": "image/webp",
                    ".gif": "image/gif",
                  }[path.extname(full).toLowerCase()];
                  if (!mime)
                    fail(location, "仅支持 PNG、JPEG、WebP、GIF 本地配图");
                  else
                    entity.assets[url] =
                      `data:${mime};base64,${fs.readFileSync(full).toString("base64")}`;
                }
              } else if (/^(?:javascript|data|vbscript):/i.test(url))
                fail(location, "不安全链接");
            }
            if (node.type === "text")
              for (const m of node.value.matchAll(
                /\[\[([a-z][a-z0-9-]*)(?:#([a-z][a-z0-9-]*))?(?:\|([^\]]+))?\]\]/g,
              ))
                entity.links.push({ id: m[1], figure: m[2], label: m[3] });
          });
          tree.children.forEach((node, i) => {
            if (node.type !== "code" || node.lang !== "mermaid") return;
            const prev = tree.children[i - 1];
            const heading =
              prev?.type === "heading" && prev.depth === 3
                ? prev.children.map((c) => c.value || "").join("")
                : "";
            const m = heading.match(/^图 · (.+) \{#([a-z][a-z0-9-]*)\}$/);
            if (!m) {
              fail(location, "Mermaid 前缺少图标题和合法局部 ID");
              return;
            }
            if (figs.some((f) => f.localId === m[2]))
              fail(location, `重复图 ID ${m[2]}`);
            const next = tree.children[i + 1];
            const caption =
              next?.type === "paragraph"
                ? next.children.map((c) => c.value || "").join("")
                : "";
            const f = {
              sourceLine: node.position.start.line,
              id: `${data.id}/${m[2]}`,
              localId: m[2],
              title: m[1],
              note: data.id,
              subjects: data.subjects,
              source: node.value,
              caption,
            };
            figs.push(f);
            db.diagrams.push(f);
          });
          entity.diagrams = figs;
          if (data.explanations !== undefined) {
            if (
              !data.explanations ||
              typeof data.explanations !== "object" ||
              Array.isArray(data.explanations)
            )
              fail(location, "explanations 结构无效");
            else
              for (const [fig, nodes] of Object.entries(data.explanations)) {
                const f = figs.find((f) => f.localId === fig);
                if (
                  !f ||
                  !nodes ||
                  typeof nodes !== "object" ||
                  Array.isArray(nodes) ||
                  Object.values(nodes).some((v) => typeof v !== "string")
                )
                  fail(location, `explanations.${fig} 无效`);
                else if (
                  !/^flowchart\s/m.test(f.source) ||
                  Object.keys(nodes).some(
                    (key) =>
                      !new RegExp(
                        "\\b" +
                          key.replace(/[^a-zA-Z0-9_]/g, "!") +
                          "\\s*(?:\\[|\\{|\\()",
                      ).test(f.source),
                  )
                )
                  fail(
                    location,
                    `explanations.${fig} 节点不存在或不是 flowchart`,
                  );
              }
          }
        }
      } catch (e) {
        fail(location, e.message);
      }
    }
  }
  const subjects = new Set(db.subjects.map((s) => s.id));
  const notes = new Map(db.notes.map((n) => [n.id, n]));
  for (const n of db.notes) {
    for (const s of n.subjects || [])
      if (!subjects.has(s)) fail(n.file, `未知 subjects ${s}`);
    n.backlinks = db.notes
      .filter((x) => x.links.some((l) => l.id === n.id))
      .map((x) => x.id);
    for (const l of n.links) {
      if (!notes.has(l.id)) fail(n.file, `缺失引用 ${l.id}`);
      else if (
        l.figure &&
        !notes.get(l.id).diagrams.some((f) => f.localId === l.figure)
      )
        fail(n.file, `无效图锚 ${l.id}#${l.figure}`);
    }
  }
  for (const p of db.paths) {
    if (!subjects.has(p.subject) || p.file.split("/")[1] !== p.subject)
      fail(p.file, "subject 与目录不匹配");
    if (!list(p.steps) || !list(p.done)) {
      fail(p.file, "steps/done 必须是无重复列表");
      continue;
    }
    for (const n of p.steps)
      if (!notes.get(n)?.subjects?.includes(p.subject))
        fail(p.file, `steps ${n} 不属于该学科`);
    if (p.done.some((n) => !p.steps.includes(n)))
      fail(p.file, "done 不是 steps 子集");
    const pending = p.steps.filter((n) => !p.done.includes(n));
    if (pending.length ? !pending.includes(p.current) : p.current !== null)
      fail(p.file, "current 必须为未完成步骤，完成后为 null");
    if (typeof p.next_question !== "string")
      fail(p.file, "next_question 必须为字符串");
  }
  if (errors.length) throw Error(errors.join("\n"));
  return db;
}
export function searchNotes(db, q = "", subject = "") {
  const term = q.trim().toLocaleLowerCase();
  return db.notes
    .filter(
      (n) =>
        (!subject || n.subjects.includes(subject)) &&
        [
          n.title,
          ...(n.aliases || []),
          n.body,
          ...n.diagrams.map((f) => f.title),
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(term),
    )
    .sort(
      (a, b) =>
        Number(
          b.title.toLowerCase().includes(term) ||
            b.aliases?.some((x) => x.toLowerCase() === term),
        ) -
        Number(
          a.title.toLowerCase().includes(term) ||
            a.aliases?.some((x) => x.toLowerCase() === term),
        ),
    );
}
export function routeFor(db, note, pathId) {
  return db.paths.find((p) => p.id === pathId && p.steps.includes(note));
}
