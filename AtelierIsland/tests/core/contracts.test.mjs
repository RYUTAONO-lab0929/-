import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createGame,dispatch,serialize,parseSave} from '../../src/core/index.js'
import {data} from './fixtures.mjs'

const dir=new URL('../contracts/',import.meta.url)
for(const file of readdirSync(dir).filter(f=>f.endsWith('.json'))) {
  const {name,seed,clock,steps}=JSON.parse(readFileSync(new URL(file,dir),'utf8'))
  test(name,()=>{
    const ctx={clock,data}
    let state=createGame({seed,...ctx})
    for(const step of steps) {
      ctx.clock=step.clock??ctx.clock
      const result=dispatch(state,step.action,ctx)
      state=parseSave(serialize(result.state))
      const actual={...result.events.find(e=>e.type==='appraised'),ok:result.ok,
        error:result.error?.code,wallet:state.wallet,mailCount:state.mail.length}
      for(const [key,value] of Object.entries(step.expect)) {
        assert.deepEqual(actual[key],value,step.action.type+' '+key)
      }
    }
  })
}
