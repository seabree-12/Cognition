/// <reference types="vite/client" />
declare module "virtual:content" {
  const db: import("./content/types").Database;
  export default db;
}
