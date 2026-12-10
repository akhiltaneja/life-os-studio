import assert from 'node:assert/strict';
import { test } from 'node:test';
import { financeRequestPolicy } from '../lib/finance-gateway.mjs';

const check = (method, path, query = '') => financeRequestPolicy(method, path.split('/'), new URLSearchParams(query));
test('allows Finance workflows, including balances, grouped records and card icons', () => {
  assert.equal(check('GET', 'rest/v1/transactions', 'select=*,+account:accounts(*)'), 200);
  assert.equal(check('PATCH', 'rest/v1/accounts', 'id=eq.example'), 200);
  assert.equal(check('POST', 'rest/v1/transfers'), 200);
  assert.equal(check('GET', 'storage/v1/object/authenticated/icons/example.png'), 200);
});
test('does not forward unrelated services, expansion queries, or multi-row edits', () => {
  assert.equal(check('GET', 'auth/v1/user'), 404);
  assert.equal(check('POST', 'rest/v1/rpc/other_function'), 404);
  assert.equal(check('GET', 'rest/v1/lifeos_studio_workspaces'), 404);
  assert.equal(check('GET', 'rest/v1/transactions', 'select=*,account:accounts(*,other(*))'), 400);
  assert.equal(check('DELETE', 'rest/v1/accounts', 'id=not.eq.example'), 400);
  assert.equal(check('PATCH', 'rest/v1/accounts', 'id=eq.a&id=eq.b'), 400);
  assert.equal(check('GET', 'storage/v1/object/authenticated/icons/example.svg'), 404);
});
