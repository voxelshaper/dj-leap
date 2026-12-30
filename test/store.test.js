import assert from 'node:assert/strict';
import { test } from 'node:test';
import reducer, { heldChanged, objectChanged, objectSelected, objectsReset } from '../src/store/objects.js';

const after = (...actions) => actions.reduce(reducer, undefined);
const start = after({ type: 'start' });

test('grabbing an object selects it in the panel, and letting go keeps it selected', () => {
  const grabbed = after(heldChanged(['cube']));
  assert.equal(grabbed.selected, 'cube');
  assert.equal(reducer(grabbed, heldChanged([])).selected, 'cube');
});

test('letting go of one object does not steal the selection', () => {
  const state = after(heldChanged(['cube', 'ring']), objectSelected('record'), heldChanged(['cube']));
  assert.equal(state.selected, 'record');
});

test('reset restores every object and tells the scene to put them back', () => {
  const state = after(objectChanged({ id: 'ring', size: 1.5, color: '#ff0000' }), objectsReset());
  assert.deepEqual(state.items, start.items);
  assert.equal(state.resets, start.resets + 1);
});
