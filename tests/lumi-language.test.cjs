'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

global.TrialumEngine={};
delete require.cache[require.resolve('../js/player-guide.js')];
const guide=require('../js/player-guide.js');

test('pet economy answers use Lumi even when player asks about legacy credits',()=>{
 const answer=guide.answer('How do I earn credits?',{}, {name:'Nova'});
 assert.match(answer,/Lumi/);
 assert.doesNotMatch(answer,/\bcredits?\b/i);
});

test('pet day-pass answer matches current Lumi prices',()=>{
 const answer=guide.answer('How much does a day pass cost?',{}, {name:'Nova'});
 assert.match(answer,/100 Lumi for 1 day/);
 assert.match(answer,/500 Lumi for 7 days/);
 assert.match(answer,/1,000 Lumi for 30 days/);
});
