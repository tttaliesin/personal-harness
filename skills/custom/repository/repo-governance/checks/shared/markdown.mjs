import MarkdownIt from './vendor/markdown-it.mjs';

const parser=new MarkdownIt({html:true,linkify:false,typographer:false});
const htmlSpace=char=>char===' ' || char==='\t' || char==='\n' || char==='\r' || char==='\f';
const rawTextTags=new Set(['script','style','textarea','title','xmp','iframe','noembed','noframes']);
// Keep the cursor moving forward so quoted values cannot become separate tags or attributes.
function htmlMarkup(value,state={}) {
  const markup=[], tagStart=/<(\/?)([a-z][a-z0-9-]*)/iy, attributeName=/[^\x00-\x20\x7f-\x9f"'/>=]+/y;
  let cursor=0, lower;
  while (cursor<value.length) {
    if (state.rawText) {
      lower??=value.toLowerCase();
      const name=state.rawText;
      let end=lower.indexOf('</'+name,cursor);
      while (end>=0 && !htmlSpace(value[end+name.length+2]) && value[end+name.length+2]!=='>' && value[end+name.length+2]!=='/') end=lower.indexOf('</'+name,end+2);
      if (end<0) break;
      cursor=end;state.rawText=undefined;
    }
    const start=value.indexOf('<',cursor);
    if (start<0) break;
    cursor=start+1;
    if (value[cursor]==='!' || value[cursor]==='?') {
      let delimiter='>', from=cursor+1;
      if (value.startsWith('<!-->',start)) cursor=start+5;
      else if (value.startsWith('<!--->',start)) cursor=start+6;
      else {
        if (value.startsWith('<!--',start)) {delimiter='-->';from=start+4;}
        else if (value.startsWith('<![CDATA[',start)) {delimiter=']]>';from=start+9;}
        else if (value[cursor]==='?') delimiter='?>';
        const end=value.indexOf(delimiter,from);
        cursor=end<0?value.length:end+delimiter.length;
      }
      markup.push({kind:'comment',start,end:cursor});
      continue;
    }
    tagStart.lastIndex=start;
    const match=tagStart.exec(value);
    if (!match) continue;
    cursor=tagStart.lastIndex;
    const name=match[2].toLowerCase(), closing=!!match[1], attributes=new Map();
    let complete=false;
    while (cursor<value.length) {
      const before=cursor;
      while (htmlSpace(value[cursor])) cursor++;
      if (value[cursor]==='>') {cursor++;complete=true;break;}
      if (!closing && value[cursor]==='/' && value[cursor+1]==='>') {cursor+=2;complete=true;break;}
      if (closing || cursor===before) break;
      attributeName.lastIndex=cursor;
      const attribute=attributeName.exec(value);
      if (!attribute) break;
      cursor=attributeName.lastIndex;
      const afterName=cursor;
      while (htmlSpace(value[cursor])) cursor++;
      let content='';
      if (value[cursor]==='=') {
        cursor++;
        while (htmlSpace(value[cursor])) cursor++;
        const quote=value[cursor], from=cursor;
        if (quote==='"' || quote==="'") {
          const end=value.indexOf(quote,cursor+1);
          if (end<0) {cursor=value.length;break;}
          content=value.slice(cursor+1,end);cursor=end+1;
        } else {
          while (cursor<value.length && !htmlSpace(value[cursor]) && value[cursor]!=='>' && !/[\x00-\x20"'`=<>]/.test(value[cursor])) cursor++;
          if (cursor===from || (cursor<value.length && !htmlSpace(value[cursor]) && value[cursor]!=='>')) break;
          content=value.slice(from,cursor);
        }
      } else cursor=afterName;
      const key=attribute[0].toLowerCase();
      if (!attributes.has(key)) attributes.set(key,content);
    }
    if (!complete) continue;
    markup.push({kind:'tag',name,closing,attributes,start,end:cursor});
    if (!closing && rawTextTags.has(name)) state.rawText=name;
  }
  return markup;
}
function htmlText(value,markup=htmlMarkup(value)) {
  let text='', cursor=0;
  for (const part of markup) {text+=value.slice(cursor,part.start);cursor=part.end;}
  return parser.utils.unescapeAll(text+value.slice(cursor));
}
export function markdown(text) {
  const doc={visible:[],fence:false};
  const htmlState={};
  for (const token of parser.parse(text,{})) {
    if (token.type==='inline') {
      let visible='';
      for (const child of token.children??[]) {
        if (child.type==='image' || child.type==='code_inline') visible+='■';
        else if (child.type==='html_inline') visible+=htmlText(child.content,htmlMarkup(child.content,htmlState));
        else if (child.type==='softbreak' || child.type==='hardbreak') visible+='\n';
        else if (child.type==='text') visible+=child.content;
      }
      doc.visible.push(visible);
    } else if (token.type==='fence') {
      const contentLines=(token.content.match(/\n/g)??[]).length+Number(!!token.content && !token.content.endsWith('\n'));
      if (token.map[1]-token.map[0]<contentLines+2) doc.fence=true;
    } else if (token.type==='html_block') {
      const markup=htmlMarkup(token.content,htmlState), closing=new Map(), pairs=new Map();
      for (let at=markup.length-1;at>=0;at--) {
        const tag=markup[at];
        if (tag.kind!=='tag' || !/^h[1-6]$/.test(tag.name)) continue;
        if (tag.closing) closing.set(tag.name,at);
        else if (closing.has(tag.name)) pairs.set(at,closing.get(tag.name));
      }
      let offset=0;
      for (let at=0;at<markup.length;at++) {
        const end=pairs.get(at);
        if (end===undefined) continue;
        const open=markup[at], close=markup[end];
        doc.visible.push(htmlText(token.content.slice(offset,open.start)));
        doc.visible.push(htmlText(token.content.slice(open.end,close.start)));
        offset=close.end;at=end;
      }
      doc.visible.push(htmlText(token.content.slice(offset)));
    }
  }
  return doc;
}
