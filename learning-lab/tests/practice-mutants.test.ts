// @ts-nocheck -- таблицы намеренно неверных решений и .mjs-модули проверки не типизированы
import test from 'node:test';
import assert from 'node:assert/strict';
import { gradedFixtures, practiceTopics } from '../src/practice/all-catalog.ts';
import { runnerSpec } from '../grader/bundles.mjs';
import { equivalent } from '../grader/compare.mjs';

// Каждая функция ниже — правдоподобная ошибка ученика. Хотя бы один открытый пример каждого задания должен её отвергнуть.
const sum=a=>a.reduce((s,x)=>s+x,0),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sig=z=>1/(1+Math.exp(-z));
const sm=(z,T=1)=>{const m=Math.max(...z),e=z.map(a=>Math.exp((a-m)/T)),t=sum(e);return e.map(a=>a/t)};
const softmaxM={'uniform':z=>z.map(()=>1/z.length),'z/sum':z=>z.map(a=>a/sum(z))};
const lse=(x,y)=>Math.log(Math.exp(x)+Math.exp(y)),softplus=x=>Math.max(x,0)+Math.log1p(Math.exp(-Math.abs(x)));
// Метрики классификации с заданным правилом «p относится к положительным»; defined=true объявляет определёнными и дроби 0/0.
const metrics=(positive,defined=false)=>(p,y,t)=>{const c=[0,0,0,0];p.forEach((a,i)=>c[positive(a,t)?(y[i]?0:1):(y[i]?2:3)]++);const[a,b,d,e]=c;return{accuracy:(a+e)/p.length,precisionDefined:defined||a+b>0,precision:a+b?a/(a+b):0,recallDefined:defined||a+d>0,recall:a+d?a/(a+d):0,counts:c}};

