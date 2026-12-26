import test from 'node:test';
import assert from 'node:assert/strict';

import { config } from '../config';

test('Config Loader validates the schema structure', () => {
    assert.ok(config);
    assert.equal(typeof config.PORT, 'number');
    assert.ok(config.DATABASE_URL);
});
