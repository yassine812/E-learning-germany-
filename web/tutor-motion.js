'use strict';

const tutorMotion={portraits:{},drivers:[]};
const tutorMotionReady=fetch('assets/tutor/human/motion.json').then(async response=>{
  if(response.ok)Object.assign(tutorMotion,await response.json());
}).catch(()=>{});

const portraitSize=640;
let tutorMeshRenderer;

function startTutorMeshRenderer(){
  const surface=document.createElement('canvas');
  surface.width=surface.height=portraitSize;
  const gl=surface.getContext('webgl',{alpha:false,preserveDrawingBuffer:true});
  if(!gl)return null;

  const program=gl.createProgram();
  for(const [type,source] of [
    [gl.VERTEX_SHADER,`attribute vec2 point; attribute vec2 uv; varying vec2 texCoord;
      void main(){texCoord=uv;gl_Position=vec4(point.x*2.0-1.0,1.0-point.y*2.0,0.0,1.0);}`],
    [gl.FRAGMENT_SHADER,`precision mediump float; uniform sampler2D photo; varying vec2 texCoord;
      void main(){gl_FragColor=texture2D(photo,texCoord);}`]
  ]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  gl.viewport(0,0,portraitSize,portraitSize);

  const buffers=[gl.createBuffer(),gl.createBuffer()];
  for(const [index,name] of ['point','uv'].entries()){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffers[index]);
    const attribute=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0);
  }
  const triangles=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
  const image=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,image);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);

  let lastMesh=null,lastImage=null,lastSprite='';
  return (mesh,positions,texture,sprite)=>{
    if(gl.isContextLost())return null;
    if(mesh!==lastMesh){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[1]);
      gl.bufferData(gl.ARRAY_BUFFER,mesh.uv,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.triangles,gl.STATIC_DRAW);
      lastMesh=mesh;
    }
    if(texture!==lastImage||sprite!==lastSprite){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);
      lastImage=texture;
      lastSprite=sprite;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER,positions,gl.DYNAMIC_DRAW);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,mesh.triangles.length,gl.UNSIGNED_SHORT,0);
    return surface;
  };
}

const tutorMeshCache=new Map();
const tutorClamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const tutorInfluence=(x,y,rx,ry)=>Math.exp(-2*((x/rx)**2+(y/ry)**2));

function tutorFaceRig(person){
  if(tutorMeshCache.has(person))return tutorMeshCache.get(person);
  const mesh=tutorMotion.portraits[person];
  if(!mesh)return null;
  const {points,eyes,lip,width}=mesh;
  const uv=new Float32Array(points.length*2);
  const vertices=points.map(([x,y,z,weight],i)=>{
    uv.set([x/portraitSize,y/portraitSize],i*2);
    const features=eyes.map(([ex,ey,rx,ry],side)=>{
      const lidX=Math.max(0,Math.abs(x-ex)-rx*.67);
      const lidY=Math.max(0,Math.abs(y-ey)-ry);
      return [
        tutorInfluence(lidX,lidY,rx*.72,ry*1.8)*weight,
        tutorInfluence(x-ex,y-(ey-ry*2.8),rx*1.45,ry*2)*weight,
        tutorInfluence(x-(lip[0]+(side?1:-1)*width*.24),y-(lip[1]-width*.12),width*.22,width*.23)*weight
      ];
    });
    const jaw=tutorInfluence(x-lip[0],y-(lip[1]+width*.23),width*.48,width*.25)*weight;
    return {x,y,z,weight,features,jaw};
  });
  const rig={...mesh,vertices,uv,triangles:new Uint16Array(mesh.triangles)};
  tutorMeshCache.set(person,rig);
  return rig;
}

function makeTutorFaceMotion(person){
  const mesh=tutorFaceRig(person);
  if(!mesh||!tutorMotion.drivers.length)return null;
  tutorMeshRenderer??=startTutorMeshRenderer()||false;
  if(!tutorMeshRenderer)return null;

  const role={maya:0,lea:1,ben:2}[person];
  const {fps,frames}=tutorMotion.drivers[role%tutorMotion.drivers.length];
  const motion=new Float32Array(frames[0].length);
  const positions=new Float32Array(mesh.uv.length);
  const [cx,cy]=mesh.pivot;
  let lastPose=0, speech=0;
  return (texture,sprite,time,energy,frozen)=>{
    if(!frozen){
      lastPose=time;
      speech+=(energy-speech)*.28;
    }
    const range=frames.length-1;
    const phase=(lastPose*fps+role*11)%(2*range);
    const position=phase<=range?phase:2*range-phase;
    const low=Math.floor(position), high=Math.min(range,low+1), part=position-low;
    for(let i=0;i<motion.length;i++)motion[i]=(1-part)*frames[low][i]+part*frames[high][i];
    const [pitch,yaw,roll,blinkL,blinkR,inner,outerL,outerR,gazeX,gazeY,cheekL,cheekR]=motion;
    const noseNod=.037*speech;
    const ax=tutorClamp(pitch*.86+noseNod,-.16,.16);
    const ay=tutorClamp(yaw*.85,-.18,.18);
    const az=tutorClamp(-roll*.7,-.09,.09);
    const sinX=Math.sin(ax),cosX=Math.cos(ax),sinY=Math.sin(ay),cosY=Math.cos(ay);
    const sinZ=Math.sin(az),cosZ=Math.cos(az);
    const blink=(blinkL+blinkR)*.5;
    const eyelids=[blinkL,blinkR].map(value=>tutorClamp((blink*.78+value*.22-.13)*1.64,0,.94));
    const brows=[inner*4+outerL*7,inner*4+outerR*7];
    const cheeks=[cheekL*9+speech*1.4,cheekR*9+speech*1.4];
    for(const [index,p] of mesh.vertices.entries()){
      let fx=0,fy=speech*5*p.jaw;
      for(let side=0;side<2;side++){
        const [eye,brow,cheek]=p.features[side];
        const [,ey,,ry]=mesh.eyes[side];
        fx+=eye*gazeX*2.8+(side?1:-1)*cheek*cheeks[side]*.24;
        fy+=eye*((ey+ry*.43-p.y)*eyelids[side]+gazeY*2.3)-brow*brows[side]-cheek*cheeks[side];
      }
      const x=p.x-cx+fx,y=p.y-cy+fy;
      const rotatedX=x*cosY+(p.z*cosX+y*sinX)*sinY;
      const rotatedY=y*cosX-p.z*sinX;
      positions[index*2]=(p.x+p.weight*(rotatedX*cosZ-rotatedY*sinZ-x+fx+ay*11))/portraitSize;
      positions[index*2+1]=(p.y+p.weight*(rotatedX*sinZ+rotatedY*cosZ-y+fy+ax*8))/portraitSize;
    }
    return tutorMeshRenderer(mesh,positions,texture,sprite);
  };
}
