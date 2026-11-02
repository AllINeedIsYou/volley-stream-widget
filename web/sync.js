/* Immediate local feedback, ordered durable writes, safe retries after a lost response. */
(function(root){
'use strict';
class ScoreSync {
 constructor({engine,state,revision,send,onChange,onStatus,onError,retryDelay=1500}){
  Object.assign(this,{engine,state,revision,send,onChange,onStatus,onError,retryDelay});
  this.confirmed=state;this.queue=[];this.flight=null;this.sequence=0;
  this.client=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 }
 get busy(){return !!this.flight||this.queue.length>0}
 dispatch(type,payload){
  const at=Date.now();let next;try{next=this.engine.change(this.state,type,payload,at)}catch(e){this.onError(e.message);return Promise.resolve(false)}
  if(next===this.state)return Promise.resolve(false);
  this.state=next;
  const done=new Promise(resolve=>this.queue.push({type,payload,at,resolve}));
  this.onChange(this.state);this.onStatus('saving');this.flush();return done;
 }
 adopt(data){
  if(this.busy||data.revision<=this.revision)return false;
  this.confirmed=this.state=this.engine.normalize(data.state);this.revision=data.revision;
  this.onChange(this.state);return true;
 }
 async flush(){
  if(this.flight||!this.queue.length)return;
  const actions=this.queue.splice(0);
  this.flight={actions,request:{state:this.state,revision:this.revision,mutationId:this.client+'-'+(++this.sequence)}};
  await this.attempt(this.flight);
 }
 async attempt(flight){
  try{
   const data=await this.send(flight.request);
   if(this.flight!==flight)return;
   this.confirmed=this.engine.normalize(data.state);this.revision=data.revision;this.state=this.confirmed;
   for(const action of this.queue)this.state=this.engine.change(this.state,action.type,action.payload,action.at);
   this.flight=null;flight.actions.forEach(a=>a.resolve(true));
   this.onChange(this.state);this.onStatus(this.queue.length?'saving':'saved');this.flush();
  }catch(error){
   if(this.flight!==flight)return;
   if(error.permanent){
    if(error.current){this.confirmed=this.engine.normalize(error.current.state);this.revision=error.current.revision}
    const cancelled=[...flight.actions,...this.queue];this.flight=null;this.queue=[];this.state=this.confirmed;
    cancelled.forEach(a=>a.resolve(false));this.onChange(this.state);this.onStatus('error');this.onError(error.message);return;
   }
   // Keep the same revision and mutation ID: an acknowledged write must never be counted twice.
   this.onStatus('offline');setTimeout(()=>this.attempt(flight),this.retryDelay);
  }
 }
}
if(typeof module!=='undefined')module.exports=ScoreSync;else root.ScoreSync=ScoreSync;
})(globalThis);
