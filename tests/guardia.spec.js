// El freno automático de Claude Code (.claude/hooks/guardia.py, 27/12/2026) y los agentes y skills del repo.
const { test, expect } = require('@playwright/test');
const { spawnSync, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
function repoEn(rama) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guardia-'));
  execFileSync('git', ['init', '-q', '-b', rama, dir]);
  return dir;
}
const correr = (command, cwd) => spawnSync('python3', [path.join(RAIZ, '.claude/hooks/guardia.py')], { input: JSON.stringify({ tool_input: { command }, cwd }), encoding: 'utf8' });

test('frena lo que publica sin revisar o no tiene vuelta', () => {
  const enRama = repoEn('claude/tarea'), enMain = repoEn('main');
  const casos = [
    ['git push origin main', enRama], ['git push origin HEAD:main', enRama], ['git push origin claude/x:refs/heads/main', enRama],
    ['git push --force origin claude/x', enRama], ['git push -f', enRama], ['git push origin +claude/x', enRama],
    ['git add .', enRama], ['git add -A && git commit -m x', enRama], ['cd js; git add --all', enRama], ['git add .env', enRama], ['git add local/extracto.csv', enRama],
    ['git push', enMain], ['git push -u origin HEAD', enMain], ['git commit -m "algo"', enMain], [`git -C ${enMain} commit -m x`, enRama],
  ];
  for (const [comando, dir] of casos) {
    const r = correr(comando, dir);
    expect(r.status, comando).toBe(2);
    expect(r.stderr, comando).toContain('Frenado');
  }
});

test('deja pasar lo de todos los días', () => {
  const enRama = repoEn('claude/tarea');
  for (const comando of [
    'git push -u origin claude/tarea', 'git push --force-with-lease origin claude/tarea', 'git push', 'git add js/core.js .env.example', 'git commit -m "no uses git add . ni git push --force"',
    'git fetch origin main', 'git merge origin/main', 'npm test', 'echo "git push origin main"', "cat <<'E' > nota.txt\ngit push origin main\nE\ngit status", 'git log main..HEAD', 'comilla " sin cerrar',
  ]) expect(correr(comando, enRama).status, comando).toBe(0);
});

test('los agentes que revisan no pueden editar, y todo agente y skill tiene nombre y descripción', () => {
  const agentes = fs.readdirSync(path.join(RAIZ, '.claude/agents'));
  expect(agentes.length).toBeGreaterThan(0);
  const skills = fs.readdirSync(path.join(RAIZ, '.claude/skills'));
  for (const [archivo, nombre] of [...agentes.map(a => [`agents/${a}`, a.replace('.md', '')]), ...skills.map(s => [`skills/${s}/SKILL.md`, s])]) {
    const cabecera = fs.readFileSync(path.join(RAIZ, '.claude', archivo), 'utf8').split('---')[1];
    expect(cabecera, archivo).toContain(`name: ${nombre}\n`);
    expect(cabecera, archivo).toMatch(/description: \S.{30,}/);
    if (archivo.startsWith('agents/')) {
      expect(/^tools: .*\bEdit\b/m.test(cabecera), archivo).toBe(false);
      expect(/^tools: /m.test(cabecera) || /^disallowedTools: .*\bEdit\b/m.test(cabecera), archivo).toBe(true);
    }
  }
});
