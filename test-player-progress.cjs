const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
let timers=[],intervals=[];
function element(tag){const e={tagName:tag.toUpperCase(),children:[],style:{},attrs:{},listeners:{},textContent:'',className:'',
  classList:{set:new Set(),add(c){this.set.add(c)},remove(c){this.set.delete(c)},contains(c){return this.set.has(c)}},
  appendChild(c){if(c.parentNode)c.parentNode.children=c.parentNode.children.filter(x=>x!==c);this.children.push(c);c.parentNode=this;return c},
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null},
  setAttribute(k,v){this.attrs[k]=v},addEventListener(n,f){(this.listeners[n]=this.listeners[n]||[]).push(f)},
  removeEventListener(n,f){this.listeners[n]=(this.listeners[n]||[]).filter(x=>x!==f)},fire(n){(this.listeners[n]||[]).slice().forEach(f=>f())}};return e;}
const document={createElement:element,getElementById:()=>null};
const ctx={document,isFinite,Number,Math,setTimeout:f=>{timers.push(f);return timers.length},clearTimeout(id){if(id)timers[id-1]=null},setInterval:f=>{intervals.push(f);return intervals.length},clearInterval(id){if(id)intervals[id-1]=null}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('src/player-progress.js','utf8'),ctx);const P=ctx.FTV_PLAYER_PROGRESS;
// clock and state: pure
assert.equal(P.clock(0),'0:00');assert.equal(P.clock(65),'1:05');assert.equal(P.clock(3725),'1:02:05');
assert.equal(P.state(null),null);assert.equal(P.state({duration:NaN,currentTime:5}),null,'no bar before the length is known');assert.equal(P.state({duration:Infinity,currentTime:5}),null);
assert.deepEqual({...P.state({duration:2700,currentTime:675,paused:false})},{percent:25,elapsed:'11:15',remaining:'-33:45',total:'45:00',paused:false});
assert.equal(P.state({duration:100,currentTime:250}).percent,100,'position is clamped to the length');
// attach: hidden until asked, shows on a key or a video event, hides when idle, stays while paused
const parent=element('div'),video=element('video');Object.assign(video,{duration:NaN,currentTime:0,paused:false});
const bar=P.attach(parent,()=>video),root=parent.children[0];
assert.equal(root.attrs['aria-hidden'],'true');assert(root.classList.contains('ftv-idle'),'starts hidden');
assert.equal(bar.show(),false,'nothing to show before the video has a length');assert(root.classList.contains('ftv-idle'));
Object.assign(video,{duration:2700,currentTime:675});
assert.equal(bar.show(),true);assert(!root.classList.contains('ftv-idle'));
const [elapsed,track,remaining]=root.children.slice(1);assert.equal(elapsed.textContent,'11:15');assert.equal(remaining.textContent,'-33:45');assert.equal(track.children[0].style.width,'25%');
video.currentTime=1350;intervals.filter(Boolean).forEach(f=>f());assert.equal(track.children[0].style.width,'50%','the bar follows playback while visible');
timers.filter(Boolean).slice(-1)[0]();assert(root.classList.contains('ftv-idle'),'hides after the idle delay while playing');assert.equal(bar.isVisible(),false);
video.paused=true;video.fire('pause');assert(!root.classList.contains('ftv-idle'),'pausing shows the bar');assert.equal(elapsed.textContent,'❚❚ 22:30');
timers.filter(Boolean).slice(-1)[0]();assert(!root.classList.contains('ftv-idle'),'a paused picture keeps the bar');
video.paused=false;video.fire('play');timers.filter(Boolean).slice(-1)[0]();assert(root.classList.contains('ftv-idle'),'hides again after resuming');
video.currentTime=1360;video.fire('seeked');assert(!root.classList.contains('ftv-idle'),'seeking shows the bar');
bar.destroy();assert.equal(parent.children.length,0);assert.equal((video.listeners.pause||[]).length,0,'listeners are removed');assert.equal(bar.show(),false);
console.log('PASS: progress bar shows position on key press, pause and seek; hides when idle; stays while paused; cleans up.');
