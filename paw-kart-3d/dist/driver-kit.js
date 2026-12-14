import * as T from "./vendor/three.module.js";

// The two original single-mesh drivers share an opening pitched back by
// about ten degrees. A fitted shell sits over their own helmet, so the face,
// pose and texture can stay in the source GLB. Coordinates are seat-relative.
export function racingHelmet(driver,kind,accent,{mat,box,ball,cyl,staticBatch}) {
  const parts=new T.Group(), cap=new T.Group(), captain=kind==="nova";
  const ink=0x232f45, rim=0x52657b, accent2=captain?0xe57c34:0x478fbf;
  const pearl=captain?0xfff4d6:0xeaf6ff, piping=captain?0xffc33d:0x6ce7ed;
  cap.position.set(0,1.804,-.027);cap.rotation.x=-.173;
  parts.add(cap);
  const shell=new T.Mesh(new T.SphereGeometry(.966,48,30,0,2*Math.PI,1.023,Math.PI-1.023),mat(pearl,.39));
  shell.rotation.x=Math.PI/2;
  cap.add(shell);
  function ring(radius,width,z,c) {
    const m=new T.Mesh(new T.TorusGeometry(radius,width,8,56),mat(c));
    m.position.z=z;cap.add(m);
  }
  ring(.814,.071,.481,ink);
  ring(.823,.037,.531,accent);
  ring(.737,.036,.48,rim);
  ring(.706,.021,.465,ink);
  // Conformal inlaid stripes run continuously from the brow to the back.
  function stripe(x0,x1,r,color,end) {
    const p=[],faces=[];
    for(let i=0;i<=46;i++) {
      const t=1.047+(end-1.047)*i/46;
      for(const x of [x0,x1]) {
        const w=Math.sqrt(r*r-x*x);
        p.push(x,Math.sin(t)*w,Math.cos(t)*w);
      }
      const k=2*i;
      if(i<46)faces.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(p,3));geo.setIndex(faces);geo.computeVertexNormals();
    cap.add(new T.Mesh(geo,mat(color)));
  }
  stripe(-.143,.143,.972,ink,4.94);
  stripe(-.075,.075,.976,accent,4.93);
  for(const s of [-1,1]){
    stripe(s*.206-.02,s*.206+.02,.97,accent2,4.9);
    const side=new T.Group();side.position.set(s*.867,-.034,-.095);
    side.rotation.y=s*Math.PI/2;cap.add(side);
    for(const [z,r,c] of [[.019,.413,ink],[.081,.365,accent],[.134,.293,rim],[.18,.247,pearl]]) {
      const m=cyl(side,c,[0,0,z],[r,.089,r]);m.rotation.x=Math.PI/2;
    }
    ball(side,accent2,[0,0,.228],[.157,.154,.039]);
    for(const a of [0,2.094,4.189])ball(side,pearl,[.327*Math.cos(a),.327*Math.sin(a),.125],[.031,.031,.021]);
    for(let i=0;i<3;i++) {
      const a=s*(.32+i*.103);
      const vent=ball(cap,ink,[a,.831-i*.052,.348],[.042,.075,.128]);
      vent.rotation.x=.34;vent.rotation.z=-s*.29;
    }
    // Rear exhaust slots with an accent lip, visible even on a small phone.
    const cheek=new T.Group();cheek.position.set(s*.508,-.134,-.8);
    cheek.rotation.set(-.124,-s*.57,-s*.19,"YXZ");cap.add(cheek);
    ball(cheek,ink,[0,0,0],[.238,.167,.061]);
    for(let j=-1;j<2;j++)box(cheek,j===1?accent:rim,[0,j*.069,-.056],[.33-j*j*.058,.025,.023]);
  }
  // A star medallion and a bubble constellation distinguish the two pilots
  // from behind without changing their original silhouettes.
  const badge=new T.Group();badge.position.set(0,.035,-.947);cap.add(badge);
  for(const [r,z,c] of [[.273,0,ink],[.22,-.035,accent]])cyl(badge,c,[0,0,z],[r,.067,r]).rotation.x=Math.PI/2;
  if(captain) {
    const star=new T.Shape();
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/5,r=i%2?.078:.168;
      star[i?"lineTo":"moveTo"](r*Math.sin(a),r*Math.cos(a));
    }
    const mark=new T.Mesh(new T.ShapeGeometry(star),mat(pearl));
    mark.position.z=-.075;mark.rotation.y=Math.PI;badge.add(mark);
  } else for(const [x,y,r] of [[-.046,-.034,.115],[.094,.084,.059],[-.097,.124,.032]]) {
    ball(badge,piping,[x,y,-.077],[r,r,.019]);
    ball(badge,pearl,[x-.26*r,y+.27*r,-.098],[r*.26,r*.26,.013]);
  }
  for(const s of [-1,1]){
    const liner=ball(cap,ink,[s*.556,-.327,.357],[.123,.205,.102]);
    liner.rotation.z=-s*.5;
  }
  for(const s of [-1,1]) {
    ball(parts,0xfffdf4,[s*.21-.032,1.609,.529],[.035,.033,.014]);
    ball(parts,0xb5d7eb,[s*.21+.027,1.568,.528],[.014,.013,.009]);
  }
  if (!captain)ball(parts,0xfffdf4,[-.03,1.817,.552],[.032,.031,.015]);
  const kit=staticBatch(parts,false);
  kit.name="Pilot shell";
  kit.scale.setScalar(1/2.05);
  kit.position.set(0,-.27658,.06802);
  driver.add(kit);
}
