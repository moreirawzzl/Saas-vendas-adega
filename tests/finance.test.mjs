import {test} from 'node:test';import assert from 'node:assert/strict';
import {operatingResult,cashExpected,cashDifference,monthRange} from '../packages/core/src/finance.ts';
test('operating result subtracts cost only once',()=>assert.deepEqual(operatingResult(10000n,6000n,1500n),{gross:4000n,net:2500n}));
test('operating loss',()=>assert.equal(operatingResult(100n,200n,50n).net,-150n));
test('physical cash excludes noncash sales',()=>{assert.equal(cashExpected(5000n,2000n,1000n),6000n);assert.equal(cashDifference(6000n,5900n),-100n)});
test('invalid amounts',()=>{assert.throws(()=>cashExpected(-1n,0n,0n));assert.throws(()=>cashDifference(10n,-1n))});
test('month boundaries',()=>{assert.deepEqual(monthRange('2026-12'),{start:'2026-12-01',end:'2027-01-01'});assert.throws(()=>monthRange('2026-13'))});
