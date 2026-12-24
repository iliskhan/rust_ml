import {useId, useRef, type ReactNode} from 'react'
import {TopicAnimation} from './TopicAnimation'
import {useAnimationExample} from './useAnimationExample'
import { lesson as dense } from '../animations/dense/fixture.json'
import { lesson as cnnforward } from '../animations/cnnforward/fixture.json'
import { lesson as cnntraining } from '../animations/cnntraining/fixture.json'
import { lesson as recurrent } from '../animations/recurrent/fixture.json'
import { lesson as bptt } from '../animations/bptt/fixture.json'
import { lesson as transformerforward } from '../animations/transformerforward/fixture.json'
import { lesson as embeddings } from '../animations/embeddings/fixture.json'
import { lesson as transformerblock } from '../animations/transformerblock/fixture.json'
import { lesson as crossmask } from '../animations/crossmask/fixture.json'
import { lesson as sampling } from '../animations/sampling/fixture.json'
import { lesson as outputtraining } from '../animations/outputtraining/fixture.json'
import { lesson as tinytraining } from '../animations/tinytraining/fixture.json'
import { lesson as bpe } from '../animations/bpe/fixture.json'
import { lesson as swiglu } from '../animations/swiglu/fixture.json'
import { lesson as lora } from '../animations/lora/fixture.json'
import { lesson as vit } from '../animations/vit/fixture.json'
import { lesson as moe } from '../animations/moe/fixture.json'
import { lesson as mla } from '../animations/mla/fixture.json'
import { lesson as exactsoftmax } from '../animations/exactsoftmax/fixture.json'
import { lesson as ssm } from '../animations/ssm/fixture.json'
import { lesson as unetdit } from '../animations/unetdit/fixture.json'

const films={dense,cnnforward,cnntraining,recurrent,bptt,transformerforward,embeddings,transformerblock,crossmask,sampling,outputtraining,tinytraining,bpe,swiglu,lora,vit,moe,mla,exactsoftmax,ssm,unetdit}
type Slug=keyof typeof films

/** Keep each lab's complete snapshot in its existing parent, including training history. */
export function CoreTopicFilm<T>({slug,current,example,restore,onPlayback,children}: {
  slug:Slug; current:T; example:NoInfer<T>; restore:(value:T)=>void; onPlayback?:()=>void; children:ReactNode
}) {
  const instance=useId()
  const target=films[slug].target+instance.replaceAll(':','')
  const videoRef=useRef<HTMLVideoElement>(null)
  const controls=useAnimationExample(current, value=>{videoRef.current?.pause();restore(value)},example)
  function pauseForLab(event:{target:EventTarget|null}) {
    if(event.target instanceof Element && !event.target.closest('.lesson-animation')) videoRef.current?.pause()
  }
  return <div onInputCapture={pauseForLab} onClickCapture={pauseForLab} onKeyDownCapture={pauseForLab}>
    <TopicAnimation film={{...films[slug],target}} videoRef={videoRef} example={controls} onPlayback={onPlayback}/>
    <div id={target} className="lesson-anchor" tabIndex={-1}>{children}</div>
  </div>
}
