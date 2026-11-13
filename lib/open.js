import { spawn } from 'node:child_process'
import { realpath, stat } from 'node:fs/promises'
import { platform } from 'node:os'
import { isAbsolute, relative, resolve } from 'node:path'
import { ScopeGraphError } from './store.js'

/** 启动系统默认关联应用：Windows 走 explorer.exe 的文件关联，其余平台走 open 或 xdg-open。 */
function launchDetached(target) {
  const system = platform()
  const command = system === 'win32' ? 'explorer.exe' : system === 'darwin' ? 'open' : 'xdg-open'
  // 不用 cmd start：路径含空格时，引号解析在 cmd.exe 里不可靠。
  const child = spawn(command, [target], { detached: true, stdio: 'ignore', windowsHide: true })
  return new Promise((resolvePromise, rejectPromise) => {
    child.once('spawn', () => {
      child.unref()
      resolvePromise()
    })
    child.once('error', rejectPromise)
  })
}

/**
 * 用系统默认关联应用打开 root 内的一个文件。
 * @param root - 插件配置的 root 目录。
 * @param target - 目标文件路径；必须落在 root 内且是普通文件。
 * @param launch - 启动器，测试注入用；默认启动系统打开命令。
 */
export async function openWithDefaultApp(root, target, launch = launchDetached) {
  if (typeof target !== 'string' || target.trim() === '') {
    throw new ScopeGraphError('invalid-input', 'path 不能为空')
  }
  const rootReal = await realpath(root).catch(() => {
    throw new ScopeGraphError('root-missing', `root 目录不可用：${root}`)
  })
  const resolved = await realpath(resolve(target)).catch(() => {
    throw new ScopeGraphError('not-found', `文件不存在：${target}`)
  })
  const rel = relative(rootReal, resolved)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
    throw new ScopeGraphError('invalid-input', '只能打开 root 目录内的文件')
  }
  const info = await stat(resolved)
  if (!info.isFile()) {
    throw new ScopeGraphError('invalid-input', '只能打开文件')
  }
  await launch(resolved)
}
