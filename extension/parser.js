import {parseEnrollments} from './courses.js';
import { bbURL, parseDue, ORIGIN } from './core.js';
const text = e => (e?.textContent || '').replace(/\s+/g, ' ').trim();
const links = e => [...(e?.querySelectorAll('a[href]') || [])];
function fieldText(element){
  if(!element)return '';
  const walker=element.ownerDocument.createTreeWalker(element,4),parts=[];
  for(let node=walker.nextNode();node;node=walker.nextNode())parts.push(node.textContent);
  return parts.join(' ').replace(/\s+/g,' ').trim();
}
function submissionStatus(value){
  const raw=String(value||'').replace(/\s+/g,' ').trim();
  const notSubmitted=/\b(?:not\s+(?:yet\s+)?submitted|unsubmitted|draft|in progress)\b|未提交|尚未提交|草稿|进行中/i.test(raw);
  if(notSubmitted)return 'unknown';
  const notGraded=/\b(?:not\s+(?:yet\s+)?graded|ungraded)\b|未评分|尚未评分|未评阅/i.test(raw);
  if(!notGraded&&/\bgraded\b|已评分|已评阅|已批改/i.test(raw))return 'graded';
  return /\bsubmitted\b|\b(?:needs?|awaiting|pending) grading\b|已提交|需要评分|需评分|待评分|等待评分|待批改|需要评阅/i.test(raw)?'submitted':'unknown';
}
function statusText(element){
  if(!element)return '';
  return [fieldText(element),...[element,...element.querySelectorAll('[alt],[title],[aria-label]')].flatMap(e=>[e.getAttribute('alt'),e.getAttribute('title'),e.getAttribute('aria-label')].filter(Boolean))].join(' ');
}
function detailStatus(main){
  const statuses=[...main.querySelectorAll('.submissionStatus,.submission-status,#submissionStatus,.gradeStatus,[data-submission-status]')].map(e=>submissionStatus(`${statusText(e)} ${e.getAttribute('data-submission-status')||''}`));
  if(statuses.includes('graded'))return 'graded';
  if(statuses.includes('submitted'))return 'submitted';
  for(const label of main.querySelectorAll('dt,th,td,.label,.detailsLabel')){
    if(!/^(?:Submission Status|Grading Status|Status|提交状态|评分状态|状态)\s*[:：]?$/i.test(text(label)))continue;
    const status=submissionStatus(statusText(label.nextElementSibling));
    if(status!=='unknown')return status;
  }
  // Empty history headings and upload/draft forms do not prove submission.
  // Require a date immediately following the submission-date label. Prefer a
  // single attempt/field so another attempt's draft does not hide a valid one.
  const date=/(?:Submission Date|Date Submitted|提交日期|提交时间)\s*[:：]?\s*(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+)?(?:20\d{2}\s*[-/年]\s*\d{1,2}\s*[-/月]\s*\d{1,2}|(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s+20\d{2})/i;
  const fields=[...main.querySelectorAll('tr,.field,.submissionReceipt,.submissionDetails,dl'),main].filter(e=>date.test(fieldText(e)));
  return fields.some(e=>!fields.some(child=>child!==e&&e.contains(child))&&!/\bdraft\b|草稿/i.test(fieldText(e)))?'submitted':'unknown';
}
// Only explicitly labelled upload dates. A due date, generic <time>, or HTTP
// Last-Modified is not proof of when a teacher uploaded an attachment.
function uploadedTime(attachment,item){
  const valid=value=>value&&/20\d{2}/.test(value)?value.replace(/\s+/g,' ').trim().slice(0,150):null;
  const explicit=attachment.getAttribute('data-uploaded-at')||item?.getAttribute('data-uploaded-at');
  if(valid(explicit))return valid(explicit);
  for(const element of item?.querySelectorAll('.uploadDate,.uploadedDate,.upload-date,[data-uploaded-at],time,p,span,td,dd,.detailsLabel,.detailsValue')||[]){
    const attribute=element.getAttribute('data-uploaded-at');
    if(valid(attribute))return valid(attribute);
    const raw=text(element),label=element.getAttribute('aria-label')||element.getAttribute('data-label')||'';
    const match=raw.match(/(?:上传时间|上传日期|Uploaded(?:\s+(?:on|at|date))?|Upload Date)\s*[:：]?\s*(.{1,150})/i);
    const semantic=element.matches('.uploadDate,.uploadedDate,.upload-date')||/上传|\bupload(?:ed)?\b/i.test(label);
    const value=match?.[1]||(semantic?(element.getAttribute('datetime')||raw):null);
    if(valid(value))return valid(value);
  }
  return null;
}
export function parseHTML(html, url, kind) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (!bbURL(url) || /\/webapps\/login|\/cas\/login/.test(url) || doc.querySelector('#loginForm,#fm1,input[type=password]')) throw new Error('需要重新登录 Blackboard');
  if(kind==='enrollments')return parseEnrollments(doc);
  if(kind==='identity'){
    const ids=[...new Set([...doc.querySelectorAll('a[href]')].flatMap(a=>{
      const u=bbURL(a.getAttribute('href'),url),id=u?.searchParams.get('id');
      return u?.pathname==='/webapps/blackboard/execute/launcher'&&u.searchParams.get('type')==='PersonalInfo'&&/^_\d+_\d+$/.test(id)?[id]:[];
    }))];
    if(ids.length!==1)throw new Error('无法确认 Blackboard 账户标识，已保留旧数据');
    return {userId:ids[0]};
  }
  doc.querySelectorAll('script,style,textarea,input').forEach(e => e.remove());
  const main = doc.querySelector('#content') || doc.body;
  const href = a => bbURL(a.getAttribute('href'), url)?.href;
  const context=bbURL(url);
  // Some launchers serve the menu directly instead of redirecting to courseMain.
  const courseId = context?.searchParams.get('course_id') || (kind==='course'&&context?.pathname==='/webapps/blackboard/execute/launcher'&&context.searchParams.get('type')==='Course'&&/^_\d+_\d+$/.test(context.searchParams.get('id')||'')?context.searchParams.get('id'):null);
  if (kind === 'detail') {
    const raw = fieldText(main);
    const dueRaw = raw.match(/(?:Due Date|截止日期|到期日期|截止时间)\s*(.{0,130}?)(?=Points Possible|可能得分|满分|Assignment Submission|作业提交|$)/i)?.[1] || '';
    const due = parseDue(dueRaw);
    const info = main.querySelector('#assignmentInfo') || main.querySelector('.field');
    return { due, dueRaw: dueRaw.slice(0,150), status: detailStatus(main), description: text(info).slice(0,2500) };
  }
  if (kind === 'grades') {
    const rows=[...doc.querySelectorAll('#grades_wrapper > *,#grades_wrapper .graded_item_row,#grades_wrapper .submitted_item_row,#grades_wrapper .gradable_item_row,.gradeRow')];
    return rows.filter(row=>!rows.some(child=>child!==row&&row.contains(child)&&child.querySelector('.gradable,.name,.itemName'))).map(row => {
      const title = text(row.querySelector('.gradable > span[id],.gradable > a,.gradable .itemName,.name,.itemName'));
      const statuses=[...row.querySelectorAll('.activity,.lastActivity,.gradeStatus,.submissionStatus')].map(e=>submissionStatus(statusText(e)));
      const grade=text(row.querySelector('.grade .gradeValue,.grade .value,.grade'));
      const status=row.classList.contains('graded_item_row')||statuses.includes('graded')||/^\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?\s*%?$/.test(grade)?'graded':row.classList.contains('submitted_item_row')||statuses.includes('submitted')?'submitted':'unknown';
      const ids=[...new Set(links(row).flatMap(a=>{
        const u=bbURL(a.getAttribute('href'),url);
        if(u?.pathname!=='/webapps/assignment/uploadAssignment'||u.searchParams.get('course_id')!==courseId)return [];
        const id=u.searchParams.get('content_id');return /^_\d+_\d+$/.test(id||'')?[id]:[];
      }))];
      return {title,status,...(ids.length===1?{id:ids[0]}:{})};
    }).filter(x => x.title);
  }
  const menu = doc.querySelector('#courseMenuPalette_contents');
  const currentContent = bbURL(url)?.searchParams.get('content_id');
  const pages = [...new Map(links(kind === 'course' ? (menu || main) : main).flatMap(a => {
    const u = bbURL(href(a));
    if (!u || !/\/listContent(?:Editable)?\.jsp$/.test(u.pathname) || u.searchParams.get('course_id') !== courseId) return [];
    const id=u.searchParams.get('content_id');
    if(!id || id===currentContent)return [];
    u.hash='';u.search=new URLSearchParams({course_id:courseId,content_id:id,mode:'reset'});
    return [[id,{ url: u.href, id, title: text(a) || text(a.closest('[id^="contentListItem:"]')?.querySelector('h3')) || '课程内容' }]];
  })).values()];
  let files = links(main).flatMap(a => {
    const u = bbURL(href(a)); if (!u?.pathname.startsWith('/bbcswebdav/')) return [];
    const item = a.closest('[id^="contentListItem:"]');
    const uploaded=uploadedTime(a,item);
    return [{ url: u.href, id: u.pathname.match(/(?:rid-|xid-)([\d_]+)/)?.[1] || u.pathname,
      name: text(a), item: text(item?.querySelector('h3')), contentId: item?.id.split(':')[1] || '',...(uploaded?{uploadedTime:uploaded}:{}) }];
  });
  files=[...new Map(files.map(f=>[`${f.contentId}:${f.id}`,f])).values()];
  const itemFiles=new Map();
  for(const f of files)if(f.contentId)itemFiles.set(f.contentId,(itemFiles.get(f.contentId)||0)+1);
  files=files.map(f=>({...f,itemFolder:f.contentId&&itemFiles.get(f.contentId)>1?(f.item||`内容 ${f.contentId}`):null}));
  const assignments = links(main).flatMap(a => {
    const u = bbURL(href(a)); if (u?.pathname !== '/webapps/assignment/uploadAssignment') return [];
    if (u.searchParams.get('course_id') !== courseId) return [];
    return [{ id: u.searchParams.get('content_id'), title: text(a), url: u.href, status: 'unknown', due: null }];
  });
  const notes = [...main.querySelectorAll('[id^="contentListItem:"]')].map(e => ({
    title: text(e.querySelector('h3')), body: text(e.querySelector('.vtbegenerated')), id: e.id.split(':')[1],
    links: links(e).map(a => ({ title: text(a), url: href(a) || (/^https?:/.test(a.getAttribute('href')) ? a.getAttribute('href') : null) })).filter(a => a.url)
  })).filter(x => x.body || x.links.length);
  const gradesLink = links(menu).map(href).find(x => x && /tool_id=_156_1/.test(x));
  return { pages, files, assignments, notes, gradesLink, courseId, valid: !!(menu || doc.querySelector('#content_listContainer')) };
}
