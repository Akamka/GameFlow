const fs = require("fs");
const path = require("path");

const sourceDir = path.join(__dirname, "..", "node_modules", ".prisma", "client");
const targetDir = path.join(
  __dirname,
  "..",
  "node_modules",
  "@prisma",
  "client",
  ".prisma",
  "client"
);

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function copyRecursive(src, dest) {
  ensureDir(dest);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

if (fs.existsSync(sourceDir)) {
  ensureDir(targetDir);
  copyRecursive(sourceDir, targetDir);
  console.log("Prisma client copied to @prisma/client/.prisma");
} else {
  console.warn("Prisma client not found in node_modules/.prisma/client");
}
