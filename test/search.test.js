import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, buildIndex, search } from '../lib/search.js';

const index = buildIndex(parseCSV(`company_number,name,old_name,state,incorporated,status,paid_up_capital_inr
U63241UP2023PTC100000,Chandika Textiles Private Limited,,Uttar Pradesh,2023-07-22,Strike Off,14200000
U39395MH1999PTC101781,Chandika Textiles India Private Limited,,Maharashtra,1999-12-16,Active,10700000
U91543WB1991PTC100411,Quillon Agro India Private Limited,Everline Foods Pvt Ltd,West Bengal,1991-10-04,Active,47400000
U33447KL1989PTC101507,Bluepeak Software India Private Limited,,Kerala,1989-04-20,Active,44600000
`));
const first = q => search(index, { q }).results[0]?.company_number;

test('spelling mistakes', () => assert.equal(first('chandka textles'), 'U63241UP2023PTC100000'));
test('extra space and short suffix', () => assert.equal(first('blue peak sofware pvt ltd'), 'U33447KL1989PTC101507'));
test('old name', () => assert.equal(first('everline foods'), 'U91543WB1991PTC100411'));
test('company number', () => assert.equal(first('u39395mh1999ptc101781'), 'U39395MH1999PTC101781'));
test('no match', () => assert.equal(search(index, { q: 'zzzzqqq' }).total, 0));
test('filters report hidden matches', () => {
  const r = search(index, { q: 'chandika', state: 'Kerala' });
  assert.deepEqual([r.total, r.totalWithoutFilters], [0, 2]);
});
