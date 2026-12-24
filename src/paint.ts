// The picture-book look: gouache colour, crayon grain, soft purple shadow, a wobbling ink outline that redraws itself 7 times a second.
import {
  AdditiveBlending, BackSide, Color, DoubleSide, FrontSide, GLSL3, NormalBlending, RepeatWrapping, ShaderMaterial, TextureLoader, Vector2, Vector3, Vector4, type IUniform,
} from 'three'

const paint = new TextureLoader().load(new URL('art/paint.webp', document.baseURI).href)
paint.wrapS = paint.wrapT = RepeatWrapping
paint.anisotropy = 4

/** Shared by every painted thing. lightA = lamps, lightB = fire and fairy lights (0…1). */
export const G = {
  uTime: { value: 0 }, uBoil: { value: 0 }, tPaint: { value: paint },
  uA: { value: 1 }, uB: { value: 1 }, uFire: { value: new Vector3(-1.3, 0.45, -2.9) }, uTint: { value: new Color(1, 1, 1) }, uSee: { value: new Vector4(0, 0, 0, 1) },
} satisfies Record<string, IUniform>
let boilAt = 0
export function tickPaint(t: number) {
  G.uTime.value = t
  if (t - boilAt > 0.14 || t < boilAt) { boilAt = t; G.uBoil.value = (G.uBoil.value + 1 + Math.floor(Math.random() * 3)) % 12 }
}
/** Colours are written as they look on screen (sRGB). */
export const rgb = (hex: string | number) => { const c = new Color().setStyle(typeof hex === 'number' ? '#' + hex.toString(16).padStart(6, '0') : hex); return c.convertLinearToSRGB() }

/** Anything close to the camera dissolves instead of filling the screen (1.0 m gone, 1.9 m solid; near .1, far 40), and so does whatever hides the player (uSee: pixel x y, depth, radius). */
export const NEAR = /* glsl */ `uniform vec4 uSee; void nearby(float o){ float z=4./(40.-gl_FragCoord.z*39.9); float k=clamp((z-1.)/.9,0.,1.); if(z<uSee.z+o) k=min(k,smoothstep(.55,1.,length(gl_FragCoord.xy-uSee.xy)/uSee.w)*.8+.2);
 if(k<1.){ ivec2 q=ivec2(gl_FragCoord.xy)&3; if(k<(float(((q.x^q.y)&1)*8+(q.y&1)*4+(((q.x>>1)^(q.y>>1))&1)*2+((q.y>>1)&1))+.5)/16.) discard; } }`
const COMMON = /* glsl */ `
uniform float uTime,uBoil,uA,uB; uniform sampler2D tPaint; uniform vec3 uFire,uTint;
vec2 grain(vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec2 o=vec2(mod(uBoil,3.)*.31,mod(uBoil,3.)*.17);
  vec2 a=texture(tPaint,p.zy*1.7+o).rg,b=texture(tPaint,p.xz*1.7+o).rg,c=texture(tPaint,p.xy*1.7+o).rg; return a*w.x+b*w.y+c*w.z; }
// everything here works in display colour, like mixing paint
vec3 lightUp(vec3 col,vec3 N,vec3 P,vec2 g){
  float key=dot(N,normalize(vec3(-.35,.85,.55)))+(g.x-.5)*1.1;
  float s=smoothstep(-.42,-.05,key), hi=smoothstep(.80,1.15,key);
  vec3 lit=col*mix(vec3(.66,.56,.76),vec3(1.1,1.08,1.04),s); lit=mix(lit,min(vec3(1.),lit*1.06+.07),hi*.85);
  lit*=.84+.28*g.y; lit=mix(lit,lit*(.72+.5*g.x),.55);
  vec3 f=uFire-P; float d=length(f); float fl=max(0.,dot(N,f/d)*.7+.3)/(1.+d*d*.28);
  vec3 night=col*vec3(.23,.25,.42);
  lit=mix(night,lit,uA*.93+.07);
  lit+=col*vec3(1.,.55,.22)*fl*uB*(1.15-.35*uA)*1.1;
  return lit*uTint; }
vec4 shown(vec3 c,float a){ return vec4(pow(max(c,vec3(0.)),vec3(1.)),a); }
`
const ROT = /* glsl */ `vec3 rotv(vec3 v,vec3 r){float a=length(r); if(a<1e-4) return v+cross(r,v); vec3 k=r/a; return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}`
const WOB = /* glsl */ `vec3 wob(vec3 p){ return sin(p.yzx*vec3(23.,31.,27.)+uBoil*vec3(2.1,1.3,2.9))+.6*sin(p.zxy*vec3(61.,47.,53.)+uBoil*vec3(1.7,2.3,1.1)); }`

