import { ESLint } from 'eslint';

// TD-04: la regola locale local/domain-boundary blocca gli import vietati in src/domain/**.
const RULE = 'local/domain-boundary';

async function lint(filePath: string, code: string) {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.filter((m) => m.ruleId === RULE) ?? [];
}

async function expectOne(
  filePath: string,
  code: string,
  messageId: 'out' | 'react' | 'alias' | 'tsx',
  spec?: string,
) {
  const errors = await lint(filePath, code);
  expect(errors).toHaveLength(1);
  const [e] = errors;
  expect(e?.ruleId).toBe(RULE);
  expect(e?.messageId).toBe(messageId);
  expect(e?.message).toContain('TD-04');
  if (spec !== undefined) expect(e?.message).toContain(`"${spec}"`);
}

const DEEP = 'src/domain/a/b/c/d/e/f/x.ts';

describe('TD-04: purezza del dominio', () => {
  it('TD-04: profondità 0, import di ../ui/theme -> errore out', async () => {
    await expectOne('src/domain/x.ts', "import '../ui/theme';\n", 'out', '../ui/theme');
  });

  it('TD-04: profondità 2, import di ../../model -> 0 errori', async () => {
    expect(await lint('src/domain/engine/sub/x.ts', "import '../../model';\n")).toHaveLength(0);
  });

  it('TD-04: profondità 2, import di ../../../ui -> errore out', async () => {
    await expectOne('src/domain/engine/sub/x.ts', "import '../../../ui';\n", 'out', '../../../ui');
  });

  it('TD-04: profondità 6, import di react -> errore react', async () => {
    await expectOne(DEEP, "import { useState } from 'react';\n", 'react', 'react');
  });

  it('TD-04: profondità 1, import di react -> errore react', async () => {
    await expectOne('src/domain/model/x.ts', "import 'react';\n", 'react', 'react');
  });

  it('TD-04: profondità 6, import con sette ../ -> errore out', async () => {
    const spec = `${'../'.repeat(7)}ui`;
    await expectOne(DEEP, `import '${spec}';\n`, 'out', spec);
  });

  it('TD-04: percorso ./../ui/theme -> errore out', async () => {
    await expectOne('src/domain/x.ts', "import './../ui/theme';\n", 'out', './../ui/theme');
  });

  it('TD-04: export * from ../ui -> errore out', async () => {
    await expectOne('src/domain/x.ts', "export * from '../ui';\n", 'out', '../ui');
  });

  it("TD-04: export { a } from '../ui' -> errore out", async () => {
    await expectOne('src/domain/x.ts', "export { a } from '../ui';\n", 'out', '../ui');
  });

  it('TD-04: import dinamico di ../ui -> errore out', async () => {
    await expectOne('src/domain/x.ts', "void import('../ui');\n", 'out', '../ui');
  });

  it('TD-04: import dinamico con template literal senza espressioni -> errore out', async () => {
    await expectOne('src/domain/x.ts', 'void import(`../ui`);\n', 'out', '../ui');
  });

  it('TD-04: alias @/ui -> errore alias', async () => {
    await expectOne('src/domain/x.ts', "import '@/ui';\n", 'alias', '@/ui');
  });

  it('TD-04: alias src/ui -> errore alias', async () => {
    await expectOne('src/domain/x.ts', "import 'src/ui';\n", 'alias', 'src/ui');
  });

  it('TD-04: percorso assoluto -> errore alias', async () => {
    await expectOne('src/domain/x.ts', "import '/abs/ui';\n", 'alias', '/abs/ui');
  });

  it('TD-04: react-dom/client -> errore react', async () => {
    await expectOne('src/domain/x.ts', "import 'react-dom/client';\n", 'react', 'react-dom/client');
  });

  it('TD-04: react/jsx-runtime -> errore react', async () => {
    await expectOne(
      'src/domain/x.ts',
      "import 'react/jsx-runtime';\n",
      'react',
      'react/jsx-runtime',
    );
  });

  it('TD-04: un file .tsx in src/domain -> errore tsx, anche senza import', async () => {
    await expectOne('src/domain/x.tsx', 'export const a = 1;\n', 'tsx');
  });

  it('TD-04: un pacchetto npm ammesso -> 0 errori', async () => {
    expect(await lint('src/domain/x.ts', "import 'fast-check';\n")).toHaveLength(0);
  });

  it('TD-04: import ../engine da src/domain/model -> 0 errori', async () => {
    expect(await lint('src/domain/model/x.ts', "import '../engine';\n")).toHaveLength(0);
  });
});
