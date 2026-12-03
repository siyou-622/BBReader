import test from 'node:test';
import assert from 'node:assert/strict';
import {assignmentDone,mergeAssignmentDetail,applyGradeRows} from '../extension/assignments.js';

test('confirmed Blackboard submissions override an old unchecked local box on every platform',()=>{
  for(const mode of ['browser','macos'])for(const status of ['submitted','graded']){
    assert.equal(assignmentDone({status,localCompleted:false,reminderCompleted:false},mode),true);
  }
  assert.equal(assignmentDone({status:'unknown',localCompleted:false},'browser'),false);
  assert.equal(assignmentDone({status:'unknown',localCompleted:true},'browser'),true);
  assert.equal(assignmentDone({status:'unknown',reminderCompleted:true},'macos'),true);
  assert.equal(assignmentDone({status:'unknown',localCompleted:true},'macos'),false);
});
test('an inconclusive detail page retains prior submission evidence and calendar deadline',()=>{
  const assignment={status:'graded',due:'2026-11-06T15:59:00Z',dueSource:'calendar',statusChecked:10,localCompleted:false};
  mergeAssignmentDetail(assignment,{status:'unknown',due:null,dueRaw:'',description:'new instructions'},20);
  assert.equal(assignment.status,'graded');assert.equal(assignment.statusChecked,10);
  assert.equal(assignment.due,'2026-11-06T15:59:00Z');assert.equal(assignment.dueSource,'calendar');
  assert.equal(assignment.checked,20);assert.equal(assignment.description,'new instructions');
  assert.equal(assignmentDone(assignment,'browser'),true);
});
test('newly established detail dates and submissions update old records without erasing local flags',()=>{
  const assignment={status:'unknown',due:null,localCompleted:false};
  mergeAssignmentDetail(assignment,{status:'submitted',due:'2026-12-05T15:59:00Z'},30);
  assert.equal(assignment.status,'submitted');assert.equal(assignment.statusChecked,30);
  assert.equal(assignment.dueSource,'detail');assert.equal(assignment.localCompleted,false);
});
test('grade title matching tolerates spacing, case and full-width characters',()=>{
  const assignments=[{courseId:'c',id:'a',title:'Ａｓｓｉｇｎｍｅｎｔ\u00a0 3',status:'unknown'},{courseId:'other',id:'a',title:'Assignment 3',status:'unknown'}];
  applyGradeRows(assignments,'c',[{title:'assignment 3 ',status:'submitted'}],40);
  assert.equal(assignments[0].status,'submitted');assert.equal(assignments[0].statusChecked,40);
  assert.equal(assignments[1].status,'unknown');
});
test('assignment-link content IDs disambiguate identical titles and survive renamed grade titles',()=>{
  const assignments=[{courseId:'c',id:'a',title:'Homework',status:'unknown'},{courseId:'c',id:'b',title:'Homework',status:'unknown'}];
  applyGradeRows(assignments,'c',[{id:'b',title:'Renamed homework',status:'graded'}],50);
  assert.equal(assignments[0].status,'unknown');assert.equal(assignments[1].status,'graded');
});
test('ambiguous names, conflicting IDs and duplicate rows never complete unrelated assignments',()=>{
  const assignment={courseId:'c',id:'a',title:'Homework',status:'unknown'};
  applyGradeRows([assignment],'c',[{id:'different',title:'Homework',status:'graded'}],60);
  assert.equal(assignment.status,'unknown');
  applyGradeRows([assignment],'c',[{title:'Homework',status:'submitted'},{title:'Homework',status:'graded'}],60);
  assert.equal(assignment.status,'unknown');
  const other={...assignment,id:'b'};
  applyGradeRows([assignment,other],'c',[{title:'Homework',status:'submitted'}],60);
  assert.equal(assignment.status,'unknown');assert.equal(other.status,'unknown');
});
test('missing or unknown grades cannot erase a known submission',()=>{
  const assignment={courseId:'c',id:'a',title:'Homework',status:'submitted',statusChecked:5};
  for(const rows of [[],[{title:'Homework',status:'unknown'}]])applyGradeRows([assignment],'c',rows,70);
  assert.equal(assignment.status,'submitted');assert.equal(assignment.statusChecked,5);
});
