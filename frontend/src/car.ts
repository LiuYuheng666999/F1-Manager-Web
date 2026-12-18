import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {tires,type Car} from './types'
export function label(text:string,bg:string,fg:string,size=90){
 const c=document.createElement('canvas');c.width=768;c.height=128
 const x=c.getContext('2d')!;x.fillStyle=bg;x.fillRect(0,0,768,128);x.fillStyle=fg;x.font='italic 1000 '+size+'px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(text,384,68,720)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex
}
export function merge(group:T.Group){
 const by=new Map<T.Material,T.BufferGeometry[]>()
 for(const o of [...group.children]){
 if(!(o instanceof T.Mesh)||Array.isArray(o.material))continue
 o.updateMatrix();const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
 g.applyMatrix4(o.matrix);g.deleteAttribute('uv');if(!g.attributes.normal)g.computeVertexNormals()
 if(!by.has(o.material))by.set(o.material,[])
 by.get(o.material)!.push(g);group.remove(o)
 }
 for(const [m,geo] of by){const obj=new T.Mesh(mergeGeometries(geo),m);obj.castShadow=obj.receiveShadow=true;group.add(obj);geo.forEach(g=>g.dispose())}
}
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export function makeCar(color:string,team:string,number:number){
 const root=new T.Group(),body=new T.Group(),low=new T.Group();root.add(body,low)
 const mat=(c:string,r=.37,m=.23)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,side:T.DoubleSide})
 const paint=mat(color,.24,.32),carbon=mat('#11161e'),black=mat('#0e0e11',.7,.08),steel=mat('#78818c',.21,.75),rim=mat('#252833',.42,.62),white=mat('#eeeff5'),visor=mat('#1a385a',.14,.76)
 const brake=new T.MeshBasicMaterial({color:0xff3227})
 function piece(p:T.Group,geometry:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){const o=new T.Mesh(geometry,m);o.position.set(x,y,z);p.add(o);return o}
 function box(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,p=body,r=0){
 return piece(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
 }
 function rod(a:T.Vector3,b:T.Vector3,r:number,m=carbon){
 const c=a.clone().lerp(b,.5),o=piece(body,new T.CylinderGeometry(r,r,a.distanceTo(b),8),m,c.x,c.y,c.z)
 o.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize())
 }
 function loft(m:T.Material,sections:number[][],offset=0){
 const pos:number[]=[],idx:number[]=[]
 sections.forEach(([x,y,w,h],i)=>{
 for(let k=0;k<20;k++){
 let a=k*Math.PI/10;pos.push(x,y+h*Math.sin(a),offset+w*Math.cos(a))
 if(i){const u=i*20+k,t=i*20+(k+1)%20;idx.push(u-20,t-20,t,u-20,t,u)}
 }})
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();piece(body,g,m)
 }
 box(carbon,-.24,.135,0,3.85,.076,1.65,body,.03)
 loft(paint,[[-2.02,.4,.12,.14],[-1.5,.52,.21,.32],[-.69,.56,.38,.4],[.42,.464,.355,.29],[1.15,.435,.288,.218],[2.54,.3,.09,.08],[2.66,.28,.025,.04]])
 loft(carbon,[[-1.98,.63,.07,.04],[-.98,.84,.155,.22],[-.63,.94,.19,.25],[-.51,.96,.18,.225]])
 piece(body,new T.SphereGeometry(.16,20,14),black,-.49,1.046,0).scale.set(.36,.82,1)
 box(paint,-1.18,.955,0,1.19,.18,.026).rotation.z=.24
 box(black,.005,.719,0,.92,.088,.59,body,.04)
 piece(body,new T.SphereGeometry(.205,24,16),white,-.145,.825,0)
 piece(body,new T.SphereGeometry(.211,24,16),visor,-.135,.852,0).scale.set(1,.36,.99)
 rod(v(.47,.707,0),v(.35,1,0),.027)
 piece(body,new T.TorusGeometry(.35,.035,8,28,Math.PI),carbon,-.07,.99,0).rotation.set(Math.PI/2,0,-Math.PI/2)
 for(const s of [-1,1]){
 const z=(x:number)=>x*s
 loft(paint,[[-1.8,.3,.01,.08],[-1.12,.37,.22,.17],[-.15,.445,.374,.24],[.4,.493,.34,.208],[.54,.52,.28,.164]],z(.455))
 loft(carbon,[[-1.47,.33,.06,.07],[-.65,.36,.18,.11],[.38,.42,.134,.118]],z(.636))
 box(carbon,-.26,.171,z(.805),2.8,.09,.044)
 box(paint,.28,.792,z(.65),.19,.1,.24,body,.033)
 rod(v(.21,.63,z(.35)),v(.31,.78,z(.68)),.014)
 rod(v(-.46,.78,z(.3)),v(-.14,1,z(.32)),.035)
 rod(v(-.14,1,z(.32)),v(.15,1,z(.29)),.03)
 for(const x of [-1.78,1.78]){
 for(const y of [.23,.45])for(const dx of [-.39,.4])rod(v(x+dx,y+.058,z(.18)),v(x,y,z(.805)),.022)
 rod(v(x-.13,.63,z(.16)),v(x,.22,z(.74)),.019,steel)
 }
 box(carbon,2.42,.247,z(.95),.61,.28,.038,body,.016)
 box(paint,-2.285,.772,z(.543),.52,.493,.048,body,.023)
 box(carbon,-2.28,.78,z(.57),.38,.216,.01)
 rod(v(-1.89,.21,z(.08)),v(-2.25,.81,z(.08)),.043)
 }
 for(let n=0;n<4;n++)box(n===2?paint:carbon,2.62-n*.13,.163+n*.059,0,.177,.037,1.92).rotation.z=-.22
 for(let j=-4;j<=4;j++)box(carbon,-1.977,.158,.132*j,.47,.193,.03).rotation.z=-.16
 box(carbon,-2.24,.678,0,.39,.058,1.09).rotation.z=.21
 box(carbon,-2.39,.827,0,.185,.26,1.083,body,.027)
 box(paint,-2.422,.971,0,.155,.035,1.105)
 box(carbon,-2.194,.356,0,.24,.32,.198)
 for(let j=0;j<5;j++)box(brake,-2.326,.278+j*.038,0,.012,.023,.101)
 piece(body,new T.CylinderGeometry(.094,.094,.235,16),steel,-2.064,.549,0).rotation.z=Math.PI/2
 piece(body,new T.CylinderGeometry(.081,.081,.015,16),black,-2.19,.549,0).rotation.z=Math.PI/2
 for(const s of [-1,1]){
 rod(v(-1.46,.75,.078*s),v(-.77,.965,.169*s),.027,paint)
 rod(v(-1.0,.506,.515*s),v(.29,.566,.822*s),.034,carbon)
 box(carbon,-1.3,.161,s*.742,.38,.21,.035).rotation.z=-.26
}
merge(body)
 const logo=new T.MeshBasicMaterial({map:label(team.split(' ')[0].toUpperCase().split('').join(' '),'#10141a',color,94)})
 const flap=piece(body,new T.PlaneGeometry(1.04,.217),logo,-2.486,.829,0);flap.rotation.y=-Math.PI/2
 const line=mat('#ffcc2c')
 const wheels=[0,1,2,3].map(i=>{
 const outer=new T.Group(),wheel=new T.Group(),s=i%2?1:-1,depth=i<2?.329:.397
 outer.position.set(i<2?1.78:-1.78,.361,s*(1-depth/2));root.add(outer);outer.add(wheel)
 const profile=[[.212,-.5],[.313,-.5],[.346,-.47],[.36,-.39],[.36,.39],[.346,.47],[.313,.5],[.212,.5],[.212,-.5]].map(([a,b])=>new T.Vector2(a,b*depth))
 piece(wheel,new T.LatheGeometry(profile,36),black).rotation.x=Math.PI/2
 for(const [radius,width,m] of [[.293,.009,line],[.315,.003,line],[.236,.01,steel]] as const)piece(wheel,new T.TorusGeometry(radius,width,6,36),m,0,0,s*depth*.502)
 piece(wheel,new T.CylinderGeometry(.218,.218,depth*.93,32),rim).rotation.x=Math.PI/2
 piece(wheel,new T.CylinderGeometry(.135,.135,depth*.95,28),steel).rotation.x=Math.PI/2
 for(let k=0;k<10;k++){
 const a=k*Math.PI/5;box(carbon,.112*Math.sin(a),.112*Math.cos(a),s*depth*.49,.027,.205,.017,wheel).rotation.z=-a
 }
 piece(wheel,new T.CylinderGeometry(.05,.05,depth+.02,8),line).rotation.x=Math.PI/2
 merge(wheel);return {outer,wheel}
 })
 box(paint,0,.428,0,4.61,.51,1.14,low);box(carbon,-2.3,.81,0,.32,.292,1.12,low)
 for(let x of [-1.78,1.78])for(let z of [-.803,.803])box(black,x,.36,z,.72,.72,.39,low)
 merge(low)
 const shadowMask=document.createElement('canvas');shadowMask.width=shadowMask.height=128
 const ctx=shadowMask.getContext('2d')!,fade=ctx.createRadialGradient(64,64,12,64,64,64)
 fade.addColorStop(0,'#000');fade.addColorStop(.54,'#000c');fade.addColorStop(1,'#0000')
 ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowMask),transparent:true,opacity:.91,depthWrite:false})
 piece(root,new T.PlaneGeometry(6.1,2.85),shadow,0,.055,0).rotation.x=-Math.PI/2
 return {root,update(c:Car,detail:boolean){
 body.visible=detail;low.visible=!detail
 root.position.y=c.lane>7.7?.05:0
 body.rotation.z=c.ax*.0013;body.rotation.x=c.ay*.00082;body.position.y=-Math.min(.038,c.down*.000002)
 brake.color.set(c.brake>.15?'#ff2d15':'#701010')
 line.color.set(tires[c.compound]);flap.rotation.x=c.drs?-.72:0
 wheels.forEach(({outer,wheel},i)=>{outer.visible=detail;outer.rotation.y=i<2?-c.steer:0;wheel.rotation.z=-c.s/.36})
 }}
}
