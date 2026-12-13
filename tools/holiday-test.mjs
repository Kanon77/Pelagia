// Exercise the real Christmas collision envelope, including a theme change
// with the shark already on the far side of the reef.
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {school} from '../life.js';
import {createReef} from '../reef.js';
import {parseCloudLink,recordShelf} from '../radio.js';

assert.equal(recordShelf[0].local,'assets/noel/snowbox.m4a');
assert.equal(recordShelf[0].time,'1:23');
assert.equal(new Set(recordShelf.filter(row=>!row.local).map(row=>row.id)).size,3);
assert.deepEqual(parseCloudLink('分享 https://music.163.com/#/song?id=36731197&uid=9'),{kind:'song',id:'36731197'});
assert.deepEqual(parseCloudLink('https://y.music.163.com/m/playlist?id=7654321'),{kind:'playlist',id:'7654321'});
assert.deepEqual(parseCloudLink('12345'),{kind:'playlist',id:'12345'});
for(const value of ['0x31','javascript:123','https://music.163.com.attacker.test/song?id=12345','https://music.163.com/song?id=12%22','https://music.163.com/user?id=123']){
 assert.equal(parseCloudLink(value),null);
}

const reef=createReef(),offset=new THREE.Vector3();
for(const fromStart of [true,false]){
 const {step,animals,seasonal}=school(new THREE.Scene(),reef,fromStart);
 const shark=animals.find(a=>a.kind==='shark'),interval=1/60;
 const prev=shark.pos.clone(),sections=[];
 const timing=fromStart?0:12;
 let worst=0,speed=0,water=0,contact=0,run=0,stalled=0;
 for(let i=1;i<=60*96;i++){
   const t=i*interval;
   const noel=fromStart?1:t<=timing?0:1-Math.exp(-2.39*(t-timing));
   step(interval,t,{noel,dark:noel,rain:0});
   for(const [j,a] of animals.entries()){
     assert(Number.isFinite(a.pos.lengthSq()));
     water=Math.max(water,a.pos.y+a.top);
     speed=Math.max(speed,a.pos.distanceTo(a.start)/interval);
     for(let k=0;k<j;k++)contact=Math.max(contact,a.r+animals[k].r-a.pos.distanceTo(animals[k].pos));
     if(!fromStart&&t<timing+3)continue;
     for(const rock of seasonal){
       if(a.pos.distanceToSquared(rock.pos)>(a.reach+rock.r)**2)continue;
       for(const part of a.parts){
         worst=Math.max(worst,part.r+rock.r-offset.copy(a.pos).add(part.d).distanceTo(rock.pos));
       }
     }
   }
   if(i%60===0){
     run=shark.pos.distanceTo(prev)<.125?run+1:0;
     stalled=Math.max(stalled,run);prev.copy(shark.pos);
     if(t>=timing+5)sections.push(shark.pos.x);
   }
 }
 let crossings=0;
 for(let j=1;j<sections.length;j++)if(sections[j-1]<0&&sections[j]>=0)crossings++;
 console.log('Christmas simulation',{fromStart,crossings,stalled,speed,water,worst,contact});
 assert(speed<=1.981&&water<2.05&&contact<.06);
 assert(worst<.035,'A swimmer clips a branch');
 assert(stalled<4&&crossings>=3,'Whale shark cannot complete its route');
}
