import assert from 'node:assert/strict'
import {priceChange} from '../../src/lib/priceChange.ts'
const base={amount:100,currency:'INR',frequency:'monthly',plan:'paid'}
const compare=patch=>priceChange(base,{...base,amount:125,...patch})
assert.deepEqual(compare({}),{amount:25,direction:'Increase',percent:25})
assert.deepEqual(compare({amount:99.9}),{amount:0.1,direction:'Decrease',percent:0.1})
for(const patch of [{amount:null},{amount:100},{currency:'USD'},{frequency:'yearly'},{plan:'trial'}])assert.equal(compare(patch),undefined)
assert.equal(priceChange({...base,amount:0},base).percent,null)
console.log('PASS price comparison and incompatible plans')
