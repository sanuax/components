import type { NextConfig } from "next";

/**
 * Публикация на GitHub Pages: в GitHub Actions выставляется GITHUB_ACTIONS=true,
 * тогда собираем статический сайт (папка out/) и ставим basePath = имя репозитория
 * (сайт живёт по адресу https://<логин>.github.io/<репозиторий>/).
 * Локально (npm run dev) всё работает как обычно, без basePath.
 */
const isPagesBuild = process.env.GITHUB_ACTIONS === "true";
const repoName = process.env.GITHUB_REPOSITORY?.split("/")[1];

const nextConfig: NextConfig = {
  // Эти режимы несовместимы со статическим экспортом, поэтому для Pages они выключены.
  ...(!isPagesBuild && { cacheComponents: true, partialPrefetching: true }),
  ...(isPagesBuild && {
    output: "export",
    trailingSlash: true,
    ...(repoName && { basePath: `/${repoName}`, assetPrefix: `/${repoName}/` }),
  }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
