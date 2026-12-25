/* partmoor 0.3.0 input | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Movement and look for first-person games: touch stick + drag to look, mouse look with pointer lock, held keys.
 * The stick itself is nipplejs (MIT). This wraps it with what went wrong in real games: the swipe-back edge, letting go when the
 * tab hides or a menu opens, a second finger for looking, mouse clicks passing through, and one `move` for stick and keys.
 * Read `input.move` every frame; turn the camera in onLook(dx, dy). */
/* nipplejs 1.0.4
The MIT License (MIT)

Copyright (c) 2025 Yoann Moinet <yoann.moinet@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const createStick = (() => { const module = { exports: {} }, exports = module.exports;
!function(t,i){"object"==typeof exports&&"undefined"!=typeof module?i(exports):"function"==typeof define&&define.amd?define(["exports"],i):i((t="undefined"!=typeof globalThis?globalThis:t||self).nipplejs={})}(this,(function(t){"use strict";const i="dynamic",e="semi",s="static",o="undefined"!=typeof window&&"ontouchstart"in window,n={start:"mousedown",move:"mousemove",end:"mouseup, mouseleave",pressure:"webkitmouseforcechanged"};let r,d;"undefined"!=typeof window&&!!window.PointerEvent?r={start:"pointerdown",move:"pointermove",end:"pointerup, pointercancel, pointerleave",pressure:"webkitmouseforcechanged"}:o?(r={start:"touchstart",move:"touchmove",end:"touchend, touchcancel",pressure:"webkitmouseforcechanged"},d=n):r=n;const h=r,a=d,l=Math.PI/4,c=Math.PI/2,p=(t,i)=>{const e=i.x-t.x,s=i.y-t.y;return Math.sqrt(e*e+s*s)},u=t=>t*(Math.PI/180),f=t=>t*(180/Math.PI),y=new Map,m=t=>{y.has(t)&&clearTimeout(y.get(t)),y.set(t,setTimeout(t,100))},g=(t,i,e)=>{const s=i.split(/[ ,]+/g);for(let i=0;i<s.length;i+=1)t.addEventListener(s[i],e,!1)},v=(t,i,e)=>{const s=i.split(/[ ,]+/g);for(let i=0;i<s.length;i+=1)t.removeEventListener(s[i],e)},x=t=>"force"in t?t.force:"pressure"in t?t.pressure:"webkitForce"in t?t.webkitForce/3:"buttons"in t&&0!==t.buttons?1:0,b=(t,i)=>({identifier:"identifier"in i?i.identifier:"pointerId"in i?i.pointerId:1,isTouch:"touches"in t||"changedTouches"in t,position:{x:i.pageX,y:i.pageY},pressure:x(i),type:t.type,initial:t,raw:i}),k=()=>({x:window.scrollX,y:window.scrollY}),w=(t,i)=>{const{left:e,top:s,right:o,bottom:n,x:r,y:d}=i;s||o||n||e?$(t.style,{top:s,right:o,bottom:n,left:e}):(z(r)||z(d))&&$(t.style,{left:z(r)?`${r}px`:void 0,top:z(d)?`${d}px`:void 0})},T=(t,i="")=>({[t]:i}),$=(t,i)=>{for(const e in i)Object.hasOwn(i,e)&&(t[e]=i[e]);return t},z=t=>"number"==typeof t&&!isNaN(t),O={debug:0,info:1,warning:2,error:3,none:4};let I="warning";class j{constructor(t){this.uid=0,this.index=0,this.name="super",this._domHandlers_=new Map,this._handlers_={},this.name=t,this.log("construct",this.name,this.index)}mapOnEvents(t,i){const e=t.split(/[ ,]+/g);for(let t=0;t<e.length;t+=1)i(e[t])}on(t,i){this.mapOnEvents(t,(t=>{this._handlers_[t]=this._handlers_[t]||new Set,this._handlers_[t].add(i)}))}off(t,i){void 0===t?this._handlers_={}:this.mapOnEvents(t,(t=>{void 0===i?this._handlers_[t]=new Set:this._handlers_[t]&&this._handlers_[t].delete(i)}))}trigger(t,i){this.mapOnEvents(t,(t=>{this.log(`- "${t}" [trigger]`);const e=this._handlers_[t];if(e&&e.size){const s=[...e];for(const e of s)e.call(this,{type:t,target:this,data:i})}}))}bindEvt(t,i,e){const s=t=>{for(const s of(t=>{t.type.toLowerCase().includes("move")&&t.preventDefault();const i=[];if("changedTouches"in t)for(const e of Array.from(t.changedTouches))e&&i.push(e);else i.push(t);return i.map((i=>b(t,i)))})(t))this.log(`- "${i}" [dom:trigger:${s.identifier}]`),e.call(this,s)};this._domHandlers_.set(e,s),g(t,h[i],s),a?.[i]&&g(t,a[i],s)}unbindEvt(t,i,e){const s=this._domHandlers_.get(e);s?(v(t,h[i],s),a?.[i]&&v(t,a[i],s),this._domHandlers_.delete(e)):this.error(`Internal handler not found for event ${i}.`,e)}logPrefix(){return{super:"",joystick:"  ",collection:"    ",factory:"      "}[this.name]}logSuffix(){return`[${this.name}|${this.uid}]`}static get logLevel(){return I}static set logLevel(t){I=t}log(...t){O[I]<=O.debug&&console.log(this.logPrefix(),...t,this.logSuffix())}info(...t){O[I]<=O.info&&console.info(this.logPrefix(),...t,this.logSuffix())}warn(...t){O[I]<=O.warning&&console.warn(this.logPrefix(),...t,this.logSuffix())}error(...t){O[I]<=O.error&&console.error(this.logPrefix(),...t,this.logSuffix())}}const E=class t extends j{constructor(i,e){super("joystick"),this.direction={},this.defaults={size:100,threshold:.1,color:"white",fadeTime:250,dataOnly:!1,restJoystick:!0,restOpacity:.5,mode:"dynamic",zone:document.body,lockX:!1,lockY:!1,shape:"circle"},this.position=e.position,this.frontPosition=e.frontPosition,this.collection=i,this.options={...this.defaults,...e},"dynamic"===this.options.mode&&(this.options.restOpacity=0),this.uid=t.index++,this.ui={el:document.createElement("div"),back:document.createElement("div"),front:document.createElement("div")}}init(){this.options.dataOnly||this.buildEl(),this.trigger("added",this),this.trigger("joystickCreated",this)}get identifier(){return this._identifier}set identifier(t){z(t)?(this._identifier=t,this.trigger("attached",{collection:this.collection,joystick:this,identifier:t})):(this.trigger("detached",{collection:this.collection,joystick:this,identifier:this._identifier}),this._identifier=void 0)}resolveColors(){const t=this.options.color;return"object"==typeof t&&null!==t?t:{front:t,back:t}}buildEl(){this.ui.el.className=`joystick collection_${this.collection.uid}`,this.ui.back.className="back",this.ui.front.className="front",this.ui.el.setAttribute("id",`joystick_${this.collection.uid}_${this.uid}`),this.ui.el.appendChild(this.ui.back),this.ui.el.appendChild(this.ui.front);const t=`${this.options.fadeTime}ms`,i=T("borderRadius","50%"),e=T("transition",`opacity ${t}`),s=this.resolveColors();$(this.ui.el.style,{position:"absolute",opacity:this.options.restOpacity.toString(),display:"block",zIndex:"999",touchAction:"none",userSelect:"none",...e}),$(this.ui.back.style,{position:"absolute",display:"block",width:`${this.options.size}px`,height:`${this.options.size}px`,left:"0",marginLeft:-this.options.size/2+"px",marginTop:-this.options.size/2+"px",background:s.back,..."circle"===this.options.shape?i:{}}),$(this.ui.front.style,{width:this.options.size/2+"px",height:this.options.size/2+"px",position:"absolute",display:"block",left:"0",marginLeft:-this.options.size/4+"px",marginTop:-this.options.size/4+"px",background:s.front,opacity:".5",transform:"translate(0px, 0px)",...i})}get pressure(){return this._pressure??0}set pressure(t){t!==this._pressure&&(this._pressure=t,this.trigger("pressure",t))}startPressureInterval(t){this.pressureInterval||(this.pressureInterval=window.setInterval((()=>{this.pressure=x(t)}),100))}stopPressureInterval(){clearInterval(this.pressureInterval),this.pressureInterval=void 0}addToDom(){this.options.dataOnly||this.options.zone.contains(this.ui.el)||this.options.zone.appendChild(this.ui.el)}removeFromDom(){!this.options.dataOnly&&this.options.zone.contains(this.ui.el)&&this.options.zone.removeChild(this.ui.el)}clearTimeouts(){clearTimeout(this.removeTimeout),clearTimeout(this.showTimeout),clearTimeout(this.restTimeout),clearTimeout(this.activeTimeout),this.removeTimeout=void 0,this.showTimeout=void 0,this.restTimeout=void 0,this.activeTimeout=void 0}start(t,i){this.trigger("start",this),this.clearTimeouts(),this.options.dataOnly?"function"==typeof i&&i.call(this):(this.addToDom(),this.startPressureInterval(t),requestAnimationFrame((()=>{this.ui.el.style.opacity="1"})),this.showTimeout=window.setTimeout((()=>{this.showTimeout=void 0,this.trigger("shown",this),"function"==typeof i&&i.call(this)}),this.options.fadeTime))}end(t){if(this.resetDirection(),this.clearTimeouts(),this.stopPressureInterval(),this.pressure=0,this.trigger("end",this),this.options.dataOnly)"function"==typeof t&&t.call(this);else{if(this.ui.el.style.opacity=this.options.restOpacity.toString(),this.options.restJoystick){const i=this.options.restJoystick,e={x:!0===i||!1!==i.x?0:this.frontPosition.x,y:!0===i||!1!==i.y?0:this.frontPosition.y};this.setPosition(t,e)}clearTimeout(this.removeTimeout),this.removeTimeout=window.setTimeout((()=>{this.removeTimeout=void 0,this.ui.el.style.display=this.options.mode===i?"none":"block",this.trigger("hidden",this),this.options.mode===i&&(this.trigger("removed",this),this.destroy()),"function"==typeof t&&t.call(this)}),this.options.fadeTime)}}setTransition(t=!1,i){if(t){const t=100,e=$(T("transition",`transform ${`${t}ms`}`),T("transform",`translate(${this.frontPosition.x}px, ${this.frontPosition.y}px)`));$(this.ui.front.style,e),clearTimeout(this.activeTimeout),this.activeTimeout=window.setTimeout((()=>{this.activeTimeout=void 0,"function"==typeof i&&i.call(this)}),t)}else $(this.ui.front.style,T("transition","none"))}setPosition(t,i){this.frontPosition={x:i.x,y:i.y},this.setTransition(!0),clearTimeout(this.restTimeout),this.restTimeout=window.setTimeout((()=>{this.restTimeout=void 0,"function"==typeof t&&t.call(this),this.setTransition(!1),this.trigger("rested",this)}),this.options.fadeTime)}resetDirection(){this.direction={}}computeDirectionAndTriggerEvents(t){const i=t.angle.radian,e={};return i>l&&i<3*l&&!t.lockX?e.angle="up":i>-l&&i<=l&&!t.lockY?e.angle="left":i>3*-l&&i<=-l&&!t.lockX?e.angle="down":t.lockY||(e.angle="right"),t.lockY||(e.x=i>-c&&i<c?"left":"right"),t.lockX||(e.y=i>0?"up":"down"),t.angle={radian:u(180-t.angle.degree),degree:180-t.angle.degree},this.triggerDirectionEvents(t,e),t}triggerDirectionEvents(t,i){if(t.force>this.options.threshold){const e={x:this.direction.x,y:this.direction.y,angle:this.direction.angle};this.direction=i,t.direction=i,e.x!==i.x&&this.trigger(`plain plain:${i.x}`,t),e.y!==i.y&&this.trigger(`plain plain:${i.y}`,t),e.angle!==i.angle&&this.trigger(`dir dir:${i.angle}`,t)}else this.resetDirection();this.trigger("move",t)}destroy(){this.clearTimeouts(),this.identifier=void 0,this.removeFromDom(),this.trigger("joystickDestroyed",this),this.off()}};E.index=0;let _=E;const C=class t extends j{constructor(o,n){super("collection"),this.all=new Map,this.idles=new Set,this.actives=new Map,this.resting=new Map,this.parentIsFlex=!1,this.defaults={catchDistance:200,color:"white",dataOnly:!1,dynamicPage:!1,fadeTime:250,follow:!1,lockX:!1,lockY:!1,maxNumberOfJoysticks:10,mode:i,multitouch:!1,position:{top:"0px",left:"0px"},restJoystick:!0,restOpacity:.5,shape:"circle",size:100,threshold:.1,zone:document.body},this.factory=o,this.uid=t.index++,this.options={...this.defaults,...n},this.options.mode!==s&&this.options.mode!==e||(this.options.multitouch=!1),this.options.multitouch||(this.options.maxNumberOfJoysticks=1);const r=this.options.zone.parentElement&&getComputedStyle(this.options.zone.parentElement);"flex"===r?.display&&(this.parentIsFlex=!0);"static"===getComputedStyle(this.options.zone).position&&this.warn('The zone element has no CSS "position" set (it is "static").',"Joysticks may not be positioned correctly.",'Set "position: relative" (or absolute/fixed) on the zone element.'),this.box=this.options.zone.getBoundingClientRect(),this.bindEvt(this.options.zone,"start",this.processOnStart),$(this.options.zone.style,{touchAction:"none",userSelect:"none",webkitUserSelect:"none"}),"undefined"!=typeof ResizeObserver&&(this.resizeObserver=new ResizeObserver((()=>{this.reposition()})),this.resizeObserver.observe(this.options.zone))}init(){if(this.trigger("collectionCreated",this),this.options.mode===s){this.createJoystick(this.options.position).addToDom()}}getJoystickByUid(t){return void 0===t?this.all.values().next().value:this.all.get(t)}bindJoystick(t){t.on("joystickDestroyed",(()=>{this.deleteJoystickFromLists(t)})),t.on("attached",(i=>{this.idles.delete(i.data.joystick.uid),this.actives.set(i.data.identifier,t)})),t.on("detached",(t=>{this.idles.add(t.data.joystick.uid),this.deleteIdentifierFromLists(t.data.identifier)})),t.on("end",(i=>{z(i.data.identifier)&&(this.actives.delete(i.data.identifier),this.resting.set(i.data.identifier,t)),this.idles.add(i.data.uid)})),t.on("start",(t=>{z(t.data.identifier)&&this.resting.delete(t.data.identifier)})),t.on("hidden",(t=>{z(t.data.identifier)&&this.resting.delete(t.data.identifier)})),t.on("pressure",(i=>{this.trigger(`pressure ${t.uid}:pressure`,i.data)})),t.on("attached detached",(t=>{const i=`${t.type} ${t.data.joystick.uid}:${t.type}`;this.trigger(i,t.data)})),t.on("added start shown hidden rested removed end joystickCreated joystickDestroyed",(t=>{const i=`${t.type} ${t.data.uid}:${t.type}`;this.trigger(i,t.data)})),t.on("move",(t=>{this.trigger(`move ${t.data.instance.uid}:move`,t.data)})),t.on("dir dir:up dir:right dir:down dir:left",(t=>{const i=`${t.type} ${t.data.instance.uid}:${t.type}`;this.trigger(i,t.data)})),t.on("plain plain:up plain:right plain:down plain:left",(t=>{const i=`${t.type} ${t.data.instance.uid}:${t.type}`;this.trigger(i,t.data)}))}deleteJoystickFromLists(t){this.deleteUidFromLists(t.uid),z(t.identifier)&&this.deleteIdentifierFromLists(t.identifier)}deleteUidFromLists(t){this.all.delete(t),this.idles.delete(t)}deleteIdentifierFromLists(t){this.actives.delete(t),this.resting.delete(t)}getOrCreate(t){if(this.options.mode===e||this.options.mode===s){const i=this.idles.values().next().value;if(z(i)){const t=this.all.get(i);if(t)return t;this.error(`Couldn't find the joystick ${i}. Creating a new one.`),this.deleteUidFromLists(i)}if(this.options.mode===e)return this.createJoystick(t);this.warn("Couldn't find the expected joystick. Creating a new one.")}return this.createJoystick(t)}createJoystick(t){const i=this.factory.scroll,e=this.parentIsFlex?i.x:i.x+this.box.left,s=this.parentIsFlex?i.y:i.y+this.box.top;let o,n;if(z(t.x)&&z(t.y))o={x:t.x-e,y:t.y-s},n={x:t.x,y:t.y};else{if(!(t.top||t.right||t.bottom||t.left))return void this.error("Invalid or missing position.",t);{const e=document.createElement("DIV");$(e.style,{visibility:"hidden",position:"absolute",top:t.top,right:t.right,bottom:t.bottom,left:t.left}),this.options.zone.appendChild(e);const s=e.getBoundingClientRect();this.options.zone.removeChild(e),o=t,n={x:s.left+i.x,y:s.top+i.y}}}const r=new _(this,{color:this.options.color,size:this.options.size,threshold:this.options.threshold,fadeTime:this.options.fadeTime,dataOnly:this.options.dataOnly,restJoystick:this.options.restJoystick,restOpacity:this.options.restOpacity,mode:this.options.mode,position:n,zone:this.options.zone,frontPosition:{x:0,y:0},shape:this.options.shape});return this.all.has(r.uid)&&this.error(`Joystick with uid ${r.uid} already exists.`),this.options.dataOnly||(w(r.ui.el,o),w(r.ui.front,r.frontPosition)),this.all.set(r.uid,r),this.idles.add(r.uid),this.bindJoystick(r),r.init(),r}processOnStart(t,i=0){if(this.box=this.options.zone.getBoundingClientRect(),!this.actives.has(t.identifier)&&this.actives.size>=this.options.maxNumberOfJoysticks)return void this.warn("No more joysticks allowed.");const s=this.actives.get(t.identifier)||this.resting.get(t.identifier)||this.getOrCreate(t.position),o=()=>{s.start(t.raw),s.identifier=t.identifier,this.processOnMove(t,!0)};if(this.options.mode===e){p(t.position,s.position)<=this.options.catchDistance?o():i<3?(s.destroy(),this.processOnStart(t,i+1)):this.error("Max semi-mode recursion depth reached.")}else o()}processOnMove(t,i=!1){const e=this.actives.get(t.identifier),s=this.factory.scroll;if(!e)return this.error(`Found zombie joystick onMove with identifier ${t.identifier}`),void this.deleteIdentifierFromLists(t.identifier);this.options.dynamicPage&&this.reposition();const o=e.options.size/2;let n={x:t.position.x,y:t.position.y};this.options.lockX&&(n.y=e.position.y),this.options.lockY&&(n.x=e.position.x);let r=p(n,e.position);const d=((t,i)=>{const e=i.x-t.x,s=i.y-t.y;return f(Math.atan2(s,e))})(n,e.position),h=u(d),a=r/o,l={distance:r,position:n};let c,y;"circle"===e.options.shape?(c=Math.min(r,o),y=((t,i,e)=>{const s=u(e);return{x:t.x-i*Math.cos(s),y:t.y-i*Math.sin(s)}})(e.position,c,d)):(y=((t,i,e)=>({x:Math.min(Math.max(t.x,i.x-e),i.x+e),y:Math.min(Math.max(t.y,i.y-e),i.y+e)}))(n,e.position,o),c=p(y,e.position));let m={x:0,y:0};if(this.options.follow){if(r>o){const t=n.x-y.x,i=n.y-y.y;m={x:t,y:-i},e.position.x+=t,e.position.y+=i,$(e.ui.el.style,{top:e.position.y-(this.box.top+s.y)+"px",left:e.position.x-(this.box.left+s.x)+"px"}),r=p(n,e.position)}}else n=y,r=c;const g=n.x-e.position.x,v=n.y-e.position.y;e.frontPosition={x:g,y:v},this.options.dataOnly||(i&&e.setTransition(!0,(()=>{e.setTransition(!1)})),e.ui.front.style.transform=`translate(${g}px,${v}px)`);const x={position:n,force:a,pressure:t.pressure,distance:r,angle:{radian:h,degree:d},vector:{x:g/o,y:-v/o},raw:l,instance:e,lockX:this.options.lockX,lockY:this.options.lockY,baseDelta:m};e.computeDirectionAndTriggerEvents(x)}processOnEnd(t){const i=this.actives.get(t.identifier);if(!i)return this.error(`Found zombie joystick onEnd with identifier ${t.identifier}`),void this.deleteIdentifierFromLists(t.identifier);i.end()}reposition(){this.factory.scroll=k(),this.box=this.options.zone.getBoundingClientRect();const t=this.factory.scroll;this.all.forEach((i=>{if(i.options.dataOnly)return;const e=i.ui.el.getBoundingClientRect();i.position={x:t.x+e.left,y:t.y+e.top}}))}destroy(){this.resizeObserver&&(this.resizeObserver.disconnect(),this.resizeObserver=void 0),this.unbindEvt(this.options.zone,"start",this.processOnStart),this.all.forEach((t=>{t.destroy()})),this.all.clear(),this.idles.clear(),this.actives.clear(),this.resting.clear(),this.trigger("collectionDestroyed",this),this.off()}};C.index=0;let D=C;const L=new class extends j{constructor(){super("factory"),this.scroll=k(),this.binded=!1,this.joysticksByUid=new Map,this.joysticksByIdentifier=new Map,this.collections=new Set,this.resizeHandler=null,this.scrollHandler=null,this.repositionAll=()=>{this.collections.forEach((t=>{t.reposition()}))},this.refreshScroll=()=>{this.scroll=k()},this.bindResize(),this.bindScroll(),this.trigger("factoryCreated",this)}bindResize(){this.resizeHandler=()=>m(this.repositionAll),g(window,"resize",this.resizeHandler)}bindScroll(){this.scrollHandler=()=>m(this.refreshScroll),g(window,"scroll",this.scrollHandler)}getJoystickByUid(t){return this.joysticksByUid.get(t)}getJoystickByIdentifier(t){return this.joysticksByIdentifier.get(t)}create(t){const i=new D(this,t);return this.bindCollection(i),this.collections.add(i),i.init(),i}removeJoystickFromLists(t){this.joysticksByUid.delete(t.uid),z(t.identifier)&&this.joysticksByIdentifier.delete(t.identifier)}bindCollection(t){t.on("collectionDestroyed",(t=>{this.collections.delete(t.data),t.data.all.forEach((t=>{this.removeJoystickFromLists(t)})),this.unbindDocument()})),t.on("joystickDestroyed",(t=>{this.removeJoystickFromLists(t.data),this.unbindDocument()})),t.on("end",(t=>{z(t.data.identifier)&&this.joysticksByIdentifier.delete(t.data.identifier),this.unbindDocument()})),t.on("added",(t=>{this.joysticksByUid.set(t.data.uid,t.data),this.bindDocument()})),t.on("attached",(t=>{this.joysticksByIdentifier.set(t.data.identifier,t.data.joystick)})),t.on("pressure",(t=>{this.trigger(`pressure ${t.target.uid}:pressure`,t.data)})),t.on("collectionCreated collectionDestroyed",(t=>{const i=`${t.type} ${t.data.uid}:${t.type}`;this.trigger(i,t.data)})),t.on("attached detached",(t=>{const i=`${t.type} ${t.data.joystick.uid}:${t.type}`;this.trigger(i,t.data)})),t.on("added start shown hidden rested removed end joystickCreated joystickDestroyed",(t=>{const i=`${t.type} ${t.data.uid}:${t.type}`;this.trigger(i,t.data)})),t.on("move",(t=>{this.trigger(`move ${t.data.instance.uid}:move`,t.data)})),t.on("dir dir:up dir:right dir:down dir:left",(t=>{const i=`${t.type} ${t.data.instance.uid}:${t.type}`;this.trigger(i,t.data)})),t.on("plain plain:up plain:right plain:down plain:left",(t=>{const i=`${t.type} ${t.data.instance.uid}:${t.type}`;this.trigger(i,t.data)}))}cleanInactiveTouches(t){if(!("touches"in t.initial))return;const e=Array.from(t.initial.touches).map((t=>t.identifier));this.log("Cleaning inactive",e,Array.from(this.joysticksByIdentifier.keys()));const s=Array.from(this.joysticksByIdentifier.entries());for(const[o,n]of s)if(n.collection.options.mode===i&&!e.includes(o)){if(!n)return void this.error(`No collection found for cleaning identifier ${o}`);this.log("💣 Cleaning",o);const i=t.raw;n.collection.processOnEnd(b(t.initial,{identifier:o,pageX:i.pageX,pageY:i.pageY,clientX:i.clientX,clientY:i.clientY}))}}bindDocument(){this.binded||(this.log("bind dom"),this.bindEvt(document,"start",this.onstart),this.bindEvt(document,"move",this.onmove),this.bindEvt(document,"end",this.onend),this.bindEvt(document,"pressure",this.onpressure),this.binded=!0)}unbindDocument(t=!1){!this.binded||this.joysticksByUid.size&&!0!==t||(this.log((t?"force ":"")+"unbind dom"),this.unbindEvt(document,"start",this.onstart),this.unbindEvt(document,"move",this.onmove),this.unbindEvt(document,"end",this.onend),this.unbindEvt(document,"pressure",this.onpressure),this.binded=!1)}onstart(t){this.cleanInactiveTouches(t)}onmove(t){this.handleEventInCollection(t,(i=>{i.processOnMove(t)}))}onend(t){this.cleanInactiveTouches(t),this.handleEventInCollection(t,(i=>{i.processOnEnd(t)}))}onpressure(t){t.initial.preventDefault();const i=this.joysticksByIdentifier.get(t.identifier);i?i.pressure=t.pressure:this.error(`No joystick found for pressure event ${t.identifier}`)}handleEventInCollection(t,i){const e=this.joysticksByIdentifier.get(t.identifier);e&&i(e.collection)}destroy(){this.unbindDocument(!0),this.collections.forEach((t=>{t.destroy()})),this.resizeHandler&&(v(window,"resize",this.resizeHandler),this.resizeHandler=null),this.scrollHandler&&(v(window,"scroll",this.scrollHandler),this.scrollHandler=null),this.trigger("factoryDestroyed",this),this.off()}},P=t=>L.create(t),S=t=>{j.logLevel=t},M=()=>j.logLevel;var J={create:P,factory:L,setLogLevel:S,getLogLevel:M};t.create=P,t.default=J,t.factory=L,t.getLogLevel=M,t.setLogLevel=S,Object.defineProperty(t,"__esModule",{value:!0})}));
return module.exports.create; })();

const INPUT_DEFAULTS = {
  leftFrac: 0.45,      // left share of the element that starts the stick; the rest turns the view
  edgePx: 20,          // touches this close to the left screen edge belong to the phone's swipe-back gesture
  radiusPx: 50,        // finger travel for full speed
  deadZone: 0.08,      // stick travel (0..1) that still counts as standing still
  touchLook: 0.005,    // radians per pixel dragged
  mouseLook: 0.0023,   // radians per pixel of mouse travel
  pointerLock: true,   // lock the mouse on click
  keyboard: true,      // false if the game reads the keys itself
  drawStick: true,     // show the stick under the thumb
  stickColor: '#fff',  // ring and knob
  tapMs: 350,          // a finger that is up again this soon...
  tapPx: 14,           // ...and this close to where it came down is a tap, not a swipe
};

const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const typing = t => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));

/** Stick offset -> {x, y, amount}: length capped at 1, dead zone removed without a jump. */
function stickVector(dx, dy, radius, deadZone = 0) {
  const d = Math.hypot(dx, dy), raw = Math.min(1, d / radius);
  if (!d || raw <= deadZone) return { x: 0, y: 0, amount: 0 };
  const amount = (raw - deadZone) / (1 - deadZone);
  return { x: dx / d * amount, y: dy / d * amount, amount };
}

