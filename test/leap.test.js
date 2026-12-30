import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LeapSource, LibraryNotFoundError, libraryCandidates } from '../server/leap.js';

test('looks for LeapC where the Ultraleap installers put it', () => {
  assert.deepEqual(libraryCandidates('win32', { ProgramFiles: 'D:\\Apps' }), [
    'D:\\Apps\\Ultraleap\\LeapSDK\\lib\\x64\\LeapC.dll',
  ]);
  assert.equal(
    libraryCandidates('darwin', {})[0],
    '/Applications/Ultraleap Hand Tracking.app/Contents/LeapSDK/lib/libLeapC.dylib',
  );
  assert.deepEqual(libraryCandidates('win32', { LEAPC_PATH: 'X:\\LeapC.dll' }), ['X:\\LeapC.dll']);
});

test('says which files are missing when the Ultraleap software is not installed', () => {
  assert.throws(() => new LeapSource(['/nowhere/LeapC.dll']), (error) => {
    assert.ok(error instanceof LibraryNotFoundError);
    assert.match(error.message, /\/nowhere\/LeapC\.dll/);
    return true;
  });
});
