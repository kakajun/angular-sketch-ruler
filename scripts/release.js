const { execSync } = require('child_process')
const path = require('path')
const fs = require('fs')

const chalkModule = require('chalk')
const chalk = chalkModule.default ?? chalkModule
const semver = require('semver')
const { prompt } = require('enquirer')

const root = path.resolve(__dirname, '..')
const pkgRoot = path.resolve(root, 'packages/sketch-ruler')
const libRoot = path.resolve(pkgRoot, 'lib')
const currentVersion = require('../packages/sketch-ruler/package.json').version

const versionIncrements = ['patch', 'minor', 'major']
const step = (msg) => console.log(chalk.cyan(msg))
const inc = (i) => semver.inc(currentVersion, i)

async function main() {
  let targetVersion = process.argv[2]

  // 如果没有传入版本，提示选择
  if (!targetVersion) {
    const { release } = await prompt({
      type: 'select',
      name: 'release',
      message: 'Select release type',
      choices: versionIncrements.map((i) => `${i} (${inc(i)})`).concat(['custom'])
    })

    if (release === 'custom') {
      targetVersion = (
        await prompt({
          type: 'input',
          name: 'version',
          message: 'Input custom version',
          initial: currentVersion
        })
      ).version
    } else {
      targetVersion = release.match(/\((.*)\)/)[1]
    }
  }

  if (!semver.valid(targetVersion)) {
    throw new Error(`invalid target version: ${targetVersion}`)
  }

  const { yes } = await prompt({
    type: 'confirm',
    name: 'yes',
    message: `Releasing v${targetVersion}. Confirm?`
  })

  if (!yes) {
    return
  }

  // 更新根包与组件库版本
  step('\nUpdating versions...')
  updatePackage(root, targetVersion)
  updatePackage(pkgRoot, targetVersion)

  // Angular library 构建产物（lib）中的 package.json 版本来自源码 package.json，需在更新版本后重新构建
  step('\nBuilding packages...')
  execSync('pnpm build', { cwd: root, stdio: 'inherit' })

  // 发布组件库（实际发布 lib 目录）
  step('\nPublishing packages...')
  await publishPackage(targetVersion)
}

main()

function updatePackage(dir, version) {
  const pkgPath = path.resolve(dir, 'package.json')
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
  pkg.version = version
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
}

async function publishPackage(version) {
  const pkgPath = path.resolve(libRoot, 'package.json')
  if (!fs.existsSync(pkgPath)) {
    throw new Error(`build output not found: ${pkgPath}`)
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
  if (pkg.private) {
    return
  }

  const readmeTarget = path.resolve(libRoot, 'README.md')
  step('Publishing angular-sketch-ruler...')

  try {
    // execSync('git add .', { cwd: root, stdio: 'inherit' })
    // execSync(`git commit -m "chore: release v${version}"`, { cwd: root, stdio: 'inherit' })
    // execSync(`git tag -a v${version} -m "v${version}"`, { cwd: root, stdio: 'inherit' })

    // 复制根 README 作为 npm 包说明
    step('copy README.md...')
    fs.copyFileSync(path.resolve(root, 'README.md'), readmeTarget)

    execSync('npm publish', { cwd: libRoot, stdio: 'inherit' })

    console.log(chalk.green(`Successfully published angular-sketch-ruler@${version}`))
  } catch (e) {
    const output = `${e.stderr ?? ''}\n${e.stdout ?? ''}\n${e.message ?? ''}`
    if (/previously published/.test(output)) {
      console.log(chalk.red('Skipping already published: angular-sketch-ruler'))
    } else {
      throw e
    }
  } finally {
    if (fs.existsSync(readmeTarget)) {
      fs.unlinkSync(readmeTarget)
    }
  }
}
