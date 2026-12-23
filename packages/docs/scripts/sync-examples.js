const fs = require('fs')
const path = require('path')

const srcDir = path.resolve(__dirname, '../src/examples')
const outDir = path.resolve(__dirname, '../public/examples-src')

fs.mkdirSync(outDir, { recursive: true })

const files = fs.readdirSync(srcDir).filter((name) => name.endsWith('.ts'))
for (const file of files) {
  fs.copyFileSync(path.join(srcDir, file), path.join(outDir, file))
}

console.log(`[sync-examples] copied ${files.length} files to public/examples-src`)
