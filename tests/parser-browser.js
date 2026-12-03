import {parseHTML} from '../extension/parser.js';
const check=(value,message)=>{if(!value)throw new Error(message);};
try {
  const url='https://bb.sustech.edu.cn/webapps/blackboard/content/listContent.jsp?course_id=_1_1&content_id=_2_1';
  const parsed=parseHTML(`<div id="content"><ul id="content_listContainer"><li id="contentListItem:_3_1"><h3><a href="/webapps/assignment/uploadAssignment?content_id=_3_1&course_id=_1_1&mode=view">Homework</a></h3><a href="/bbcswebdav/pid-3-dt-content-rid-99_1/xid-99_1">作业.pdf</a><div class="vtbegenerated">A &amp; B</div></li><a href="https://evil.test/bbcswebdav/secret">bad</a></ul></div>`,url,'content');
  check(parsed.valid,'valid content');check(parsed.files.length===1,'same-origin attachments');check(parsed.assignments[0].id==='_3_1','stable assignment ID');check(parsed.notes[0].body==='A & B','plain-text notes');
  const folders=parseHTML(`<div id="content"><ul id="content_listContainer"><a href="${url}#"></a><a href="?course_id=_1_1&content_id=_4_1#">Folder</a><a href="?content_id=_4_1&course_id=_1_1&mode=reset">Folder</a></ul></div>`,url,'content');
  check(folders.pages.length===1 && folders.pages[0].id==='_4_1','self links excluded and folders deduplicated');
  const launcher=parseHTML('<div id="courseMenuPalette_contents"><a href="/webapps/blackboard/content/listContent.jsp?course_id=_1_1&amp;content_id=_2_1">Lectures</a><a href="/webapps/blackboard/content/listContent.jsp?course_id=_9_1&amp;content_id=_3_1">Other course</a></div>','https://bb.sustech.edu.cn/webapps/blackboard/execute/launcher?type=Course&id=_1_1&url=','course');
  check(launcher.pages.length===1&&launcher.courseId==='_1_1','direct launcher keeps course context and excludes other courses');
  const detail=parseHTML('<div id="content"><div class="field">Due Date Sunday, September 27, 2026 11:59 PM Points Possible 100</div><button>Submit</button></div>',url,'detail');
  check(detail.due==='2026-09-27T15:59:00.000Z','exact deadline');check(detail.status==='unknown','upload form does not prove unsubmitted');
  const grades=parseHTML('<div id="grades_wrapper"><div class="submitted_item_row"><div class="cell gradable"><span id="_123_1">Homework</span><div>Due: Sep 27, 2026</div></div><div class="cell activity timestamp">Submitted</div></div></div>',url,'grades');
  check(grades[0].title==='Homework'&&grades[0].status==='submitted','Blackboard grade-row title/status');
  const draft=parseHTML('<div id="content">Review Submission History Submission Date Draft</div>',url,'detail');check(draft.status==='unknown','draft is not submitted');
  const detailCases=[
    ['<dl><dt>提交状态：</dt><dd>已提交，等待评分</dd></dl>','submitted'],
    ['<dl><dt>Grading Status:</dt><dd aria-label="Needs Grading"></dd></dl>','submitted'],
    ['<div class="submissionStatus">Submitted (Not Graded)</div>','submitted'],
    ['<div class="submissionStatus">Not Submitted</div>','unknown'],
    ['<div class="submissionStatus">未提交</div>','unknown'],
    ['<div class="submissionStatus">Not Graded</div>','unknown'],
    ['<div class="submissionStatus">Draft</div>','unknown'],
    ['<div>Submission Date</div><div>Due Date December 3, 2026 11:59 PM</div>','unknown'],
    ['<div>提交日期：2026年12月3日 10:00</div>','submitted'],
    ['<div>Submission Date: Thursday, December 3, 2026 10:00 AM</div>','submitted'],
    ['<table><tr><td>Submission Date December 3, 2026</td><td>Submitted</td></tr><tr><td>Submission Date December 2, 2026</td><td>Draft</td></tr></table>','submitted'],
    ['<table><tr><td>Submission Date December 2, 2026</td><td>Draft</td></tr></table>','unknown']
  ];
  for(const [body,status] of detailCases)check(parseHTML(`<div id="content">${body}</div>`,url,'detail').status===status,`detail submission evidence: ${body}`);
  const gradeURL='https://bb.sustech.edu.cn/webapps/bb-mygrades-BBLEARN/myGrades?course_id=_1_1';
  const gradeRows=parseHTML(`<div id="grades_wrapper"><section>
    <div class="gradable_item_row"><div class="gradable"><a href="/webapps/assignment/uploadAssignment?course_id=_1_1&amp;content_id=_3_1">Assignment 3</a></div><div class="gradeStatus"><img alt="Needs Grading"></div></div>
    <div class="gradeRow"><div class="gradable"><span id="_999_1">Assignment 4</span></div><div class="gradeStatus"><span title="已提交"></span></div></div>
    <div class="gradeRow"><div class="name">Assignment 5</div><div class="gradeStatus">Not Submitted</div></div>
    <div class="gradeRow"><div class="name">Assignment 6</div><div class="lastActivity">Not Graded</div></div>
    <div class="gradeRow"><div class="name">Assignment 7</div><div class="grade">0 / 100</div></div>
  </section></div>`,gradeURL,'grades');
  check(gradeRows.length===5,'nested grade wrappers do not drop or duplicate rows');
  check(gradeRows[0].status==='submitted'&&gradeRows[0].id==='_3_1','status icons and stable assignment links');
  check(gradeRows[1].status==='submitted'&&!gradeRows[1].id,'localized tooltip accepted; grade column ID is not content ID');
  check(gradeRows[2].status==='unknown'&&gradeRows[3].status==='unknown','negative labels do not imply submitted or graded');
  check(gradeRows[4].status==='graded','zero is a real grade');
  let failed=false;try{parseHTML('<form id="fm1"><input type="password"></form>',url,'content');}catch{failed=true;}check(failed,'login page rejected');
  const enrollments=parseHTML(`<table id="termDisplay_table_jsListTermDisplay"><tbody><tr id="termDisplay_table_jsListTermDisplay_row:_58_1"><th>2026秋（Fall 2026）</th><td id="miniListElement-termduration:row_0">从 2026年7月10日 至 2027年3月1日</td><td><input type="checkbox" name="amc.showterm._58_1"></td></tr></tbody></table><table id="blockAttributes_table_jsListFULL_Student_123_1"><tbody><tr id="blockAttributes_table_jsListFULL_Student_123_1_row:_42_1"><th><strong>CS100-2026FA: Hidden current course</strong></th><td><input type="checkbox" name="amc.showcourse._42_1"></td></tr></tbody></table>`,url,'enrollments');
  check(enrollments.courses.length===1&&enrollments.courses[0].id==='_42_1'&&enrollments.courses[0].code==='CS100-2026FA','hidden enrollment retained regardless of checkboxes');
  check(enrollments.terms[0].duration==='从 2026年7月10日 至 2027年3月1日','school term dates');
  let incomplete=false;try{parseHTML('<div>partial</div>',url,'enrollments');}catch{incomplete=true;}check(incomplete,'incomplete enrollment page rejected');
  const grouped=parseHTML(`<div id="content_listContainer"><li id="contentListItem:_10_1"><h3>-- Lab 1</h3><a href="/bbcswebdav/xid-100_1">One</a><a href="/bbcswebdav/xid-100_1">Duplicate link</a><a href="/bbcswebdav/xid-101_1">Two</a></li><li id="contentListItem:_11_1"><h3>Single</h3><a href="/bbcswebdav/xid-102_1">Three</a><a href="/bbcswebdav/xid-102_1">Same file</a></li><li id="contentListItem:_12_1"><h3>Empty</h3></li></div>`,url,'content');
  check(grouped.files.length===3,'duplicate attachment links counted once');
  check(grouped.files.filter(f=>f.itemFolder==='-- Lab 1').length===2,'multiple files share item folder');
  check(grouped.files.find(f=>f.id==='102_1').itemFolder===null,'one file stays in current folder');
  const dates=parseHTML('<div id="content_listContainer"><li id="contentListItem:_1_1"><a href="/bbcswebdav/xid-1_1">Upload.pdf</a><span>上传时间：2026年10月8日 14:30</span></li><li id="contentListItem:_2_1"><a href="/bbcswebdav/xid-2_1">Due.pdf</a><span>Due Date October 9, 2026 11:59 PM</span><time datetime="2026-10-09T23:59:00+08:00">Deadline</time></li><li id="contentListItem:_3_1"><a href="/bbcswebdav/xid-3_1" data-uploaded-at="2026-10-08T14:30:00+08:00">Attribute.pdf</a></li><li id="contentListItem:_4_1"><a href="/bbcswebdav/xid-4_1">English.pdf</a><p>Uploaded on: October 8, 2026 2:30 PM</p></li></div>',url,'content');
  check(dates.files[0].uploadedTime==='2026年10月8日 14:30','labelled upload date extracted');
  check(!dates.files[1].uploadedTime,'deadline and generic time never become upload dates');
  check(dates.files[2].uploadedTime==='2026-10-08T14:30:00+08:00','attachment upload attribute extracted');
  check(dates.files[3].uploadedTime==='October 8, 2026 2:30 PM','English upload label extracted');
  const identity=parseHTML('<a href="/webapps/blackboard/execute/launcher?type=PersonalInfo&amp;id=_42_1&amp;url=">Profile</a>',url,'identity');check(identity.userId==='_42_1','stable user ID');
  let noIdentity=false;try{parseHTML('<a href="https://other.test/webapps/blackboard/execute/launcher?type=PersonalInfo&amp;id=_42_1">Wrong site</a>',url,'identity');}catch{noIdentity=true;}check(noIdentity,'unverified identity rejected');
  document.querySelector('#result').textContent='PASS — parser: content, attachments, stable IDs, text, deadline, submission uncertainty, login, hidden enrollments, school terms, item folders, account identity';
}catch(e){document.querySelector('#result').textContent='FAIL — '+e.stack;}
