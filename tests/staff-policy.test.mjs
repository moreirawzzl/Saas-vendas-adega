import {test} from 'node:test';import assert from 'node:assert/strict';import {staffAllows} from '../packages/auth/src/staff-policy.ts';
const seller={role:'seller',active:true,canSell:true,canViewOwnSales:false};
test('seller permissions are explicit and independent',()=>{assert.equal(staffAllows(seller,'sell'),true);assert.equal(staffAllows(seller,'own-sales'),false);assert.equal(staffAllows(seller,'owner'),false);assert.equal(staffAllows({...seller,canSell:false,canViewOwnSales:true},'own-sales'),true)});
test('inactive staff and unknown roles denied',()=>{for(const action of ['sell','own-sales','owner']){assert.equal(staffAllows({...seller,active:false},action),false);assert.equal(staffAllows({...seller,role:'admin'},action),false)}});