/** Per-character uniforms for the bendy body. */
export const bodyUniforms = () => ({
  uHead: { value: new Vector3() }, uNeck: { value: new Vector3() }, uUp: { value: 0 }, uTail: { value: new Vector2() }, uJig: { value: new Vector3() }, uFat: { value: 0 }, uTop: { value: 1 },
  uInk: { value: new Color() }, uFlash: { value: 0 }, uFlashC: { value: new Color(1, 1, 1) },
})
export type BodyUniforms = ReturnType<typeof bodyUniforms>

const BODY_V = /* glsl */ `
in vec2 aw; in vec3 ca,cb,cc; in vec2 af;
uniform vec3 uHead,uNeck,uJig; uniform float uUp,uFat,uTop; uniform vec2 uTail;
out vec3 vR,vN,vP,vA,vB,vC; out vec2 vF; out vec3 vRn;
${ROT}
void bend(inout vec3 p,inout vec3 n){
  p+=n*uFat*(1.-aw.x*.75)*(.4+.6*smoothstep(0.,.35,p.y));
  if(aw.y>0.){ p.x+=uTail.x*aw.y*aw.y; p.y+=uTail.y*aw.y*aw.y; }
  float m=clamp(p.y/uTop,0.,1.); p+=uJig*4.*m*(1.-m)*(1.-aw.x);
  vec3 r=uHead*aw.x; p=rotv(p-uNeck,r)+uNeck; n=rotv(n,r); p.y+=uUp*aw.x; }
`
/** A sculpted part. rigid = true: no bending (ears, jaws, hats). */
export function bodyMaterial(u: BodyUniforms, o: { outline?: boolean; rigid?: boolean; glow?: boolean } = {}) {
  return new ShaderMaterial({
    glslVersion: GLSL3, side: o.outline ? BackSide : FrontSide, uniforms: { ...G, ...u }, toneMapped: false,
    vertexShader: (o.rigid ? `
in vec2 aw; in vec3 ca,cb,cc; in vec2 af; out vec3 vR,vN,vP,vA,vB,vC; out vec2 vF; out vec3 vRn; void bend(inout vec3 p,inout vec3 n){}` : BODY_V) + `
uniform float uBoil; ${WOB}
void main(){ vec3 p=position,n=normal; vR=position; vRn=normal; vA=ca; vB=cb; vC=cc; vF=af; bend(p,n);
  vec4 w=modelMatrix*vec4(p,1.); vec3 N=normalize(mat3(modelMatrix)*n);
  ${o.outline ? 'float d=length(cameraPosition-w.xyz); w.xyz+=N*(.0011+.0017*d)*(.8+.28*wob(position).x);' : ''}
  vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: o.outline
      ? `${COMMON}${NEAR} uniform vec3 uInk; out vec4 o; in vec3 vP; void main(){ nearby(0.);  o=vec4(uInk*mix(.35,1.,uA)*uTint,1.); }`
      : /* glsl */ `${COMMON}${NEAR}
in vec3 vR,vN,vP,vA,vB,vC,vRn; in vec2 vF; out vec4 o; uniform float uFlash; uniform vec3 uFlashC;
void main(){ nearby(0.);  vec2 g=grain(vR,normalize(vRn)); float e=(g.x-.55)*.045; float w=fwidth(vF.x)+.012,w2=fwidth(vF.y)+.012;
  vec3 c=mix(vA,vB,smoothstep(-w,w,vF.x+e)); c=mix(c,vC,smoothstep(-w2,w2,vF.y+e));
  ${o.glow
    ? `float k=.55+.45*sin(uTime*5.+floor(vR.x*17.)*2.4); vec3 h=.5+.5*cos(6.283*(floor(vR.x*17.)*.21+vec3(0.,.33,.67))); c=mix(vec3(1.,.85,.4),h,.75)*(.55+.75*k); o=vec4(c,1.);`
    : `c=lightUp(c,normalize(vN),vP,g); c=mix(c,uFlashC,uFlash); o=vec4(c,1.);`}
}`,
  })
}

/** Eye: a flattened ball; the fragment draws white, pupil, lids and ink rim. */
export function eyeMaterial() {
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false,
    uniforms: { ...G, uLook: { value: new Vector2() }, uPupil: { value: 0.42 }, uLid: { value: new Vector4(1.4, 0, -1.4, 0) }, uSkin: { value: new Color() }, uInk: { value: new Color() }, uSwirl: { value: 0 } },
    vertexShader: `out vec2 q; out vec3 vP; void main(){ q=position.xy; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON}${NEAR}
in vec2 q; in vec3 vP; out vec4 o; uniform vec2 uLook; uniform float uPupil,uSwirl; uniform vec4 uLid; uniform vec3 uSkin,uInk;
void main(){ nearby(0.);  float b=uBoil*2.1; vec2 p=q+.035*vec2(sin(q.y*7.+b),cos(q.x*6.+b*1.3)); float r=length(p), w=fwidth(r)*1.2+.01; float g=texture(tPaint,q*.35+uBoil*.13).r;
  vec3 c=vec3(1.,.985,.95)*(.93+.1*g);
  float d=length(p-uLook*.5);
  if(uSwirl>.5){ float a=atan(p.y,p.x)-uTime*7.; float s=abs(fract(r*2.1-a/6.2832)-.5); c=mix(uInk,c,smoothstep(.12,.2,s)); }
  else { c=mix(vec3(.08,.06,.09),c,smoothstep(uPupil-w,uPupil+w,d)); c=mix(vec3(1.),c,smoothstep(uPupil*.24,uPupil*.34,length(p-uLook*.5-vec2(-.13,.16)*uPupil*2.2))); }
  float top=uLid.x+uLid.y*p.x-(p.x*p.x)*.25, bot=uLid.z+uLid.w*p.x+(p.x*p.x)*.25; float w2=.03;
  vec3 skin=uSkin*(.8+.2*g);
  float lt=smoothstep(-w2,w2,p.y-top), lb=smoothstep(-w2,w2,bot-p.y); c=mix(c,skin,max(lt,lb));
  float ln=min(abs(p.y-top),abs(p.y-bot)); c=mix(uInk,c,smoothstep(.055,.085,ln));
  c=mix(c,uInk,smoothstep(.84-w,.84+w,r));
  o=vec4(c*mix(vec3(.42,.42,.6),vec3(1.),uA*.85+.15)*uTint,1.); }`,
  })
}

/** Mouth drawn on a patch that follows the face. x = smile −1…1, y = open 0…1, z = width 0…1, w = teeth 0/1. */
export function mouthMaterial(u: BodyUniforms) {
  return new ShaderMaterial({
    glslVersion: GLSL3, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ...G, ...u, uMouth: { value: new Vector4(0.4, 0, 0.7, 0) }, uAsp: { value: 2 } },
    vertexShader: BODY_V + `out vec2 q; uniform float uAsp; void main(){ q=(uv*2.-1.)*vec2(uAsp,1.); vec3 p=position,n=normal; bend(p,n); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${COMMON}${NEAR}
in vec2 q; out vec4 o; uniform vec4 uMouth; uniform vec3 uInk; uniform float uAsp;
void main(){ nearby(0.);  vec2 p=q+.045*vec2(sin(q.y*6.+uBoil*2.),sin(q.x*5.+uBoil*1.7)); float W=uAsp*.82*uMouth.z; float t=clamp(p.x/W,-1.,1.);
  float c=uMouth.x*(t*t-.5)*.75; float h=uMouth.y*.62*sqrt(max(0.,1.-t*t)); float yc=c-(uMouth.x>0.?h*.45*uMouth.x:0.);
  float over=max(0.,abs(p.x)-W); float d=length(vec2(over,max(0.,abs(p.y-yc)-h))); float inside=step(abs(p.y-yc),h)*step(abs(p.x),W);
  float edge=min(length(vec2(over,abs(abs(p.y-yc)-h))),1.);
  float lw=.085; float w=fwidth(p.y)*1.3; vec3 col=vec3(.36,.08,.12);
  col=mix(col,vec3(.93,.42,.45),smoothstep(-.03,.03,(yc-h*.25)-p.y-.12*cos(p.x*2.2/W)));
  if(uMouth.w>.5){ float th=yc+h-(.30*h+.03); float tw=abs(fract(p.x*2.2)-.5); col=mix(col,vec3(1.,.98,.92),smoothstep(-.02,.02,p.y-th)); }
  float ink=1.-smoothstep(lw-w,lw+w,edge); float a=max(ink,inside); if(a<.02) discard;
  col=mix(col,uInk,ink); o=vec4(col*mix(vec3(.4,.4,.55),vec3(1.),uA)*uTint,a); }`,
  })
}

/** Arms and legs: four bezier noodles with a hand or a foot at the end, all in one mesh. */
export function limbMaterial(outline: boolean, u: Record<string, IUniform>) {
  return new ShaderMaterial({
    glslVersion: GLSL3, side: outline ? BackSide : FrontSide, toneMapped: false, uniforms: { ...G, ...u },
    vertexShader: /* glsl */ `
in vec3 ak; uniform vec3 uP[16]; uniform vec4 uRad; uniform vec2 uFoot; uniform float uGrip,uBoil; out vec3 vR,vN,vP,vRn; out float vT,vK; flat out int vL; ${WOB}
void main(){ int L=int(ak.x+.5); vec3 a=uP[L*4],b=uP[L*4+1],c=uP[L*4+2],d=uP[L*4+3]; float t=ak.y,s=1.-t; bool arm=L<2; vec3 p,n;
  vec3 q=a*s*s*s+b*3.*s*s*t+c*3.*s*t*t+d*t*t*t; vec3 T=normalize((b-a)*s*s+2.*(c-b)*s*t+(d-c)*t*t+vec3(1e-5));
  if(ak.z<.5){ vec3 X=normalize(cross(T,vec3(.03,.05,1.))),Y=cross(X,T); float r=arm?mix(uRad.x,uRad.y,t):mix(uRad.z,uRad.w,t); n=X*position.x+Y*position.y; p=q+n*r; }
  else if(arm){ vec3 T2=normalize(d-c+vec3(1e-5)); vec3 X=normalize(cross(vec3(0.,0.,1.),T2)+vec3(1e-4)),Y=cross(X,T2); p=d+X*position.x+Y*position.z+T2*position.y; n=X*normal.x+Y*normal.z+T2*normal.y; }
  else { float an=L==2?uFoot.x:uFoot.y; float cs=cos(an),sn=sin(an); vec3 f=position; f.yz=vec2(cs*f.y-sn*f.z,sn*f.y+cs*f.z); n=normal; n.yz=vec2(cs*n.y-sn*n.z,sn*n.y+cs*n.z); p=d+f; }
  vR=ak.z<.5?vec3(position.xy*.05,t*.5+float(L)):position*1.3+float(L); vRn=normal; vT=t; vK=ak.z; vL=L;
  vec4 w=modelMatrix*vec4(p,1.); vec3 N=normalize(mat3(modelMatrix)*n); ${outline ? 'float D=length(cameraPosition-w.xyz); w.xyz+=N*(.0011+.0017*D)*(.8+.28*wob(vR).x);' : ''} vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: outline
      ? `${COMMON}${NEAR} uniform vec3 uInk; out vec4 o; void main(){ nearby(0.);  o=vec4(uInk*mix(.35,1.,uA)*uTint,1.); }`
      : `${COMMON}${NEAR} in vec3 vR,vN,vP,vRn; in float vT,vK; flat in int vL; out vec4 o; uniform vec3 uLimb,uSleeve,uHandC,uFootC,uFlashC; uniform float uFlash;
void main(){ nearby(0.);  vec2 g=grain(vR,vec3(0.,.2,1.)); bool arm=vL<2; vec3 c=vK>.5?(arm?uHandC:uFootC):(arm?mix(uSleeve,uLimb,smoothstep(.80,.83,vT+(g.x-.5)*.03)):uLimb); c=lightUp(c,normalize(vN),vP,g); o=vec4(mix(c,uFlashC,uFlash),1.); }`,
  })
}
/** Simple painted thing (crowns, trunk, bits of fluff). */
export function flatPaint(hex: string, o: { outline?: boolean; side?: 0 | 2; additive?: boolean } = {}) {
  const u = { uC: { value: rgb(hex) } }
  return new ShaderMaterial({
    glslVersion: GLSL3, toneMapped: false, side: o.outline ? BackSide : o.side === 2 ? DoubleSide : FrontSide, uniforms: { ...G, ...u }, blending: o.additive ? AdditiveBlending : NormalBlending,
    vertexShader: `uniform float uBoil; out vec3 vR,vN,vP,vRn; ${WOB} void main(){ vec3 p=position,n=normal;
#ifdef USE_INSTANCING
 p=(instanceMatrix*vec4(p,1.)).xyz; n=mat3(instanceMatrix)*n;
#endif
 vR=position; vRn=normal; vec4 w=modelMatrix*vec4(p,1.); vec3 N=normalize(mat3(modelMatrix)*n); ${o.outline ? 'float D=length(cameraPosition-w.xyz); w.xyz+=N*(.0011+.0017*D)*(.8+.28*wob(position).x);' : ''} vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON}${NEAR} in vec3 vR,vN,vP,vRn; uniform vec3 uC; out vec4 o; void main(){ nearby(0.);  ${o.outline ? 'o=vec4(uC*mix(.35,1.,uA)*uTint,1.);' : 'vec2 g=grain(vR,normalize(vRn+1e-4)); vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; o=vec4(lightUp(uC,N,vP,g),1.);'} }`,
  })
}
export { COMMON, WOB, ROT }

/** Linda's trunk: one fat bezier with wrinkles. */
export function trunkMaterial(outline: boolean, u: Record<string, IUniform>) {
  return new ShaderMaterial({
    glslVersion: GLSL3, side: outline ? BackSide : FrontSide, toneMapped: false, uniforms: { ...G, ...u },
    vertexShader: /* glsl */ `uniform vec3 uP[4]; uniform vec2 uR; uniform float uBoil,uPuff; out vec3 vR,vN,vP,vRn; out float vT; ${WOB}
void main(){ float t=position.z,s=1.-t; vec3 a=uP[0],b=uP[1],c=uP[2],d=uP[3]; vec3 q=a*s*s*s+b*3.*s*s*t+c*3.*s*t*t+d*t*t*t; vec3 T=normalize((b-a)*s*s+2.*(c-b)*s*t+(d-c)*t*t+vec3(1e-5));
  vec3 X=normalize(cross(T,vec3(1.,.02,.03))),Y=cross(T,X); float r=mix(uR.x,uR.y,pow(t,.75))*(1.+.035*sin(t*92.))+uPuff*exp(-pow((t-.5)*5.,2.))*.1; r*=1.+.35*smoothstep(.93,1.,t); if(t>.999) r*=length(position.xy);
  vec3 n=normalize(X*normal.x+Y*normal.y+T*normal.z); vec3 p=q+(X*position.x+Y*position.y)*r; vR=vec3(position.xy*.2,t*1.3); vRn=normal; vT=t;
  vec4 w=modelMatrix*vec4(p,1.); vec3 N=normalize(mat3(modelMatrix)*n); ${outline ? 'float D=length(cameraPosition-w.xyz); w.xyz+=N*(.0011+.0017*D)*(.8+.28*wob(vR).x);' : ''} vN=N; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: outline
      ? `${COMMON}${NEAR} uniform vec3 uInk; out vec4 o; void main(){ nearby(0.);  o=vec4(uInk*mix(.35,1.,uA)*uTint,1.); }`
      : `${COMMON}${NEAR} in vec3 vR,vN,vP,vRn; in float vT; out vec4 o; uniform vec3 uC,uInk; void main(){ nearby(0.);  vec2 g=grain(vR,vec3(.2,.2,1.)); vec3 c=lightUp(uC,normalize(vN),vP,g); float l=smoothstep(.86,.97,sin(vT*92.-1.5708)+(g.x-.5)*.25); c=mix(c,uInk*1.5,l*.28*smoothstep(.05,.2,vT)); c=mix(c,vec3(.62,.32,.36),step(.9992,vT)*.8); o=vec4(c,1.); }`,
  })
}
