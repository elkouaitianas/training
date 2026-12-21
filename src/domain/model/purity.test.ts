import { ESLint } from 'eslint';

// TD-04: la regola locale local/domain-boundary blocca gli import vietati in src/domain/**.
async function lint(filePath: string, code: string) {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.filter((m) => m.ruleId === 'local/domain-boundary') ?? [];
}

describe('TD-04: purezza del dominio', () => {
  it('TD-04: profondità 0, import di ../ui/theme -> 1 errore', async () => {
    expect(await lint('src/domain/x.ts', "import '../ui/theme';\n")).toHaveLength(1);
  });

  it('TD-04: profondità 2, import di ../../model -> 0 errori', async () => {
    expect(await lint('src/domain/engine/sub/x.ts', "import '../../model';\n")).toHaveLength(0);
  });

  it('TD-04: profondità 2, import di ../../../ui -> 1 errore', async () => {
    expect(await lint('src/domain/engine/sub/x.ts', "import '../../../ui';\n")).toHaveLength(1);
  });

  it('TD-04: profondità 6, import di react -> 1 errore', async () => {
    const file = 'src/domain/a/b/c/d/e/f/x.ts';
    expect(await lint(file, "import { useState } from 'react';\n")).toHaveLength(1);
  });

  it('TD-04: profondità 6, import con sette ../ -> 1 errore', async () => {
    const file = 'src/domain/a/b/c/d/e/f/x.ts';
    expect(await lint(file, `import '${'../'.repeat(7)}ui';\n`)).toHaveLength(1);
  });

  it('TD-04: percorso ./../ui/theme -> 1 errore', async () => {
    expect(await lint('src/domain/x.ts', "import './../ui/theme';\n")).toHaveLength(1);
  });

  it('TD-04: export * from ../ui -> 1 errore', async () => {
    expect(await lint('src/domain/x.ts', "export * from '../ui';\n")).toHaveLength(1);
  });

  it('TD-04: import dinamico di ../ui -> 1 errore', async () => {
    expect(await lint('src/domain/x.ts', "void import('../ui');\n")).toHaveLength(1);
  });

  it('TD-04: import ../engine da src/domain/model -> 0 errori', async () => {
    expect(await lint('src/domain/model/x.ts', "import '../engine';\n")).toHaveLength(0);
  });
});