/** Ключ — последняя часть ID темы unit.architecture.*; функция получает массив values. */
const architecture={
dense:{'ignores x,w (z=b)':v=>[v[4],Math.tanh(v[4])],'no bias':v=>{const z=v[0]*v[2]+v[1]*v[3];return[z,Math.tanh(z)]},'no tanh':v=>{const z=v[0]*v[2]+v[1]*v[3]+v[4];return[z,z]},'swapped order':v=>{const z=v[0]*v[2]+v[1]*v[3]+v[4];return[Math.tanh(z),z]}},
cnn:{'flipped kernel':v=>{const z=v[0]*v[7]+v[1]*v[6]+v[2]*v[5]+v[3]*v[4]+v[8];return[z,Math.max(0,z)]},'no bias':v=>{const z=dot(v.slice(0,4),v.slice(4,8));return[z,Math.max(0,z)]},'no relu':v=>{const z=dot(v.slice(0,4),v.slice(4,8))+v[8];return[z,z]}, 'only b+x0k0-x3..':v=>[v[8],Math.max(0,v[8])],'two corners only':v=>{const z=v[0]*v[4]+v[3]*v[7]+v[8];return[z,Math.max(0,z)]}},
'cnn-training':{'no 1/2':v=>{const e=dot(v.slice(0,4),v.slice(4,8))+v[8]-v[9],g=e*v[0];return[e*e,g,e,v[4]-v[10]*g]},'no eta':v=>{const e=dot(v.slice(0,4),v.slice(4,8))+v[8]-v[9],g=e*v[0];return[e*e/2,g,e,v[4]-g]},'no bias':v=>{const e=dot(v.slice(0,4),v.slice(4,8))-v[9],g=e*v[0];return[e*e/2,g,e,v[4]-v[10]*g]},'g=e':v=>{const e=dot(v.slice(0,4),v.slice(4,8))+v[8]-v[9],g=e;return[e*e/2,g,e,v[4]-v[10]*g]}},
'cnn-shift':{'zeros':()=>[0,0,0,0],'shift wraps (circular)':([a,b,c,d,k,l])=>[k*a+l*b,k*c+l*d,k*d+l*a,k*b+l*c],'left shift':([a,b,c,d,k,l])=>[k*a+l*b,k*c+l*d,k*b+l*c,k*d],'shift swaps the kernel':([a,b,c,d,k,l])=>[k*a+l*b,k*c+l*d,k*a,l*b+k*c]},
rnn:{'no bias':v=>{const h=Math.tanh(v[2]*v[0]+v[3]*v[1]);return[h,v[3]*(1-h*h)]},'dh=w_h':v=>{const h=Math.tanh(v[2]*v[0]+v[3]*v[1]+v[4]);return[h,v[3]]},'dh=w_h(1-h)':v=>{const h=Math.tanh(v[2]*v[0]+v[3]*v[1]+v[4]);return[h,v[3]*(1-h)]}},
bptt:{'last only':([a,b,c,d,e,f])=>{const h1=Math.tanh(d*a+e*c),h2=Math.tanh(d*b+e*h1),g=(h2-f)*(1-h2*h2);return[(h2-f)**2/2,g*h1]},'no 1/2':([a,b,c,d,e,f])=>{const h1=Math.tanh(d*a+e*c),h2=Math.tanh(d*b+e*h1),g=(h2-f)*(1-h2*h2);return[(h2-f)**2,g*h1+g*e*(1-h1*h1)*c]}},
lstm:{'ignores i (uses 1-f)':([c,f,i,o,g])=>{const n=f*c+(1-f)*g;return[n,o*Math.tanh(n)]},'h=tanh(o*c)':([c,f,i,o,g])=>{const n=f*c+i*g;return[n,Math.tanh(o*n)]},'h=o*c':([c,f,i,o,g])=>{const n=f*c+i*g;return[n,o*n]}},
gru:{'swapped z':([h,z,r,x,a,b])=>{const g=Math.tanh(a*x+b*r*h);return[g,(1-z)*h+z*g]},'ignores r':([h,z,r,x,a,b])=>{const g=Math.tanh(a*x+b*h);return[g,z*h+(1-z)*g]},'reset after':([h,z,r,x,a,b])=>{const g=Math.tanh(a*x+r*Math.tanh(b*h));return[g,z*h+(1-z)*g]},'ignores w_x,w_h':([h,z,r,x,a,b])=>{const g=Math.tanh(x+r*h);return[g,z*h+(1-z)*g]}},
transformer:{'uniform':v=>[.5,.5,(v[2]+v[3])/2],'swapped':v=>{const p=sm(v.slice(0,2));return[p[1],p[0],p[1]*v[2]+p[0]*v[3]]}}};
/** Ключ — имя функции Python-заготовки; аргументы идут в порядке ключей примера. */
const rope=(fr)=>(x,pos,base)=>{const r=[];for(let i=0;i<x.length;i+=2){const a=fr(i,x.length,pos,base);r.push(x[i]*Math.cos(a)-x[i+1]*Math.sin(a),x[i]*Math.sin(a)+x[i+1]*Math.cos(a))}return r};
const byFunction={
dot:{'abs':(x,w)=>Math.abs(dot(x,w))},affine:{'b per term':(x,w,b)=>x.reduce((s,v,i)=>s+v*w[i]+b,0),'no b':(x,w)=>dot(x,w)},
relu_and_grad:{'g(0)=1':z=>[Math.max(0,z),z>=0?1:0],'g(0)=.5':z=>[Math.max(0,z),z>0?1:z===0?.5:0],'leaky':z=>[z>0?z:.01*z,z>0?1:.01]},
dense_batch:{'no bias':(x,w,b)=>x.map(r=>w.map(k=>dot(r,k))),'bias by batch':(x,w,b)=>x.map((r,i)=>w.map(k=>dot(r,k)+b[i]))},
mse_loss:{'sum':(p,t)=>sum(p.map((a,i)=>(a-t[i])**2)),'half':(p,t)=>sum(p.map((a,i)=>(a-t[i])**2))/2/p.length},
mse_gradient:{'sum':(p,t)=>p.map((a,i)=>2*(a-t[i])),'no 2':(p,t)=>p.map((a,i)=>(a-t[i])/p.length),'no n (p-t)':(p,t)=>p.map((a,i)=>(a-t[i]))},
bce_gradient:{'y-p':(z,y)=>y-sig(z)},
activation_and_grad:{'relu g0=1':(z,k)=>k==='relu'?[Math.max(0,z),z>=0?1:0]:k==='tanh'?[Math.tanh(z),1-Math.tanh(z)**2]:[sig(z),sig(z)*(1-sig(z))],'tanh 1-a':(z,k)=>k==='relu'?[Math.max(0,z),z>0?1:0]:k==='tanh'?[Math.tanh(z),1-Math.tanh(z)]:[sig(z),sig(z)*(1-sig(z))]},
central_gradient:{'forward diff':(x,w,b,h)=>{const L=(x,w,b)=>(w*x+b)**2+w*x+b;return[(L(x+h,w,b)-L(x,w,b))/h,(L(x,w+h,b)-L(x,w,b))/h,(L(x,w,b+h)-L(x,w,b))/h]}},
momentum_step:{'old v':(t,v,g,e,b)=>[t-e*v,b*v+g],'1-beta':(t,v,g,e,b)=>[t-e*(b*v+(1-b)*g),b*v+(1-b)*g]},
adam_step:{'no bc v':(t,m,v,g,e,a,b,k,p)=>{const M=a*m+(1-a)*g,V=b*v+(1-b)*g*g;return[t-e*(M/(1-a**k))/(Math.sqrt(V)+p),M,V]},'eps in sqrt':(t,m,v,g,e,a,b,k,p)=>{const M=a*m+(1-a)*g,V=b*v+(1-b)*g*g;return[t-e*(M/(1-a**k))/Math.sqrt(V/(1-b**k)+p),M,V]},'t ignored':(t,m,v,g,e,a,b,k,p)=>{const M=a*m+(1-a)*g,V=b*v+(1-b)*g*g;return[t-e*(M/(1-a))/(Math.sqrt(V/(1-b))+p),M,V]}},
standardize:{'fit on all':(a,b)=>{const c=[...a,...b],m=sum(c)/c.length,s=Math.sqrt(sum(c.map(x=>(x-m)**2))/c.length)||1;return{mean:m,scale:s,values:b.map(x=>(x-m)/s)}},'n-1':(a,b)=>{const m=sum(a)/a.length,s=Math.sqrt(sum(a.map(x=>(x-m)**2))/(a.length-1))||1;return{mean:m,scale:s,values:b.map(x=>(x-m)/s)}}},
train_batch:{'sum':(t,x,y,e,l)=>{let a=0,b=0;x.forEach((v,i)=>{const d=sig(t[0]*v+t[1])-y[i];a+=d*v;b+=d});return[t[0]-e*(a+l*t[0]),t[1]-e*b]},'l2 bias too':(t,x,y,e,l)=>{let a=0,b=0;x.forEach((v,i)=>{const d=sig(t[0]*v+t[1])-y[i];a+=d*v/x.length;b+=d/x.length});return[t[0]-e*(a+l*t[0]),t[1]-e*(b+l*t[1])]},'linear not sigmoid (.5)':(t,x,y,e,l)=>{let a=0,b=0;x.forEach((v,i)=>{const d=.5-y[i];a+=d*v/x.length;b+=d/x.length});return[t[0]-e*(a+l*t[0]),t[1]-e*b]}},
hidden_features:{'no bias':(p,w,b)=>p.map(r=>Math.tanh(dot(r,w)))},
xor_example:{'weights column-major':(P,xy,t)=>{const h=[0,1,2,3].map(j=>Math.tanh(P[j]*xy[0]+P[4+j]*xy[1]+P[8+j])),z=h.reduce((s,a,j)=>s+P[12+j]*a,P[16]),d=sig(z)-t,g=Array(17).fill(0);h.forEach((a,j)=>{const e=d*P[12+j]*(1-a*a);g[j]=e*xy[0];g[4+j]=e*xy[1];g[8+j]=e;g[12+j]=d*a});g[16]=d;return[Math.log1p(Math.exp(-(t?z:-z))),...g]},'ignores x2,c':(P,xy,t)=>{const h=[0,1,2,3].map(j=>Math.tanh(P[2*j]*xy[0]+P[8+j])),z=h.reduce((s,a,j)=>s+P[12+j]*a,0),d=sig(z)-t,g=Array(17).fill(0);h.forEach((a,j)=>{const e=d*P[12+j]*(1-a*a);g[2*j]=e*xy[0];g[8+j]=e;g[12+j]=d*a});g[16]=d;return[Math.log1p(Math.exp(-(t?z:-z))),...g]}},
confusion_matrix:{'swap FP/FN':(p,y,t)=>{const c=[0,0,0,0];p.forEach((a,i)=>c[a>=t?(y[i]?0:2):(y[i]?1:3)]++);return c},'>':(p,y,t)=>{const c=[0,0,0,0];p.forEach((a,i)=>c[a>t?(y[i]?0:1):(y[i]?2:3)]++);return c}},
scaled_attention:{'uniform over allowed':(q,k,v,al)=>{const n=al.filter(Boolean).length,w=al.map(a=>a?1/n:0);return{weights:w,out:v[0].map((_,i)=>dot(w,v.map(r=>r[i])))}},'/D':(q,k,v,al)=>{const s=k.map(r=>dot(q,r)/q.length),m=Math.max(...s.filter((_,i)=>al[i])),e=s.map((a,i)=>al[i]?Math.exp(a-m):0),w=e.map(a=>a/sum(e));return{weights:w,out:v[0].map((_,i)=>dot(w,v.map(r=>r[i])))}}},
grouped_kv:{'h%k':(q,k,t,d,b)=>({mapping:Array.from({length:q},(_,i)=>i%k),bytes:2*t*k*d*b})},
rope:{'all pairs angle=pos (base ignored)':rope((i,n,p)=>p),'wrong exponent':rope((i,n,p,b)=>p*b**(-2*i/n)),'neg':rope((i,n,p,b)=>-p)},
sinusoidal_position:{'all pairs angle=pos (base ignored)':(w,p)=>Array.from({length:w},(_,i)=>i%2?Math.cos(p):Math.sin(p))},
layer_norm:{'n-1':(x,e)=>{const m=sum(x)/x.length;return x.map(a=>(a-m)/Math.sqrt(sum(x.map(b=>(b-m)**2))/(x.length-1)+e))},'eps outside':(x,g,b,e)=>{if(e===undefined){e=g;g=x.map(()=>1);b=x.map(()=>0)}const m=sum(x)/x.length,s=Math.sqrt(sum(x.map(a=>(a-m)**2))/x.length)+e;return x.map((a,i)=>g[i]*(a-m)/s+b[i])},'gamma and beta ignored':(x,g,b,e)=>{if(e===undefined)return x.map(()=>0);const m=sum(x)/x.length,s=Math.sqrt(sum(x.map(a=>(a-m)**2))/x.length+e);return x.map(a=>(a-m)/s)}}, // в unit.transformer.block та же функция принимает только (x,eps)
ffn_scalar:{'no b1':(x,w,b,w2,b2)=>w2*Math.max(0,w*x)+b2},
residual_backward:{'g*d':(g,d)=>g.map((a,i)=>a*d[i])},
append_cache:{'drops prefix':(k,v,a,b)=>({keys:[a],values:[b]})},
sampling_distribution:{'ignore top_k':(z,T,k,p)=>{const o=z.map((_,i)=>i).sort((i,j)=>z[j]-z[i]||i-j),w=sm(o.map(i=>z[i]),T);let c=0,n=0;do{c+=w[n++]}while(n<o.length&&c<p);const s=sum(w.slice(0,n)),r=z.map(()=>0);for(let j=0;j<n;j++)r[o[j]]=w[j]/s;return r},'top-p on full dist before top-k':(z,T,k,p)=>{const o=z.map((_,i)=>i).sort((i,j)=>z[j]-z[i]||i-j),w=sm(o.map(i=>z[i]),T);let c=0,n=0;do{c+=w[n++]}while(n<o.length&&c<p);n=Math.min(n,k);const s=sum(w.slice(0,n)),r=z.map(()=>0);for(let j=0;j<n;j++)r[o[j]]=w[j]/s;return r}},
sample_cdf:{'<=':(p,u)=>{let c=0;for(let i=0;i<p.length;i++){c+=p[i];if(p[i]>0&&u<=c)return i}}},
head_gradient:{'uniform p, ignores W':(h,W,t)=>W.map((_,j)=>h.map(a=>(1/W.length-(j===t))*a)),'y-p':(h,W,t)=>W.map((_,j)=>h.map(a=>-(1/W.length-(j===t))*a))},
stable_softmax:softmaxM,
quadratic:{'2x':x=>2*x},secant_quadratic:{'2x':x=>2*x,'|h|':(x,h)=>((x+h)**2-x*x)/Math.abs(h)},
coordinate_difference:{'one-sided':(p,a,h)=>{const L=p=>(p[0]**2+8*p[1]**2)/2,q=[...p];q[a]+=h;return(L(q)-L(p))/h},'wrong axis':(p,a)=>a?p[0]:8*p[1],'axis ignored':p=>p[0]},
quadratic_prediction:{'x^2 as the derivative':(x,d)=>[x*x,x*x*d,(x+d)**2-x*x]},
quadratic_gradient:{'no 8':(p,d)=>[p[0],p[1],dot(p,d)],'slope=gx':p=>[p[0],8*p[1],p[0]]},
composite_derivative:{'no a':(x,a,b,c)=>2*(a*x+b)+c,'no c':(x,a,b)=>2*(a*x+b)*a},
matmul:{'AB^T':(a,b)=>a.map(r=>b.map(q=>dot(r,q))),'elementwise':(a,b)=>a.map((r,i)=>r.map((x,j)=>x*(b[i]?.[j]??0))),'BA':(a,b)=>b.map(r=>a[0].map((_,j)=>r.reduce((s,v,k)=>s+v*(a[k]?.[j]??0),0)))},
flat_index:{'column-major':(s,i)=>{let n=1,o=0;s.forEach((d,k)=>{o+=i[k]*n;n*=d});return[n,o]},'always last':s=>{const n=s.reduce((a,b)=>a*b,1);return[n,n-1]}},
expectation:{'plain mean':(p,v)=>sum(v)/v.length},weighted_variance:{'E[x]':(p,v)=>dot(p,v),'n-1':(p,v)=>{const m=dot(p,v);return dot(p,v.map(x=>(x-m)**2))*v.length/(v.length-1)}},
shifted_exp:{'no max shift':v=>v.map(a=>Math.exp(a)/Math.exp(Math.max(...v)))},
entropy:{'log2':p=>-sum(p.map(a=>a?a*Math.log2(a):0)),'no zero skip':p=>-sum(p.map(a=>a*Math.log(a)))},negative_log_probability:{'mean':p=>-sum(p.map(Math.log))/p.length,'log2':p=>-sum(p.map(Math.log2))},
softmax:{'ignore T':z=>sm(z),'times T':(z,T)=>sm(z,1/T),'exp without max shift':(z,T=1)=>{const e=z.map(a=>Math.exp(a/T)),t=sum(e);return e.map(a=>a/t)}},
mean_squared_error:{'sum':(p,t)=>sum(p.map((a,i)=>(a-t[i])**2)),'MAE':(p,t)=>sum(p.map((a,i)=>Math.abs(a-t[i])))/p.length,'half':(p,t)=>sum(p.map((a,i)=>(a-t[i])**2))/2},
logit_cross_entropy:{'entropy':z=>{const p=sm(z);return-sum(p.map(a=>a?a*Math.log(a):0))},'argmax':z=>-Math.log(Math.max(...sm(z))),'log of softmax':(z,t)=>-Math.log(sm(z)[t])},
sgd_step:{'+':(t,g,e)=>Array.isArray(t)?t.map((a,i)=>a+e*g[i]):t+e*g,'theta ignored':(t,g,e)=>Array.isArray(t)?g.map(a=>-e*a):-e*g},
backprop_graph:{'2q only':(x,w,t)=>{const q=w*x,p=q*q+q,e=p-t,d=e*2*q;return[q,p,e*e/2,d*w,d*x]},'no 1/2':(x,w,t)=>{const q=w*x,p=q*q+q,e=p-t,d=e*(2*q+1);return[q,p,e*e,d*w,d*x]}},
group_membership:{'first train group only':(g,t)=>g.map(x=>+(x===t[0]))},
fit_standardizer:{'n-1':x=>{const m=sum(x)/x.length,v=sum(x.map(a=>(a-m)**2))/(x.length-1);return[m,Math.sqrt(v)||1]},'variance not std':x=>{const m=sum(x)/x.length,v=sum(x.map(a=>(a-m)**2))/x.length;return[m,v||1]}},
transform_scalar:{'no scale':(x,m)=>x-m,'times':(x,m,s)=>(x-m)*s},
generalization_gap:{'train len':(a,b)=>[sum(a)/a.length,sum(b)/a.length,sum(b)/a.length-sum(a)/a.length]},
l2_penalty_and_grad:{'no 1/2':(w,l)=>[l*dot(w,w),...w.map(a=>l*a)],'2λw':(w,l)=>[l*dot(w,w)/2,...w.map(a=>2*l*a)]},
fan_in_scale:{'he always':a=>[2/a,Math.sqrt(2/a)],'xavier always':(a,b)=>[2/(a+b),Math.sqrt(2/(a+b))]},
batch_indices:{'drop tail':(n,b)=>Array.from({length:Math.floor(n/b)},(_,k)=>Array.from({length:b},(_,i)=>k*b+i))},
weighted_epoch_loss:{'plain':m=>sum(m)/m.length},
adamw_decay_step:{'no eta':(t,a,e,l)=>t.map((w,i)=>w*(1-l)-e*a[i])},
classification_metrics:{'swapped P/R':(p,y,t)=>{const c=[0,0,0,0];p.forEach((a,i)=>c[a>=t?(y[i]?0:1):(y[i]?2:3)]++);const[a,b,d,e]=c;return{accuracy:(a+e)/p.length,precisionDefined:a+d>0,precision:a+d?a/(a+d):0,recallDefined:a+b>0,recall:a+b?a/(a+b):0,counts:c}},'strict >':metrics((a,t)=>a>t),'always defined':metrics((a,t)=>a>=t,true)},
embedding_lookup:{'no pos':(i,E)=>i.map(k=>E[k])},grouped_mix:{'h%k':(w,v)=>w.map((r,h)=>dot(r,v[h%v.length]))},attention_mask:{'transposed':(q,k,t)=>Array.from({length:q},(_,i)=>Array.from({length:k},(_,j)=>t!=='causal'||j>=i)),'strict':(q,k,t)=>Array.from({length:q},(_,i)=>Array.from({length:k},(_,j)=>t!=='causal'||j<i))},
};
/** Ключ — ID темы. */
const spread=f=>v=>f(...v);
const byTopic={
'unit.vae.idea':{'sd=variance':(m,l)=>[m,Math.exp(l),Math.exp(l)],'variance=exp(l/2)':(m,l)=>[m,Math.exp(l/2),Math.exp(l/2)]},
'unit.vae.compute':{'z uses variance not sd':(m,l,e)=>[m+Math.exp(l)*e,.5*(m*m+Math.exp(l)-1-l),1,Math.exp(l)*e/2],'dl without 1/2':(m,l,e)=>[m+Math.exp(l/2)*e,.5*(m*m+Math.exp(l)-1-l),1,Math.exp(l/2)*e],'KL uses |mu| instead of mu^2':(m,l,e)=>[m+Math.exp(l/2)*e,.5*(Math.abs(m)+Math.exp(l)-1-l),1,Math.exp(l/2)*e/2]},
'unit.vae.train':{'no KL gradient for log_var':(m,l,w,b,x,ep,be)=>{const s=Math.exp(l/2),z=m+s*ep,e=w*z+b-x;return[.5*e*e+be*.5*(m*m+Math.exp(l)-1-l),e*w+be*m,e*w*s*ep/2,e*z,e]},'sigma=exp(log_var), KL=mu^2/2':(m,l,w,b,x,ep,be)=>{const s=Math.exp(l),z=m+s*ep,e=w*z+b-x;return[.5*e*e+be*.5*m*m,e*w+be*m,e*w*s*ep/2,e*z,e]},'ignore b':(m,l,w,b,x,ep,be)=>{const s=Math.exp(l/2),z=m+s*ep,e=w*z-x;return[.5*e*e+be*.5*(m*m+Math.exp(l)-1-l),e*w+be*m,e*w*s*ep/2+be*(Math.exp(l)-1)/2,e*z,e]}},
'unit.vae.generate':{'ignore noise':(z,w,b,s,e)=>[w*z+b,w*z+b],'sigma^2 noise':(z,w,b,s,e)=>[w*z+b,w*z+b+s*s*e]},
'unit.vae.limits':{'mean variance only':(m,s)=>{const a=m.reduce((x,y)=>x+y,0)/m.length;return[a,s.reduce((x,y)=>x+y*y,0)/m.length]},'between only':(m,s)=>{const a=m.reduce((x,y)=>x+y,0)/m.length;return[a,m.reduce((x,y)=>x+(y-a)**2,0)/m.length]},'sigma instead of sigma^2':(m,s)=>{const a=m.reduce((x,y)=>x+y,0)/m.length;return[a,m.reduce((x,y,i)=>x+s[i]+(y-a)**2,0)/m.length]}},
'unit.gan.game':{'sigmoid(fake) instead of logit*':(z,g,b,d,c)=>[g*z+b,c+d*(g*z+b),sig(c)],'D ignores fake (logit=d+c)':(z,g,b,d,c)=>[g*z+b,d+c,sig(d+c)]},
'unit.gan.gradients':{'saturating gradient -D(fake)':(z,g,b,d,c)=>{const a=d*(g*z+b)+c,q=-sig(a);return[softplus(-a),q*d*z,q*d]},'loss ignoring G (a=c)':(z,g,b,d,c)=>[softplus(-c),-sig(-c)*d*z,-sig(-c)*d]},
'unit.gan.train':{'G uses OLD D':(p,r,z,ed,eg)=>{const[g,b,d,c]=p,f=g*z+b,R=-sig(-(d*r+c)),F=sig(d*f+c),dn=d-ed*(R*r+F*f),cn=c-ed*(R+F),q=-sig(-(d*f+c))*d;return[g-eg*q*z,b-eg*q,dn,cn]},'never update c':(p,r,z,ed,eg)=>{const[g,b,d,c]=p,f=g*z+b,R=-sig(-(d*r+c)),F=sig(d*f+c),dn=d-ed*(R*r+F*f),q=-sig(-(dn*f+c))*dn;return[g-eg*q*z,b-eg*q,dn,c]},'no fake term for d, fixed .5 probabilities':(p,r,z,ed,eg)=>{const[g,b,d,c]=p,dn=d+ed*.5*r,q=-.5*dn;return ed===0?[g+eg*.5*d*z,b+eg*.5*d,d,c]:[g-eg*q*z,b-eg*q,dn,c]}},
'unit.gan.diversity':{'coverage over count':(s)=>{const l=s.filter(v=>v<0).length,r=s.filter(v=>v>0).length,m=s.reduce((a,b)=>a+b,0)/s.length;return[l,r,((l>0)+(r>0))/2,s.reduce((a,v)=>a+(v-m)**2,0)/s.length]},'second moment not variance':(s)=>{const l=s.filter(v=>v>=-1.5&&v<=-.5).length,r=s.filter(v=>v>=.5&&v<=1.5).length;return[l,r,((l>0)+(r>0))/2,s.reduce((a,v)=>a+v*v,0)/s.length]},'n-1 variance':(s)=>{const l=s.filter(v=>v>=-1.5&&v<=-.5).length,r=s.filter(v=>v>=.5&&v<=1.5).length,m=s.reduce((a,b)=>a+b,0)/s.length;return[l,r,((l>0)+(r>0))/2,s.reduce((a,v)=>a+(v-m)**2,0)/(s.length-1)]},'exclusive bounds':(s)=>{const l=s.filter(v=>v>-1.5&&v<-.5).length,r=s.filter(v=>v>.5&&v<1.5).length,m=s.reduce((a,b)=>a+b,0)/s.length;return[l,r,((l>0)+(r>0))/2,s.reduce((a,v)=>a+(v-m)**2,0)/s.length]}},
'unit.gan.variants':{'sums instead of means':(r,f)=>{const a=r.reduce((x,y)=>x+y,0),b=f.reduce((x,y)=>x+y,0);return[b-a,-b]},'sign flip LG':(r,f)=>{const a=r.reduce((x,y)=>x+y,0)/r.length,b=f.reduce((x,y)=>x+y,0)/f.length;return[b-a,b]}},
'unit.diffusion.noise':{'last beta only':(bs,x,e)=>{const a=bs.length?1-bs.at(-1):1;return[a,Math.sqrt(a)*x+Math.sqrt(1-a)*e]},'no sqrt':(bs,x,e)=>{const a=bs.reduce((p,b)=>p*(1-b),1);return[a,a*x+(1-a)*e]},'sqrt signal, (1-a) noise':(bs,x,e)=>{const a=bs.reduce((p,b)=>p*(1-b),1);return[a,Math.sqrt(a)*x+(1-a)*e]}},
'unit.diffusion.training':{'grad without /N':(p,e)=>{const d=p.map((v,i)=>v-e[i]);return[d.reduce((a,v)=>a+v*v,0)/d.length,...d.map(v=>2*v)]},'grad without 2':(p,e)=>{const d=p.map((v,i)=>v-e[i]);return[d.reduce((a,v)=>a+v*v,0)/d.length,...d.map(v=>v/d.length)]},'grad=e':(p,e)=>{const d=p.map((v,i)=>v-e[i]);return[d.reduce((a,v)=>a+v*v,0)/d.length,...d]}},
'unit.diffusion.step':{'variance=beta':(b,p,x,e,n)=>{const a=1-b,B=a*p,m=(x-b*e/Math.sqrt(1-B))/Math.sqrt(a);return[m,b,m+Math.sqrt(b)*n]},'mean ignores epsilon':(b,p,x,e,n)=>{const a=1-b,B=a*p,m=x/Math.sqrt(a),v=b*(1-p)/(1-B);return[m,v,m+Math.sqrt(v)*n]},'variance added without sqrt':(b,p,x,e,n)=>{const a=1-b,B=a*p,m=(x-b*e/Math.sqrt(1-B))/Math.sqrt(a),v=b*(1-p)/(1-B);return[m,v,m+v*n]},'no noise':(b,p,x,e,n)=>{const a=1-b,B=a*p,m=(x-b*e/Math.sqrt(1-B))/Math.sqrt(a),v=b*(1-p)/(1-B);return[m,v,m]}},
'unit.diffusion.generation':{'epsilon ignored':(b,e,x,p)=>{const z=x/Math.sqrt(b);return[z,Math.sqrt(e)*z]},'(1-bar) without sqrt':(b,e,x,p)=>{const z=(x-(1-b)*p)/Math.sqrt(b);return[z,Math.sqrt(e)*z+(1-e)*p]}},
'unit.diffusion.condition':{'return conditional':(u,c,s)=>[...c],'s*c-(1-s)u wrong sign':(u,c,s)=>u.map((v,i)=>s*c[i]-(1-s)*v),'(1+s)c - s u':(u,c,s)=>u.map((v,i)=>(1+s)*c[i]-s*v),'u + s*c':(u,c,s)=>u.map((v,i)=>v+s*c[i])},
'unit.gnn.graph':{'A+I (double loop)':(a)=>{const n=Math.sqrt(a.length);return Array.from({length:n},(_,i)=>a.slice(i*n,i*n+n).reduce((x,y)=>x+y,0)+1)},'no loops':(a)=>{const n=Math.sqrt(a.length);return Array.from({length:n},(_,i)=>a.slice(i*n,i*n+n).reduce((x,y)=>x+y,0))}},
'unit.gnn.message':{'row mean 1/d_i':(a,h)=>{const n=h.length,A=(i,j)=>i===j?1:a[i*n+j],d=h.map((_,i)=>h.reduce((s,_,j)=>s+A(i,j),0));return h.map((_,i)=>h.reduce((s,v,j)=>s+A(i,j)*v/d[i],0))},'no self loop deg':(a,h)=>{const n=h.length,A=(i,j)=>i===j?1:a[i*n+j];return h.map((_,i)=>h.reduce((s,v,j)=>s+A(i,j)*v,0))}},
'unit.gnn.train':{'logits ignored (p=.5)':(z,y,m)=>{const n=m.reduce((a,b)=>a+b,0);return[Math.log(2),...z.map((_,i)=>m[i]*(.5-y[i])/n)]},'divide by all nodes':(z,y,m)=>{const n=z.length;return[z.reduce((s,v,i)=>s+m[i]*(softplus(v)-y[i]*v),0)/n,...z.map((v,i)=>m[i]*(sig(v)-y[i])/n)]},'mask ignored':(z,y,m)=>{const n=z.length;return[z.reduce((s,v,i)=>s+(softplus(v)-y[i]*v),0)/n,...z.map((v,i)=>(sig(v)-y[i])/n)]}},
'unit.gnn.depth':{'one step only':(a,h,k)=>{const n=h.length,A=(i,j)=>i===j?1:a[i*n+j],d=h.map((_,i)=>h.reduce((s,_,j)=>s+A(i,j),0));return k?h.map((_,i)=>h.reduce((s,v,j)=>s+A(i,j)*v/Math.sqrt(d[i]*d[j]),0)):[...h]},'row mean':(a,h,k)=>{const n=h.length,A=(i,j)=>i===j?1:a[i*n+j],d=h.map((_,i)=>h.reduce((s,_,j)=>s+A(i,j),0));let q=[...h];for(let t=0;t<k;t++)q=q.map((_,i)=>q.reduce((s,v,j)=>s+A(i,j)*v/d[i],0));return q},'return h unchanged':(a,h,k)=>[...h]},
'unit.gnn.variants':{'mean incl. self':(s,n)=>[s,[s,...n].reduce((a,b)=>a+b,0)/(n.length+1)],'median':(s,n)=>{const q=[...n].sort((a,b)=>a-b);return[s,n.length?q[(n.length-1)/2]:s]}},
'unit.rl.environment':{'plain sum':(r,g)=>[r.reduce((a,b)=>a+b,0)],'first reward discounted':(r,g)=>[r.reduce((a,v,t)=>a+v*g**(t+1),0)],'first two terms only':(r,g)=>[r[0]+g*(r[1]??0)],'gamma not squared':(r,g)=>[r.reduce((a,v,t)=>a+v*(t?g:1),0)]},
'unit.rl.bellman':{'terminal ignored':(p,r,v,t,g)=>{const q=[0,2].map(i=>p[i]*(r[i]+g*v[i])+p[i+1]*(r[i+1]+g*v[i+1]));return[...q,Math.max(...q)]},'no bootstrap':(p,r,v,t,g)=>{const q=[0,2].map(i=>p[i]*r[i]+p[i+1]*r[i+1]);return[...q,Math.max(...q)]},'rewards ignored':(p,r,v,t,g)=>{const q=[0,2].map(i=>p[i]*g*v[i]+p[i+1]*g*v[i+1]);return[...q,Math.max(...q)]},'V=first action':(p,r,v,t,g)=>{const q=[0,2].map(i=>p[i]*(r[i]+g*v[i]*(1-t[i]))+p[i+1]*(r[i+1]+g*v[i+1]*(1-t[i+1])));return[...q,q[0]]}},
'unit.rl.q-learning':{'done = term OR trunc':(o,r,n,g,e,a,b)=>{const t=r+g*n*(1-Math.max(a,b));return[t,o+e*(t-o)]},'flags ignored':(o,r,n,g,e,a,b)=>{const t=r+g*n;return[t,o+e*(t-o)]}},
'unit.rl.policy':{'baseline ignored':(t,a,b,c)=>{const p=sig(t),l=a*-p,r=b*(1-p),x=(1-p)*l+p*r;return[p,(1-p)*a+p*b,p*(1-p)*(b-a),x,(1-p)*(l-x)**2+p*(r-x)**2]},'p fixed .5':(t,a,b,c)=>{const p=.5,l=(a-c)*-p,r=(b-c)*(1-p),x=(1-p)*l+p*r;return[p,(1-p)*a+p*b,p*(1-p)*(b-a),x,(1-p)*(l-x)**2+p*(r-x)**2]}},
'unit.rl.families':{'no clip at all':(r,a,e)=>[r*a],'always clipped':(r,a,e)=>[Math.min(Math.max(r,1-e),1+e)*a],'min(r,clip)*A':(r,a,e)=>[Math.min(r,Math.min(Math.max(r,1-e),1+e))*a]},
'unit.advanced.full-transformer':{'y=x, skip-only dx, no 1-h^2':spread((x,w,b,u,t)=>{const h=Math.tanh(w*x+b),y=x,d=2*(y-t);return[y,(y-t)**2,d*u,d*u,d*h,d]})},
'unit.advanced.ssm':{'beta as on/off':spread((a,b,k,v,al,be)=>{const o=[al*a,al*b],e=v-o[k];if(be)o[k]=v;return[...o,e]}),'error from undecayed':spread((a,b,k,v,al,be)=>{const o=[al*a,al*b],e=v-[a,b][k];o[k]+=be*e;return[...o,e]})},
'unit.advanced.denoisers':{'NO time conditioning: [h,skip,h]':spread((h,s)=>[h,s,h]),'t*bias+ (1+t)h':spread((h,s,t,a,b)=>[h,s,(1+t)*h+t*b])},
'unit.advanced.online-attention':{'r*l -> r':spread((m,l,u,s,v)=>{const M=l?Math.max(m,s):s,r=l?Math.exp(m-M):0,p=Math.exp(s-M),N=r+p,U=r*u+p*v;return[M,N,U,U/N]})},
'unit.advanced.moe':{'no renorm':v=>{if(!v[6])return[0,-1,-1];const p=v.slice(0,3),[i,j]=[0,1,2].sort((a,b)=>p[b]-p[a]||a-b);return[p[i]*v[3+i]+p[j]*v[3+j],i,j]}},
'unit.advanced.mla':{'d1 only (x1=1)':spread((a,b,d0,d1,k,u,n)=>{const c=d0*a+d1;return[c,k*c,u*c,n,2*n]})},
'unit.frontier.clip':{'rows only':spread((a,b,c,d)=>[(lse(a,b)-a+lse(c,d)-d)/2]),'columns only':spread((a,b,c,d)=>[(lse(a,c)-a+lse(b,d)-d)/2]),'first pair only':spread((a,b)=>[lse(a,b)-a])},
'unit.frontier.egnn':{'m=c/(1+d)':v=>{const a=v.slice(0,3),b=v.slice(3,6),d=a.map((x,i)=>x-b[i]),q=d.reduce((s,x)=>s+x*x,0),m=v[6]/(1+Math.sqrt(q));return[...a.map((x,i)=>x+m*d[i]),...b.map((x,i)=>x-m*d[i]),q]},'c ignored':v=>{const a=v.slice(0,3),b=v.slice(3,6),d=a.map((x,i)=>x-b[i]),q=d.reduce((s,x)=>s+x*x,0),m=1/(1+q);return[...a.map((x,i)=>x+m*d[i]),...b.map((x,i)=>x-m*d[i]),q]},'d^2 along x only, only x moved':v=>{const d=v[0]-v[3],q=d*d,m=v[6]/(1+q);return[v[0]+m*d,v[1],v[2],v[3]-m*d,v[4],v[5],q]}},
'unit.frontier.neural-fields':{'c0 ignored':spread((s0,d0,c0,s1,d1,c1,g)=>{const a=Math.exp(-s0*d0),b=Math.exp(-s1*d1);return[1-a+a*(1-b)*c1+a*b*g,1-a*b,a*b]}),'opacity sum':spread((s0,d0,c0,s1,d1,c1,g)=>{const a=Math.exp(-s0*d0),b=Math.exp(-s1*d1);return[(1-a)*c0+(1-b)*c1+a*b*g,1-a*b,a*b]})},
'unit.frontier.dpo':{'reference ignored':spread((l,m,r,s,b)=>{const z=b*(l-m),g=-b*sig(-z);return[softplus(-z),g,-g]}),'reference sign wrong (+)':spread((l,m,r,s,b)=>{const z=b*((l+r)-(m+s)),g=-b*sig(-z);return[softplus(-z),g,-g]})},
'unit.frontier.quantization':{'no lower clamp':spread((w,s,z)=>{const q=Math.min(7,Math.floor(w/s+.5)+z),y=(q-z)*s;return[q,y,y-w]}),'clamp before zero':spread((w,s,z)=>{const q=Math.max(-8,Math.min(7,Math.floor(w/s+.5)))+z,y=(q-z)*s;return[q,y,y-w]}),'truncation instead of floor':spread((w,s,z)=>{const q=Math.max(-8,Math.min(7,Math.trunc(w/s+.5)+z)),y=(q-z)*s;return[q,y,y-w]})},
'unit.frontier.speculative':{'residual normalizer = p0-q0 only':spread((p0,q0)=>{const p=[p0,1-p0],q=[q0,1-q0],a=p.map((x,i)=>q[i]?Math.min(1,x/q[i]):0),m=p.map((x,i)=>Math.max(x-q[i],0)),z=m[0],r=z?m.map(x=>x/z):p;return[...a,...r,z,...p.map((x,i)=>Math.min(x,q[i])+z*r[i])]})},
'unit.frontier.long-context':{'slope not multiplied by distance':spread((n,f,d,w,s)=>{if(d>w)return[1,0];const g=f-s,m=Math.max(n,g),a=Math.exp(n-m),b=Math.exp(g-m);return[a/(a+b),b/(a+b)]}),'scores ignored':spread((n,f,d,w,s)=>{if(d>w)return[1,0];const b=Math.exp(-s*d);return[1/(1+b),b/(1+b)]}),'distance>=window masked':spread((n,f,d,w,s)=>{if(d>=w)return[1,0];const g=f-s*d,m=Math.max(n,g),a=Math.exp(n-m),b=Math.exp(g-m);return[a/(a+b),b/(a+b)]})},
'unit.frontier.masked-text':{'SUM, no division by mask count':spread((p,q,m,n)=>[m*-Math.log(p)+n*-Math.log(q),m+n]),'second position ignored':spread((p,q,m,n)=>[m?-Math.log(p):0,m])},
'unit.frontier.vit-training':{'loss=|e|, g=2':spread((x,w,b,t,e,o)=>{const d=w*x+b-t;return[Math.abs(d),2*x,2,w-e*2*x*o,b-e*2*o]})},
'unit.frontier.moe-training':{'target ignored':spread((z,a,b,t,l)=>{const p=sig(z),y=p*a+(1-p)*b,B=2*(p*p+(1-p)**2)-1;return[y,y*y,B,y*y+l*B,(2*y*(a-b)+l*(8*p-4))*p*(1-p)]}),'lambda ignored':spread((z,a,b,t,l)=>{const p=sig(z),y=p*a+(1-p)*b,B=2*(p*p+(1-p)**2)-1;return[y,(y-t)**2,B,(y-t)**2+B,(2*(y-t)*(a-b)+(8*p-4))*p*(1-p)]})},
'unit.frontier.ssm-training':{'x0 ignored':spread((a,b,x)=>{const A=Math.tanh(a);return[A,b*A**5,5*b*A**4*(1-A*A),A**5]})},
'unit.frontier.denoiser-training':{'display always 1':spread((x,t,w,b,e)=>{const p=w*x+b*t,r=p-e;return[p,r*r,2*r*x,2*r*t,1]}),'no lower display clamp':spread((x,t,w,b,e)=>{const p=w*x+b*t,r=p-e;return[p,r*r,2*r*x,2*r*t,Math.min(1,p)]}),'display=sign(pred)':spread((x,t,w,b,e)=>{const p=w*x+b*t,r=p-e;return[p,r*r,2*r*x,2*r*t,Math.sign(p)]})},
'concept.gaussian':{'forgot /sigma^2 in exponent':spread((x,m,s)=>[-Math.log(s)-.5*Math.log(2*Math.PI)-.5*(x-m)**2]),'no square: |x-mu|':spread((x,m,s)=>[-Math.log(s)-.5*Math.log(2*Math.PI)-.5*Math.abs(x-m)])},
'concept.kl-divergence':{'means ignored':spread((a,s,b,p)=>[Math.log(p/s)+s*s/(2*p*p)-.5])},
'concept.likelihood':{'mu and sigma ignored':v=>[v.slice(2).reduce((s,x)=>s-.5*Math.log(2*Math.PI)-.5*x*x,0)],'x ignored entirely':v=>[(v.length-2)*(-.5*Math.log(2*Math.PI)-.5)]},
'concept.message-passing':{'transposed adjacency (outgoing)':spread((a01,a02,a10,a12,a20,a21,h,i,j)=>[a10*i+a20*j,a01*h+a21*j,a02*h+a12*i])},
'concept.adjacency-matrix':{'transposed':spread((f,t,d)=>{const A=Array(9).fill(0);A[f*3+t]=1;if(!d)A[t*3+f]=1;return A})},
'concept.bellman-equation':{'V0 only via action1 etc':spread((v0,v1,a,b,c,d,g)=>[b+g*v1,c+g*v0]),'in-place sweep':spread((v0,v1,a,b,c,d,g)=>{const n=Math.max(a+g*v0,b+g*v1);return[n,Math.max(c+g*n,d+g*v1)]})},
'concept.q-value':{'second outcome never bootstraps':spread((p,r0,r1,v0,v1,g,t0,t1)=>[p*(r0+g*(1-t0)*v0)+(1-p)*r1])},
'concept.latent-variable':{'constant [.3,.7]':v=>[.3,.7],'max over z':spread((a,b,c,d)=>[Math.max(a,b),Math.max(c,d)])},
'concept.adversarial-game':{'D loss averaged .5':spread((r,f)=>[(softplus(-r)+softplus(f))/2,softplus(-f),sig(f)-1]),'gradient of D fake loss':spread((r,f)=>[softplus(-r)+softplus(f),softplus(-f),-sig(f)]),'gradient -1 for a negative logit':spread((r,f)=>[softplus(-r)+softplus(f),softplus(-f),f<0?-1:sig(f)-1])},
'concept.policy-gradient':{'sigmoid(|theta|)':spread((t,a,b)=>{const p=sig(Math.abs(t)),g=p*(1-p)*(a-b);return[p,p*a+(1-p)*b,g,g]})},
'concept.monte-carlo':{'n denominators':v=>{const n=v.length,m=v.reduce((a,b)=>a+b)/n;if(n===1)return[m,0,0,0];const s=v.reduce((a,x)=>a+(x-m)**2,0)/n;return[m,s,Math.sqrt(s/n),1]}},
'concept.markov-chain':{'P*col':spread((p,a,b)=>[p*a+(1-p)*(1-a),p*b+(1-p)*(1-b)])},
'concept.bayes-rule':{'normalize likelihood':spread((p,a,b)=>[a/(a+b),b/(a+b),p*a+(1-p)*b])},
};

