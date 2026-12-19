/*
 * jsQR 1.4.0 by Cosmo Wolfe and contributors, https://github.com/cozmo/jsQR
 * Local changes to dist/jsQR.js: replaced the UMD wrapper with a module-local
 * binding, used TextDecoder instead of the bundled Shift JIS character table
 * for Kanji segments, and minified with esbuild 0.28.2.
 *
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "{}"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright {yyyy} {name of copyright owner}

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
const jsQR=(function(G){var I={};function F(L){if(I[L])return I[L].exports;var w=I[L]={i:L,l:!1,exports:{}};return G[L].call(w.exports,w,w.exports,F),w.l=!0,w.exports}return F.m=G,F.c=I,F.d=function(L,w,f){F.o(L,w)||Object.defineProperty(L,
w,{configurable:!1,enumerable:!0,get:f})},F.n=function(L){var w=L&&L.__esModule?function(){return L.default}:function(){return L};return F.d(w,"a",w),w},F.o=function(L,w){return Object.prototype.hasOwnProperty.call(L,w)},F.p="",F(F.s=3)})([
(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=(function(){function w(f,C){this.width=C,this.height=f.length/C,this.data=f}return w.createEmpty=function(f,C){return new w(new Uint8ClampedArray(f*C),f)},
w.prototype.get=function(f,C){return f<0||f>=this.width||C<0||C>=this.height?!1:!!this.data[C*this.width+f]},w.prototype.set=function(f,C,k){this.data[C*this.width+f]=k?1:0},w.prototype.setRegion=function(f,C,k,n,r){for(var l=C;l<C+n;l++)for(var B=f;B<
f+k;B++)this.set(B,l,!!r)},w})();I.BitMatrix=L}),(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=F(2);function w(C,k){return C^k}I.addOrSubtractGF=w;var f=(function(){function C(k,n,r){this.primitive=k,this.
size=n,this.generatorBase=r,this.expTable=new Array(this.size),this.logTable=new Array(this.size);for(var l=1,B=0;B<this.size;B++)this.expTable[B]=l,l=l*2,l>=this.size&&(l=(l^this.primitive)&this.size-1);for(var B=0;B<this.size-1;B++)this.logTable[this.
expTable[B]]=B;this.zero=new L.default(this,Uint8ClampedArray.from([0])),this.one=new L.default(this,Uint8ClampedArray.from([1]))}return C.prototype.multiply=function(k,n){return k===0||n===0?0:this.expTable[(this.logTable[k]+this.logTable[n])%
(this.size-1)]},C.prototype.inverse=function(k){if(k===0)throw new Error("Can't invert 0");return this.expTable[this.size-this.logTable[k]-1]},C.prototype.buildMonomial=function(k,n){if(k<0)throw new Error("Invalid monomial degree less than\
 0");if(n===0)return this.zero;var r=new Uint8ClampedArray(k+1);return r[0]=n,new L.default(this,r)},C.prototype.log=function(k){if(k===0)throw new Error("Can't take log(0)");return this.logTable[k]},C.prototype.exp=function(k){return this.
expTable[k]},C})();I.default=f}),(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=F(1),w=(function(){function f(C,k){if(k.length===0)throw new Error("No coefficients.");this.field=C;var n=k.length;if(n>1&&
k[0]===0){for(var r=1;r<n&&k[r]===0;)r++;if(r===n)this.coefficients=C.zero.coefficients;else{this.coefficients=new Uint8ClampedArray(n-r);for(var l=0;l<this.coefficients.length;l++)this.coefficients[l]=k[r+l]}}else this.coefficients=k}return f.
prototype.degree=function(){return this.coefficients.length-1},f.prototype.isZero=function(){return this.coefficients[0]===0},f.prototype.getCoefficient=function(C){return this.coefficients[this.coefficients.length-1-C]},f.prototype.addOrSubtract=
function(C){var k;if(this.isZero())return C;if(C.isZero())return this;var n=this.coefficients,r=C.coefficients;n.length>r.length&&(k=[r,n],n=k[0],r=k[1]);for(var l=new Uint8ClampedArray(r.length),B=r.length-n.length,t=0;t<B;t++)l[t]=r[t];for(var t=B;t<
r.length;t++)l[t]=L.addOrSubtractGF(n[t-B],r[t]);return new f(this.field,l)},f.prototype.multiply=function(C){if(C===0)return this.field.zero;if(C===1)return this;for(var k=this.coefficients.length,n=new Uint8ClampedArray(k),r=0;r<k;r++)n[r]=
this.field.multiply(this.coefficients[r],C);return new f(this.field,n)},f.prototype.multiplyPoly=function(C){if(this.isZero()||C.isZero())return this.field.zero;for(var k=this.coefficients,n=k.length,r=C.coefficients,l=r.length,B=new Uint8ClampedArray(
n+l-1),t=0;t<n;t++)for(var y=k[t],d=0;d<l;d++)B[t+d]=L.addOrSubtractGF(B[t+d],this.field.multiply(y,r[d]));return new f(this.field,B)},f.prototype.multiplyByMonomial=function(C,k){if(C<0)throw new Error("Invalid degree less than 0");if(k===
0)return this.field.zero;for(var n=this.coefficients.length,r=new Uint8ClampedArray(n+C),l=0;l<n;l++)r[l]=this.field.multiply(this.coefficients[l],k);return new f(this.field,r)},f.prototype.evaluateAt=function(C){var k=0;if(C===0)return this.
getCoefficient(0);var n=this.coefficients.length;if(C===1)return this.coefficients.forEach(function(l){k=L.addOrSubtractGF(k,l)}),k;k=this.coefficients[0];for(var r=1;r<n;r++)k=L.addOrSubtractGF(this.field.multiply(C,k),this.coefficients[r]);
return k},f})();I.default=w}),(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=F(4),w=F(5),f=F(11),C=F(12);function k(l){var B=C.locate(l);if(!B)return null;for(var t=0,y=B;t<y.length;t++){var d=y[t],m=f.
extract(l,d),M=w.decode(m.matrix);if(M)return{binaryData:M.bytes,data:M.text,chunks:M.chunks,version:M.version,location:{topRightCorner:m.mappingFunction(d.dimension,0),topLeftCorner:m.mappingFunction(0,0),bottomRightCorner:m.mappingFunction(
d.dimension,d.dimension),bottomLeftCorner:m.mappingFunction(0,d.dimension),topRightFinderPattern:d.topRight,topLeftFinderPattern:d.topLeft,bottomLeftFinderPattern:d.bottomLeft,bottomRightAlignmentPattern:d.alignmentPattern}}}return null}var n={
inversionAttempts:"attemptBoth"};function r(l,B,t,y){y===void 0&&(y={});var d=n;Object.keys(d||{}).forEach(function(c){d[c]=y[c]||d[c]});var m=d.inversionAttempts==="attemptBoth"||d.inversionAttempts==="invertFirst",M=d.inversionAttempts===
"onlyInvert"||d.inversionAttempts==="invertFirst",s=L.binarize(l,B,t,m),e=s.binarized,a=s.inverted,o=k(M?a:e);return!o&&(d.inversionAttempts==="attemptBoth"||d.inversionAttempts==="invertFirst")&&(o=k(M?e:a)),o}r.default=r,I.default=r}),(function(G,I,F){
"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=F(0),w=8,f=24;function C(r,l,B){return r<l?l:r>B?B:r}var k=(function(){function r(l,B){this.width=l,this.data=new Uint8ClampedArray(l*B)}return r.prototype.get=function(l,B){
return this.data[B*this.width+l]},r.prototype.set=function(l,B,t){this.data[B*this.width+l]=t},r})();function n(r,l,B,t){if(r.length!==l*B*4)throw new Error("Malformed data passed to binarizer.");for(var y=new k(l,B),d=0;d<l;d++)for(var m=0;m<
B;m++){var M=r[(m*l+d)*4+0],s=r[(m*l+d)*4+1],e=r[(m*l+d)*4+2];y.set(d,m,.2126*M+.7152*s+.0722*e)}for(var a=Math.ceil(l/w),o=Math.ceil(B/w),c=new k(a,o),i=0;i<o;i++)for(var u=0;u<a;u++){for(var v=0,P=1/0,h=0,m=0;m<w;m++)for(var d=0;d<w;d++){
var A=y.get(u*w+d,i*w+m);v+=A,P=Math.min(P,A),h=Math.max(h,A)}var x=v/Math.pow(w,2);if(h-P<=f&&(x=P/2,i>0&&u>0)){var b=(c.get(u,i-1)+2*c.get(u-1,i)+c.get(u-1,i-1))/4;P<b&&(x=b)}c.set(u,i,x)}var S=L.BitMatrix.createEmpty(l,B),p=null;t&&(p=L.
BitMatrix.createEmpty(l,B));for(var i=0;i<o;i++)for(var u=0;u<a;u++){for(var O=C(u,2,a-3),E=C(i,2,o-3),v=0,T=-2;T<=2;T++)for(var g=-2;g<=2;g++)v+=c.get(O+T,E+g);for(var z=v/25,T=0;T<w;T++)for(var g=0;g<w;g++){var d=u*w+T,m=i*w+g,D=y.get(d,m);
S.set(d,m,D<=z),t&&p.set(d,m,!(D<=z))}}return t?{binarized:S,inverted:p}:{binarized:S}}I.binarize=n}),(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=F(0),w=F(6),f=F(9),C=F(10);function k(e,a){for(var o=e^
a,c=0;o;)c++,o&=o-1;return c}function n(e,a){return a<<1|e}var r=[{bits:21522,formatInfo:{errorCorrectionLevel:1,dataMask:0}},{bits:20773,formatInfo:{errorCorrectionLevel:1,dataMask:1}},{bits:24188,formatInfo:{errorCorrectionLevel:1,dataMask:2}},
{bits:23371,formatInfo:{errorCorrectionLevel:1,dataMask:3}},{bits:17913,formatInfo:{errorCorrectionLevel:1,dataMask:4}},{bits:16590,formatInfo:{errorCorrectionLevel:1,dataMask:5}},{bits:20375,formatInfo:{errorCorrectionLevel:1,dataMask:6}},
{bits:19104,formatInfo:{errorCorrectionLevel:1,dataMask:7}},{bits:30660,formatInfo:{errorCorrectionLevel:0,dataMask:0}},{bits:29427,formatInfo:{errorCorrectionLevel:0,dataMask:1}},{bits:32170,formatInfo:{errorCorrectionLevel:0,dataMask:2}},
{bits:30877,formatInfo:{errorCorrectionLevel:0,dataMask:3}},{bits:26159,formatInfo:{errorCorrectionLevel:0,dataMask:4}},{bits:25368,formatInfo:{errorCorrectionLevel:0,dataMask:5}},{bits:27713,formatInfo:{errorCorrectionLevel:0,dataMask:6}},
{bits:26998,formatInfo:{errorCorrectionLevel:0,dataMask:7}},{bits:5769,formatInfo:{errorCorrectionLevel:3,dataMask:0}},{bits:5054,formatInfo:{errorCorrectionLevel:3,dataMask:1}},{bits:7399,formatInfo:{errorCorrectionLevel:3,dataMask:2}},{bits:6608,
formatInfo:{errorCorrectionLevel:3,dataMask:3}},{bits:1890,formatInfo:{errorCorrectionLevel:3,dataMask:4}},{bits:597,formatInfo:{errorCorrectionLevel:3,dataMask:5}},{bits:3340,formatInfo:{errorCorrectionLevel:3,dataMask:6}},{bits:2107,formatInfo:{
errorCorrectionLevel:3,dataMask:7}},{bits:13663,formatInfo:{errorCorrectionLevel:2,dataMask:0}},{bits:12392,formatInfo:{errorCorrectionLevel:2,dataMask:1}},{bits:16177,formatInfo:{errorCorrectionLevel:2,dataMask:2}},{bits:14854,formatInfo:{
errorCorrectionLevel:2,dataMask:3}},{bits:9396,formatInfo:{errorCorrectionLevel:2,dataMask:4}},{bits:8579,formatInfo:{errorCorrectionLevel:2,dataMask:5}},{bits:11994,formatInfo:{errorCorrectionLevel:2,dataMask:6}},{bits:11245,formatInfo:{errorCorrectionLevel:2,
dataMask:7}}],l=[function(e){return(e.y+e.x)%2===0},function(e){return e.y%2===0},function(e){return e.x%3===0},function(e){return(e.y+e.x)%3===0},function(e){return(Math.floor(e.y/2)+Math.floor(e.x/3))%2===0},function(e){return e.x*e.y%2+e.
x*e.y%3===0},function(e){return(e.y*e.x%2+e.y*e.x%3)%2===0},function(e){return((e.y+e.x)%2+e.y*e.x%3)%2===0}];function B(e){var a=17+4*e.versionNumber,o=L.BitMatrix.createEmpty(a,a);o.setRegion(0,0,9,9,!0),o.setRegion(a-8,0,8,9,!0),o.setRegion(
0,a-8,9,8,!0);for(var c=0,i=e.alignmentPatternCenters;c<i.length;c++)for(var u=i[c],v=0,P=e.alignmentPatternCenters;v<P.length;v++){var h=P[v];u===6&&h===6||u===6&&h===a-7||u===a-7&&h===6||o.setRegion(u-2,h-2,5,5,!0)}return o.setRegion(6,9,
1,a-17,!0),o.setRegion(9,6,a-17,1,!0),e.versionNumber>6&&(o.setRegion(a-11,0,3,6,!0),o.setRegion(0,a-11,6,3,!0)),o}function t(e,a,o){for(var c=l[o.dataMask],i=e.height,u=B(a),v=[],P=0,h=0,A=!0,x=i-1;x>0;x-=2){x===6&&x--;for(var b=0;b<i;b++)
for(var S=A?i-1-b:b,p=0;p<2;p++){var O=x-p;if(!u.get(O,S)){h++;var E=e.get(O,S);c({y:S,x:O})&&(E=!E),P=n(E,P),h===8&&(v.push(P),h=0,P=0)}}A=!A}return v}function y(e){var a=e.height,o=Math.floor((a-17)/4);if(o<=6)return C.VERSIONS[o-1];for(var c=0,
i=5;i>=0;i--)for(var u=a-9;u>=a-11;u--)c=n(e.get(u,i),c);for(var v=0,u=5;u>=0;u--)for(var i=a-9;i>=a-11;i--)v=n(e.get(u,i),v);for(var P=1/0,h,A=0,x=C.VERSIONS;A<x.length;A++){var b=x[A];if(b.infoBits===c||b.infoBits===v)return b;var S=k(c,b.
infoBits);S<P&&(h=b,P=S),S=k(v,b.infoBits),S<P&&(h=b,P=S)}if(P<=3)return h}function d(e){for(var a=0,o=0;o<=8;o++)o!==6&&(a=n(e.get(o,8),a));for(var c=7;c>=0;c--)c!==6&&(a=n(e.get(8,c),a));for(var i=e.height,u=0,c=i-1;c>=i-7;c--)u=n(e.get(8,
c),u);for(var o=i-8;o<i;o++)u=n(e.get(o,8),u);for(var v=1/0,P=null,h=0,A=r;h<A.length;h++){var x=A[h],b=x.bits,S=x.formatInfo;if(b===a||b===u)return S;var p=k(a,b);p<v&&(P=S,v=p),a!==u&&(p=k(u,b),p<v&&(P=S,v=p))}return v<=3?P:null}function m(e,a,o){
var c=a.errorCorrectionLevels[o],i=[],u=0;if(c.ecBlocks.forEach(function(E){for(var T=0;T<E.numBlocks;T++)i.push({numDataCodewords:E.dataCodewordsPerBlock,codewords:[]}),u+=E.dataCodewordsPerBlock+c.ecCodewordsPerBlock}),e.length<u)return null;
e=e.slice(0,u);for(var v=c.ecBlocks[0].dataCodewordsPerBlock,P=0;P<v;P++)for(var h=0,A=i;h<A.length;h++){var x=A[h];x.codewords.push(e.shift())}if(c.ecBlocks.length>1)for(var b=c.ecBlocks[0].numBlocks,S=c.ecBlocks[1].numBlocks,P=0;P<S;P++)i[b+
P].codewords.push(e.shift());for(;e.length>0;)for(var p=0,O=i;p<O.length;p++){var x=O[p];x.codewords.push(e.shift())}return i}function M(e){var a=y(e);if(!a)return null;var o=d(e);if(!o)return null;var c=t(e,a,o),i=m(c,a,o.errorCorrectionLevel);
if(!i)return null;for(var u=i.reduce(function(p,O){return p+O.numDataCodewords},0),v=new Uint8ClampedArray(u),P=0,h=0,A=i;h<A.length;h++){var x=A[h],b=f.decode(x.codewords,x.codewords.length-x.numDataCodewords);if(!b)return null;for(var S=0;S<
x.numDataCodewords;S++)v[P++]=b[S]}try{return w.decode(v,a.versionNumber)}catch{return null}}function s(e){if(e==null)return null;var a=M(e);if(a)return a;for(var o=0;o<e.width;o++)for(var c=o+1;c<e.height;c++)e.get(o,c)!==e.get(c,o)&&(e.set(
o,c,!e.get(o,c)),e.set(c,o,!e.get(c,o)));return M(e)}I.decode=s}),(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=F(7),w;(function(t){t.Numeric="numeric",t.Alphanumeric="alphanumeric",t.Byte="byte",t.Kanji=
"kanji",t.ECI="eci"})(w=I.Mode||(I.Mode={}));var f;(function(t){t[t.Terminator=0]="Terminator",t[t.Numeric=1]="Numeric",t[t.Alphanumeric=2]="Alphanumeric",t[t.Byte=4]="Byte",t[t.Kanji=8]="Kanji",t[t.ECI=7]="ECI"})(f||(f={}));function C(t,y){
for(var d=[],m="",M=[10,12,14][y],s=t.readBits(M);s>=3;){var e=t.readBits(10);if(e>=1e3)throw new Error("Invalid numeric value above 999");var a=Math.floor(e/100),o=Math.floor(e/10)%10,c=e%10;d.push(48+a,48+o,48+c),m+=a.toString()+o.toString()+
c.toString(),s-=3}if(s===2){var e=t.readBits(7);if(e>=100)throw new Error("Invalid numeric value above 99");var a=Math.floor(e/10),o=e%10;d.push(48+a,48+o),m+=a.toString()+o.toString()}else if(s===1){var e=t.readBits(4);if(e>=10)throw new Error(
"Invalid numeric value above 9");d.push(48+e),m+=e.toString()}return{bytes:d,text:m}}var k=["0","1","2","3","4","5","6","7","8","9","A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","Q","R","S","T","U","V","W","X","Y","Z"," ",
"$","%","*","+","-",".","/",":"];function n(t,y){for(var d=[],m="",M=[9,11,13][y],s=t.readBits(M);s>=2;){var e=t.readBits(11),a=Math.floor(e/45),o=e%45;d.push(k[a].charCodeAt(0),k[o].charCodeAt(0)),m+=k[a]+k[o],s-=2}if(s===1){var a=t.readBits(
6);d.push(k[a].charCodeAt(0)),m+=k[a]}return{bytes:d,text:m}}function r(t,y){for(var d=[],m="",M=[8,16,16][y],s=t.readBits(M),e=0;e<s;e++){var a=t.readBits(8);d.push(a)}try{m+=decodeURIComponent(d.map(function(o){return"%"+("0"+o.toString(16)).
substr(-2)}).join(""))}catch{}return{bytes:d,text:m}}function l(t,y){for(var d=[],m="",M=[8,10,12][y],s=t.readBits(M),e=0;e<s;e++){var a=t.readBits(13),o=Math.floor(a/192)<<8|a%192;o<7936?o+=33088:o+=49472,d.push(o>>8,o&255)}return{bytes:d,
text:new TextDecoder("shift_jis").decode(Uint8Array.from(d))}}function B(t,y){for(var d,m,M,s,e=new L.BitStream(t),a=y<=9?0:y<=26?1:2,o={text:"",bytes:[],chunks:[],version:y};e.available()>=4;){var c=e.readBits(4);if(c===f.Terminator)return o;
if(c===f.ECI)e.readBits(1)===0?o.chunks.push({type:w.ECI,assignmentNumber:e.readBits(7)}):e.readBits(1)===0?o.chunks.push({type:w.ECI,assignmentNumber:e.readBits(14)}):e.readBits(1)===0?o.chunks.push({type:w.ECI,assignmentNumber:e.readBits(
21)}):o.chunks.push({type:w.ECI,assignmentNumber:-1});else if(c===f.Numeric){var i=C(e,a);o.text+=i.text,(d=o.bytes).push.apply(d,i.bytes),o.chunks.push({type:w.Numeric,text:i.text})}else if(c===f.Alphanumeric){var u=n(e,a);o.text+=u.text,(m=
o.bytes).push.apply(m,u.bytes),o.chunks.push({type:w.Alphanumeric,text:u.text})}else if(c===f.Byte){var v=r(e,a);o.text+=v.text,(M=o.bytes).push.apply(M,v.bytes),o.chunks.push({type:w.Byte,bytes:v.bytes,text:v.text})}else if(c===f.Kanji){var P=l(
e,a);o.text+=P.text,(s=o.bytes).push.apply(s,P.bytes),o.chunks.push({type:w.Kanji,bytes:P.bytes,text:P.text})}}if(e.available()===0||e.readBits(e.available())===0)return o}I.decode=B}),(function(G,I,F){"use strict";Object.defineProperty(I,"\
__esModule",{value:!0});var L=(function(){function w(f){this.byteOffset=0,this.bitOffset=0,this.bytes=f}return w.prototype.readBits=function(f){if(f<1||f>32||f>this.available())throw new Error("Cannot read "+f.toString()+" bits");var C=0;if(this.
bitOffset>0){var k=8-this.bitOffset,n=f<k?f:k,r=k-n,l=255>>8-n<<r;C=(this.bytes[this.byteOffset]&l)>>r,f-=n,this.bitOffset+=n,this.bitOffset===8&&(this.bitOffset=0,this.byteOffset++)}if(f>0){for(;f>=8;)C=C<<8|this.bytes[this.byteOffset]&255,
this.byteOffset++,f-=8;if(f>0){var r=8-f,l=255>>r<<r;C=C<<f|(this.bytes[this.byteOffset]&l)>>r,this.bitOffset+=f}}return C},w.prototype.available=function(){return 8*(this.bytes.length-this.byteOffset)-this.bitOffset},w})();I.BitStream=L}),
,(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=F(1),w=F(2);function f(r,l,B,t){var y;l.degree()<B.degree()&&(y=[B,l],l=y[0],B=y[1]);for(var d=l,m=B,M=r.zero,s=r.one;m.degree()>=t/2;){var e=d,a=M;if(d=m,
M=s,d.isZero())return null;m=e;for(var o=r.zero,c=d.getCoefficient(d.degree()),i=r.inverse(c);m.degree()>=d.degree()&&!m.isZero();){var u=m.degree()-d.degree(),v=r.multiply(m.getCoefficient(m.degree()),i);o=o.addOrSubtract(r.buildMonomial(u,
v)),m=m.addOrSubtract(d.multiplyByMonomial(u,v))}if(s=o.multiplyPoly(M).addOrSubtract(a),m.degree()>=d.degree())return null}var P=s.getCoefficient(0);if(P===0)return null;var h=r.inverse(P);return[s.multiply(h),m.multiply(h)]}function C(r,l){
var B=l.degree();if(B===1)return[l.getCoefficient(1)];for(var t=new Array(B),y=0,d=1;d<r.size&&y<B;d++)l.evaluateAt(d)===0&&(t[y]=r.inverse(d),y++);return y!==B?null:t}function k(r,l,B){for(var t=B.length,y=new Array(t),d=0;d<t;d++){for(var m=r.
inverse(B[d]),M=1,s=0;s<t;s++)d!==s&&(M=r.multiply(M,L.addOrSubtractGF(1,r.multiply(B[s],m))));y[d]=r.multiply(l.evaluateAt(m),r.inverse(M)),r.generatorBase!==0&&(y[d]=r.multiply(y[d],m))}return y}function n(r,l){var B=new Uint8ClampedArray(
r.length);B.set(r);for(var t=new L.default(285,256,0),y=new w.default(t,B),d=new Uint8ClampedArray(l),m=!1,M=0;M<l;M++){var s=y.evaluateAt(t.exp(M+t.generatorBase));d[d.length-1-M]=s,s!==0&&(m=!0)}if(!m)return B;var e=new w.default(t,d),a=f(
t,t.buildMonomial(l,1),e,l);if(a===null)return null;var o=C(t,a[0]);if(o==null)return null;for(var c=k(t,a[1],o),i=0;i<o.length;i++){var u=B.length-1-t.log(o[i]);if(u<0)return null;B[u]=L.addOrSubtractGF(B[u],c[i])}return B}I.decode=n}),(function(G,I,F){
"use strict";Object.defineProperty(I,"__esModule",{value:!0}),I.VERSIONS=[{infoBits:null,versionNumber:1,alignmentPatternCenters:[],errorCorrectionLevels:[{ecCodewordsPerBlock:7,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:10,
ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:13,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:13}]},{ecCodewordsPerBlock:17,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:2,alignmentPatternCenters:[
6,18],errorCorrectionLevels:[{ecCodewordsPerBlock:10,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:34}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:28}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:22}]},
{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]}]},{infoBits:null,versionNumber:3,alignmentPatternCenters:[6,22],errorCorrectionLevels:[{ecCodewordsPerBlock:15,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:55}]},{ecCodewordsPerBlock:26,
ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:13}]}]},{infoBits:null,versionNumber:4,alignmentPatternCenters:[
6,26],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:80}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:32}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:24}]},
{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:5,alignmentPatternCenters:[6,30],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:24,
ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:43}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:11},{numBlocks:2,
dataCodewordsPerBlock:12}]}]},{infoBits:null,versionNumber:6,alignmentPatternCenters:[6,34],errorCorrectionLevels:[{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:27}]},
{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:31892,versionNumber:7,alignmentPatternCenters:[6,22,38],errorCorrectionLevels:[
{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:78}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:31}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]},
{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:13},{numBlocks:1,dataCodewordsPerBlock:14}]}]},{infoBits:34236,versionNumber:8,alignmentPatternCenters:[6,24,42],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{
numBlocks:2,dataCodewordsPerBlock:97}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:38},{numBlocks:2,dataCodewordsPerBlock:39}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:18},{numBlocks:2,
dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:14},{numBlocks:2,dataCodewordsPerBlock:15}]}]},{infoBits:39577,versionNumber:9,alignmentPatternCenters:[6,26,46],errorCorrectionLevels:[{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:16},{
numBlocks:4,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:12},{numBlocks:4,dataCodewordsPerBlock:13}]}]},{infoBits:42195,versionNumber:10,alignmentPatternCenters:[6,28,50],errorCorrectionLevels:[
{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68},{numBlocks:2,dataCodewordsPerBlock:69}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:43},{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:24,
ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:19},{numBlocks:2,dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]}]},{infoBits:48118,versionNumber:11,alignmentPatternCenters:[
6,30,54],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:81}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:50},{numBlocks:4,dataCodewordsPerBlock:51}]},{ecCodewordsPerBlock:28,
ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:22},{numBlocks:4,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:12},{numBlocks:8,dataCodewordsPerBlock:13}]}]},{infoBits:51042,versionNumber:12,alignmentPatternCenters:[
6,32,58],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:92},{numBlocks:2,dataCodewordsPerBlock:93}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},
{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:20},{numBlocks:6,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:55367,
versionNumber:13,alignmentPatternCenters:[6,34,62],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:37},{numBlocks:1,dataCodewordsPerBlock:38}]},
{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:20},{numBlocks:4,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:11},{numBlocks:4,dataCodewordsPerBlock:12}]}]},{infoBits:58893,
versionNumber:14,alignmentPatternCenters:[6,26,46,66],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,
dataCodewordsPerBlock:40},{numBlocks:5,dataCodewordsPerBlock:41}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:16},{numBlocks:5,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},
{numBlocks:5,dataCodewordsPerBlock:13}]}]},{infoBits:63784,versionNumber:15,alignmentPatternCenters:[6,26,48,70],errorCorrectionLevels:[{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:87},{numBlocks:1,dataCodewordsPerBlock:88}]},
{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:41},{numBlocks:5,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,
ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},{numBlocks:7,dataCodewordsPerBlock:13}]}]},{infoBits:68472,versionNumber:16,alignmentPatternCenters:[6,26,50,74],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:98},
{numBlocks:1,dataCodewordsPerBlock:99}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:19},{numBlocks:2,
dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:70749,versionNumber:17,alignmentPatternCenters:[6,30,54,78],errorCorrectionLevels:[{ecCodewordsPerBlock:28,
ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:1,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[
{numBlocks:1,dataCodewordsPerBlock:22},{numBlocks:15,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:17,dataCodewordsPerBlock:15}]}]},{infoBits:76311,versionNumber:18,alignmentPatternCenters:[
6,30,56,82],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:120},{numBlocks:1,dataCodewordsPerBlock:121}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:43},{numBlocks:4,dataCodewordsPerBlock:44}]},
{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:1,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:19,dataCodewordsPerBlock:15}]}]},{infoBits:79154,
versionNumber:19,alignmentPatternCenters:[6,30,58,86],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:113},{numBlocks:4,dataCodewordsPerBlock:114}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,
dataCodewordsPerBlock:44},{numBlocks:11,dataCodewordsPerBlock:45}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:21},{numBlocks:4,dataCodewordsPerBlock:22}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:13},
{numBlocks:16,dataCodewordsPerBlock:14}]}]},{infoBits:84390,versionNumber:20,alignmentPatternCenters:[6,34,62,90],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},
{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:41},{numBlocks:13,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:5,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:28,
ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:15},{numBlocks:10,dataCodewordsPerBlock:16}]}]},{infoBits:87683,versionNumber:21,alignmentPatternCenters:[6,28,50,72,94],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:116},
{numBlocks:4,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:16},{numBlocks:6,dataCodewordsPerBlock:17}]}]},{infoBits:92361,versionNumber:22,alignmentPatternCenters:[6,26,50,74,98],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:111},
{numBlocks:7,dataCodewordsPerBlock:112}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:16,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,
ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:13}]}]},{infoBits:96236,versionNumber:23,alignmentPatternCenters:[6,30,54,74,102],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:121},{numBlocks:5,dataCodewordsPerBlock:122}]},
{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:47},{numBlocks:14,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:16,dataCodewordsPerBlock:15},{numBlocks:14,dataCodewordsPerBlock:16}]}]},{infoBits:102084,versionNumber:24,alignmentPatternCenters:[6,28,54,80,106],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:117},
{numBlocks:4,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:45},{numBlocks:14,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:16,
dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:30,dataCodewordsPerBlock:16},{numBlocks:2,dataCodewordsPerBlock:17}]}]},{infoBits:102881,versionNumber:25,alignmentPatternCenters:[6,32,58,84,110],errorCorrectionLevels:[
{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:106},{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:47},{numBlocks:13,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:110507,versionNumber:26,
alignmentPatternCenters:[6,30,58,86,114],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:114},{numBlocks:2,dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:46},
{numBlocks:4,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:28,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:33,dataCodewordsPerBlock:16},{numBlocks:4,
dataCodewordsPerBlock:17}]}]},{infoBits:110734,versionNumber:27,alignmentPatternCenters:[6,34,62,90,118],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},
{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:23},{numBlocks:26,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:117786,versionNumber:28,alignmentPatternCenters:[6,26,50,74,98,122],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,
dataCodewordsPerBlock:117},{numBlocks:10,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:45},{numBlocks:23,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:24},
{numBlocks:31,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:31,dataCodewordsPerBlock:16}]}]},{infoBits:119615,versionNumber:29,alignmentPatternCenters:[6,30,54,78,102,126],errorCorrectionLevels:[
{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:116},{numBlocks:7,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:21,dataCodewordsPerBlock:45},{numBlocks:7,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:23},{numBlocks:37,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:26,dataCodewordsPerBlock:16}]}]},{infoBits:126325,versionNumber:30,
alignmentPatternCenters:[6,26,52,78,104,130],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:115},{numBlocks:10,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:47},
{numBlocks:10,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:25,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:25,
dataCodewordsPerBlock:16}]}]},{infoBits:127568,versionNumber:31,alignmentPatternCenters:[6,30,56,82,108,134],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:3,dataCodewordsPerBlock:116}]},
{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:46},{numBlocks:29,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:24},{numBlocks:1,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:133589,versionNumber:32,alignmentPatternCenters:[6,34,60,86,112,138],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,
dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:23,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:24},{numBlocks:35,dataCodewordsPerBlock:25}]},
{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:35,dataCodewordsPerBlock:16}]}]},{infoBits:136944,versionNumber:33,alignmentPatternCenters:[6,30,58,86,114,142],errorCorrectionLevels:[{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:21,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[
{numBlocks:29,dataCodewordsPerBlock:24},{numBlocks:19,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:141498,versionNumber:34,alignmentPatternCenters:[
6,34,62,90,118,146],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:6,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:23,
dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:44,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:59,dataCodewordsPerBlock:16},{numBlocks:1,dataCodewordsPerBlock:17}]}]},
{infoBits:145311,versionNumber:35,alignmentPatternCenters:[6,30,54,78,102,126,150],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:121},{numBlocks:7,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,
ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:47},{numBlocks:26,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:39,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[
{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:41,dataCodewordsPerBlock:16}]}]},{infoBits:150283,versionNumber:36,alignmentPatternCenters:[6,24,50,76,102,128,154],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:121},
{numBlocks:14,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:47},{numBlocks:34,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:46,dataCodewordsPerBlock:24},{numBlocks:10,
dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:64,dataCodewordsPerBlock:16}]}]},{infoBits:152622,versionNumber:37,alignmentPatternCenters:[6,28,54,80,106,132,158],errorCorrectionLevels:[
{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:29,dataCodewordsPerBlock:46},{numBlocks:14,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:49,dataCodewordsPerBlock:24},{numBlocks:10,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:24,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:158308,versionNumber:38,
alignmentPatternCenters:[6,32,58,84,110,136,162],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:122},{numBlocks:18,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:46},
{numBlocks:32,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:48,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:15},{numBlocks:32,
dataCodewordsPerBlock:16}]}]},{infoBits:161089,versionNumber:39,alignmentPatternCenters:[6,26,54,82,110,138,166],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:117},{numBlocks:4,dataCodewordsPerBlock:118}]},
{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:40,dataCodewordsPerBlock:47},{numBlocks:7,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:43,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,
ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:15},{numBlocks:67,dataCodewordsPerBlock:16}]}]},{infoBits:167017,versionNumber:40,alignmentPatternCenters:[6,30,58,86,114,142,170],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,
dataCodewordsPerBlock:118},{numBlocks:6,dataCodewordsPerBlock:119}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:18,dataCodewordsPerBlock:47},{numBlocks:31,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:24},
{numBlocks:34,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:15},{numBlocks:61,dataCodewordsPerBlock:16}]}]}]}),(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});
var L=F(0);function w(n,r,l,B){var t=n.x-r.x+l.x-B.x,y=n.y-r.y+l.y-B.y;if(t===0&&y===0)return{a11:r.x-n.x,a12:r.y-n.y,a13:0,a21:l.x-r.x,a22:l.y-r.y,a23:0,a31:n.x,a32:n.y,a33:1};var d=r.x-l.x,m=B.x-l.x,M=r.y-l.y,s=B.y-l.y,e=d*s-m*M,a=(t*s-m*
y)/e,o=(d*y-t*M)/e;return{a11:r.x-n.x+a*r.x,a12:r.y-n.y+a*r.y,a13:a,a21:B.x-n.x+o*B.x,a22:B.y-n.y+o*B.y,a23:o,a31:n.x,a32:n.y,a33:1}}function f(n,r,l,B){var t=w(n,r,l,B);return{a11:t.a22*t.a33-t.a23*t.a32,a12:t.a13*t.a32-t.a12*t.a33,a13:t.a12*
t.a23-t.a13*t.a22,a21:t.a23*t.a31-t.a21*t.a33,a22:t.a11*t.a33-t.a13*t.a31,a23:t.a13*t.a21-t.a11*t.a23,a31:t.a21*t.a32-t.a22*t.a31,a32:t.a12*t.a31-t.a11*t.a32,a33:t.a11*t.a22-t.a12*t.a21}}function C(n,r){return{a11:n.a11*r.a11+n.a21*r.a12+n.
a31*r.a13,a12:n.a12*r.a11+n.a22*r.a12+n.a32*r.a13,a13:n.a13*r.a11+n.a23*r.a12+n.a33*r.a13,a21:n.a11*r.a21+n.a21*r.a22+n.a31*r.a23,a22:n.a12*r.a21+n.a22*r.a22+n.a32*r.a23,a23:n.a13*r.a21+n.a23*r.a22+n.a33*r.a23,a31:n.a11*r.a31+n.a21*r.a32+n.
a31*r.a33,a32:n.a12*r.a31+n.a22*r.a32+n.a32*r.a33,a33:n.a13*r.a31+n.a23*r.a32+n.a33*r.a33}}function k(n,r){for(var l=f({x:3.5,y:3.5},{x:r.dimension-3.5,y:3.5},{x:r.dimension-6.5,y:r.dimension-6.5},{x:3.5,y:r.dimension-3.5}),B=w(r.topLeft,r.
topRight,r.alignmentPattern,r.bottomLeft),t=C(B,l),y=L.BitMatrix.createEmpty(r.dimension,r.dimension),d=function(o,c){var i=t.a13*o+t.a23*c+t.a33;return{x:(t.a11*o+t.a21*c+t.a31)/i,y:(t.a12*o+t.a22*c+t.a32)/i}},m=0;m<r.dimension;m++)for(var M=0;M<
r.dimension;M++){var s=M+.5,e=m+.5,a=d(s,e);y.set(M,m,n.get(Math.floor(a.x),Math.floor(a.y)))}return{matrix:y,mappingFunction:d}}I.extract=k}),(function(G,I,F){"use strict";Object.defineProperty(I,"__esModule",{value:!0});var L=4,w=.5,f=1.5,
C=function(s,e){return Math.sqrt(Math.pow(e.x-s.x,2)+Math.pow(e.y-s.y,2))};function k(s){return s.reduce(function(e,a){return e+a})}function n(s,e,a){var o,c,i,u,v=C(s,e),P=C(e,a),h=C(s,a),A,x,b;return P>=v&&P>=h?(o=[e,s,a],A=o[0],x=o[1],b=
o[2]):h>=P&&h>=v?(c=[s,e,a],A=c[0],x=c[1],b=c[2]):(i=[s,a,e],A=i[0],x=i[1],b=i[2]),(b.x-x.x)*(A.y-x.y)-(b.y-x.y)*(A.x-x.x)<0&&(u=[b,A],A=u[0],b=u[1]),{bottomLeft:A,topLeft:x,topRight:b}}function r(s,e,a,o){var c=(k(B(s,a,o,5))/7+k(B(s,e,o,5))/
7+k(B(a,s,o,5))/7+k(B(e,s,o,5))/7)/4;if(c<1)throw new Error("Invalid module size");var i=Math.round(C(s,e)/c),u=Math.round(C(s,a)/c),v=Math.floor((i+u)/2)+7;switch(v%4){case 0:v++;break;case 2:v--;break}return{dimension:v,moduleSize:c}}function l(s,e,a,o){
var c=[{x:Math.floor(s.x),y:Math.floor(s.y)}],i=Math.abs(e.y-s.y)>Math.abs(e.x-s.x),u,v,P,h;i?(u=Math.floor(s.y),v=Math.floor(s.x),P=Math.floor(e.y),h=Math.floor(e.x)):(u=Math.floor(s.x),v=Math.floor(s.y),P=Math.floor(e.x),h=Math.floor(e.y));
for(var A=Math.abs(P-u),x=Math.abs(h-v),b=Math.floor(-A/2),S=u<P?1:-1,p=v<h?1:-1,O=!0,E=u,T=v;E!==P+S;E+=S){var g=i?T:E,z=i?E:T;if(a.get(g,z)!==O&&(O=!O,c.push({x:g,y:z}),c.length===o+1))break;if(b+=x,b>0){if(T===h)break;T+=p,b-=A}}for(var D=[],
N=0;N<o;N++)c[N]&&c[N+1]?D.push(C(c[N],c[N+1])):D.push(0);return D}function B(s,e,a,o){var c,i=e.y-s.y,u=e.x-s.x,v=l(s,e,a,Math.ceil(o/2)),P=l(s,{x:s.x-u,y:s.y-i},a,Math.ceil(o/2)),h=v.shift()+P.shift()-1;return(c=P.concat(h)).concat.apply(
c,v)}function t(s,e){var a=k(s)/k(e),o=0;return e.forEach(function(c,i){o+=Math.pow(s[i]-c*a,2)}),{averageSize:a,error:o}}function y(s,e,a){try{var o=B(s,{x:-1,y:s.y},a,e.length),c=B(s,{x:s.x,y:-1},a,e.length),i={x:Math.max(0,s.x-s.y)-1,y:Math.
max(0,s.y-s.x)-1},u=B(s,i,a,e.length),v={x:Math.min(a.width,s.x+s.y)+1,y:Math.min(a.height,s.y+s.x)+1},P=B(s,v,a,e.length),h=t(o,e),A=t(c,e),x=t(u,e),b=t(P,e),S=Math.sqrt(h.error*h.error+A.error*A.error+x.error*x.error+b.error*b.error),p=(h.
averageSize+A.averageSize+x.averageSize+b.averageSize)/4,O=(Math.pow(h.averageSize-p,2)+Math.pow(A.averageSize-p,2)+Math.pow(x.averageSize-p,2)+Math.pow(b.averageSize-p,2))/p;return S+O}catch{return 1/0}}function d(s,e){for(var a=Math.round(
e.x);s.get(a,Math.round(e.y));)a--;for(var o=Math.round(e.x);s.get(o,Math.round(e.y));)o++;for(var c=(a+o)/2,i=Math.round(e.y);s.get(Math.round(c),i);)i--;for(var u=Math.round(e.y);s.get(Math.round(c),u);)u++;var v=(i+u)/2;return{x:c,y:v}}function m(s){
for(var e=[],a=[],o=[],c=[],i=function(g){for(var z=0,D=!1,N=[0,0,0,0,0],K=function(X){var H=s.get(X,g);if(H===D)z++;else{N=[N[1],N[2],N[3],N[4],z],z=1,D=H;var j=k(N)/7,q=Math.abs(N[0]-j)<j&&Math.abs(N[1]-j)<j&&Math.abs(N[2]-3*j)<3*j&&Math.
abs(N[3]-j)<j&&Math.abs(N[4]-j)<j&&!H,V=k(N.slice(-3))/3,ee=Math.abs(N[2]-V)<V&&Math.abs(N[3]-V)<V&&Math.abs(N[4]-V)<V&&H;if(q){var J=X-N[3]-N[4],Y=J-N[2],Q={startX:Y,endX:J,y:g},Z=a.filter(function(U){return Y>=U.bottom.startX&&Y<=U.bottom.
endX||J>=U.bottom.startX&&Y<=U.bottom.endX||Y<=U.bottom.startX&&J>=U.bottom.endX&&N[2]/(U.bottom.endX-U.bottom.startX)<f&&N[2]/(U.bottom.endX-U.bottom.startX)>w});Z.length>0?Z[0].bottom=Q:a.push({top:Q,bottom:Q})}if(ee){var $=X-N[4],W=$-N[3],
Q={startX:W,y:g,endX:$},Z=c.filter(function(R){return W>=R.bottom.startX&&W<=R.bottom.endX||$>=R.bottom.startX&&W<=R.bottom.endX||W<=R.bottom.startX&&$>=R.bottom.endX&&N[2]/(R.bottom.endX-R.bottom.startX)<f&&N[2]/(R.bottom.endX-R.bottom.startX)>
w});Z.length>0?Z[0].bottom=Q:c.push({top:Q,bottom:Q})}}},_=-1;_<=s.width;_++)K(_);e.push.apply(e,a.filter(function(X){return X.bottom.y!==g&&X.bottom.y-X.top.y>=2})),a=a.filter(function(X){return X.bottom.y===g}),o.push.apply(o,c.filter(function(X){
return X.bottom.y!==g})),c=c.filter(function(X){return X.bottom.y===g})},u=0;u<=s.height;u++)i(u);e.push.apply(e,a.filter(function(g){return g.bottom.y-g.top.y>=2})),o.push.apply(o,c);var v=e.filter(function(g){return g.bottom.y-g.top.y>=2}).
map(function(g){var z=(g.top.startX+g.top.endX+g.bottom.startX+g.bottom.endX)/4,D=(g.top.y+g.bottom.y+1)/2;if(s.get(Math.round(z),Math.round(D))){var N=[g.top.endX-g.top.startX,g.bottom.endX-g.bottom.startX,g.bottom.y-g.top.y+1],K=k(N)/N.length,
_=y({x:Math.round(z),y:Math.round(D)},[1,1,3,1,1],s);return{score:_,x:z,y:D,size:K}}}).filter(function(g){return!!g}).sort(function(g,z){return g.score-z.score}).map(function(g,z,D){if(z>L)return null;var N=D.filter(function(_,X){return z!==
X}).map(function(_){return{x:_.x,y:_.y,score:_.score+Math.pow(_.size-g.size,2)/g.size,size:_.size}}).sort(function(_,X){return _.score-X.score});if(N.length<2)return null;var K=g.score+N[0].score+N[1].score;return{points:[g].concat(N.slice(
0,2)),score:K}}).filter(function(g){return!!g}).sort(function(g,z){return g.score-z.score});if(v.length===0)return null;var P=n(v[0].points[0],v[0].points[1],v[0].points[2]),h=P.topRight,A=P.topLeft,x=P.bottomLeft,b=M(s,o,h,A,x),S=[];b&&S.push(
{alignmentPattern:{x:b.alignmentPattern.x,y:b.alignmentPattern.y},bottomLeft:{x:x.x,y:x.y},dimension:b.dimension,topLeft:{x:A.x,y:A.y},topRight:{x:h.x,y:h.y}});var p=d(s,h),O=d(s,A),E=d(s,x),T=M(s,o,p,O,E);return T&&S.push({alignmentPattern:{
x:T.alignmentPattern.x,y:T.alignmentPattern.y},bottomLeft:{x:E.x,y:E.y},topLeft:{x:O.x,y:O.y},topRight:{x:p.x,y:p.y},dimension:T.dimension}),S.length===0?null:S}I.locate=m;function M(s,e,a,o,c){var i,u,v;try{i=r(o,a,c,s),u=i.dimension,v=i.moduleSize}catch{
return null}var P={x:a.x-o.x+c.x,y:a.y-o.y+c.y},h=(C(o,c)+C(o,a))/2/v,A=1-3/h,x={x:o.x+A*(P.x-o.x),y:o.y+A*(P.y-o.y)},b=e.map(function(p){var O=(p.top.startX+p.top.endX+p.bottom.startX+p.bottom.endX)/4,E=(p.top.y+p.bottom.y+1)/2;if(s.get(Math.
floor(O),Math.floor(E))){var T=[p.top.endX-p.top.startX,p.bottom.endX-p.bottom.startX,p.bottom.y-p.top.y+1],g=k(T)/T.length,z=y({x:Math.floor(O),y:Math.floor(E)},[1,1,1],s),D=z+C({x:O,y:E},x);return{x:O,y:E,score:D}}}).filter(function(p){return!!p}).
sort(function(p,O){return p.score-O.score}),S=h>=15&&b.length?b[0]:x;return{alignmentPattern:S,dimension:u}}})]).default;

// Only read the payload. The caller checks whether it is a valid invitation.
export function decodeQR({data, width, height}) {
  if (!width || !height || data.length !== width * height * 4) return '';
  return jsQR(data, width, height)?.data || '';
}
