import process from 'node:process'

export function packageManagerCommand(command, args, options) {
  if (process.platform !== 'win32' || (command !== 'npm' && command !== 'pnpm')) return [command, args, options]

  if (args.some((arg) => /["\r\n]/.test(arg))) {
    throw new Error('Package manager arguments cannot contain quotes or line breaks on Windows')
  }

  const script = command === 'npm' ? '"npm %TINY_ROBOT_PACKAGE_ARGS%"' : '"pnpm %TINY_ROBOT_PACKAGE_ARGS%"'
  return [
    process.env.ComSpec || 'cmd.exe',
    ['/d', '/v:off', '/s', '/c', script],
    {
      ...options,
      windowsVerbatimArguments: true,
      env: {
        ...process.env,
        NoDefaultCurrentDirectoryInExePath: '1',
        // Keep paths out of the command text so cmd does not expand percent sequences inside them.
        TINY_ROBOT_PACKAGE_ARGS: args.map((arg) => '"' + arg.replace(/\\+$/, '$&$&') + '"').join(' '),
      },
    },
  ]
}