const mutantsOf=exercise=>exercise.topicId.startsWith('unit.architecture.')?architecture[exercise.topicId.split('.').pop()]:
  byTopic[exercise.topicId]??byFunction[runnerSpec(exercise,'python').entrypoint]??{};

/**
 * Известные пробелы. Дополнительный пример один на задание, а у positions.transfer-a уже четыре опубликованных: больше проверяющий не примет.
 * Каждую из этих ошибок, кроме «no lower clamp» и «display=sign(pred)», отвергают примеры другого задания той же темы.
 */
const knownSurvivors=[
  'unit.neuron.activation.transfer-a / relu g0=1',
  'unit.transformer.positions.transfer-a / all pairs angle=pos (base ignored)',
  'unit.transformer.positions.transfer-a / wrong exponent',
  // Свободное место одно, а один пример не отвергает и это, и «truncation»: обрезка до −8 скрывает разницу. Граница −8 есть в формуле, а int() и `as i64` ошибаются молча.
  'unit.frontier.quantization.guided / no lower clamp',
  'unit.frontier.quantization.transfer-a / no lower clamp',
  'unit.frontier.quantization.transfer-b / no lower clamp',
  // Один пример не проверяет и нижнюю границу −1, и показ без обрезки. Забытая нижняя граница вероятнее, чем знак вместо обрезки.
  'unit.frontier.denoiser-training.guided / display=sign(pred)',
  'unit.frontier.denoiser-training.transfer-a / display=sign(pred)',
  'unit.frontier.denoiser-training.transfer-b / display=sign(pred)',
  'unit.gan.diversity.transfer-a / exclusive bounds',
  'unit.gan.diversity.transfer-b / exclusive bounds',
  'unit.rl.q-learning.guided / flags ignored',
  'concept.derivative.transfer-b / x^2 as the derivative',
  'concept.exponential.transfer-b / no max shift',
  'concept.entropy.transfer-b / no zero skip',
  'concept.softmax.transfer-b / exp without max shift',
  'concept.cross-entropy.transfer-a / log of softmax',
];

test('open examples reject every plausible wrong solution, except the listed gaps',()=>{
  const survivors=[];let pairs=0;
  for(const exercise of practiceTopics.flatMap(topic=>topic.exercises)){
    const {atol,rtol}=runnerSpec(exercise,'javascript');
    for(const [name,wrong] of Object.entries(mutantsOf(exercise))){
      pairs++;
      if(gradedFixtures(exercise).every(({input,output})=>equivalent(wrong(...Object.values(JSON.parse(input))),JSON.parse(output),atol,rtol)))survivors.push(`${exercise.id} / ${name}`);
    }
  }
  assert.equal(pairs,755); // a renamed topic or function must not silently drop its mutants
  assert.deepEqual(survivors,knownSurvivors);
});