/**
 * @param {HTMLElement} el  the canvas or a full-screen layer over it (buttons go above it)
 * @param {object} opts  INPUT_DEFAULTS plus onLook(dx, dy), onUnlock(), onTouch(), onTap(x, y)
 *   onLook gets radians: positive dx = finger or mouse moved right, positive dy = moved down
 *   onUnlock fires when the player leaves pointer lock (Esc): open your pause menu there
 *   onTouch fires once, on the first real touch: switch your hints and buttons there
 *   onTap gets page pixels: a short tap with a finger anywhere on the picture, the stick's half included. Not a swipe, not a button, not the mouse
 */
function createInput(el, opts = {}) {
  const o = { ...INPUT_DEFAULTS, ...opts }, doc = el.ownerDocument, win = doc.defaultView;
  const keys = new Set(), off = [];
  let enabled = true, touched = false, look = null, vec = { x: 0, y: 0, amount: 0 }, walking = false, drag = false, locked = false, nipple = null;
  const on = (t, k, f, a) => { t.addEventListener(k, f, a); off.push(() => t.removeEventListener(k, f, a)); };

  const oldAction = el.style.touchAction;
  el.style.touchAction = 'none';   // without this the browser scrolls and cancels the finger

  // The stick lives in its own invisible strip over the left part of `el`, starting after the swipe-back edge.
  const zone = doc.createElement('div');
  zone.style.cssText = 'position:fixed;touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;z-index:' + win.getComputedStyle(el).zIndex;
  zone.className = 'pm-stick';
  // a ring and a smaller knob: the library's own look is one pale disc where the thumb's position cannot be seen
  const css = doc.createElement('style');
  css.textContent = `.pm-stick .back,.pm-stick .front{box-sizing:border-box;opacity:1!important}.pm-stick .back{background:#1c242040!important;border:2px solid ${o.stickColor}!important}.pm-stick .front{background:${o.stickColor}!important;transform:scale(.8)}.pm-stick .joystick{opacity:.65!important}`;
  doc.head.append(css); el.after(zone);
  function place() {
    const b = el.getBoundingClientRect(), left = Math.max(b.left, o.edgePx), right = b.left + b.width * o.leftFrac;
    Object.assign(zone.style, { left: left + 'px', top: b.top + 'px', width: Math.max(0, right - left) + 'px', height: b.height + 'px' });
  }
  function endStick() { walking = false; vec = { x: 0, y: 0, amount: 0 }; }
  function newStick() {
    nipple?.destroy(); endStick();
    nipple = createStick({ zone, mode: 'dynamic', size: o.radiusPx * 2, color: o.stickColor, fadeTime: 100, dataOnly: !o.drawStick });
    nipple.on('start', () => { walking = true; });
    nipple.on('move', e => { if (walking) vec = stickVector(e.data.vector.x, e.data.vector.y, 1, o.deadZone); });
    nipple.on('end', endStick);
  }
  /** Let go of everything. Runs by itself on blur, on hide and when disabled, so nobody keeps walking. */
  function reset() { keys.clear(); if (walking) newStick(); look = null; drag = false; taps.clear(); }

  function down(e) {
    if (!enabled) return;
    if (e.pointerType === 'mouse') {   // a pen counts as a finger
      if (e.button !== 0) return;
      drag = true;
      if (o.pointerLock && !locked) lock();
      return;
    }
    if (!touched) { touched = true; o.onTouch?.(); }
    if (look || e.clientX < o.edgePx) return;
    look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
  }
  on(el, 'pointerdown', down);
  // Runs before the stick sees the event: only a first finger is for walking; a mouse or a second finger is handled as usual.
  on(zone, 'pointerdown', e => {
    if (e.pointerType !== 'mouse' && !walking) { if (!touched) { touched = true; o.onTouch?.(); } return; }
    e.stopImmediatePropagation(); down(e);
  }, true);
  place(); newStick(); on(win, 'resize', place);
  on(win, 'pointermove', e => {
    if (!look || e.pointerId !== look.id) return;
    const dx = e.clientX - look.x, dy = e.clientY - look.y;
    look.x = e.clientX; look.y = e.clientY;
    if (dx || dy) o.onLook?.(dx * o.touchLook, dy * o.touchLook);
  });
  const up = e => { if (look && e.pointerId === look.id) look = null; if (e.pointerType === 'mouse') drag = false; };
  on(win, 'pointerup', up); on(win, 'pointercancel', up);
  // Taps are read from touch events on the window, before the stick or the picture take the finger. Every finger counts by itself, so
  // a tap still arrives while the other thumb walks.
  const taps = new Map();
  if (o.onTap) {
    on(win, 'touchstart', e => { if (enabled && (e.target === el || zone.contains(e.target))) for (const t of e.changedTouches) taps.set(t.identifier, { at: win.performance.now(), x: t.clientX, y: t.clientY }); }, { passive: true, capture: true });
    on(win, 'touchend', e => {
      for (const t of e.changedTouches) {
        const s = taps.get(t.identifier); taps.delete(t.identifier);
        if (s && win.performance.now() - s.at < o.tapMs && Math.hypot(t.clientX - s.x, t.clientY - s.y) < o.tapPx) o.onTap(t.clientX, t.clientY);
      }
    }, { passive: true, capture: true });
    on(win, 'touchcancel', e => { for (const t of e.changedTouches) taps.delete(t.identifier); }, { passive: true, capture: true });
  }
  on(win, 'mousemove', e => { if (enabled && (locked || drag)) o.onLook?.(e.movementX * o.mouseLook, e.movementY * o.mouseLook); });

  function lock() { try { el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here: dragging still works */ } }
  function unlock() { if (doc.pointerLockElement === el) doc.exitPointerLock(); }
  on(doc, 'pointerlockchange', () => {
    const now = doc.pointerLockElement === el, left = locked && !now;
    locked = now;
    if (left) { drag = false; if (enabled) o.onUnlock?.(); }
  });

  if (o.keyboard) {
    on(win, 'keydown', e => {
      if (!enabled || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      keys.add(e.code);
      if (/^Arrow|^Space$/.test(e.code)) e.preventDefault();
    });
    on(win, 'keyup', e => keys.delete(e.code));
  }
  on(win, 'blur', reset);
  on(doc, 'visibilitychange', () => { if (doc.hidden) reset(); });

  return {
    /** {x: right, y: forward, amount: 0..1}. Stick and keys together, never faster than 1. */
    get move() {
      let x = vec.x, y = vec.y;
      for (const k of keys) if (MOVE_KEYS[k]) { x += MOVE_KEYS[k][0]; y += MOVE_KEYS[k][1]; }
      const d = Math.hypot(x, y);
      if (d > 1) { x /= d; y /= d; }
      return { x, y, amount: Math.min(1, d) };
    },
    held: code => keys.has(code),
    get isTouch() { return touched; },
    get isLocked() { return locked; },
    get enabled() { return enabled; },
    /** Turn off in menus. Turning off lets go of everything and frees the mouse without calling onUnlock. */
    set enabled(v) { enabled = !!v; zone.style.display = enabled ? 'block' : 'none'; if (enabled) place(); else { reset(); unlock(); } },
    lock, unlock, reset,
    destroy() { enabled = false; reset(); unlock(); off.forEach(f => f()); nipple.destroy(); zone.remove(); css.remove(); el.style.touchAction = oldAction; },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { INPUT_DEFAULTS, stickVector, createInput });
P.parts.input = '0.3.0';
})();
