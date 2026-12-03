// Blackboard evidence and the user's local checklist are separate. An unchecked
// local box must never override an actual submission or grade from Blackboard.
export const confirmedSubmission = status => ['submitted','graded'].includes(status);
export function assignmentDone(assignment, mode) {
  return confirmedSubmission(assignment.status) || (mode==='macos' ? assignment.reminderCompleted===true : assignment.localCompleted===true);
}
export const assignmentTitle = value => String(value||'').normalize('NFKC').replace(/\s+/gu,' ').trim().toLowerCase();

export function mergeAssignmentDetail(assignment, detail, checked) {
  const status=confirmedSubmission(detail.status)?detail.status:assignment.status||'unknown';
  // A missing date/status means the page did not establish it, not that a prior
  // submission disappeared. In particular, retain calendar deadlines on old work.
  const due=detail.due||assignment.due||null;
  Object.assign(assignment,detail,{due,status,checked,dueSource:detail.due?'detail':assignment.dueSource});
  if(confirmedSubmission(detail.status))assignment.statusChecked=checked;
}

export function applyGradeRows(assignments, courseId, rows, checked) {
  const course=assignments.filter(a=>a.courseId===courseId);
  for(const assignment of course){
    // Only content_id from a real assignment link is comparable to assignment.id.
    // A grade-column ID is a different Blackboard identifier.
    let matches=rows.filter(row=>row.id&&row.id===assignment.id);
    if(!matches.length){
      const title=assignmentTitle(assignment.title);
      if(!title||course.filter(a=>assignmentTitle(a.title)===title).length!==1)continue;
      matches=rows.filter(row=>!row.id&&assignmentTitle(row.title)===title);
    }
    if(matches.length===1&&confirmedSubmission(matches[0].status)){
      assignment.status=matches[0].status;assignment.statusChecked=checked;
    }
  }
}
