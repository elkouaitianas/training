import { ESLint } from 'eslint';

// TD-04: la regola ESLint blocca gli import vietati nei file di src/domain/**.
async function lint(filePath: string, code: string) {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.filter((m) => m.ruleId === 'no-restricted-imports') ?? [];
}

describe('TD-04: purezza del dominio', () => {
  it('vieta a src/domain di importare react', async () => {
    const errors = await lint('src/domain/model/x.ts', "import { useState } from 'react';\n");
    expect(errors).toHaveLength(1);
  });

  it('vieta a src/domain di importare moduli fuori dal dominio', async () => {
    const errors = await lint('src/domain/model/x.ts', "import '../../ui/theme';\n");
    expect(errors).toHaveLength(1);
  });

  it('ammette import dentro src/domain', async () => {
    const errors = await lint('src/domain/model/x.ts', "import './purity.test';\n");
    expect(errors).toHaveLength(0);
  });
});
