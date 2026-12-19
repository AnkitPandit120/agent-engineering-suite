import {compareScopes} from './compare.mjs';

const common = {
  repository: 'example/reports',
  base: '0123456789abcdef0123456789abcdef01234567',
  confirmed: true
};
const first = {...common, writer: 'A', files: ['src/store.mts', 'tests/date.test.mts']};
const second = {...common, writer: 'B', files: ['src/store.mts', 'docs/export.md']};
console.log(JSON.stringify(compareScopes(first, second), null, 2));
