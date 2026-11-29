// Contract test: Forge custom-entity "integer" is 32-bit, so millisecond timestamps
// (e.g. 1796399940000) are rejected with INCORRECT_PROPERTY_TYPE. Every stored epoch-ms
// field must be declared as float. See docs/DEBUG-LESSONS.md (2026-11-29).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';

const manifest = YAML.parse(readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8'));
const INT32_MAX = 2 ** 31 - 1;

test('promises entity stores epoch-ms timestamps as float, not 32-bit integer', () => {
  const entity = manifest.app.storage.entities.find((e) => e.name === 'promises');
  assert.ok(entity, 'promises entity declared');
  for (const field of ['dueAt', 'createdAt', 'updatedAt']) {
    assert.equal(entity.attributes[field]?.type, 'float', `${field} must be float`);
  }
  assert.ok(Date.now() > INT32_MAX, 'sanity: epoch ms overflows int32');
});

test('no entity declares an integer attribute that holds a timestamp', () => {
  // 'promise' is the frozen, unused v1 entity: Forge forbids retyping or removing it.
  for (const e of manifest.app.storage.entities.filter((x) => x.name !== 'promise')) {
    for (const [name, def] of Object.entries(e.attributes)) {
      if (/At$|time|date/i.test(name)) assert.notEqual(def.type, 'integer', `${e.name}.${name}`);
    }
  }
});
