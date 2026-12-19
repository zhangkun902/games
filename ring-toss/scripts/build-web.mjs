#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ringTossDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(ringTossDir, '..');
const distDir = path.join(repoRoot, 'dist');
const distRingTossDir = path.join(distDir, 'ring-toss');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let fileCount = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      fileCount += copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      fileCount += 1;
    }
  }
  return fileCount;
}

export function buildStaticWebDist() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distRingTossDir, { recursive: true });

  let totalFiles = 0;

  // 1. 根目录入口与 .nojekyll
  const rootIndex = path.join(repoRoot, 'index.html');
  if (fs.existsSync(rootIndex)) {
    fs.copyFileSync(rootIndex, path.join(distDir, 'index.html'));
    totalFiles += 1;
  }
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');
  totalFiles += 1;

  // 2. ring-toss 纯静态 Web 运行资源（排除 tests、scripts、node_modules、wx-minigame）
  for (const fileName of ['index.html', 'DESIGN.md']) {
    const srcFile = path.join(ringTossDir, fileName);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, path.join(distRingTossDir, fileName));
      totalFiles += 1;
    }
  }

  totalFiles += copyDirRecursive(
    path.join(ringTossDir, 'src'),
    path.join(distRingTossDir, 'src')
  );
  totalFiles += copyDirRecursive(
    path.join(ringTossDir, 'previews'),
    path.join(distRingTossDir, 'previews')
  );

  return { distDir, totalFiles };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = buildStaticWebDist();
  console.log(`[build-web] Built production static site at ${res.distDir} (${res.totalFiles} files)`);
}
