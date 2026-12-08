import { spawn } from 'node:child_process';

// Inicia storefront, admin e API em paralelo (somente localhost). Ctrl+C encerra todos.
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';
const tasks = ['dev:storefront', 'dev:admin', 'dev:api'];

const children = tasks.map((task) => {
  const child = spawn(npm, ['run', task], { stdio: 'inherit', shell: isWin });
  child.on('exit', (code) => {
    if (code) console.error(`[${task}] terminou com código ${code}`);
  });
  return child;
});

const stop = () => children.forEach((c) => c.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
