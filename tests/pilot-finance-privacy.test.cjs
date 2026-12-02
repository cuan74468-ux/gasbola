const test = require('node:test');
const assert = require('node:assert/strict');
const pilot = require('../pilot/domain.js');

function financialState() {
  const state = pilot.empty();
  for (const [clubId, role, status, clubStatus] of [
    ['playing', 'MEMBER', 'APPROVED', 'APPROVED'],
    ['coaching', 'MATCH_ADMIN', 'APPROVED', 'APPROVED'],
    ['managing', 'TREASURER', 'APPROVED', 'APPROVED'],
    ['owning', 'OWNER', 'APPROVED', 'APPROVED'],
    ['waiting', 'TREASURER', 'PENDING', 'APPROVED'],
    ['inactive', 'OWNER', 'INACTIVE', 'APPROVED'],
    ['suspended', 'OWNER', 'APPROVED', 'SUSPENDED'],
  ]) {
    state.clubs.push({id: clubId, name: clubId, status: clubStatus});
    state.members.push({id: clubId + '-self', uid: 'self', clubId, role, status});
    state.members.push({id: clubId + '-other', uid: 'other', clubId, role: 'MEMBER', status: 'APPROVED'});
    const cycleId = clubId + '-period';
    state.cycles.push({id: cycleId, clubId, start: '2026-12-01', end: '2026-12-31'});
    for (const who of ['self', 'other']) {
      state.dues.push({id: clubId + '-due-' + who, memberId: clubId + '-' + who, clubId, cycleId, amount: 5, paid: false});
    }
    state.cash.push({id: clubId + '-entry', clubId, cycleId, type: 'IN', amount: 5, title: 'Receipt'});
    state.cash.push({id: clubId + '-correction', clubId, cycleId, type: 'OUT', amount: 2, title: 'Private reason'});
  }
  return state;
}

test('club finance exposes personal dues and period totals while respecting each approved club role', () => {
  const state = financialState();
  const before = JSON.stringify(state);
  const view = pilot.view(state, {uid: 'self', name: 'Player'});
  for (const clubId of ['playing', 'coaching']) {
    assert.deepEqual(view.dues.filter(d => d.clubId === clubId).map(d => d.memberId), [clubId + '-self']);
    assert.equal(view.cash.some(d => d.clubId === clubId), false);
    assert.deepEqual(view.cashTotals.filter(d => d.clubId === clubId), [
      {clubId, cycleId: clubId + '-period', income: 5, expense: 2}
    ]);
  }
  for (const clubId of ['owning', 'managing']) {
    assert.equal(view.cash.filter(d => d.clubId === clubId).length, 2);
    assert.equal(view.dues.filter(d => d.clubId === clubId).length, 2);
  }
  for (const clubId of ['waiting', 'inactive', 'suspended']) {
    for (const key of ['cycles','dues','cash','cashTotals']) assert.ok(!view[key].some(d => d.clubId === clubId));
  }
  assert.equal(JSON.stringify(state), before);
  const stranger = pilot.view(state, {uid:'unrelated', name:'Visitor', admin:true});
  for (const key of ['cycles','dues','cash','cashTotals']) assert.deepEqual(stranger[key], []);
});
