import { loadContent } from "./content.mjs";
try {
  const db = loadContent(process.argv[2] || "content");
  console.log(
    `内容校验通过：${db.subjects.length} 门学科，${db.paths.length} 条路线，${db.notes.length} 篇笔记，${db.diagrams.length} 张图`,
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
