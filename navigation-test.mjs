import assert from 'node:assert/strict'
import * as T from 'three'
import {launch} from './src/navigation.js'
import {pose} from './src/whale.js'
import {U} from './src/world.js'
import {evolve} from './src/ocean.js'
const vessel=launch(new T.Scene())
for(const storm of [0,1]){
 U.storm.value=storm;U.amp.value=1+.08*storm
 for(const preview of [true,false]){
  let total=0,previous,min=10,max=-10
  for(let i=0;i<=280;i++){
   const time=i/20
   U.phase.value=preview?5.05:time
   evolve(time)
   const {pos,dir}=vessel.update(time,preview,time)
   const delta=pos.clone().sub(pose(U.phase.value).p).setY(0)
   assert(Math.abs(delta.length()-12.4)<1e-5)
   assert(new T.Vector3(1,0,0).applyQuaternion(vessel.group.quaternion).setY(0).normalize().dot(dir)>.9999)
   assert(U.trail.value[0].distanceTo(new T.Vector2(pos.x,pos.z))>2.9)
   if(previous)total+=Math.atan2(previous.x*delta.z-previous.z*delta.x,previous.dot(delta))
   previous=delta
   min=Math.min(min,pos.y);max=Math.max(max,pos.y)
  }
  assert(max-min>.2)
  assert(Math.abs(total-2*Math.PI)<1e-5)
  console.log({preview,storm,degrees:Math.round(total*180/Math.PI),min,max})
 }
}
