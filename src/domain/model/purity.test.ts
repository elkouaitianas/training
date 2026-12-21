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

  it('vieta a src/domain/<cartella> di importare moduli fuori dal dominio', async () => {
    const errors = await lint('src/domain/model/x.ts', "import '../../ui/theme';\n");
    expect(errors).toHaveLength(1);
  });

  it('vieta a un file direttamente in src/domain di importare moduli fuori dal dominio', async () => {
    const errors = await lint('src/domain/x.ts', "import '../ui/theme';\n");
    expect(errors).toHaveLength(1);
  });

  it('vieta a un file profondo di importare moduli fuori dal dominio', async () => {
    const errors = await lint('src/domain/engine/sub/x.ts', "import '../../../ui';\n");
    expect(errors).toHaveLength(1);
  });

  it('ammette import tra sottocartelle del dominio', async () => {
    const errors = await lint('src/domain/model/x.ts', "import '../engine';\n");
    expect(errors).toHaveLength(0);
  });

  it('ammette import interni al dominio da un file profondo', async () => {
    const errors = await lint('src/domain/engine/sub/x.ts', "import '../../model';\n");
    expect(errors).toHaveLength(0);
  });
});
