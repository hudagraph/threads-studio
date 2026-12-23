import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTs } from './helpers.mjs';

test('parseImportedIdeas', async (t) => {
  const { parseImportedIdeas } = await loadTs(t, '/src/utils/ideaImport.ts');
  const parse = (input) => {
    const { formatDetected, items } = parseImportedIdeas(input, []);
    return { formatDetected, items: items.map(({ text, replies }) => ({ text, replies })) };
  };
  const cases = [
    ['structured blocks with replies', '=== IDE ===\nPOST:\nSatu\nREPLY:\nDua\n\n=== IDE 2 ===\n**POST:**\nTiga\n**REPLY 1:** Empat\n**REPLY #2**\nLima', 'structured-md',
      [{ text: 'Satu', replies: ['Dua'] }, { text: 'Tiga', replies: ['Empat', 'Lima'] }]],
    ['CRLF input in a code fence', '```markdown\r\n=== IDE ===\r\nPOST:\r\nSatu\r\nREPLY\r\nDua\r\n```', 'structured-md', [{ text: 'Satu', replies: ['Dua'] }]],
    ['brackets inside an idea', '=== IDE ===\nPOST:\nHemat token [1]', 'structured-md', [{ text: 'Hemat token [1]', replies: [] }]],
    ['quoted array inside an idea', '=== IDE ===\nPOST:\nTulis ["a"] begini', 'structured-md', [{ text: 'Tulis ["a"] begini', replies: [] }]],
    ['"Reply ..." call to action', '=== IDE ===\nPOST:\nTim mana?\nReply di bawah ya', 'structured-md', [{ text: 'Tim mana?\nReply di bawah ya', replies: [] }]],
    ['text starting with "Posting"', 'Posting tiap hari itu capek', 'markdown-fallback', [{ text: 'Posting tiap hari itu capek', replies: [] }]],
    ['stray brackets in free text', 'Baca sumber [1] dulu', 'markdown-fallback', [{ text: 'Baca sumber [1] dulu', replies: [] }]],
    ['JSON', '[{"text":"Satu","replies":["Dua"]},"Tiga"]', 'json', [{ text: 'Satu', replies: ['Dua'] }, { text: 'Tiga', replies: [] }]],
    ['empty input', '  ', 'empty', []],
  ];
  for (const [name, input, formatDetected, items] of cases) {
    await t.test(name, () => assert.deepEqual(parse(input), { formatDetected, items }));
  }
});
